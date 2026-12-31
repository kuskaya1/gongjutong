# 工具通（gongjutong）

一个**零构建、纯静态**的学习与工具门户站：纯 HTML + CSS + JavaScript，没有 npm、没有打包、没有构建产物，仓库里的源文件就是线上跑的代码。

**在线访问：<https://kuskaya1.github.io/gongjutong/>**

---

## 首页与版块（v2 结构）

首页不再是"工具长列表"，而是 **8 张版块卡片** 组成的门户：点卡片进版块，版块里再列出条目；顶部搜索框跨全部版块搜索。

| # | 版块 | 路由 | 条目数 | 说明 |
|---|---|---|---|---|
| 1 | 公告 | `#/s/notice` | 3 条公告 | 站点改版、栏目上线与内容更新记录 |
| 2 | 工具 | `#/s/tools` | 2 项 | 站内工具 + 外部方案（成绩查询系统方案、浏览器功能支持检测） |
| 3 | 语文 | `#/s/chinese` | 0（筹备中） | 语文学习资料、阅读与写作辅助内容 |
| 4 | 数学 | `#/s/math` | 0（筹备中） | 数学公式、练习与解题思路 |
| 5 | 英语 | `#/s/english` | 1 项 | 静态单词查询网页实施方案 |
| 6 | 物理 | `#/s/physics` | 0（筹备中） | 物理概念、实验与习题解析 |
| 7 | 化学 | `#/s/chemistry` | 0（筹备中） | 化学方程式、实验与知识点整理 |
| 8 | 地理 | `#/s/geography` | 0（筹备中） | 地理图表、区域与常识内容 |

路由只有三种：

```
#/                    首页（8 版块卡片 + 跨版块搜索 + 最近打开）
#/s/<sectionId>       版块页（条目列表；空版块显示「内容筹备中，敬请期待」占位）
#/t/<toolId>          内置工具页（目前只有 #/t/browser-support）
```

其它任何 hash 都会 toast 提示并回首页；刷新/直达任意 `#/s/<id>`、`#/t/<id>` 都能直接命中（纯 hash 路由，不需要服务端配合）。

### 各版块条目清单

| 版块 | 条目 | 类型 | 打开方式 | 链接 |
|---|---|---|---|---|
| 公告 | v2 结构改版上线：首页改为 8 大版块 | 公告卡 | 站内 | —（2026-12-31） |
| 公告 | 工具栏目上线「成绩查询系统方案」 | 公告卡 | 站内 | —（可跳转 `#/s/tools`） |
| 公告 | 英语栏目上线「静态单词查询网页实施方案」 | 公告卡 | 站内 | —（可跳转 `#/s/english`） |
| 工具 | 成绩查询系统方案 | 外部链接 | **新窗口打开** | `https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link` |
| 工具 | 浏览器功能支持检测 | 内置工具 | 站内 `#/t/browser-support` | — |
| 英语 | 静态单词查询网页实施方案 | 外部链接 | **新窗口打开** | `https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link` |

**外链约定**：URL 在 `assets/js/sections.js` 里**原样保存**（不写 `&amp;`），渲染时用 `setAttribute` 写入 `href`，并强制带 `target="_blank"` + `rel="noopener noreferrer"`。外链是普通 `<a>`，不由 SPA 路由接管（`app.js` 里没有任何全局 click 拦截）。

### 首页三个区域

1. **搜索**（跨版块）：按 `/` 聚焦、`Esc` 清空。匹配范围：版块名/描述/关键词 + 条目 title/desc/keywords/tag + 内置工具注册表里的 name/desc/keywords；空格分词、多词按 AND。结果显示「所属版块 + 条目名 + 打开方式」；无匹配给空状态；清空后恢复 8 张卡片。
2. **8 版块卡片**：图标、名称、一句话说明、数量徽标（`3 条公告` / `2 项` / `1 项` / `筹备中`），整卡可点、键盘可达（是真 `<a>`，`href="#/s/<id>"`）。
3. **最近打开**：记录最近访问的**版块与工具**（最多 6 条，显示在卡片区下方；`localStorage` 键为 `toolhub.recent.v2`，失效条目自动丢弃，存储不可用时静默降级）。

---

## 目录结构

```
gongjutong/
├── index.html                  # 唯一入口页（首页 + 版块/工具容器），按固定顺序静态引入 5 个脚本
├── assets/
│   ├── css/
│   │   └── style.css           # 全站样式（设计令牌 + 组件 + 版块卡片/条目样式 + 浏览器检测样式 + 响应式）
│   └── js/
│       ├── registry.js         # 建立 window.ToolHub 命名空间 + 内置工具注册表
│       ├── utils.js            # 公共工具函数（挂在 ToolHub.util 上）
│       ├── sections.js         # ★ 全站内容源：8 个版块的元数据与条目（ToolHub.sections / searchSite / getSection）
│       ├── tools/
│       │   └── browser-support.js   # 唯一内置工具（当前 tools 目录只有这一个文件）
│       └── app.js              # 启动、hash 路由、首页 8 版块、跨版块搜索、最近打开、版块页、工具挂载与清理
├── tests/
│   ├── run.mjs                 # 静态断言：版块数据、搜索、已删文件清理、脚本顺序、README 同步
│   └── browser-check.mjs       # 无头浏览器实机断言（Edge + CDP）
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Pages 自动部署工作流
├── .nojekyll                   # 空文件：告诉 GitHub Pages 不要跑 Jekyll
└── README.md
```

> v1 的 16 个文本 / 编码 / 生成器 / 计算类小工具（字数统计、大小写、去重、正则、JSON 格式化、Base64、URL 编解码、时间戳、二维码、UUID、密码、哈希、单位、颜色、百分比、复利/贷款）已在 v2 **全部删除**；`assets/js/vendor/`（字节 / 哈希 / 二维码四个算法库，v1 只被这些工具使用）也一并删除。`style.css` 里只属于它们的局部样式同样清理掉了。

> 站点是「仓库根目录 = 站点根目录」。仓库里除上面这些之外不要放别的东西——凡是进仓库的文件，下次部署都会原样发到线上。

`index.html` 里脚本的加载顺序是**有依赖的、不能乱**：

```
registry.js → utils.js → sections.js → tools/browser-support.js → app.js
```

- `sections.js` 在加载时就要用 `ToolHub` 命名空间（`ToolHub.getTool` 在搜索时才调用），必须排在 `registry.js` 之后；
- 工具脚本在加载时就要调 `ToolHub.register()` / 取 `ToolHub.util`，必须排在 `registry.js` / `utils.js` 之后；
- `app.js` 要等版块数据与工具都就绪才能渲染，所以必须排最后。

`index.html` 里的静态资源引用带 `?v=2` 查询串（GitHub Pages 的 CDN 会缓存静态资源约 10 分钟，改版时靠它避免"新 HTML + 旧 CSS"的错配）；发新版时把 `?v=` 后面的数字整体 +1 即可。

---

## 本地预览

**① 直接双击 `index.html`**（`file://` 协议）

本项目全是普通 `<script defer>` 静态脚本（**无 ES module、无 `fetch()`、无 CDN 依赖**；favicon 是内联 data URI、字体用系统字体栈），所以 `file://` 下能完整运行，双击即可看效果，且不会产生任何额外网络请求。

**② Python 自带静态服务器**（无需安装任何依赖）

```bash
cd gongjutong
python -m http.server 8000
# 浏览器打开 http://localhost:8000/
```

**③ npx serve**

```bash
cd gongjutong
npx serve .
```

> 本地预览请从**站点根**（`gongjutong/`）起服务，不要从仓库上一级目录起，否则路径层级对不上，会出现本地正常线上 404 的假象。

---

## 如何新增一个版块条目

**只改一个文件：`assets/js/sections.js`**。找到对应版块的 `items` 数组，追加一条对象即可——首页数量徽标、版块页列表、跨版块搜索全部自动生效，不用动 `app.js`，也不用改 `index.html`。

三种条目（`kind`）各有固定字段：

```js
// ① 外部链接：新窗口打开（url 原样写，不要写 &amp;）
{
  id: 'word-query-scheme',          // 版块内唯一，kebab-case
  kind: 'link',
  title: '静态单词查询网页实施方案',
  desc: '外部方案文档：零构建、纯静态的单词查询网页实现方案，点击在新窗口打开。',
  url: 'https://workbuddy.link/p/xxxxx?shareId=xxxxx&ext2=copy_link',
  keywords: ['单词', '单词查询', '方案', 'word']
}

// ② 公告卡片（站内条目，没有跳转）：
{
  id: 'v2-launch',
  kind: 'notice',
  tag: '站点更新',                   // 卡片左上角小徽标
  date: '2026-12-31',                // 显示在 tag 右侧
  title: 'v2 结构改版上线：首页改为 8 大版块',
  desc: '公告正文，2~4 句中文，写清改了什么、影响什么。',
  keywords: ['改版', '版块', '公告'],
  route: '#/s/tools',                // 可选：正文下方的站内跳转链接
  routeLabel: '前往工具版块 →'        // 可选：跳转链接文案
}

// ③ 内置工具入口（必须先在 assets/js/tools/ 里注册过同名 id）：
{
  id: 'browser-support',
  kind: 'tool',
  toolId: 'browser-support',         // 对应 #/t/<toolId>
  title: '浏览器功能支持检测',        // 显示时优先取注册表里的 name
  desc: '逐项检测当前浏览器对 JavaScript 语法、Web API、CSS 特性与媒体格式的支持情况……',
  keywords: ['浏览器', '支持', '检测', 'browser']
}
```

要点：

- **`id` 版块内唯一**（kebab-case），用于 `data-entry` 与测试定位；`kind` 只能是 `link` / `notice` / `tool`。
- **`title` / `desc` / `keywords` 都会被搜索索引**——写用户可能搜的词（同义词、英文词）比写漂亮话更重要。
- **`url` 原样写**：不要 `&amp;`、不要包 HTML 实体，渲染层用 `setAttribute` 写入并对所有外链统一加 `target="_blank" rel="noopener noreferrer"`。
- **版块顺序 = `ToolHub.sections` 数组顺序**（公告、工具、语文、数学、英语、物理、化学、地理）；条目顺序 = `items` 数组顺序。
- **空版块**（`items: []`）自动渲染「内容筹备中，敬请期待」占位 + 其他版块入口；往里加第一条条目后占位自动消失、首页徽标从「筹备中」变成「N 项」。
- **新增一个版块**：在 `ToolHub.sections` 里加一个 `{ id, name, icon, tone, desc, keywords, items: [] }`；`tone` 用现有的 `indigo / sky / rose / amber / teal / violet / orange / green`（复用已有配色不用改 CSS），要新配色就在 `style.css` 的 `:root` 与 `html[data-theme="dark"]` 里各加一个 `--tone-xxx`，并补 `.tone-xxx { --tone: var(--tone-xxx); }` 与 `tests/run.mjs` 的 `SECTION_IDS` / `SECTION_NAMES`。
- 新增条目后请跑 `node tests/run.mjs`：里面的「8 版块」「条目统计」「跨版块搜索」几组断言会跟着检查你的改动（若条目数变了，`tests/run.mjs` 与 `tests/browser-check.mjs` 里的条目数常量要一起更新）。

改完本地验证：

```bash
node tests/run.mjs              # 静态断言
node tests/browser-check.mjs    # 无头浏览器实机断言（需要本机 Edge/Chrome）
git add assets/js/sections.js
git commit -m "content(english): 新增一条英语条目"
git push origin main
```

---

## 如何新增一个内置工具

内置工具（`#/t/<id>` 页面）仍走原来的**三步**，外加一步把它挂到版块上（否则首页/版块页没有入口）。

### 第 1 步：在 `assets/js/tools/` 新建 `<id>.js`

文件名即工具 id（**kebab-case**，如 `my-tool.js`）。骨架（`my-tool` 只是示意用的占位名字，当前仓库里没有这个工具）：

```js
/* assets/js/tools/my-tool.js —— 示例工具（示意，勿照抄名字） */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;              // 公共工具函数

  ToolHub.register({
    id: 'my-tool',                   // 必须与文件名同名
    name: '示例工具',
    icon: '🧩',
    category: 'browser',             // text | codec | generator | calc | browser
    keywords: ['示例', 'demo', 'my tool'],
    desc: '一句话说明这个工具做什么。',
    mount: function (root) {
      // root 是本工具专属的工作区容器，只操作它，不要满页面 querySelector
      root.innerHTML =
        '<label class="label" for="mt-input">输入</label>' +
        '<input id="mt-input" class="input" placeholder="随便输点什么">' +
        '<p class="mt-out muted mt-8">等待输入…</p>';

      var input = root.querySelector('#mt-input');
      var out = root.querySelector('.mt-out');

      function onInput() {
        out.textContent = input.value ? '你输入了：' + input.value : '等待输入…';
      }
      input.addEventListener('input', onInput);

      // 可选：返回 cleanup，切走工具时由 app.js 调用，用来清定时器/监听器
      return function cleanup() {
        input.removeEventListener('input', onInput);
      };
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
```

要点：

- **`id` 必须与文件名同名**。它同时是 `#/t/<id>` 路由段、「最近打开」记录的 key，写不一致会导致页面点不开。
- **`category` 只能取五个枚举值之一**：`text` / `codec` / `generator` / `calc` / `browser`。写别的值 `register` 会直接抛错。
- **`mount(root)` 里只操作传入的 `root`**，不要用 `document.querySelector` 全局查找——工具切换时容器会重建。
- 用到 `setInterval`、`window` 级监听、`ResizeObserver` 之类的，**务必在返回的 `cleanup` 里清掉**；否则反复切换工具会累积泄漏（app.js 在卸载时会调用它）。
- 全部代码包在 IIFE 里、走 `window.ToolHub` 命名空间，**不污染全局、不用 ES module**。
- 脚本是 `defer` 顺序执行的，所以顶层代码不要假设 DOM 已就绪——碰 DOM 的活都放到 `mount` 里。
- 工具内**不引 CDN、不发网络请求**，保证离线可用。
- 内容形态与判定口径按下一节《新工具统一规格》来（先读 `assets/js/tools/browser-support.js`）。

### 第 2 步：在 `index.html` 追加一行 `<script>`

```html
<script defer src="./assets/js/tools/my-tool.js?v=2"></script>
```

位置要求：接在 `tools/` 那批脚本里，**在 `sections.js` / `utils.js` 之后、`app.js` 之前**（当前就是紧挨着 `tools/browser-support.js` 那一行之后）。放错位置会报 `ToolHub is not defined` 或工具页空白。

### 第 3 步：把它挂到版块（`assets/js/sections.js`）

在对应版块的 `items` 里加一条 `kind: 'tool'` 的条目（通常挂在「工具」版块）：

```js
{
  id: 'my-tool',
  kind: 'tool',
  toolId: 'my-tool',
  title: '示例工具',
  desc: '一句话说明这个工具做什么。',
  keywords: ['示例', 'demo']
}
```

做完这三步，以下能力**自动接管**，不需要改 `app.js`：

| 能力 | 由谁自动接管 |
|---|---|
| 版块页条目卡片（图标/名称/说明取注册表） | `app.js` 读 `ToolHub.sections` + 注册表 |
| 跨版块搜索（命中 title / desc / keywords / 注册表 name / desc / keywords） | `sections.js` 的 `searchSite` |
| 直达路由 `#/t/my-tool` | `app.js` hash 路由 |
| 「最近打开」记录 | `app.js` + localStorage（`toolhub.recent.v2`） |
| 工具页面包屑（首页 / 工具 / 工具名） | `app.js` |

### 第 4 步：本地验证 → 提交

刷新本地预览页，确认：版块页出现新条目、能点开、加载无报错；直接访问 `#/t/my-tool` 也能命中（验证路由）；搜索框里输入关键词能搜到；再跑两条测试：

```bash
node tests/run.mjs
node tests/browser-check.mjs
git add assets/js/tools/my-tool.js index.html assets/js/sections.js
git commit -m "feat(tools): 新增示例工具"
git push origin main
```

推送后无需任何额外操作，工作流会自动发布上线（见下一节）。**上线大约 1–3 分钟**，别急着刷。

---

## 新工具统一规格（内容创作规范）

> 用户约定（2026-12-31 起）：**以后所有新工具 / 新页面的内容创作，一律按「浏览器功能支持检测」（`assets/js/tools/browser-support.js`）的规格来**。它是参考实现，新工具先读它再动手。

1. **实测驱动，不造假数据**
   - 所有「支持 / 检测 / 可算 / 可解析」的结论必须来自运行时真实执行（真检测、真解析、真编码、真计算），不允许硬编码演示结果或占位文案。
   - 每项检测独立 `try/catch`，单项抛错只记「不支持 / 部分支持」，绝不拖垮整页；空输入给占位与提示，错误给可读中文报错（写明原因/位置）。
2. **三态判定 + 语义色（不只靠颜色）**
   - 统一用 `✓ 支持` / `◐ 部分支持` / `✕ 不支持`（对应 `.bs-item.yes / .partial / .no`，配 `--ok / --warn / --danger` 语义色），同时带图标与文字/`sr-only` 说明。
   - 判定口径：主路径可用为「支持」；**需要 HTTPS/localhost 安全上下文、用户授权、webkit 前缀、仅特定内核（如仅 Chromium）、实验性特性**等有条件可用的情况判为「部分支持」；主路径不可用为「不支持」。有条件的能力必须在说明里写清条件。
3. **卡片式分组版块（`.panel`）**
   - ① **汇总区**：标题 + 工具栏（`重新检测`、主按钮 `复制报告`）+ 数字 pill（已支持 / 部分支持 / 不支持 / 综合支持率）+ 三段进度条 + 时间戳或口径说明。
   - ② **环境 / 上下文区**：当前设备与运行环境，或当前输入的快照（如浏览器 UA/安全上下文，或本次内容的统计摘要）。
   - ③ **分组结果区**：每组一个 `h3` 标题 + `x / n 支持` badge；条目用 `.bs-list` 响应式网格（≥300px 自动多列，窄屏单列），每项固定两行：**状态徽标 + 名称** / **`检测：…` 说明与限制**。
4. **每项都要写清依据与限制**
   - 说明文字以 `检测：<检测方式>` 或 `条件：<前提/限制>` 开头，例如「检测：`new Function` 解析 async 函数」「需要 HTTPS 与用户授权」「仅 Chromium 系面」「需 `crypto.subtle` 不可用时本页自动降级」；禁止空泛宣传语。
5. **结果可带走、可重跑**
   - 每次结果生成一份纯文本报告（标题 + 生成时间 + 逐项 `✓/◐/✕ 名称 — 说明`），配「复制报告」主按钮；检测类工具提供「重新检测」，计算类工具随输入实时更新并给「复制结果」。
   - 有实时性数字的地方用 `font-variant-numeric: tabular-nums`，避免跳动。
6. **体验与存量约定不变**
   - 浅色 / 深色双主题都正常（只用 CSS 变量，不写死颜色）；390px 窄屏无横向溢出；键盘可达；`aria-live` 结果区礼貌播报。
   - 单文件 `assets/js/tools/<id>.js`，ES5 IIFE + `ToolHub.register({...})`；`mount(root)` 只操作 `root`；返回 `cleanup` 清理定时器/监听器；**无 ESM、无 CDN、无 `fetch`、无外部依赖**；资源用 `./assets/...` 相对路径；`index.html` 按「registry → utils → sections → tools → app」顺序引入。
7. **测试门槛（不达标不合并）**
   - 核心逻辑/算法规格进 `tests/run.mjs`（确定性向量、边界与非法输入），版块/条目数据与静态一致性同样进 `tests/run.mjs`；
   - 交互与渲染进 `tests/browser-check.mjs`（无头浏览器实机断言：页面挂载、关键输入→输出、无 console 报错/未捕获异常、未知路由回首页、390px 无溢出、`file://` 直开）；
   - 两条命令全绿 + 版块页/搜索/直达路由可用，才算完成。

---

## 测试

两条命令，不需要安装任何依赖（Node ≥ 20）：

```bash
node tests/run.mjs              # 静态断言：版块数据、跨版块搜索、已删文件清理、脚本顺序、README 同步
node tests/browser-check.mjs    # 无头浏览器实机断言：首页 8 卡片、8 版块页、外链属性与不劫持、搜索、390px、file://
```

- `tests/browser-check.mjs` 会拉起本机 **Microsoft Edge / Chrome 无头模式 + CDP**（默认路径 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，可用环境变量 `BROWSER_PATH` 覆盖）；**找不到浏览器会直接跳过（exit 0）**，此时不能视为已通过。
- `tests/run.mjs` 里的 `SECTION_IDS` / `SECTION_NAMES` 与 `tests/browser-check.mjs` 里的 `SECTIONS`（版块、条目数、徽标文案）是**内容契约**：改内容时同步更新，否则测试会红——这是有意为之，防止首页文案与数据脱节。

---

## 部署原理

```
push / merge 到 main
        │
        ▼
GitHub Actions  →  .github/workflows/deploy.yml
        │
        ├─ job build ：检出代码 →（探测/尝试启用 Pages）→ 打包整仓为 Pages 产物
        └─ job deploy：把产物发布到 GitHub Pages（environment: github-pages）
        │
        ▼
https://kuskaya1.github.io/gongjutong/
```

工作流要点（改之前先读 `deploy.yml` 文件头的 6 条注释）：

| 机制 | 说明 |
|---|---|
| 触发 | `push` 到 `main` 自动部署；也可在 Actions 页面手动 `workflow_dispatch` |
| 无需构建目录 | 静态站，`path: '.'` 直接把仓库根当站点根，无 staging 目录 |
| `.git` / `.github` 不会上线 | `upload-pages-artifact` 内部 `tar --exclude` 自动排除这两个目录 |
| `.nojekyll` 会保留 | 需要 `include-hidden-files: 'true'`，否则该 action 默认丢弃所有点开头的文件 |
| 不跑 Jekyll | 走 Actions 发布时产物原样发布，Jekyll 只影响「从分支发布」模式 |
| 并发控制 | `concurrency.group = pages`，且 `cancel-in-progress: false`：排队，不打断正在进行的发布 |
| 权限 | `contents: read` + `pages: write` + `id-token: write`，少一个就 401/403 |

**回滚**：把出问题的提交 `git revert` 推回 `main` 即可，工作流会重新发布上一版。也可在 Actions 里对上一次成功的 run 点 **Re-run all jobs**（注意它部署的是那一次 run 对应的提交，不是最新代码）。

---

## 常见问题

### 1. 首次部署后打开是 404，或 Pages 设置页显示 "Your site is ready to be published"

正常的。三种可能，按顺序排查：

1. **等**。一次 run 约 1–3 分钟；run 绿灯后 CDN 生效还要再等 1–2 分钟。首页 404 而 `assets/...` 已可访问，就是这个阶段。
2. **看 run 是否真的成功**：Actions → 最近一次 `Deploy to GitHub Pages`，两个 job（打包 Pages 产物、发布到 GitHub Pages）都要绿。
3. **Pages 根本没启用**：见问题 3。

### 2. 子路径下资源 404 / 首页白屏

站点挂在 **`/gongjutong/`** 子路径下，不是域名根。所以 `index.html` 里所有资源引用**必须走相对路径**：

```html
<link rel="stylesheet" href="./assets/css/style.css?v=2">              <!-- ✅ 正确 -->
<script defer src="./assets/js/app.js?v=2"></script>                    <!-- ✅ 正确 -->

<link rel="stylesheet" href="/assets/css/style.css">                   <!-- ❌ 错：指向了 kuskaya1.github.io/assets/… -->
<script defer src="/gongjutong/assets/js/app.js"></script>             <!-- ❌ 错：写死仓库名，换仓库/自定义域名就废 -->
```

本地从 `gongjutong/` 起服务时写 `/assets/...` 往往还能跑（因为本地站点根恰好就是它），**只有上线才暴露**——所以本地一定要用「相对路径 + 从站点根起服务」双保险自测。

### 3. 部署报 `Ensure GitHub Pages has been enabled` / 或日志里出现“需要一次性人工开启 Pages”

GitHub Pages 只在仓库里**启用过一次**之后，工作流才允许发布。启用这一步需要仓库所有者的管理员权限，`GITHUB_TOKEN` 没有这个权限（`configure-pages` 的 `enablement: true` 官方说明也要求「非 GITHUB_TOKEN 的凭据」），所以首次必须人工点一次：

1. 打开仓库 **Settings → Pages**；
2. **Build and deployment → Source** 选 **GitHub Actions**（不是 "Deploy from a branch"）；
3. 回到 **Actions → Deploy to GitHub Pages → Run workflow**（或对失败的那次点 **Re-run all jobs**）。

只需做一次，之后每次 push `main` 自动发布。

另外两个前置条件：仓库必须是 **public**（Free 账户的私有仓库不支持 Pages）；**Actions 必须处于启用状态**（Actions 页面若提示 "Workflows aren't being run on this repository"，点 **I understand my workflows, go ahead and enable them**）。

### 4. 报 `Branch "main" is not allowed to deploy to github-pages due to environment protection rules`

仓库**默认分支不是 `main`**（常见于建仓时默认是 `master`，或建仓后改过默认分支，而 `github-pages` 环境的允许部署分支还是旧名字）。处置：**Settings → Environments → github-pages → Deployment branches and tags** 把 `main` 加进去（或改成 All branches），然后重跑工作流。另外请确认仓库默认分支确实是 `main`，否则 `on.push.branches` 根本不会触发。

### 5. 改了 CSS/JS，本地生效线上还是旧的

GitHub Pages 走 CDN，静态资源有约 10 分钟量级缓存。本站的做法是给 `index.html` 里的资源引用加版本查询串（当前 `?v=2`）——**发新版时把 `?v=` 统一 +1**，就能立刻绕开旧缓存。同一地址下，浏览器强制刷新（Ctrl/Cmd + Shift + R）也可以先排除本地缓存。

### 6. `.nojekyll` 有什么用？为什么工作流要开 `include-hidden-files`？

`.nojekyll` 只对「从分支发布」的旧模式有意义——它阻止 GitHub 用 Jekyll 处理站点（Jekyll 会忽略下划线开头的文件和目录）。走 Actions 发布时不跑 Jekyll，所以它即使丢了站点也正常；但保留它可以让仓库在两种发布模式间切换时行为一致，成本为零。

代价是：`upload-pages-artifact` 从 v4 起默认丢弃所有点开头的文件，必须显式 `include-hidden-files: 'true'` 才能保住 `.nojekyll`。**注意这也意味着仓库根下任何隐藏文件都会被打包上线**——本仓库只应有 `.nojekyll`，任何情况下都不要把 `.env`、密钥文件放进仓库。

### 7. 上传产物有大小限制吗

有。Pages 官方建议站点 **< 1 GB**（硬上限 10 GB），单文件进 git 不超过 100 MB。纯静态站点正常在几百 KB 量级，离上限很远；真要超了，先想是不是误提交了图片/依赖目录。

### 8. 外链条目点了没反应 / 被当前页接管了？

外链必须是普通 `<a href="原始URL" target="_blank" rel="noopener noreferrer">`。自查两点：① `sections.js` 里的 `url` 是否被误写成 HTML 转义形式（`&amp;`）——那会让链接参数错乱；② `app.js` 里是否新增了全局 click 拦截（本项目不允许，`tests/run.mjs` 会拦截这种改法）。另外浏览器可能拦截弹窗，首次点外链注意地址栏右侧的"已阻止弹出式窗口"提示。

---

## 已知限制

- **浏览器禁用 localStorage 时**：只有「最近打开」和主题偏好不会持久化（每次刷新回到默认），**版块浏览、外链、站内工具的功能不受影响**——所有存储访问都做了 try/catch 兜底。
- **剪贴板**：内置工具「浏览器功能支持检测」的「复制检测报告」优先用 `navigator.clipboard`；不可用时（含 `file://` 等非安全上下文）自动降级到 `textarea + execCommand('copy')`，功能仍可用。
- **外链依赖第三方**：两个方案链接指向 `workbuddy.link`，能否打开、内容是否更新取决于对方；本站不做代理、不做存活检测（零请求原则），链接失效时请更新 `assets/js/sections.js` 里的 `url`。
- **空版块**：语文、数学、物理、化学、地理 5 个版块当前只有占位（`items: []`），页面上的「筹备中」由数据自动得出，加第一条条目后自动变成「N 项」。
- **无外部请求**：字体用系统字体栈、favicon 是内联 data URI，页面自身不发任何第三方请求，可离线使用（外链条目除外，那是用户主动点击）。
- **`file://` 下的能力边界**：页面自身能完整运行（无 ESM、无 `fetch`、无 `import()`、无外部 Worker）；但若浏览器对本地文件的存储/剪贴板策略极严，可能触发上面两条降级路径。
- **搜索是纯前端子串匹配**：不支持拼音、模糊纠错、同义词表；要提升召回就多写 `keywords`。

---

## 上线后验证清单

- [ ] `curl -sI https://kuskaya1.github.io/gongjutong/` 返回 `HTTP/2 200`
- [ ] 打开首页，样式正常（说明 `assets/css/style.css` 路径正确），看到 **8 张版块卡片**（公告 / 工具 / 语文 / 数学 / 英语 / 物理 / 化学 / 地理）
- [ ] 浏览器控制台无 404 / 无未捕获异常（说明 `assets/js/*.js` 路径正确）
- [ ] Network 面板里资源均来自 `/gongjutong/assets/...`，没有落到域名根 `/assets/...`
- [ ] 点开「工具」版块：2 条目；点「成绩查询系统方案」**新窗口**打开且 URL 参数完整（`shareId=…&ext2=copy_link` 不被截断）
- [ ] 点「浏览器功能支持检测」进入 `#/t/browser-support`，检测汇总与 40+ 项结果正常渲染
- [ ] 点开「英语」版块：1 条外链，链接同上核对
- [ ] 点开任意空版块（如物理）：显示「内容筹备中，敬请期待」+ 返回首页 / 其他版块入口
- [ ] 搜索「成绩」「单词」「支持」各有命中，清空后回到 8 张卡片
- [ ] 刷新任意 `#/s/tools`、`#/t/browser-support` 能直达（验证 hash 路由）
- [ ] 手机/窄屏（390px）下排版不溢出（响应式）
- [ ] 直接访问 `https://kuskaya1.github.io/gongjutong/index.html` 与带结尾斜杠的 `/gongjutong/` 都能出页
