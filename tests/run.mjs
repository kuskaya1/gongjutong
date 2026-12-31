/*
 * 工具通 · 自测脚本（Node 直接运行：node tests/run.mjs）
 * 纯逻辑测试：不依赖浏览器与任何 npm 包。只测算法核心与工具注册完整性。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import nodeCrypto from 'node:crypto';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

/* ============================ 极简测试框架 ============================ */

let passed = 0;
let failed = 0;
const failures = [];
let currentGroup = '';

function group(name) {
  currentGroup = name;
  console.log('\n── ' + name);
}

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ✓ ' + name);
  } catch (e) {
    failed++;
    failures.push({ group: currentGroup, name, message: e && e.message, stack: e && e.stack });
    console.log('  ✗ ' + name + '\n      ' + (e && e.message));
  }
}

function ok(cond, msg) {
  if (!cond) throw new Error(msg || '断言失败：期望为真');
}

function eq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error((msg ? msg + ' — ' : '') + '期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual));
  }
}

function near(actual, expected, tol, msg) {
  if (typeof actual !== 'number' || !isFinite(actual) || Math.abs(actual - expected) > tol) {
    throw new Error((msg ? msg + ' — ' : '') + '期望 ≈ ' + expected + '（±' + tol + '），实际 ' + actual);
  }
}

function throws(fn, matcher, msg) {
  let threw = false;
  let err = null;
  try { fn(); } catch (e) { threw = true; err = e; }
  if (!threw) throw new Error((msg ? msg + ' — ' : '') + '期望抛出异常，但没有抛出');
  if (matcher instanceof RegExp && !matcher.test(String(err.message))) {
    throw new Error((msg ? msg + ' — ' : '') + '异常信息不匹配 ' + matcher + '：' + err.message);
  }
  return err;
}

/* ============================ 加载源码到沙箱 ============================ */

const TOOLS = [
  'word-count', 'case-convert', 'text-dedupe', 'regex-test', 'json-format', 'base64', 'url-codec',
  'timestamp', 'qrcode', 'uuid', 'password', 'hash', 'unit-convert', 'color-convert', 'percent-calc',
  'compound-interest', 'browser-support'
];

const sandbox = { console, crypto: globalThis.crypto };
vm.createContext(sandbox);

function loadScript(rel) {
  const abs = path.join(ROOT, rel);
  const code = fs.readFileSync(abs, 'utf8');
  vm.runInContext(code, sandbox, { filename: rel });
}

loadScript('assets/js/registry.js');
loadScript('assets/js/utils.js');
loadScript('assets/js/vendor/bytes.js');
loadScript('assets/js/vendor/md5.js');
loadScript('assets/js/vendor/sha.js');
loadScript('assets/js/vendor/qrcode.js');
for (const id of TOOLS) {
  const rel = 'assets/js/tools/' + id + '.js';
  if (!fs.existsSync(path.join(ROOT, rel))) { console.warn('[warn] 缺少工具文件 ' + rel); continue; }
  loadScript(rel);
}

const TC = sandbox.TCCore;
const ToolHub = sandbox.ToolHub;
const B = TC.bytes;

const hex = (u8) => Buffer.from(u8).toString('hex');
const bytesOf = (str) => new Uint8Array(Buffer.from(str, 'utf8'));
const nodeHash = (alg, data) => nodeCrypto.createHash(alg).update(Buffer.from(data)).digest('hex');

/* ============================ 1. UTF-8 / Hex / Base64 ============================ */

group('bytes：UTF-8 / Hex / Base64');

test('utf8Encode 与 Node Buffer 一致（ASCII / 中文 / emoji / 混合）', () => {
  const samples = ['', 'hello', '你好，世界', '😀🎉 emoji 混排', 'a\u00e9\u4e2d\ud83d\ude00z', 'line1\nline2\ttab'];
  for (const s of samples) {
    eq(hex(B.utf8Encode(s)), Buffer.from(s, 'utf8').toString('hex'), JSON.stringify(s));
  }
});

test('utf8Decode 与 utf8Encode 互逆（含 4 字节码点）', () => {
  const samples = ['', 'abc', '中文测试', 'emoji 😀🚀 结束', 'Ünïcödé', '𠀀𠀁𠀂'];
  for (const s of samples) eq(B.utf8Decode(B.utf8Encode(s)), s);
});

test('孤立代理项编码为 U+FFFD（不抛错）', () => {
  const enc = B.utf8Encode('a\ud800b');
  eq(hex(enc), Buffer.from('a\ufffdb', 'utf8').toString('hex'));
});

test('utf8Decode 拒绝非法序列', () => {
  throws(() => B.utf8Decode(new Uint8Array([0xC3])), /不完整|非法/, '截断的双字节序列');
  throws(() => B.utf8Decode(new Uint8Array([0xC0, 0xAF])), /非法/, '过长编码');
  throws(() => B.utf8Decode(new Uint8Array([0xED, 0xA0, 0x80])), /非法/, '代理项区');
  throws(() => B.utf8Decode(new Uint8Array([0xFF])), /非法/, '非法起始字节');
  throws(() => B.utf8Decode(new Uint8Array([0xE4, 0xB8, 0x41])), /非法/, '非法续字节');
});

test('toHex / fromHex 往返与分隔符容错', () => {
  eq(B.toHex(new Uint8Array([0, 1, 15, 16, 255])), '00010f10ff');
  eq(B.toHex(B.fromHex('00 01 0f 10 ff')), '00010f10ff');
  eq(B.toHex(B.fromHex('00:01-0f,10ff')), '00010f10ff');
  eq(B.fromHex('zz'), null);
  eq(B.fromHex('abc'), null);
});

test('Base64 标准测试向量（RFC 4648）', () => {
  const vec = [['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy']];
  for (const [plain, b64] of vec) {
    eq(B.textToBase64(plain), b64, '编码 ' + plain);
    eq(B.base64ToText(b64), plain, '解码 ' + b64);
  }
});

test('Base64 中文 / emoji 与 Node Buffer 一致', () => {
  const samples = ['中文测试', '😀 emoji 🎉', '混合 mixed 内容 123', 'a'.repeat(1000)];
  for (const s of samples) {
    eq(B.textToBase64(s), Buffer.from(s, 'utf8').toString('base64'));
    eq(B.base64ToText(Buffer.from(s, 'utf8').toString('base64')), s);
  }
});

test('URL-safe 变体：无填充、-_ 替代 +/', () => {
  const bytes = new Uint8Array(Array.from({ length: 256 }, (_, i) => i));
  const std = B.bytesToBase64(bytes);
  const url = B.bytesToBase64(bytes, true);
  ok(/^[A-Za-z0-9_-]+$/.test(url), 'URL-safe 仅含安全字符：' + url.slice(0, 40));
  ok(url.length < std.length, 'URL-safe 应去掉填充');
  eq(hex(B.base64ToBytes(url)), hex(bytes), 'URL-safe 解码回原字节');
  eq(hex(B.base64ToBytes(std)), hex(bytes));
});

test('Base64 解码容错：空白、缺填充', () => {
  eq(B.base64ToText(' Zm9v\nYmFy '), 'foobar');
  eq(B.base64ToText('Zm9vYg'), 'foob');
  eq(B.base64ToText(''), '');
});

test('Base64 非法输入报错', () => {
  throws(() => B.base64ToBytes('Zm9!'), /非法字符/, '非法字符');
  throws(() => B.base64ToBytes('Z'), /长度不合法/, '单个字符');
  throws(() => B.base64ToBytes('Zm9vY'), /长度不合法/, '模 4 余 1');
  throws(() => B.base64ToBytes('Zm=9'), /填充/, '中间填充');
});

test('Base64 解码为非法 UTF-8 时抛 NOT_UTF8 并带原始字节', () => {
  let err = null;
  try { B.base64ToText('//8='); } catch (e) { err = e; }
  ok(err && err.code === 'NOT_UTF8', '应标记 NOT_UTF8');
  eq(hex(err.bytes), 'ffff');
});

/* ============================ 2. MD5 / SHA ============================ */

group('hash：MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512');

const HASH_INPUTS = [
  ['空串', new Uint8Array(0)],
  ['abc', bytesOf('abc')],
  ['英文句子', bytesOf('The quick brown fox jumps over the lazy dog')],
  ['中文 UTF-8', bytesOf('中文哈希测试：你好，世界！')],
  ['emoji', bytesOf('😀🔐🎉')],
  ['55 字节（单块边界前）', bytesOf('a'.repeat(55))],
  ['56 字节（双块边界）', bytesOf('a'.repeat(56))],
  ['64 字节', bytesOf('b'.repeat(64))],
  ['1000 字节', bytesOf('0123456789'.repeat(100))],
  ['二进制 0-255', new Uint8Array(Array.from({ length: 256 }, (_, i) => i))]
];

test('MD5 与 Node crypto 一致（10 组输入）', () => {
  for (const [label, data] of HASH_INPUTS) {
    eq(hex(TC.md5(data)), nodeHash('md5', data), label);
  }
});

test('MD5 已知向量', () => {
  eq(hex(TC.md5(bytesOf(''))), 'd41d8cd98f00b204e9800998ecf8427e');
  eq(hex(TC.md5(bytesOf('abc'))), '900150983cd24fb0d6963f7d28e17f72');
  eq(hex(TC.md5(bytesOf('message digest'))), 'f96b697d7cb7938d525a2f31aaf161d0');
});

test('SHA-1 与 Node crypto 一致', () => {
  for (const [label, data] of HASH_INPUTS) eq(hex(TC.sha1(data)), nodeHash('sha1', data), label);
});

test('SHA-256 与 Node crypto 一致', () => {
  for (const [label, data] of HASH_INPUTS) eq(hex(TC.sha256(data)), nodeHash('sha256', data), label);
});

test('SHA-384 与 Node crypto 一致', () => {
  for (const [label, data] of HASH_INPUTS) eq(hex(TC.sha384(data)), nodeHash('sha384', data), label);
});

test('SHA-512 与 Node crypto 一致', () => {
  for (const [label, data] of HASH_INPUTS) eq(hex(TC.sha512(data)), nodeHash('sha512', data), label);
});

test('SHA 系列已知向量（空串）', () => {
  eq(hex(TC.sha1(new Uint8Array(0))), 'da39a3ee5e6b4b0d3255bfef95601890afd80709');
  eq(hex(TC.sha256(new Uint8Array(0))), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  eq(hex(TC.sha384(new Uint8Array(0))), '38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b');
  eq(hex(TC.sha512(new Uint8Array(0))), 'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e');
});

test('哈希输出长度正确', () => {
  eq(TC.md5(new Uint8Array(0)).length, 16);
  eq(TC.sha1(new Uint8Array(0)).length, 20);
  eq(TC.sha256(new Uint8Array(0)).length, 32);
  eq(TC.sha384(new Uint8Array(0)).length, 48);
  eq(TC.sha512(new Uint8Array(0)).length, 64);
});

/* ============================ 3. QR Code ============================ */

group('qrcode：编码器（版本 1–10 / L M Q H）');

/* ---- 测试侧独立实现的 QR 解码器（用于验证编码器） ---- */
const GF = (() => {
  const exp = new Uint8Array(512), log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const mul = (a, b) => (a === 0 || b === 0) ? 0 : exp[log[a] + log[b]];
  return { exp, log, mul };
})();

const QR_TOTAL_CODEWORDS = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
// [总块数, 每块纠错码字数, 数据码字总数] —— 独立抄自 ISO/IEC 18004 表 9
const QR_BLOCKS = {
  1: { L: [1, 7, 19], M: [1, 10, 16], Q: [1, 13, 13], H: [1, 17, 9] },
  2: { L: [1, 10, 34], M: [1, 16, 28], Q: [1, 22, 22], H: [1, 28, 16] },
  3: { L: [1, 15, 55], M: [1, 26, 44], Q: [2, 18, 34], H: [2, 22, 26] },
  4: { L: [1, 20, 80], M: [2, 18, 64], Q: [2, 26, 48], H: [4, 16, 36] },
  5: { L: [1, 26, 108], M: [2, 24, 86], Q: [4, 18, 62], H: [4, 22, 46] },
  6: { L: [2, 18, 136], M: [4, 16, 108], Q: [4, 24, 76], H: [4, 28, 60] },
  7: { L: [2, 20, 156], M: [4, 18, 124], Q: [6, 18, 88], H: [5, 26, 66] },
  8: { L: [2, 24, 194], M: [4, 22, 154], Q: [6, 22, 110], H: [6, 26, 86] },
  9: { L: [2, 30, 232], M: [5, 22, 182], Q: [8, 20, 132], H: [8, 24, 100] },
  10: { L: [4, 18, 274], M: [5, 26, 216], Q: [8, 24, 154], H: [8, 28, 122] }
};
const QR_ALIGN = { 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

// 独立实现：BCH 长除法生成 15 位格式信息
function fmtBitsIndep(eccBits, mask) {
  const d = ((eccBits << 3) | mask) & 31;
  let v = d << 10;
  for (let i = 14; i >= 10; i--) if (v & (1 << i)) v ^= 0x537 << (i - 10);
  return (((d << 10) | (v & 0x3FF)) ^ 0x5412) & 0x7FFF;
}
// 独立实现：18 位版本信息
function verBitsIndep(ver) {
  let v = ver << 12;
  for (let i = 17; i >= 12; i--) if (v & (1 << i)) v ^= 0x1F25 << (i - 12);
  return ((ver << 12) | (v & 0xFFF)) & 0x3FFFF;
}
const FMT_TABLE = (() => {
  const m = new Map();
  for (let e = 0; e < 4; e++) for (let k = 0; k < 8; k++) m.set(fmtBitsIndep(e, k), { eccBits: e, mask: k });
  return m;
})();
const ECC_BITS_TO_LEVEL = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' };

function qrMaskBit(mask, row, col) {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
  throw new Error('bad mask ' + mask);
}

function qrFuncMap(size, version) {
  const f = new Uint8Array(size * size);
  const mark = (r, c) => { if (r >= 0 && r < size && c >= 0 && c < size) f[r * size + c] = 1; };
  // 定位图形 + 分隔符 + 格式信息区：左上 9×9，右上 9×8（8 列），左下 8×9（8 行）
  for (let r = 0; r <= 8; r++) for (let c = 0; c <= 8; c++) mark(r, c);
  for (let r = 0; r <= 8; r++) for (let c = 0; c <= 7; c++) mark(r, size - 1 - c);
  for (let r = 0; r <= 7; r++) for (let c = 0; c <= 8; c++) mark(size - 1 - r, c);
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  const pos = QR_ALIGN[version] || [];
  for (const r of pos) for (const c of pos) {
    if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(r + dr, c + dc);
  }
  mark(size - 8, 8);
  if (version >= 7) {
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); mark(b, a); mark(a, b); }
  }
  return f;
}

function rsSyndromesZero(cw, eccLen) {
  for (let j = 0; j < eccLen; j++) {
    const x = GF.exp[j];
    let s = 0;
    for (let k = 0; k < cw.length; k++) s = GF.mul(s, x) ^ cw[k];
    if (s !== 0) return false;
  }
  return true;
}

function decodeQr(res) {
  const { modules, size } = res;
  const bit = (r, c) => modules[r * size + c] & 1;
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 10) throw new Error('非法尺寸 ' + size);

  // 1) 读两份格式信息并校验 BCH
  let f1 = 0;
  for (let i = 0; i <= 5; i++) f1 |= bit(i, 8) << i;
  f1 |= bit(7, 8) << 6;
  f1 |= bit(8, 8) << 7;
  f1 |= bit(8, 7) << 8;
  for (let i = 9; i < 15; i++) f1 |= bit(8, 14 - i) << i;
  let f2 = 0;
  for (let i = 0; i < 8; i++) f2 |= bit(8, size - 1 - i) << i;
  for (let i = 8; i < 15; i++) f2 |= bit(size - 15 + i, 8) << i;
  if (f1 !== f2) throw new Error('两份格式信息不一致');
  const fmt = FMT_TABLE.get(f1);
  if (!fmt) throw new Error('格式信息 BCH 校验失败: 0x' + f1.toString(16));
  const ecc = ECC_BITS_TO_LEVEL[fmt.eccBits];
  const mask = fmt.mask;

  // 2) 版本信息校验（≥7）
  if (version >= 7) {
    let v1 = 0, v2 = 0;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      v1 |= bit(b, a) << i;
      v2 |= bit(a, b) << i;
    }
    if (v1 !== verBitsIndep(version) || v2 !== verBitsIndep(version)) throw new Error('版本信息校验失败');
  }

  // 3) 固定图形检查
  for (const [cr, cc] of [[3, 3], [3, size - 4], [size - 4, 3]]) {
    for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      if (bit(cr + dr, cc + dc) !== (dist !== 2 ? 1 : 0)) throw new Error('定位图形异常');
    }
  }
  for (let i = 8; i <= size - 9; i++) {
    const want = i % 2 === 0 ? 1 : 0;
    if (bit(6, i) !== want || bit(i, 6) !== want) throw new Error('定时图形异常 @' + i);
  }
  if (bit(size - 8, 8) !== 1) throw new Error('暗模块缺失');
  for (const r of (QR_ALIGN[version] || [])) for (const c of (QR_ALIGN[version] || [])) {
    if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      if (bit(r + dr, c + dc) !== (dist !== 1 ? 1 : 0)) throw new Error('校正图形异常 @' + r + ',' + c);
    }
  }

  // 4) 去掩码并按之字形读比特
  const func = qrFuncMap(size, version);
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - vert : vert;
        if (func[row * size + col]) continue;
        bits.push(bit(row, col) ^ (qrMaskBit(mask, row, col) ? 1 : 0));
      }
    }
  }
  const totalCW = QR_TOTAL_CODEWORDS[version - 1];
  if (bits.length < totalCW * 8) throw new Error('数据位数不足');
  const cw = [];
  for (let i = 0; i < totalCW; i++) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
    cw.push(b);
  }

  // 5) 反交织 → 各块
  const [numBlocks, eccLen, dataTotal] = QR_BLOCKS[version][ecc];
  const numShort = numBlocks - (totalCW % numBlocks);
  const shortLen = Math.floor(totalCW / numBlocks);
  const blocks = [];
  for (let i = 0; i < numBlocks; i++) {
    blocks.push({ dataLen: shortLen - eccLen + (i < numShort ? 0 : 1), data: [], ecc: [] });
  }
  let p = 0;
  const maxData = Math.max(...blocks.map((b) => b.dataLen));
  for (let k = 0; k < maxData; k++) for (const b of blocks) if (k < b.dataLen) b.data.push(cw[p++]);
  for (let k = 0; k < eccLen; k++) for (const b of blocks) b.ecc.push(cw[p++]);
  if (p !== totalCW) throw new Error('反交织码字数量不符');

  // 6) Reed-Solomon 校验（生成多项式根 α^0..α^(ecc-1)）
  const dataBytes = [];
  for (const b of blocks) {
    if (!rsSyndromesZero(b.data.concat(b.ecc), eccLen)) throw new Error('RS 校验失败（综合不为零）');
    dataBytes.push(...b.data);
  }
  if (dataBytes.length !== dataTotal) throw new Error('数据码字数不符');

  // 7) 解析字节模式负载
  const dbits = [];
  for (const byte of dataBytes) for (let i = 7; i >= 0; i--) dbits.push((byte >> i) & 1);
  let di = 0;
  const readBits = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | (dbits[di++]); return v; };
  const mode = readBits(4);
  if (mode !== 4) throw new Error('模式指示符不是字节模式：' + mode);
  const count = readBits(version <= 9 ? 8 : 16);
  const payload = new Uint8Array(count);
  for (let i = 0; i < count; i++) payload[i] = readBits(8);
  return { version, ecc, mask, payloadHex: hex(payload), text: Buffer.from(payload).toString('utf8') };
}

test('测试侧常量自检：格式信息已知值（L/0=0x77C4，M/0=0x5412）与版本信息', () => {
  eq(fmtBitsIndep(1, 0), 0x77C4, 'L mask0');
  eq(fmtBitsIndep(0, 0), 0x5412, 'M mask0');
  eq(fmtBitsIndep(3, 0), 0x355F, 'Q mask0');
  eq(fmtBitsIndep(2, 0), 0x1689, 'H mask0');
  eq(verBitsIndep(7), 0x07C94, '版本 7 的 18 位版本信息');
  eq(verBitsIndep(10), 0x0A4D3 & 0x3FFFF, '版本 10 版本信息位宽检查');
  ok(verBitsIndep(10) >> 12 === 10);
});

test('编码器常量与独立表一致：容量、对齐图形位置', () => {
  const ECC = { L: 1, M: 0, Q: 3, H: 2 };
  for (let v = 1; v <= 10; v++) {
    for (const lv of ['L', 'M', 'Q', 'H']) {
      const data = QR_BLOCKS[v][lv][2];
      const capBytes = Math.floor((data * 8 - 4 - (v <= 9 ? 8 : 16)) / 8);
      eq(TC.qr.capacity(v, lv), capBytes, `v${v}-${lv} 容量`);
      eq(TC.qr.formatBits(ECC[lv], 3), fmtBitsIndep(ECC[lv], 3), `v${v}-${lv} 格式位`);
    }
    eq(JSON.stringify(TC.qr.alignmentPositions(v)), JSON.stringify(QR_ALIGN[v] || []), `v${v} 对齐位置`);
    if (v >= 7) eq(TC.qr.versionBits(v), verBitsIndep(v), `v${v} 版本位`);
  }
});

const QR_TEXTS = [
  'HELLO WORLD',
  'https://example.com/path?q=1&lang=zh-CN#top',
  '你好，世界',
  '中文二维码测试：工具通',
  '😀 emoji 🎉 混排 with ASCII',
  '12345678901234567', // 17 字节 = 版本 1-L 满容量
  'A',
  'The quick brown fox jumps over the lazy dog. '.repeat(3),
  'x'.repeat(120),
  '汉字'.repeat(30),
  '0123456789'.repeat(25)
];

test('QR 往返解码：全部文本 × 4 种纠错级别（含中文 / emoji）', () => {
  let n = 0;
  for (const text of QR_TEXTS) {
    for (const ecc of ['L', 'M', 'Q', 'H']) {
      let res;
      try {
        res = TC.qr.encode(text, { ecc });
      } catch (e) {
        if (e.code === 'TOO_LONG') continue; // 超出容量（会单独测）
        throw e;
      }
      const dec = decodeQr(res);
      eq(dec.text, text, `文本=${JSON.stringify(text.slice(0, 20))} ecc=${ecc}`);
      eq(dec.version, res.version, '版本一致');
      eq(dec.ecc, ecc, '纠错级别一致');
      eq(dec.mask, res.mask, '掩码一致');
      eq(dec.payloadHex, hex(res.bytes), '负载字节一致');
      eq(res.size, res.version * 4 + 17, '尺寸公式');
      n++;
    }
  }
  ok(n >= 35, '至少解码验证 35 个二维码，实际 ' + n);
});

test('QR 自动版本选择与容量边界', () => {
  // 版本 1-L 容量 17 字节；18 字节应升到版本 2
  eq(TC.qr.encode('a'.repeat(17), { ecc: 'L' }).version, 1);
  eq(TC.qr.encode('a'.repeat(18), { ecc: 'L' }).version, 2);
  // 版本 9 之前（≤9）计数指示符 8 位，版本 10 起 16 位
  eq(TC.qr.encode('a'.repeat(TC.qr.capacity(10, 'L')), { ecc: 'L' }).version, 10);
  eq(TC.qr.encode('a'.repeat(TC.qr.capacity(9, 'L') + 1), { ecc: 'L' }).version, 10);
  // 版本 10-L 最大 271 字节，超出报 TOO_LONG
  eq(TC.qr.capacity(10, 'L'), 271);
  let err = throws(() => TC.qr.encode('a'.repeat(272), { ecc: 'L' }), /内容过长/, '272 字节 L');
  eq(err.code, 'TOO_LONG');
  // 中文按 UTF-8 字节计算：1 汉字 = 3 字节
  const errCn = throws(() => TC.qr.encode('汉'.repeat(91), { ecc: 'L' }), /273 字节/, '91 汉字 = 273 字节');
  eq(errCn.code, 'TOO_LONG');
  eq(TC.qr.encode('汉'.repeat(90), { ecc: 'L' }).byteLength, 270);
});

test('QR 每个版本 1–10 都能生成并通过解码（L 级满容量边界）', () => {
  const seen = new Set();
  for (let v = 1; v <= 10; v++) {
    const cap = TC.qr.capacity(v, 'L');
    const prefix = 'v' + v + ':';
    const text = prefix + 'ab'.repeat(Math.floor((cap - prefix.length) / 2));
    eq(text.length, cap - ((cap - prefix.length) % 2), '构造文本长度');
    const res = TC.qr.encode(text, { ecc: 'L' });
    eq(res.version, v, '版本 ' + v);
    eq(res.byteLength, text.length);
    const dec = decodeQr(res);
    eq(dec.text, text);
    seen.add(res.version);
  }
  eq(seen.size, 10);
});

test('QR 每个版本 1–10 的 H 级（块数最多，交错最复杂）也能通过解码', () => {
  for (let v = 1; v <= 10; v++) {
    const cap = TC.qr.capacity(v, 'H');
    const prefix = 'H' + v + '-';
    const text = prefix + 'A'.repeat(cap - prefix.length); // 恰好占满 H 级容量（纯 ASCII，1 字符 = 1 字节）
    eq(text.length, cap);
    const res = TC.qr.encode(text, { ecc: 'H' });
    eq(res.version, v, '版本 ' + v + '（H 级满容量）');
    const dec = decodeQr(res);
    eq(dec.text, text, 'v' + v + ' H');
  }
});

/* ============================ 4. 注册表 ============================ */

group('注册表：17 个工具元数据完整');

test('17 个工具全部注册，id 唯一，字段齐全', () => {
  eq(ToolHub.tools.length, 17, '工具数量');
  const ids = ToolHub.tools.map((t) => t.id).sort();
  eq(JSON.stringify(ids), JSON.stringify(TOOLS.slice().sort()), '工具 id 集合');
  const validCats = ToolHub.categories.map((c) => c.id);
  for (const t of ToolHub.tools) {
    ok(typeof t.name === 'string' && t.name.length > 0, t.id + ' name');
    ok(typeof t.desc === 'string' && t.desc.length > 5, t.id + ' desc');
    ok(typeof t.icon === 'string' && t.icon.length > 0, t.id + ' icon');
    ok(validCats.includes(t.category), t.id + ' category=' + t.category);
    ok(Array.isArray(t.keywords) && t.keywords.length > 0, t.id + ' keywords');
    ok(typeof t.mount === 'function', t.id + ' mount');
    eq(ToolHub.getTool(t.id).id, t.id);
  }
});

test('分类数量：text 4 / codec 4 / generator 4 / calc 4 / browser 1', () => {
  eq(ToolHub.toolsByCategory('text').length, 4);
  eq(ToolHub.toolsByCategory('codec').length, 4);
  eq(ToolHub.toolsByCategory('generator').length, 4);
  eq(ToolHub.toolsByCategory('calc').length, 4);
  eq(ToolHub.toolsByCategory('browser').length, 1);
  eq(ToolHub.toolsByCategory('all').length, 17);
});

test('搜索：名称 / 关键词 / 描述 / id / 分类名，多词 AND', () => {
  const names = (q, cat) => ToolHub.searchTools(q, cat).map((t) => t.id);
  ok(names('二维码').includes('qrcode'));
  ok(names('base64').includes('base64'));
  ok(names('BASE64').includes('base64'), '大小写不敏感');
  ok(names('md5').includes('hash'));
  ok(names('timestamp').includes('timestamp'), '按 id 命中');
  ok(names('编码转换').length >= 4, '按分类名命中');
  ok(names('json 校验').includes('json-format'), '多词 AND');
  eq(names('zzzz不存在').length, 0);
  eq(names('', 'text').length, 4, '分类内全部');
  eq(names('密码', 'text').length, 0, '分类过滤生效');
});

/* ============================ 5. 文本类工具 ============================ */

group('文本：字数统计 / 大小写 / 去重排序');

test('字数统计：空输入全为 0', () => {
  const s = TC.text.stats('');
  eq(s.chars, 0); eq(s.charsNoSpace, 0); eq(s.han, 0); eq(s.latin, 0); eq(s.words, 0);
  eq(s.lines, 0); eq(s.paragraphs, 0); eq(s.readingText, '0 秒');
});

test('字数统计：中文 / 英文 / 数字 / 标点 / 行 / 段', () => {
  const a = TC.text.stats('你好，世界');
  eq(a.han, 4); eq(a.chars, 5); eq(a.charsNoSpace, 5); eq(a.latin, 0); eq(a.latinWords, 0);
  eq(a.words, 4, '中文按字计词'); eq(a.lines, 1); eq(a.paragraphs, 1);

  const b = TC.text.stats('Hello world');
  eq(b.han, 0); eq(b.latin, 10); eq(b.latinWords, 2); eq(b.words, 2);
  eq(b.chars, 11); eq(b.charsNoSpace, 10);

  const c = TC.text.stats('abc 123\n\ndef');
  eq(c.latin, 6); eq(c.digits, 3); eq(c.latinWords, 3); eq(c.words, 3);
  eq(c.lines, 3); eq(c.paragraphs, 2, '空行分段');

  const d = TC.text.stats('😀');
  eq(d.chars, 1, 'emoji 按 1 个码点计');
  eq(d.charsNoSpace, 1);
  eq(d.han, 0);
});

test('字数统计：CRLF 行数、阅读时长', () => {
  eq(TC.text.stats('a\r\nb').lines, 2);
  eq(TC.text.stats('a\r\nb').paragraphs, 1);
  eq(TC.text.stats('汉'.repeat(300)).readingText, '约 1 分钟');
  eq(TC.text.stats('汉'.repeat(150)).readingText, '约 30 秒');
  eq(TC.text.formatDuration(0), '0 秒');
  eq(TC.text.formatDuration(45), '约 45 秒');
  eq(TC.text.formatDuration(80), '约 1 分 20 秒');
  eq(TC.text.formatDuration(120), '约 2 分钟');
});

test('大小写转换：6 种模式', () => {
  const conv = TC.text.convertCase;
  eq(conv('upper', 'Hello 你好'), 'HELLO 你好');
  eq(conv('lower', 'HeLLo World'), 'hello world');
  eq(conv('sentence', 'hello world. how are you? fine!'), 'Hello world. How are you? Fine!');
  eq(conv('title', 'hello world-foo'), 'Hello World-Foo');
  eq(conv('title', "don't stop"), "Don't Stop");
  eq(conv('alternating', 'abcdef'), 'aBcDeF');
  eq(conv('alternating', 'a1b2c'), 'a1B2c');
  eq(conv('reverse', 'abc中文'), '文中cba');
  eq(conv('reverse', 'a😀b'), 'b😀a', '反转按码点不拆 emoji');
});

test('去重排序：保留首次 / 最后一次 / 不去重', () => {
  const d1 = TC.text.dedupe('b\na\nb\n\nc\n a ', { keep: 'first' });
  eq(JSON.stringify(d1.lines), JSON.stringify(['b', 'a', '', 'c', ' a ']));
  eq(d1.total, 6); eq(d1.removedDuplicates, 1); eq(d1.resultCount, 5);

  const d2 = TC.text.dedupe('b\na\nb', { keep: 'last' });
  eq(JSON.stringify(d2.lines), JSON.stringify(['a', 'b']));
  eq(d2.removedDuplicates, 1);

  const d3 = TC.text.dedupe('b\na\nb', { keep: 'none' });
  eq(JSON.stringify(d3.lines), JSON.stringify(['b', 'a', 'b']));
  eq(d3.removedDuplicates, 0);
});

test('去重排序：空行 / 首尾空格 / 忽略大小写', () => {
  const d = TC.text.dedupe(' b \n\n a \n b ', { trim: true, removeEmpty: true, keep: 'first' });
  eq(JSON.stringify(d.lines), JSON.stringify(['b', 'a']));
  eq(d.removedEmpty, 1); eq(d.removedDuplicates, 1);

  const c = TC.text.dedupe('A\na\nB', { keep: 'first', ignoreCase: true });
  eq(JSON.stringify(c.lines), JSON.stringify(['A', 'B']));
  const cs = TC.text.dedupe('A\na\nB', { keep: 'first', ignoreCase: false });
  eq(cs.lines.length, 3);
});

test('去重排序：升序 / 降序 / 长度 / 反转 / 随机打乱 / CRLF', () => {
  const asc = TC.text.dedupe('b\nc\na', { sort: 'asc' });
  eq(JSON.stringify(asc.lines), JSON.stringify(['a', 'b', 'c']));
  const desc = TC.text.dedupe('b\nc\na', { sort: 'desc' });
  eq(JSON.stringify(desc.lines), JSON.stringify(['c', 'b', 'a']));
  const lenAsc = TC.text.dedupe('ccc\na\nbb', { sort: 'lenAsc' });
  eq(JSON.stringify(lenAsc.lines), JSON.stringify(['a', 'bb', 'ccc']));
  const lenDesc = TC.text.dedupe('ccc\na\nbb', { sort: 'lenDesc' });
  eq(JSON.stringify(lenDesc.lines), JSON.stringify(['ccc', 'bb', 'a']));
  const rev = TC.text.dedupe('a\nb\nc', { reverse: true });
  eq(JSON.stringify(rev.lines), JSON.stringify(['c', 'b', 'a']));

  const src = 'a\nb\nc\nd\ne\nf\ng\nh';
  const s1 = TC.text.dedupe(src, { sort: 'shuffle', shuffleSeed: 1 });
  const s2 = TC.text.dedupe(src, { sort: 'shuffle', shuffleSeed: 2 });
  eq(s1.lines.length, 8);
  eq(JSON.stringify(s1.lines.slice().sort()), JSON.stringify(s1.lines.slice().sort()));
  ok(JSON.stringify(s1.lines.slice().sort()) === JSON.stringify(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), '打乱后元素不变');
  ok(JSON.stringify(s1.lines) !== JSON.stringify(s2.lines), '不同种子顺序不同');

  eq(TC.text.dedupe('a\r\nb').total, 2, 'CRLF 换行');
  eq(TC.text.dedupe('').lines.length, 0);
});

/* ============================ 6. JSON 校验 / URL 解析 ============================ */

group('json：独立语法校验器的定位与提示');

const J = TC.json;

test('JSON 校验：合法输入（含 BOM / 各种顶层值）', () => {
  ok(J.validate('{"a":1,"b":[true,false,null,"x"],"c":{"d":-1.5e3}}').ok);
  ok(J.validate('[]').ok);
  ok(J.validate('"str"').ok);
  ok(J.validate('123').ok);
  ok(J.validate('-0.5e-2').ok);
  ok(J.validate('true').ok);
  ok(J.validate('null').ok);
  ok(J.validate('\uFEFF{"a":1}').ok, 'BOM 容错');
  ok(J.validate(' { "a" : [ 1 , 2 ] } ').ok);
  ok(J.validate('{"s":"\\u4e2d\\n\\t\\"\\\\\\/"}').ok);
});

test('JSON 校验：错误定位到行 / 列与原因', () => {
  let r = J.validate('{\n  "a": 1,\n}');
  ok(!r.ok); eq(r.line, 3); eq(r.col, 1); eq(r.code, 'expected-key', '尾随逗号');

  r = J.validate('{"a": 1 "b": 2}');
  ok(!r.ok); eq(r.line, 1); eq(r.col, 9); eq(r.code, 'expected-comma-or-end');

  r = J.validate('[1, 2,]');
  ok(!r.ok); eq(r.col, 7); eq(r.code, 'expected-value', '数组尾随逗号');

  r = J.validate('{a: 1}');
  ok(!r.ok); eq(r.col, 2); eq(r.code, 'expected-key', '键未加引号');

  r = J.validate("{'a': 1}");
  ok(!r.ok); eq(r.col, 2); eq(r.code, 'expected-key', '单引号键');

  r = J.validate('{"a": "\\x"}');
  ok(!r.ok); eq(r.col, 8); eq(r.code, 'invalid-escape');

  r = J.validate('{"a": "b\nc"}');
  ok(!r.ok); eq(r.line, 1); eq(r.col, 9); eq(r.code, 'invalid-string');

  r = J.validate('{"a": 01}');
  ok(!r.ok); eq(r.col, 8); eq(r.code, 'invalid-number');

  r = J.validate('{"a": 1, "b": tru}');
  ok(!r.ok); eq(r.code, 'unexpected-char'); eq(r.col, 15);

  r = J.validate('{"a": 1} extra');
  ok(!r.ok); eq(r.code, 'trailing'); eq(r.col, 10);

  r = J.validate('{"a": 1');
  ok(!r.ok); eq(r.code, 'unexpected-end');

  r = J.validate('{"a": }');
  ok(!r.ok); eq(r.code, 'unexpected-char');

  r = J.validate('');
  ok(!r.ok); eq(r.code, 'empty');

  r = J.validate('{"a": -}');
  ok(!r.ok); eq(r.code, 'invalid-number');

  r = J.validate('{"a": 1.}');
  ok(!r.ok); eq(r.code, 'invalid-number');

  r = J.validate('{"a": 1e}');
  ok(!r.ok); eq(r.code, 'invalid-number');

  r = J.validate('{"a" 1}');
  ok(!r.ok); eq(r.code, 'expected-colon');

  r = J.validate('{"a": "\\u12G4"}');
  ok(!r.ok); eq(r.code, 'invalid-unicode');

  r = J.validate('{\n  "a": [1, 2,\n  "b": 3\n}');
  ok(!r.ok); eq(r.code, 'expected-comma-or-end');
});

test('JSON 校验：多行错误定位', () => {
  const src = '{\n  "name": "ok",\n  "list": [1, 2, ],\n  "x": tru\n}';
  const r = J.validate(src);
  ok(!r.ok);
  eq(r.code, 'expected-value');
  eq(r.line, 3);
  eq(r.col, 18); // 指向多余的右方括号 ]（数组末尾逗号后缺值）
});

test('JSON 格式化 / 压缩 / 转义 / 去转义', () => {
  const f2 = J.format('{"a":1,"b":[1,2]}', 2);
  ok(f2.ok);
  eq(f2.output, '{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}');
  const f4 = J.format('{"a":1}', 4);
  eq(f4.output, '{\n    "a": 1\n}');
  const ftab = J.format('{"a":1}', '\t');
  eq(ftab.output, '{\n\t"a": 1\n}');
  // 界面下拉框传的是字符串 '2' / '4' / 'tab'：不能被 JSON.stringify 当成缩进字符原样使用
  eq(J.format('{"a":1}', '2').output, '{\n  "a": 1\n}');
  eq(J.format('{"a":1,"b":[1]}', '4').output, '{\n    "a": 1,\n    "b": [\n        1\n    ]\n}');
  eq(J.format('{"a":1}', 'tab').output, '{\n\t"a": 1\n}');
  const fmin = J.format('{ "a" : 1 }', 'min');
  eq(fmin.output, '{"a":1}');
  ok(/对象/.test(f2.summary), 'summary 含类型');

  const bad = J.format('{"a":}', 2);
  ok(!bad.ok); eq(bad.error.code, 'unexpected-char');

  eq(J.escape('a"b\n中文'), '"a\\"b\\n中文"');
  eq(J.unescape('"a\\"b\\n中文"'), 'a"b\n中文');
  eq(J.unescape('hello\\nworld'), 'hello\nworld');
  eq(J.unescape('"{\\"a\\":1}"'), '{"a":1}');
  throws(() => J.unescape('"\\x"'), /无法去转义/);
  throws(() => J.unescape('   '), /输入为空/);
});

test('JSON 错误片段：脱字符定位在正确列', () => {
  const snip = J.caretSnippet('ab\ncdef', 2, 3);
  eq(snip, 'cdef\n  ^');
});

group('url-codec：查询参数解析');

test('查询字符串解析（解码、加号转空格、重复键、空值）', () => {
  const rows = TC.urlCodec.parseQuery('?a=1&b=hello%20world&c=%E4%B8%AD%E6%96%87&d=x+y');
  eq(rows.length, 4);
  eq(rows[0].key, 'a'); eq(rows[0].value, '1');
  eq(rows[1].value, 'hello world');
  eq(rows[2].value, '中文');
  eq(rows[3].value, 'x y');

  const dup = TC.urlCodec.parseQuery('a=1&a=2');
  eq(dup.length, 2);

  const flag = TC.urlCodec.parseQuery('?flag');
  eq(flag.length, 1); eq(flag[0].key, 'flag'); eq(flag[0].value, '');

  const url = TC.urlCodec.parseQuery('https://example.com/path?x=1&y=%E4%BD%A0%E5%A5%BD#frag');
  eq(url.length, 2); eq(url[1].value, '你好');

  const bad = TC.urlCodec.parseQuery('a=%ZZ');
  eq(bad.length, 1); eq(bad[0].valueOk, false);

  eq(TC.urlCodec.parseQuery('plaintext'), null);
  eq(TC.urlCodec.parseQuery(''), null);
  eq(TC.urlCodec.parseQuery('?'), null);
});

/* ============================ 7. 时间戳 ============================ */

group('timestamp：单位识别 / 解析 / 格式化 / 相对时间');

const T = TC.time;

test('单位识别：10 位及以下按秒，11 位及以上按毫秒', () => {
  eq(T.detectUnit('1700000000'), 's');
  eq(T.detectUnit('1700000000000'), 'ms');
  eq(T.detectUnit(' 999999999 '), 's');
  eq(T.detectUnit('10000000000'), 'ms');
  eq(T.detectUnit('-1000000000'), 's');
  eq(T.detectUnit('abc'), null);
  eq(T.detectUnit('1700000000.5'), null);
  eq(T.detectUnit(''), null);
});

test('UTC / 本地格式化与星期', () => {
  eq(T.formatUTC(1700000000000), '2023-11-14 22:13:20');
  ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(T.formatLocal(1700000000000)));
  ok(/^UTC[+-]\d{2}:\d{2}$/.test(T.tzLabel(1700000000000)));
  eq(T.weekday(0), '星期四');
  eq(T.weekday(Date.UTC(2024, 0, 1)), '星期一');
});

test('日期文本解析：本地时间 / 带时区 / 日期 / 时间戳 / 非法', () => {
  eq(T.parseDate('2024-01-02 03:04:05').ms, new Date(2024, 0, 2, 3, 4, 5).getTime());
  eq(T.parseDate('2024/01/02 03:04').ms, new Date(2024, 0, 2, 3, 4, 0).getTime());
  eq(T.parseDate('2024-01-02').ms, new Date(2024, 0, 2, 0, 0, 0).getTime(), '纯日期按本地零点');
  eq(T.parseDate('2024-01-02T03:04:05Z').ms, Date.UTC(2024, 0, 2, 3, 4, 5));
  eq(T.parseDate('2024-01-02T03:04:05+08:00').ms, Date.UTC(2024, 0, 1, 19, 4, 5));
  eq(T.parseDate('2024-01-02T03:04:05.250Z').ms, Date.UTC(2024, 0, 2, 3, 4, 5, 250));
  eq(T.parseDate('1700000000').ms, 1700000000000);
  eq(T.parseDate('1700000000000').ms, 1700000000000);
  ok(T.parseDate('now').ok && Math.abs(T.parseDate('now').ms - Date.now()) < 2000);

  eq(T.parseDate('2023-02-30').ok, false, '不存在的日期');
  eq(T.parseDate('2024-13-01').ok, false);
  eq(T.parseDate('2024-01-02 25:00').ok, false);
  eq(T.parseDate('garbage-text').ok, false);
  eq(T.parseDate('').ok, false);
});

test('相对时间', () => {
  const now = 1700000000000;
  eq(T.relative(now - 5000, now), '刚刚');
  eq(T.relative(now + 5000, now), '刚刚');
  eq(T.relative(now - 30000, now), '30 秒前');
  eq(T.relative(now + 90000, now), '1 分钟后');
  eq(T.relative(now - 3 * 3600000, now), '3 小时前');
  eq(T.relative(now - 3 * 86400000, now), '3 天前');
  eq(T.relative(now - 70 * 86400000, now), '2 个月前');
  eq(T.relative(now - 400 * 86400000, now), '1 年前');
  eq(T.relative(now + 2 * 86400000, now), '2 天后');
});

/* ============================ 8. 单位换算 ============================ */

group('unit-convert：8 大类单位换算');

const U = TC.units;

test('长度换算', () => {
  near(U.convert('length', 1, 'km', 'm'), 1000, 1e-9);
  near(U.convert('length', 1, 'in', 'cm'), 2.54, 1e-9);
  near(U.convert('length', 1, 'mi', 'm'), 1609.344, 1e-9);
  near(U.convert('length', 1, 'nmi', 'km'), 1.852, 1e-9);
  near(U.convert('length', 1, 'li', 'm'), 500, 1e-9);
  near(U.convert('length', 1, 'ft', 'cm'), 30.48, 1e-9);
  near(U.convert('length', 1, 'yd', 'ft'), 3, 1e-9);
  near(U.convert('length', 100, 'cm', 'm'), 1, 1e-12);
});

test('重量换算', () => {
  near(U.convert('mass', 1, 'lb', 'kg'), 0.45359237, 1e-12);
  near(U.convert('mass', 1, 'kg', 'g'), 1000, 1e-9);
  near(U.convert('mass', 1, 'jin', 'g'), 500, 1e-9);
  near(U.convert('mass', 1, 't', 'kg'), 1000, 1e-9);
  near(U.convert('mass', 1, 'oz', 'g'), 28.349523125, 1e-9);
  near(U.convert('mass', 16, 'oz', 'lb'), 1, 1e-9);
});

test('温度换算（含负值与绝对零度）', () => {
  near(U.convert('temperature', 100, 'c', 'f'), 212, 1e-9);
  near(U.convert('temperature', 0, 'c', 'f'), 32, 1e-9);
  near(U.convert('temperature', -40, 'c', 'f'), -40, 1e-9);
  near(U.convert('temperature', 32, 'f', 'c'), 0, 1e-9);
  near(U.convert('temperature', 212, 'f', 'c'), 100, 1e-9);
  near(U.convert('temperature', 0, 'c', 'k'), 273.15, 1e-9);
  near(U.convert('temperature', 0, 'k', 'c'), -273.15, 1e-9);
  near(U.convert('temperature', 273.15, 'k', 'f'), 32, 1e-9);
});

test('面积 / 体积 / 速度 / 存储 / 时间换算', () => {
  near(U.convert('area', 1, 'ha', 'm2'), 10000, 1e-9);
  near(U.convert('area', 1, 'mu', 'm2'), 666.6666666667, 1e-6);
  near(U.convert('area', 1, 'ac', 'm2'), 4046.8564224, 1e-9);
  near(U.convert('area', 1, 'km2', 'ha'), 100, 1e-9);
  near(U.convert('area', 1, 'ft2', 'in2'), 144, 1e-9);

  near(U.convert('volume', 1, 'gal', 'l'), 3.785411784, 1e-12);
  near(U.convert('volume', 1, 'm3', 'l'), 1000, 1e-9);
  near(U.convert('volume', 1, 'l', 'ml'), 1000, 1e-9);
  near(U.convert('volume', 1, 'galuk', 'l'), 4.54609, 1e-12);

  near(U.convert('speed', 1, 'mps', 'kmh'), 3.6, 1e-9);
  near(U.convert('speed', 36, 'kmh', 'mps'), 10, 1e-9);
  near(U.convert('speed', 1, 'knot', 'kmh'), 1.852, 1e-9);
  near(U.convert('speed', 1, 'mph', 'kmh'), 1.609344, 1e-9);

  near(U.convert('data', 1, 'gb', 'mb'), 1024, 1e-9);
  near(U.convert('data', 1, 'byte', 'bit'), 8, 1e-9);
  near(U.convert('data', 1, 'tb', 'gb'), 1024, 1e-9);
  near(U.convert('data', 1, 'kb', 'byte'), 1024, 1e-9);

  near(U.convert('time', 1, 'h', 's'), 3600, 1e-9);
  near(U.convert('time', 1, 'd', 'h'), 24, 1e-9);
  near(U.convert('time', 1, 'yr', 'd'), 365, 1e-9);
  near(U.convert('time', 1500, 'ms', 's'), 1.5, 1e-12);

  ok(isNaN(U.convert('length', 1, 'nope', 'm')));
  ok(isNaN(U.convert('nope', 1, 'm', 'm')));
});

/* ============================ 9. 颜色 ============================ */

group('color-convert：HEX / RGB / HSL / HSV / 对比度');

const C = TC.color;

test('HEX 解析与输出', () => {
  eq(JSON.stringify(C.parseHex('#fff')), JSON.stringify({ r: 255, g: 255, b: 255 }));
  eq(JSON.stringify(C.parseHex('#4F46E5')), JSON.stringify({ r: 79, g: 70, b: 229 }));
  eq(JSON.stringify(C.parseHex('4f46e5')), JSON.stringify({ r: 79, g: 70, b: 229 }));
  eq(C.parseHex('xyz'), null);
  eq(C.parseHex('#12345'), null);
  eq(C.parseHex('#GGGGGG'), null);
  eq(C.rgbToHex({ r: 255, g: 0, b: 128 }), '#FF0080');
  eq(C.rgbToHex(C.parseHex('#4F46E5')), '#4F46E5');
});

test('RGB ↔ HSL 基准值', () => {
  let hsl = C.rgbToHsl({ r: 255, g: 0, b: 0 });
  near(hsl.h, 0, 1e-9); near(hsl.s, 100, 1e-9); near(hsl.l, 50, 1e-9);
  hsl = C.rgbToHsl({ r: 0, g: 255, b: 0 });
  near(hsl.h, 120, 1e-9);
  hsl = C.rgbToHsl({ r: 0, g: 0, b: 255 });
  near(hsl.h, 240, 1e-9);
  hsl = C.rgbToHsl({ r: 255, g: 255, b: 255 });
  near(hsl.s, 0, 1e-9); near(hsl.l, 100, 1e-9); near(hsl.h, 0, 1e-9);
  hsl = C.rgbToHsl({ r: 0, g: 0, b: 0 });
  near(hsl.l, 0, 1e-9);

  eq(JSON.stringify(C.hslToRgb({ h: 0, s: 100, l: 50 })), JSON.stringify({ r: 255, g: 0, b: 0 }));
  eq(JSON.stringify(C.hslToRgb({ h: 120, s: 100, l: 50 })), JSON.stringify({ r: 0, g: 255, b: 0 }));
  eq(JSON.stringify(C.hslToRgb({ h: 240, s: 100, l: 50 })), JSON.stringify({ r: 0, g: 0, b: 255 }));
  eq(JSON.stringify(C.hslToRgb({ h: 0, s: 0, l: 100 })), JSON.stringify({ r: 255, g: 255, b: 255 }));
  eq(JSON.stringify(C.hslToRgb({ h: 0, s: 0, l: 0 })), JSON.stringify({ r: 0, g: 0, b: 0 }));
});

test('RGB ↔ HSV 基准值', () => {
  let hsv = C.rgbToHsv({ r: 255, g: 0, b: 0 });
  near(hsv.h, 0, 1e-9); near(hsv.s, 100, 1e-9); near(hsv.v, 100, 1e-9);
  hsv = C.rgbToHsv({ r: 0, g: 0, b: 255 });
  near(hsv.h, 240, 1e-9); near(hsv.v, 100, 1e-9);
  eq(JSON.stringify(C.hsvToRgb({ h: 0, s: 100, v: 100 })), JSON.stringify({ r: 255, g: 0, b: 0 }));
  eq(JSON.stringify(C.hsvToRgb({ h: 120, s: 100, v: 100 })), JSON.stringify({ r: 0, g: 255, b: 0 }));
  eq(JSON.stringify(C.hsvToRgb({ h: 0, s: 0, v: 100 })), JSON.stringify({ r: 255, g: 255, b: 255 }));
});

test('往返转换误差 ≤ 1（多组样本）', () => {
  const samples = [
    { r: 12, g: 34, b: 56 }, { r: 200, g: 100, b: 50 }, { r: 79, g: 70, b: 229 },
    { r: 1, g: 2, b: 3 }, { r: 250, g: 250, b: 10 }, { r: 128, g: 128, b: 128 }
  ];
  for (const rgb of samples) {
    const back1 = C.hslToRgb(C.rgbToHsl(rgb));
    for (const k of ['r', 'g', 'b']) ok(Math.abs(back1[k] - rgb[k]) <= 1, 'HSL 往返 ' + JSON.stringify(rgb) + ' ' + k + '=' + back1[k]);
    const back2 = C.hsvToRgb(C.rgbToHsv(rgb));
    for (const k of ['r', 'g', 'b']) ok(Math.abs(back2[k] - rgb[k]) <= 1, 'HSV 往返 ' + JSON.stringify(rgb) + ' ' + k + '=' + back2[k]);
    eq(C.rgbToHex(C.parseHex(C.rgbToHex(rgb))), C.rgbToHex(rgb), 'HEX 往返');
  }
});

test('亮度与 WCAG 对比度', () => {
  near(C.luminance({ r: 255, g: 255, b: 255 }), 1, 1e-9);
  near(C.luminance({ r: 0, g: 0, b: 0 }), 0, 1e-9);
  near(C.contrast({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 }), 21, 1e-6);
  near(C.contrast({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }), 21, 1e-6);
  near(C.contrast({ r: 0x77, g: 0x77, b: 0x77 }, { r: 255, g: 255, b: 255 }), 4.478, 0.01);
  near(C.contrast({ r: 0x4F, g: 0x46, b: 0xE5 }, { r: 255, g: 255, b: 255 }), 6.42, 0.15);
});

/* ============================ 10. 百分比与金融 ============================ */

group('percent-calc / compound-interest：公式与还款表');

const P = TC.percent;
const F = TC.finance;

test('百分比：X 的 Y%、A 是 B 的百分之几、变化百分比', () => {
  eq(P.of(200, 20), 40);
  near(P.of(0.5, 10), 0.05, 1e-12);
  eq(P.whatPercent(40, 200), 20);
  ok(isNaN(P.whatPercent(1, 0)));
  eq(P.changePercent(200, 250), 25);
  eq(P.changePercent(200, 150), -25);
  eq(P.changePercent(200, 200), 0);
  ok(isNaN(P.changePercent(0, 5)));
});

test('百分比：增减 / 折扣 / 利润率', () => {
  near(P.applyPercent(199, -20), 159.2, 1e-9);
  near(P.applyPercent(100, 10), 110, 1e-12);
  near(P.applyPercent(100, -100), 0, 1e-12);
  const pr = P.profit(100, 150);
  eq(pr.profit, 50);
  near(pr.marginOnCost, 50, 1e-12);
  near(pr.marginOnPrice, 100 / 3, 1e-9);
  const loss = P.profit(150, 100);
  eq(loss.profit, -50);
  near(loss.marginOnCost, -100 / 3, 1e-9);
});

test('复利：终值 / 有效年利率 / 每期追加 / 连续复利', () => {
  let r = F.compound({ principal: 1000, annualRatePct: 10, years: 1, frequency: 1, contribution: 0 });
  near(r.finalValue, 1100, 1e-9);
  near(r.totalContrib, 1000, 1e-12);
  near(r.totalInterest, 100, 1e-9);
  near(r.effectiveRate, 10, 1e-9);

  r = F.compound({ principal: 1000, annualRatePct: 10, years: 10, frequency: 1, contribution: 0 });
  near(r.finalValue, 1000 * Math.pow(1.1, 10), 1e-6);

  r = F.compound({ principal: 1000, annualRatePct: 12, years: 1, frequency: 12, contribution: 0 });
  near(r.finalValue, 1126.8250301319698, 1e-6);
  near(r.effectiveRate, 12.682503013196978, 1e-6);

  r = F.compound({ principal: 0, annualRatePct: 12, years: 1, frequency: 12, contribution: 1000 });
  near(r.finalValue, 12682.503013196978, 1e-6);
  near(r.totalContrib, 12000, 1e-9);
  near(r.totalInterest, 682.503013196978, 1e-6);

  r = F.compound({ principal: 1000, annualRatePct: 10, years: 1, frequency: 0, contribution: 0 });
  near(r.finalValue, 1000 * Math.exp(0.1), 1e-9);
  near(r.effectiveRate, (Math.exp(0.1) - 1) * 100, 1e-9);

  r = F.compound({ principal: 1000, annualRatePct: 0, years: 5, frequency: 12, contribution: 100 });
  near(r.finalValue, 1000 + 100 * 60, 1e-9, '零利率时只累计本金');
  near(r.totalInterest, 0, 1e-9);
});

test('复利年度成长表', () => {
  const list = F.compoundSchedule({ principal: 1000, annualRatePct: 10, years: 3, frequency: 1, contribution: 0 });
  eq(list.length, 3);
  near(list[0].balance, 1100, 1e-9);
  near(list[1].balance, 1210, 1e-9);
  near(list[2].balance, 1331, 1e-9);
  near(list[2].contribute, 1000, 1e-9);
  near(list[2].interest, 331, 1e-9);
  eq(list[2].year, 3);
});

test('贷款：等额本息（月供、总利息、首期明细、明细分摊闭合）', () => {
  const opts = { amount: 1000000, annualRatePct: 3.9, months: 360, method: 'equalPayment' };
  const res = F.loan(opts);
  const i = 0.039 / 12;
  const expectMonthly = 1000000 * i * Math.pow(1 + i, 360) / (Math.pow(1 + i, 360) - 1);
  near(res.monthly, expectMonthly, 1e-9);
  near(res.monthly, 4716.9, 1.0, '百万元 30 年 3.9% 月供约 4717 元');
  near(res.totalPayment, res.monthly * 360, 1e-6);
  near(res.totalInterest, res.totalPayment - 1000000, 1e-6);
  near(res.firstMonth.interest, 1000000 * i, 1e-9);
  near(res.firstMonth.principal, res.monthly - 1000000 * i, 1e-9);

  const rows = F.loanSchedule(opts);
  eq(rows.length, 360);
  let sumP = 0, sumI = 0, sumPay = 0;
  for (const row of rows) { sumP += row.principal; sumI += row.interest; sumPay += row.payment; }
  near(sumP, 1000000, 1e-6, '本金分摊总和 = 贷款额');
  near(sumI, res.totalInterest, 0.02, '利息总和 = 总利息');
  near(sumPay, res.totalPayment, 1e-6);
  near(rows[359].balance, 0, 1e-9, '末期余额归零');
  near(rows[0].payment, res.monthly, 1e-9);
  near(rows[0].interest, 3250, 1e-9);

  const zero = F.loan({ amount: 12000, annualRatePct: 0, months: 12, method: 'equalPayment' });
  near(zero.monthly, 1000, 1e-9);
  near(zero.totalInterest, 0, 1e-9);
});

test('贷款：等额本金（首末月、递减额、总利息、闭合）', () => {
  const opts = { amount: 120000, annualRatePct: 6, months: 12, method: 'equalPrincipal' };
  const res = F.loan(opts);
  near(res.monthlyPrincipal, 10000, 1e-9);
  near(res.firstPayment, 10600, 1e-9);
  near(res.lastPayment, 10050, 1e-9);
  near(res.decreasePerMonth, 50, 1e-9);
  near(res.totalInterest, 3900, 1e-9);
  near(res.totalPayment, 123900, 1e-9);
  near(res.firstMonth.interest, 600, 1e-9);

  const rows = F.loanSchedule(opts);
  eq(rows.length, 12);
  let sumP = 0, sumI = 0;
  for (const row of rows) { sumP += row.principal; sumI += row.interest; }
  near(sumP, 120000, 1e-6);
  near(sumI, 3900, 1e-6);
  near(rows[0].payment, 10600, 1e-9);
  near(rows[11].payment, 10050, 1e-9);
  near(rows[11].balance, 0, 1e-9);
});

test('贷款年度汇总', () => {
  const rows = F.loanSchedule({ amount: 1000000, annualRatePct: 3.9, months: 360, method: 'equalPayment' });
  const yearly = F.yearlyFromMonthly(rows);
  eq(yearly.length, 30, '360 期 → 30 年');
  near(yearly[0].balance, rows[11].balance, 1e-9);
  near(yearly[29].balance, 0, 1e-9);
  let total = 0;
  for (const y of yearly) total += y.interest;
  near(total, rows.reduce((s, r) => s + r.interest, 0), 1e-6);
});

/* ============================ 11. ID 与密码 ============================ */

group('uuid / password：随机源、格式与约束');

const ID = TC.id;
const PW = TC.pw;

test('UUID v4：格式、版本位、变体位、唯一性', () => {
  const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const seen = new Set();
  for (let k = 0; k < 2000; k++) {
    const u1 = ID.uuid4();
    ok(re.test(u1), '格式不符：' + u1);
    seen.add(u1);
  }
  eq(seen.size, 2000, '2000 个无重复');
  eq(ID.formatUuid('01234567-89ab-4cde-8f01-23456789abcd', true, true), '0123456789AB4CDE8F0123456789ABCD');
  eq(ID.formatUuid('01234567-89ab-4cde-8f01-23456789abcd', false, false), '01234567-89ab-4cde-8f01-23456789abcd');
});

test('ULID：26 位 Crockford Base32、时间戳前缀可还原、唯一性', () => {
  const re = /^[0-9A-HJKMNP-TV-Z]{26}$/;
  const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const t0 = 1700000000000;
  const u1 = ID.ulid(t0);
  ok(re.test(u1), '格式不符：' + u1);
  let time = 0;
  for (let k = 0; k < 10; k++) time = time * 32 + CROCK.indexOf(u1[k]);
  eq(time, t0, '前 10 位可还原毫秒时间戳');
  const seen = new Set();
  for (let k = 0; k < 1000; k++) seen.add(ID.ulid());
  eq(seen.size, 1000);
  ok(!/[ILOU]/.test(u1), '不含易混淆字符 I L O U');
});

test('NanoID：21 位、64 字符表、唯一性', () => {
  eq(ID.nanoAlphabet.length, 64);
  eq(new Set(ID.nanoAlphabet.split('')).size, 64, '字母表无重复字符');
  const re = /^[A-Za-z0-9_-]{21}$/;
  const seen = new Set();
  for (let k = 0; k < 1000; k++) {
    const n = ID.nanoid();
    ok(re.test(n), '格式不符：' + n);
    seen.add(n);
  }
  eq(seen.size, 1000);
  eq(ID.nanoid(32).length, 32);
});

test('密码生成：长度、字符集、每类至少一个、熵值', () => {
  const FULL_POOL = Object.keys(PW.SETS).reduce((n, k) => n + PW.SETS[k].length, 0);
  const opts = { length: 16, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false };
  for (let k = 0; k < 100; k++) {
    const r = PW.generate(opts);
    eq(r.password.length, 16);
    ok(/[A-Z]/.test(r.password), '含大写');
    ok(/[a-z]/.test(r.password), '含小写');
    ok(/[0-9]/.test(r.password), '含数字');
    ok(/[^A-Za-z0-9]/.test(r.password), '含符号');
    eq(r.poolSize, FULL_POOL);
    near(r.entropy, 16 * Math.log2(FULL_POOL), 1e-9);
    eq(r.groupCount, 4);
  }
  // 仅数字：不能再出现字母
  for (let k = 0; k < 30; k++) {
    const r = PW.generate({ length: 12, digits: true });
    ok(/^[0-9]{12}$/.test(r.password), '仅数字：' + r.password);
    eq(r.poolSize, 10);
  }
  // 排除易混淆字符
  const amb = new Set(PW.AMBIGUOUS.split(''));
  for (let k = 0; k < 100; k++) {
    const r = PW.generate({ length: 24, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: true });
    for (const ch of r.password) ok(!amb.has(ch), '不应出现易混淆字符 ' + ch + ' in ' + r.password);
    ok(r.poolSize < FULL_POOL);
    ok(/[A-Z]/.test(r.password) && /[a-z]/.test(r.password) && /[0-9]/.test(r.password));
  }
  // 长度恰好等于字符集数量时，每类仍各出现一次
  for (let k = 0; k < 50; k++) {
    const r = PW.generate({ length: 4, upper: true, lower: true, digits: true, symbols: true });
    eq(r.password.length, 4);
    ok(/[A-Z]/.test(r.password) && /[a-z]/.test(r.password) && /[0-9]/.test(r.password) && /[^A-Za-z0-9]/.test(r.password));
  }
});

test('密码生成：非法参数抛错、强度分级', () => {
  throws(() => PW.generate({ length: 12 }), /至少选择一种字符集/);
  throws(() => PW.generate({ length: 3, upper: true, lower: true, digits: true, symbols: true }), /长度不足/);
  throws(() => PW.generate({ length: 0, digits: true }), /长度/);
  eq(PW.strength(30).level, 1);
  eq(PW.strength(50).level, 2);
  eq(PW.strength(70).level, 3);
  eq(PW.strength(100).level, 4);
  eq(PW.strength(100).label, '很强');
});

/* ============================ 12. 静态资源一致性 ============================ */

group('index.html 与资源一致性（零外部依赖 / 相对路径 / file:// 可用）');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function attrValues(source, attr) {
  const out = [];
  const re = new RegExp(attr + '="([^"]+)"', 'g');
  let m;
  while ((m = re.exec(source)) !== null) out.push(m[1]);
  return out;
}

test('index.html 所有 script / link 资源存在，且为相对路径', () => {
  const scripts = attrValues(html, 'src');
  const links = attrValues(html, 'href').filter((h) => h !== '#main' && !h.startsWith('#'));
  ok(scripts.length >= 24, '脚本数量：' + scripts.length);
  for (const ref of scripts.concat(links)) {
    if (ref.startsWith('data:')) continue;
    ok(ref.startsWith('./'), '必须是以 ./ 开头的相对路径：' + ref);
    ok(!ref.startsWith('/') || ref.startsWith('./'), '不允许根绝对路径：' + ref);
    const abs = path.join(ROOT, ref);
    ok(fs.existsSync(abs), '文件不存在：' + ref);
  }
});

test('无外部 CDN / 无 ESM / 无动态 import / 无 fetch', () => {
  ok(!/type="module"/.test(html), '不允许 type="module"');
  ok(!/(?:src|href)\s*=\s*["']https?:/i.test(html), 'index.html 没有指向 http(s) 的 src / href（favicon 的 SVG 命名空间除外）');
  ok(!/url\(\s*["']?https?:/i.test(html), 'index.html 没有内联样式外链 http(s) 资源');
  const jsFiles = ['assets/js/app.js', 'assets/js/registry.js', 'assets/js/utils.js', ...TOOLS.map((t) => 'assets/js/tools/' + t + '.js')];
  for (const rel of jsFiles) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    ok(!/^\s*import\s+/m.test(code), rel + ' 不允许 ESM import');
    ok(!/^\s*export\s+/m.test(code), rel + ' 不允许 ESM export');
    ok(!/\bimport\s*\(/.test(code), rel + ' 不允许动态 import()');
    ok(!/\bfetch\s*\(/.test(code), rel + ' 不允许网络请求 fetch()');
    ok(!/console\.log\s*\(/.test(code), rel + ' 不允许残留 console.log');
  }
  const css = fs.readFileSync(path.join(ROOT, 'assets/css/style.css'), 'utf8');
  ok(!/https?:\/\//.test(css), 'CSS 不引用任何外部 URL（字体 / 图片）');
  ok(!/@import/.test(css), 'CSS 不使用 @import');
});

test('index.html 引入了全部工具脚本，且顺序正确（registry → utils → vendor → tools → app）', () => {
  const scripts = attrValues(html, 'src');
  const idx = (name) => scripts.findIndex((s) => s.endsWith(name));
  ok(idx('registry.js') === 0, 'registry 最先');
  ok(idx('utils.js') === 1);
  ok(idx('vendor/bytes.js') > idx('utils.js'));
  ok(idx('vendor/qrcode.js') > idx('vendor/bytes.js'));
  for (const t of TOOLS) {
    const i = idx('tools/' + t + '.js');
    ok(i > idx('vendor/qrcode.js'), '工具 ' + t + ' 应在 vendor 之后');
    ok(i < idx('app.js'), '工具 ' + t + ' 应在 app.js 之前');
  }
  eq(idx('app.js'), scripts.length - 1, 'app.js 最后加载');
});

test('所有资源引用相对路径、无隐藏文件、无嵌套目录错误', () => {
  for (const t of TOOLS) ok(fs.existsSync(path.join(ROOT, 'assets/js/tools/' + t + '.js')));
  for (const f of ['assets/js/vendor/bytes.js', 'assets/js/vendor/md5.js', 'assets/js/vendor/sha.js', 'assets/js/vendor/qrcode.js']) {
    ok(fs.existsSync(path.join(ROOT, f)), f);
  }
  ok(!fs.existsSync(path.join(ROOT, 'assets/js/app.js.js')));
});

/* ============================ 汇总 ============================ */

console.log('\n════════════════════════════════════');
console.log(`测试完成：通过 ${passed} / 共 ${passed + failed}`);
if (failed) {
  console.log('失败列表：');
  for (const f of failures) console.log('  ✗ [' + f.group + '] ' + f.name + '\n    ' + f.message);
}
process.exitCode = failed ? 1 : 0;
