/*
 * 工具通 · 自测脚本 v3（Node 直接运行：node tests/run.mjs）
 * 纯逻辑 + 静态一致性测试：不依赖浏览器、不依赖任何 npm 包。
 * 覆盖：公告数据 / 8 版块（关于第一）/ 关于页内容 / 无搜索残留 / 外链当前页打开（无 target=_blank）/
 *       已删除工具与 vendor 的清理 / 脚本依赖顺序与 ?v=3 / README 同步。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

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

/* ============================ 常量 ============================ */

const SECTION_IDS = ['about', 'tools', 'chinese', 'math', 'english', 'physics', 'chemistry', 'geography'];
const SECTION_NAMES = ['关于', '工具', '语文', '数学', '英语', '物理', '化学', '地理'];
const EMPTY_SECTIONS = ['chinese', 'math', 'physics', 'chemistry', 'geography'];

const URL_SCORE_QUERY = 'https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link';
const URL_WORD_QUERY = 'https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link';
const URL_REPO = 'https://github.com/kuskaya1/gongjutong';
const URL_SITE = 'https://kuskaya1.github.io/gongjutong/';

const DELETED_TOOLS = [
  'word-count', 'case-convert', 'text-dedupe', 'regex-test', 'json-format', 'base64', 'url-codec',
  'timestamp', 'qrcode', 'uuid', 'password', 'hash', 'unit-convert', 'color-convert', 'percent-calc',
  'compound-interest'
];
const DELETED_VENDOR = ['bytes.js', 'md5.js', 'sha.js', 'qrcode.js'];
// 这些 id 在其它语境里可能是普通词（如 location.hash），单独用于「源码无残留」检查时只取无歧义的子集
const UNAMBIGUOUS_DELETED_IDS = [
  'word-count', 'case-convert', 'text-dedupe', 'regex-test', 'json-format', 'base64', 'url-codec',
  'qrcode', 'uuid', 'unit-convert', 'color-convert', 'percent-calc', 'compound-interest'
];

/* ============================ 加载源码到沙箱 ============================ */

const sandbox = { console };
vm.createContext(sandbox);

function loadScript(rel) {
  const abs = path.join(ROOT, rel);
  const code = fs.readFileSync(abs, 'utf8');
  vm.runInContext(code, sandbox, { filename: rel });
}

const JS_SOURCES = [
  'assets/js/registry.js',
  'assets/js/utils.js',
  'assets/js/sections.js',
  'assets/js/tools/browser-support.js',
  'assets/js/app.js'
];

for (const rel of JS_SOURCES.slice(0, 4)) loadScript(rel);

const ToolHub = sandbox.ToolHub;
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

/* ============================ 1. 版块数据 ============================ */

group('版块数据：8 个版块（关于、工具、语文、数学、英语、物理、化学、地理）');

test('恰好 8 个版块，id 与名称顺序固定（关于第一、工具第二）', () => {
  eq(ToolHub.sections.length, 8, '版块数量');
  eq(JSON.stringify(ToolHub.sections.map((s) => s.id)), JSON.stringify(SECTION_IDS), '版块 id 顺序');
  eq(JSON.stringify(ToolHub.sections.map((s) => s.name)), JSON.stringify(SECTION_NAMES), '版块名称顺序');
  eq(ToolHub.sections[0].id, 'about', '第 1 格应为关于');
  eq(ToolHub.sections[1].id, 'tools', '第 2 格应为工具');
});

test('每个版块字段齐全：icon / tone / desc / items，id 唯一，tone 互不重复', () => {
  const seen = new Set();
  const tones = new Set();
  for (const sec of ToolHub.sections) {
    ok(typeof sec.id === 'string' && sec.id.length > 0, 'id：' + sec.id);
    ok(!seen.has(sec.id), 'id 重复：' + sec.id);
    seen.add(sec.id);
    ok(typeof sec.icon === 'string' && sec.icon.length > 0, sec.id + ' icon');
    ok(typeof sec.tone === 'string' && sec.tone.length > 0, sec.id + ' tone');
    ok(!tones.has(sec.tone), 'tone 重复：' + sec.tone + '（' + sec.id + '）');
    tones.add(sec.tone);
    ok(typeof sec.desc === 'string' && sec.desc.length >= 6, sec.id + ' desc');
    ok(Array.isArray(sec.items), sec.id + ' items');
    eq(ToolHub.getSection(sec.id), sec, 'getSection(' + sec.id + ')');
  }
  eq(ToolHub.getSection('no-such-section'), null, '未知版块返回 null');
});

test('版块主题色 tone 都在 style.css 里有对应 .tone-* 类', () => {
  const css = read('assets/css/style.css');
  for (const sec of ToolHub.sections) {
    ok(new RegExp('\\.tone-' + sec.tone + '\\s*\\{').test(css), '缺少 .tone-' + sec.tone + '（' + sec.id + '）');
  }
});

test('公告不再是版块：不存在 id=notice 的版块，也没有 kind=notice 的条目', () => {
  eq(ToolHub.getSection('notice'), null, 'getSection("notice") 必须为 null');
  eq(ToolHub.sections.filter((s) => s.id === 'notice').length, 0, '不得存在 notice 版块');
  eq(ToolHub.sections.filter((s) => /公告/.test(s.name)).length, 0, '不得存在名称含「公告」的版块');
  for (const sec of ToolHub.sections) {
    for (const it of sec.items) {
      ok(it.kind !== 'notice', sec.id + ' 仍存在 kind=notice 条目：' + it.id);
    }
  }
});

test('关于版块不是空版块：有 layout=about 内容标记，且 ToolHub.about 内容完整', () => {
  const about = ToolHub.getSection('about');
  ok(about, 'about 版块存在');
  eq(about.name, '关于');
  eq(about.layout, 'about', 'about 版块应有 layout: "about" 标记（渲染为站点介绍页）');
  eq(about.items.length, 0, 'about 不走条目卡片列表');

  const info = ToolHub.about;
  ok(info && typeof info === 'object', 'ToolHub.about 数据缺失');
  eq(info.versionLabel, 'v3', '关于页版本标识');
  ok(/^3\./.test(info.version), '关于页版本号应为 3.x，实际 ' + info.version);
  eq(info.updated, '2026-12-31', '关于页更新日期');
  ok(Array.isArray(info.intro) && info.intro.length >= 2, '站点定位应有 ≥2 段');
  ok(info.intro.every((p) => typeof p === 'string' && p.length > 20), '每段站点定位都要有实质内容');
  ok(Array.isArray(info.highlights) && info.highlights.length >= 3, '站点定位要点 ≥3 条');
  for (const h of info.highlights) {
    ok(h.title && h.text, '要点缺少 title/text：' + JSON.stringify(h));
  }
  ok(Array.isArray(info.info) && info.info.length >= 4, '站点信息行 ≥4 条');
  for (const row of info.info) ok(row.k && row.v, '站点信息行缺少 k/v：' + JSON.stringify(row));
  ok(Array.isArray(info.changelog) && info.changelog.length >= 2, '更新记录 ≥2 条');
  ok(info.changelog[0].version === 'v3' && info.changelog[0].date === '2026-12-31', '更新记录首条应为 v3 / 2026-12-31');
});

test('关于页相关链接：GitHub 仓库与在线地址 URL 精确，且不含 _blank', () => {
  const links = ToolHub.about.links;
  ok(Array.isArray(links) && links.length === 2, '关于页应有 2 条相关链接');
  const urls = links.map((l) => l.url);
  ok(urls.includes(URL_REPO), '缺少 GitHub 仓库链接：' + JSON.stringify(urls));
  ok(urls.includes(URL_SITE), '缺少在线地址链接：' + JSON.stringify(urls));
  for (const l of links) {
    ok(l.label && l.label.length > 0, '链接缺少 label：' + l.url);
    ok(!('target' in l), '关于页链接数据不应带 target：' + l.url);
    ok(!/&amp;/.test(l.url), '链接 URL 不能含 HTML 实体：' + l.url);
  }
  const aboutSource = read('assets/js/sections.js');
  ok(aboutSource.indexOf(URL_REPO) >= 0 && aboutSource.indexOf(URL_SITE) >= 0, 'sections.js 应保存关于页两个链接');
  ok(aboutSource.indexOf("'_blank'") < 0, 'sections.js 不允许出现 _blank');
});

test('条目统计：工具 2 条、英语 1 条，其余 5 个版块为空（筹备中）', () => {
  eq(ToolHub.countEntries(ToolHub.getSection('tools')), 2, '工具版块条目数');
  eq(ToolHub.countEntries(ToolHub.getSection('english')), 1, '英语版块条目数');
  for (const id of EMPTY_SECTIONS) {
    eq(ToolHub.countEntries(ToolHub.getSection(id)), 0, id + ' 应为空版块');
  }
});

test('工具版块：第 1 条为外链「成绩查询系统方案」，URL 精确匹配', () => {
  const items = ToolHub.getSection('tools').items;
  const link = items.filter((it) => it.kind === 'link')[0];
  ok(link, '应有 kind=link 的条目');
  eq(link.title, '成绩查询系统方案');
  eq(link.url, URL_SCORE_QUERY, '成绩查询系统方案 URL');
  ok(typeof link.desc === 'string' && link.desc.length > 6, '外链条目应有 desc');
  ok(link.desc.indexOf('当前页面打开') >= 0, '外链描述应写明「当前页面打开」');
});

test('工具版块：第 2 条为内置工具「浏览器功能支持检测」→ browser-support', () => {
  const items = ToolHub.getSection('tools').items;
  const toolItem = items.filter((it) => it.kind === 'tool')[0];
  ok(toolItem, '应有 kind=tool 的条目');
  eq(toolItem.toolId, 'browser-support');
  eq(toolItem.title, '浏览器功能支持检测');
  ok(ToolHub.getTool(toolItem.toolId), 'toolId 必须在注册表里存在');
});

test('英语版块：1 条外链「静态单词查询网页实施方案」，URL 精确匹配', () => {
  const items = ToolHub.getSection('english').items;
  eq(items.length, 1, '英语条目数');
  const link = items[0];
  eq(link.kind, 'link');
  eq(link.title, '静态单词查询网页实施方案');
  eq(link.url, URL_WORD_QUERY, '单词查询方案 URL');
  ok(link.desc.indexOf('当前页面打开') >= 0, '外链描述应写明「当前页面打开」');
});

test('所有外链 URL 原样保存：https 开头、不含 HTML 转义实体', () => {
  for (const sec of ToolHub.sections) {
    for (const it of sec.items) {
      if (it.kind !== 'link') continue;
      ok(/^https:\/\//.test(it.url), it.id + ' 应为 https 外链：' + it.url);
      ok(!/&amp;|&lt;|&gt;|&quot;/.test(it.url), it.id + ' URL 不能含 HTML 实体：' + it.url);
    }
  }
});

test('条目 id 在版块内唯一，kind 只能是 link / tool，字段齐全', () => {
  for (const sec of ToolHub.sections) {
    const seen = new Set();
    for (const it of sec.items) {
      ok(['link', 'tool'].includes(it.kind), sec.id + ' 条目 kind 非法：' + it.kind);
      ok(typeof it.id === 'string' && it.id.length > 0, sec.id + ' 条目缺少 id');
      ok(!seen.has(it.id), sec.id + ' 条目 id 重复：' + it.id);
      seen.add(it.id);
      ok(typeof it.title === 'string' && it.title.length > 0, it.id + ' title');
      ok(typeof it.desc === 'string' && it.desc.length > 0, it.id + ' desc');
      if (it.kind === 'tool') ok(ToolHub.getTool(it.toolId), it.id + ' 的 toolId 未注册');
      if (it.kind === 'link') ok(/^https:\/\//.test(it.url), it.id + ' 外链 URL 非法');
    }
  }
});

/* ============================ 2. 公告数据 ============================ */

group('公告数据 ToolHub.notices：3 条，独立于版块，日期 2026-12-31');

test('恰好 3 条公告，字段齐全（id / tag / date / title / desc）', () => {
  const notices = ToolHub.notices;
  ok(Array.isArray(notices), 'ToolHub.notices 必须是数组');
  eq(notices.length, 3, '公告条数');
  const seen = new Set();
  for (const n of notices) {
    ok(typeof n.id === 'string' && n.id.length > 0, '公告缺少 id');
    ok(!seen.has(n.id), '公告 id 重复：' + n.id);
    seen.add(n.id);
    ok(typeof n.tag === 'string' && n.tag.length > 0, n.id + ' tag');
    eq(n.date, '2026-12-31', n.id + ' date');
    ok(typeof n.title === 'string' && n.title.length > 4, n.id + ' title');
    ok(typeof n.desc === 'string' && n.desc.length > 20, n.id + ' desc');
  }
});

test('公告的站内跳转 route 指向真实版块（且不再指向 notice）', () => {
  const withRoute = ToolHub.notices.filter((n) => n.route);
  ok(withRoute.length >= 2, '至少 2 条公告带站内跳转，实际 ' + withRoute.length);
  for (const n of withRoute) {
    const m = /^#\/s\/([a-z0-9_-]+)$/.exec(n.route);
    ok(m, n.id + ' route 必须是 #/s/<sectionId> 形式：' + n.route);
    ok(ToolHub.getSection(m[1]), n.id + ' route 指向不存在的版块：' + n.route);
    ok(n.route !== '#/s/notice', n.id + ' 不能再指向已取消的 notice 版块');
    ok(n.routeLabel && n.routeLabel.length > 0, n.id + ' 缺少 routeLabel');
  }
});

test('公告文案不再出现「新窗口」表述，且明确当前页面打开', () => {
  const json = JSON.stringify(ToolHub.notices);
  ok(json.indexOf('新窗口') < 0, '公告文案仍出现「新窗口」');
  ok(json.indexOf('_blank') < 0, '公告文案不允许出现 _blank');
  ok(ToolHub.notices.some((n) => n.desc.indexOf('当前页面打开') >= 0), '公告应写明「当前页面打开」');
});

/* ============================ 3. 注册表（仅剩内置工具） ============================ */

group('注册表：只注册了 browser-support 一个内置工具');

test('恰有 1 个工具：browser-support，字段齐全', () => {
  eq(ToolHub.tools.length, 1, '工具数量');
  const t = ToolHub.getTool('browser-support');
  ok(t, 'browser-support 已注册');
  eq(t.id, 'browser-support');
  eq(t.name, '浏览器功能支持检测');
  ok(typeof t.icon === 'string' && t.icon.length > 0, 'icon');
  ok(typeof t.desc === 'string' && t.desc.length > 10, 'desc');
  eq(t.category, 'browser');
  ok(Array.isArray(t.keywords) && t.keywords.includes('支持'), 'keywords 应含「支持」');
  ok(typeof t.mount === 'function', 'mount 必须是函数');
  eq(ToolHub.toolsByCategory('browser').length, 1);
  eq(ToolHub.toolsByCategory('all').length, 1);
});

test('已删除的 16 个工具都不在注册表里', () => {
  for (const id of DELETED_TOOLS) eq(ToolHub.getTool(id), null, id + ' 应已删除');
});

test('ToolHub 版本号已升到 3.x', () => {
  ok(/^3\./.test(ToolHub.version), 'version = ' + ToolHub.version);
});

/* ============================ 4. 搜索框已取消（零残留） ============================ */

group('取消搜索框：数据 / 渲染 / 样式 / 入口页零残留');

test('sections.js 不再提供 searchSite，源码里不出现 search', () => {
  const code = read('assets/js/sections.js');
  eq(ToolHub.searchSite, undefined, 'ToolHub.searchSite 应已删除');
  ok(!/search/i.test(code), 'sections.js 仍出现 search');
});

test('app.js 无搜索结果视图 / 无搜索框 / 无「/ 聚焦、Esc 清空」键盘逻辑', () => {
  const app = read('assets/js/app.js');
  ok(!/search/i.test(app), 'app.js 仍出现 search');
  ok(app.indexOf('searchSite') < 0, 'app.js 仍调用 searchSite');
  ok(app.indexOf('keydown') < 0, 'app.js 仍有 keydown 监听（/ 聚焦、Esc 清空应已删除）');
  ok(app.indexOf('Escape') < 0, 'app.js 仍处理 Escape');
});

test('index.html 无搜索框 / 无「搜索」字样', () => {
  const html = read('index.html');
  ok(!/search/i.test(html), 'index.html 仍出现 search');
  ok(html.indexOf('搜索') < 0, 'index.html 仍出现「搜索」');
  ok(!/type="search"/.test(html), 'index.html 不得有搜索输入框');
});

test('style.css 无搜索 / 搜索结果相关样式残留', () => {
  const css = read('assets/css/style.css');
  for (const sel of ['.search-box', '.search-input', '.search-icon', '.search-kbd', '.search-clear',
    '.search-hint', '.result-list', '.result-item', '.result-link', '.result-icon', '.result-main',
    '.result-title', '.result-desc', '.result-meta', '.result-howto', '.result-go']) {
    ok(css.indexOf(sel) < 0, 'CSS 仍残留搜索样式：' + sel);
  }
});

/* ============================ 5. 已删除文件与清理 ============================ */

group('清理：已删工具 / vendor 不存在，index.html 不再引用');

test('16 个旧工具脚本已删除', () => {
  for (const id of DELETED_TOOLS) {
    ok(!exists('assets/js/tools/' + id + '.js'), 'assets/js/tools/' + id + '.js 仍存在');
  }
  eq(fs.readdirSync(path.join(ROOT, 'assets/js/tools')).join(','), 'browser-support.js', 'tools 目录只应剩 browser-support.js');
});

test('vendor 目录及其 4 个算法库已删除', () => {
  ok(!exists('assets/js/vendor'), 'assets/js/vendor 目录仍存在');
  for (const f of DELETED_VENDOR) ok(!exists('assets/js/vendor/' + f), 'vendor/' + f + ' 仍存在');
});

test('assets/js 下只有 registry / utils / sections / app 与 tools/browser-support.js', () => {
  const top = fs.readdirSync(path.join(ROOT, 'assets/js')).sort();
  eq(JSON.stringify(top), JSON.stringify(['app.js', 'registry.js', 'sections.js', 'tools', 'utils.js']), 'assets/js 目录内容');
});

test('index.html 只引入 5 个脚本，顺序为 registry → utils → sections → tools/browser-support → app', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"/g)].map((m) => m[1].split('?')[0]);
  eq(JSON.stringify(scripts), JSON.stringify([
    './assets/js/registry.js',
    './assets/js/utils.js',
    './assets/js/sections.js',
    './assets/js/tools/browser-support.js',
    './assets/js/app.js'
  ]), '脚本列表与顺序');
  ok(!/vendor\//.test(html), 'index.html 不应再引用 vendor');
  for (const id of UNAMBIGUOUS_DELETED_IDS) {
    ok(html.indexOf(id + '.js') < 0, 'index.html 仍引用 ' + id + '.js');
  }
});

test('index.html 的资源引用整体升级到 ?v=3（无 ?v=2 残留）', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  ok(refs.length >= 6, '静态资源引用数量：' + refs.length);
  for (const ref of refs) {
    ok(/\?v=3$/.test(ref), '资源必须带 ?v=3：' + ref);
  }
  ok(html.indexOf('?v=2') < 0, 'index.html 仍有 ?v=2 残留');
});

test('index.html 的所有 script / link 资源为相对路径且文件真实存在', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const assets = refs.filter((r) => r.startsWith('./'));
  ok(assets.length >= 6, '静态资源引用数量：' + assets.length);
  for (const ref of assets) {
    const clean = ref.split('?')[0];
    ok(clean.startsWith('./assets/'), '资源必须指向 ./assets/：' + ref);
    ok(exists(clean), '文件不存在：' + clean);
  }
  for (const ref of refs) {
    if (ref.startsWith('data:') || ref.startsWith('#')) continue;
    ok(!/^https?:/i.test(ref), 'index.html 不允许外链资源：' + ref);
    ok(!ref.startsWith('/'), '不允许根绝对路径：' + ref);
  }
});

test('index.html 无 ESM / 无内联外链样式；标题与页脚为门户文案', () => {
  const html = read('index.html');
  ok(!/type="module"/.test(html), '不允许 type="module"');
  ok(!/url\(\s*["']?https?:/i.test(html), '不允许内联外链样式');
  ok(/<title>[^<]*工具通/.test(html), 'title 应包含工具通');
  ok(html.indexOf('8 个版块') >= 0, '页脚应说明 8 个版块');
  ok(html.indexOf('17 个工具') < 0, '页脚不应再出现「17 个工具」');
  ok(!/_blank/.test(html), 'index.html 不允许出现 _blank');
});

test('源码无 TCCore 残留引用（vendor 删除后不得再引用）', () => {
  for (const rel of JS_SOURCES) {
    const code = read(rel);
    ok(code.indexOf('TCCore') < 0, rel + ' 仍引用 TCCore');
  }
});

test('源码无已删工具 id 残留引用', () => {
  const files = ['index.html', 'assets/js/app.js', 'assets/js/registry.js', 'assets/js/sections.js', 'assets/css/style.css'];
  for (const rel of files) {
    const code = read(rel);
    for (const id of UNAMBIGUOUS_DELETED_IDS) {
      ok(code.indexOf(id) < 0, rel + ' 仍出现已删工具 id：' + id);
    }
  }
});

test('JS 源码：无 ESM import/export、无 fetch、无 console.log、无 innerHTML 赋值', () => {
  for (const rel of JS_SOURCES) {
    const code = read(rel);
    ok(!/^\s*import\s+/m.test(code), rel + ' 不允许 ESM import');
    ok(!/^\s*export\s+/m.test(code), rel + ' 不允许 ESM export');
    ok(!/\bimport\s*\(/.test(code), rel + ' 不允许动态 import()');
    ok(!/\bfetch\s*\(/.test(code), rel + ' 不允许网络请求 fetch()');
    ok(!/console\.log\s*\(/.test(code), rel + ' 不允许残留 console.log');
    ok(!/\.innerHTML\s*=/.test(code), rel + ' 不允许 innerHTML 赋值（用户输入会注入）');
  }
  ok(!/type="module"/.test(read('index.html')));
});

/* ============================ 6. 外链与公告渲染约定 ============================ */

group('外链渲染约定：当前页面打开（无 target / 无 _blank）+ URL 原样写入 + 路由不劫持');

// 去掉注释后的可执行代码（注释里允许写「不设 target」这类说明）
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('app.js 可执行代码里不设置任何 target，也不出现 _blank / noopener', () => {
  const app = read('assets/js/app.js');
  const code = stripComments(app);
  ok(!/target/i.test(code), 'app.js 仍出现 target（外链必须当前页面打开）');
  ok(code.indexOf('_blank') < 0, 'app.js 仍出现 _blank');
  ok(code.indexOf('noopener') < 0, 'app.js 仍设置 noopener（当前页打开不需要）');
  ok(app.indexOf('href: item.url') >= 0, '外链 href 必须直接用 item.url（不转义）');
  ok(app.indexOf('href: l.url') >= 0, '关于页链接 href 必须直接用 l.url（不转义）');
});

test('app.js 路由只接管 #/、#/s/<id>、#/t/<id>，不劫持外链、不 preventDefault', () => {
  const app = read('assets/js/app.js');
  ok(app.indexOf('#\\/s\\/') >= 0, '应存在 #/s/<id> 路由解析');
  ok(app.indexOf('#\\/t\\/') >= 0, '应存在 #/t/<id> 路由解析');
  ok(!/doc\.addEventListener\('click'|document\.addEventListener\('click'|window\.addEventListener\('click'/.test(app),
    '不得用全局 click 拦截链接（外链必须走浏览器默认行为）');
  ok(!/preventDefault/.test(stripComments(app)), 'app.js 可执行代码不应出现 preventDefault');
});

test('app.js 渲染约定：条目卡片类名 / 公告大框 / 关于页 / 空版块占位都在', () => {
  const app = read('assets/js/app.js');
  ok(/class:\s*'entry-card entry-link'/.test(app), '外链条目应有 entry-link 类');
  ok(/class:\s*'entry-card entry-tool'/.test(app), '内置工具条目应有 entry-tool 类');
  ok(app.indexOf('notice-card') < 0, 'app.js 不应再有公告卡片（notice-card）');
  ok(app.indexOf("'notice-board") >= 0, 'app.js 应渲染公告大框（.notice-board）');
  ok(app.indexOf('notice-list') >= 0, 'app.js 应渲染公告列表（.notice-list）');
  ok(app.indexOf('notice-item') >= 0, 'app.js 应渲染单条公告（.notice-item）');
  ok(app.indexOf('noticeRoute') < 0, '不得残留旧公告路由字段');
  ok(app.indexOf("'about-page'") >= 0, 'app.js 应渲染关于页（.about-page）');
  ok(app.indexOf("'about-intro'") >= 0 && app.indexOf("'about-guide'") >= 0, '关于页应有站点定位与版块导览两节');
  ok(app.indexOf("'about-info'") >= 0 && app.indexOf("'about-links'") >= 0, '关于页应有站点信息与相关链接两节');
  ok(app.indexOf('内容筹备中，敬请期待') >= 0, '空版块占位文案不得丢失');
  ok(app.indexOf("layout === 'about'") >= 0, 'about 版块应按 layout 分支渲染');
});

test('公告渲染不含折叠控件（直接呈现，无需点击展开）', () => {
  const app = read('assets/js/app.js');
  ok(!/<details/.test(app), '公告不得折叠（不允许 details）');
  ok(app.indexOf('details') < 0, '公告渲染不得使用 details/summary');
  ok(app.indexOf('notice-open') < 0 && app.indexOf('展开') < 0, '公告大框不应有展开/收起交互');
});

/* ============================ 7. CSS 一致性 ============================ */

group('style.css：无外部资源，公告大框/关于页样式齐全，搜索与旧工具样式已清理');

const css = read('assets/css/style.css');

test('CSS 不引用任何外部 URL，无 @import', () => {
  ok(!/https?:\/\//.test(css), 'CSS 不应出现 http(s) 链接');
  ok(!/@import/.test(css), 'CSS 不允许 @import');
});

test('公告大框样式：居中（margin auto）且框宽 760~880px', () => {
  const m = /\n\.notice-board\s*\{([^}]*)\}/.exec(css);
  ok(m, '缺少 .notice-board 规则');
  const block = m[1];
  const mw = /max-width:\s*(\d+)px/.exec(block);
  ok(mw, '.notice-board 缺少 max-width');
  const w = Number(mw[1]);
  ok(w >= 760 && w <= 880, '.notice-board 宽度应在 760~880px，实际 ' + w);
  ok(/margin:\s*[^;]*\bauto\b/.test(block), '.notice-board 必须水平居中（margin: … auto）');
});

test('新组件样式齐全：公告大框 / 关于页 / 版块卡片 / 条目 / 浏览器检测', () => {
  for (const sel of ['.notice-board', '.notice-board-head', '.notice-list', '.notice-item', '.notice-title',
    '.notice-text', '.notice-link', '.about-page', '.about-block', '.about-highlights', '.guide-list',
    '.guide-item', '.about-links', '.about-link', '.changelog', '.section-grid', '.section-card',
    '.sec-icon', '.sec-badge', '.entry-card', '.section-hero', '.bs-item', '.bs-list', '.env-grid', '.tone-indigo']) {
    ok(css.indexOf(sel) >= 0, '缺少样式：' + sel);
  }
});

test('公告旧卡片样式（.notice-card）已移除', () => {
  ok(css.indexOf('.notice-card') < 0, 'CSS 仍残留 .notice-card');
});

test('已删工具的局部样式已移除', () => {
  const legacy = ['.tool-card', '.tool-grid', '.stat-card', '.stat-grid', '.hl-wrap', '.match-list', '.errbox',
    '.ts-clock', '.qr-layout', '.qr-canvas', '.color-layout', '.unit-row', '.calc-card', '.fin-kpis', '.meter-fill',
    '.pwd-text', '.hash-table', '.res-grid', '.legend', '.swatch-lg', '.range-row', '.triple'];
  for (const sel of legacy) {
    ok(css.indexOf(sel) < 0, 'CSS 仍残留旧工具样式：' + sel);
  }
});

test('浅色 / 深色双主题都有定义', () => {
  ok(/:root\s*\{/.test(css), '缺少 :root 变量');
  ok(/html\[data-theme="dark"\]\s*\{/.test(css), '缺少深色主题变量');
  ok(/--tone-indigo/.test(css), '缺少版块主题色变量');
});

test('响应式里保留窄屏适配（公告大框 / 关于页），且不再有搜索相关规则', () => {
  ok(/@media \(max-width: 640px\)/.test(css), '缺少 640px 断点');
  ok(/\.notice-board\s*\{\s*margin-top:/.test(css), '窄屏应调整 .notice-board 间距');
  ok(/\.guide-list\s*\{\s*grid-template-columns: 1fr/.test(css), '窄屏版块导览应单列');
});

/* ============================ 8. README 同步 ============================ */

group('README：v3 结构 / 公告与关于页说明 / 无新窗口表述 / 新工具规格保留');

const readme = read('README.md');

test('README 记录了 8 个版块（首行关于，无公告行）与两个外链 URL（原样，无转义）', () => {
  for (const name of ['关于', '工具', '语文', '数学', '英语', '物理', '化学', '地理']) {
    ok(readme.indexOf(name) >= 0, 'README 缺少版块：' + name);
  }
  ok(readme.indexOf(URL_SCORE_QUERY) >= 0, 'README 缺少成绩查询系统方案 URL');
  ok(readme.indexOf(URL_WORD_QUERY) >= 0, 'README 缺少单词查询方案 URL');
  ok(readme.indexOf(URL_SCORE_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  ok(readme.indexOf(URL_WORD_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  ok(readme.indexOf('#/s/about') >= 0, 'README 应说明 #/s/about 关于页');
  ok(readme.indexOf('| 1 | 关于 |') >= 0, 'README 版块表首行应为关于');
  ok(!/\|\s*公告\s*\|\s*`#\/s\/notice`/.test(readme), 'README 版块表不应再有公告行');
});

test('README 说明公告是独立数据（notices）并在首页大框直接呈现', () => {
  ok(readme.indexOf('ToolHub.notices') >= 0, 'README 应说明 ToolHub.notices');
  ok(readme.indexOf('notice-board') >= 0, 'README 应说明首页公告大框 .notice-board');
  ok(/公告大框/.test(readme), 'README 应出现「公告大框」');
  ok(readme.indexOf('首页没有搜索框') >= 0, 'README 应写明首页没有搜索框');
});

test('README 不含「新窗口」表述，外链写为当前页面打开', () => {
  ok(readme.indexOf('新窗口') < 0, 'README 仍出现「新窗口」');
  ok(/当前页面打开/.test(readme), 'README 应写明当前页面打开');
});

test('README 说明 sections.js 数据文件与「如何新增一条公告」「如何新增一个版块条目」', () => {
  ok(readme.indexOf('sections.js') >= 0, 'README 应提到 assets/js/sections.js');
  ok(/如何新增一条公告/.test(readme), 'README 应有新增公告的步骤');
  ok(/新增一个版块条目/.test(readme), 'README 应有新增版块条目的步骤');
  ok(readme.indexOf('tools/browser-support.js') >= 0, 'README 目录结构应只剩 browser-support.js');
  ok(readme.indexOf('vendor') >= 0 && /删除/.test(readme), 'README 应说明 vendor 已删除');
});

test('README 的缓存版本已升到 ?v=3', () => {
  ok(readme.indexOf('?v=3') >= 0, 'README 应写明 ?v=3');
  ok(readme.indexOf('?v=2') < 0, 'README 不应残留 ?v=2');
});

test('README 不再残留 word-count 等已删工具示例', () => {
  for (const id of ['word-count', 'case-convert', 'text-dedupe', 'json-format', 'qrcode', 'uuid']) {
    ok(readme.indexOf(id) < 0, 'README 仍出现已删工具：' + id);
  }
});

test('README 保留「新工具统一规格（内容创作规范）」章节', () => {
  ok(readme.indexOf('新工具统一规格（内容创作规范）') >= 0, '缺少内容创作规范章节');
  ok(readme.indexOf('实测驱动') >= 0, '规范第 1 条被删');
  ok(readme.indexOf('三态判定') >= 0, '规范第 2 条被删');
  ok(readme.indexOf('browser-support.js') >= 0, '规范应仍以 browser-support.js 为参考实现');
});

/* ============================ 汇总 ============================ */

console.log('\n════════════════════════════════════');
console.log(`测试完成：通过 ${passed} / 共 ${passed + failed}`);
if (failed) {
  console.log('失败列表：');
  for (const f of failures) console.log('  ✗ [' + f.group + '] ' + f.name + '\n    ' + f.message);
}
process.exitCode = failed ? 1 : 0;
