/*
 * 工具通 · 浏览器实机检查 v2（开发用，无浏览器自动 skip）
 * 用本机 Edge / Chrome 无头模式 + CDP 打开真实页面，检查：
 *   1) 首页 8 张版块卡片（名称 / 数量徽标 / 顺序）与门户文案，无 console 报错
 *   2) 逐一点开 8 个版块：标题、条目数、空版块占位文案
 *   3) 工具版块 2 条目：外链 URL 精确、target/rel 正确、点击不被 SPA 路由劫持；内置工具可进入检测页
 *   4) 浏览器功能支持检测页正常渲染（≥40 项）、英语版块外链正确
 *   5) 跨版块搜索（命中 + 空状态 + 清空恢复）、「/」聚焦、主题切换
 *   6) 未知版块 / 未知路由 / 未知工具回首页并提示
 *   7) 最近打开记录（最多 6 条，localStorage 持久化）
 *   8) 390px 无横向溢出；file:// 双击直开可用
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

const URL_SCORE = 'https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link';
const URL_WORD = 'https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link';

// 版块顺序、名称、条目数与首页徽标文案（与 assets/js/sections.js 对应）
const SECTIONS = [
  { id: 'notice', name: '公告', items: 3, badge: '3 条公告' },
  { id: 'tools', name: '工具', items: 2, badge: '2 项' },
  { id: 'chinese', name: '语文', items: 0, badge: '筹备中' },
  { id: 'math', name: '数学', items: 0, badge: '筹备中' },
  { id: 'english', name: '英语', items: 1, badge: '1 项' },
  { id: 'physics', name: '物理', items: 0, badge: '筹备中' },
  { id: 'chemistry', name: '化学', items: 0, badge: '筹备中' },
  { id: 'geography', name: '地理', items: 0, badge: '筹备中' }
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

  /* ---------- 3. 首页：8 张版块卡片 ---------- */
  console.log('\n── 首页 8 版块卡片（桌面 1280×900）');
  await goto(BASE + '#/');
  const homeInfo = await evaluate(`(function () {
    var cards = [].slice.call(document.querySelectorAll('#section-grid .section-card'));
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
      heroText: (document.querySelector('.hero') || {}).textContent || '',
      heroH1: (document.querySelector('.hero h1') || {}).textContent || '',
      placeholder: (document.getElementById('search-input') || {}).placeholder || '',
      title: document.title,
      gridVisible: !document.getElementById('sections-section').hidden,
      searchHidden: document.getElementById('search-section').hidden
    };
  })()`);
  check('首页 8 张版块卡片', homeInfo.n === 8, '实际 ' + homeInfo.n);
  check('卡片顺序为 公告/工具/语文/数学/英语/物理/化学/地理',
    JSON.stringify(homeInfo.ids) === JSON.stringify(SECTIONS.map((s) => s.id)), JSON.stringify(homeInfo.ids));
  check('卡片名称正确', JSON.stringify(homeInfo.names) === JSON.stringify(SECTIONS.map((s) => s.name)), JSON.stringify(homeInfo.names));
  check('卡片数量徽标正确（3 条公告 / 2 项 / 1 项 / 筹备中）',
    JSON.stringify(homeInfo.badges) === JSON.stringify(SECTIONS.map((s) => s.badge)), JSON.stringify(homeInfo.badges));
  check('卡片整张可点（<a>，href=#/s/<id>）',
    homeInfo.tagName === 'A' && JSON.stringify(homeInfo.hrefs) === JSON.stringify(SECTIONS.map((s) => '#/s/' + s.id)),
    homeInfo.tagName + ' ' + JSON.stringify(homeInfo.hrefs));
  check('每张卡片都有图标与一句话说明', homeInfo.icons.every((x) => x.length > 0), JSON.stringify(homeInfo.icons));
  check('旧工具卡片网格 / 分类 chips 已不存在', homeInfo.legacy === 0 && homeInfo.chips === 0,
    'legacy=' + homeInfo.legacy + ' chips=' + homeInfo.chips);
  check('门户文案（hero 提到 8 个版块，搜索框已改为跨版块搜索）',
    homeInfo.heroText.indexOf('8 个版块') >= 0 && homeInfo.placeholder.indexOf('搜索') >= 0,
    homeInfo.heroH1 + ' | ' + homeInfo.placeholder);
  check('首页默认显示版块网格、隐藏搜索结果区', homeInfo.gridVisible && homeInfo.searchHidden);
  check('首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  const focusRes = await evaluate(`(function () {
    var card = document.querySelector('#section-grid .section-card');
    card.focus();
    var okFocus = document.activeElement === card;
    var outline = getComputedStyle(card).outlineStyle;
    return { okFocus: okFocus, tabIndex: card.tabIndex, outline: outline };
  })()`);
  check('版块卡片键盘可达（可聚焦，tabIndex=0）', focusRes.okFocus && focusRes.tabIndex === 0, JSON.stringify(focusRes));

  /* ---------- 4. 搜索（跨版块） ---------- */
  console.log('\n── 跨版块搜索');
  const s1 = await evaluate(`(function () {
    __t.set('search-input', '成绩');
    var rows = [].slice.call(document.querySelectorAll('#search-results .result-item'));
    return {
      count: rows.length,
      gridHidden: document.getElementById('sections-section').hidden,
      searchShown: !document.getElementById('search-section').hidden,
      countText: document.getElementById('search-count').textContent,
      rows: rows.map(function (li) {
        var a = li.querySelector('a');
        var badges = [].slice.call(li.querySelectorAll('.result-meta .badge')).map(function (b) { return b.textContent; });
        return {
          href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') || '',
          title: (li.querySelector('.result-title') || {}).textContent || '',
          badges: badges,
          howto: (li.querySelector('.result-howto') || {}).textContent || ''
        };
      })
    };
  })()`);
  const scoreRow = s1.rows.filter((r) => r.href === URL_SCORE)[0];
  check('搜索「成绩」命中工具版块外链条目（URL 精确、新窗口打开、所属版块标注）',
    !!scoreRow && scoreRow.title === '成绩查询系统方案' && scoreRow.target === '_blank' &&
    scoreRow.rel.indexOf('noopener') >= 0 && scoreRow.rel.indexOf('noreferrer') >= 0 &&
    scoreRow.badges.indexOf('工具') >= 0 && scoreRow.howto.indexOf('新窗口') >= 0,
    JSON.stringify(scoreRow));
  check('搜索时隐藏版块网格、显示结果区', s1.gridHidden && s1.searchShown && s1.count >= 1, JSON.stringify({ hidden: s1.gridHidden, n: s1.count }));
  check('结果区计数文案更新', s1.countText.indexOf('找到') >= 0, s1.countText);

  const s2 = await evaluate(`(function () {
    __t.set('search-input', '单词');
    var rows = [].slice.call(document.querySelectorAll('#search-results .result-item'));
    return rows.map(function (li) {
      var a = li.querySelector('a');
      return { href: a.getAttribute('href'), target: a.getAttribute('target'), title: (li.querySelector('.result-title') || {}).textContent || '' };
    });
  })()`);
  const wordRow = s2.filter((r) => r.href === URL_WORD)[0];
  check('搜索「单词」命中英语版块外链条目（URL 精确）',
    !!wordRow && wordRow.title === '静态单词查询网页实施方案' && wordRow.target === '_blank', JSON.stringify(wordRow));

  const s3 = await evaluate(`(function () {
    __t.set('search-input', '支持');
    var rows = [].slice.call(document.querySelectorAll('#search-results .result-item'));
    return rows.map(function (li) {
      var a = li.querySelector('a');
      return { href: a.getAttribute('href'), target: a.getAttribute('target'), title: (li.querySelector('.result-title') || {}).textContent || '' };
    });
  })()`);
  const bsRow = s3.filter((r) => r.href === '#/t/browser-support')[0];
  check('搜索「支持」命中内置工具（站内路由，不是外链）',
    !!bsRow && bsRow.title === '浏览器功能支持检测' && bsRow.target === null, JSON.stringify(bsRow));

  const s4 = await evaluate(`(function () {
    __t.set('search-input', '物理');
    var rows = [].slice.call(document.querySelectorAll('#search-results .result-item a'));
    return rows.map(function (a) { return a.getAttribute('href'); });
  })()`);
  check('搜索「物理」可命中空版块（#/s/physics）', s4.indexOf('#/s/physics') >= 0, JSON.stringify(s4));

  const s5 = await evaluate(`(function () {
    __t.set('search-input', 'zzzz-不存在-jjjj');
    var emptyEl = document.getElementById('search-empty');
    var list = document.getElementById('search-results');
    return { emptyShown: !emptyEl.hidden, listHidden: list.hidden, emptyTitle: (emptyEl.querySelector('.empty-title') || {}).textContent || '', rows: list.querySelectorAll('.result-item').length };
  })()`);
  check('搜索无结果显示空状态', s5.emptyShown && s5.listHidden && s5.rows === 0 && s5.emptyTitle.indexOf('没有找到') >= 0, JSON.stringify(s5));

  const s6 = await evaluate(`(function () {
    __t.set('search-input', '');
    return {
      cards: document.querySelectorAll('#section-grid .section-card').length,
      gridHidden: document.getElementById('sections-section').hidden,
      searchHidden: document.getElementById('search-section').hidden
    };
  })()`);
  check('清空搜索后恢复 8 张卡片并隐藏结果区', s6.cards === 8 && !s6.gridHidden && s6.searchHidden, JSON.stringify(s6));

  const slash = await evaluate(`(function () {
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    var focused = document.activeElement && document.activeElement.id === 'search-input';
    __t.set('search-input', '成绩');
    var hasRows = document.querySelectorAll('#search-results .result-item').length > 0;
    document.getElementById('search-input').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    var cleared = document.getElementById('search-input').value === '';
    return { focused: focused, hasRows: hasRows, cleared: cleared };
  })()`);
  check('按「/」聚焦搜索框，Esc 清空', slash.focused && slash.hasRows && slash.cleared, JSON.stringify(slash));
  check('搜索过程无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 5. 主题切换（浅色 / 深色） ---------- */
  const themeRes = await evaluate(`(function () {
    var card = document.querySelector('#section-grid .section-card');
    var before = document.documentElement.getAttribute('data-theme');
    var bgBefore = getComputedStyle(card).backgroundColor;
    var btn = document.getElementById('theme-toggle');
    btn.click();
    var after = document.documentElement.getAttribute('data-theme');
    var bgAfter = getComputedStyle(card).backgroundColor;
    var stored = null;
    try { stored = localStorage.getItem('toolhub.theme'); } catch (e) {}
    btn.click();
    var back = document.documentElement.getAttribute('data-theme');
    return { before: before, after: after, stored: stored, back: back, bgBefore: bgBefore, bgAfter: bgAfter };
  })()`);
  check('主题切换：data-theme 翻转、写 localStorage、卡片配色随之变化',
    themeRes.after !== themeRes.before && themeRes.stored === themeRes.after &&
    themeRes.back === themeRes.before && themeRes.bgBefore !== themeRes.bgAfter, JSON.stringify(themeRes));
  check('主题切换无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 6. 逐一点开 8 个版块 ---------- */
  console.log('\n── 8 个版块页（标题 / 条目数 / 空状态）');
  for (const sec of SECTIONS) {
    await goto(BASE + '#/s/' + sec.id);
    const info = await evaluate(`(function () {
      var crumb = document.querySelector('.breadcrumb [aria-current="page"]');
      var h1 = document.querySelector('.section-page h1');
      var empty = document.getElementById('section-empty');
      return {
        crumb: crumb ? crumb.textContent.trim() : '',
        h1: h1 ? h1.textContent.trim() : '',
        entries: document.querySelectorAll('#entry-list .entry-card').length,
        notices: document.querySelectorAll('#entry-list .notice-card').length,
        empty: !!empty,
        emptyTitle: empty ? (empty.querySelector('.empty-title') || {}).textContent || '' : '',
        emptyChips: empty ? empty.querySelectorAll('.chips .chip').length : 0,
        backHome: empty ? !!empty.querySelector('a[href="#/"]') : false,
        lead: (document.querySelector('.section-lead') || {}).textContent || '',
        badge: (document.querySelector('.section-meta .badge') || {}).textContent || '',
        title: document.title
      };
    })()`);
    const total = info.entries + info.notices;
    let good = info.crumb === sec.name && info.h1 === sec.name && info.lead.length > 4 && info.title.indexOf(sec.name) === 0;
    if (sec.items > 0) good = good && total === sec.items && !info.empty;
    else {
      good = good && total === 0 && info.empty && info.emptyTitle.indexOf('内容筹备中，敬请期待') >= 0 &&
        info.emptyChips === 7 && info.backHome;
    }
    check('#' + sec.id + ' ' + sec.name + '：标题/条目 ' + total + '/' + sec.items + (sec.items ? '' : '（空状态占位）') + ' + 无报错',
      good && routeErrors.length === 0, JSON.stringify(info) + ' ' + routeErrors.join(' | '));
  }

  /* ---------- 7. 工具版块：2 条目 + 外链属性 + 内置工具入口 ---------- */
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
      linkText: link ? link.textContent : '',
      toolHref: tool ? tool.getAttribute('href') : null,
      toolText: tool ? tool.textContent : ''
    };
  })()`);
  check('工具版块共 2 条目（1 外链 + 1 内置工具）',
    toolsInfo.n === 2 && toolsInfo.linkCount === 1 && toolsInfo.toolCount === 1, JSON.stringify(toolsInfo));
  check('外链条目 href 严格等于给定 URL，且有 target=_blank / rel=noopener noreferrer',
    toolsInfo.linkHref === URL_SCORE && toolsInfo.linkTarget === '_blank' &&
    /noopener/.test(toolsInfo.linkRel || '') && /noreferrer/.test(toolsInfo.linkRel || ''), JSON.stringify(toolsInfo));
  check('外链条目卡片上标注「外部链接」', toolsInfo.linkText.indexOf('外部链接') >= 0 && toolsInfo.linkText.indexOf('成绩查询系统方案') >= 0,
    toolsInfo.linkText.slice(0, 60));
  check('内置工具条目指向 #/t/browser-support 且标明内置工具',
    toolsInfo.toolHref === '#/t/browser-support' && toolsInfo.toolText.indexOf('浏览器功能支持检测') >= 0 &&
    toolsInfo.toolText.indexOf('内置工具') >= 0, JSON.stringify(toolsInfo));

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
  check('点击外链不被 SPA 拦截（未被 preventDefault，当前路由不变）',
    clickRes.prevented === false && clickRes.hashAfter === '#/s/tools' && clickRes.hashBefore === '#/s/tools', JSON.stringify(clickRes));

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

  /* ---------- 8. 内置工具页：浏览器功能支持检测 ---------- */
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
      h1: (document.querySelector('.tool-page h1') || {}).textContent || ''
    };
  })()`);
  check('检测页正常渲染：汇总 4 pill、4 组、≥40 项、环境信息 ≥15 条',
    bs.ws && bs.items >= 40 && bs.groups === 4 && bs.pills === 4 && bs.env >= 15 && !bs.loadErr,
    JSON.stringify(bs));
  check('检测页标题与汇总文案正确', bs.h1 === '浏览器功能支持检测' && bs.rateText.indexOf('综合支持率') >= 0, bs.h1 + ' | ' + bs.rateText);
  const redetect = await evaluate(`(function () {
    var okClick = __t.clickText('重新检测');
    return { okClick: okClick, items: document.querySelectorAll('.bs-item').length, pills: document.querySelectorAll('.bs-pill').length };
  })()`);
  check('「重新检测」可重复执行', redetect.okClick && redetect.items >= 40 && redetect.pills === 4, JSON.stringify(redetect));
  check('检测页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  /* ---------- 9. 英语版块 ---------- */
  console.log('\n── 英语版块（#/s/english）');
  await goto(BASE + '#/s/english');
  const en = await evaluate(`(function () {
    var link = document.querySelector('#entry-list .entry-link');
    return {
      count: document.querySelectorAll('#entry-list .entry-card').length,
      href: link ? link.getAttribute('href') : null,
      target: link ? link.getAttribute('target') : null,
      rel: link ? link.getAttribute('rel') : null,
      text: link ? link.textContent : ''
    };
  })()`);
  check('英语版块 1 条目，外链 href 严格等于给定 URL + target/rel 正确',
    en.count === 1 && en.href === URL_WORD && en.target === '_blank' && /noopener/.test(en.rel || '') && /noreferrer/.test(en.rel || ''),
    JSON.stringify(en));
  check('英语条目文案含方案名与「外部链接」',
    en.text.indexOf('静态单词查询网页实施方案') >= 0 && en.text.indexOf('外部链接') >= 0, en.text.slice(0, 80));

  /* ---------- 10. 最近打开 ---------- */
  console.log('\n── 最近打开（最多 6 条，localStorage 持久化）');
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

  /* ---------- 11. 未知路由容错 ---------- */
  console.log('\n── 未知版块 / 未知路由 / 未知工具');
  await goto(BASE + '#/s/no-such-section');
  await sleep(250);
  let r = await evaluate(`(function () {
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length, toast: document.getElementById('toast-region').textContent.trim() };
  })()`);
  check('未知版块 id 回首页并提示', r.hash === '#/' && r.cards === 8 && r.toast.length > 0, JSON.stringify(r));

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
    return { hash: location.hash, cards: document.querySelectorAll('#section-grid .section-card').length };
  })()`);
  check('带 #main 直开也能渲染首页（跳过导航容错）', r.cards === 8 && r.hash === '#/', JSON.stringify(r));

  /* ---------- 12. 窄屏（390×844） ---------- */
  console.log('\n── 移动端 390×844 无横向溢出');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  for (const hash of ['#/', '#/s/notice', '#/s/tools', '#/s/english', '#/s/physics', '#/t/browser-support']) {
    await goto(BASE + hash);
    const m = await evaluate(`(function () {
      var de = document.documentElement;
      return { sw: de.scrollWidth, iw: window.innerWidth, bodySw: document.body.scrollWidth };
    })()`);
    check('390px ' + hash + ' 无横向溢出（' + m.sw + ' ≤ ' + m.iw + '）', m.sw <= m.iw + 1, JSON.stringify(m));
  }
  await goto(BASE + '#/');
  const mSearch = await evaluate(`(function () {
    __t.set('search-input', '方案');
    var de = document.documentElement;
    return { sw: de.scrollWidth, iw: window.innerWidth, rows: document.querySelectorAll('#search-results .result-item').length };
  })()`);
  check('390px 搜索结果无横向溢出', mSearch.sw <= mSearch.iw + 1 && mSearch.rows >= 1, JSON.stringify(mSearch));
  await send('Emulation.clearDeviceMetricsOverride');

  /* ---------- 13. file:// 直开 ---------- */
  console.log('\n── file:// 双击直开');
  const fileBase = pathToFileURL(path.join(ROOT, 'index.html')).href;
  await goto(fileBase + '#/');
  const f1 = await evaluate(`(function () {
    return {
      cards: document.querySelectorAll('#section-grid .section-card').length,
      names: [].slice.call(document.querySelectorAll('#section-grid .sec-name')).map(function (e) { return e.textContent; })
    };
  })()`);
  check('file:// 首页 8 张版块卡片', f1.cards === 8 && f1.names.join(',') === SECTIONS.map((s) => s.name).join(','), JSON.stringify(f1));
  check('file:// 首页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));

  await goto(fileBase + '#/s/tools');
  const f2 = await evaluate(`(function () {
    var link = document.querySelector('#entry-list .entry-link');
    return {
      entries: document.querySelectorAll('#entry-list .entry-card').length,
      href: link ? link.getAttribute('href') : null,
      target: link ? link.getAttribute('target') : null
    };
  })()`);
  check('file:// 工具版块 2 条目且外链 href 正确',
    f2.entries === 2 && f2.href === URL_SCORE && f2.target === '_blank', JSON.stringify(f2));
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
  check('file:// 浏览器检测页可用（≥40 项、4 组、4 pill）', f3.ws && f3.items >= 40 && f3.groups === 4 && f3.pills === 4, JSON.stringify(f3));
  check('file:// 检测页无 console 报错', routeErrors.length === 0, routeErrors.join(' | '));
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
