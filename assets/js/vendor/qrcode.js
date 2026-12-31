/*
 * 工具通 · QR Code 编码器（ISO/IEC 18004，字节模式 UTF-8，版本 1–10，纠错 L/M/Q/H）
 * 纯 JS 实现：GF(256) Reed-Solomon、块交织、矩阵布置、8 种掩码惩罚评分、格式/版本信息 BCH。
 * 挂载于 TCCore.qr.encode / capacity。输出为模块矩阵（不依赖 DOM，Canvas 渲染在 tools/qrcode.js）。
 */
(function (g) {
  'use strict';

  var TC = g.TCCore = g.TCCore || {};
  var B = TC.bytes;
  var qr = TC.qr = {};

  qr.MIN_VERSION = 1;
  qr.MAX_VERSION = 10;
  qr.ECC_LEVELS = ['L', 'M', 'Q', 'H'];
  qr.ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  // 每块纠错码字数（下标 0 = 版本 1）—— ISO/IEC 18004 表 9
  var ECC_PER_BLOCK = {
    L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
    M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
    Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
    H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28]
  };
  // 纠错块数（下标 0 = 版本 1）
  var NUM_BLOCKS = {
    L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
    M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
    Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
    H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8]
  };

  /* ---------------- GF(256) 与 Reed-Solomon ---------------- */

  var GF_EXP = new Uint8Array(512);
  var GF_LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  // 生成多项式 ∏(x - α^i), i = 0..degree-1；返回系数数组（result[0] 为最高次项）
  function rsDivisor(degree) {
    var result = new Array(degree);
    for (var i = 0; i < degree - 1; i++) result[i] = 0;
    result[degree - 1] = 1;
    var root = 1;
    for (i = 0; i < degree; i++) {
      for (var j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }

  // 计算 data 除以 generator 的余数（即纠错码字）
  function rsRemainder(data, divisor) {
    var result = new Array(divisor.length);
    for (var i = 0; i < divisor.length; i++) result[i] = 0;
    for (var k = 0; k < data.length; k++) {
      var factor = data[k] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) {
        result[j] ^= gfMul(divisor[j], factor);
      }
    }
    return result;
  }

  /* ---------------- 版本容量 ---------------- */

  // 去掉功能图形后可放数据的模块数
  function numRawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function numDataCodewords(ver, ecc) {
    return (numRawDataModules(ver) >> 3) - ECC_PER_BLOCK[ecc][ver - 1] * NUM_BLOCKS[ecc][ver - 1];
  }

  // 字节模式下指定版本/纠错级别可容纳的最大字节数
  qr.capacity = function (ver, ecc) {
    var countBits = ver <= 9 ? 8 : 16;
    var bits = numDataCodewords(ver, ecc) * 8 - 4 - countBits;
    return Math.floor(bits / 8);
  };

  function chooseVersion(byteLen, ecc) {
    for (var v = qr.MIN_VERSION; v <= qr.MAX_VERSION; v++) {
      if (byteLen <= qr.capacity(v, ecc)) return v;
    }
    var max = qr.capacity(qr.MAX_VERSION, ecc);
    var err = new Error('内容过长：UTF-8 编码后 ' + byteLen + ' 字节，超出最大容量（版本 ' +
      qr.MAX_VERSION + '，纠错 ' + ecc + ' 时最多 ' + max + ' 字节）');
    err.code = 'TOO_LONG';
    err.byteLength = byteLen;
    err.maxBytes = max;
    throw err;
  }

  /* ---------------- 数据编码与纠错交织 ---------------- */

  function buildCodewords(bytes, ver, ecc) {
    var dataCodewords = numDataCodewords(ver, ecc);
    var capacityBits = dataCodewords * 8;
    var countBits = ver <= 9 ? 8 : 16;
    var bits = [];
    function appendBits(val, len) {
      for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    }
    appendBits(4, 4);                 // 字节模式指示符 0100
    appendBits(bytes.length, countBits);
    for (var i = 0; i < bytes.length; i++) appendBits(bytes[i], 8);
    // 终止符 + 补齐到字节
    var term = Math.min(4, capacityBits - bits.length);
    for (i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [];
    for (i = 0; i < bits.length; i += 8) {
      var b = 0;
      for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    var PAD = [0xEC, 0x11];
    var pi = 0;
    while (data.length < dataCodewords) {
      data.push(PAD[pi]);
      pi ^= 1;
    }

    // 分块 + 纠错 + 交织
    var numBlocks = NUM_BLOCKS[ecc][ver - 1];
    var eccLen = ECC_PER_BLOCK[ecc][ver - 1];
    var rawCodewords = numRawDataModules(ver) >> 3;
    var numShort = numBlocks - (rawCodewords % numBlocks);
    var shortLen = Math.floor(rawCodewords / numBlocks);
    var divisor = rsDivisor(eccLen);
    var blocks = [];
    var dataIdx = 0;
    var maxDataLen = 0;
    for (i = 0; i < numBlocks; i++) {
      var dataLen = shortLen - eccLen + (i < numShort ? 0 : 1);
      var d = data.slice(dataIdx, dataIdx + dataLen);
      dataIdx += dataLen;
      if (dataLen > maxDataLen) maxDataLen = dataLen;
      blocks.push({ data: d, ecc: rsRemainder(d, divisor) });
    }
    var out = [];
    for (var k = 0; k < maxDataLen; k++) {
      for (i = 0; i < numBlocks; i++) {
        if (k < blocks[i].data.length) out.push(blocks[i].data[k]);
      }
    }
    for (k = 0; k < eccLen; k++) {
      for (i = 0; i < numBlocks; i++) out.push(blocks[i].ecc[k]);
    }
    return { codewords: out, dataCodewords: dataCodewords, totalCodewords: rawCodewords };
  }

  /* ---------------- 矩阵构建 ---------------- */

  function alignmentPositions(ver) {
    if (ver === 1) return [];
    var numAlign = Math.floor(ver / 7) + 2;
    var step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var pos = [6];
    for (var p = ver * 4 + 10; pos.length < numAlign; p -= step) pos.splice(1, 0, p);
    return pos;
  }
  qr.alignmentPositions = alignmentPositions;

  function maskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  // 15 位格式信息：BCH(15,5) + 掩码 0x5412；eccBits 见 ECC_FORMAT_BITS
  function formatBits(eccBits, mask) {
    var data = (eccBits << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  qr.formatBits = formatBits;

  // 18 位版本信息（版本 ≥ 7）
  function versionBits(ver) {
    var rem = ver;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    return (ver << 12) | rem;
  }
  qr.versionBits = versionBits;

  function buildMatrix(ver, ecc, codewords) {
    var size = ver * 4 + 17;
    var modules = new Uint8Array(size * size);
    var isFunc = new Uint8Array(size * size);
    var eccBits = qr.ECC_FORMAT_BITS[ecc];
    var r, c;

    function setFunc(row, col, dark) {
      var i = row * size + col;
      modules[i] = dark ? 1 : 0;
      isFunc[i] = 1;
    }

    // 定时图形
    for (var i = 0; i < size; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // 三个定位图形（含分隔符）
    function drawFinder(cr, cc) {
      for (var dr = -4; dr <= 4; dr++) {
        for (var dc = -4; dc <= 4; dc++) {
          var rr = cr + dr, cc2 = cc + dc;
          if (rr < 0 || rr >= size || cc2 < 0 || cc2 >= size) continue;
          var dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(rr, cc2, dist !== 2 && dist !== 4);
        }
      }
    }
    drawFinder(3, 3);
    drawFinder(3, size - 4);
    drawFinder(size - 4, 3);

    // 校正图形
    var pos = alignmentPositions(ver);
    for (r = 0; r < pos.length; r++) {
      for (c = 0; c < pos.length; c++) {
        var last = pos.length - 1;
        if ((r === 0 && c === 0) || (r === 0 && c === last) || (r === last && c === 0)) continue;
        var cr = pos[r], cc3 = pos[c];
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            setFunc(cr + dr, cc3 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    // 格式信息写入（先以掩码 0 占位，确保数据区布置时跳过这些模块）
    function drawFormat(mask) {
      var bits = formatBits(eccBits, mask);
      function bit(k) { return ((bits >>> k) & 1) === 1; }
      for (var k = 0; k <= 5; k++) setFunc(k, 8, bit(k));
      setFunc(7, 8, bit(6));
      setFunc(8, 8, bit(7));
      setFunc(8, 7, bit(8));
      for (k = 9; k < 15; k++) setFunc(8, 14 - k, bit(k));
      // 第二份
      for (k = 0; k < 8; k++) setFunc(8, size - 1 - k, bit(k));
      for (k = 8; k < 15; k++) setFunc(size - 15 + k, 8, bit(k));
      setFunc(size - 8, 8, true); // 固定的暗模块
    }
    drawFormat(0);

    // 版本信息（版本 ≥ 7）
    if (ver >= 7) {
      var vb = versionBits(ver);
      for (var vi = 0; vi < 18; vi++) {
        var on = ((vb >>> vi) & 1) === 1;
        var a = size - 11 + (vi % 3);
        var b = Math.floor(vi / 3);
        setFunc(b, a, on);
        setFunc(a, b, on);
      }
    }

    // 数据位之字形布置
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    function nextBit() {
      if (bitIndex >= totalBits) return 0;
      var v = (codewords[bitIndex >> 3] >>> (7 - (bitIndex & 7))) & 1;
      bitIndex++;
      return v;
    }
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var col = right - j;
          var upward = ((right + 1) & 2) === 0;
          var row = upward ? size - 1 - vert : vert;
          var idx = row * size + col;
          if (!isFunc[idx]) modules[idx] = nextBit();
        }
      }
    }

    // 掩码评估
    function applyMask(mask) {
      for (var rr2 = 0; rr2 < size; rr2++) {
        for (var cc4 = 0; cc4 < size; cc4++) {
          var ii = rr2 * size + cc4;
          if (!isFunc[ii] && maskBit(mask, rr2, cc4)) modules[ii] ^= 1;
        }
      }
    }

    function penaltyScore() {
      var score = 0, rr, cc, k;
      // 规则 1：同色连续 ≥5
      for (rr = 0; rr < size; rr++) {
        var run = 1;
        for (cc = 1; cc < size; cc++) {
          if (modules[rr * size + cc] === modules[rr * size + cc - 1]) {
            run++;
            if (run === 5) score += 3;
            else if (run > 5) score += 1;
          } else run = 1;
        }
      }
      for (cc = 0; cc < size; cc++) {
        var run2 = 1;
        for (rr = 1; rr < size; rr++) {
          if (modules[rr * size + cc] === modules[(rr - 1) * size + cc]) {
            run2++;
            if (run2 === 5) score += 3;
            else if (run2 > 5) score += 1;
          } else run2 = 1;
        }
      }
      // 规则 2：2×2 同色块
      for (rr = 0; rr < size - 1; rr++) {
        for (cc = 0; cc < size - 1; cc++) {
          var v = modules[rr * size + cc];
          if (v === modules[rr * size + cc + 1] && v === modules[(rr + 1) * size + cc] &&
            v === modules[(rr + 1) * size + cc + 1]) score += 3;
        }
      }
      // 规则 3：类定位图形 10111010000 / 00001011101
      var line = new Uint8Array(size);
      function scanLine(buf) {
        for (var s = 0; s + 11 <= size; s++) {
          if (buf[s] === 1 && buf[s + 1] === 0 && buf[s + 2] === 1 && buf[s + 3] === 1 && buf[s + 4] === 1 &&
            buf[s + 5] === 0 && buf[s + 6] === 1 && buf[s + 7] === 0 && buf[s + 8] === 0 && buf[s + 9] === 0 && buf[s + 10] === 0) {
            score += 40;
          } else if (buf[s] === 0 && buf[s + 1] === 0 && buf[s + 2] === 0 && buf[s + 3] === 0 && buf[s + 4] === 1 &&
            buf[s + 5] === 0 && buf[s + 6] === 1 && buf[s + 7] === 1 && buf[s + 8] === 1 && buf[s + 9] === 0 && buf[s + 10] === 1) {
            score += 40;
          }
        }
      }
      for (rr = 0; rr < size; rr++) {
        for (k = 0; k < size; k++) line[k] = modules[rr * size + k];
        scanLine(line);
      }
      for (cc = 0; cc < size; cc++) {
        for (k = 0; k < size; k++) line[k] = modules[k * size + cc];
        scanLine(line);
      }
      // 规则 4：明暗比例偏离 50%
      var dark = 0;
      for (k = 0; k < modules.length; k++) dark += modules[k];
      var total = size * size;
      score += Math.floor(Math.abs(dark * 20 - total * 10) / total) * 10;
      return score;
    }

    var bestMask = 0;
    var bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m);
      drawFormat(m);
      var sc = penaltyScore();
      if (sc < bestScore) { bestScore = sc; bestMask = m; }
      applyMask(m); // 还原
    }
    applyMask(bestMask);
    drawFormat(bestMask);

    return { modules: modules, size: size, mask: bestMask };
  }

  /* ---------------- 对外入口 ---------------- */

  qr.encode = function (text, opts) {
    opts = opts || {};
    var ecc = opts.ecc || 'M';
    if (!ECC_PER_BLOCK[ecc]) throw new Error('不支持的纠错级别：' + ecc);
    var bytes = B.utf8Encode(text);
    var ver = opts.version || chooseVersion(bytes.length, ecc);
    if (ver < qr.MIN_VERSION || ver > qr.MAX_VERSION) throw new Error('版本超出范围（仅支持 1–10）');
    if (bytes.length > qr.capacity(ver, ecc)) {
      var e = new Error('内容超出所选版本容量');
      e.code = 'TOO_LONG';
      throw e;
    }
    var cw = buildCodewords(bytes, ver, ecc);
    var mat = buildMatrix(ver, ecc, cw.codewords);
    return {
      version: ver,
      ecc: ecc,
      mask: mat.mask,
      size: mat.size,
      modules: mat.modules,
      bytes: bytes,
      byteLength: bytes.length,
      dataCodewords: cw.dataCodewords,
      totalCodewords: cw.totalCodewords,
      capacity: qr.capacity(ver, ecc)
    };
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
