/*
 * 工具通 · 浏览器实机检查 v4.1（开发用，无浏览器自动 skip）
 * 用本机 Edge / Chrome 无头模式 + CDP 打开真实页面，检查：
 *   1) 首页：无搜索框、8 张版块卡片（关于第一、无公告卡）、公告大框居中直呈 4 条公告、按 / 不聚焦
 *   2) 主题切换（浅色 / 深色 + localStorage）
 *   3) 公告大框内的站内跳转（「前往工具版块 →」「前往数学版块 →」）
 *   4) 关于页：站点定位 / 8 版块导览 / 站点信息（v4.1）与更新记录（v4.1 / v4 / v3 / v2）/ 仓库与在线地址链接（同页打开、无 target）
 *   5) 逐一点开 8 个版块：标题、条目数（数学 5 / 物理 20）、空版块占位
 *   6) 工具版块 / 英语版块：2 + 1 条目、外链 URL 精确、无 target=_blank、点击不被 SPA 拦截
 *   7) 数学版块 / 物理版块：kind=page 站内页面卡片（href 精确、无 target、aria-label、不劫持点击）
 *   7.5) 站内页面卡片差异化：左侧 3px 主题色指示条 / 更明显图标底色 / 主题色「打开 →」，与工具卡、外链卡不同；键盘 Tab 聚焦可见轮廓
 *   8) 浏览器功能支持检测页（116 项）、内置工具入口、重新检测
 *   9) 直接访问独立页面：真题页（WebP 全部加载）与物理概念页（本地 MathJax 公式、canvas 非空白、无外站请求）
 *  10) 最近打开（最多 6 条、localStorage 持久化、旧 notice 版块记录被丢弃）
 *  11) 未知版块 / 未知工具 / 未知路由 / 已取消的 #/s/notice / #main 容错
 *  12) 390px 无横向溢出（含公告大框、关于页、数学/物理版块、真题页与概念页）；file:// 直开可用；全程无 console 报错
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

const URL_SCORE = 'https://kuskaya1.github.io/score-query/';
const URL_WORD = 'https://kuskaya1.github.io/wordquery/';
const URL_REPO = 'https://github.com/kuskaya1/gongjutong';
const URL_SITE = 'https://kuskaya1.github.io/gongjutong/';

// 版块顺序、名称、条目数、徽标文案与条目类型（与 assets/js/sections.js 对应）
const SECTIONS = [
  { id: 'about', name: '关于', items: 0, badge: '关于本站', layout: 'about' },
  { id: 'tools', name: '工具', items: 2, badge: '2 项' },
  { id: 'chinese', name: '语文', items: 0, badge: '筹备中' },
  { id: 'math', name: '数学', items: 5, badge: '5 项' },
  { id: 'english', name: '英语', items: 1, badge: '1 项' },
  { id: 'physics', name: '物理', items: 20, badge: '20 项' },
  { id: 'chemistry', name: '化学', items: 0, badge: '筹备中' },
  { id: 'geography', name: '地理', items: 0, badge: '筹备中' }
];

// 数学 / 物理版块的站内页面卡片 href（顺序与 sections.js 的 items 一致）
const MATH_HREFS = [
  'pages/gaokao/math/2022-zhejiang/index.html',
  'pages/gaokao/math/2023-xinkao1/index.html',
  'pages/gaokao/math/2024-xinkao1/index.html',
  'pages/gaokao/math/2025-xinkao1/index.html',
  'pages/gaokao/math/2026-xinkao1/index.html'
];
const PHYSICS_EXAM_HREFS = [
  'pages/gaokao/physics/2022-zhejiang-jan/index.html',
  'pages/gaokao/physics/2022-zhejiang-jun/index.html',
  'pages/gaokao/physics/2023-zhejiang-jan/index.html',
  'pages/gaokao/physics/2023-zhejiang-jun/index.html',
  'pages/gaokao/physics/2024-zhejiang-jan/index.html',
  'pages/gaokao/physics/2024-zhejiang-jun/index.html',
  'pages/gaokao/physics/2025-zhejiang-jan/index.html',
  'pages/gaokao/physics/2025-zhejiang-jun/index.html',
  'pages/gaokao/physics/2026-zhejiang-jan/index.html',
  'pages/gaokao/physics/2026-zhejiang-jun/index.html'
];
const CONCEPT_HREFS = [
  'pages/concepts/projectile-motion.html',
  'pages/concepts/newtons-laws-of-motion.html',
  'pages/concepts/simple-pendulum.html',
  'pages/concepts/simple-oscillations.html',
  'pages/concepts/conservation-of-energy.html',
  'pages/concepts/conservation-of-momentum.html',
  'pages/concepts/electric-fields.html',
  'pages/concepts/magnetic-fields.html',
  'pages/concepts/orbital-mechanics.html',
  'pages/concepts/double-slit-experiment.html'
];

// 首页公告大框里 4 条公告的标题与正文关键片段（与 sections.js 的 ToolHub.notices 对应）
const NOTICE_TITLES = [
  '数学、物理版块上线：近 5 年浙江高考真题与物理互动笔记',
  'v3 改版上线：公告独立成大框，新增「关于」页',
  '工具栏目上线「成绩查询系统方案」',
  '英语栏目上线「静态单词查询网页实施方案」'
];
const NOTICE_SNIPPETS = [
  '10 个中文交互式物理概念笔记',
  '不再占用版块卡片位',
  '《成绩查询系统方案》',
  '《静态单词查询网页实施方案》'
];
const NOTICE_COUNT = 4;
const BS_ITEM_COUNT = 116;

// 在页面里逐张滚动触发懒加载，等所有 <img> 变成 complete && naturalWidth > 0
const WAIT_IMGS_JS = `(function () {
  document.documentElement.style.scrollBehavior = 'auto';
  var imgs = [].slice.call(document.images);
  return (async function () {
    for (var i = 0; i < imgs.length; i++) {
      if (!(imgs[i].complete && imgs[i].naturalWidth > 0)) {
        imgs[i].setAttribute('loading', 'eager');
        imgs[i].scrollIntoView({ block: 'center' });
        await new Promise(function (r) { setTimeout(r, 180); });
      }
    }
    var t0 = Date.now();
    while (Date.now() - t0 < 8000) {
      if (imgs.every(function (im) { return im.complete && im.naturalWidth > 0; })) break;
      await new Promise(function (r) { setTimeout(r, 120); });
    }
    return {
      n: imgs.length,
      loaded: imgs.filter(function (im) { return im.complete && im.naturalWidth > 0; }).length,
      dims: imgs.map(function (im) { return im.naturalWidth + 'x' + im.naturalHeight; })
    };
  })();
})()`;

// 等本地 MathJax 排版出 mjx-container（最多 12 秒）
const WAIT_MJX_JS = `(function () {
  var t0 = Date.now();
  return new Promise(function (resolve) {
    (function poll() {
      var list = [].slice.call(document.querySelectorAll('mjx-container'));
      if (list.length > 0 || Date.now() - t0 > 12000) {
        resolve({ n: list.length, tag: list.length ? list[0].tagName : '', math: list.length ? list[0].textContent.slice(0, 24) : '' });
        return;
      }
      setTimeout(poll, 150);
    })();
  });
})()`;

// 逐个滚动到 canvas 并采样 alpha，返回每个画布的尺寸与非空像素占比（空白画布为 0）
const SAMPLE_CANVASES_JS = `(function () {
  document.documentElement.style.scrollBehavior = 'auto';
  var cs = [].slice.call(document.querySelectorAll('canvas'));
  return (async function () {
    var out = [];
    for (var i = 0; i < cs.length; i++) {
      cs[i].scrollIntoView({ block: 'center' });
      await new Promise(function (r) { setTimeout(r, 420); });
      var c = cs[i];
      var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      var hit = 0, tot = 0;
      for (var k = 3; k < d.length; k += 48) { tot++; if (d[k] > 8) hit++; }
      out.push({ id: c.id, w: c.width, h: c.height, ratio: tot ? +(hit / tot).toFixed(4) : 0 });
    }
    return out;
  })();
})()`;

// 读取当前版块页所有条目卡片的实际渲染样式（用于验证 .entry-page 差异化与工具卡 / 外链卡不受影响）
const ENTRY_STYLE_JS = `(function () {
  function info(c) {
    if (!c) return null;
    var cs = getComputedStyle(c);
    var bar = getComputedStyle(c, '::before');
    var icon = c.querySelector('.entry-icon');
    var go = c.querySelector('.entry-go');
    var r = c.getBoundingClientRect();
    return {
      cls: c.className,
      beforeContent: bar.content, beforePos: bar.position, beforeWidth: bar.width, beforeBg: bar.backgroundImage,
      overflow: cs.overflow, borderColor: cs.borderColor, bg: cs.backgroundColor,
      iconBg: icon ? getComputedStyle(icon).backgroundColor : '',
      goColor: go ? getComputedStyle(go).color : '',
      left: r.left, right: r.right, iw: window.innerWidth
    };
  }
  var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-card'));
  return { n: cards.length, cards: cards.map(info) };
})()`;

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
  '.webp': 'image/webp', '.woff': 'font/woff', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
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
const ORIGIN = 'http://127.0.0.1:' + server.address().port;
const BASE = ORIGIN + '/index.html';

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
let navRequests = [];

function handleEvent(msg) {
  const m = msg.method;
  if (m === 'Network.requestWillBeSent') {
    navRequests.push(msg.params.request.url);
  } else if (m === 'Runtime.exceptionThrown') {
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
    if (e.level === 'error') {
      // jsDelivr CDN 尝试失败（404 / 网络不可达）是「CDN 优先 + 本地回退」机制的预期路径，不算报错
      if (((e.url || '') + ' ' + (e.text || '')).indexOf('jsdelivr.net') >= 0) return;
      routeErrors.push('日志错误：' + e.text + (e.url ? ' ' + e.url : ''));
    }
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

// 模拟一次真实键盘 Tab（验证条目卡片的键盘焦点态）
async function pressTab() {
  const base = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
  await send('Input.dispatchKeyEvent', Object.assign({ type: 'rawKeyDown' }, base));
  await send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}

let navSeq = 0;
async function goto(url) {
  routeErrors = [];
  routeWarnings = [];
  navRequests = [];
  // 在 # 之前插入唯一的查询串，强制每次都是整页加载（hash 路由本身不会触发 load）
  const hi = url.indexOf('#');
  const base = hi >= 0 ? url.slice(0, hi) : url;
  const hash = hi >= 0 ? url.slice(hi) : '';
  const full = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'r=' + (++navSeq) + hash;
  const loaded = waitFor('Page.loadEventFired', 15000);
  await send('Page.navigate', { url: full });
  await loaded;
  await sleep(120);
  // 注入测试辅助
  await evaluate(`window.__t = {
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
  await send('Network.enable');

  /* ---------- 3. 首页：8 张版块卡片 + 公告大框 + 无搜索框 ---------- */
  console.log('\n── 首页：8 版块卡片（关于第一）+ 公告大框 + 无搜索框（1280×900）');
  await goto(BASE + '#/');
  const homeInfo = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#section-grid .section-card'));
    var board = document.getElementById('notice-board');
    var noticeItems = [].slice.call(document.querySelectorAll('#notice-board .notice-item'));
    var hero = document.querySelector('.hero');
    var view = document.getElementById('view');
    var vr = view.getBoundingClientRect();
    var vcs = getComputedStyle(view);
    var contentLeft = vr.left + parseFloat(vcs.paddingLeft);
    var contentRight = vr.right - parseFloat(vcs.paddingRight);
    var br = board ? board.getBoundingClientRect() : null;
    var hr = hero ? hero.getBoundingClientRect() : null;
    var bcs = board ? getComputedStyle(board) : null;
    return {
      n: cards.length,
      ids: cards.map(function (c) { return c.getAttribute('data-section'); }),
      names: cards.map(function (c) { return (c.querySelector('.sec-name') || {}).textContent || ''; }),
      badges: cards.map(function (c) { return (c.querySelector('.sec-badge') || {}).textContent || ''; }),
      hrefs: cards.map(function (c) { return c.getAttribute('href'); }),
      icons: cards.map(function (c) { return (c.querySelector('.sec-icon') || {}).textContent || ''; }),
      tagName: cards.length ? cards[0].tagName : '',
      legacy: document.querySelectorAll('.tool-card, #tool-grid, #all-tools-title').length,
      chips: document.querySelectorAll('.chips .chip').length,
      heroText: hero ? hero.textContent : '',
      heroH1: (document.querySelector('.hero h1') || {}).textContent || '',
      title: document.title,
      gridVisible: !document.getElementById('sections-section').hidden,
      // 搜索框相关：一律不允许存在
      inputs: document.querySelectorAll('input, textarea, select, [type="search"]').length,
      searchNodes: document.querySelectorAll('#search-input, .search-box, #search-section, #search-results, #search-empty, #search-count, .result-list').length,
      searchNamed: document.querySelectorAll('[id*="search"], [class*="search"], [name*="search"]').length,
      // 公告大框
      boardExists: !!board,
      boardClass: board ? board.className : '',
      noticeCount: noticeItems.length,
      noticeText: board ? board.textContent : '',
      noticeTitles: noticeItems.map(function (li) { return (li.querySelector('.notice-title') || {}).textContent || ''; }),
      noticeDates: [].slice.call(document.querySelectorAll('#notice-board .notice-date')).map(function (t) { return t.textContent.trim(); }),
      noticeLinks: [].slice.call(document.querySelectorAll('#notice-board .notice-link')).map(function (a) { return a.getAttribute('href'); }),
      boardRect: br ? { left: br.left, right: br.right, top: br.top, bottom: br.bottom, width: br.width, height: br.height } : null,
      heroBottom: hr ? hr.bottom : null,
      contentLeft: contentLeft,
      contentRight: contentRight,
      boardMaxWidth: bcs ? bcs.maxWidth : '',
      boardVisible: board ? (br.width > 0 && br.height > 0 && bcs.display !== 'none' && bcs.visibility !== 'hidden') : false,
      targets: document.querySelectorAll('[target]').length,
      blankAnchors: [].slice.call(document.querySelectorAll('a')).filter(function (a) { return a.getAttribute('target') === '_blank'; }).length,
      sectionCountText: (document.getElementById('section-count') || {}).textContent || ''
    };
  })()`);
  check('首页 8 张版块卡片', homeInfo.n === 8, '实际 ' + homeInfo.n);
  check('卡片顺序为 关于/工具/语文/数学/英语/物理/化学/地理（关于第一、无公告卡）',
    JSON.stringify(homeInfo.ids) === JSON.stringify(SECTIONS.map((s) => s.id)) && homeInfo.names.indexOf('公告') < 0,
    JSON.stringify(homeInfo.ids));
  check('卡片名称正确', JSON.stringify(homeInfo.names) === JSON.stringify(SECTIONS.map((s) => s.name)), JSON.stringify(homeInfo.names));
  check('卡片徽标正确（关于本站 / 2 项 / 5 项 / 1 项 / 20 项 / 筹备中）',
    JSON.stringify(homeInfo.badges) === JSON.stringify(SECTIONS.map((s) => s.badge)), JSON.stringify(homeInfo.badges));
  check('卡片整张可点（<a>，href=#/s/<id>）',
    homeInfo.tagName === 'A' && JSON.stringify(homeInfo.hrefs) === JSON.stringify(SECTIONS.map((s) => '#/s/' + s.id)),
    homeInfo.tagName + ' ' + JSON.stringify(homeInfo.hrefs));
  check('每张卡片都有图标与一句话说明', homeInfo.icons.every((x) => x.length > 0), JSON.stringify(homeInfo.icons));
  check('旧工具卡片网格 / 分类 chips 已不存在', homeInfo.legacy === 0 && homeInfo.chips === 0,
    'legacy=' + homeInfo.legacy + ' chips=' + homeInfo.chips);
  check('首页无搜索框（无 input / 无搜索相关节点或类名）',
    homeInfo.inputs === 0 && homeInfo.searchNodes === 0 && homeInfo.searchNamed === 0,
    'inputs=' + homeInfo.inputs + ' searchNodes=' + homeInfo.searchNodes + ' searchNamed=' + homeInfo.searchNamed);
  check('门户文案：hero 提到 8 个版块、不再提搜索',
    homeInfo.heroText.indexOf('8 个版块') >= 0 && homeInfo.heroText.indexOf('搜索') < 0, homeInfo.heroH1);
  check('版块计数文案：8 个版块 · 28 条内容 · 4 条公告',
    homeInfo.sectionCountText.trim() === '8 个版块 · 28 条内容 · 4 条公告', homeInfo.sectionCountText);
  check('首页默认显示版块网格', homeInfo.gridVisible);
  check('首页存在公告大框（.notice-board）且可见', homeInfo.boardExists && homeInfo.boardVisible &&
    homeInfo.boardClass.indexOf('notice-board') >= 0, homeInfo.boardClass);
  check('公告大框直接呈现 4 条公告（无需点击）', homeInfo.noticeCount === NOTICE_COUNT, '实际 ' + homeInfo.noticeCount);
  check('公告大框含 4 条公告标题', NOTICE_TITLES.every((t) => homeInfo.noticeTitles.indexOf(t) >= 0) &&
    homeInfo.noticeTitles.length === NOTICE_COUNT, JSON.stringify(homeInfo.noticeTitles));
  check('公告大框含 4 条正文关键片段',
    NOTICE_SNIPPETS.every((s) => homeInfo.noticeText.indexOf(s) >= 0), homeInfo.noticeText.slice(0, 120));
  check('公告日期均为 2026-12-31（4 条）',
    homeInfo.noticeDates.length === 4 && homeInfo.noticeDates.every((d) => d === '2026-12-31'), JSON.stringify(homeInfo.noticeDates));
  check('公告大框标题旁标注最新更新时间与条数',
    homeInfo.noticeText.indexOf('最新更新 2026-12-31') >= 0 && homeInfo.noticeText.indexOf('共 4 条') >= 0, homeInfo.noticeText.slice(0, 40));
  check('公告内站内跳转链接依次为 #/s/math、#/s/tools、#/s/english',
    JSON.stringify(homeInfo.noticeLinks) === JSON.stringify(['#/s/math', '#/s/tools', '#/s/english']), JSON.stringify(homeInfo.noticeLinks));
  check('公告大框宽度在 760~880px 且小于内容区宽度',
    homeInfo.boardRect && homeInfo.boardRect.width >= 760 && homeInfo.boardRect.width <= 880 &&
    homeInfo.boardRect.width < (homeInfo.contentRight - homeInfo.contentLeft) - 100 &&
    homeInfo.boardMaxWidth.indexOf('px') > 0,
    JSON.stringify({ w: homeInfo.boardRect && homeInfo.boardRect.width, maxw: homeInfo.boardMaxWidth }));
  const gapL = homeInfo.boardRect.left - homeInfo.contentLeft;
  const gapR = homeInfo.contentRight - homeInfo.boardRect.right;
  check('公告大框水平居中（左右留白近似相等）',
    Math.abs(gapL - gapR) <= 1.5 && gapL > 20, 'left=' + gapL.toFixed(1) + ' right=' + gapR.toFixed(1));
  check('公告大框位于 hero 下方', homeInfo.boardRect.top >= homeInfo.heroBottom - 1,
    'boardTop=' + homeInfo.boardRect.top + ' heroBottom=' + homeInfo.heroBottom);
  check('首页没有任何 target / target=_blank 链接',
    homeInfo.targets === 0 && homeInfo.blankAnchors === 0, 'targets=' + homeInfo.targets);
  check('首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  // v4.2 CDN 加载链路：环境能出网（或 CDN 返回 404）时 registry.js 应先尝试 jsDelivr 再回退本地；
  // CDN 完全不可达时全部直接走本地——两种路径都必须能过
  const cdnTried = navRequests.filter((u) => u.indexOf('jsdelivr.net') >= 0);
  if (cdnTried.length > 0) {
    check('CDN 尝试发生：首页资源先走 jsDelivr（含 registry.js），且 registry.js 的本地回退请求也在（?v=7）',
      cdnTried.some((u) => u.indexOf('registry.js') >= 0) &&
      navRequests.some((u) => u.indexOf(ORIGIN + '/') === 0 && u.indexOf('registry.js?v=7') >= 0),
      JSON.stringify(cdnTried));
  } else {
    check('CDN 未尝试（故障记忆或不可达）：首页资源全部来自本机 server，渲染不受影响',
      navRequests.every((u) => u.indexOf(ORIGIN + '/') === 0),
      JSON.stringify(navRequests.slice(0, 10)));
  }

  const focusRes = await evaluate(`(function () {
    var card = document.querySelector('#section-grid .section-card');
    card.focus();
    var okFocus = document.activeElement === card;
    return { okFocus: okFocus, tabIndex: card.tabIndex, outline: getComputedStyle(card).outlineStyle };
  })()`);
  check('版块卡片键盘可达（可聚焦，tabIndex=0）', focusRes.okFocus && focusRes.tabIndex === 0, JSON.stringify(focusRes));

  const slashRes = await evaluate(`(function () {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    var ae = document.activeElement;
    return {
      activeTag: ae ? ae.tagName.toLowerCase() : '',
      activeId: ae ? ae.id : '',
      isInput: !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT'),
      cards: document.querySelectorAll('#section-grid .section-card').length,
      noticeBoard: !!document.getElementById('notice-board')
    };
  })()`);
  check('按「/」不聚焦任何输入框（首页仍 8 卡片 + 公告大框）',
    slashRes.isInput === false && slashRes.activeTag !== 'input' && slashRes.cards === 8 && slashRes.noticeBoard,
    JSON.stringify(slashRes));

  /* ---------- 4. 主题切换（浅色 / 深色） ---------- */
  console.log('\n── 主题切换（浅色 / 深色）');
  const themeRes = await evaluate(`(function () {
    var card = document.querySelector('#section-grid .section-card');
    var before = document.documentElement.getAttribute('data-theme');
    var bgBefore = getComputedStyle(card).backgroundColor;
    var btn = document.getElementById('theme-toggle');
    btn.click();
    var after = document.documentElement.getAttribute('data-theme');
    var bgAfter = getComputedStyle(card).backgroundColor;
    var boardBg = getComputedStyle(document.getElementById('notice-board')).backgroundColor;
    var stored = null;
    try { stored = localStorage.getItem('toolhub.theme'); } catch (e) {}
    btn.click();
    var back = document.documentElement.getAttribute('data-theme');
    return { before: before, after: after, stored: stored, back: back, bgBefore: bgBefore, bgAfter: bgAfter, boardBg: boardBg };
  })()`);
  check('主题切换：data-theme 翻转、写 localStorage、卡片与公告大框配色随之变化',
    themeRes.after !== themeRes.before && themeRes.stored === themeRes.after &&
    themeRes.back === themeRes.before && themeRes.bgBefore !== themeRes.bgAfter && !!themeRes.boardBg, JSON.stringify(themeRes));
  check('主题切换无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 5. 公告大框内站内跳转 ---------- */
  console.log('\n── 公告大框内站内跳转');
  const noticeJump = await evaluate(`(function () {
    var link = document.querySelector('#notice-board .notice-link[href="#/s/tools"]');
    if (!link) return { found: false };
    link.click();
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve({
          found: true,
          hash: location.hash,
          h1: (document.querySelector('.section-page h1') || {}).textContent || '',
          crumb: (document.querySelector('.breadcrumb [aria-current="page"]') || {}).textContent || ''
        });
      }, 250);
    });
  })()`);
  check('点公告里「前往工具版块 →」进入 #/s/tools',
    noticeJump.found && noticeJump.hash === '#/s/tools' && noticeJump.h1 === '工具' && noticeJump.crumb === '工具',
    JSON.stringify(noticeJump));

  const noticeJumpMath = await evaluate(`(function () {
    location.hash = '#/';
    return new Promise(function (resolve) {
      setTimeout(function () {
        var link = document.querySelector('#notice-board .notice-link[href="#/s/math"]');
        if (!link) { resolve({ found: false }); return; }
        var label = link.textContent.trim();
        link.click();
        setTimeout(function () {
          resolve({
            found: true,
            label: label,
            hash: location.hash,
            h1: (document.querySelector('.section-page h1') || {}).textContent || '',
            crumb: (document.querySelector('.breadcrumb [aria-current="page"]') || {}).textContent || '',
            entries: document.querySelectorAll('#entry-list .entry-card').length,
            pages: document.querySelectorAll('#entry-list .entry-page').length
          });
        }, 280);
      }, 280);
    });
  })()`);
  check('点公告里「前往数学版块 →」进入 #/s/math（5 条 kind=page 卡片）',
    noticeJumpMath.found && noticeJumpMath.label === '前往数学版块 →' && noticeJumpMath.hash === '#/s/math' &&
    noticeJumpMath.h1 === '数学' && noticeJumpMath.crumb === '数学' &&
    noticeJumpMath.entries === 5 && noticeJumpMath.pages === 5, JSON.stringify(noticeJumpMath));
  check('公告跳转过程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 6. 关于页 ---------- */
  console.log('\n── 关于页（首页点「关于」卡片进入 #/s/about）');
  await goto(BASE + '#/');
  const aboutNav = await evaluate(`(function () {
    var card = document.querySelector('#section-grid .section-card[data-section="about"]');
    card.click();
    return new Promise(function (resolve) {
      setTimeout(function () {
        var page = document.querySelector('.about-page');
        var guide = [].slice.call(document.querySelectorAll('#about-guide .guide-item'));
        var links = [].slice.call(document.querySelectorAll('#about-links .about-link'));
        var info = document.getElementById('about-info');
        resolve({
          hash: location.hash,
          h1: (document.querySelector('.section-page h1') || {}).textContent || '',
          crumb: (document.querySelector('.breadcrumb [aria-current="page"]') || {}).textContent || '',
          badge: (document.querySelector('.section-meta .badge') || {}).textContent || '',
          lead: (document.querySelector('.section-lead') || {}).textContent || '',
          hasPage: !!page,
          pageId: page ? page.id : '',
          introText: (document.getElementById('about-intro') || {}).textContent || '',
          blockIds: [].slice.call(document.querySelectorAll('.about-page .about-block')).map(function (b) { return b.id; }),
          blocks: document.querySelectorAll('.about-page .about-block').length,
          guideCount: guide.length,
          guideNames: guide.map(function (g) { return (g.querySelector('.guide-name') || {}).textContent || ''; }),
          guideLinks: [].slice.call(document.querySelectorAll('#about-guide a.guide-item')).map(function (a) { return a.getAttribute('href'); }),
          guideCurrent: document.querySelectorAll('#about-guide .guide-item.is-current[aria-current="page"]').length,
          infoText: info ? info.textContent : '',
          kvRows: document.querySelectorAll('#about-info .kv dt').length,
          changelog: document.querySelectorAll('#about-changelog .changelog-item').length,
          changelogVers: [].slice.call(document.querySelectorAll('#about-changelog .changelog-ver')).map(function (e) { return e.textContent.trim(); }),
          linkCount: links.length,
          linkHrefs: links.map(function (a) { return a.getAttribute('href'); }),
          linkTargets: links.map(function (a) { return a.getAttribute('target'); }),
          linkRels: links.map(function (a) { return a.getAttribute('rel'); }),
          allTargets: document.querySelectorAll('[target]').length,
          blankAnchors: [].slice.call(document.querySelectorAll('a[target="_blank"]')).length,
          emptyPlaceholder: !!document.getElementById('section-empty'),
          entryCards: document.querySelectorAll('#entry-list .entry-card').length,
          backHome: !!document.querySelector('.btn[href="#/"]'),
          boardOnAbout: !!document.getElementById('notice-board'),
          title: document.title
        });
      }, 260);
    });
  })()`);
  check('首页点「关于」卡片 → #/s/about', aboutNav.hash === '#/s/about', JSON.stringify(aboutNav.hash));
  check('关于页标题 / 面包屑 / 徽标 / 导语正确',
    aboutNav.h1 === '关于' && aboutNav.crumb === '关于' && aboutNav.badge === '站点介绍' &&
    aboutNav.lead.indexOf('站点定位') >= 0, JSON.stringify({ h1: aboutNav.h1, badge: aboutNav.badge, lead: aboutNav.lead }));
  check('关于页是站点介绍页（不是条目卡片列表、不是空版块占位）',
    aboutNav.hasPage && aboutNav.emptyPlaceholder === false && aboutNav.entryCards === 0 && aboutNav.backHome, JSON.stringify(aboutNav));
  check('关于页四节齐全：站点定位 / 版块导览 / 站点信息 / 相关链接',
    JSON.stringify(aboutNav.blockIds) === JSON.stringify(['about-intro', 'about-guide', 'about-info', 'about-links']),
    JSON.stringify(aboutNav.blockIds));
  check('站点定位写明纯前端与浏览器本地完成、无后端无追踪',
    aboutNav.introText.indexOf('纯前端') >= 0 && aboutNav.introText.indexOf('浏览器本地') >= 0 &&
    aboutNav.introText.indexOf('没有后端') >= 0 && aboutNav.introText.indexOf('追踪') >= 0,
    aboutNav.introText.slice(0, 80));
  check('版块导览列出全部 8 个版块（7 个可点 + 自己标当前页）',
    aboutNav.guideCount === 8 && aboutNav.guideLinks.length === 7 && aboutNav.guideCurrent === 1 &&
    aboutNav.guideNames.indexOf('工具') >= 0 && aboutNav.guideNames.indexOf('地理') >= 0,
    JSON.stringify(aboutNav.guideNames));
  check('版块导览的链接指向其余 7 个版块',
    JSON.stringify(aboutNav.guideLinks.slice().sort()) === JSON.stringify(
      ['chinese', 'tools', 'math', 'english', 'physics', 'chemistry', 'geography'].map((id) => '#/s/' + id).sort()),
    JSON.stringify(aboutNav.guideLinks));
  check('站点信息含 v4.2.0 / 2027-01-01 / 零构建纯静态 / GitHub Pages / 浅色深色 / MathJax Apache-2.0 / jsDelivr 回退降级',
    aboutNav.kvRows >= 4 && aboutNav.infoText.indexOf('v4.2.0（2027-01-01 更新）') >= 0 &&
    aboutNav.infoText.indexOf('v4.1.0') < 0 &&
    aboutNav.infoText.indexOf('零构建纯静态') >= 0 && aboutNav.infoText.indexOf('GitHub Pages') >= 0 &&
    aboutNav.infoText.indexOf('浅色 / 深色') >= 0 && aboutNav.infoText.indexOf('MathJax') >= 0 &&
    aboutNav.infoText.indexOf('Apache-2.0') >= 0 && aboutNav.infoText.indexOf('jsDelivr') >= 0 &&
    aboutNav.infoText.indexOf('回退') >= 0, aboutNav.infoText.slice(0, 160));
  check('更新记录列出 v4.2 / v4.1 / v4 / v3 / v2 五条（v4.2 在首）',
    aboutNav.changelog === 5 && JSON.stringify(aboutNav.changelogVers) === JSON.stringify(['v4.2', 'v4.1', 'v4', 'v3', 'v2']),
    '实际 ' + aboutNav.changelog + ' ' + JSON.stringify(aboutNav.changelogVers));
  check('相关链接 2 条：GitHub 仓库与在线地址，href 精确',
    aboutNav.linkCount === 2 && aboutNav.linkHrefs.indexOf(URL_REPO) >= 0 && aboutNav.linkHrefs.indexOf(URL_SITE) >= 0,
    JSON.stringify(aboutNav.linkHrefs));
  check('关于页链接不带 target / rel，页面内无任何 target=_blank',
    aboutNav.linkTargets.every((t) => t === null) && aboutNav.linkRels.every((r) => r === null) &&
    aboutNav.allTargets === 0 && aboutNav.blankAnchors === 0, JSON.stringify(aboutNav.linkTargets));
  check('关于页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  const aboutClick = await evaluate(`(function () {
    var a = [].slice.call(document.querySelectorAll('#about-links .about-link'))
      .filter(function (x) { return x.getAttribute('href') === ${JSON.stringify(URL_REPO)}; })[0];
    if (!a) return { found: false };
    var rec = { found: true, prevented: null, hashBefore: location.hash };
    function spy(e) { rec.prevented = e.defaultPrevented; e.preventDefault(); }
    document.addEventListener('click', spy, false);
    a.click();
    document.removeEventListener('click', spy, false);
    rec.hashAfter = location.hash;
    return rec;
  })()`);
  check('点关于页的 GitHub 链接不被 SPA 拦截（未 preventDefault、路由不变）',
    aboutClick.found && aboutClick.prevented === false && aboutClick.hashAfter === '#/s/about' &&
    aboutClick.hashBefore === '#/s/about', JSON.stringify(aboutClick));
  check('关于页交互过程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 7. 逐一点开 8 个版块 ---------- */
  console.log('\n── 8 个版块页（标题 / 条目数 / 空状态 / 关于页）');
  for (const sec of SECTIONS) {
    await goto(BASE + '#/s/' + sec.id);
    const info = await evaluate(`(function () {
      var crumb = document.querySelector('.breadcrumb [aria-current="page"]');
      var h1 = document.querySelector('.section-page h1');
      var empty = document.getElementById('section-empty');
      var about = document.querySelector('.about-page');
      return {
        crumb: crumb ? crumb.textContent.trim() : '',
        h1: h1 ? h1.textContent.trim() : '',
        entries: document.querySelectorAll('#entry-list .entry-card').length,
        aboutPage: !!about,
        aboutBlocks: document.querySelectorAll('.about-page .about-block').length,
        empty: !!empty,
        emptyTitle: empty ? (empty.querySelector('.empty-title') || {}).textContent || '' : '',
        emptyChips: empty ? empty.querySelectorAll('.chips .chip').length : 0,
        backHome: empty ? !!empty.querySelector('a[href="#/"]') : false,
        lead: (document.querySelector('.section-lead') || {}).textContent || '',
        badge: (document.querySelector('.section-meta .badge') || {}).textContent || '',
        targets: document.querySelectorAll('[target]').length,
        title: document.title
      };
    })()`);
    let good = info.crumb === sec.name && info.h1 === sec.name && info.lead.length > 4 &&
      info.title.indexOf(sec.name) === 0 && info.targets === 0;
    let label = '';
    if (sec.layout === 'about') {
      good = good && info.aboutPage && info.aboutBlocks === 4 && !info.empty && info.entries === 0 && info.badge === '站点介绍';
      label = '站点介绍页 4 节';
    } else if (sec.items > 0) {
      good = good && info.entries === sec.items && !info.empty && info.badge === sec.items + ' 项内容';
      label = '条目 ' + info.entries + '/' + sec.items;
    } else {
      good = good && info.entries === 0 && info.empty && info.emptyTitle.indexOf('内容筹备中，敬请期待') >= 0 &&
        info.emptyChips === 7 && info.backHome && info.badge === '内容筹备中';
      label = '空状态占位（7 个其他版块入口）';
    }
    check('#' + sec.id + ' ' + sec.name + '：' + label + ' + 无报错', good && routeErrors.length === 0,
      JSON.stringify(info) + ' ' + routeErrors.join(' | '));
  }

  /* ---------- 8. 工具版块：2 条目 + 外链属性 + 内置工具入口 ---------- */
  console.log('\n── 工具版块（#/s/tools）');
  await goto(BASE + '#/s/tools');
  const toolsInfo = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-card'));
    var link = document.querySelector('#entry-list .entry-link');
    var tool = document.querySelector('#entry-list .entry-tool');
    return {
      n: cards.length,
      linkCount: document.querySelectorAll('#entry-list .entry-link').length,
      toolCount: document.querySelectorAll('#entry-list .entry-tool').length,
      linkHref: link ? link.getAttribute('href') : null,
      linkTarget: link ? link.getAttribute('target') : null,
      linkRel: link ? link.getAttribute('rel') : null,
      linkAria: link ? link.getAttribute('aria-label') : null,
      linkText: link ? link.textContent : '',
      toolHref: tool ? tool.getAttribute('href') : null,
      toolTarget: tool ? tool.getAttribute('target') : null,
      toolText: tool ? tool.textContent : '',
      allTargets: document.querySelectorAll('[target]').length,
      blankAnchors: document.querySelectorAll('a[target="_blank"]').length
    };
  })()`);
  check('工具版块共 2 条目（1 外链 + 1 内置工具）',
    toolsInfo.n === 2 && toolsInfo.linkCount === 1 && toolsInfo.toolCount === 1, JSON.stringify(toolsInfo));
  check('外链条目 href 严格等于给定 URL，且没有 target / rel（当前页打开）',
    toolsInfo.linkHref === URL_SCORE && toolsInfo.linkTarget === null && toolsInfo.linkRel === null,
    JSON.stringify(toolsInfo));
  check('外链卡片文案：外部链接 + 当前页打开（不写新窗口、不写空白页）',
    toolsInfo.linkText.indexOf('外部链接') >= 0 && toolsInfo.linkText.indexOf('当前页打开') >= 0 &&
    toolsInfo.linkText.indexOf('新窗口') < 0 && toolsInfo.linkText.indexOf('成绩查询系统方案') >= 0,
    toolsInfo.linkText.slice(0, 80));
  check('外链 aria-label 写明在当前页面打开',
    (toolsInfo.linkAria || '').indexOf('当前页面打开') >= 0, toolsInfo.linkAria);
  check('工具版块内没有任何 target / target=_blank 链接',
    toolsInfo.allTargets === 0 && toolsInfo.blankAnchors === 0, toolsInfo.allTargets);
  check('内置工具条目指向 #/t/browser-support 且标明内置工具',
    toolsInfo.toolHref === '#/t/browser-support' && toolsInfo.toolTarget === null &&
    toolsInfo.toolText.indexOf('浏览器功能支持检测') >= 0 && toolsInfo.toolText.indexOf('内置工具') >= 0,
    JSON.stringify(toolsInfo));

  const clickRes = await evaluate(`(function () {
    var a = document.querySelector('#entry-list .entry-link');
    var rec = { prevented: null, hashBefore: location.hash };
    function spy(e) { rec.prevented = e.defaultPrevented; e.preventDefault(); }
    document.addEventListener('click', spy, false);
    a.click();
    document.removeEventListener('click', spy, false);
    rec.hashAfter = location.hash;
    return rec;
  })()`);
  check('点击外链不被 SPA 拦截（未被 preventDefault，hash 仍停在 #/s/tools）',
    clickRes.prevented === false && clickRes.hashAfter === '#/s/tools' && clickRes.hashBefore === '#/s/tools',
    JSON.stringify(clickRes));

  const enterTool = await evaluate(`(function () {
    document.querySelector('#entry-list .entry-tool').click();
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve({
          hash: location.hash,
          h1: (document.querySelector('.tool-page h1') || {}).textContent || '',
          crumb: (document.querySelector('.breadcrumb [aria-current="page"]') || {}).textContent || '',
          toolCrumbLink: (document.querySelector('.breadcrumb a[href="#/s/tools"]') || {}).textContent || ''
        });
      }, 250);
    });
  })()`);
  check('点「浏览器功能支持检测」进入 #/t/browser-support',
    enterTool.hash === '#/t/browser-support' && enterTool.h1 === '浏览器功能支持检测' &&
    enterTool.crumb === '浏览器功能支持检测' && enterTool.toolCrumbLink === '工具', JSON.stringify(enterTool));
  check('工具版块 → 工具页全程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 9. 内置工具页：浏览器功能支持检测 ---------- */
  console.log('\n── 浏览器功能支持检测（#/t/browser-support）');
  await goto(BASE + '#/t/browser-support');
  const bs = await evaluate(`(function () {
    var ws = document.querySelector('.tool-workspace');
    return {
      ws: !!ws && ws.children.length > 0,
      items: document.querySelectorAll('.bs-item').length,
      groups: document.querySelectorAll('.bs-group').length,
      pills: document.querySelectorAll('.bs-pill').length,
      env: document.querySelectorAll('.env-item').length,
      rateText: (document.querySelector('.bs-pill.rate .l') || {}).textContent || '',
      loadErr: !!document.querySelector('.load-error'),
      h1: (document.querySelector('.tool-page h1') || {}).textContent || '',
      targets: document.querySelectorAll('[target]').length
    };
  })()`);
  check('检测页正常渲染：汇总 4 pill、4 组、' + BS_ITEM_COUNT + ' 项、环境信息 ≥15 条',
    bs.ws && bs.items === BS_ITEM_COUNT && bs.groups === 4 && bs.pills === 4 && bs.env >= 15 && !bs.loadErr,
    JSON.stringify(bs));
  check('检测页标题与汇总文案正确', bs.h1 === '浏览器功能支持检测' && bs.rateText.indexOf('综合支持率') >= 0,
    bs.h1 + ' | ' + bs.rateText);
  const redetect = await evaluate(`(function () {
    var okClick = __t.clickText('重新检测');
    return { okClick: okClick, items: document.querySelectorAll('.bs-item').length, pills: document.querySelectorAll('.bs-pill').length };
  })()`);
  check('「重新检测」可重复执行（仍 ' + BS_ITEM_COUNT + ' 项 / 4 pill）',
    redetect.okClick && redetect.items === BS_ITEM_COUNT && redetect.pills === 4, JSON.stringify(redetect));
  check('检测页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 10. 英语版块 ---------- */
  console.log('\n── 英语版块（#/s/english）');
  await goto(BASE + '#/s/english');
  const en = await evaluate(`(function () {
    var link = document.querySelector('#entry-list .entry-link');
    return {
      count: document.querySelectorAll('#entry-list .entry-card').length,
      href: link ? link.getAttribute('href') : null,
      target: link ? link.getAttribute('target') : null,
      rel: link ? link.getAttribute('rel') : null,
      text: link ? link.textContent : '',
      allTargets: document.querySelectorAll('[target]').length
    };
  })()`);
  check('英语版块 1 条目，外链 href 严格等于给定 URL，无 target / rel',
    en.count === 1 && en.href === URL_WORD && en.target === null && en.rel === null && en.allTargets === 0,
    JSON.stringify(en));
  check('英语条目文案含方案名与「外部链接」「当前页打开」',
    en.text.indexOf('静态单词查询网页实施方案') >= 0 && en.text.indexOf('外部链接') >= 0 &&
    en.text.indexOf('当前页打开') >= 0, en.text.slice(0, 80));
  const enClick = await evaluate(`(function () {
    var a = document.querySelector('#entry-list .entry-link');
    var rec = { prevented: null, hashBefore: location.hash };
    function spy(e) { rec.prevented = e.defaultPrevented; e.preventDefault(); }
    document.addEventListener('click', spy, false);
    a.click();
    document.removeEventListener('click', spy, false);
    rec.hashAfter = location.hash;
    return rec;
  })()`);
  check('点英语外链不被 SPA 拦截（未 preventDefault，hash 仍停在 #/s/english）',
    enClick.prevented === false && enClick.hashAfter === '#/s/english' && enClick.hashBefore === '#/s/english',
    JSON.stringify(enClick));
  check('英语版块无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 10.5 数学版块 / 物理版块：kind=page 站内页面卡片 ---------- */
  console.log('\n── 数学版块（#/s/math）：5 条 kind=page 站内页面卡片');
  await goto(BASE + '#/s/math');
  const mathInfo = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-card'));
    return {
      n: cards.length,
      pages: document.querySelectorAll('#entry-list .entry-page').length,
      links: document.querySelectorAll('#entry-list .entry-link').length,
      tools: document.querySelectorAll('#entry-list .entry-tool').length,
      kinds: cards.map(function (c) { return c.getAttribute('data-kind'); }),
      hrefs: cards.map(function (c) { return c.getAttribute('href'); }),
      targets: cards.map(function (c) { return c.getAttribute('target'); }),
      rels: cards.map(function (c) { return c.getAttribute('rel'); }),
      arias: cards.map(function (c) { return c.getAttribute('aria-label') || ''; }),
      texts: cards.map(function (c) { return c.textContent; }),
      icons: cards.map(function (c) { return (c.querySelector('.entry-icon') || {}).textContent || ''; }),
      allTargets: document.querySelectorAll('[target]').length,
      blankAnchors: document.querySelectorAll('a[target="_blank"]').length
    };
  })()`);
  check('数学版块 5 条卡片，全部为 entry-page（data-kind=page），无外链 / 内置工具卡片',
    mathInfo.n === 5 && mathInfo.pages === 5 && mathInfo.links === 0 && mathInfo.tools === 0 &&
    mathInfo.kinds.every((k) => k === 'page'), JSON.stringify(mathInfo.kinds));
  check('数学 5 条 href 精确等于 5 套真题页相对路径（顺序固定）',
    JSON.stringify(mathInfo.hrefs) === JSON.stringify(MATH_HREFS), JSON.stringify(mathInfo.hrefs));
  check('数学 page 卡片无 target / rel，aria-label 写明「站内页面」+「当前页面打开」',
    mathInfo.targets.every((t) => t === null) && mathInfo.rels.every((r) => r === null) &&
    mathInfo.arias.every((a) => a.indexOf('站内页面') >= 0 && a.indexOf('当前页面打开') >= 0),
    JSON.stringify(mathInfo.arias.slice(0, 2)));
  check('数学 page 卡片文案：站内页面 / 当前页打开 / 打开 → / 标题与页数说明',
    mathInfo.texts.every((t) => t.indexOf('站内页面') >= 0 && t.indexOf('当前页打开') >= 0 &&
      t.indexOf('打开 →') >= 0 && t.indexOf('· 数学') >= 0 && t.indexOf('外部链接') < 0) &&
    mathInfo.texts[0].indexOf('2022 年浙江卷 · 数学') >= 0 && mathInfo.texts[0].indexOf('共 2 页') >= 0 &&
    mathInfo.texts[4].indexOf('2026 年新课标 I 卷 · 数学') >= 0 && mathInfo.texts[4].indexOf('共 3 页') >= 0,
    mathInfo.texts[0].slice(0, 90));
  check('数学 page 卡片图标为 📝，版块内无任何 target / target=_blank',
    mathInfo.icons.every((x) => x === '📝') && mathInfo.allTargets === 0 && mathInfo.blankAnchors === 0,
    JSON.stringify(mathInfo.icons));

  /* ---------- 10.4 数学版块：站内页面卡片（.entry-page）差异化样式 ---------- */
  const mathStyles = await evaluate(ENTRY_STYLE_JS);
  check('数学版块 5 张 .entry-page 卡片：每张都带左侧 3px 绝对定位主题色指示条（::before 渐变）、overflow 裁剪',
    mathStyles.n === 5 && mathStyles.cards.length === 5 &&
    mathStyles.cards.every((c) => c.cls.indexOf('entry-page') >= 0 && c.beforeContent !== 'none' &&
      c.beforePos === 'absolute' && c.beforeWidth === '3px' && c.beforeBg.indexOf('gradient') >= 0 &&
      c.overflow.indexOf('hidden') >= 0),
    JSON.stringify(mathStyles.cards[0]));
  check('数学版块 .entry-page 卡片描边 / 图标底色随版块主题色（toned），且卡片全部落在视口内',
    mathStyles.cards.every((c) => c.iconBg.length > 0 && c.goColor.length > 0 &&
      c.left >= 0 && c.right <= c.iw + 1),
    JSON.stringify({ icon: mathStyles.cards[0].iconBg, border: mathStyles.cards[0].borderColor }));
  check('数学版块无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  console.log('\n── 物理版块（#/s/physics）：20 条 kind=page 卡片（10 真题 + 10 概念页）');
  await goto(BASE + '#/s/physics');
  const phyInfo = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-card'));
    return {
      n: cards.length,
      pages: document.querySelectorAll('#entry-list .entry-page').length,
      kinds: cards.map(function (c) { return c.getAttribute('data-kind'); }),
      hrefs: cards.map(function (c) { return c.getAttribute('href'); }),
      targets: cards.map(function (c) { return c.getAttribute('target'); }),
      rels: cards.map(function (c) { return c.getAttribute('rel'); }),
      arias: cards.map(function (c) { return c.getAttribute('aria-label') || ''; }),
      texts: cards.map(function (c) { return c.textContent; }),
      icons: cards.map(function (c) { return (c.querySelector('.entry-icon') || {}).textContent || ''; }),
      allTargets: document.querySelectorAll('[target]').length,
      blankAnchors: document.querySelectorAll('a[target="_blank"]').length,
      badge: (document.querySelector('.section-meta .badge') || {}).textContent || ''
    };
  })()`);
  check('物理版块 20 条卡片，全部为 entry-page（data-kind=page），徽标「20 项内容」',
    phyInfo.n === 20 && phyInfo.pages === 20 && phyInfo.kinds.every((k) => k === 'page') &&
    phyInfo.badge === '20 项内容', JSON.stringify({ n: phyInfo.n, kind: phyInfo.kinds.slice(0, 2), badge: phyInfo.badge }));
  check('物理 20 条 href：前 10 为真题页、后 10 为概念页（顺序固定）',
    JSON.stringify(phyInfo.hrefs) === JSON.stringify([...PHYSICS_EXAM_HREFS, ...CONCEPT_HREFS]),
    JSON.stringify(phyInfo.hrefs.slice(0, 2)) + ' … ' + JSON.stringify(phyInfo.hrefs.slice(-2)));
  check('物理 page 卡片无 target / rel，aria-label 写明「站内页面」+「当前页面打开」',
    phyInfo.targets.every((t) => t === null) && phyInfo.rels.every((r) => r === null) &&
    phyInfo.arias.every((a) => a.indexOf('站内页面') >= 0 && a.indexOf('当前页面打开') >= 0),
    JSON.stringify(phyInfo.arias.slice(0, 2)));
  check('物理卡片文案：真题带页数（共 15 页），概念页为中文标题，均含站内页面 / 当前页打开 / 打开 →',
    phyInfo.texts[0].indexOf('2022 年浙江 1 月选考 · 物理') >= 0 && phyInfo.texts[0].indexOf('共 15 页') >= 0 &&
    phyInfo.texts[9].indexOf('2026 年浙江 6 月选考 · 物理') >= 0 && phyInfo.texts[9].indexOf('共 16 页') >= 0 &&
    phyInfo.texts[10].indexOf('抛体运动') >= 0 && phyInfo.texts[19].indexOf('双缝干涉') >= 0 &&
    phyInfo.texts.every((t) => t.indexOf('站内页面') >= 0 && t.indexOf('当前页打开') >= 0 && t.indexOf('打开 →') >= 0),
    phyInfo.texts[10].slice(0, 80));
  check('物理卡片图标：前 10 真题 📄、后 10 概念页 🎛️；版块内无任何 target',
    phyInfo.icons.slice(0, 10).every((x) => x === '📄') && phyInfo.icons.slice(10).every((x) => x === '🎛️') &&
    phyInfo.allTargets === 0 && phyInfo.blankAnchors === 0, JSON.stringify(phyInfo.icons.slice(8, 12)));
  check('物理版块无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  // 点 kind=page 卡片：不应被 SPA 拦截（捕获阶段监听记录 defaultPrevented，再 preventDefault 阻止真的跳页）
  const pageClick = await evaluate(`(function () {
    var a = document.querySelectorAll('#entry-list .entry-page')[10];
    var rec = { href: a.getAttribute('href'), text: a.textContent.slice(0, 12), prevented: null, hashBefore: location.hash };
    function spy(e) { rec.prevented = e.defaultPrevented; e.preventDefault(); }
    document.addEventListener('click', spy, true);
    a.click();
    document.removeEventListener('click', spy, true);
    rec.hashAfter = location.hash;
    rec.url = location.href.indexOf('/index.html') >= 0;
    return rec;
  })()`);
  check('点概念页卡片（抛体运动）不被 SPA 拦截：未 preventDefault、href 原样、hash 不变',
    pageClick.href === 'pages/concepts/projectile-motion.html' && pageClick.prevented === false &&
    pageClick.hashBefore === '#/s/physics' && pageClick.hashAfter === '#/s/physics', JSON.stringify(pageClick));

  const examClick = await evaluate(`(function () {
    var a = document.querySelectorAll('#entry-list .entry-page')[0];
    var rec = { href: a.getAttribute('href'), prevented: null, hashBefore: location.hash };
    function spy(e) { rec.prevented = e.defaultPrevented; e.preventDefault(); }
    document.addEventListener('click', spy, true);
    a.click();
    document.removeEventListener('click', spy, true);
    rec.hashAfter = location.hash;
    return rec;
  })()`);
  check('点真题页卡片（2022 年 1 月选考）不被 SPA 拦截：未 preventDefault、href 原样、hash 不变',
    examClick.href === 'pages/gaokao/physics/2022-zhejiang-jan/index.html' && examClick.prevented === false &&
    examClick.hashBefore === '#/s/physics' && examClick.hashAfter === '#/s/physics', JSON.stringify(examClick));

  /* ---------- 10.55 站内页面卡片差异化（v4.1）：同主题色对照 + 键盘焦点 + 浅 / 深主题可读性 ---------- */
  console.log('\n── 站内页面卡片差异化（.entry-page vs .entry-tool / .entry-link，同一版块、同一主题色下对照）');
  const phyStyles = await evaluate(ENTRY_STYLE_JS);
  check('物理版块 20 张 .entry-page 卡片：每张都带左侧 3px 绝对定位主题色指示条（::before 渐变）、overflow 裁剪、卡片不溢出',
    phyStyles.n === 20 &&
    phyStyles.cards.every((c) => c.cls.indexOf('entry-page') >= 0 && c.beforeContent !== 'none' &&
      c.beforePos === 'absolute' && c.beforeWidth === '3px' && c.beforeBg.indexOf('gradient') >= 0 &&
      c.overflow.indexOf('hidden') >= 0 && c.left >= 0 && c.right <= c.iw + 1),
    JSON.stringify(phyStyles.cards[0]));

  // 同主题色对照：把站内页面卡片克隆两份，只把 kind 类换成 entry-link / entry-tool，比较计算样式后移除
  const sameTone = await evaluate(`(function () {
    var list = document.getElementById('entry-list');
    var page = list.querySelector('.entry-page');
    function info(c) {
      var cs = getComputedStyle(c);
      var bar = getComputedStyle(c, '::before');
      var icon = c.querySelector('.entry-icon');
      var go = c.querySelector('.entry-go');
      return {
        beforeContent: bar.content, beforeWidth: bar.width, overflow: cs.overflow,
        borderColor: cs.borderColor, iconBg: getComputedStyle(icon).backgroundColor,
        iconBorder: getComputedStyle(icon).borderTopColor,
        goColor: getComputedStyle(go).color
      };
    }
    var probeLink = page.cloneNode(true);
    probeLink.className = 'entry-card entry-link';
    probeLink.removeAttribute('aria-label');
    var probeTool = page.cloneNode(true);
    probeTool.className = 'entry-card entry-tool';
    probeTool.removeAttribute('aria-label');
    list.appendChild(probeLink);
    list.appendChild(probeTool);
    var res = { page: info(page), link: info(probeLink), tool: info(probeTool) };
    list.removeChild(probeLink);
    list.removeChild(probeTool);
    return res;
  })()`);
  check('工具卡 / 外链卡不受影响：同结构下只有 .entry-page 才有 ::before 指示条与 overflow 裁剪',
    sameTone.page.beforeContent !== 'none' && sameTone.page.beforeWidth === '3px' &&
    sameTone.page.overflow.indexOf('hidden') >= 0 &&
    sameTone.link.beforeContent === 'none' && sameTone.tool.beforeContent === 'none' &&
    sameTone.link.overflow.indexOf('hidden') < 0 && sameTone.tool.overflow.indexOf('hidden') < 0,
    JSON.stringify(sameTone));
  check('差异化生效：.entry-page 图标底色更浓、图标描边 / hover 边框与「打开 →」用主题色，均与工具卡、外链卡不同',
    sameTone.page.iconBg !== sameTone.link.iconBg && sameTone.page.iconBg !== sameTone.tool.iconBg &&
    sameTone.page.iconBorder !== sameTone.link.iconBorder && sameTone.page.iconBorder !== sameTone.tool.iconBorder &&
    sameTone.page.goColor !== sameTone.link.goColor && sameTone.page.goColor !== sameTone.tool.goColor &&
    sameTone.page.borderColor !== sameTone.link.borderColor && sameTone.page.borderColor !== sameTone.tool.borderColor &&
    sameTone.link.borderColor === sameTone.tool.borderColor,
    JSON.stringify(sameTone));

  // 键盘 Tab 走查：聚焦到第一张条目卡片，检查 :focus-visible 轮廓可见 + 圆角保持
  let focusCard = null;
  for (let i = 0; i < 12 && !focusCard; i++) {
    await pressTab();
    focusCard = await evaluate(`(function () {
      var ae = document.activeElement;
      if (!ae || !ae.classList || !ae.classList.contains('entry-card')) return null;
      var cs = getComputedStyle(ae);
      var bar = getComputedStyle(ae, '::before');
      return {
        cls: ae.className, tag: ae.tagName, text: ae.textContent.slice(0, 16),
        matchFV: ae.matches(':focus-visible'),
        outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth,
        outlineColor: cs.outlineColor, outlineOffset: cs.outlineOffset,
        borderRadius: cs.borderRadius, barBg: bar.backgroundImage
      };
    })()`);
  }
  check('键盘 Tab 可聚焦到站内页面卡片（真 <a>），焦点态匹配 :focus-visible',
    !!focusCard && focusCard.matchFV === true && focusCard.tag === 'A' && focusCard.cls.indexOf('entry-page') >= 0,
    JSON.stringify(focusCard));
  check('聚焦轮廓可见且用版块主题色（2px solid / offset 2px，与 ::before 指示条同色），圆角保持 16px 不跳动',
    !!focusCard && focusCard.outlineStyle === 'solid' && focusCard.outlineWidth === '2px' &&
    focusCard.outlineOffset === '2px' && focusCard.outlineColor !== 'rgb(0, 0, 0)' &&
    focusCard.barBg.indexOf(focusCard.outlineColor) >= 0 && focusCard.borderRadius === '16px',
    JSON.stringify(focusCard));
  await evaluate('(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return true; })()');

  // 浅色 / 深色主题下正文与「打开 →」的可读性（WCAG 对比度，≥ 4.5）
  const themeContrast = await evaluate(`(function () {
    var root = document.documentElement;
    var btn = document.getElementById('theme-toggle');
    function parseColor(s) {
      var m = /color\\(srgb\\s+([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*\\/\\s*([\\d.]+))?\\)/.exec(s);
      if (m) return { r: +m[1] * 255, g: +m[2] * 255, b: +m[3] * 255, a: m[4] === undefined ? 1 : +m[4] };
      m = /rgba?\\(([^)]+)\\)/.exec(s);
      if (m) {
        var p = m[1].split(/[,\\s\\/]+/).filter(Boolean).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] };
      }
      return null;
    }
    function lum(c) {
      function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    }
    function ratio(fg, bg) {
      var a = lum(fg), b = lum(bg);
      var hi = Math.max(a, b), lo = Math.min(a, b);
      return (hi + 0.05) / (lo + 0.05);
    }
    function measure() {
      var card = document.querySelector('#entry-list .entry-page');
      var cs = getComputedStyle(card);
      var bg = parseColor(cs.backgroundColor);
      function cr(sel) {
        var e = card.querySelector(sel);
        if (!e) return 0;
        var fg = parseColor(getComputedStyle(e).color);
        return fg && bg ? +ratio(fg, bg).toFixed(2) : 0;
      }
      return {
        bg: cs.backgroundColor, title: cr('.entry-title'), desc: cr('.entry-desc'), go: cr('.entry-go'),
        goColor: getComputedStyle(card.querySelector('.entry-go')).color,
        goVisible: getComputedStyle(card.querySelector('.entry-go')).display !== 'none'
      };
    }
    var start = root.getAttribute('data-theme');
    if (start === 'dark') btn.click();
    var light = measure();
    btn.click();
    var darkTheme = root.getAttribute('data-theme');
    var dark = measure();
    if (start === 'light') btn.click();
    return { start: start, darkTheme: darkTheme, end: root.getAttribute('data-theme'), light: light, dark: dark };
  })()`);
  check('浅色主题：站内页面卡片标题 / 说明 / 「打开 →」对比度均 ≥ 4.5，且入口文案可见',
    themeContrast.light.goVisible && themeContrast.light.title >= 4.5 &&
    themeContrast.light.desc >= 4.5 && themeContrast.light.go >= 4.5,
    JSON.stringify(themeContrast.light));
  check('深色主题：卡片底色随主题变化，标题 / 说明 / 「打开 →」对比度仍 ≥ 4.5（切换后已还原）',
    themeContrast.darkTheme === 'dark' && themeContrast.end === themeContrast.start &&
    themeContrast.light.bg !== themeContrast.dark.bg &&
    themeContrast.dark.goVisible && themeContrast.dark.title >= 4.5 &&
    themeContrast.dark.desc >= 4.5 && themeContrast.dark.go >= 4.5,
    JSON.stringify({ dark: themeContrast.dark, start: themeContrast.start, end: themeContrast.end }));
  check('差异化与主题切换过程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(BASE + '#/s/tools');
  const toolStyles = await evaluate(ENTRY_STYLE_JS);
  const realLink = toolStyles.cards.filter((c) => c.cls.indexOf('entry-link') >= 0)[0];
  const realTool = toolStyles.cards.filter((c) => c.cls.indexOf('entry-tool') >= 0)[0];
  check('工具版块真实卡片未被误伤：外链卡 / 内置工具卡都没有 ::before 指示条、overflow 可见、边框仍为基础 --border',
    toolStyles.n === 2 && !!realLink && !!realTool &&
    [realLink, realTool].every((c) => c.beforeContent === 'none' && c.overflow.indexOf('hidden') < 0) &&
    realLink.borderColor === realTool.borderColor && realLink.goColor === realTool.goColor,
    JSON.stringify({ link: realLink, tool: realTool }));
  check('工具版块无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 10.6 站内独立页面（http 直开）：真题页 + 概念页 ---------- */
  console.log('\n── 独立页面直开 · 真题页（http：/pages/gaokao/math/2025-xinkao1/index.html）');
  await goto(ORIGIN + '/pages/gaokao/math/2025-xinkao1/index.html');
  const gk = await evaluate(`(function () {
    var back = document.querySelector('a.back');
    var h1 = document.querySelector('h1');
    return {
      title: document.title,
      h1: h1 ? h1.textContent.trim() : '',
      backHref: back ? back.getAttribute('href') : null,
      backText: back ? back.textContent.replace(/\\s+/g, ' ').trim() : '',
      figs: document.querySelectorAll('figure.page').length,
      imgs: document.images.length,
      pager: document.querySelectorAll('.pager a[href^="#p"]').length,
      lazyAttrs: [].slice.call(document.images).map(function (im) { return im.getAttribute('loading'); }),
      css: [].slice.call(document.querySelectorAll('link[rel="stylesheet"]')).map(function (l) { return l.getAttribute('href'); }),
      js: [].slice.call(document.querySelectorAll('script[src]')).map(function (s) { return s.getAttribute('src'); }),
      targets: document.querySelectorAll('[target]').length,
      footer: (document.querySelector('footer.foot') || {}).textContent || ''
    };
  })()`);
  check('真题页标题与 h1 正确（2025 年新课标 I 卷 · 数学 · 高考真题 | 工具通）',
    gk.title === '2025 年新课标 I 卷 · 数学 · 高考真题 | 工具通' && gk.h1 === '2025 年新课标 I 卷 · 数学',
    gk.title + ' | ' + gk.h1);
  check('真题页结构：2 页 figure + 2 张图 + 页码导航 2 项，引用 ../../gaokao.css 与 ../../gaokao.js',
    gk.figs === 2 && gk.imgs === 2 && gk.pager === 2 &&
    gk.css.indexOf('../../gaokao.css') >= 0 && gk.js.indexOf('../../gaokao.js') >= 0,
    JSON.stringify({ figs: gk.figs, imgs: gk.imgs, pager: gk.pager, css: gk.css, js: gk.js }));
  check('真题页首图不懒加载、第 2 张 loading=lazy（静态属性）',
    JSON.stringify(gk.lazyAttrs) === JSON.stringify([null, 'lazy']), JSON.stringify(gk.lazyAttrs));
  check('真题页返回链接 ../../../../index.html#/s/math、文案「← 返回数学版块」、页脚含来源与许可、无 target',
    gk.backHref === '../../../../index.html#/s/math' && gk.backText.indexOf('返回数学版块') >= 0 &&
    gk.footer.indexOf('deekur/gaokaomath') >= 0 && gk.footer.indexOf('CC BY 4.0') >= 0 && gk.targets === 0,
    gk.backHref + ' | ' + gk.backText);
  const gkImgs = await evaluate(WAIT_IMGS_JS);
  check('真题页 2 张 WebP 全部加载成功（complete + naturalWidth>0，1819×1287）',
    gkImgs.n === 2 && gkImgs.loaded === 2 && gkImgs.dims.every((d) => d === '1819x1287'), JSON.stringify(gkImgs));
  const gkExternal = navRequests.filter((u) => u.indexOf(ORIGIN + '/') !== 0);
  check('真题页全部网络请求均来自本机 server（CDP 抓到 ' + navRequests.length + ' 条：html / gaokao.css / gaokao.js / 2 张 WebP），外站请求 0 条',
    navRequests.length >= 5 && gkExternal.length === 0, JSON.stringify({ nav: navRequests.length, external: gkExternal }));
  check('真题页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  console.log('\n── 独立页面直开 · 物理概念页（http：/pages/concepts/projectile-motion.html）');
  await goto(ORIGIN + '/pages/concepts/projectile-motion.html');
  const cp = await evaluate(`(function () {
    var back = document.querySelector('.cn-back');
    return {
      title: document.title,
      h1: (document.querySelector('h1') || {}).textContent || '',
      backHref: back ? back.getAttribute('href') : null,
      backText: back ? back.textContent.replace(/\\s+/g, ' ').trim() : '',
      footer: (document.querySelector('.cn-footer') || {}).textContent || '',
      canvases: document.querySelectorAll('canvas').length,
      targets: document.querySelectorAll('[target]').length,
      css: [].slice.call(document.querySelectorAll('link[rel="stylesheet"]')).map(function (l) { return l.getAttribute('href'); }),
      scripts: [].slice.call(document.querySelectorAll('script[src]')).map(function (s) { return s.getAttribute('src'); })
    };
  })()`);
  check('概念页标题 / h1 正确（抛体运动 · 物理互动笔记 | 工具通）',
    cp.title === '抛体运动 · 物理互动笔记 | 工具通' && cp.h1.trim() === '抛体运动', cp.title + ' | ' + cp.h1);
  check('概念页引用相对路径 concepts.css / concepts.js，MathJax 主脚本为 tex-chtml.js（CDN 优先 + onerror 本地回退），无 target',
    cp.css.indexOf('assets/concepts.css') >= 0 && cp.scripts.indexOf('assets/concepts.js') >= 0 &&
    cp.scripts.some((s) => s.indexOf('tex-chtml.js') >= 0) && cp.targets === 0, JSON.stringify({ css: cp.css, scripts: cp.scripts }));
  check('概念页返回链接 ../../index.html#/s/physics、页脚含 Physics-Notebook 与 MIT',
    cp.backHref === '../../index.html#/s/physics' && cp.backText.indexOf('返回物理版块') >= 0 &&
    cp.footer.indexOf('Physics-Notebook') >= 0 && cp.footer.indexOf('MIT') >= 0, cp.backHref + ' | ' + cp.footer.slice(0, 60));
  const cpMath = await evaluate(WAIT_MJX_JS);
  check('概念页公式已由本地 MathJax 渲染（mjx-container > 0）', cpMath.n > 0, JSON.stringify(cpMath));
  const cpCanvas = await evaluate(SAMPLE_CANVASES_JS);
  check('概念页 3 个 canvas 尺寸正常且全部非空白（非空像素占比 ≥ 0.0008）',
    cpCanvas.length === 3 && cpCanvas.every((c) => c.w > 300 && c.h > 200 && c.ratio >= 0.0008), JSON.stringify(cpCanvas));
  const cpPerf = await evaluate(`performance.getEntriesByType('resource').map(function (e) { return e.name; })`);
  const cpExternal = cpPerf.concat(navRequests).filter((u) => u.indexOf(ORIGIN + '/') !== 0 && u.indexOf('file://') !== 0);
  const cpCdnHits = cpExternal.filter((u) => u.indexOf('jsdelivr.net') >= 0);
  const cpBad = cpExternal.filter((u) => u.indexOf('jsdelivr.net') < 0);
  check('概念页外部请求仅允许 *.jsdelivr.net 的 tex-chtml.js（CDN 命中 ' + cpCdnHits.length + ' 条，为 0 即走了本地回退），其余全部来自本机 server',
    navRequests.length >= 5 && cpPerf.length >= 4 && cpBad.length === 0,
    JSON.stringify({ nav: navRequests.length, perf: cpPerf.length, bad: cpBad, cdn: cpCdnHits.length }));
  check('概念页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 11. 最近打开（含旧 notice 记录兼容） ---------- */
  console.log('\n── 最近打开（最多 6 条，localStorage 持久化，旧 notice 记录丢弃）');
  await goto(BASE + '#/');
  const recent = await evaluate(`(function () {
    var items = [].slice.call(document.querySelectorAll('#recent-list .recent-item'));
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem('toolhub.recent.v2') || 'null'); } catch (e) {}
    return {
      n: items.length,
      labels: items.map(function (a) { return a.textContent; }),
      hrefs: items.map(function (a) { return a.getAttribute('href'); }),
      storedIsArray: Array.isArray(stored),
      storedLen: Array.isArray(stored) ? stored.length : -1,
      sectionShown: !document.getElementById('recent-section').hidden
    };
  })()`);
  check('最近打开最多 6 条且已持久化到 localStorage（toolhub.recent.v2）',
    recent.n === 6 && recent.sectionShown && recent.storedIsArray && recent.storedLen === 6, JSON.stringify(recent));
  check('最近打开包含版块与工具入口（href 为 #/s/... 与 #/t/...）',
    recent.hrefs.some((h) => h.indexOf('#/s/') === 0) && recent.hrefs.some((h) => h.indexOf('#/t/') === 0),
    JSON.stringify(recent.hrefs));

  // 旧数据兼容：记录里含已取消的 notice 版块，读取时丢弃并清理
  await goto(BASE + '#/s/tools');
  const legacy = await evaluate(`(function () {
    try {
      localStorage.setItem('toolhub.recent.v2', JSON.stringify([
        { type: 'section', id: 'notice' },
        { type: 'section', id: 'about' },
        { type: 'section', id: 'no-such-section' },
        { type: 'tool', id: 'no-such-tool' }
      ]));
    } catch (e) { return { okWrite: false }; }
    location.hash = '#/';
    return new Promise(function (resolve) {
      setTimeout(function () {
        var labels = [].slice.call(document.querySelectorAll('#recent-list .recent-item')).map(function (a) { return a.textContent; });
        resolve({ okWrite: true, labels: labels, homeHash: location.hash });
      }, 260);
    });
  })()`);
  const legacyAfter = await evaluate(`(function () {
    // 触发一次写入（访问版块会 pushRecent），让失效记录被真正清理回 localStorage
    return new Promise(function (resolve) {
      location.hash = '#/s/about';
      setTimeout(function () {
        var stored = [];
        try { stored = JSON.parse(localStorage.getItem('toolhub.recent.v2') || '[]'); } catch (e) {}
        location.hash = '#/';
        setTimeout(function () {
          resolve({
            stored: stored,
            labels: [].slice.call(document.querySelectorAll('#recent-list .recent-item')).map(function (a) { return a.textContent; })
          });
        }, 240);
      }, 240);
    });
  })()`);
  check('旧记录里的 notice 版块 / 不存在的版块与工具在首页被丢弃（不显示「公告」）',
    legacy.okWrite && legacy.homeHash === '#/' && legacy.labels.join('|').indexOf('公告') < 0 &&
    legacy.labels.length === 1 && legacy.labels[0].indexOf('关于') >= 0, JSON.stringify(legacy));
  check('清理后的最近打开只保留有效记录（about），失效 id 不落盘',
    legacyAfter.stored.length === 1 && legacyAfter.stored[0].type === 'section' && legacyAfter.stored[0].id === 'about' &&
    legacyAfter.labels.length === 1 && legacyAfter.labels[0].indexOf('公告') < 0, JSON.stringify(legacyAfter));

  /* ---------- 12. 未知路由容错（含已取消的 #/s/notice） ---------- */
  console.log('\n── 未知版块 / 已取消的 notice 版块 / 未知路由 / 未知工具');
  await goto(BASE + '#/s/no-such-section');
  await sleep(250);
  let r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, board: !!document.getElementById('notice-board'), toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知版块 id 回首页并提示', r.hash === '#/' && r.cards === 8 && r.board && r.toast.length > 0, JSON.stringify(r));

  await goto(BASE + '#/s/notice');
  await sleep(250);
  r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, board: !!document.getElementById('notice-board'), toast: document.getElementById('toast-region').textContent.trim(), h1: document.querySelectorAll('.section-page h1').length };
  })()`);
  check('#/s/notice 视为未知路由 → 回首页并 toast（不再渲染公告版块）',
    r.hash === '#/' && r.cards === 8 && r.board && r.toast.indexOf('未找到版块') >= 0 && r.h1 === 0, JSON.stringify(r));

  await goto(BASE + '#/whatever/page');
  await sleep(250);
  r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知路径回首页并提示', r.hash === '#/' && r.cards === 8 && r.toast.length > 0, JSON.stringify(r));

  await goto(BASE + '#/t/no-such-tool');
  await sleep(250);
  r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知工具 id 回首页并提示', r.hash === '#/' && r.cards === 8 && r.toast.length > 0, JSON.stringify(r));

  // 跳转链接（#main）直开：仍能渲染首页
  await goto(BASE + '#main');
  await sleep(200);
  r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, board: !!document.getElementById('notice-board') };
  })()`);
  check('带 #main 直开也能渲染首页（跳过导航容错）', r.cards === 8 && r.hash === '#/' && r.board, JSON.stringify(r));

  /* ---------- 13. 窄屏（390×844） ---------- */
  console.log('\n── 移动端 390×844 无横向溢出');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const hash of ['#/', '#/s/about', '#/s/tools', '#/s/english', '#/s/math', '#/s/physics', '#/t/browser-support']) {
    await goto(BASE + hash);
    const m = await evaluate(`(function () {
      var de = document.documentElement;
      return { sw: de.scrollWidth, iw: window.innerWidth, bodySw: document.body.scrollWidth };
    })()`);
    check('390px ' + hash + ' 无横向溢出（' + m.sw + ' ≤ ' + m.iw + '）', m.sw <= m.iw + 1, JSON.stringify(m));
  }
  await goto(BASE + '#/');
  const mHome = await evaluate(`(function () {
    var b = document.getElementById('notice-board').getBoundingClientRect();
    var de = document.documentElement;
    return {
      sw: de.scrollWidth, iw: window.innerWidth,
      items: document.querySelectorAll('#notice-board .notice-item').length,
      left: b.left, right: b.right, width: b.width,
      cards: document.querySelectorAll('#section-grid .section-card').length
    };
  })()`);
  check('390px 首页公告大框完整落在视口内（4 条公告、8 卡片、不溢出）',
    mHome.sw <= mHome.iw + 1 && mHome.items === 4 && mHome.cards === 8 &&
    mHome.left >= 0 && mHome.right <= mHome.iw + 1 && mHome.width < mHome.iw, JSON.stringify(mHome));
  await goto(BASE + '#/s/about');
  const mAbout = await evaluate(`(function () {
    var de = document.documentElement;
    var links = [].slice.call(document.querySelectorAll('#about-links .about-link'));
    return {
      sw: de.scrollWidth, iw: window.innerWidth,
      links: links.length,
      overflowLinks: links.filter(function (a) { return a.getBoundingClientRect().right > window.innerWidth + 1; }).length,
      guideCols: getComputedStyle(document.getElementById('about-guide')).gridTemplateColumns.split(' ').length
    };
  })()`);
  check('390px 关于页：链接不溢出、版块导览单列',
    mAbout.sw <= mAbout.iw + 1 && mAbout.links === 2 && mAbout.overflowLinks === 0 && mAbout.guideCols === 1, JSON.stringify(mAbout));

  // 数学 / 物理版块页（20 条卡片）在 390px 下不溢出、卡片不超出视口，且 .entry-page 指示条仍在
  await goto(BASE + '#/s/math');
  const mMath = await evaluate(`(function () {
    var de = document.documentElement;
    var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-page'));
    return {
      sw: de.scrollWidth, iw: window.innerWidth,
      cards: cards.length,
      overflow: cards.filter(function (c) { return c.getBoundingClientRect().right > window.innerWidth + 1; }).length,
      bars: cards.filter(function (c) {
        var b = getComputedStyle(c, '::before');
        return b.content !== 'none' && b.width === '3px' && b.position === 'absolute';
      }).length
    };
  })()`);
  check('390px 数学版块：5 张站内页面卡片全部落在视口内、无横向溢出、3px 指示条仍在',
    mMath.sw <= mMath.iw + 1 && mMath.cards === 5 && mMath.overflow === 0 && mMath.bars === 5, JSON.stringify(mMath));

  await goto(BASE + '#/s/physics');
  const mPhy = await evaluate(`(function () {
    var de = document.documentElement;
    var cards = [].slice.call(document.querySelectorAll('#entry-list .entry-card'));
    var pages = [].slice.call(document.querySelectorAll('#entry-list .entry-page'));
    return {
      sw: de.scrollWidth, iw: window.innerWidth,
      cards: cards.length,
      overflow: cards.filter(function (c) { return c.getBoundingClientRect().right > window.innerWidth + 1; }).length,
      bars: pages.filter(function (c) {
        var b = getComputedStyle(c, '::before');
        return b.content !== 'none' && b.width === '3px' && b.position === 'absolute';
      }).length
    };
  })()`);
  check('390px 物理版块：20 张卡片全部落在视口内、无横向溢出、20 张站内页面卡片指示条仍在',
    mPhy.sw <= mPhy.iw + 1 && mPhy.cards === 20 && mPhy.overflow === 0 && mPhy.bars === 20, JSON.stringify(mPhy));

  // 独立页面（概念页 / 真题页）在 390px 下不溢出
  await goto(ORIGIN + '/pages/concepts/projectile-motion.html');
  const mCp = await evaluate(`(function () {
    var de = document.documentElement;
    var cs = [].slice.call(document.querySelectorAll('canvas'));
    var ws = cs.map(function (c) { return c.getBoundingClientRect().width; });
    return {
      sw: de.scrollWidth, iw: window.innerWidth, canvases: cs.length,
      maxCanvas: Math.max.apply(null, ws), minCanvas: Math.min.apply(null, ws)
    };
  })()`);
  check('390px 概念页无横向溢出，3 个 canvas 自适应视口宽度（' + Math.round(mCp.minCanvas) + '–' + Math.round(mCp.maxCanvas) + 'px）',
    mCp.sw <= mCp.iw + 1 && mCp.canvases === 3 && mCp.maxCanvas <= mCp.iw && mCp.minCanvas > 200, JSON.stringify(mCp));

  await goto(ORIGIN + '/pages/gaokao/physics/2022-zhejiang-jan/index.html');
  const mGk = await evaluate(`(function () {
    var de = document.documentElement;
    var imgs = [].slice.call(document.images);
    return {
      sw: de.scrollWidth, iw: window.innerWidth,
      figs: document.querySelectorAll('figure.page').length,
      overflow: imgs.filter(function (im) { return im.getBoundingClientRect().right > window.innerWidth + 1; }).length
    };
  })()`);
  check('390px 真题页（15 页）无横向溢出，图片不超出视口',
    mGk.sw <= mGk.iw + 1 && mGk.figs === 15 && mGk.overflow === 0, JSON.stringify(mGk));
  check('390px 独立页面访问全程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
  await send('Emulation.clearDeviceMetricsOverride');

  /* ---------- 14. file:// 直开 ---------- */
  console.log('\n── file:// 双击直开');
  const fileBase = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await goto(fileBase + '#/');
  const f1 = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#section-grid .section-card'));
    return {
      cards: cards.length,
      names: cards.map(function (c) { return (c.querySelector('.sec-name') || {}).textContent || ''; }),
      noticeItems: document.querySelectorAll('#notice-board .notice-item').length,
      noticeText: (document.getElementById('notice-board') || {}).textContent || '',
      inputs: document.querySelectorAll('input').length,
      targets: document.querySelectorAll('[target]').length
    };
  })()`);
  check('file:// 首页 8 张版块卡片（关于第一）',
    f1.cards === 8 && f1.names.join(',') === SECTIONS.map((s) => s.name).join(','), JSON.stringify(f1.names));
  check('file:// 首页公告大框 4 条公告、无搜索框、无 target',
    f1.noticeItems === 4 && f1.noticeText.indexOf(NOTICE_SNIPPETS[0]) >= 0 && f1.inputs === 0 && f1.targets === 0,
    JSON.stringify({ n: f1.noticeItems, inputs: f1.inputs }));
  check('file:// 首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(fileBase + '#/s/about');
  const fAbout = await evaluate(`(function () {
    var links = [].slice.call(document.querySelectorAll('#about-links .about-link'));
    return {
      blocks: document.querySelectorAll('.about-page .about-block').length,
      guide: document.querySelectorAll('#about-guide .guide-item').length,
      hrefs: links.map(function (a) { return a.getAttribute('href'); }),
      targets: links.map(function (a) { return a.getAttribute('target'); })
    };
  })()`);
  check('file:// 关于页 4 节 + 8 版块导览 + 2 条相关链接（无 target）',
    fAbout.blocks === 4 && fAbout.guide === 8 && fAbout.hrefs.indexOf(URL_REPO) >= 0 &&
    fAbout.hrefs.indexOf(URL_SITE) >= 0 && fAbout.targets.every((t) => t === null), JSON.stringify(fAbout));
  check('file:// 关于页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(fileBase + '#/s/tools');
  const f2 = await evaluate(`(function () {
    var link = document.querySelector('#entry-list .entry-link');
    return {
      entries: document.querySelectorAll('#entry-list .entry-card').length,
      href: link ? link.getAttribute('href') : null,
      target: link ? link.getAttribute('target') : null
    };
  })()`);
  check('file:// 工具版块 2 条目且外链 href 正确、无 target',
    f2.entries === 2 && f2.href === URL_SCORE && f2.target === null, JSON.stringify(f2));
  check('file:// 工具版块无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(fileBase + '#/t/browser-support');
  const f3 = await evaluate(`(function () {
    var ws = document.querySelector('.tool-workspace');
    return {
      ws: !!ws && ws.children.length > 0,
      items: document.querySelectorAll('.bs-item').length,
      groups: document.querySelectorAll('.bs-group').length,
      pills: document.querySelectorAll('.bs-pill').length
    };
  })()`);
  check('file:// 浏览器检测页可用（' + BS_ITEM_COUNT + ' 项、4 组、4 pill）',
    f3.ws && f3.items === BS_ITEM_COUNT && f3.groups === 4 && f3.pills === 4, JSON.stringify(f3));
  check('file:// 检测页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  // 站内独立页面在 file:// 下同样可用（双击 HTML 即可）
  await goto(pathToFileURL(path.join(ROOT, 'pages/gaokao/math/2025-xinkao1/index.html')).href);
  const fGk = await evaluate(`(function () {
    var back = document.querySelector('a.back');
    return {
      title: document.title,
      h1: (document.querySelector('h1') || {}).textContent || '',
      backHref: back ? back.getAttribute('href') : null,
      figs: document.querySelectorAll('figure.page').length,
      imgs: document.images.length
    };
  })()`);
  const fGkImgs = await evaluate(WAIT_IMGS_JS);
  check('file:// 真题页可直开：标题 / h1 / 返回链接正确，2 张 WebP 全部加载成功（1819×1287）',
    fGk.title === '2025 年新课标 I 卷 · 数学 · 高考真题 | 工具通' && fGk.h1.trim() === '2025 年新课标 I 卷 · 数学' &&
    fGk.backHref === '../../../../index.html#/s/math' && fGk.figs === 2 && fGk.imgs === 2 &&
    fGkImgs.loaded === 2 && fGkImgs.dims.every((d) => d === '1819x1287'),
    JSON.stringify({ fGk, fGkImgs }));
  check('file:// 真题页全部请求都是 file: 协议（CDP 抓到 ' + navRequests.length + ' 条），无 http(s) 外站请求',
    navRequests.length >= 5 && navRequests.every((u) => u.indexOf('file://') === 0),
    JSON.stringify(navRequests.filter((u) => u.indexOf('file://') !== 0)));
  check('file:// 真题页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(pathToFileURL(path.join(ROOT, 'pages/concepts/projectile-motion.html')).href);
  const fCp = await evaluate(`(function () {
    var back = document.querySelector('.cn-back');
    return {
      title: document.title,
      h1: (document.querySelector('h1') || {}).textContent || '',
      backHref: back ? back.getAttribute('href') : null,
      canvases: document.querySelectorAll('canvas').length,
      targets: document.querySelectorAll('[target]').length
    };
  })()`);
  const fCpMath = await evaluate(WAIT_MJX_JS);
  const fCpCanvas = await evaluate(SAMPLE_CANVASES_JS);
  check('file:// 概念页可直开：标题 / 返回链接正确，本地 MathJax 渲染（mjx-container > 0），3 个 canvas 非空白',
    fCp.title === '抛体运动 · 物理互动笔记 | 工具通' && fCp.h1.trim() === '抛体运动' &&
    fCp.backHref === '../../index.html#/s/physics' && fCp.canvases === 3 && fCp.targets === 0 &&
    fCpMath.n > 0 && fCpCanvas.length === 3 && fCpCanvas.every((c) => c.w > 300 && c.h > 200 && c.ratio >= 0.0008),
    JSON.stringify({ fCp, mjx: fCpMath.n, canvas: fCpCanvas }));
  check('file:// 概念页请求全部为 file: 协议或 jsDelivr CDN 尝试（CDP 抓到 ' + navRequests.length + ' 条：html / concepts.css / concepts.js / tex-chtml.js / 本地 woff），无其它外站请求',
    navRequests.length >= 6 && navRequests.every((u) => u.indexOf('file://') === 0 || u.indexOf('jsdelivr.net') >= 0),
    JSON.stringify(navRequests.filter((u) => u.indexOf('file://') !== 0 && u.indexOf('jsdelivr.net') < 0)));
  check('file:// 概念页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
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
