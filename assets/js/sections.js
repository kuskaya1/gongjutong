/*
 * 工具通 · 全站内容源 v3（index.html 在 app.js 之前加载本文件）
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
 *   items 里两种条目（kind）：
 *     kind: 'link'   → 外部链接卡片 { id, title, desc, url }
 *                      URL 原样保存（不写 &amp;），渲染时用 setAttribute 写入 href，
 *                      点击在当前页面打开（不设 target，不新开窗口）。
 *     kind: 'tool'   → 内置工具     { id, toolId, title, desc }（跳到 #/t/<toolId>）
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
      desc: '「英语」版块收录外部方案《静态单词查询网页实施方案》，面向零构建、纯静态的单词查询页面，点击卡片在当前页面打开。语文、数学、物理、化学、地理 5 个版块已预留位置，内容筹备中，敬请期待。',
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
          url: 'https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link'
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
      desc: '数学公式、练习与解题思路',
      items: []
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
          url: 'https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link'
        }
      ]
    },

    /* ---------------- 6. 物理 ---------------- */
    {
      id: 'physics',
      name: '物理',
      icon: '⚛️',
      tone: 'violet',
      desc: '物理概念、实验与习题解析',
      items: []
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
    version: '3.0.0',
    versionLabel: 'v3',
    updated: '2026-12-31',
    intro: [
      '工具通（ToolHub）是一个纯前端的学习与工具门户：把常用小工具、各学科的学习资料与实施方案按版块整理在一处，打开就能用，不需要注册、不需要安装。',
      '整站的所有功能与计算都在你的浏览器本地完成——没有后端服务器、没有账号体系、不做任何访问统计与追踪，页面自身也不向任何第三方发请求。'
    ],
    highlights: [
      { icon: '🔒', title: '数据不出本机', text: '检测与计算全部在浏览器里跑，不上传、不落库；主题与「最近打开」只存在本机 localStorage。' },
      { icon: '📦', title: '零构建纯静态', text: '纯 HTML + CSS + JavaScript，没有 npm、没有打包、没有构建产物，仓库里的源文件就是线上跑的代码。' },
      { icon: '🌗', title: '浅色 / 深色主题', text: '默认跟随系统偏好，也可以手动切换；选择只保存在当前浏览器，换设备不带走。' },
      { icon: '🧭', title: '版块持续补充', text: '语文、数学、物理、化学、地理 5 个版块已预留位置，内容筹备中；上线后会直接出现在版块页。' }
    ],
    info: [
      { k: '当前版本', v: 'v3.0.0（2026-12-31 更新）' },
      { k: '技术形态', v: '零构建纯静态 · 无 npm / 无打包 / 无构建产物' },
      { k: '外部依赖', v: '无 CDN、无第三方库、无外部字体，favicon 为内联 data URI' },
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
