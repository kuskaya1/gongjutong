/*
 * 工具通 · 自测脚本 v4.2（Node 直接运行：node tests/run.mjs）
 * 纯逻辑 + 静态一致性测试：不依赖浏览器、不依赖任何 npm 包。
 * 覆盖：公告数据 / 8 版块（关于第一）/ 关于页内容 / 无搜索残留 / 外链当前页打开（无 target=_blank）/
 *       kind=page 站内页面（数学 5 套 + 物理 20 条）/ 15 套高考真题（WebP 连续编号、魔数、页面结构）/
 *       10 个物理概念页（MathJax CDN 优先 + 本地回退）/ pages 全量静态扫描（排除第三方 MathJax 目录）/
 *       已删除工具与 vendor 的清理 / index.html 内联 CDN 加载器与 ?v=7 / 站内页面卡片差异化样式 / README 同步。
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
const EMPTY_SECTIONS = ['chinese', 'chemistry', 'geography'];

const URL_SCORE_QUERY = 'https://kuskaya1.github.io/score-query/';
const URL_WORD_QUERY = 'https://kuskaya1.github.io/wordquery/';
const URL_REPO = 'https://github.com/kuskaya1/gongjutong';
const URL_SITE = 'https://kuskaya1.github.io/gongjutong/';

// 数学 5 套真题（与 sections.js 的 math.items 顺序一致）
const MATH_EXAMS = [
  { id: 'math-2022-zhejiang', title: '2022 年浙江卷 · 数学', url: 'pages/gaokao/math/2022-zhejiang/index.html', pages: 2 },
  { id: 'math-2023-xinkao1', title: '2023 年新课标 I 卷 · 数学', url: 'pages/gaokao/math/2023-xinkao1/index.html', pages: 2 },
  { id: 'math-2024-xinkao1', title: '2024 年新课标 I 卷 · 数学', url: 'pages/gaokao/math/2024-xinkao1/index.html', pages: 2 },
  { id: 'math-2025-xinkao1', title: '2025 年新课标 I 卷 · 数学', url: 'pages/gaokao/math/2025-xinkao1/index.html', pages: 2 },
  { id: 'math-2026-xinkao1', title: '2026 年新课标 I 卷 · 数学', url: 'pages/gaokao/math/2026-xinkao1/index.html', pages: 3 }
];

// 物理 10 套真题（sections.js 的 physics.items 前 10 条）
const PHYSICS_EXAMS = [
  { id: 'physics-2022-zhejiang-jan', title: '2022 年浙江 1 月选考 · 物理', url: 'pages/gaokao/physics/2022-zhejiang-jan/index.html', pages: 15 },
  { id: 'physics-2022-zhejiang-jun', title: '2022 年浙江 6 月选考 · 物理', url: 'pages/gaokao/physics/2022-zhejiang-jun/index.html', pages: 18 },
  { id: 'physics-2023-zhejiang-jan', title: '2023 年浙江 1 月选考 · 物理', url: 'pages/gaokao/physics/2023-zhejiang-jan/index.html', pages: 18 },
  { id: 'physics-2023-zhejiang-jun', title: '2023 年浙江 6 月选考 · 物理', url: 'pages/gaokao/physics/2023-zhejiang-jun/index.html', pages: 15 },
  { id: 'physics-2024-zhejiang-jan', title: '2024 年浙江 1 月选考 · 物理', url: 'pages/gaokao/physics/2024-zhejiang-jan/index.html', pages: 17 },
  { id: 'physics-2024-zhejiang-jun', title: '2024 年浙江 6 月选考 · 物理', url: 'pages/gaokao/physics/2024-zhejiang-jun/index.html', pages: 15 },
  { id: 'physics-2025-zhejiang-jan', title: '2025 年浙江 1 月选考 · 物理', url: 'pages/gaokao/physics/2025-zhejiang-jan/index.html', pages: 19 },
  { id: 'physics-2025-zhejiang-jun', title: '2025 年浙江 6 月选考 · 物理', url: 'pages/gaokao/physics/2025-zhejiang-jun/index.html', pages: 15 },
  { id: 'physics-2026-zhejiang-jan', title: '2026 年浙江 1 月选考 · 物理', url: 'pages/gaokao/physics/2026-zhejiang-jan/index.html', pages: 18 },
  { id: 'physics-2026-zhejiang-jun', title: '2026 年浙江 6 月选考 · 物理', url: 'pages/gaokao/physics/2026-zhejiang-jun/index.html', pages: 16 }
];

// 物理 10 个概念页（sections.js 的 physics.items 后 10 条）
const PHYSICS_CONCEPTS = [
  { id: 'projectile-motion', title: '抛体运动', url: 'pages/concepts/projectile-motion.html' },
  { id: 'newtons-laws-of-motion', title: '牛顿运动定律', url: 'pages/concepts/newtons-laws-of-motion.html' },
  { id: 'simple-pendulum', title: '单摆', url: 'pages/concepts/simple-pendulum.html' },
  { id: 'simple-oscillations', title: '简谐运动', url: 'pages/concepts/simple-oscillations.html' },
  { id: 'conservation-of-energy', title: '能量守恒', url: 'pages/concepts/conservation-of-energy.html' },
  { id: 'conservation-of-momentum', title: '动量守恒', url: 'pages/concepts/conservation-of-momentum.html' },
  { id: 'electric-fields', title: '电场', url: 'pages/concepts/electric-fields.html' },
  { id: 'magnetic-fields', title: '磁场', url: 'pages/concepts/magnetic-fields.html' },
  { id: 'orbital-mechanics', title: '天体运动与轨道', url: 'pages/concepts/orbital-mechanics.html' },
  { id: 'double-slit-experiment', title: '双缝干涉', url: 'pages/concepts/double-slit-experiment.html' }
];

const EXAM_META = {
  math: { repo: 'deekur/gaokaomath', license: 'CC-BY-4.0', licenseText: 'CC BY 4.0', back: '../../../../index.html#/s/math', items: MATH_EXAMS },
  physics: { repo: 'deekur/gaokaophysics', license: 'CC-BY-NC-4.0', licenseText: 'CC BY-NC 4.0', back: '../../../../index.html#/s/physics', items: PHYSICS_EXAMS }
};
const EXAM_ALL = [
  ...MATH_EXAMS.map((x) => Object.assign({ subject: 'math' }, x)),
  ...PHYSICS_EXAMS.map((x) => Object.assign({ subject: 'physics' }, x))
];

const TOTAL_ENTRIES = 28;            // 工具 2 + 数学 5 + 英语 1 + 物理 20
const GAOKAO_WEBP_TOTAL = 177;       // 数学 11 张 + 物理 166 张
const PAGE_JS = ['pages/gaokao/gaokao.js', 'pages/concepts/assets/concepts.js'];
const MATHJAX_DIR = 'pages/concepts/assets/mathjax';
const MATHJAX_TEX_SIZE = 1160989;    // MathJax 3.2.2 es5/tex-chtml.js 官方原件字节数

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
const readBuf = (rel) => fs.readFileSync(path.join(ROOT, rel));
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const relPath = (abs) => path.relative(ROOT, abs).split(path.sep).join('/');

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

test('关于版块不是空版块：有 layout=about 内容标记，且 ToolHub.about 为 v4.2 内容', () => {
  const about = ToolHub.getSection('about');
  ok(about, 'about 版块存在');
  eq(about.name, '关于');
  eq(about.layout, 'about', 'about 版块应有 layout: "about" 标记（渲染为站点介绍页）');
  eq(about.items.length, 0, 'about 不走条目卡片列表');

  const info = ToolHub.about;
  ok(info && typeof info === 'object', 'ToolHub.about 数据缺失');
  eq(info.versionLabel, 'v4.2', '关于页版本标识');
  eq(info.version, '4.2.0', '关于页版本号');
  ok(/^4\.2\./.test(info.version), '关于页版本号应为 4.2.x，实际 ' + info.version);
  eq(info.updated, '2027-01-01', '关于页更新日期');
  ok(Array.isArray(info.intro) && info.intro.length >= 2, '站点定位应有 ≥2 段');
  ok(info.intro.every((p) => typeof p === 'string' && p.length > 20), '每段站点定位都要有实质内容');
  const introText = info.intro.join(' ');
  ok(introText.indexOf('默认没有第三方请求') >= 0 && introText.indexOf('jsDelivr') >= 0 && introText.indexOf('回退') >= 0,
    '站点定位应如实说明 CDN 仅作加速且可完全降级回退本地');
  ok(Array.isArray(info.highlights) && info.highlights.length >= 4, '站点定位要点 ≥4 条');
  for (const h of info.highlights) {
    ok(h.title && h.text, '要点缺少 title/text：' + JSON.stringify(h));
  }
  const hlText = info.highlights.map((h) => h.text).join(' ');
  ok(hlText.indexOf('数学、物理版块已上线') >= 0, '要点应写明数学、物理版块已上线');
  ok(hlText.indexOf('3 个版块') >= 0, '要点应写明只剩 3 个版块筹备中');
  ok(Array.isArray(info.info) && info.info.length >= 4, '站点信息行 ≥4 条');
  for (const row of info.info) ok(row.k && row.v, '站点信息行缺少 k/v：' + JSON.stringify(row));
  const infoText = info.info.map((r) => r.k + ' ' + r.v).join(' | ');
  ok(infoText.indexOf('v4.2.0（2027-01-01 更新）') >= 0, '站点信息应写当前版本 v4.2.0（2027-01-01 更新）');
  ok(infoText.indexOf('v4.1.0') < 0, '站点信息不应残留旧版本号 v4.1.0');
  ok(/MathJax/.test(infoText) && /Apache-2\.0/.test(infoText), '站点信息的外部依赖应说明本地内置 MathJax（Apache-2.0）');
  ok(/jsDelivr/i.test(infoText) && /回退/.test(infoText) && /降级/.test(infoText),
    '站点信息的外部依赖应如实说明 jsDelivr 加速、失败回退本地与可完全降级');
  ok(Array.isArray(info.changelog) && info.changelog.length === 5, '更新记录应为 5 条（v4.2 / v4.1 / v4 / v3 / v2）');
  eq(JSON.stringify(info.changelog.map((c) => c.version)), JSON.stringify(['v4.2', 'v4.1', 'v4', 'v3', 'v2']), '更新记录版本顺序');
  ok(info.changelog[0].date === '2027-01-01', '更新记录首条（v4.2）日期应为 2027-01-01');
  ok(info.changelog[0].version === 'v4.2', '更新记录首条应为 v4.2');
  ok(info.changelog[0].text.indexOf('jsDelivr') >= 0 && info.changelog[0].text.indexOf('回退') >= 0 &&
    info.changelog[0].text.indexOf('24') >= 0 && info.changelog[0].text.indexOf('降级') >= 0,
    'v4.2 更新记录应写明 CDN 优先加载、失败自动回退本地、24h 故障记忆与承诺调整');
  ok(info.changelog[1].version === 'v4.1' && info.changelog[1].date === '2026-12-31', 'v4.1 更新记录应保留在第二条');
  ok(info.changelog[1].text.indexOf('站内页面') >= 0 && info.changelog[1].text.indexOf('卡片') >= 0 &&
    (info.changelog[1].text.indexOf('区分') >= 0 || info.changelog[1].text.indexOf('视觉') >= 0),
    'v4.1 更新记录应写明站内页面卡片的视觉区分');
  ok(info.changelog[2].version === 'v4' && info.changelog[2].date === '2026-12-31', 'v4 更新记录应保留在第三条');
  ok(info.changelog[2].text.indexOf('站内页面') >= 0 && info.changelog[2].text.indexOf('概念') >= 0,
    'v4 更新记录应写明站内页面与物理概念笔记');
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

test('条目统计：工具 2、数学 5、英语 1、物理 20，其余 3 个版块为空（筹备中），总条目 28', () => {
  eq(ToolHub.countEntries(ToolHub.getSection('tools')), 2, '工具版块条目数');
  eq(ToolHub.countEntries(ToolHub.getSection('math')), 5, '数学版块条目数');
  eq(ToolHub.countEntries(ToolHub.getSection('english')), 1, '英语版块条目数');
  eq(ToolHub.countEntries(ToolHub.getSection('physics')), 20, '物理版块条目数');
  for (const id of EMPTY_SECTIONS) {
    eq(ToolHub.countEntries(ToolHub.getSection(id)), 0, id + ' 应为空版块');
  }
  const total = ToolHub.sections.reduce((n, s) => n + ToolHub.countEntries(s), 0);
  eq(total, TOTAL_ENTRIES, '全部版块条目总数');
  eq(EMPTY_SECTIONS.length, 3, '空版块应只剩 3 个（语文 / 化学 / 地理）');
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

test('所有外链 URL 原样保存：只对 kind=link，https 开头、不含 HTML 转义实体', () => {
  for (const sec of ToolHub.sections) {
    for (const it of sec.items) {
      if (it.kind !== 'link') continue;
      ok(/^https:\/\//.test(it.url), it.id + ' 应为 https 外链：' + it.url);
      ok(!/&amp;|&lt;|&gt;|&quot;/.test(it.url), it.id + ' URL 不能含 HTML 实体：' + it.url);
    }
  }
});

test('条目 id 在版块内唯一，kind 只能是 link / tool / page，字段齐全', () => {
  for (const sec of ToolHub.sections) {
    const seen = new Set();
    for (const it of sec.items) {
      ok(['link', 'tool', 'page'].includes(it.kind), sec.id + ' 条目 kind 非法：' + it.kind);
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

test('数学版块：5 条全部为 kind=page，id / 标题 / url / 页数描述与契约逐项一致', () => {
  const items = ToolHub.getSection('math').items;
  eq(items.length, MATH_EXAMS.length, '数学条目数');
  eq(JSON.stringify(items.map((it) => it.id)), JSON.stringify(MATH_EXAMS.map((x) => x.id)), '数学条目 id 顺序');
  eq(JSON.stringify(items.map((it) => it.url)), JSON.stringify(MATH_EXAMS.map((x) => x.url)), '数学条目 url 顺序');
  eq(JSON.stringify(items.map((it) => it.title)), JSON.stringify(MATH_EXAMS.map((x) => x.title)), '数学条目标题');
  items.forEach((it, i) => {
    eq(it.kind, 'page', it.id + ' kind');
    eq(it.icon, '📝', it.id + ' 图标');
    ok(it.desc.indexOf('高考数学真题') >= 0, it.id + ' desc 应说明是高考数学真题');
    ok(it.desc.indexOf('共 ' + MATH_EXAMS[i].pages + ' 页') >= 0, it.id + ' desc 应写明「共 ' + MATH_EXAMS[i].pages + ' 页」');
  });
});

test('物理版块：20 条 = 前 10 真题 + 后 10 概念页，全部 kind=page，顺序与 url 固定', () => {
  const items = ToolHub.getSection('physics').items;
  const expected = [...PHYSICS_EXAMS, ...PHYSICS_CONCEPTS];
  eq(items.length, expected.length, '物理条目数');
  eq(JSON.stringify(items.map((it) => it.id)), JSON.stringify(expected.map((x) => x.id)), '物理条目 id 顺序');
  eq(JSON.stringify(items.map((it) => it.url)), JSON.stringify(expected.map((x) => x.url)), '物理条目 url 顺序');
  eq(JSON.stringify(items.map((it) => it.title)), JSON.stringify(expected.map((x) => x.title)), '物理条目标题');
  items.forEach((it, i) => {
    eq(it.kind, 'page', it.id + ' kind');
    if (i < PHYSICS_EXAMS.length) {
      eq(it.icon, '📄', it.id + ' 图标');
      ok(it.desc.indexOf('选考物理真题') >= 0, it.id + ' desc 应说明是选考物理真题');
      ok(it.desc.indexOf('共 ' + PHYSICS_EXAMS[i].pages + ' 页') >= 0, it.id + ' desc 应写明「共 ' + PHYSICS_EXAMS[i].pages + ' 页」');
    } else {
      eq(it.icon, '🎛️', it.id + ' 概念页图标应为 🎛️');
    }
  });
});

test('全部 kind=page 条目：url 以 pages/ 开头、无前导 /、无 http、文件真实存在、icon 若存在为非空字符串', () => {
  let n = 0;
  for (const sec of ToolHub.sections) {
    for (const it of sec.items) {
      if (it.kind !== 'page') continue;
      n++;
      ok(/^pages\//.test(it.url), it.id + ' url 必须以 pages/ 开头：' + it.url);
      ok(!it.url.startsWith('/'), it.id + ' url 不能以 / 开头：' + it.url);
      ok(!/^https?:/i.test(it.url), it.id + ' url 不能是 http(s) 外链：' + it.url);
      ok(it.url.indexOf('..') < 0 && it.url.indexOf('\\') < 0, it.id + ' url 不允许 .. 或反斜杠：' + it.url);
      ok(it.url.startsWith('pages/gaokao/') || it.url.startsWith('pages/concepts/'),
        it.id + ' url 应落在 pages/gaokao 或 pages/concepts 下：' + it.url);
      ok(exists(it.url), it.id + ' 指向的文件不存在：' + it.url);
      if ('icon' in it) ok(typeof it.icon === 'string' && it.icon.length > 0, it.id + ' icon 必须是非空字符串');
    }
  }
  eq(n, 25, 'kind=page 条目总数（15 套真题 + 10 个概念页）');
});

/* ============================ 2. 公告数据 ============================ */

group('公告数据 ToolHub.notices：4 条，独立于版块，日期 2026-12-31');

test('恰好 4 条公告，字段齐全（id / tag / date / title / desc）', () => {
  const notices = ToolHub.notices;
  ok(Array.isArray(notices), 'ToolHub.notices 必须是数组');
  eq(notices.length, 4, '公告条数');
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
  eq(JSON.stringify(notices.map((n) => n.id)),
    JSON.stringify(['v4-math-physics', 'v3-revamp', 'tools-entry-online', 'english-entry-online']), '公告顺序（v4 第一条）');
});

test('第 1 条公告为 v4 内容上线：标题 / 徽标 / 路由 / 跳转文案精确', () => {
  const n = ToolHub.notices[0];
  eq(n.id, 'v4-math-physics');
  eq(n.tag, '内容上线');
  eq(n.date, '2026-12-31');
  eq(n.title, '数学、物理版块上线：近 5 年浙江高考真题与物理互动笔记');
  eq(n.route, '#/s/math', 'v4 公告站内跳转');
  eq(n.routeLabel, '前往数学版块 →', 'v4 公告跳转文案');
  ok(n.desc.indexOf('5 套高考数学真题') >= 0, 'v4 公告正文应写明 5 套数学真题');
  ok(n.desc.indexOf('10 套选考真题') >= 0 && n.desc.indexOf('10 个中文交互式物理概念笔记') >= 0,
    'v4 公告正文应写明 10 套物理真题与 10 个概念笔记');
  ok(n.desc.indexOf('当前页面打开') >= 0, 'v4 公告应写明「当前页面打开」');
});

test('公告的站内跳转 route 指向真实版块（且不再指向 notice）', () => {
  const withRoute = ToolHub.notices.filter((n) => n.route);
  ok(withRoute.length >= 2, '至少 2 条公告带站内跳转，实际 ' + withRoute.length);
  eq(JSON.stringify(withRoute.map((n) => n.route).sort()),
    JSON.stringify(['#/s/english', '#/s/math', '#/s/tools']), '带跳转的公告路由集合');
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

test('ToolHub 版本号已升到 4.2.0', () => {
  eq(ToolHub.version, '4.2.0', 'version');
  ok(/^4\.2\./.test(ToolHub.version), 'version = ' + ToolHub.version);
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

test('index.html 用内联 CDN 加载器替代静态标签：无 <script defer src> / <link>，含 CDN_BASE @v4.2、串行顺序、4000ms 超时、故障记忆与 ?v=7 本地回退', () => {
  const html = read('index.html');
  eq([...html.matchAll(/<script\s+defer\s+src=/g)].length, 0, '不应再有静态 defer script 标签（6 个资源由加载器接管）');
  eq([...html.matchAll(/<link\s+rel="stylesheet"\s+href="\.\/assets/g)].length, 0, 'CSS 不应再用静态 <link> 引入');
  ok(html.indexOf("var CDN_BASE = 'https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/'") >= 0,
    '缺少 CDN_BASE 常量（fastly.jsdelivr.net @v4.2）');
  ok(html.indexOf("'toolhubCdnDown'") >= 0, '缺少 CDN 故障记忆 key toolhubCdnDown');
  ok(html.indexOf('24 * 60 * 60 * 1000') >= 0, '故障记忆应为 24 小时');
  ok(html.indexOf('var TIMEOUT = 4000') >= 0, '缺少 4000ms CDN 超时（防黑洞挂起）');
  ok(html.indexOf('?v=7') >= 0, '本地回退 URL 应带 ?v=7');
  ok(html.indexOf('?v=6') < 0 && html.indexOf('?v=5') < 0 && html.indexOf('?v=4') < 0, '不应残留旧缓存参数');
  ok(html.indexOf('el.async = false') >= 0, '动态插入脚本应显式 async=false 保持顺序');
  ok(html.indexOf("return './' + path + '?v=7'") >= 0, '每个资源都应有本地同源回退 URL（./path?v=7）');
  ok(html.indexOf('markDown()') >= 0 && html.indexOf('cdnDown()') >= 0, '应有故障记忆写入与读取逻辑');
  // JS 串行顺序数组：registry → utils → sections → tools/browser-support → app
  const order = [...html.matchAll(/'(assets\/js\/[a-z\-/.]+\.js)'/g)].map((m) => m[1]);
  eq(JSON.stringify(order), JSON.stringify([
    'assets/js/registry.js',
    'assets/js/utils.js',
    'assets/js/sections.js',
    'assets/js/tools/browser-support.js',
    'assets/js/app.js'
  ]), 'JS_PATHS 串行顺序');
  ok(html.indexOf("'assets/css/style.css'") >= 0, 'CSS_PATHS 应含 assets/css/style.css');
  ok(html.indexOf("typeof window.Promise !== 'function'") >= 0, '无 Promise 的极旧浏览器应直插本地脚本（file:// 兼容底线）');
  ok(!/vendor\//.test(html), 'index.html 不应再引用 vendor');
  for (const id of UNAMBIGUOUS_DELETED_IDS) {
    ok(html.indexOf(id + '.js') < 0, 'index.html 仍引用 ' + id + '.js');
  }
});

test('index.html 加载器引用的本地资源文件真实存在，页面外链仅限 jsDelivr CDN_BASE', () => {
  const html = read('index.html');
  const paths = [...html.matchAll(/'(assets\/(?:css|js)\/[a-z\-/.]+\.(?:css|js))'/g)].map((m) => m[1]);
  eq(paths.length, 6, '加载器本地路径数量应为 6（1 CSS + 5 JS）');
  for (const p of paths) ok(exists(p), '加载器引用的本地文件不存在：' + p);
  const externals = [...html.matchAll(/https?:\/\/[^\s'"<>()]+/g)].map((m) => m[0])
    .filter((u) => u.indexOf('http://www.w3.org/2000/svg') !== 0);  // favicon data URI 里的 SVG 命名空间不算外链
  ok(externals.length >= 1, '加载器应有 CDN 外链');
  for (const u of externals) {
    ok(u.indexOf('https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/') === 0,
      'index.html 外链只允许 jsDelivr CDN_BASE，实际 ' + u);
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

test('JS 源码：无 ESM import/export、无 fetch、无 console.log、无 innerHTML 赋值（assets/js）', () => {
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

test('JS 源码：pages 下的 gaokao.js / concepts.js 同样无 ESM / fetch / console.log / innerHTML 赋值', () => {
  for (const rel of PAGE_JS) {
    ok(exists(rel), '缺 ' + rel);
    const code = read(rel);
    ok(code.length > 500, rel + ' 体积过小');
    ok(!/^\s*import\s+/m.test(code), rel + ' 不允许 ESM import');
    ok(!/^\s*export\s+/m.test(code), rel + ' 不允许 ESM export');
    ok(!/\bimport\s*\(/.test(code), rel + ' 不允许动态 import()');
    ok(!/\bfetch\s*\(/.test(code), rel + ' 不允许网络请求 fetch()');
    ok(!/console\.log\s*\(/.test(code), rel + ' 不允许残留 console.log');
    ok(!/\.innerHTML\s*=/.test(code), rel + ' 不允许 innerHTML 赋值');
    ok(!/document\.write\s*\(|insertAdjacentHTML/.test(code), rel + ' 不允许 document.write / insertAdjacentHTML');
    ok(!/https?:\/\//.test(code), rel + ' 不应出现任何 http(s) 链接');
    ok(!/\btarget\s*=/.test(code) && code.indexOf('_blank') < 0, rel + ' 不允许 target / _blank');
  }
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
  ok(app.indexOf('href: item.url') >= 0, '外链 / 站内页面 href 必须直接用 item.url（不转义）');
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

test('app.js 新增 kind=page 分支：entry-card entry-page / data-kind=page / 站内页面徽标 / 图标缺省 📘', () => {
  const app = read('assets/js/app.js');
  ok(/class:\s*'entry-card entry-page'/.test(app), '缺 entry-card entry-page 类');
  ok(app.indexOf("'data-kind': 'page'") >= 0, '缺 data-kind: page');
  ok(app.indexOf("'data-entry': item.id") >= 0, 'page 分支缺 data-entry');
  ok(app.indexOf("item.title + '（站内页面，在当前页面打开）'") >= 0, 'page 分支 aria-label 文案缺失');
  ok(app.indexOf("item.icon || '📘'") >= 0, 'page 分支图标缺省应为 📘');
  ok(app.indexOf("text: '站内页面'") >= 0, 'page 分支徽标「站内页面」缺失');
  ok(app.indexOf("text: '当前页打开'") >= 0, 'page 分支徽标「当前页打开」缺失');
  ok(app.indexOf("text: '打开 →'") >= 0, 'page 分支入口文案「打开 →」缺失');
  ok(app.indexOf("text: '内置工具'") >= 0, 'tool 分支徽标不应被改动');
  ok(app.indexOf('外部链接 ↗') >= 0 && app.indexOf("text: '前往 ↗'") >= 0, 'link 分支文案不应被改动');
  // page 分支源码片段（tool 分支之后、link 兜底之前）不得出现 target，href 原样写 item.url
  const start = app.indexOf("item.kind === 'page'");
  const end = app.indexOf('/* 外部链接');
  ok(start > 0 && end > start, '应能定位到 page 分支源码');
  const pagePart = app.slice(start, end);
  ok(pagePart.length > 100, 'page 分支源码过短');
  ok(/href:\s*item\.url/.test(pagePart), 'page 分支 href 应原样写入 item.url');
  ok(!/target/i.test(pagePart), 'page 分支不得出现 target');
  ok(pagePart.indexOf('entry-card entry-page') >= 0, 'page 分支应在 tool 之后、link 兜底之前');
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

test('新组件样式齐全：公告大框 / 关于页 / 版块卡片 / 条目（含站内页面卡片）/ 浏览器检测', () => {
  for (const sel of ['.notice-board', '.notice-board-head', '.notice-list', '.notice-item', '.notice-title',
    '.notice-text', '.notice-link', '.about-page', '.about-block', '.about-highlights', '.guide-list',
    '.guide-item', '.about-links', '.about-link', '.changelog', '.section-grid', '.section-card',
    '.sec-icon', '.sec-badge', '.entry-card', '.entry-page', '.section-hero', '.bs-item', '.bs-list', '.env-grid', '.tone-indigo']) {
    ok(css.indexOf(sel) >= 0, '缺少样式：' + sel);
  }
});

/* 取 CSS 里第一条匹配 sel 的规则体（顶层，不含伪类 / 后代选择器时的简单写法） */
function cssRule(selector) {
  const re = new RegExp('(?:^|\\n)' + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}');
  const m = re.exec(css);
  return m ? m[1] : null;
}

test('v4.1 站内页面卡片（.entry-page）差异化：左侧 3px 主题色指示条 + 更明显图标底色 + 主题色 entry-go / hover 边框', () => {
  // ① 基础规则：相对定位 + 溢出裁剪（指示条贴圆角）+ 主题色描边 / 淡主题色底，颜色只能取自 --tone / color-mix
  const base = cssRule('.entry-page');
  ok(base, '缺少 .entry-page 规则');
  ok(/position:\s*relative/.test(base), '.entry-page 应 position: relative（承载 ::before 指示条）');
  ok(/overflow:\s*hidden/.test(base), '.entry-page 应 overflow: hidden（指示条被圆角裁剪）');
  ok(/border-color:\s*color-mix\([^;]*var\(--tone/.test(base), '.entry-page 边框应用 --tone 混合色');
  ok(/var\(--surface\)/.test(base), '.entry-page 背景应回到 --surface 变量');
  ok(!/#[0-9a-fA-F]{3,8}\b/.test(base), '.entry-page 不得写死主题色（应走变量 / color-mix）：' + base.trim());

  // ② 指示条：::before 绝对定位贴左、宽 3px、主题色（绝对定位不占布局，hover 不跳动；不能用 border-left 改宽度）
  const bar = cssRule('.entry-page::before');
  ok(bar, '缺少 .entry-page::before 指示条');
  ok(/position:\s*absolute/.test(bar), '指示条必须绝对定位（不占布局宽度）');
  ok(/left:\s*0/.test(bar) && /top:\s*0/.test(bar) && /bottom:\s*0/.test(bar), '指示条应贴左侧通高（left/top/bottom: 0）');
  ok(/width:\s*3px/.test(bar), '指示条宽度应为 3px');
  ok(/var\(--tone/.test(bar), '指示条颜色应取 --tone 主题色');
  ok(!/border-left/.test(css), '不得用 border-left 画指示条（会改变盒宽 / hover 跳动）');

  // ③ 图标底色更明显：主题色比例高于普通条目的 14%（.entry-icon 基础规则）
  const iconBase = cssRule('.entry-icon');
  const iconPage = cssRule('.entry-page .entry-icon');
  ok(iconBase, '缺少 .entry-icon 基础规则');
  const baseMix = /color-mix\(in srgb,\s*var\(--tone[^)]*\)\)\s*(\d+)%/.exec(iconBase);
  const pageMix = /color-mix\(in srgb,\s*var\(--tone[^)]*\)\)\s*(\d+)%/.exec(iconPage || '');
  ok(baseMix && pageMix, '图标底色应由 color-mix(--tone N%, ...) 定义');
  ok(Number(pageMix[1]) > Number(baseMix[1]),
    '.entry-page 图标底色应比普通条目更明显（' + pageMix[1] + '% 应 > ' + baseMix[1] + '%）');

  // ④ entry-go 与 hover 边框用主题色（基础 .entry-go 是 --accent）
  const goPage = cssRule('.entry-page .entry-go');
  ok(goPage && /color:\s*color-mix\([^;]*var\(--tone/.test(goPage), '.entry-page .entry-go 应用主题色（color-mix(--tone …)）');
  const hoverBase = cssRule('.entry-card:hover');
  const hoverPage = cssRule('.entry-page:hover');
  ok(hoverBase && hoverPage, '缺少 .entry-card:hover 或 .entry-page:hover');
  const hb = /color-mix\([^;]*?(\d+)%,\s*var\(--border\)/.exec(hoverBase);
  const hp = /color-mix\([^;]*?(\d+)%,\s*var\(--border\)/.exec(hoverPage);
  ok(hb && hp, 'hover 边框应由 color-mix(--tone N%, var(--border)) 计算');
  ok(Number(hp[1]) > Number(hb[1]), '.entry-page hover 边框主题色占比应高于普通卡片（' + hp[1] + '% 应 > ' + hb[1] + '%）');
  ok(/\.entry-page:hover \.entry-go\s*\{[^}]*color:\s*var\(--tone/.test(css), 'hover 时 .entry-go 应转为纯主题色');

  // ⑤ 指示条规则必须排在 .entry-card:hover 之后，同优先级下才能覆盖基础 hover 边框色
  ok(css.indexOf('.entry-page:hover') > css.indexOf('.entry-card:hover'), '.entry-page:hover 应写在 .entry-card:hover 之后');
});

test('v4.1 不误伤内置工具卡与外链卡：.entry-tool / .entry-link 没有任何专属覆盖规则', () => {
  ok(!/\.entry-tool[\s,{:.]/.test(css), 'style.css 不应出现 .entry-tool 专属选择器');
  ok(!/\.entry-link[\s,{:.]/.test(css), 'style.css 不应出现 .entry-link 专属选择器');
  // 普通卡片（工具 / 外链）的图标与 entry-go 仍走基础规则：--tone 14% / --accent
  ok(/\.entry-icon\s*\{[^}]*background:\s*color-mix\(in srgb,\s*var\(--tone, var\(--accent\)\) 14%, var\(--surface\)\)/.test(css),
    '.entry-icon 基础规则（14% 主题色底）不应被改动');
  ok(/\.entry-go\s*\{[^}]*color:\s*var\(--accent\)/.test(css), '.entry-go 基础规则（--accent）不应被改动');
  // 新样式只挂在 .entry-page 上：凡是带 --tone 的条目增强规则都必须限定在 .entry-page 内
  ok(css.indexOf('.entry-page') >= 2, '应存在多条 .entry-page 规则');
});

test('条目卡片键盘焦点：.entry-card:focus-visible 可见轮廓 + 保持卡片圆角（不破坏布局）', () => {
  const fv = cssRule('.entry-card:focus-visible');
  ok(fv, '缺少 .entry-card:focus-visible 规则');
  ok(/outline:\s*2px solid var\(--tone/.test(fv), ':focus-visible 应有 2px 主题色轮廓');
  ok(/outline-offset:\s*2px/.test(fv), ':focus-visible 轮廓应外扩 2px（不遮挡内容）');
  ok(/border-radius:\s*var\(--radius-lg\)/.test(fv),
    ':focus-visible 应恢复卡片圆角（覆盖全局 :focus-visible 的 6px 圆角，避免聚焦时圆角跳动）');
  ok(!/\.entry-card:focus-visible\s*\{[^}]*(width|padding|margin|border-width)/.test(css),
    ':focus-visible 不得改动宽度 / 内边距 / 边框宽度（避免聚焦时布局跳动）');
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

/* ============================ 8. 站内页面 · 高考真题 ============================ */

group('站内页面 · 高考真题：15 套整页 WebP（目录 / 连续编号 / 魔数 / 页面结构 / 首图不 lazy / sources.json）');

function webpMeta(buf) {
  if (buf.length <= 30) return null;
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WEBP') return null;
  const fmt = buf.toString('latin1', 12, 16);
  if (fmt === 'VP8 ') return { fmt, w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (fmt === 'VP8L') { const n = buf.readUInt32LE(21); return { fmt, w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
  if (fmt === 'VP8X') return { fmt, w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  return { fmt, w: 0, h: 0 };
}

test('15 套真题目录齐全：每套 index.html + p-01..p-NN.webp 连续无缺号，共 177 张且均为可解码的 RIFF…WEBP', () => {
  let total = 0;
  for (const exam of EXAM_ALL) {
    const dirRel = path.dirname(exam.url);
    const dir = path.join(ROOT, dirRel);
    ok(fs.existsSync(dir) && fs.statSync(dir).isDirectory(), '缺目录：' + dirRel);
    ok(exists(exam.url), '缺页面：' + exam.url);
    const files = fs.readdirSync(dir).sort();
    const webps = files.filter((f) => f.endsWith('.webp'));
    eq(webps.length, exam.pages, exam.id + ' WebP 张数应等于页数 ' + exam.pages);
    for (let i = 1; i <= exam.pages; i++) {
      const name = 'p-' + String(i).padStart(2, '0') + '.webp';
      eq(webps[i - 1], name, exam.id + ' 第 ' + i + ' 张文件名（应连续无缺号）');
      const abs = path.join(dir, name);
      const buf = readBuf(dirRel + '/' + name);
      // 整页扫描图最小也有 2KB（个别几乎空白的页面）；真损坏 / 空文件只有几十字节
      ok(buf.length > 1500, exam.id + ' ' + name + ' 体积过小：' + buf.length);
      const meta = webpMeta(buf);
      ok(meta && meta.fmt !== '', exam.id + ' ' + name + ' 不是 RIFF…WEBP 容器');
      ok(meta.w === 910 && meta.h === 1287 || meta.w === 1819 && meta.h === 1287,
        exam.id + ' ' + name + ' 尺寸异常：' + meta.w + '×' + meta.h + '（应为 910×1287 或 1819×1287）');
    }
    const extra = files.filter((f) => f !== 'index.html' && !/^p-\d\d\.webp$/.test(f));
    eq(extra.length, 0, exam.id + ' 目录内不应有其它文件：' + extra.join(','));
    total += webps.length;
  }
  eq(total, GAOKAO_WEBP_TOTAL, '15 套真题 WebP 总数（数学 11 + 物理 166）');
});

test('每套真题页 HTML：title / h1 / 共享 CSS 与 JS / 返回链接 / 页码导航 / figure 数 = 页数 / 首图不 lazy', () => {
  for (const exam of EXAM_ALL) {
    const meta = EXAM_META[exam.subject];
    const s = read(exam.url);
    ok(/<html[^>]*lang="zh-CN"/.test(s), exam.id + ' 缺 lang="zh-CN"');
    eq((/<title>([^<]+)<\/title>/.exec(s) || [])[1], exam.title + ' · 高考真题 | 工具通', exam.id + ' title');
    eq((/<h1>([^<]+)<\/h1>/.exec(s) || [])[1], exam.title, exam.id + ' h1');
    ok(/<meta name="viewport"[^>]*width=device-width/.test(s), exam.id + ' 缺 viewport');
    ok(s.indexOf('<link rel="stylesheet" href="../../gaokao.css">') >= 0, exam.id + ' 缺 ../../gaokao.css');
    ok(s.indexOf('<script defer src="../../gaokao.js"></script>') >= 0, exam.id + ' 缺 defer 的 ../../gaokao.js');
    ok(s.indexOf('href="' + meta.back + '"') >= 0, exam.id + ' 返回链接应为 ' + meta.back);
    ok(s.indexOf('← 返回' + (exam.subject === 'math' ? '数学' : '物理') + '版块') >= 0, exam.id + ' 缺返回文案');

    const figs = [...s.matchAll(/<figure class="page" id="(p\d+)">/g)].map((m) => m[1]);
    eq(figs.length, exam.pages, exam.id + ' figure 数应等于页数');
    eq(JSON.stringify(figs), JSON.stringify(Array.from({ length: exam.pages }, (_, i) => 'p' + (i + 1))), exam.id + ' figure id 应 p1…pN 连续');
    ok(s.indexOf('<main id="paper" class="paper">') >= 0, exam.id + ' 缺 <main id="paper">');

    const pager = [...s.matchAll(/<a href="#(p\d+)">/g)].map((m) => m[1]);
    eq(JSON.stringify(pager), JSON.stringify(figs), exam.id + ' 页码导航应与 figure 一一对应');

    const imgs = [...s.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    eq(imgs.length, exam.pages, exam.id + ' img 数应等于页数');
    imgs.forEach((tag, i) => {
      const name = 'p-' + String(i + 1).padStart(2, '0') + '.webp';
      ok(tag.indexOf('src="' + name + '"') >= 0, exam.id + ' 第 ' + (i + 1) + ' 张 img src 应为 ' + name);
      ok(/\bwidth="\d+"/.test(tag) && /\bheight="\d+"/.test(tag), exam.id + ' 第 ' + (i + 1) + ' 张 img 缺 width/height');
      // 声明的 width/height 必须与 WebP 实际像素一致（防止错图 / 尺寸写错导致布局跳动）
      const dw = Number((/\bwidth="(\d+)"/.exec(tag) || [])[1]);
      const dh = Number((/\bheight="(\d+)"/.exec(tag) || [])[1]);
      const real = webpMeta(readBuf(path.dirname(exam.url) + '/' + name));
      eq(dw + 'x' + dh, real.w + 'x' + real.h, exam.id + ' 第 ' + (i + 1) + ' 张 img width/height 与 WebP 实际尺寸不一致');
      ok(/\balt="[^"]+"/.test(tag), exam.id + ' 第 ' + (i + 1) + ' 张 img 缺 alt');
      if (i === 0) ok(!/loading="lazy"/.test(tag), exam.id + ' 首图不允许 loading="lazy"');
      else ok(/loading="lazy"/.test(tag), exam.id + ' 第 ' + (i + 1) + ' 张应 loading="lazy"');
    });
    eq((s.match(/loading="lazy"/g) || []).length, exam.pages - 1, exam.id + ' loading="lazy" 数量应为页数 - 1');
  }
});

test('每套真题页页脚署名来源仓库与许可（数学 CC BY 4.0 / 物理 CC BY-NC 4.0），全页仅 1 条外链', () => {
  for (const exam of EXAM_ALL) {
    const meta = EXAM_META[exam.subject];
    const s = read(exam.url);
    ok(s.indexOf('https://github.com/' + meta.repo) >= 0, exam.id + ' 页脚缺来源仓库链接 https://github.com/' + meta.repo);
    ok(s.indexOf('（' + meta.licenseText + '）') >= 0, exam.id + ' 页脚缺许可标注（' + meta.licenseText + '）');
    ok(s.indexOf('仅供学习使用') >= 0, exam.id + ' 页脚缺「仅供学习使用」');
    ok(!/\btarget\s*=/.test(s) && s.indexOf('_blank') < 0, exam.id + ' 不允许 target / _blank');
    const http = [...s.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
    eq(http.length, 1, exam.id + ' 只应有 1 条绝对外链（页脚来源仓库），实际 ' + JSON.stringify(http));
    eq(http[0], 'https://github.com/' + meta.repo, exam.id + ' 外链应为来源仓库');
    // 缺省懒加载之外，其它资源不能是外站
    ok(!/<script[^>]*src="https?:/.test(s) && !/<link[^>]*href="https?:/.test(s), exam.id + ' 不允许外站脚本 / 样式');
  }
});

test('sources.json：15 条，字段齐全，与 sections.js 的真题条目一一对应（subject / slug / pages / title / license / pageUrl）', () => {
  const list = JSON.parse(read('pages/gaokao/sources.json'));
  ok(Array.isArray(list), 'sources.json 应为数组');
  eq(list.length, 15, 'sources.json 条数');
  eq(JSON.stringify(list.map((x) => x.pageUrl)), JSON.stringify(EXAM_ALL.map((x) => x.url)),
    'sources.json 顺序应与 sections 一致（数学 5 套在前、物理 10 套在后）');
  const FIELDS = ['subject', 'slug', 'year', 'title', 'pages', 'sourceRepo', 'sourcePath', 'license', 'pageUrl'];
  list.forEach((row, i) => {
    const exam = EXAM_ALL[i];
    const meta = EXAM_META[exam.subject];
    for (const f of FIELDS) ok(f in row, exam.id + ' sources.json 缺字段 ' + f);
    eq(row.subject, exam.subject, exam.id + ' subject');
    eq(row.pageUrl, exam.url, exam.id + ' pageUrl');
    eq(row.title, exam.title, exam.id + ' title');
    eq(row.pages, exam.pages, exam.id + ' pages');
    eq(row.sourceRepo, meta.repo, exam.id + ' sourceRepo');
    eq(row.license, meta.license, exam.id + ' license');
    ok(Number.isInteger(row.year) && row.year >= 2022 && row.year <= 2026, exam.id + ' year 应在 2022–2026：' + row.year);
    ok(row.slug === exam.id.replace(/^(math|physics)-/, ''), exam.id + ' slug 应与条目 id 对应：' + row.slug);
    ok(row.pageUrl === 'pages/gaokao/' + row.subject + '/' + row.slug + '/index.html', exam.id + ' pageUrl 应由 subject/slug 组成');
    ok(typeof row.sourcePath === 'string' && row.sourcePath.indexOf(String(row.year)) >= 0 && /\.pdf$/.test(row.sourcePath),
      exam.id + ' sourcePath 应是含年份的 pdf 路径：' + row.sourcePath);
    ok(typeof row.year === 'number' && Number(exam.id.match(/^(?:math|physics)-(20\d\d)-/)[1]) === row.year,
      exam.id + ' id 里的年份应与 year 一致');
  });
});

/* ============================ 9. 站内页面 · 物理概念页 ============================ */

group('站内页面 · 物理概念页：10 页 + concepts.css/js + 本地 MathJax 3.2.2（无 CDN）');

test('10 个概念页存在且非空，lang="zh-CN"，<title> 为「中文标题 · 物理互动笔记 | 工具通」，h1 为中文标题', () => {
  for (const c of PHYSICS_CONCEPTS) {
    ok(exists(c.url), '缺概念页：' + c.url);
    const s = read(c.url);
    ok(s.length > 12000, c.url + ' 体积过小：' + s.length);
    ok(/<html[^>]*lang="zh-CN"/.test(s), c.id + ' 缺 lang="zh-CN"');
    eq((/<title>([^<]+)<\/title>/.exec(s) || [])[1], c.title + ' · 物理互动笔记 | 工具通', c.id + ' title');
    ok(new RegExp('<h1>[^<]*' + c.title).test(s), c.id + ' h1 应含中文标题');
    ok(/<canvas\b[^>]*aria-label="[^"]+"/.test(s), c.id + ' 缺带 aria-label 的 <canvas>');
    ok(s.indexOf('role="img"') >= 0, c.id + ' canvas 应有 role="img"');
  }
});

test('每页引用相对路径 concepts.css / concepts.js；MathJax 主脚本走 jsDelivr CDN 且 onerror 回退本地；配置与字体路径保持本地', () => {
  const CDN_TEX = 'https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/pages/concepts/assets/mathjax/es5/tex-chtml.js';
  ok(exists('pages/concepts/assets/mathjax/es5/tex-chtml.js'), '本地 tex-chtml.js 回退文件必须保留在仓库');
  for (const c of PHYSICS_CONCEPTS) {
    const s = read(c.url);
    ok(s.indexOf('href="assets/concepts.css"') >= 0, c.id + ' 缺 assets/concepts.css');
    ok(/<script[^>]*defer[^>]*src="assets\/concepts\.js"/.test(s), c.id + ' 缺 defer 的 assets/concepts.js');
    ok(s.indexOf('id="MathJax-script"') >= 0, c.id + ' 缺 id="MathJax-script"');
    ok(s.indexOf(CDN_TEX) >= 0, c.id + ' 缺 MathJax CDN 主脚本（fastly.jsdelivr.net @v4.2）');
    const at = s.indexOf(CDN_TEX);
    const tag = s.slice(Math.max(0, at - 200), at + 420);
    ok(tag.indexOf('onerror=') >= 0 && tag.indexOf("s.src='assets/mathjax/es5/tex-chtml.js'") >= 0,
      c.id + ' CDN script 必须带 onerror 内联回退且回退到本地同路径');
    ok(tag.indexOf('document.createElement') >= 0 && tag.indexOf('appendChild') >= 0,
      c.id + ' 回退应动态创建本地 script 插入');
    const cfg = s.indexOf('window.MathJax');
    const lib = s.indexOf(CDN_TEX);
    ok(cfg > 0 && cfg < lib, c.id + ' window.MathJax 配置必须写在加载 tex-chtml.js 之前');
    ok(s.indexOf("paths: { mathjax: 'assets/mathjax/es5' }") >= 0, c.id + ' MathJax paths.mathjax 应指向 assets/mathjax/es5');
    ok(s.indexOf("paths: { mathjax: 'https://") < 0 && s.indexOf("paths: { mathjax: '/") < 0,
      c.id + ' MathJax 字体路径不得改为绝对 / CDN（woff 仍从本地相对路径取）');
    // 外站脚本只允许那一条 jsDelivr tex-chtml.js（按标签逐个提取属性级 src，\ssrc 不会误中 onerror 里的 s.src）
    const scriptSrcs = [...s.matchAll(/<script\b[^>]*>/g)]
      .map((m) => (/\ssrc\s*=\s*["']([^"']+)["']/.exec(m[0]) || [])[1])
      .filter(Boolean);
    const ext = scriptSrcs.filter((u) => /^https?:/i.test(u));
    eq(JSON.stringify(ext), JSON.stringify([CDN_TEX]), c.id + ' 外站脚本只允许 jsDelivr 的 tex-chtml.js');
    ok(!/<link[^>]*href="https?:/.test(s), c.id + ' 不允许外站样式');
    ok(!/@import/.test(s) && !/url\(\s*["']?https?:/.test(s), c.id + ' 不允许外链样式');
    ok(s.indexOf('unpkg') < 0 && s.indexOf('cdn.') < 0, c.id + ' 不允许其它 CDN 域名残留');
  }
});

test('每页有返回物理版块的相对链接、页脚署名 Physics-Notebook（MIT），全页仅 1 条绝对外链', () => {
  for (const c of PHYSICS_CONCEPTS) {
    const s = read(c.url);
    ok(s.indexOf('href="../../index.html#/s/physics"') >= 0, c.id + ' 返回链接应为 ../../index.html#/s/physics');
    ok(s.indexOf('返回物理版块') >= 0, c.id + ' 缺「返回物理版块」文案');
    ok(s.indexOf('https://github.com/CasberryIndia/Physics-Notebook') >= 0, c.id + ' 页脚缺来源仓库链接');
    ok(s.indexOf('Physics-Notebook') >= 0 && s.indexOf('MIT') >= 0, c.id + ' 页脚缺 Physics-Notebook / MIT 署名');
    const http = [...s.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
    eq(http.length, 1, c.id + ' 只应有 1 条绝对外链（页脚来源仓库），实际 ' + JSON.stringify(http));
    eq(http[0], 'https://github.com/CasberryIndia/Physics-Notebook', c.id + ' 绝对外链');
    ok(!/\btarget\s*=/.test(s) && s.indexOf('_blank') < 0, c.id + ' 不允许 target / _blank');
  }
});

test('概念页资产齐全：concepts.css / concepts.js / MathJax 3.2.2 原版（tex-chtml.js + 23 个 woff + LICENSE）', () => {
  for (const f of ['pages/concepts/assets/concepts.css', 'pages/concepts/assets/concepts.js',
    'pages/concepts/assets/mathjax/LICENSE', 'pages/concepts/assets/mathjax/es5/tex-chtml.js']) {
    ok(exists(f), '缺 ' + f);
  }
  const cssText = read('pages/concepts/assets/concepts.css');
  ok(cssText.length > 5000, 'concepts.css 体积过小');
  ok(!/https?:\/\//.test(cssText) && !/@import/.test(cssText) && !/url\(/.test(cssText), 'concepts.css 不允许外链 / @import / url()');
  for (const v of ['--bg-color', '--text-main', '--accent', '--accent-secondary', '--secondary']) {
    ok(cssText.indexOf(v) >= 0, 'concepts.css 应重定义画布取色变量 ' + v);
  }
  ok(/@media[^{]*max-width:\s*640px/.test(cssText), 'concepts.css 缺 ≤640px 断点');
  ok(cssText.indexOf('prefers-reduced-motion') >= 0, 'concepts.css 缺 prefers-reduced-motion');
  ok(cssText.indexOf(':focus-visible') >= 0, 'concepts.css 缺 :focus-visible');

  const jsText = read('pages/concepts/assets/concepts.js');
  ok(jsText.length > 500, 'concepts.js 体积过小');
  ok(/addEventListener\('scroll'/.test(jsText) && /requestAnimationFrame/.test(jsText), 'concepts.js 应挂回到顶部按钮（scroll + rAF）');
  ok(!/setInterval|setTimeout|new (IntersectionObserver|ResizeObserver|MutationObserver)|WebSocket|EventSource/.test(jsText),
    'concepts.js 不应有定时器 / Observer / 长连接');

  const tex = readBuf('pages/concepts/assets/mathjax/es5/tex-chtml.js');
  eq(tex.length, MATHJAX_TEX_SIZE, 'tex-chtml.js 应为 MathJax 3.2.2 官方原件（' + MATHJAX_TEX_SIZE + ' B）');
  ok(tex.toString('utf8').indexOf('3.2.2') >= 0, 'tex-chtml.js 内应含版本串 3.2.2');
  const lic = read('pages/concepts/assets/mathjax/LICENSE');
  ok(/Apache License/.test(lic) && /Version 2\.0/.test(lic), 'MathJax LICENSE 应为 Apache License 2.0 原文');

  const fontDirRel = MATHJAX_DIR + '/es5/output/chtml/fonts/woff-v2';
  const fonts = fs.readdirSync(path.join(ROOT, fontDirRel)).filter((f) => f.endsWith('.woff')).sort();
  eq(fonts.length, 23, 'MathJax woff 字体数量');
  for (const f of fonts) {
    ok(f.indexOf('MathJax_') === 0 && f.endsWith('.woff'), '字体命名异常：' + f);
    ok(fs.statSync(path.join(ROOT, fontDirRel, f)).size > 500, '字体文件过小：' + f);
  }
  for (const need of ['MathJax_Main-Regular.woff', 'MathJax_Math-Italic.woff', 'MathJax_Zero.woff', 'MathJax_Size4-Regular.woff']) {
    ok(fonts.includes(need), '缺字体 ' + need);
  }
  // 整个 MathJax 目录只允许 LICENSE + es5/tex-chtml.js + 23 个 woff（混入别的文件说明不是官方原件）
  const all = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else all.push(relPath(p));
    }
  })(path.join(ROOT, MATHJAX_DIR));
  eq(all.length, 25, 'MathJax 目录应为 25 个文件（LICENSE + es5/tex-chtml.js + 23 woff）');
  eq(all.filter((f) => f.indexOf(MATHJAX_DIR + '/es5/output/chtml/fonts/woff-v2/') === 0 && f.endsWith('.woff')).length, 23,
    'MathJax 目录下的 woff 应全部位于 es5/output/chtml/fonts/woff-v2/');
});

/* ============================ 10. pages/ 全量静态扫描 ============================ */

group('pages/ 静态扫描（排除第三方 MathJax 目录）：无 ESM/fetch/console.log/innerHTML、无外部资源、无绝对路径、引用文件存在');

function listFiles(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(p);
    }
  })(dir);
  return out.sort();
}

const ALL_PAGES_FILES = listFiles(path.join(ROOT, 'pages'));
const PAGE_SCAN_FILES = ALL_PAGES_FILES.filter((abs) => {
  const r = relPath(abs);
  if (r === MATHJAX_DIR || r.indexOf(MATHJAX_DIR + '/') === 0) return false;
  return /\.(html|js|css)$/.test(r);
});

test('扫描范围：pages/ 下 25 个 HTML + 2 个 JS + 2 个 CSS（共 29 个），第三方 MathJax 目录被排除', () => {
  eq(PAGE_SCAN_FILES.length, 29, '扫描文件数');
  ok(!PAGE_SCAN_FILES.some((p) => relPath(p).indexOf(MATHJAX_DIR) === 0), 'MathJax 目录必须被排除');
  ok(PAGE_SCAN_FILES.some((p) => relPath(p) === 'pages/gaokao/gaokao.js'), '扫描范围应含 pages/gaokao/gaokao.js');
  ok(PAGE_SCAN_FILES.some((p) => relPath(p) === 'pages/concepts/assets/concepts.js'), '扫描范围应含 pages/concepts/assets/concepts.js');
  ok(PAGE_SCAN_FILES.filter((p) => relPath(p).endsWith('.html')).length === 25, 'HTML 应为 15 套真题 + 10 个概念页 = 25');
  ok(ALL_PAGES_FILES.some((p) => relPath(p).indexOf(MATHJAX_DIR + '/es5/tex-chtml.js') === 0), 'MathJax 原件应确实在仓库里（只是不进扫描）');
});

test('pages 下 HTML/JS/CSS：无 ESM import/export、无 fetch、无 console.log、无 innerHTML 赋值、无 document.write', () => {
  for (const abs of PAGE_SCAN_FILES) {
    const r = relPath(abs);
    const code = fs.readFileSync(abs, 'utf8');
    ok(code.length > 200, r + ' 文件为空或过小');
    ok(!/^\s*import\s+/m.test(code), r + ' 不允许 ESM import');
    ok(!/^\s*export\s+/m.test(code), r + ' 不允许 ESM export');
    ok(!/\bimport\s*\(/.test(code), r + ' 不允许动态 import()');
    ok(!/\bfetch\s*\(/.test(code), r + ' 不允许 fetch()');
    ok(!/console\.log\s*\(/.test(code), r + ' 不允许 console.log');
    ok(!/\.innerHTML\s*=/.test(code), r + ' 不允许 innerHTML 赋值');
    ok(!/insertAdjacentHTML|document\.write\s*\(/.test(code), r + ' 不允许 insertAdjacentHTML / document.write');
  }
});

test('pages 下无 target / _blank / type="module"；外站脚本仅概念页的 jsDelivr tex-chtml.js（必须带 onerror 本地回退），其余文件一律禁止', () => {
  const CDN_TAG = /<script id="MathJax-script"[\s\S]*?src="https:\/\/fastly\.jsdelivr\.net\/[\s\S]*?onerror="[\s\S]*?assets\/mathjax\/es5\/tex-chtml\.js[\s\S]*?<\/script>/;
  for (const abs of PAGE_SCAN_FILES) {
    const r = relPath(abs);
    const code = fs.readFileSync(abs, 'utf8');
    const isConceptHtml = r.indexOf('pages/concepts/') === 0 && r.endsWith('.html');
    ok(!/\btarget\s*=/.test(code), r + ' 不允许 target 属性');
    ok(code.indexOf('_blank') < 0, r + ' 不允许 _blank');
    ok(code.indexOf('noopener') < 0, r + ' 不允许 noopener');
    ok(!/type\s*=\s*["']module["']/.test(code), r + ' 不允许 type="module"');
    // 概念页剥离 MathJax CDN 标签后再查外站脚本；其余文件直接全禁
    const scan = isConceptHtml ? code.replace(CDN_TAG, '<!--MJAX-CDN-->') : code;
    if (isConceptHtml) {
      const tags = [...code.matchAll(/<script id="MathJax-script"[\s\S]*?<\/script>/g)];
      eq(tags.length, 1, r + ' MathJax CDN 标签应恰好 1 个');
      ok(CDN_TAG.test(code), r + ' MathJax CDN 标签必须带 onerror 本地回退');
    }
    ok(!/<script[^>]*\bsrc\s*=\s*["']https?:/i.test(scan), r + ' 不允许外站脚本（概念页仅限 jsDelivr tex-chtml.js）');
    ok(!/<link[^>]*\bhref\s*=\s*["']https?:/i.test(code), r + ' 不允许外站样式');
    ok(!/@import/.test(code), r + ' 不允许 @import');
    ok(!/url\(\s*["']?https?:/i.test(code), r + ' 不允许 CSS 外链 url()');
    ok(!/<(?!a\b)[a-z][a-z0-9-]*[^>]*\s(?:src|href)\s*=\s*["']https?:/i.test(scan), r + ' 非 <a> 标签不允许外链资源（概念页仅限 jsDelivr tex-chtml.js）');
    if (/\.(js|css)$/.test(r)) ok(!/https?:\/\//.test(code), r + ' JS / CSS 不应出现 http(s) 链接');
  }
});

test('真题页不接入 CDN：pages/gaokao 下任何文件都无 jsdelivr 引用', () => {
  for (const abs of PAGE_SCAN_FILES) {
    const r = relPath(abs);
    if (r.indexOf('pages/gaokao/') !== 0) continue;
    const code = fs.readFileSync(abs, 'utf8');
    ok(code.indexOf('jsdelivr') < 0, r + ' 真题页不允许出现 jsdelivr');
    ok(!/<script[^>]*\bsrc\s*=\s*["']https?:/i.test(code), r + ' 真题页不允许任何外站脚本');
  }
});

test('pages 下绝对 http(s) 链接只出现在页脚 <a>（每题 1 条 deekur / 每个概念页 1 条 Physics-Notebook）；概念页 src 另允许 jsDelivr tex-chtml', () => {
  const CDN_TEX = 'https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/pages/concepts/assets/mathjax/es5/tex-chtml.js';
  const htmls = PAGE_SCAN_FILES.filter((p) => relPath(p).endsWith('.html'));
  for (const abs of htmls) {
    const r = relPath(abs);
    const code = fs.readFileSync(abs, 'utf8');
    const urls = [...code.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
    eq(urls.length, 1, r + ' 应恰有 1 条外链（页脚来源仓库），实际 ' + JSON.stringify(urls));
    let expected;
    if (r.indexOf('pages/gaokao/math/') === 0) expected = 'https://github.com/deekur/gaokaomath';
    else if (r.indexOf('pages/gaokao/physics/') === 0) expected = 'https://github.com/deekur/gaokaophysics';
    else expected = 'https://github.com/CasberryIndia/Physics-Notebook';
    eq(urls[0], expected, r + ' 外链应为 ' + expected);
    // 除页脚 <a> 外，src/href 只允许概念页的 jsDelivr tex-chtml（favicon 的 data-URI 命名空间不算 href 值）
    const attrs = [...code.matchAll(/\b(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)["']/g)].map((m) => m[1]);
    const allowed = r.indexOf('pages/concepts/') === 0 ? [expected, CDN_TEX] : [expected];
    eq(JSON.stringify(attrs.slice().sort()), JSON.stringify(allowed.slice().sort()),
      r + ' src/href 里只允许页脚 1 条绝对链接' + (r.indexOf('pages/concepts/') === 0 ? '（概念页另加 jsDelivr tex-chtml）' : ''));
  }
});

test('pages 下无以 / 开头的 src/href，所有相对 src/href 引用的文件都真实存在（HTML + CSS）', () => {
  let refCount = 0;
  for (const abs of PAGE_SCAN_FILES) {
    const r = relPath(abs);
    if (!/\.(html|css)$/.test(r)) continue;
    const code = fs.readFileSync(abs, 'utf8');
    const dir = path.dirname(abs);
    for (const m of code.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) {
      const v = m[1].trim();
      if (!v || v.startsWith('#') || v.startsWith('data:') || /^https?:/i.test(v) || v.startsWith('mailto:')) continue;
      ok(!v.startsWith('/'), r + ' 不允许以 / 开头的绝对路径：' + v);
      const clean = v.split('#')[0].split('?')[0];
      if (!clean) continue;
      refCount++;
      ok(fs.existsSync(path.resolve(dir, clean)), r + ' 引用的文件不存在：' + v);
    }
  }
  ok(refCount >= 200, '相对引用总数应 ≥ 200（177 张图 + 样式/脚本/返回链接），实际 ' + refCount);
});

/* ============================ 11. README 同步 ============================ */

group('README：v4 结构 / 公告 4 条 / 15 套真题与 10 个概念页 / 许可 / 无新窗口表述 / 新工具规格保留 / v4.2 版本、CDN 架构与 ?v=7 同步');

const readme = read('README.md');

test('README 记录了 8 个版块（首行关于，无公告行）与条目数（数学 5 项 / 物理 20 项）', () => {
  for (const name of ['关于', '工具', '语文', '数学', '英语', '物理', '化学', '地理']) {
    ok(readme.indexOf(name) >= 0, 'README 缺少版块：' + name);
  }
  ok(readme.indexOf(URL_SCORE_QUERY) >= 0, 'README 缺少成绩查询系统方案 URL');
  ok(readme.indexOf(URL_WORD_QUERY) >= 0, 'README 缺少单词查询方案 URL');
  if (URL_SCORE_QUERY.indexOf('&') >= 0) {
    ok(readme.indexOf(URL_SCORE_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  }
  if (URL_WORD_QUERY.indexOf('&') >= 0) {
    ok(readme.indexOf(URL_WORD_QUERY.replace(/&/g, '&amp;')) < 0, 'README 中的 URL 不能写成 &amp; 转义形式');
  }
  ok(readme.indexOf('#/s/about') >= 0, 'README 应说明 #/s/about 关于页');
  ok(readme.indexOf('| 1 | 关于 |') >= 0, 'README 版块表首行应为关于');
  ok(!/\|\s*公告\s*\|\s*`#\/s\/notice`/.test(readme), 'README 版块表不应再有公告行');
  ok(readme.indexOf('| 4 | 数学 | `#/s/math` | 5 项 |') >= 0, 'README 版块表数学行应为 5 项');
  ok(readme.indexOf('| 6 | 物理 | `#/s/physics` | 20 项 |') >= 0, 'README 版块表物理行应为 20 项');
});

test('README 列出 15 套真题与 10 个概念页的本地路径（逐条）', () => {
  for (const exam of EXAM_ALL) ok(readme.indexOf('`' + exam.url + '`') >= 0, 'README 缺少真题路径：' + exam.url);
  for (const c of PHYSICS_CONCEPTS) ok(readme.indexOf('`' + c.url + '`') >= 0, 'README 缺少概念页路径：' + c.url);
});

test('README 说明 4 条公告、kind: page（站内页面）契约与 pages/ 目录', () => {
  ok(readme.indexOf('4 条') >= 0, 'README 应写明 4 条公告');
  ok(readme.indexOf("kind: 'page'") >= 0, "README 应给出 kind: 'page' 示例");
  ok(readme.indexOf('站内页面') >= 0, 'README 应说明「站内页面」');
  ok(readme.indexOf('pages/gaokao/') >= 0 && readme.indexOf('pages/concepts/') >= 0, 'README 应说明 pages/ 下两类内容');
  ok(readme.indexOf('sources.json') >= 0, 'README 应说明 pages/gaokao/sources.json');
  ok(readme.indexOf('MathJax') >= 0 && readme.indexOf('Apache-2.0') >= 0, 'README 应说明本地 MathJax（Apache-2.0）');
});

test('README 有《如何新增一套高考真题 / 一个概念页》的步骤', () => {
  ok(readme.indexOf('如何新增一套高考真题') >= 0, 'README 缺「如何新增一套高考真题」');
  ok(readme.indexOf('新增一个物理概念页') >= 0, 'README 缺「新增一个物理概念页」');
  ok(readme.indexOf('p-01.webp') >= 0, 'README 应说明 p-01.webp 这类连续编号图片');
});

test('README 标注内容来源与许可（CC-BY-4.0 / CC BY-NC 4.0 / MIT / Apache-2.0）', () => {
  ok(readme.indexOf('内容来源与许可') >= 0, 'README 缺《内容来源与许可》章节');
  ok(readme.indexOf('CC-BY-4.0') >= 0, 'README 应写明数学真题许可 CC-BY-4.0');
  ok(readme.indexOf('CC BY-NC 4.0') >= 0, 'README 应写明物理真题 / 概念页的 CC BY-NC 4.0（非商业）');
  ok(readme.indexOf('MIT') >= 0, 'README 应写明概念页来源 MIT');
  ok(readme.indexOf('deekur/gaokaomath') >= 0 && readme.indexOf('deekur/gaokaophysics') >= 0, 'README 应写明两个真题来源仓库');
  ok(readme.indexOf('CasberryIndia/Physics-Notebook') >= 0, 'README 应写明概念页来源仓库');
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

test('README 的本地缓存参数已升到 ?v=7（无 ?v=5 / ?v=4 / ?v=3 残留；?v=6 仅允许出现在 v4.1 历史叙述里）', () => {
  ok(readme.indexOf('?v=7') >= 0, 'README 应写明 ?v=7');
  ok(readme.indexOf('?v=5') < 0, 'README 不应残留 ?v=5');
  ok(readme.indexOf('?v=4') < 0, 'README 不应残留 ?v=4');
  ok(readme.indexOf('?v=3') < 0, 'README 不应残留 ?v=3');
});

test('README 同步 v4.2 / 4.2.0：无 4.1.0 / 4.0.0 旧值残留，写明更新记录顺序与站内页面卡片说明', () => {
  ok(readme.indexOf('v4.2.0') >= 0, 'README 应写明当前版本 v4.2.0');
  ok(readme.indexOf('v4.2') >= 0, 'README 应写明 v4.2');
  ok(readme.indexOf('4.0.0') < 0, 'README 不应残留旧版本号 4.0.0');
  ok(readme.indexOf('4.1.0') < 0, 'README 不应残留旧版本号 4.1.0（历史叙述用 v4.1 标签）');
  ok(readme.indexOf('v4.2 / v4.1 / v4 / v3 / v2') >= 0, 'README 的上线验证清单应写更新记录顺序 v4.2 / v4.1 / v4 / v3 / v2');
  ok(readme.indexOf('.entry-page') >= 0, 'README 应说明站内页面卡片样式 .entry-page');
  ok(readme.indexOf(':focus-visible') >= 0, 'README 应说明条目卡片的 :focus-visible 键盘焦点样式');
});

test('README 写明 v4.2 CDN 架构与发布流程：打 tag、jsDelivr @v4.2、本地回退、24h 故障记忆、4 秒超时已知限制', () => {
  ok(readme.indexOf('git tag -a') >= 0, 'README 发布流程应含 git tag -a 步骤');
  ok(readme.indexOf('push origin main') >= 0, 'README 发布流程应含 push main');
  ok(readme.indexOf('fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2') >= 0, 'README 应写明 CDN URL 模板（@v4.2）');
  ok(readme.indexOf('toolhubCdnDown') >= 0, 'README 应写明 CDN 故障记忆 key toolhubCdnDown');
  ok(readme.indexOf('故障记忆') >= 0 && readme.indexOf('24') >= 0, 'README 应写明 24h 故障记忆');
  ok(readme.indexOf('回退') >= 0, 'README 应写明本地回退机制');
  ok(readme.indexOf('4 秒') >= 0, 'README 已知限制应写明 CDN 被墙时首访最多多等 4 秒超时');
  ok(readme.indexOf('testingcf') >= 0, 'README 应写明 jsDelivr 可用的镜像域名（testingcf 等）');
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
