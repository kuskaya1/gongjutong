/*
 * 工具通 · 版块与条目数据（全站唯一内容源）
 *
 * 数据结构：
 *   ToolHub.sections = [
 *     { id, name, icon, tone, desc, keywords: string[], items: [...] }
 *   ]
 *
 *   tone 取值：indigo / sky / rose / amber / teal / violet / orange / green（对应 style.css 的 .tone-* 主题色）
 *
 *   items 里三种条目（kind）：
 *     kind: 'notice' → 公告卡片 { id, tag, date, title, desc, keywords, route?, routeLabel? }
 *     kind: 'link'   → 外链卡片 { id, title, desc, url, keywords }（新窗口打开，URL 原样保存，不做 HTML 转义）
 *     kind: 'tool'   → 内置工具 { id, toolId, title, desc, keywords }（跳到 #/t/<toolId>）
 *
 * 新增一条内容：在对应版块的 items 数组里加一条对象即可（首页徽标、搜索、版块页自动更新）。
 * 新增一个版块：在数组里加一个对象，并在 index.html 的版块说明里同步——顺序即首页卡片顺序。
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub = g.ToolHub || {};

  ToolHub.sections = [
    /* ---------------- 1. 公告 ---------------- */
    {
      id: 'notice',
      name: '公告',
      icon: '📣',
      tone: 'amber',
      desc: '站点改版、栏目上线与内容更新记录',
      keywords: ['公告', '通知', '更新', '更新日志', '改版', '上线', 'notice', 'changelog'],
      items: [
        {
          id: 'v2-launch',
          kind: 'notice',
          tag: '站点更新',
          date: '2026-12-31',
          title: 'v2 结构改版上线：首页改为 8 大版块',
          desc: '首页从单一工具列表改为 8 个版块入口：公告、工具、语文、数学、英语、物理、化学、地理。原有的文本、编码、生成器、计算类小工具已下线，站内只保留「浏览器功能支持检测」；后续内容按版块持续补充。',
          keywords: ['改版', 'v2', '版块', '首页', '结构', '公告']
        },
        {
          id: 'tools-entry-online',
          kind: 'notice',
          tag: '栏目上线',
          date: '2026-12-31',
          title: '工具栏目上线「成绩查询系统方案」',
          desc: '「工具」版块收录外部方案《成绩查询系统方案》，点击卡片在新窗口打开；同版块保留内置工具「浏览器功能支持检测」，可随时复查当前浏览器的特性支持情况。',
          keywords: ['工具', '成绩查询', '成绩', '方案', '栏目', '上线', '公告'],
          route: '#/s/tools',
          routeLabel: '前往工具版块 →'
        },
        {
          id: 'english-entry-online',
          kind: 'notice',
          tag: '栏目上线',
          date: '2026-12-31',
          title: '英语栏目上线「静态单词查询网页实施方案」',
          desc: '「英语」版块收录外部方案《静态单词查询网页实施方案》，面向零构建、纯静态的单词查询页面。语文、数学、物理、化学、地理 5 个版块已预留位置，内容筹备中，敬请期待。',
          keywords: ['英语', '单词', '单词查询', '静态', '方案', '栏目', '上线', '公告'],
          route: '#/s/english',
          routeLabel: '前往英语版块 →'
        }
      ]
    },

    /* ---------------- 2. 工具 ---------------- */
    {
      id: 'tools',
      name: '工具',
      icon: '🧰',
      tone: 'indigo',
      desc: '实用工具与方案：站内工具即开即用，外部方案新窗口打开',
      keywords: ['工具', '工具集', '方案', '实用', '网站工具', 'tools'],
      items: [
        {
          id: 'score-query-scheme',
          kind: 'link',
          title: '成绩查询系统方案',
          desc: '外部方案文档：成绩查询系统的页面结构与实现思路，点击在新窗口打开。',
          url: 'https://workbuddy.link/p/k1FWbA93LiWgVspj2Kh43C?shareId=bfdb1679-f616-4842-932f-3d5fbf8d023a&ext2=copy_link',
          keywords: ['成绩', '成绩查询', '查询', '系统', '方案', '外部']
        },
        {
          id: 'browser-support',
          kind: 'tool',
          toolId: 'browser-support',
          title: '浏览器功能支持检测',
          desc: '逐项检测当前浏览器对 JavaScript 语法、Web API、CSS 特性与媒体格式的支持情况，并给出环境信息与可复制报告。',
          keywords: ['浏览器', '支持', '检测', '特性', '兼容性', 'browser', 'support', 'feature']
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
      keywords: ['语文', '阅读', '写作', '汉字', '古诗'],
      items: []
    },

    /* ---------------- 4. 数学 ---------------- */
    {
      id: 'math',
      name: '数学',
      icon: '📐',
      tone: 'sky',
      desc: '数学公式、练习与解题思路',
      keywords: ['数学', '公式', '练习', '解题', '几何'],
      items: []
    },

    /* ---------------- 5. 英语 ---------------- */
    {
      id: 'english',
      name: '英语',
      icon: '🔤',
      tone: 'teal',
      desc: '英语单词、语法与学习方案',
      keywords: ['英语', '英文', '单词', 'english'],
      items: [
        {
          id: 'word-query-scheme',
          kind: 'link',
          title: '静态单词查询网页实施方案',
          desc: '外部方案文档：零构建、纯静态的单词查询网页实现方案，点击在新窗口打开。',
          url: 'https://workbuddy.link/p/qY4p0vyFyT8oOuQnTvhpEl?shareId=cb776a80-2765-4cc8-acbc-aa7a12599448&ext2=copy_link',
          keywords: ['英语', '英文', '单词', '单词查询', '查询', '静态', '方案', '外部', 'word', 'english']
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
      keywords: ['物理', '力学', '电学', '光学', '实验'],
      items: []
    },

    /* ---------------- 7. 化学 ---------------- */
    {
      id: 'chemistry',
      name: '化学',
      icon: '🧪',
      tone: 'green',
      desc: '化学方程式、实验与知识点整理',
      keywords: ['化学', '方程式', '实验', '元素', '反应'],
      items: []
    },

    /* ---------------- 8. 地理 ---------------- */
    {
      id: 'geography',
      name: '地理',
      icon: '🌍',
      tone: 'orange',
      desc: '地理图表、区域与常识内容',
      keywords: ['地理', '地图', '区域', '气候', '地形'],
      items: []
    }
  ];

  /* ---------------- 索引与查询 ---------------- */

  var byId = {};
  for (var i = 0; i < ToolHub.sections.length; i++) byId[ToolHub.sections[i].id] = ToolHub.sections[i];

  ToolHub.getSection = function (id) {
    return Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null;
  };

  // 版块条目总数
  ToolHub.countEntries = function (section) {
    return section && section.items ? section.items.length : 0;
  };

  function norm(s) {
    return String(s === null || s === undefined ? '' : s).toLowerCase();
  }

  function matchAll(hay, tokens) {
    for (var k = 0; k < tokens.length; k++) {
      if (hay.indexOf(tokens[k]) < 0) return false;
    }
    return true;
  }

  /*
   * 跨版块搜索：空格分词，所有词都要命中（AND）。
   * 匹配范围：
   *   版块 → name / desc / keywords（命中结果为版块本身）
   *   条目 → title / desc / keywords / tag + 所属版块名 +（内置工具）注册表里的 name / desc / keywords
   * 返回扁平结果数组（按版块定义顺序、版块在前条目在后）：
   *   { type:'section'|'item', openKind:'section'|'link'|'tool'|'notice',
   *     sectionId, sectionName, sectionIcon, title, desc, href, external }
   */
  ToolHub.searchSite = function (query) {
    var q = norm(query).replace(/^\s+|\s+$/g, '');
    if (!q) return [];
    var tokens = q.split(/\s+/);
    var out = [];

    for (var s = 0; s < ToolHub.sections.length; s++) {
      var sec = ToolHub.sections[s];
      var secHay = norm([sec.name, sec.desc, (sec.keywords || []).join(' ')].join(' '));
      var items = sec.items || [];

      if (matchAll(secHay, tokens)) {
        out.push({
          type: 'section',
          openKind: 'section',
          sectionId: sec.id,
          sectionName: sec.name,
          sectionIcon: sec.icon,
          title: sec.name,
          desc: sec.desc,
          href: '#/s/' + sec.id,
          external: false
        });
      }

      for (var m = 0; m < items.length; m++) {
        var item = items[m];
        var tool = item.kind === 'tool' ? ToolHub.getTool(item.toolId) : null;
        var parts = [item.title, item.desc, (item.keywords || []).join(' '), item.tag || '', sec.name];
        if (tool) parts.push(tool.name, tool.desc, (tool.keywords || []).join(' '));
        var hay = norm(parts.join(' '));
        if (!matchAll(hay, tokens)) continue;

        var openKind = item.kind; // 'link' | 'tool' | 'notice'
        var href = openKind === 'link' ? item.url
          : (openKind === 'tool' ? '#/t/' + item.toolId : '#/s/' + sec.id);
        out.push({
          type: 'item',
          openKind: openKind,
          sectionId: sec.id,
          sectionName: sec.name,
          sectionIcon: sec.icon,
          title: openKind === 'tool' && tool ? tool.name : item.title,
          desc: item.desc || (tool ? tool.desc : ''),
          href: href,
          external: openKind === 'link'
        });
      }
    }
    return out;
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
