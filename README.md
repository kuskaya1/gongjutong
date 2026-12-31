# 工具通（gongjutong）

一个**零构建、纯静态**的在线工具集合站：纯 HTML + CSS + JavaScript，没有 npm、没有打包、没有构建产物，仓库里的源文件就是线上跑的代码。

**在线访问：<https://kuskaya1.github.io/gongjutong/>**

---

## 目录结构

```
gongjutong/
├── index.html                  # 唯一入口页（首页 + 工具容器），按固定顺序静态引入全部脚本
├── assets/
│   ├── css/
│   │   └── style.css           # 全站样式
│   └── js/
│       ├── registry.js         # 建立 window.ToolHub 全局命名空间 + 工具注册表
│       ├── utils.js            # 公共工具函数（挂在 ToolHub.util 上）
│       ├── vendor/             # 第三方算法的本地实现（自带，不走 CDN）
│       │   ├── bytes.js
│       │   ├── md5.js
│       │   ├── sha.js
│       │   └── qrcode.js
│       ├── tools/
│       │   └── <id>.js         # 每个工具一个文件（当前 17 个），一工具一次 register
│       └── app.js              # 启动、哈希路由 #/t/<id>、渲染、搜索、最近使用
├── tests/                      # 纯前端断言脚本（不影响上线）
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Pages 自动部署工作流
├── .nojekyll                   # 空文件：告诉 GitHub Pages 不要跑 Jekyll
└── README.md
```

> 站点是「仓库根目录 = 站点根目录」。仓库里除上面这些之外不要放别的东西——凡是进仓库的文件，下次部署都会原样发到线上。

`index.html` 里脚本的加载顺序是**有依赖的、不能乱**：

```
registry.js → utils.js → vendor/{bytes,md5,sha,qrcode}.js → tools/*.js → app.js
```

工具脚本在加载时就要调 `ToolHub.register()` / 取 `ToolHub.util`，所以必须排在 `registry.js` 之后；`app.js` 要等所有工具注册完才能渲染首页卡片，所以必须排最后。

---

## 本地预览

三种方式，任选其一：

**① 直接双击 `index.html`**（`file://` 协议）

本项目全是普通 `<script defer>` 静态脚本（**无 ES module、无 `fetch()`、无 CDN 依赖**；favicon 是内联 data URI、字体用系统字体栈），所以 `file://` 下能完整运行，双击即可看效果，且不会产生任何额外网络请求。

唯一的注意事项：日后若引入 `<script type="module">`、`import()` 或 `fetch()`，`file://` 会因同源策略被浏览器拦截而白屏，那时必须改用下面两种方式。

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

## 如何新增一个工具

三步，全程不碰任何构建配置：

### 第 1 步：在 `assets/js/tools/` 新建 `<id>.js`

文件名即工具 id（**kebab-case**，小写短横线，如 `word-count.js`）。骨架：

```js
/* assets/js/tools/word-count.js —— 字数统计 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;              // 公共工具函数

  ToolHub.register({
    id: 'word-count',                // 必须与文件名同名
    name: '字数统计',
    icon: '📝',
    category: 'text',               // text | codec | generator | calc | browser
    keywords: ['字数', 'word', 'count'],
    desc: '统计文本的字数、行数与阅读时长',
    mount: function (root) {
      // root 是本工具专属的工作区容器，只操作它，不要满页面 querySelector
      root.innerHTML =
        '<textarea class="wc-input" placeholder="在此粘贴文本"></textarea>' +
        '<p class="wc-result">0 字</p>';

      var input = root.querySelector('.wc-input');
      var out = root.querySelector('.wc-result');

      function onInput() {
        out.textContent = input.value.length + ' 字';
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

- **`id` 必须与文件名同名**。它同时是 `#/t/<id>` 路由段和「最近使用」记录的 key，写不一致会导致卡片点不开。
- **`category` 只能取五个枚举值之一**：`text` / `codec` / `generator` / `calc` / `browser`。写别的值首页分组会把工具漏掉。
- **`mount(root)` 里只操作传入的 `root`**，不要用 `document.querySelector` 全局查找——工具切换时容器会重建。
- 用到 `setInterval`、`window` 级监听、`ResizeObserver` 之类的，**务必在返回的 `cleanup` 里清掉**；否则反复切换工具会累积泄漏（app.js 在卸载时会调用它）。
- 全部代码包在 IIFE 里、走 `window.ToolHub` 命名空间，**不污染全局、不用 ES module**。
- 脚本是 `defer` 顺序执行的，所以顶层代码不要假设 DOM 已就绪——碰 DOM 的活都放到 `mount` 里。
- 工具内**不引 CDN、不发网络请求**，保证离线可用。

### 第 2 步：在 `index.html` 的 tools 段追加一行 `<script>`

```html
<script defer src="./assets/js/tools/word-count.js"></script>
```

位置要求：接在 `tools/` 那批脚本的末尾，**在 `vendor/*.js` 之后、`app.js` 之前**。前面那段的顺序依赖见「目录结构」一节的说明——放错位置会报 `ToolHub is not defined` 或首页少卡片。

装好即自动生效，**不需要改任何其他文件**：

| 能力 | 由谁自动接管 |
|---|---|
| 首页工具卡片（图标/名称/描述/分类分组） | `app.js` 读注册表渲染 |
| 搜索（匹配 `name` / `keywords` / `desc` / `id` / 分类名） | `app.js` |
| 直达路由 `#/t/word-count` | `app.js` 哈希路由 |
| 「最近使用」记录 | `app.js` + localStorage |

> 若工具里有纯逻辑函数想被 `tests/` 覆盖，按现有测试的写法在 `tests/` 里补一个断言脚本即可（不影响上线）。

### 第 3 步：本地验证 → 提交

刷新本地预览页，确认：首页出现了新工具卡片、能点开、交互正常；直接访问 `#/t/word-count` 也能命中（验证路由）；搜索框里输入关键词能搜到（验证 `keywords`）。有 `tests/` 脚本的一并跑一下。然后：

```bash
git add assets/js/tools/word-count.js index.html   # 新工具文件 + index.html 里新增的那行 script
git commit -m "feat(tools): 新增字数统计"
git push origin main
```

推送后无需任何额外操作，工作流会自动发布上线（见下一节）。**上线大约 1–3 分钟**，别急着刷。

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
<link rel="stylesheet" href="./assets/css/style.css">                  <!-- ✅ 正确 -->
<script defer src="./assets/js/app.js"></script>                        <!-- ✅ 正确 -->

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

GitHub Pages 走 CDN，静态资源有约 10 分钟量级缓存。应急办法是给引用加版本查询串（`style.css?v=2`），或者等缓存过期；重大改版则更新版本号最稳妥。同一地址下，浏览器强制刷新（Ctrl/Cmd + Shift + R）也可以先排除本地缓存。

### 6. `.nojekyll` 有什么用？为什么工作流要开 `include-hidden-files`？

`.nojekyll` 只对「从分支发布」的旧模式有意义——它阻止 GitHub 用 Jekyll 处理站点（Jekyll 会忽略下划线开头的文件和目录）。走 Actions 发布时不跑 Jekyll，所以它即使丢了站点也正常；但保留它可以让仓库在两种发布模式间切换时行为一致，成本为零。

代价是：`upload-pages-artifact` 从 v4 起默认丢弃所有点开头的文件，必须显式 `include-hidden-files: 'true'` 才能保住 `.nojekyll`。**注意这也意味着仓库根下任何隐藏文件都会被打包上线**——本仓库只应有 `.nojekyll`，任何情况下都不要把 `.env`、密钥文件放进仓库。

### 7. 上传产物有大小限制吗

有。Pages 官方建议站点 **< 1 GB**（硬上限 10 GB），单文件进 git 不超过 100 MB。纯静态工具站正常在几百 KB 量级，离上限很远；真要超了，先想是不是误提交了图片/依赖目录。

---

## 已知限制

- **浏览器禁用 localStorage 时**：只有「最近使用」和主题偏好不会持久化（每次刷新回到默认），**工具本身的功能不受影响**——所有存储访问都做了 try/catch 兜底。
- **剪贴板**：优先用 `navigator.clipboard`；不可用时（含 `file://` 等非安全上下文）自动降级到 `textarea + execCommand('copy')`，功能仍可用。
- **哈希/编码类工具**：MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 均为纯 JS 实现，**不依赖 `crypto.subtle`**，因此在 `file://`、非 HTTPS 环境同样能算。代价是超大文件（几十 MB 以上）会比原生实现慢，属预期。
- **无外部请求**：字体用系统字体栈、favicon 是内联 data URI，页面不发任何第三方请求，可离线使用；也因此**不需要联网也能用全部工具**。
- **`file://` 下的能力边界**：页面自身能完整运行（无 ESM、无 `fetch`、无 `import()`、无外部 Worker）；但若浏览器对本地文件的存储/剪贴板策略极严，可能触发上面两条降级路径。

---

## 上线后验证清单

- [ ] `curl -sI https://kuskaya1.github.io/gongjutong/` 返回 `HTTP/2 200`
- [ ] 打开首页，样式正常（说明 `assets/css/style.css` 路径正确）
- [ ] 浏览器控制台无 404 / 无未捕获异常（说明 `assets/js/*.js` 路径正确）
- [ ] Network 面板里资源均来自 `/gongjutong/assets/...`，没有落到域名根 `/assets/...`
- [ ] 随便点开 1–2 个工具，交互可用
- [ ] 手机/窄屏下排版不溢出（响应式）
- [ ] 直接访问 `https://kuskaya1.github.io/gongjutong/index.html` 与带结尾斜杠的 `/gongjutong/` 都能出页
