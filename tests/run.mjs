/*
 * 工具通 · 自测脚本 v2（Node 直接运行：node tests/run.mjs）
 * 纯逻辑 + 静态一致性测试：不依赖浏览器、不依赖任何 npm 包。
 * 覆盖：8 版块 / 条目数据完整性、跨版块搜索、外链属性、已删除工具与 vendor 的清理、脚本依赖顺序、README 同步。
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

const SECTION_IDS = ['notice', 'tools', 'chinese', 'math', 'english', 'physics', 'chemistry', 'geography'];
const SECTION_NAMES = ['公告', '工具', '语文', '数学', '英语', '物理', '化学', '地理'];
const EMPTY_SECTIONS = ['chinese', 'math', 'physics', 'chemistry', 'geography'];

const URL_SCORE_QUERY = 'https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link';
const URL_WORD_QUERY = 'https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link';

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

group('版块数据：8 个版块（公告、工具、语文、数学、英语、物理、化学、地理）');

test('恰好 8 个版块，id 与名称顺序固定', () => {
  eq(ToolHub.sections.length, 8, '版块数量');
  eq(JSON.stringify(ToolHub.sections.map((s) => s.id)), JSON.stringify(SECTION_IDS), '版块 id 顺序');
  eq(JSON.stringify(ToolHub.sections.map((s) => s.name)), JSON.stringify(SECTION_NAMES), '版块名称顺序');
});

test('每个版块字段齐全：icon / tone / desc / keywords / items，id 唯一', () => {
  const seen = new Set();
  for (const sec of ToolHub.sections) {
    ok(typeof sec.id === 'string' && sec.id.length > 0, 'id：' + sec.id);
    ok(!seen.has(sec.id), 'id 重复：' + sec.id);
    seen.add(sec.id);
    ok(typeof sec.icon === 'string' && sec.icon.length > 0, sec.id + ' icon');
    ok(typeof sec.tone === 'string' && sec.tone.length > 0, sec.id + ' tone');
    ok(typeof sec.desc === 'string' && sec.desc.length >= 6, sec.id + ' desc');
    ok(Array.isArray(sec.keywords) && sec.keywords.length > 0, sec.id + ' keywords');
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

test('条目统计：工具 2 条、英语 1 条、公告 3 条，其余 5 个版块为空（筹备中）', () => {
  eq(ToolHub.countEntries(ToolHub.getSection('tools')), 2, '工具版块条目数');
  eq(ToolHub.countEntries(ToolHub.getSection('english')), 1, '英语版块条目数');
  const noticeCount = ToolHub.countEntries(ToolHub.getSection('notice'));
  ok(noticeCount >= 2 && noticeCount <= 3, '公告条数应在 2~3 之间，实际 ' + noticeCount);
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
  ok(Array.isArray(link.keywords) && link.keywords.length > 0, '外链条目应有 keywords');
  ok(typeof link.desc === 'string' && link.desc.length > 6, '外链条目应有 desc');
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

test('公告版块：3 条公告，字段齐全（tag / date / title / desc）', () => {
  const items = ToolHub.getSection('notice').items;
  ok(items.length >= 2 && items.length <= 3, '公告条数 2~3，实际 ' + items.length);
  for (const it of items) {
    eq(it.kind, 'notice', it.id + ' kind');
    ok(typeof it.tag === 'string' && it.tag.length > 0, it.id + ' tag');
    eq(it.date, '2026-12-31', it.id + ' date');
    ok(typeof it.title === 'string' && it.title.length > 4, it.id + ' title');
    ok(typeof it.desc === 'string' && it.desc.length > 10, it.id + ' desc');
  }
});

test('条目 id 在版块内唯一，type 检查：每条都有 title / desc / keywords', () => {
  for (const sec of ToolHub.sections) {
    const seen = new Set();
    for (const it of sec.items) {
      ok(['notice', 'link', 'tool'].includes(it.kind), sec.id + ' 条目 kind 非法：' + it.kind);
      ok(typeof it.id === 'string' && it.id.length > 0, sec.id + ' 条目缺少 id');
      ok(!seen.has(it.id), sec.id + ' 条目 id 重复：' + it.id);
      seen.add(it.id);
      ok(typeof it.title === 'string' && it.title.length > 0, it.id + ' title');
      ok(typeof it.desc === 'string' && it.desc.length > 0, it.id + ' desc');
      ok(Array.isArray(it.keywords) && it.keywords.length > 0, it.id + ' keywords');
    }
  }
});

/* ============================ 2. 注册表（仅剩内置工具） ============================ */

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

test('ToolHub 版本号已升到 2.x', () => {
  ok(/^2\./.test(ToolHub.version), 'version = ' + ToolHub.version);
});

/* ============================ 3. 跨版块搜索 ============================ */

group('跨版块搜索 searchSite：版块 / 外链 / 内置工具 / 公告 / 无结果');

const search = (q) => ToolHub.searchSite(q);
const hrefs = (q) => search(q).map((r) => r.href);

test('搜索「成绩」命中工具版块的外链条目（含精确 URL 与打开方式）', () => {
  const hit = search('成绩').filter((r) => r.href === URL_SCORE_QUERY)[0];
  ok(hit, '应命中成绩查询系统方案');
  eq(hit.type, 'item');
  eq(hit.openKind, 'link');
  eq(hit.sectionId, 'tools');
  eq(hit.sectionName, '工具');
  eq(hit.title, '成绩查询系统方案');
  eq(hit.external, true, '外链结果必须标记 external');
});

test('搜索「单词」命中英语版块的外链条目', () => {
  const hit = search('单词').filter((r) => r.href === URL_WORD_QUERY)[0];
  ok(hit, '应命中静态单词查询网页实施方案');
  eq(hit.openKind, 'link');
  eq(hit.sectionId, 'english');
  eq(hit.sectionName, '英语');
  eq(hit.title, '静态单词查询网页实施方案');
  eq(hit.external, true);
});

test('搜索「支持」命中内置工具 browser-support（站内路由，非外链）', () => {
  const hit = search('支持').filter((r) => r.href === '#/t/browser-support')[0];
  ok(hit, '应命中浏览器功能支持检测');
  eq(hit.type, 'item');
  eq(hit.openKind, 'tool');
  eq(hit.sectionId, 'tools');
  eq(hit.title, '浏览器功能支持检测');
  eq(hit.external, false, '内置工具不是外链');
});

test('搜索「物理」命中物理版块本身（空版块也能被搜到）', () => {
  const hit = search('物理').filter((r) => r.type === 'section')[0];
  ok(hit, '应命中物理版块');
  eq(hit.sectionId, 'physics');
  eq(hit.openKind, 'section');
  eq(hit.href, '#/s/physics');
  eq(hit.external, false);
});

test('搜索版块名「公告」「英语」返回版块结果 + 公告条目', () => {
  const noticeRes = search('公告');
  ok(noticeRes.some((r) => r.type === 'section' && r.sectionId === 'notice'), '公告版块');
  ok(noticeRes.some((r) => r.openKind === 'notice'), '公告条目');
  const enRes = search('英语');
  ok(enRes.some((r) => r.type === 'section' && r.sectionId === 'english'), '英语版块');
  ok(enRes.some((r) => r.href === URL_WORD_QUERY), '英语外链条目');
});

test('搜索大小写不敏感，且支持英文关键词（browser / WORD）', () => {
  ok(hrefs('BROWSER').includes('#/t/browser-support'));
  ok(hrefs('word').includes(URL_WORD_QUERY));
  ok(hrefs('Browser').includes('#/t/browser-support'));
});

test('多词按 AND 匹配：命中全部词才返回，命中不同版块的词返回空', () => {
  ok(hrefs('成绩 方案').includes(URL_SCORE_QUERY), '成绩 + 方案');
  eq(search('成绩 英语').length, 0, '成绩 + 英语 无交集');
});

test('无匹配 / 空查询返回空数组', () => {
  eq(search('zzzz-不存在-jjjj').length, 0, '无匹配');
  eq(search('').length, 0, '空串');
  eq(search('   ').length, 0, '纯空白');
  eq(search(null).length, 0, 'null');
  eq(search(undefined).length, 0, 'undefined');
});

test('搜索结果字段完整：每条都有 sectionId / sectionName / sectionIcon / title / href / openKind', () => {
  for (const q of ['成绩', '单词', '支持', '公告', '物理', '英语', '工具']) {
    const list = search(q);
    ok(list.length > 0, q + ' 应有结果');
    for (const r of list) {
      ok(['section', 'item'].includes(r.type), q + ' type');
      ok(['section', 'link', 'tool', 'notice'].includes(r.openKind), q + ' openKind');
      ok(typeof r.sectionId === 'string' && r.sectionId.length > 0, q + ' sectionId');
      ok(typeof r.sectionName === 'string' && r.sectionName.length > 0, q + ' sectionName');
      ok(typeof r.sectionIcon === 'string' && r.sectionIcon.length > 0, q + ' sectionIcon');
      ok(typeof r.title === 'string' && r.title.length > 0, q + ' title');
      ok(typeof r.href === 'string' && r.href.length > 0, q + ' href');
      eq(typeof r.external, 'boolean', q + ' external');
      ok(r.external === (r.openKind === 'link'), q + ' external 只对外链为 true');
    }
  }
});

/* ============================ 4. 已删除文件与清理 ============================ */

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

test('index.html 无 ESM / 无内联外链样式；标题与页脚已改为版块门户文案', () => {
  const html = read('index.html');
  ok(!/type="module"/.test(html), '不允许 type="module"');
  ok(!/url\(\s*["']?https?:/i.test(html), '不允许内联外链样式');
  ok(/<title>[^<]*工具通/.test(html), 'title 应包含工具通');
  ok(html.indexOf('8 个版块') >= 0, '页脚应说明 8 个版块');
  ok(html.indexOf('17 个工具') < 0, '页脚不应再出现「17 个工具」');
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

/* ============================ 5. 外链渲染约定 ============================ */

group('外链渲染约定：新窗口打开 + rel=noopener noreferrer + URL 原样写入');

test('app.js 为外链条目设置 target=_blank / rel=noopener noreferrer', () => {
  const app = read('assets/js/app.js');
  ok(/target:\s*[^,\n]*'_blank'/.test(app), 'app.js 缺少 target=_blank');
  ok(/rel:\s*[^,\n]*'noopener noreferrer'/.test(app), 'app.js 缺少 rel=noopener noreferrer');
  ok(app.indexOf("href: item.url") >= 0, '外链 href 必须直接用 item.url（不转义）');
  const blanks = (app.match(/'_blank'/g) || []).length;
  const noopeners = (app.match(/'noopener noreferrer'/g) || []).length;
  ok(blanks >= 2, '条目卡片与搜索结果两处都要设置 target=_blank，实际 ' + blanks + ' 处');
  ok(noopeners >= 2, '条目卡片与搜索结果两处都要设置 rel=noopener noreferrer，实际 ' + noopeners + ' 处');
  ok(/class:\s*'entry-card entry-link'/.test(app), '外链条目应有 entry-link 类');
  ok(/class:\s*'entry-card entry-tool'/.test(app), '内置工具条目应有 entry-tool 类');
  ok(/class:\s*'notice-card'/.test(app), '公告条目应为 notice-card');
});

test('app.js 路由只接管 #/、#/s/<id>、#/t/<id>，不劫持外链', () => {
  const app = read('assets/js/app.js');
  ok(app.indexOf('#\\/s\\/') >= 0, '应存在 #/s/<id> 路由解析');
  ok(app.indexOf('#\\/t\\/') >= 0, '应存在 #/t/<id> 路由解析');
  ok(!/doc\.addEventListener\('click'|document\.addEventListener\('click'|window\.addEventListener\('click'/.test(app),
    '不得用全局 click 拦截链接（外链必须走浏览器默认行为）');
  ok(!/preventDefault\s*\(\)/.test(app.slice(app.indexOf('function resultRow'), app.indexOf('function renderHome'))),
    '结果行渲染不得 preventDefault');
});

/* ============================ 6. CSS 一致性 ============================ */

group('style.css：无外部资源，已删工具的局部样式已清理，新组件样式齐全');

const css = read('assets/css/style.css');

test('CSS 不引用任何外部 URL，无 @import', () => {
  ok(!/https?:\/\//.test(css), 'CSS 不应出现 http(s) 链接');
  ok(!/@import/.test(css), 'CSS 不允许 @import');
});

test('新组件样式齐全：版块卡片 / 结果列表 / 条目 / 公告 / 浏览器检测', () => {
  for (const sel of ['.section-grid', '.section-card', '.sec-icon', '.sec-badge', '.result-list', '.result-link',
    '.entry-card', '.notice-card', '.section-hero', '.bs-item', '.bs-list', '.env-grid', '.tone-indigo']) {
    ok(css.indexOf(sel) >= 0, '缺少样式：' + sel);
  }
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

/* ============================ 7. README 同步 ============================ */

group('README：目录结构 / 版块说明 / 新增条目方法 / 新工具规格保留');

const readme = read('README.md');

test('README 记录了 8 个版块与两个外链 URL（原样，无转义）', () => {
  for (const name of ['公告', '工具', '语文', '数学', '英语', '物理', '化学', '地理']) {
    ok(readme.indexOf(name) >= 0, 'README 缺少版块：' + name);
  }
  ok(readme.indexOf(URL_SCORE_QUERY) >= 0, 'README 缺少成绩查询系统方案 URL');
  ok(readme.indexOf(URL_WORD_QUERY) >= 0, 'README 缺少单词查询方案 URL');
  ok(readme.indexOf(URL_SCORE_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  ok(readme.indexOf(URL_WORD_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  ok(readme.indexOf('#/s/') >= 0, 'README 应说明 #/s/<sectionId> 路由');
});

test('README 说明 sections.js 数据文件与「如何新增一个版块条目」', () => {
  ok(readme.indexOf('sections.js') >= 0, 'README 应提到 assets/js/sections.js');
  ok(/新增一个版块条目/.test(readme), 'README 应有新增版块条目的步骤');
  ok(readme.indexOf('tools/browser-support.js') >= 0, 'README 目录结构应只剩 browser-support.js');
  ok(readme.indexOf('vendor') >= 0 && /删除/.test(readme), 'README 应说明 vendor 已删除');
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
