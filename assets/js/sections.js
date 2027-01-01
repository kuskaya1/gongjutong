/*
 * 工具通 · 全站内容源 v4.2（index.html 在 app.js 之前加载本文件）
 *
 * 三块数据，都挂在 window.ToolHub 上：
 *
 *   ToolHub.notices   首页公告大框逐条直接呈现的公告
 *                     { id, tag, date, title, desc, route?, routeLabel? }
 *                     route 为站内跳转（如 '#/s/tools'），可选；routeLabel 是其文案。
 *
 *   ToolHub.sections  8 个版块，数组顺序 = 首页卡片顺序
 *                     { id, name, icon, tone, desc, layout?, items: [...] }
 *                     tone 取值：indigo / sky / rose / amber / teal / violet / orange / green
 *                     （对应 style.css 的 .tone-* 主题色）
 *                     layout: 'about' 的版块（关于）渲染为站点介绍页，不使用条目卡片列表。
 *
 *   ToolHub.about     关于页内容：站点定位 / 站点信息 / 更新记录 / 相关链接
 *                     （「版块导览」直接由 ToolHub.sections 生成，不重复写一遍）
 *
 *   items 里三种条目（kind）：
 *     kind: 'link'   → 外部链接卡片 { id, title, desc, url }
 *                      URL 原样保存（不写 &amp;），渲染时用 setAttribute 写入 href，
 *                      点击在当前页面打开（不设 target，不新开窗口）。
 *     kind: 'tool'   → 内置工具     { id, toolId, title, desc }（跳到 #/t/<toolId>）
 *     kind: 'page'   → 站内独立页面 { id, title, desc, url, icon? }
 *                      url 是相对 index.html 的静态页面路径（如 'pages/concepts/xxx.html'），
 *                      点击整页跳转（不经 SPA 路由），同样在当前页面打开。
 *
 * 新增一条公告：在 ToolHub.notices 里加一个对象（首页公告大框自动出现）。
 * 新增一个条目：在对应版块的 items 里加一个对象（首页徽标、版块页自动更新）。
 * 新增一个版块：在 ToolHub.sections 里加一个对象（顺序即首页卡片顺序），
 *              并同步 tests/run.mjs 的 SECTION_IDS / SECTION_NAMES 契约。
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub = g.ToolHub || {};

  /* ---------------- 公告（首页居中大框逐条呈现） ---------------- */

  ToolHub.notices = [
    {
      id: 'v4-math-physics',
      tag: '内容上线',
      date: '2026-12-31',
      title: '数学、物理版块上线：近 5 年浙江高考真题与物理互动笔记',
      desc: '「数学」版块收录 2022–2026 年浙江适用的 5 套高考数学真题（2022 浙江卷、2023–2026 新课标 I 卷）；「物理」版块收录 2022–2026 年浙江 10 套选考真题（每年 1 月、6 月各一套）与 10 个中文交互式物理概念笔记（抛体运动、单摆、简谐运动、能量守恒、动量守恒、电场、磁场、天体运动、双缝干涉、牛顿运动定律）。每个条目都是独立页面，真题为整页高清图，概念页带可拖动的实时模拟，点击卡片在当前页面打开。',
      route: '#/s/math',
      routeLabel: '前往数学版块 →'
    },
    {
      id: 'v3-revamp',
      tag: '站点更新',
      date: '2026-12-31',
      title: 'v3 改版上线：公告独立成大框，新增「关于」页',
      desc: '首页改为「导航头 + 公告大框 + 8 个版块卡片」：公告不再占用版块卡片位，而是放在标题下方的居中大框里逐条直接呈现，不点开也能读完；原公告卡片的位置换成「关于」页，站点定位、版块导览、更新记录与相关链接都在那里。首页不再设搜索框，所有外部链接改为在当前页面打开。'
    },
    {
      id: 'tools-entry-online',
      tag: '栏目上线',
      date: '2026-12-31',
      title: '工具栏目上线「成绩查询系统方案」',
      desc: '「工具」版块收录外部方案《成绩查询系统方案》，点击卡片在当前页面打开；同版块保留内置工具「浏览器功能支持检测」，可随时复查当前浏览器的特性支持情况。',
      route: '#/s/tools',
      routeLabel: '前往工具版块 →'
    },
    {
      id: 'english-entry-online',
      tag: '栏目上线',
      date: '2026-12-31',
      title: '英语栏目上线「静态单词查询网页实施方案」',
      desc: '「英语」版块收录外部方案《静态单词查询网页实施方案》，面向零构建、纯静态的单词查询页面，点击卡片在当前页面打开。语文、化学、地理 3 个版块已预留位置，内容筹备中，敬请期待。',
      route: '#/s/english',
      routeLabel: '前往英语版块 →'
    }
  ];

  /* ---------------- 8 个版块 ---------------- */

  ToolHub.sections = [
    /* ---------------- 1. 关于 ---------------- */
    {
      id: 'about',
      name: '关于',
      icon: 'ℹ️',
      tone: 'amber',
      layout: 'about',
      desc: '站点定位、版块导览、更新记录与相关链接',
      items: []
    },

    /* ---------------- 2. 工具 ---------------- */
    {
      id: 'tools',
      name: '工具',
      icon: '🧰',
      tone: 'indigo',
      desc: '实用工具与方案：站内工具即开即用，外部方案当前页打开',
      items: [
        {
          id: 'score-query-scheme',
          kind: 'link',
          title: '成绩查询系统方案',
          desc: '外部方案文档：成绩查询系统的页面结构与实现思路，点击在当前页面打开。',
          url: 'https://kuskaya1.github.io/score-query/'
        },
        {
          id: 'browser-support',
          kind: 'tool',
          toolId: 'browser-support',
          title: '浏览器功能支持检测',
          desc: '逐项检测当前浏览器对 JavaScript 语法、Web API、CSS 特性与媒体格式的支持情况，并给出环境信息与可复制报告。'
        }
      ]
    },

    /* ---------------- 3. 语文 ---------------- */
    {
      id: 'chinese',
      name: '语文',
      icon: '📖',
      tone: 'rose',
      desc: '语文学习资料、阅读与写作辅助内容',
      items: []
    },

    /* ---------------- 4. 数学 ---------------- */
    {
      id: 'math',
      name: '数学',
      icon: '📐',
      tone: 'sky',
      desc: '近 5 年浙江适用的高考数学真题（2022–2026）',
      items: [
        {
          id: 'math-2022-zhejiang',
          kind: 'page',
          icon: '📝',
          title: '2022 年浙江卷 · 数学',
          desc: '2022 年浙江省高考数学真题原卷，整页高清图共 2 页。',
          url: 'pages/gaokao/math/2022-zhejiang/index.html'
        },
        {
          id: 'math-2023-xinkao1',
          kind: 'page',
          icon: '📝',
          title: '2023 年新课标 I 卷 · 数学',
          desc: '2023 年新课标 I 卷（浙江适用）高考数学真题原卷，整页高清图共 2 页。',
          url: 'pages/gaokao/math/2023-xinkao1/index.html'
        },
        {
          id: 'math-2024-xinkao1',
          kind: 'page',
          icon: '📝',
          title: '2024 年新课标 I 卷 · 数学',
          desc: '2024 年新课标 I 卷（浙江适用）高考数学真题原卷，整页高清图共 2 页。',
          url: 'pages/gaokao/math/2024-xinkao1/index.html'
        },
        {
          id: 'math-2025-xinkao1',
          kind: 'page',
          icon: '📝',
          title: '2025 年新课标 I 卷 · 数学',
          desc: '2025 年新课标 I 卷（浙江适用）高考数学真题原卷，整页高清图共 2 页。',
          url: 'pages/gaokao/math/2025-xinkao1/index.html'
        },
        {
          id: 'math-2026-xinkao1',
          kind: 'page',
          icon: '📝',
          title: '2026 年新课标 I 卷 · 数学',
          desc: '2026 年新课标 I 卷（浙江适用）高考数学真题原卷，整页高清图共 3 页。',
          url: 'pages/gaokao/math/2026-xinkao1/index.html'
        }
      ]
    },

    /* ---------------- 5. 英语 ---------------- */
    {
      id: 'english',
      name: '英语',
      icon: '🔤',
      tone: 'teal',
      desc: '英语单词、语法与学习方案',
      items: [
        {
          id: 'word-query-scheme',
          kind: 'link',
          title: '静态单词查询网页实施方案',
          desc: '外部方案文档：零构建、纯静态的单词查询网页实现方案，点击在当前页面打开。',
          url: 'https://kuskaya1.github.io/wordquery/'
        }
      ]
    },

    /* ---------------- 6. 物理 ---------------- */
    {
      id: 'physics',
      name: '物理',
      icon: '⚛️',
      tone: 'violet',
      desc: '近 5 年浙江物理选考真题（2022–2026）与 10 个交互式物理概念笔记',
      items: [
        {
          id: 'physics-2022-zhejiang-jan',
          kind: 'page',
          icon: '📄',
          title: '2022 年浙江 1 月选考 · 物理',
          desc: '2022 年浙江省 1 月选考物理真题原卷，整页高清图共 15 页。',
          url: 'pages/gaokao/physics/2022-zhejiang-jan/index.html'
        },
        {
          id: 'physics-2022-zhejiang-jun',
          kind: 'page',
          icon: '📄',
          title: '2022 年浙江 6 月选考 · 物理',
          desc: '2022 年浙江省 6 月选考物理真题原卷，整页高清图共 18 页。',
          url: 'pages/gaokao/physics/2022-zhejiang-jun/index.html'
        },
        {
          id: 'physics-2023-zhejiang-jan',
          kind: 'page',
          icon: '📄',
          title: '2023 年浙江 1 月选考 · 物理',
          desc: '2023 年浙江省 1 月选考物理真题原卷，整页高清图共 18 页。',
          url: 'pages/gaokao/physics/2023-zhejiang-jan/index.html'
        },
        {
          id: 'physics-2023-zhejiang-jun',
          kind: 'page',
          icon: '📄',
          title: '2023 年浙江 6 月选考 · 物理',
          desc: '2023 年浙江省 6 月选考物理真题原卷，整页高清图共 15 页。',
          url: 'pages/gaokao/physics/2023-zhejiang-jun/index.html'
        },
        {
          id: 'physics-2024-zhejiang-jan',
          kind: 'page',
          icon: '📄',
          title: '2024 年浙江 1 月选考 · 物理',
          desc: '2024 年浙江省 1 月选考物理真题原卷，整页高清图共 17 页。',
          url: 'pages/gaokao/physics/2024-zhejiang-jan/index.html'
        },
        {
          id: 'physics-2024-zhejiang-jun',
          kind: 'page',
          icon: '📄',
          title: '2024 年浙江 6 月选考 · 物理',
          desc: '2024 年浙江省 6 月选考物理真题原卷，整页高清图共 15 页。',
          url: 'pages/gaokao/physics/2024-zhejiang-jun/index.html'
        },
        {
          id: 'physics-2025-zhejiang-jan',
          kind: 'page',
          icon: '📄',
          title: '2025 年浙江 1 月选考 · 物理',
          desc: '2025 年浙江省 1 月选考物理真题原卷，整页高清图共 19 页。',
          url: 'pages/gaokao/physics/2025-zhejiang-jan/index.html'
        },
        {
          id: 'physics-2025-zhejiang-jun',
          kind: 'page',
          icon: '📄',
          title: '2025 年浙江 6 月选考 · 物理',
          desc: '2025 年浙江省 6 月选考物理真题原卷，整页高清图共 15 页。',
          url: 'pages/gaokao/physics/2025-zhejiang-jun/index.html'
        },
        {
          id: 'physics-2026-zhejiang-jan',
          kind: 'page',
          icon: '📄',
          title: '2026 年浙江 1 月选考 · 物理',
          desc: '2026 年浙江省 1 月选考物理真题原卷，整页高清图共 18 页。',
          url: 'pages/gaokao/physics/2026-zhejiang-jan/index.html'
        },
        {
          id: 'physics-2026-zhejiang-jun',
          kind: 'page',
          icon: '📄',
          title: '2026 年浙江 6 月选考 · 物理',
          desc: '2026 年浙江省 6 月选考物理真题原卷，整页高清图共 16 页。',
          url: 'pages/gaokao/physics/2026-zhejiang-jun/index.html'
        },
        {
          id: 'projectile-motion',
          kind: 'page',
          icon: '🎛️',
          title: '抛体运动',
          desc: '自由落体的物体如何划出抛物线，空气阻力又怎样改变这条轨迹。',
          url: 'pages/concepts/projectile-motion.html'
        },
        {
          id: 'newtons-laws-of-motion',
          kind: 'page',
          icon: '🎛️',
          title: '牛顿运动定律',
          desc: '三条基本定律，界定物体运动状态与作用在它上面的力之间的关系。',
          url: 'pages/concepts/newtons-laws-of-motion.html'
        },
        {
          id: 'simple-pendulum',
          kind: 'page',
          icon: '🎛️',
          title: '单摆',
          desc: '周期运动、简谐振动与能量守恒的一个经久不衰的示范。',
          url: 'pages/concepts/simple-pendulum.html'
        },
        {
          id: 'simple-oscillations',
          kind: 'page',
          icon: '🎛️',
          title: '简谐运动',
          desc: '对回复力、微分方程与能量守恒的一次严谨探索。',
          url: 'pages/concepts/simple-oscillations.html'
        },
        {
          id: 'conservation-of-energy',
          kind: 'page',
          icon: '🎛️',
          title: '能量守恒',
          desc: '能量只能从一种形式转化为另一种形式，孤立系统的总能量保持不变。',
          url: 'pages/concepts/conservation-of-energy.html'
        },
        {
          id: 'conservation-of-momentum',
          kind: 'page',
          icon: '🎛️',
          title: '动量守恒',
          desc: '无外力作用的封闭系统中，碰撞与爆炸前后总动量严格保持不变。',
          url: 'pages/concepts/conservation-of-momentum.html'
        },
        {
          id: 'electric-fields',
          kind: 'page',
          icon: '🎛️',
          title: '电场',
          desc: '把支配带电粒子之间相互作用的看不见的力，变成看得见的画面。',
          url: 'pages/concepts/electric-fields.html'
        },
        {
          id: 'magnetic-fields',
          kind: 'page',
          icon: '🎛️',
          title: '磁场',
          desc: '引导带电粒子运动、构成电磁学基础的看不见的力。',
          url: 'pages/concepts/magnetic-fields.html'
        },
        {
          id: 'orbital-mechanics',
          kind: 'page',
          icon: '🎛️',
          title: '天体运动与轨道',
          desc: '开普勒定律与牛顿万有引力支配的天体之舞。',
          url: 'pages/concepts/orbital-mechanics.html'
        },
        {
          id: 'double-slit-experiment',
          kind: 'page',
          icon: '🎛️',
          title: '双缝干涉',
          desc: '揭示量子力学最核心处波粒二象性的实验。',
          url: 'pages/concepts/double-slit-experiment.html'
        }
      ]
    },

    /* ---------------- 7. 化学 ---------------- */
    {
      id: 'chemistry',
      name: '化学',
      icon: '🧪',
      tone: 'green',
      desc: '化学方程式、实验与知识点整理',
      items: []
    },

    /* ---------------- 8. 地理 ---------------- */
    {
      id: 'geography',
      name: '地理',
      icon: '🌍',
      tone: 'orange',
      desc: '地理图表、区域与常识内容',
      items: []
    }
  ];

  /* ---------------- 关于页内容（#/s/about） ---------------- */

  ToolHub.about = {
    version: '4.2.0',
    versionLabel: 'v4.2',
    updated: '2027-01-01',
    intro: [
      '工具通（ToolHub）是一个纯前端的学习与工具门户：把常用小工具、各学科的学习资料与实施方案按版块整理在一处，打开就能用，不需要注册、不需要安装。',
      '整站的所有功能与计算都在你的浏览器本地完成——没有后端服务器、没有账号体系、不做任何访问统计与追踪；页面自身默认没有第三方请求，jsDelivr CDN 仅作为静态资源加速通道，加载失败自动回退仓库内本地文件，可完全降级。'
    ],
    highlights: [
      { icon: '🔒', title: '数据不出本机', text: '检测与计算全部在浏览器里跑，不上传、不落库；主题与「最近打开」只存在本机 localStorage。' },
      { icon: '📦', title: '零构建纯静态', text: '纯 HTML + CSS + JavaScript，没有 npm、没有打包、没有构建产物，仓库里的源文件就是线上跑的代码。' },
      { icon: '🌗', title: '浅色 / 深色主题', text: '默认跟随系统偏好，也可以手动切换；选择只保存在当前浏览器，换设备不带走。' },
      { icon: '🧭', title: '版块持续补充', text: '数学、物理版块已上线近 5 年浙江高考真题与交互式物理笔记；语文、化学、地理 3 个版块已预留位置，内容筹备中。' }
    ],
    info: [
      { k: '当前版本', v: 'v4.2.0（2027-01-01 更新）' },
      { k: '技术形态', v: '零构建纯静态 · 无 npm / 无打包 / 无构建产物' },
      { k: '外部依赖', v: '默认无第三方请求依赖：jsDelivr CDN（fastly.jsdelivr.net）仅作 js/css 与概念页 MathJax 主脚本的加载加速，失败或超时自动回退本地同源文件、可完全降级；MathJax 3.2.2（Apache-2.0）与 woff 字体始终本地内置，无在线字体' },
      { k: '主题', v: '浅色 / 深色双主题，全部由 CSS 变量驱动' },
      { k: '托管', v: 'GitHub Pages（GitHub Actions 推送即发布）' },
      { k: '本地存储', v: '仅 localStorage：主题偏好（toolhub.theme）与「最近打开」（toolhub.recent.v2，最多 6 条）' }
    ],
    links: [
      {
        label: 'GitHub 仓库',
        icon: '🐙',
        url: 'https://github.com/kuskaya1/gongjutong',
        desc: '源代码、提交记录与部署工作流（当前页面打开）'
      },
      {
        label: '在线地址',
        icon: '🌐',
        url: 'https://kuskaya1.github.io/gongjutong/',
        desc: '当前线上版本，GitHub Pages 托管（当前页面打开）'
      }
    ],
    changelog: [
      {
        version: 'v4.2',
        date: '2027-01-01',
        text: '首页 js/css 与物理概念页 MathJax 主脚本改为 jsDelivr CDN 优先加载：失败或 4 秒超时自动回退本地同源文件，且任一 CDN 资源失败后写入 24 小时故障记忆（期间直接走本地不再试 CDN）；真题页、概念页字体与其余资源保持本地不变。站点对外承诺由「无 CDN、无外部请求」调整为「默认无第三方请求依赖——CDN 仅作加速通道，且可完全降级为本地，离线与 file:// 双击使用不受影响」。'
      },
      {
        version: 'v4.1',
        date: '2026-12-31',
        text: '站内页面（真题与物理概念页）的卡片与内置工具、外链卡片做视觉区分：左侧主题色指示条、更明显的图标底色、主题色「打开 →」与 hover 边框；卡片键盘焦点轮廓改用版块主题色并保持圆角。关于页文案与版本标识同步为 v4.1。'
      },
      {
        version: 'v4',
        date: '2026-12-31',
        text: '数学、物理版块上线：接入 2022–2026 年浙江适用的 15 套高考真题（数学 5 套、物理 10 套，整页 WebP 独立页面）与 10 个中文交互式物理概念笔记；版块条目新增「站内页面」类型。'
      },
      {
        version: 'v3',
        date: '2026-12-31',
        text: '公告改为首页居中的大框直接呈现；新增「关于」页替代原公告卡片位置；取消搜索框；所有外部链接改为当前页面打开。'
      },
      {
        version: 'v2',
        date: '2026-12-31',
        text: '首页从单一工具列表改为 8 大版块门户结构；站内只保留「浏览器功能支持检测」，其余 16 个小工具与 vendor 算法库全部删除。'
      }
    ]
  };

  /* ---------------- 索引与统计 ---------------- */

  var byId = {};
  for (var i = 0; i < ToolHub.sections.length; i++) byId[ToolHub.sections[i].id] = ToolHub.sections[i];

  ToolHub.getSection = function (id) {
    return Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null;
  };

  // 版块条目总数（不含公告——公告在 ToolHub.notices 里）
  ToolHub.countEntries = function (section) {
    return section && section.items ? section.items.length : 0;
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
