/*
 * 工具通 · 浏览器实机检查（可选，开发用）
 * 用本机 Edge / Chrome 无头模式 + CDP 打开真实页面，检查：
 *   1) 首页与 17 个工具页无 console 报错 / 未捕获异常，工作区正常挂载
 *   2) 关键交互（搜索、主题切换、「/」聚焦、各工具输入 → 输出）
 *   3) 未知路由回首页并提示；窄屏（390px）无横向溢出；file:// 直开可用
 * 用法：node tests/browser-check.mjs
 * 环境变量 BROWSER_PATH 可指定浏览器可执行文件。
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EMU = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TOOLS = [
  'word-count', 'case-convert', 'text-dedupe', 'regex-test',
  'json-format', 'base64', 'url-codec', 'timestamp',
  'qrcode', 'uuid', 'password', 'hash',
  'unit-convert', 'color-convert', 'percent-calc', 'compound-interest',
  'browser-support'
];

if (!fs.existsSync(EMU)) {
  console.log('[skip] 未找到浏览器：' + EMU + '（可用 BROWSER_PATH 指定）');
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
let passed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ✓ ' + name); }
  else { failed++; console.log('  ✗ ' + name + (detail !== undefined ? ' — ' + detail : '')); }
}

/* ---------- 1. 本地静态服务器 ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8', '.ico': 'image/x-icon'
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/index.html';

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

/* ---------- 2. 启动无头浏览器 ---------- */
const cdpPort = await freePort();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'gjt-browser-'));
const edge = spawn(EMU, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-sync',
  '--disable-features=Translate,msEdgeTranslate',
  '--window-size=1280,900', '--remote-debugging-port=' + cdpPort,
  '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore' });

let ws = null;
const pending = new Map();
const waiters = [];
let msgSeq = 1;
let routeErrors = [];
let routeWarnings = [];
const seenErrorTexts = new Set();

function handleEvent(msg) {
  const m = msg.method;
  if (m === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails || {};
    const text = (d.exception && (d.exception.description || d.exception.value)) || d.text || '未知异常';
    routeErrors.push('未捕获异常：' + String(text).split('\n')[0]);
  } else if (m === 'Runtime.consoleAPICalled') {
    const type = msg.params.type;
    const text = (msg.params.args || []).map((a) => (a.value !== undefined ? String(a.value) : (a.description || a.type))).join(' ');
    if (type === 'error') routeErrors.push('console.error：' + text);
    else if (type === 'warning') routeWarnings.push('console.warn：' + text);
  } else if (m === 'Log.entryAdded') {
    const e = msg.params.entry;
    if (e.level === 'error') routeErrors.push('日志错误：' + e.text + (e.url ? ' ' + e.url : ''));
  }
  for (let i = 0; i < waiters.length; i++) {
    if (waiters[i].method === m) {
      const w = waiters.splice(i, 1)[0];
      w.resolve(msg.params);
      break;
    }
  }
}

function send(method, params) {
  return new Promise((resolve, reject) => {
    const id = msgSeq++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
}

function waitFor(method, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const w = { method, resolve };
    waiters.push(w);
    setTimeout(() => {
      const i = waiters.indexOf(w);
      if (i >= 0) { waiters.splice(i, 1); reject(new Error('等待事件超时：' + method)); }
    }, timeout);
  });
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) {
    const ex = r.exceptionDetails;
    throw new Error('页面内求值出错：' + ((ex.exception && ex.exception.description) || ex.text));
  }
  return r.result ? r.result.value : undefined;
}

let navSeq = 0;
async function goto(url) {
  routeErrors = [];
  routeWarnings = [];
  // 在 # 之前插入唯一的查询串，强制每次都是整页加载（hash 路由本身不会触发 load）
  const hi = url.indexOf('#');
  const base = hi >= 0 ? url.slice(0, hi) : url;
  const hash = hi >= 0 ? url.slice(hi) : '';
  const full = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'r=' + (++navSeq) + hash;
  const loaded = waitFor('Page.loadEventFired', 15000);
  await send('Page.navigate', { url: full });
  await loaded;
  await sleep(120);
  // 注入测试辅助：设置值并派发 input/change
  await evaluate(`window.__t = {
    set(id, v) { var el = typeof id === 'string' ? document.getElementById(id) : id; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el; },
    clickText(t) { var b = [].slice.call(document.querySelectorAll('button')).filter(function (x) { return x.textContent.trim() === t; })[0]; if (!b) return false; b.click(); return true; },
    text(sel) { var e = document.querySelector(sel); return e ? e.textContent.trim() : null; }
  }; true`);
}

try {
  // 等 CDP 端口就绪
  let targets = null;
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + cdpPort + '/json/list');
      const list = await res.json();
      if (Array.isArray(list) && list.some((t) => t.type === 'page')) { targets = list; break; }
    } catch { /* 还没起来 */ }
    await sleep(150);
  }
  if (!targets) throw new Error('CDP 端口未就绪（' + cdpPort + '）');
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('WebSocket 连接失败')); });
  ws.onmessage = (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) p.reject(new Error('CDP 错误：' + JSON.stringify(msg.error)));
      else p.resolve(msg.result);
    } else {
      handleEvent(msg);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  /* ---------- 3. 首页 ---------- */
  console.log('\n── 首页（桌面 1280×900）');
  await goto(BASE + '#/');
  check('17 张工具卡片', (await evaluate(`document.querySelectorAll('#tool-grid .tool-card').length`)) === 17);
  check('6 个分类 chips（全部 + 5 类）', (await evaluate(`document.querySelectorAll('.chips .chip').length`)) === 6);
  const heroText = await evaluate(`(document.querySelector('.hero') || {}).textContent || ''`);
  check('品牌区含「工具通」与标语', heroText.indexOf('工具通') >= 0 && heroText.length > 20, heroText.slice(0, 60));
  check('首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  const search1 = await evaluate(`(function () {
    __t.set('search-input', '二维码');
    var n = document.querySelectorAll('#tool-grid .tool-card').length;
    return n;
  })()`);
  check('搜索「二维码」过滤到 1~2 个结果', search1 >= 1 && search1 < 17, '实际 ' + search1 + ' 张');
  const search2 = await evaluate(`(function () {
    __t.set('search-input', 'zzzz-不存在-jjjj');
    var empty = !!document.querySelector('#view .empty');
    var n = document.querySelectorAll('#tool-grid .tool-card').length;
    return { empty: empty, n: n };
  })()`);
  check('搜索无结果时显示空状态', search2.empty && search2.n === 0, JSON.stringify(search2));
  const search3 = await evaluate(`(function () {
    __t.set('search-input', '');
    return document.querySelectorAll('#tool-grid .tool-card').length;
  })()`);
  check('清空搜索后恢复 17 张卡片', search3 === 17, '实际 ' + search3);

  const slash = await evaluate(`(function () {
    document.body.focus();
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    var focused = document.activeElement && document.activeElement.id === 'search-input';
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    return focused;
  })()`);
  check('按「/」聚焦搜索框', slash);

  const themeRes = await evaluate(`(function () {
    var before = document.documentElement.getAttribute('data-theme');
    var btn = document.getElementById('theme-toggle');
    btn.click();
    var after = document.documentElement.getAttribute('data-theme');
    var stored = null;
    try { stored = localStorage.getItem('toolhub.theme'); } catch (e) {}
    btn.click();
    var back = document.documentElement.getAttribute('data-theme');
    return { before: before, after: after, stored: stored, back: back };
  })()`);
  check('主题切换：data-theme 翻转并写入 localStorage', themeRes.after !== themeRes.before && themeRes.stored === themeRes.after && themeRes.back === themeRes.before, JSON.stringify(themeRes));
  check('主题切换无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 4. 17 个工具页：挂载 + 无报错 ---------- */
  console.log('\n── 17 个工具页挂载检查');
  for (const id of TOOLS) {
    await goto(BASE + '#/t/' + id);
    const info = await evaluate(`(function () {
      var ws = document.querySelector('.tool-workspace');
      var h1 = document.querySelector('.tool-page h1');
      var crumb = document.querySelector('.breadcrumb [aria-current="page"]');
      var related = document.querySelectorAll('.related .related-item').length;
      return {
        ws: !!ws,
        kids: ws ? ws.children.length : 0,
        controls: ws ? ws.querySelectorAll('button, input, textarea, select, canvas').length : 0,
        h1: h1 ? h1.textContent.trim() : '',
        crumb: crumb ? crumb.textContent.trim() : '',
        loadErr: !!document.querySelector('.load-error'),
        related: related,
        title: document.title
      };
    })()`);
    const errText = routeErrors.join(' | ');
    const good = info.ws && info.kids > 0 && info.controls > 0 && info.h1.length > 0 && info.crumb === info.h1 && !info.loadErr && routeErrors.length === 0 && info.related <= 4;
    check('#' + id + ' 挂载 + 交互控件 ' + info.controls + ' 个 + 无报错', good, JSON.stringify(info) + ' ' + errText);
  }

  // 最近使用：访问过 17 个工具后，回首页最多显示 6 个
  await goto(BASE + '#/');
  const recent = await evaluate(`(function () {
    var items = document.querySelectorAll('#recent-list .recent-item').length;
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem('toolhub.recent') || '[]'); } catch (e) {}
    return { items: items, stored: stored };
  })()`);
  check('最近使用：最多 6 个且已持久化', recent.items === 6 && Array.isArray(recent.stored) && recent.stored.length === 6, JSON.stringify(recent));

  /* ---------- 5. 关键交互 ---------- */
  console.log('\n── 工具交互（输入 → 输出）');
  const interactions = [];
  function inter(name, id, fn, extra) {
    interactions.push({ name, id, fn, extra });
  }

  inter('字数统计：输入后统计卡更新，含字符数 12', 'word-count', `(function () {
    __t.set('wc-input', '你好 world 123');
    var card = [].slice.call(document.querySelectorAll('.stat-card')).filter(function (c) { return c.textContent.indexOf('总字符') >= 0; })[0];
    return card ? card.querySelector('.stat-value').textContent.trim() : null;
  })()`, (v) => v === '12');

  inter('大小写转换：默认转大写', 'case-convert', `(function () {
    __t.set('cc-input', 'hello World 123');
    return document.querySelector('.out').textContent.trim();
  })()`, (v) => v === 'HELLO WORLD 123');

  inter('文本去重：去重后只留 b,a', 'text-dedupe', `(function () {
    __t.set('td-input', 'b\\na\\nb\\n\\na');
    return document.querySelector('.out').textContent.trim();
  })()`, (v) => v.replace(/\r/g, '') === 'b\na');

  inter('正则测试：匹配数字并统计数量', 'regex-test', `(function () {
    __t.set('rx-pattern', '\\\\d+');
    __t.set('rx-text', 'a1 b22 c333');
    var summary = document.querySelector('.tool-workspace .msg.ok').textContent;
    return { summary: summary, marks: document.querySelectorAll('.hl-wrap mark').length, list: document.querySelectorAll('.match-list li').length };
  })()`, (v) => v.marks === 3 && v.list === 3 && v.summary.indexOf('找到 3 处') >= 0);

  inter('正则测试：非法正则给出中文错误提示', 'regex-test', `(function () {
    __t.set('rx-pattern', '(abc');
    var e = document.querySelector('.tool-workspace .msg.err');
    return { hidden: e ? e.hidden : null, text: e ? e.textContent : '' };
  })()`, (v) => v.hidden === false && v.text.indexOf('未闭合') >= 0);

  inter('JSON 格式化：非法输入定位行号，合法输入输出缩进', 'json-format', `(async function () {
    __t.set('json-input', '{"a": 1, bad}');
    __t.clickText('格式化');
    var errShown = !document.querySelector('.errbox').hidden;
    var errText = (document.querySelector('.errbox .msg.err') || {}).textContent || '';
    __t.set('json-input', '{"a":1,"b":[1,2]}');
    __t.clickText('格式化');
    var out = document.querySelector('.tool-workspace .out').textContent;
    var errHidden = document.querySelector('.errbox').hidden;
    return { errShown: errShown, errText: errText, out: out, errHidden: errHidden };
  })()`, (v) => v.errShown && v.errText.indexOf('第 1 行') >= 0 && v.errHidden && v.out.indexOf('"a": 1') >= 0 && v.out.indexOf('    2') >= 0);

  inter('Base64：UTF-8 编码「你好」', 'base64', `(function () {
    __t.set('b64-input', '你好');
    // 工作区里还有一个用于十六进制展示的隐藏 .out，取当前可见的那个
    var outs = [].slice.call(document.querySelectorAll('.tool-workspace .out')).filter(function (e) { return !e.closest('[hidden]'); });
    return outs.length ? outs[0].textContent.trim() : null;
  })()`, (v) => v === '5L2g5aW9');

  inter('URL 编解码：encodeURIComponent', 'url-codec', `(function () {
    __t.set('url-input', 'a b&c=中文');
    return document.querySelector('.tool-workspace .out').textContent.trim();
  })()`, (v) => v === 'a%20b%26c%3D%E4%B8%AD%E6%96%87');

  inter('时间戳：实时时钟在走（秒级）', 'timestamp', `(async function () {
    var a = document.querySelector('.ts-big').textContent.trim();
    await new Promise(function (r) { setTimeout(r, 1250); });
    var b = document.querySelector('.ts-big').textContent.trim();
    return { a: a, b: b, ok: /^\\d{2}:\\d{2}:\\d{2}$/.test(a) && a !== b };
  })()`, (v) => v.ok);

  inter('二维码：canvas 实际绘制出像素', 'qrcode', `(function () {
    var c = document.getElementById('qr-canvas');
    if (!c || !c.width) return { drawn: false };
    var url = c.toDataURL('image/png');
    return { drawn: url.length > 2000, w: c.width, meta: (document.querySelector('.qr-meta') || {}).textContent || '' };
  })()`, (v) => v.drawn === true && v.w > 0);

  inter('UUID：默认生成 5 行', 'uuid', `(function () {
    var out = document.querySelector('.out.id-out');
    var lines = out ? out.textContent.trim().split(/\\n+/).filter(Boolean) : [];
    return { n: lines.length, first: lines[0] || '', re: lines.every(function (l) { return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(l); }) };
  })()`, (v) => v.n === 5 && v.re === true);

  inter('密码：默认 16 位且四类字符齐全', 'password', `(function () {
    var s = document.getElementById('pw-output').textContent.trim();
    return { len: s.length, four: /[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s) && /[^A-Za-z0-9]/.test(s) };
  })()`, (v) => v.len === 16 && v.four === true);

  inter('哈希：MD5("abc") 正确且 SHA-256 也有输出', 'hash', `(async function () {
    __t.set('hash-input', 'abc');
    await new Promise(function (r) { setTimeout(r, 350); });
    var cells = [].slice.call(document.querySelectorAll('.hash-table .h-val')).map(function (e) { return e.textContent.trim(); });
    return { md5: cells[0] || '', sha256: cells[2] || '', n: cells.length };
  })()`, (v) => v.n === 5 && v.md5 === '900150983cd24fb0d6963f7d28e17f72' && v.sha256 === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

  inter('单位换算：长度 1 米 → 其他单位有数值', 'unit-convert', `(function () {
    var rows = [].slice.call(document.querySelectorAll('.unit-row'));
    var mRow = rows.filter(function (r) { return r.textContent.indexOf('米') >= 0 && r.querySelector('.unit-sym') && r.querySelector('.unit-sym').textContent === 'm'; })[0] || rows[3];
    __t.set(mRow.querySelector('.unit-input'), '1');
    var vals = {};
    rows.forEach(function (r) {
      var sym = r.querySelector('.unit-sym');
      if (sym) vals[sym.textContent] = r.querySelector('.unit-input').value;
    });
    return vals;
  })()`, (v) => v.m === '1' && Number(v.mm) === 1000 && Number(v.km) === 0.001 && Number(v.cm) === 100);

  inter('颜色转换：HEX #ff0000 → rgb(255,0,0) / hsl(0,100%,50%)', 'color-convert', `(function () {
    __t.set('col-hex', '#ff0000');
    return {
      r: document.getElementById('col-r').value, g: document.getElementById('col-g').value, b: document.getElementById('col-b').value,
      h: document.getElementById('col-h').value, s: document.getElementById('col-s').value, l: document.getElementById('col-l').value,
      out: document.querySelector('.color-layout').parentNode.textContent.indexOf('#FF0000') >= 0
    };
  })()`, (v) => v.r === '255' && v.g === '0' && v.b === '0' && v.h === '0' && v.s === '100' && v.l === '50');

  inter('百分比：200 的 15% = 30', 'percent-calc', `(function () {
    __t.set('pc-x', '200');
    __t.set('pc-y', '15');
    return document.querySelector('.calc-card .calc-value').textContent.trim();
  })()`, (v) => v === '30');

  inter('复利：默认参数有终值 KPI', 'compound-interest', `(function () {
    var v = document.querySelector('.fin-kpis .kpi-value');
    return v ? v.textContent.trim() : null;
  })()`, (v) => !!v && v !== '—' && /\d/.test(v) && v.length > 4);

  inter('浏览器支持检测：40+ 项分组、汇总统计与环境信息', 'browser-support', `(function () {
    return {
      items: document.querySelectorAll('.bs-item').length,
      groups: document.querySelectorAll('.bs-group').length,
      pills: document.querySelectorAll('.bs-pill').length,
      env: document.querySelectorAll('.env-item').length
    };
  })()`, (v) => v.items >= 40 && v.groups === 4 && v.pills === 4 && v.env >= 15);

  for (const it of interactions) {
    await goto(BASE + '#/t/' + it.id);
    try {
      const val = await evaluate(it.fn);
      check(it.name, it.extra(val), JSON.stringify(val));
    } catch (e) {
      check(it.name, false, '执行出错：' + e.message);
    }
    check('  ↳ ' + it.id + ' 交互过程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
  }

  /* ---------- 6. 未知路由 ---------- */
  console.log('\n── 未知路由与容错');
  await goto(BASE + '#/t/no-such-tool');
  await sleep(250);
  let r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#tool-grid .tool-card').length, toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知工具 id 回首页并提示', r.hash === '#/' && r.cards === 17 && r.toast.length > 0, JSON.stringify(r));
  await goto(BASE + '#/whatever/page');
  await sleep(250);
  r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#tool-grid .tool-card').length, toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知路径回首页并提示', r.hash === '#/' && r.cards === 17 && r.toast.length > 0, JSON.stringify(r));

  // 直达工具页（刷新场景由 goto 的整页加载覆盖）
  await goto(BASE + '#/t/qrcode');
  r = await evaluate(`(function () {
    return { h1: (document.querySelector('.tool-page h1') || {}).textContent || '', ws: !!document.querySelector('.tool-workspace') && document.querySelector('.tool-workspace').children.length > 0 };
  })()`);
  check('直达 #/t/qrcode 整页加载正常（刷新可用）', r.h1 === '二维码生成' && r.ws, JSON.stringify(r));

  /* ---------- 7. 窄屏（390×844） ---------- */
  console.log('\n── 移动端 390×844 无横向溢出');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const hash of ['#/', '#/t/json-format', '#/t/unit-convert', '#/t/compound-interest', '#/t/browser-support', '#/t/qrcode']) {
    await goto(BASE + hash);
    const m = await evaluate(`(function () {
      var de = document.documentElement;
      return { sw: de.scrollWidth, iw: window.innerWidth, bodySw: document.body.scrollWidth };
    })()`);
    check('390px ' + hash + ' 无横向溢出（' + m.sw + ' ≤ ' + m.iw + '）', m.sw <= m.iw + 1, JSON.stringify(m));
  }
  await send('Emulation.clearDeviceMetricsOverride');

  /* ---------- 8. file:// 直开 ---------- */
  console.log('\n── file:// 双击直开');
  const fileBase = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await goto(fileBase + '#/');
  const f1 = await evaluate(`document.querySelectorAll('#tool-grid .tool-card').length`);
  check('file:// 首页 17 张卡片', f1 === 17, '实际 ' + f1);
  check('file:// 首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
  await goto(fileBase + '#/t/qrcode');
  const f2 = await evaluate(`(function () {
    var c = document.getElementById('qr-canvas');
    return { ws: !!document.querySelector('.tool-workspace') && document.querySelector('.tool-workspace').children.length > 0, canvas: !!(c && c.width > 0 && c.toDataURL('image/png').length > 2000) };
  })()`);
  check('file:// 工具页（二维码）挂载并绘制', f2.ws && f2.canvas, JSON.stringify(f2));
  await goto(fileBase + '#/t/hash');
  await evaluate(`__t.set('hash-input', 'abc')`);
  await sleep(350);
  const f3 = await evaluate(`(function () { var e = document.querySelector('.hash-table .h-val'); return e ? e.textContent.trim() : null; })()`);
  check('file:// 哈希工具可用（MD5）', f3 === '900150983cd24fb0d6963f7d28e17f72', String(f3));
  check('file:// 工具页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
} catch (e) {
  failed++;
  console.log('\n[异常] ' + (e && e.stack ? e.stack : e));
} finally {
  try { ws && ws.close(); } catch { /* ignore */ }
  try { edge.kill(); } catch { /* ignore */ }
  try { server.close(); } catch { /* ignore */ }
  await sleep(300);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch { /* 浏览器可能还占着，留给系统清理 */ }
}

console.log('\n════════════════════════════════════');
console.log('浏览器检查完成：通过 ' + passed + ' / 共 ' + (passed + failed));
if (failed > 0) process.exit(1);
