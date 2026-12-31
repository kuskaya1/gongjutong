/*
 * 工具通 · 应用外壳：主题切换 / hash 路由 / 首页渲染 / 搜索筛选 / 最近使用 / 工具挂载与清理
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var doc = g.document;

  var THEME_KEY = 'toolhub.theme';
  var RECENT_KEY = 'toolhub.recent';
  var RECENT_MAX = 6;

  var view = null;
  var state = { cleanup: null, route: '', toolId: null };

  /* ---------------- 存储（localStorage 不可用时静默降级） ---------------- */

  function storeGet(key) {
    try { return g.localStorage.getItem(key); } catch (e) { return null; }
  }

  function storeSet(key, value) {
    try { g.localStorage.setItem(key, value); } catch (e) { /* 忽略：隐私模式等 */ }
  }

  /* ---------------- 主题 ---------------- */

  function currentTheme() {
    return doc.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    doc.documentElement.setAttribute('data-theme', theme);
    var btn = doc.getElementById('theme-toggle');
    if (btn) {
      var label = theme === 'dark' ? '切换到浅色模式' : '切换到深色模式';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    }
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0f16' : '#4f46e5');
  }

  function initTheme() {
    applyTheme(currentTheme());
    var btn = doc.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = currentTheme() === 'dark' ? 'light' : 'dark';
        storeSet(THEME_KEY, next);
        applyTheme(next);
      });
    }
    // 用户未手动选择时，跟随系统主题变化
    if (typeof g.matchMedia === 'function') {
      var mq = g.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function (ev) {
        var saved = storeGet(THEME_KEY);
        if (saved === 'dark' || saved === 'light') return;
        applyTheme(ev.matches ? 'dark' : 'light');
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---------------- 最近使用 ---------------- */

  function getRecent() {
    var raw = storeGet(RECENT_KEY);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var out = [];
      for (var i = 0; i < arr.length; i++) {
        if (typeof arr[i] === 'string' && ToolHub.getTool(arr[i]) && out.indexOf(arr[i]) < 0) out.push(arr[i]);
      }
      return out.slice(0, RECENT_MAX);
    } catch (e) {
      return [];
    }
  }

  function pushRecent(id) {
    var arr = getRecent().filter(function (x) { return x !== id; });
    arr.unshift(id);
    storeSet(RECENT_KEY, JSON.stringify(arr.slice(0, RECENT_MAX)));
  }

  /* ---------------- 工具函数 ---------------- */

  function setTitle(name) {
    doc.title = name ? name + ' · 工具通' : '工具通 · 在线工具箱';
  }

  function teardown() {
    if (state.cleanup) {
      var fn = state.cleanup;
      state.cleanup = null;
      try { fn(); } catch (e) { /* 清理失败不阻塞切换 */ }
    }
  }

  function searchSvg() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'search-icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    var circle = doc.createElementNS(NS, 'circle');
    circle.setAttribute('cx', '11');
    circle.setAttribute('cy', '11');
    circle.setAttribute('r', '7');
    var line = doc.createElementNS(NS, 'path');
    line.setAttribute('d', 'M20 20l-3.7-3.7');
    svg.appendChild(circle);
    svg.appendChild(line);
    return svg;
  }

  function toolCard(tool) {
    return u.el('a', { class: 'tool-card', href: '#/t/' + tool.id },
      u.el('div', { class: 'tool-card-head' },
        u.el('span', { class: 'tool-icon', 'aria-hidden': 'true', text: tool.icon }),
        u.el('span', { class: 'tool-card-cat', text: ToolHub.categoryName(tool.category) })
      ),
      u.el('h3', { class: 'tool-card-name', text: tool.name }),
      u.el('p', { class: 'tool-card-desc', text: tool.desc })
    );
  }

  /* ---------------- 首页 ---------------- */

  function renderHome() {
    teardown();
    state.route = 'home';
    state.toolId = null;
    setTitle('');
    u.clear(view);

    var home = { query: '', cat: 'all' };

    var searchInput = u.el('input', {
      type: 'search',
      id: 'search-input',
      class: 'search-input',
      placeholder: '搜索工具：二维码、Base64、贷款、颜色…',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      'aria-label': '搜索工具',
      'aria-controls': 'tool-grid'
    });
    var searchClear = u.el('button', {
      type: 'button', class: 'search-clear', 'aria-label': '清空搜索', title: '清空搜索'
    }, '✕');
    var searchBox = u.el('div', { class: 'search-box' },
      searchSvg(), searchInput,
      u.el('kbd', { class: 'search-kbd', 'aria-hidden': 'true' }, '/'),
      searchClear
    );

    var hero = u.el('section', { class: 'hero' },
      u.el('span', { class: 'hero-badge' }, '纯前端 · 零依赖 · 数据不上传'),
      u.el('h1', {}, '在线工具箱，', u.el('span', { class: 'accent' }, '开箱即用')),
      u.el('p', { class: 'hero-sub' },
        '工具通收录 ' + ToolHub.tools.length + ' 个常用工具：文本处理、编码转换、生成器、计算与颜色、浏览器检测。全部在你的浏览器本地运行，输入内容不会上传到任何服务器。'),
      searchBox,
      u.el('p', { class: 'search-hint' }, '输入关键词实时筛选；按 / 聚焦搜索框，按 Esc 清空。')
    );

    var recentList = u.el('div', { class: 'recent-list', id: 'recent-list' });
    var recentSection = u.el('section', { class: 'home-section', 'aria-labelledby': 'recent-title', hidden: true },
      u.el('div', { class: 'section-head' }, u.el('h2', { id: 'recent-title' }, '最近使用')),
      recentList
    );

    var chipsWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '按分类筛选工具' });
    var countEl = u.el('span', { class: 'section-count', id: 'tool-count', 'aria-live': 'polite' });
    var grid = u.el('div', { class: 'tool-grid', id: 'tool-grid' });

    function setQuery(q) {
      home.query = q;
      if (searchInput.value !== q) searchInput.value = q;
      apply();
    }

    var emptyEl = u.el('div', { class: 'empty', hidden: true },
      u.el('div', { class: 'empty-icon', 'aria-hidden': 'true' }, '🔍'),
      u.el('div', { class: 'empty-title' }, '没有找到匹配的工具'),
      u.el('p', { class: 'empty-text' }, '换个关键词试试，或清空搜索查看全部 ' + ToolHub.tools.length + ' 个工具。'),
      u.el('button', { type: 'button', class: 'btn', onclick: function () { setQuery(''); if (home.cat !== 'all' && !ToolHub.searchTools('', home.cat).length) { home.cat = 'all'; apply(); } searchInput.focus(); } }, '清空搜索')
    );

    // 分类 chips
    var chipEls = [];
    function addChip(cat, label, count) {
      var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', dataset: { cat: cat } },
        label, u.el('span', { class: 'chip-count', text: String(count) }));
      chip.addEventListener('click', function () {
        home.cat = cat;
        apply();
      });
      chipEls.push(chip);
      return chip;
    }
    chipsWrap.appendChild(addChip('all', '全部', ToolHub.tools.length));
    ToolHub.categories.forEach(function (c) {
      chipsWrap.appendChild(addChip(c.id, c.name, ToolHub.toolsByCategory(c.id).length));
    });

    function apply() {
      var q = home.query.trim();
      var list = ToolHub.searchTools(q, home.cat);
      chipEls.forEach(function (chip) {
        chip.setAttribute('aria-pressed', chip.dataset.cat === home.cat ? 'true' : 'false');
      });
      u.clear(grid);
      for (var i = 0; i < list.length; i++) grid.appendChild(toolCard(list[i]));
      grid.hidden = list.length === 0;
      emptyEl.hidden = list.length !== 0;
      countEl.textContent = q || home.cat !== 'all'
        ? '找到 ' + list.length + ' 个工具'
        : '共 ' + list.length + ' 个工具';
      searchBox.classList.toggle('has-value', q.length > 0);
    }

    searchInput.addEventListener('input', function () {
      home.query = searchInput.value;
      apply();
    });
    searchClear.addEventListener('click', function () {
      setQuery('');
      searchInput.focus();
    });

    function onKeydown(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      } else if (e.key === 'Escape' && doc.activeElement === searchInput) {
        if (searchInput.value) setQuery('');
        else searchInput.blur();
      }
    }
    doc.addEventListener('keydown', onKeydown);

    function renderRecent() {
      var ids = getRecent();
      u.clear(recentList);
      recentSection.hidden = ids.length === 0;
      ids.forEach(function (id) {
        var t = ToolHub.getTool(id);
        if (!t) return;
        recentList.appendChild(u.el('a', { class: 'recent-item', href: '#/t/' + t.id, title: t.desc },
          u.el('span', { class: 'recent-icon', 'aria-hidden': 'true', text: t.icon }),
          u.el('span', { text: t.name })
        ));
      });
    }

    view.appendChild(hero);
    view.appendChild(recentSection);
    view.appendChild(u.el('section', { class: 'home-section', 'aria-labelledby': 'all-tools-title' },
      u.el('div', { class: 'section-head' },
        u.el('h2', { id: 'all-tools-title' }, '全部工具'),
        countEl
      ),
      chipsWrap,
      grid,
      emptyEl
    ));

    renderRecent();
    apply();

    state.cleanup = function () {
      doc.removeEventListener('keydown', onKeydown);
    };
  }

  /* ---------------- 工具页 ---------------- */

  function renderTool(tool) {
    teardown();
    state.route = 'tool';
    state.toolId = tool.id;
    setTitle(tool.name);
    u.clear(view);

    var catName = ToolHub.categoryName(tool.category);
    var page = u.el('article', { class: 'tool-page' });
    page.appendChild(u.el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' },
      u.el('a', { href: '#/', text: '首页' }),
      u.el('span', { class: 'sep', 'aria-hidden': 'true' }, '/'),
      u.el('span', { text: catName }),
      u.el('span', { class: 'sep', 'aria-hidden': 'true' }, '/'),
      u.el('span', { 'aria-current': 'page', text: tool.name })
    ));

    var h1 = u.el('h1', { text: tool.name, tabindex: '-1' });
    var head = u.el('header', { class: 'tool-head' },
      u.el('span', { class: 'tool-icon', 'aria-hidden': 'true', text: tool.icon }),
      u.el('div', { class: 'grow' },
        h1,
        u.el('p', { class: 'tool-desc', text: tool.desc }),
        u.el('div', { class: 'tool-cat' }, u.el('span', { class: 'badge info', text: catName }))
      )
    );
    var workspace = u.el('div', { class: 'tool-workspace' });
    page.appendChild(head);
    page.appendChild(workspace);
    view.appendChild(page);

    var cleanup = null;
    var failed = false;
    try {
      cleanup = tool.mount(workspace);
    } catch (err) {
      failed = true;
      u.clear(workspace);
      workspace.appendChild(u.el('div', { class: 'msg err load-error', role: 'alert' },
        '工具加载出错：' + (err && err.message ? err.message : String(err)) + '。请刷新页面重试。'));
    }
    state.cleanup = typeof cleanup === 'function' ? cleanup : null;
    if (!failed) pushRecent(tool.id);

    var related = ToolHub.toolsByCategory(tool.category).filter(function (t) { return t.id !== tool.id; }).slice(0, 4);
    if (related.length) {
      page.appendChild(u.el('section', { class: 'related', 'aria-labelledby': 'related-title' },
        u.el('h2', { id: 'related-title' }, '同类工具'),
        u.el('div', { class: 'related-list' }, related.map(function (t) {
          return u.el('a', { class: 'related-item', href: '#/t/' + t.id },
            u.el('span', { 'aria-hidden': 'true', text: t.icon }),
            u.el('span', { text: t.name })
          );
        }))
      ));
    }

    try { g.scrollTo(0, 0); } catch (e) { /* 忽略 */ }
    try { h1.focus({ preventScroll: true }); } catch (e2) { /* 忽略 */ }
  }

  /* ---------------- 路由 ---------------- */

  function parseRoute() {
    var h = g.location.hash || '';
    if (h === '' || h === '#' || h === '#/') return { name: 'home' };
    if (h === '#main') return { name: 'skip' };
    var m = /^#\/t\/([A-Za-z0-9_-]+)\/?$/.exec(h);
    if (m) return { name: 'tool', id: m[1] };
    return { name: 'unknown' };
  }

  function replaceHash(hash) {
    try {
      g.history.replaceState(null, '', hash);
    } catch (e) {
      /* 某些 file:// 环境可能限制，忽略 */
    }
  }

  function goHome() {
    if (g.location.hash === '#/' || g.location.hash === '') renderHome();
    else g.location.hash = '#/';
  }

  function route() {
    var r = parseRoute();
    if (r.name === 'skip') {
      var main = doc.getElementById('main');
      if (main) main.focus();
      replaceHash(state.route === 'tool' && state.toolId ? '#/t/' + state.toolId : '#/');
      return;
    }
    if (r.name === 'home') { renderHome(); return; }
    if (r.name === 'tool') {
      var tool = ToolHub.getTool(r.id);
      if (tool) { renderTool(tool); return; }
      u.toast('未找到工具「' + r.id + '」，已返回首页');
      goHome();
      return;
    }
    u.toast('页面不存在，已返回首页');
    goHome();
  }

  /* ---------------- 启动 ---------------- */

  function init() {
    view = doc.getElementById('view');
    if (!view) return;
    initTheme();
    g.addEventListener('hashchange', route);
    route();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();

})(typeof globalThis !== 'undefined' ? globalThis : window);
