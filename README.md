# 工具通（gongjutong）

一个**零构建、纯静态**的学习与工具门户站：纯 HTML + CSS + JavaScript，没有 npm、没有打包、没有构建产物，仓库里的源文件就是线上跑的代码。

**在线访问：<https://kuskaya1.github.io/gongjutong/>**

当前版本 **v4.2.0**（2027-01-01 更新；站内完整更新记录见「关于」页 `#/s/about`）。

---

## 首页与版块（v4 结构）

首页 = **导航头（hero） + 公告大框 + 8 张版块卡片 + 最近打开**：公告不再占版块卡片位，而是放在 hero 下方居中的大框里**逐条直接呈现**，不点开也能读完；8 张卡片是版块入口（第一格是「关于」）；首页**没有搜索框**。v4 起「数学」「物理」两个版块已上线内容（近 5 年浙江高考真题 + 物理交互概念笔记），其余版块逐步补充。

| # | 版块 | 路由 | 条目数 | 说明 |
|---|---|---|---|---|
| 1 | 关于 | `#/s/about` | 站点介绍页 | 站点定位、版块导览、站点信息与更新记录、相关链接（卡片徽标「关于本站」） |
| 2 | 工具 | `#/s/tools` | 2 项 | 站内工具 + 外部方案（成绩查询系统方案、浏览器功能支持检测） |
| 3 | 语文 | `#/s/chinese` | 0（筹备中） | 语文学习资料、阅读与写作辅助内容 |
| 4 | 数学 | `#/s/math` | 5 项 | 近 5 年浙江适用的高考数学真题（2022 浙江卷、2023–2026 新课标 I 卷），站内页面 |
| 5 | 英语 | `#/s/english` | 1 项 | 静态单词查询网页实施方案 |
| 6 | 物理 | `#/s/physics` | 20 项 | 近 5 年浙江物理选考真题 10 套（2022–2026 每年 1 月/6 月）+ 10 个中文交互式物理概念笔记 |
| 7 | 化学 | `#/s/chemistry` | 0（筹备中） | 化学方程式、实验与知识点整理 |
| 8 | 地理 | `#/s/geography` | 0（筹备中） | 地理图表、区域与常识内容 |

路由只有三种：

```
#/                    首页（hero + 公告大框 + 8 版块卡片 + 最近打开），没有搜索框
#/s/<sectionId>       版块页（「关于」= 站点介绍页；其它 = 条目列表；空版块显示「内容筹备中，敬请期待」）
#/t/<toolId>          内置工具页（目前只有 #/t/browser-support）
```

其它任何 hash 都会 toast 提示并回首页（含已取消的 `#/s/notice`——公告不再是版块）；刷新/直达任意 `#/s/<id>`、`#/t/<id>` 都能直接命中（纯 hash 路由，不需要服务端配合）。

### 公告（独立数据 `ToolHub.notices`）

公告不再是版块、也不再占版块卡片位：`assets/js/sections.js` 里的 `ToolHub.notices` 数组是唯一来源，首页公告大框（`.notice-board`）按数组顺序逐条渲染「徽标 + 日期 + 标题 + 正文」，带 `route` 的公告在正文下方渲染一条站内跳转链接。

| # | 公告 | 徽标 | 日期 | 站内跳转 |
|---|---|---|---|---|
| 1 | 数学、物理版块上线：近 5 年浙江高考真题与物理互动笔记 | 内容上线 | 2026-12-31 | `#/s/math` |
| 2 | v3 改版上线：公告独立成大框，新增「关于」页 | 站点更新 | 2026-12-31 | — |
| 3 | 工具栏目上线「成绩查询系统方案」 | 栏目上线 | 2026-12-31 | `#/s/tools` |
| 4 | 英语栏目上线「静态单词查询网页实施方案」 | 栏目上线 | 2026-12-31 | `#/s/english` |

### 各版块条目清单

**外部链接与内置工具**

| 版块 | 条目 | 类型 | 打开方式 | 链接 |
|---|---|---|---|---|
| 工具 | 成绩查询系统方案 | 外部链接（`link`） | **当前页面打开** | `https://kuskaya1.github.io/score-query/` |
| 工具 | 浏览器功能支持检测 | 内置工具（`tool`） | 站内 `#/t/browser-support` | — |
| 英语 | 静态单词查询网页实施方案 | 外部链接（`link`） | **当前页面打开** | `https://kuskaya1.github.io/wordquery/` |

**数学：近 5 年浙江适用高考数学真题（5 套，全部为 `page` 站内页面）**

| 年份 | 条目 | 页面 | 页数 |
|---|---|---|---|
| 2022 | 2022 年浙江卷 · 数学 | `pages/gaokao/math/2022-zhejiang/index.html` | 2 |
| 2023 | 2023 年新课标 I 卷 · 数学 | `pages/gaokao/math/2023-xinkao1/index.html` | 2 |
| 2024 | 2024 年新课标 I 卷 · 数学 | `pages/gaokao/math/2024-xinkao1/index.html` | 2 |
| 2025 | 2025 年新课标 I 卷 · 数学 | `pages/gaokao/math/2025-xinkao1/index.html` | 2 |
| 2026 | 2026 年新课标 I 卷 · 数学 | `pages/gaokao/math/2026-xinkao1/index.html` | 3 |

**物理：近 5 年浙江选考物理真题（10 套，全部为 `page` 站内页面）**

| 时间 | 条目 | 页面 | 页数 |
|---|---|---|---|
| 2022 年 1 月 | 2022 年浙江 1 月选考 · 物理 | `pages/gaokao/physics/2022-zhejiang-jan/index.html` | 15 |
| 2022 年 6 月 | 2022 年浙江 6 月选考 · 物理 | `pages/gaokao/physics/2022-zhejiang-jun/index.html` | 18 |
| 2023 年 1 月 | 2023 年浙江 1 月选考 · 物理 | `pages/gaokao/physics/2023-zhejiang-jan/index.html` | 18 |
| 2023 年 6 月 | 2023 年浙江 6 月选考 · 物理 | `pages/gaokao/physics/2023-zhejiang-jun/index.html` | 15 |
| 2024 年 1 月 | 2024 年浙江 1 月选考 · 物理 | `pages/gaokao/physics/2024-zhejiang-jan/index.html` | 17 |
| 2024 年 6 月 | 2024 年浙江 6 月选考 · 物理 | `pages/gaokao/physics/2024-zhejiang-jun/index.html` | 15 |
| 2025 年 1 月 | 2025 年浙江 1 月选考 · 物理 | `pages/gaokao/physics/2025-zhejiang-jan/index.html` | 19 |
| 2025 年 6 月 | 2025 年浙江 6 月选考 · 物理 | `pages/gaokao/physics/2025-zhejiang-jun/index.html` | 15 |
| 2026 年 1 月 | 2026 年浙江 1 月选考 · 物理 | `pages/gaokao/physics/2026-zhejiang-jan/index.html` | 18 |
| 2026 年 6 月 | 2026 年浙江 6 月选考 · 物理 | `pages/gaokao/physics/2026-zhejiang-jun/index.html` | 16 |

**物理：交互式概念笔记（10 个，全部为 `page` 站内页面）**

| 概念 | 原仓库页面 | 本地页面 |
|---|---|---|
| 抛体运动 | `projectile-motion` | `pages/concepts/projectile-motion.html` |
| 牛顿运动定律 | `newtons-laws-of-motion` | `pages/concepts/newtons-laws-of-motion.html` |
| 单摆 | `simple-pendulum` | `pages/concepts/simple-pendulum.html` |
| 简谐运动 | `simple-oscillations` | `pages/concepts/simple-oscillations.html` |
| 能量守恒 | `conservation-of-energy` | `pages/concepts/conservation-of-energy.html` |
| 动量守恒 | `conservation-of-momentum` | `pages/concepts/conservation-of-momentum.html` |
| 电场 | `electric-fields` | `pages/concepts/electric-fields.html` |
| 磁场 | `magnetic-fields` | `pages/concepts/magnetic-fields.html` |
| 天体运动与轨道 | `orbital-mechanics` | `pages/concepts/orbital-mechanics.html` |
| 双缝干涉 | `double-slit-experiment` | `pages/concepts/double-slit-experiment.html` |

**外链约定**：URL 在 `assets/js/sections.js` 里**原样保存**（不写 `&amp;`），渲染时用 `setAttribute` 写入 `href`；`<a>` 上**不设 `target`**——点击就在当前页面由浏览器默认行为打开，全站没有任何 `target="_blank"`。`app.js` 里也没有全局 click 拦截，SPA 路由不接管外链（`#/`、`#/s/...`、`#/t/...` 之外的地址一律交给浏览器）。

**站内页面约定**（`kind: 'page'`）：`url` 是相对 `index.html` 的仓库内路径（以 `pages/` 开头，不写 `/gongjutong/...`、也不写 `http(s)://`）；渲染成普通 `<a href="pages/...">`，点击是浏览器整页跳转（不走 SPA 路由、不设 `target`），`/gongjutong/` 子路径与 `file://` 都可用；页面顶部的「← 返回数学/物理版块」链接指回 `index.html#/s/<id>`。

### 首页三个区域

1. **公告大框**：hero 下方居中的独立大卡片（`.notice-board`，`max-width: 820px`、水平 `auto` 居中），框内逐条直接呈现全部公告；标题右侧标注最新更新时间与总条数。窄屏自动收窄，不溢出。
2. **8 版块卡片**：图标、名称、一句话说明、数量徽标（`关于本站` / `5 项` / `20 项` / `2 项` / `1 项` / `筹备中`），整卡可点、键盘可达（是真 `<a>`，`href="#/s/<id>"`）。
3. **最近打开**：记录最近访问的**版块与工具**（最多 6 条，显示在卡片区下方；`localStorage` 键为 `toolhub.recent.v2`，失效条目自动丢弃——v3 里已取消的 `notice` 版块旧记录会在读取时被静默丢弃；存储不可用时静默降级）。

---

## 目录结构

```
gongjutong/
├── index.html                  # 唯一入口页（首页 + 版块/工具容器），内联 CDN 加载器按固定顺序引入 5 个脚本（jsDelivr 优先 + 本地回退）
├── assets/
│   ├── css/
│   │   └── style.css           # 全站样式（设计令牌 + 组件 + 公告大框/版块卡片/条目/关于页 + 浏览器检测 + 响应式）
│   └── js/
│       ├── registry.js         # 建立 window.ToolHub 命名空间 + 内置工具注册表
│       ├── utils.js            # 公共工具函数（挂在 ToolHub.util 上）
│       ├── sections.js         # ★ 全站内容源：公告 notices + 8 个版块 sections + 关于页 about
│       ├── tools/
│       │   └── browser-support.js   # 唯一内置工具（当前 tools 目录只有这一个文件）
│       └── app.js              # 启动、hash 路由、首页（hero/公告大框/8 卡片/最近打开）、版块页与关于页、工具挂载与清理
├── pages/                      # 站内独立页面（每个条目一个 HTML，整页跳转、不走 SPA 路由）
│   ├── gaokao/                 # 高考真题：15 套整页 WebP 展示页
│   │   ├── gaokao.css          # 真题页共享样式（纸面阅读 + 打印 + 窄屏）
│   │   ├── gaokao.js           # 真题页共享小脚本（页码滚动联动高亮当前页，无依赖）
│   │   ├── sources.json        # 15 套清单：科目 / slug / 年份 / 标题 / 页数 / 来源 / 许可
│   │   ├── math/<slug>/index.html + p-01.webp …    # 数学 5 套（每套 2~3 页）
│   │   └── physics/<slug>/index.html + p-01.webp … # 物理 10 套（每套 15~19 页）
│   └── concepts/               # 物理交互概念笔记：10 个中文独立 HTML
│       ├── <slug>.html × 10    # MathJax 主脚本走 jsDelivr CDN 优先，onerror 回退本地
│       └── assets/             # concepts.css / concepts.js / mathjax（本地 MathJax 3.2.2 全量内置：主脚本回退源 + woff 字体）
├── tests/
│   ├── run.mjs                 # 静态断言：数据/契约、站内页面存在性、外链当前页打开、已删文件清理、脚本顺序、README 同步
│   └── browser-check.mjs       # 无头浏览器实机断言（Edge + CDP）
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Pages 自动部署工作流
├── .nojekyll                   # 空文件：告诉 GitHub Pages 不要跑 Jekyll
└── README.md
```

> v1 的 16 个文本 / 编码 / 生成器 / 计算类小工具（字数统计、大小写、去重、正则、JSON 格式化、Base64、URL 编解码、时间戳、二维码、UUID、密码、哈希、单位、颜色、百分比、复利/贷款）已在 v2 **全部删除**；`assets/js/vendor/`（字节 / 哈希 / 二维码四个算法库，v1 只被这些工具使用）也一并删除。`style.css` 里只属于它们的局部样式同样清理掉了。
>
> v3 又把首页搜索框（含 `.search-*` / `.result-*` 样式与 `searchSite`）整块移除：公告改成首页大框直呈，「公告」版块位换成「关于」页。

> v4 新增 `pages/` 目录：数学、物理版块接入 15 套浙江适用高考真题（整页 WebP 扫描图，每套一个独立 HTML）与 10 个中文交互概念笔记；`sections.js` 的条目新增 `kind: 'page'`（站内页面）。内容来源与许可见下文《内容来源与许可》。
>
> v4.1 是细节打磨：站内页面卡片（`.entry-page`）加左侧 3px 主题色指示条、更明显的图标底色与主题色「打开 →」/ hover 边框，与内置工具卡（`.entry-tool`）、外链卡（`.entry-link`）在视觉上区分开；条目卡片补 `:focus-visible` 键盘焦点轮廓（主题色、保持卡片圆角）；关于页版本标识升到 v4.1；`index.html` 资源缓存参数升到 `?v=6`。路由、公告、版块条目数据与 `pages/` 内容均未改动。

> v4.2 是加载链路改造：首页 6 个静态资源（`style.css` + 5 个脚本）与 10 个概念页的 MathJax 主脚本（`tex-chtml.js`）改为 **jsDelivr CDN 优先加载**（`https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/<仓库内路径>`，见下文《CDN 加速架构与发布流程》），`onerror` 或 4 秒超时自动回退本地同源文件（首页回退 URL 带 `?v=7`），本地也失败才算失败；任一 CDN 资源失败即写 24 小时故障记忆（localStorage `toolhubCdnDown`），期间直接走本地不再试 CDN。真题页（`pages/gaokao/`）完全不接入；概念页的 MathJax 配置、woff 字体与 `concepts.css` / `concepts.js` 保持本地。站点对外承诺由「无 CDN、无外部请求」调整为「**默认无第三方请求依赖：CDN 仅作加速通道，且可完全降级为本地**」——离线与 `file://` 双击使用不受影响。本地缓存参数升到 `?v=7`。
>
> 站点是「仓库根目录 = 站点根目录」。仓库里除上面这些之外不要放别的东西——凡是进仓库的文件，下次部署都会原样发到线上。

`index.html` 不再用静态 `<script defer src>` / `<link>` 标签，而是由一段**内联 CDN 加载器**接管全部 6 个静态资源（1 CSS + 5 脚本）。JS 的加载顺序仍是**有依赖的、不能乱**：

```
registry.js → utils.js → sections.js → tools/browser-support.js → app.js
```

- `sections.js` 在加载时就要用 `ToolHub` 命名空间（`ToolHub.getSection` 在渲染时调用），必须排在 `registry.js` 之后；
- 工具脚本在加载时就要调 `ToolHub.register()` / 取 `ToolHub.util`，必须排在 `registry.js` / `utils.js` 之后；
- `app.js` 要等公告、版块数据与工具都就绪才能渲染，所以必须排最后。

加载器的行为（详见 `index.html` 内注释）：

- 每个资源先试 jsDelivr CDN（`CDN_BASE = https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/`，tag 固定、immutable 缓存）；`onerror` 或 **4 秒超时**即回退本地 `./assets/...?v=7`，本地也失败才算失败（与旧静态标签行为一致）。
- **JS 严格串行**：前一个 onload / 回退完成后才加载下一个；CSS 与脚本无顺序依赖，先行并行。动态插入的脚本显式 `async = false` 双保险。
- **CDN 故障记忆**：任一 CDN 资源失败即写 localStorage `toolhubCdnDown`（24 小时过期），期间直接走本地不再试 CDN；读写全程 try/catch（`file://` 禁 localStorage 时静默降级），回退成功后不清标记、下次会话再试。
- 极旧浏览器无 `Promise` 时跳过 CDN、按序直插本地脚本（保持 `file://` 兼容底线）；动态脚本执行时 `DOMContentLoaded` 不会再触发，`app.js` 的启动已按 `readyState === 'loading'` 分支处理。

`index.html` 加载器里的本地回退 URL 带 `?v=7` 查询串（GitHub Pages 的 CDN 会缓存静态资源约 10 分钟，改版时靠它避免"新 HTML + 旧 CSS"的错配）；发新版时把 `?v=` 后面的数字整体 +1 **并同步打 git tag**（见下文发布流程，jsDelivr 的 `@vX.Y` 也随之更新）。`pages/` 下的独立页面不在该机制内，改它们时文件名/路径不变则靠 CDN 自然过期（约 10 分钟）或加查询串。

---

## 本地预览

**① 直接双击 `index.html`**（`file://` 协议）

本项目全是普通静态脚本（**无 ES module、无 `fetch()`**；favicon 是内联 data URI、字体用系统字体栈）。jsDelivr CDN 只是加速通道：CDN 可达时资源走 CDN，不可达 / 被墙 / 404 时 `onerror` 或 4 秒超时自动回退仓库内本地文件，所以 `file://` 下能完整运行，双击即可看效果（唯一代价：CDN 被墙时首次打开最多多等 4 秒超时；故障记忆生效后 24 小时内不再尝试 CDN）。物理概念页另会加载 MathJax 与本地 woff 字体，主脚本 CDN 失败同样回退本地，字体始终本地读取，同样不出站（除 jsDelivr 尝试外）。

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

真题页与概念页同样是普通静态页面，起好服务后可直接访问，例如 `http://localhost:8000/pages/gaokao/math/2025-xinkao1/index.html`、`http://localhost:8000/pages/concepts/projectile-motion.html`；`file://` 下双击这些 HTML 也能正常看（页面内全用相对路径）。

---

## 如何新增一条公告

**只改一个文件：`assets/js/sections.js`**，在 `ToolHub.notices` 数组里追加一个对象即可——首页公告大框（标题右侧的条数、日期）与 `tests/run.mjs` 的公告断言会自动跟着检查，不用动 `app.js`，也不用改 `index.html`。

```js
{
  id: 'new-notice',                 // 全站唯一，kebab-case（渲染成 data-notice）
  tag: '栏目上线',                   // 徽标文案
  date: '2026-12-31',               // 日期，标题右侧「最新更新」取最大值
  title: '一句话说清发生了什么',
  desc: '公告正文，2~4 句中文：改了什么、影响什么。首页大框里直接完整展示，不折叠。',
  route: '#/s/tools',               // 可选：正文下方的站内跳转链接
  routeLabel: '前往工具版块 →'        // 可选：跳转链接文案
}
```

要点：

- **公告按 `ToolHub.notices` 数组顺序呈现**（新的放最前面更符合阅读习惯；「最新更新」由所有公告的 `date` 最大值自动算出）。
- `route` 只能是站内 hash（如 `#/s/tools`）；公告里不要写外链——全站链接统一在当前页面打开。
- 公告不是版块：`#/s/notice` 是未知路由，会 toast 并回首页；首页 8 张卡片里也没有「公告」卡。
- 公告正文与条数会出现在首页与 `tests/run.mjs` 的断言里（4 条为当前契约），改了条数请同步 `tests/run.mjs` 的「公告数据」组与 `tests/browser-check.mjs` 的公告大框断言。
- 新增公告后跑 `node tests/run.mjs` 与 `node tests/browser-check.mjs`，两条全绿再提交。

---

## 如何新增一个版块条目

**只改一个文件：`assets/js/sections.js`**。找到对应版块的 `items` 数组，追加一条对象即可——首页数量徽标、版块页列表全部自动生效，不用动 `app.js`，也不用改 `index.html`。

三种条目（`kind`）各有固定字段：

```js
// ① 外部链接：当前页面打开（url 原样写，不要写 &amp;）
{
  id: 'word-query-scheme',          // 版块内唯一，kebab-case
  kind: 'link',
  title: '静态单词查询网页实施方案',
  desc: '外部方案文档：零构建、纯静态的单词查询网页实现方案。',
  url: 'https://kuskaya1.github.io/xxxxx/'
}

// ② 内置工具入口（必须先在 assets/js/tools/ 里注册过同名 id）：
{
  id: 'browser-support',
  kind: 'tool',
  toolId: 'browser-support',         // 对应 #/t/<toolId>
  title: '浏览器功能支持检测',        // 显示时优先取注册表里的 name
  desc: '逐项检测当前浏览器对 JavaScript 语法、Web API、CSS 特性与媒体格式的支持情况……'
}

// ③ 站内独立页面（pages/ 下的静态 HTML；url 相对 index.html，不要写开头的 /）
{
  id: 'math-2025-xinkao1',
  kind: 'page',
  icon: '📝',                        // 可选，卡片图标；缺省为 📘
  title: '2025 年新课标 I 卷 · 数学',
  desc: '2025 年新课标 I 卷（浙江适用）高考数学真题原卷，整页高清图共 2 页。',
  url: 'pages/gaokao/math/2025-xinkao1/index.html'
}
```

要点：

- **`id` 版块内唯一**（kebab-case），用于 `data-entry` 与测试定位；`kind` 只能是 `link` / `tool` / `page`（公告在 `ToolHub.notices` 里，不在 `items` 里）。`link` 的 `url` 必须是 `https://` 外链；`page` 的 `url` 必须是相对路径的站内文件（`pages/` 开头，文件必须真实存在——`tests/run.mjs` 会检查）。
- **`url` 原样写**：不要 `&amp;`、不要包 HTML 实体；渲染层用 `setAttribute` 写入 `href`，且**不设 `target`**——点击在当前页面打开。外链卡片（`link`）的徽标是「外部链接 ↗ / 当前页打开」，站内页面卡片（`page`）的徽标是「站内页面 / 当前页打开」。
- **站内页面卡片有独立的视觉样式**（v4.1 起，`style.css` 的 `.entry-page`）：左侧 3px 版块主题色指示条（`::before` 绝对定位，不参与布局、hover 不跳动）、更明显的主题色图标底色、主题色「打开 →」与 hover 边框；内置工具卡（`.entry-tool`）与外链卡（`.entry-link`）保持原样。颜色均取自 `--tone` + `color-mix()`，浅色 / 深色主题自动适配。条目卡片统一有 `:focus-visible` 主题色焦点轮廓（保持卡片圆角）。
- **版块顺序 = `ToolHub.sections` 数组顺序**（关于、工具、语文、数学、英语、物理、化学、地理）；条目顺序 = `items` 数组顺序。
- **空版块**（`items: []`）自动渲染「内容筹备中，敬请期待」占位 + 其他版块入口；往里加第一条条目后占位自动消失、首页徽标从「筹备中」变成「N 项」。
- **新增一个版块**：在 `ToolHub.sections` 里加一个 `{ id, name, icon, tone, desc, items: [] }`；`tone` 用现有的 `indigo / sky / rose / amber / teal / violet / orange / green`（复用已有配色不用改 CSS，但 8 个版块建议一版块一色不重复），要新配色就在 `style.css` 的 `:root` 与 `html[data-theme="dark"]` 里各加一个 `--tone-xxx`，并补 `.tone-xxx { --tone: var(--tone-xxx); }` 与 `tests/run.mjs` 的 `SECTION_IDS` / `SECTION_NAMES`。
- 新增条目后请跑 `node tests/run.mjs`：里面的「8 版块」「条目统计」几组断言会跟着检查你的改动（若条目数变了，`tests/run.mjs` 与 `tests/browser-check.mjs` 里的条目数常量要一起更新）。

改完本地验证：

```bash
node tests/run.mjs              # 静态断言
node tests/browser-check.mjs    # 无头浏览器实机断言（需要本机 Edge/Chrome）
git add assets/js/sections.js
git commit -m "content(english): 新增一条英语条目"
git push origin main
```

---

## 如何新增一套高考真题 / 一个概念页

两类内容都是 `pages/` 下的静态独立页面，**不让 SPA 运行任何逻辑**，加内容 = 加文件 + 在 `sections.js` 加一条 `kind: 'page'` 条目。

### 新增一套高考真题（例如下一年）

1. **取源 PDF**：`deekur/gaokaomath` / `deekur/gaokaophysics` 仓库 `普通高考/<年份>/<文件名>.pdf`（用 GitHub API 列目录取 `download_url`，文件名含中文与括号要 URL 编码）。
2. **整页渲染成图**：`workbuddy-pdf <file>.pdf --format jpg --dpi 110 --jpeg-quality 80 --output <dir>`（本机转换工具，不属于站点依赖，也不会进仓库），再把每页 JPG 转成 **WebP**（Pillow：`Image.open(jpg).save('p-01.webp', 'WEBP', quality=78, method=6)`，或任意 WebP 编码器）。目标单页 ≤ 120KB、约 110 DPI（A4 约 1819×1287 像素）。
3. **复制页面**：拷同科目任一现有的 `pages/gaokao/<subject>/<slug>/index.html` 到新目录 `pages/gaokao/<subject>/<新 slug>/`，改 `<title>`、`<h1>`、meta description、副标题（页数/来源）、页码导航（`#p1…#pN`）、`<figure>` 数量与 `width/height/alt/loading`（第一页不加 lazy，其余加），确认 `← 返回数学/物理版块` 的 `href` 仍是 `../../../../index.html#/s/math` 或 `#/s/physics`、样式仍是 `../../gaokao.css`。
4. **放图**：`p-01.webp` … `p-NN.webp` 连续编号、与页数一致。
5. **登记**：`pages/gaokao/sources.json` 追加一条（subject / slug / year / title / pages / sourceRepo / sourcePath / license / pageUrl）；`assets/js/sections.js` 对应版块 `items` 追加一条 `kind: 'page'`（`url: 'pages/gaokao/<subject>/<slug>/index.html'`，`desc` 里写清页数）。
6. 跑两套测试（`tests/run.mjs` 会校验每个 `page` 条目的文件存在、WebP 连续编号、sources.json 条数与条目一致），再 push。

### 新增一个物理概念页

从原仓库 `CasberryIndia/Physics-Notebook` 的 `Concepts/<slug>.html`（MIT）改造，或按 `pages/concepts/` 现有页面结构新写：

- 头部：`lang="zh-CN"`、data-URI favicon、`assets/concepts.css`、`assets/concepts.js`、本地 MathJax 配置（`paths.mathjax: 'assets/mathjax/es5'`）+ `assets/mathjax/es5/tex-chtml.js`，**不得引任何 CDN**；
- 正文全中文，公式用 `$…$` / `$$…$$`；交互用 `<canvas>` + 内联普通脚本（无 module、无 fetch、无 `console.log`），画布配色从 `getComputedStyle` 读 `concepts.css` 里重定义的原变量名（`--bg-color` 等）；
- 顶部 `← 返回物理版块` → `../../index.html#/s/physics`；页脚署名「来源：Physics-Notebook（MIT 许可）· 中文翻译与页面改造：工具通」；所有链接当前页打开、不设 `target`；
- `sections.js` 物理版块追加 `kind: 'page'` 条目（`url: 'pages/concepts/<slug>.html'`）。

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

### 第 2 步：把它登记进 index.html 的 CDN 加载器

`index.html` 已没有静态 `<script>` 标签——打开 `index.html` 里的内联加载器，把新脚本插入 `JS_PATHS` 数组（**数组顺序即串行加载顺序**）。位置要求：插在 `tools/` 那批里，**在 `sections.js` / `utils.js` 之后、`app.js` 之前**（当前即紧挨 `'assets/js/tools/browser-support.js'` 之后）：

```js
var JS_PATHS = [
  'assets/js/registry.js',
  'assets/js/utils.js',
  'assets/js/sections.js',
  'assets/js/tools/browser-support.js',
  'assets/js/tools/my-tool.js',        // ← 新增在这里
  'assets/js/app.js'
];
```

放错顺序会报 `ToolHub is not defined` 或工具页空白。CDN 优先与本地 `?v=7` 回退由加载器统一处理，不需要为新脚本写任何额外逻辑。

### 第 3 步：把它挂到版块（`assets/js/sections.js`）

在对应版块的 `items` 里加一条 `kind: 'tool'` 的条目（通常挂在「工具」版块）：

```js
{
  id: 'my-tool',
  kind: 'tool',
  toolId: 'my-tool',
  title: '示例工具',
  desc: '一句话说明这个工具做什么。'
}
```

做完这三步，以下能力**自动接管**，不需要改 `app.js`：

| 能力 | 由谁自动接管 |
|---|---|
| 版块页条目卡片（图标/名称/说明取注册表） | `app.js` 读 `ToolHub.sections` + 注册表 |
| 直达路由 `#/t/my-tool` | `app.js` hash 路由 |
| 「最近打开」记录 | `app.js` + localStorage（`toolhub.recent.v2`） |
| 工具页面包屑（首页 / 工具 / 工具名） | `app.js` |

### 第 4 步：本地验证 → 提交

刷新本地预览页，确认：版块页出现新条目、能点开、加载无报错；直接访问 `#/t/my-tool` 也能命中（验证路由）；再跑两条测试：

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
   - 单文件 `assets/js/tools/<id>.js`，ES5 IIFE + `ToolHub.register({...})`；`mount(root)` 只操作 `root`；返回 `cleanup` 清理定时器/监听器；**无 ESM、无 `fetch`、无外部依赖**；资源用 `./assets/...` 相对路径；`index.html` 内联加载器按「registry → utils → sections → tools → app」顺序串行引入（新工具插入 `JS_PATHS` 对应位置）。
7. **测试门槛（不达标不合并）**
   - 核心逻辑/算法规格进 `tests/run.mjs`（确定性向量、边界与非法输入），版块/条目/公告数据与静态一致性同样进 `tests/run.mjs`；
   - 交互与渲染进 `tests/browser-check.mjs`（无头浏览器实机断言：页面挂载、关键输入→输出、无 console 报错/未捕获异常、未知路由回首页、390px 无溢出、`file://` 直开）；
   - 两条命令全绿 + 版块页/关于页/直达路由可用，才算完成。

---

## 测试

两条命令，不需要安装任何依赖（Node ≥ 20）：

```bash
node tests/run.mjs              # 静态断言：数据契约、站内页面存在性（15 套真题 + 10 个概念页）、无搜索残留、外链当前页打开、脚本顺序、README 同步
node tests/browser-check.mjs    # 无头浏览器实机断言：首页 8 卡片 + 公告大框、关于页、8 版块页（含数学 5 / 物理 20 条目）、外链属性与不劫持、独立页面可打开、390px、file://
```

- `tests/browser-check.mjs` 会拉起本机 **Microsoft Edge / Chrome 无头模式 + CDP**（默认路径 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，可用环境变量 `BROWSER_PATH` 覆盖）；**找不到浏览器会直接跳过（exit 0）**，此时不能视为已通过。
- `tests/run.mjs` 里的 `SECTION_IDS` / `SECTION_NAMES` / 条目数与 `tests/browser-check.mjs` 里的 `SECTIONS`（版块、条目数、徽标文案）是**内容契约**：改内容时同步更新，否则测试会红——这是有意为之，防止首页文案与数据脱节。
- `tests/run.mjs` 还会逐个核对 `kind: 'page'` 条目的 `url` 文件真实存在、每套真题的 `p-NN.webp` 连续无缺号、`pages/gaokao/sources.json` 与条目一一对应、独立页面里无 `target=_blank` / 无外链资源 / 无 ESM/fetch/console.log。
- 测试里包含若干「**不存在**」断言（无搜索框 / 无 `target="_blank"` / 无 `searchSite` / 无 `notice` 版块 / 无 `.search-*` 样式），它们和「存在」断言一样是契约的一部分，删功能时顺手删样式与死代码才过得了。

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

## CDN 加速架构与发布流程（v4.2 起）

### 架构

```
页面请求静态资源
      │
      ├─ ① jsDelivr CDN 优先：https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/<仓库内路径>
      │      （@tag 固定 → immutable，缓存可无限期；换内容必须打新 tag）
      │
      ├─ ② onerror / 4 秒超时 → 回退本地同源文件（./assets/...?v=7 或概念页本地 tex-chtml.js）
      │      （本地也失败才算失败，行为与 v4.1 纯本地一致）
      │
      └─ ③ CDN 故障记忆：任一 CDN 资源失败 → localStorage toolhubCdnDown 记 24h 过期时间戳
             （期间直接走本地不再试 CDN；读写全程 try/catch，file:// 禁 localStorage 时静默降级）
```

- 可用镜像域名：`fastly.jsdelivr.net`（当前使用）/ `gcore.jsdelivr.net` / `testingcf.jsdelivr.net`——想换镜像只改 `index.html` 的 `CDN_BASE` 与概念页脚本 URL 即可。
- 概念页 MathJax 的 `loader.paths.mathjax` 保持本地相对路径 `assets/mathjax/es5`，woff 字体始终从本地读取，不因 CDN 改变。
- 真题页（`pages/gaokao/`）不接入 CDN，仍是纯本地。

### 发布流程（缺一步 CDN 就不会更新）

```bash
# 1. 提交并推送 main（GitHub Pages 走这条线发布）
git add ... && git commit -m "..."
git push origin main

# 2. 打 tag（jsDelivr 的 @X.Y 只有打了 tag 才会出现/更新）
git tag -a v4.2 -m "v4.2: jsDelivr CDN 优先加载 + 本地回退"

# 3. 推送 tag
git push origin v4.2
```

发布后验证 CDN：`curl -sI https://fastly.jsdelivr.net/gh/kuskaya1/gongjutong@v4.2/assets/js/registry.js` 应返回 `HTTP/2 200`。**忘了打 tag 的后果**：CDN URL 404 → 加载器回退本地，站点仍正常，只是加速通道没生效。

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
<!-- v4.2 起由 index.html 内联加载器动态插入，本地回退 URL 形态（相对路径）： -->
load('./assets/css/style.css?v=7')            <!-- ✅ 正确 -->
load('./assets/js/app.js?v=7')                <!-- ✅ 正确 -->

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

GitHub Pages 走 CDN，静态资源有约 10 分钟量级缓存。本站的做法是：`index.html` 加载器里本地回退 URL 带版本查询串（当前 `?v=7`）——**发新版时把 `?v=` 统一 +1**，就能立刻绕开旧缓存；jsDelivr 侧资源挂在 `@X.Y` tag 上（immutable，不存在"改了还是旧的"问题），发新版打新 tag 即可（见《CDN 加速架构与发布流程》）。同一地址下，浏览器强制刷新（Ctrl/Cmd + Shift + R）也可以先排除本地缓存。

### 6. `.nojekyll` 有什么用？为什么工作流要开 `include-hidden-files`？

`.nojekyll` 只对「从分支发布」的旧模式有意义——它阻止 GitHub 用 Jekyll 处理站点（Jekyll 会忽略下划线开头的文件和目录）。走 Actions 发布时不跑 Jekyll，所以它即使丢了站点也正常；但保留它可以让仓库在两种发布模式间切换时行为一致，成本为零。

代价是：`upload-pages-artifact` 从 v4 起默认丢弃所有点开头的文件，必须显式 `include-hidden-files: 'true'` 才能保住 `.nojekyll`。**注意这也意味着仓库根下任何隐藏文件都会被打包上线**——本仓库只应有 `.nojekyll`，任何情况下都不要把 `.env`、密钥文件放进仓库。

### 7. 上传产物有大小限制吗

有。Pages 官方建议站点 **< 1 GB**（硬上限 10 GB），单文件进 git 不超过 100 MB。纯静态站点正常在几百 KB 量级，离上限很远；真要超了，先想是不是误提交了图片/依赖目录。

### 8. 外链条目点了没反应 / 被当前页接管了 / 反而另开了标签页？

外链必须是普通 `<a href="原始URL">`——**当前页面打开，不带 `target`**。自查三点：① `sections.js` 里的 `url` 是否被误写成 HTML 转义形式（`&amp;`）——那会让链接参数错乱；② `app.js` 里是否新增了全局 click 拦截或 `preventDefault()`（本项目不允许，`tests/run.mjs` 会拦截这种改法）；③ 是否有人给外链补了 `target="_blank"`（v3 起全站不允许，测试同样会红）。

### 9. 首页找不到搜索框了，是不是坏了？

不是。v3 起**移除了搜索框**（连带 `searchSite`、搜索结果视图、`/` 聚焦与 `Esc` 清空、`.search-*` / `.result-*` 样式一并删除）：全站只有 8 个版块 + 1 条公告大框，靠卡片即可直达，搜索属于用不上的复杂度。`tests/run.mjs` 里有「无搜索残留」断言守着，别再把它加回来。

---

## 内容来源与许可

站点的代码（首页、版块、内置工具、测试与文档）为本仓库原创；`pages/` 下的学习内容改编 / 整理自以下开源仓库，已按各自许可署名：

| 内容 | 来源仓库 | 许可 | 本站做法 |
|---|---|---|---|
| 高考数学真题（2022–2026 浙江适用 5 套） | [`deekur/gaokaomath`](https://github.com/deekur/gaokaomath) | CC-BY-4.0 | 原卷 PDF 整页渲染为 WebP，页面页脚署名 |
| 高考物理真题（2022–2026 浙江 1 月 / 6 月选考 10 套） | [`deekur/gaokaophysics`](https://github.com/deekur/gaokaophysics) | CC BY-NC 4.0（**非商业**） | 同上；仅限非商业使用 |
| 物理交互概念笔记（10 个） | [`CasberryIndia/Physics-Notebook`](https://github.com/CasberryIndia/Physics-Notebook) | MIT | 中文翻译、页面改造、移除第三方依赖与追踪，页脚署名 |
| MathJax 3.2.2（公式渲染） | [mathjax/MathJax](https://github.com/mathjax/MathJax) | Apache-2.0 | 原始文件本地存放于 `pages/concepts/assets/mathjax/`，未修改 |

说明：

- 真题与概念页的原始版权归各自来源与原作者所有；本站仅作学习用途整理，不做商业使用。每套真题页脚、每个概念页页脚与 `pages/gaokao/sources.json` 均有来源与许可标注。
- 如需下线某条内容：从 `assets/js/sections.js` 对应版块 `items` 里删掉该条目，并删除 `pages/` 下对应目录/文件（真题同时从 `sources.json` 删一条），跑两套测试后 push 即可。

---

## 已知限制

- **浏览器禁用 localStorage 时**：只有「最近打开」和主题偏好不会持久化（每次刷新回到默认），**版块浏览、外链、站内工具的功能不受影响**——所有存储访问都做了 try/catch 兜底。
- **剪贴板**：内置工具「浏览器功能支持检测」的「复制检测报告」优先用 `navigator.clipboard`；不可用时（含 `file://` 等非安全上下文）自动降级到 `textarea + execCommand('copy')`，功能仍可用。
- **外链依赖外部站点**：两个方案链接分别指向 `https://kuskaya1.github.io/score-query/` 与 `https://kuskaya1.github.io/wordquery/`，能否打开、内容是否更新取决于对应站点；本站不做代理、不做存活检测（零请求原则），链接失效时请更新 `assets/js/sections.js` 里的 `url`。外链在当前页面打开，离开本站后请用浏览器后退返回。
- **公告不折叠**：4 条公告全部直接铺在首页大框里，条数变多时首页会变长——超过 5 条建议把最旧的归档进「关于」页的更新记录。
- **空版块**：语文、化学、地理 3 个版块当前只有占位（`items: []`），页面上的「筹备中」由数据自动得出，加第一条条目后自动变成「N 项」。
- **高考真题是整页图片**：每套卷按原 PDF 逐页渲染成 WebP 嵌入页面（110 DPI，单页约 3–166KB、多数 60–90KB；15 套 177 页合计约 13MB / 12.6 MiB），公式与图形 100% 原样还原，但页面文字不可选中/不可搜索，也无法复制题干。
- **真题与概念页的来源许可**：见下一节《内容来源与许可》——物理真题是 CC BY-NC 4.0（非商业），如将来要把站点用于商业用途，须先下线物理真题与概念页。
- **物理概念页不参与 SPA 状态**：独立页面不写入「最近打开」，没有深色主题（全站浅色），公式渲染依赖 MathJax（主脚本 jsDelivr CDN 优先 + onerror 回退本地 `tex-chtml.js` 1.16MB；23 个 woff 348KB 始终从本地相对路径读取，离线可用）。
- **站内独立页面不走 hash 路由**：点击卡片是浏览器整页跳转（不新开窗口），返回请用页面顶部「← 返回数学/物理版块」或浏览器后退。
- **无第三方数据请求**：字体用系统字体栈、favicon 是内联 data URI，页面自身不发任何第三方数据请求，可离线使用（外链条目除外，那是用户主动点击）。jsDelivr CDN 仅作为 js/css 与概念页 MathJax 主脚本的**加载加速通道**，失败自动回退本地、可完全降级。
- **CDN 被墙时的首访代价**：jsDelivr 不可达时，首页首访每个资源最多多等 4 秒超时才回退本地（首个 JS 失败后写入 24 小时故障记忆，同会话后续资源直接走本地）；概念页 MathJax 无超时逻辑，正文不依赖公式也可读，被墙时公式可能延迟到回退完成后渲染。
- **`file://` 下的能力边界**：页面自身能完整运行（无 ESM、无 `fetch`、无 `import()`、无外部 Worker）；但若浏览器对本地文件的存储/剪贴板策略极严，可能触发上面两条降级路径。
- **没有站内搜索**：v3 起取消，找内容请走首页 8 版块卡片或「关于」页的版块导览。

---

## 上线后验证清单

- [ ] `curl -sI https://kuskaya1.github.io/gongjutong/` 返回 `HTTP/2 200`
- [ ] 打开首页，样式正常（说明加载器的本地回退路径 `assets/css/style.css?v=7` 正确），看到 **8 张版块卡片**，第一张是「关于」、第二张是「工具」（没有「公告」卡）；数学徽标「5 项」、物理「20 项」
- [ ] 首页没有搜索框；按 `/` 不会聚焦任何输入框
- [ ] 首页 hero 下方是居中的**公告大框**，4 条公告的标题与正文直接可读，「前往数学版块 →」能进 `#/s/math`
- [ ] 浏览器控制台无 404 / 无未捕获异常（说明 `assets/js/*.js` 路径正确）
- [ ] Network 面板里资源均来自 `/gongjutong/assets/...`，没有落到域名根 `/assets/...`
- [ ] 点「关于」进 `#/s/about`：站点定位、8 个版块导览（可点跳）、站点信息与更新记录（v4.2 / v4.1 / v4 / v3 / v2，当前版本写 v4.2.0）、GitHub 仓库与在线地址链接都在，点仓库链接在**当前页面**跳转
- [ ] Network 面板确认 CDN 链路：jsDelivr 可达时首页资源先请求 `fastly.jsdelivr.net/...@v4.2/...`；手动改坏 CDN_BASE 或断网后刷新，资源自动落到本机 `/gongjutong/assets/...` 且页面照常渲染
- [ ] 点开「工具」版块：2 条目；点「成绩查询系统方案」在**当前页面**打开且 URL 参数完整（`shareId=…&ext2=copy_link` 不被截断）
- [ ] 点「浏览器功能支持检测」进入 `#/t/browser-support`，检测汇总与 116 项结果正常渲染
- [ ] 点开「数学」版块：5 条「2022 浙江卷 / 2023–2026 新课标 I 卷」；点开任一条 → 独立页面，整页 WebP 图逐页加载、页码导航可用、「← 返回数学版块」能回 `#/s/math`
- [ ] 点开「物理」版块：前 10 条为 2022–2026 浙江 1 月/6 月选考真题（整页图，15–19 页/套），后 10 条为交互概念笔记；点开「抛体运动」→ 中文正文 + 公式渲染 + 拖动滑块画布实时变化，Network 里没有外部请求（全部 `/gongjutong/pages/...`）
- [ ] 点开「英语」版块：1 条外链，链接同上核对（当前页面打开）
- [ ] 点开任意空版块（如语文 / 化学 / 地理）：显示「内容筹备中，敬请期待」+ 返回首页 / 其他版块入口
- [ ] 直接访问 `#/s/notice` 会 toast 提示并回首页（公告已不是版块）
- [ ] 刷新任意 `#/s/tools`、`#/s/about`、`#/s/physics`、`#/t/browser-support` 能直达（验证 hash 路由）
- [ ] 手机/窄屏（390px）下首页（含公告大框）与关于页排版不溢出（响应式）
- [ ] 直接访问 `https://kuskaya1.github.io/gongjutong/index.html` 与带结尾斜杠的 `/gongjutong/` 都能出页
