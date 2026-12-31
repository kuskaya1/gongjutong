/*
 * 工具通 · 应用外壳 v2
 * 职责：主题切换 / hash 路由（#/、#/s/<sectionId>、#/t/<toolId>）/ 首页 8 版块 / 跨版块搜索 /
 *       最近打开 / 版块页与条目渲染 / 工具挂载与清理
 * 数据来源：ToolHub.sections（assets/js/sections.js）与 ToolHub.tools（各工具 register）
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var doc = g.document;

  var THEME_KEY = 'toolhub.theme';
  var RECENT_KEY = 'toolhub.recent.v2';
  var RECENT_MAX = 6;
  var SITE_TITLE = '工具通 · 学习与工具门户';

  var view = null;
  var state = { cleanup: null, route: '', sectionId: null, toolId: null };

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

  /* ---------------- 最近打开（记录版块与工具，最多 RECENT_MAX 条） ---------------- */

  function getRecent() {
    var raw = storeGet(RECENT_KEY);
    if (!raw) return [];
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      var out = [];
      var seen = {};
      for (var i = 0; i < arr.length; i++) {
        var e = arr[i];
        if (!e || typeof e !== 'object') continue;
        var type = e.type === 'section' ? 'section' : (e.type === 'tool' ? 'tool' : '');
        if (!type) continue;
        var id = typeof e.id === 'string' ? e.id : '';
        if (!id) continue;
        // 失效记录（版块/工具已删除）直接丢弃
        if (type === 'section' && !ToolHub.getSection(id)) continue;
        if (type === 'tool' && !ToolHub.getTool(id)) continue;
        var key = type + ':' + id;
        if (seen[key]) continue;
        seen[key] = 1;
        out.push({ type: type, id: id });
      }
      return out.slice(0, RECENT_MAX);
    } catch (e) {
      return [];
    }
  }

  function pushRecent(type, id) {
    var arr = getRecent().filter(function (x) { return !(x.type === type && x.id === id); });
    arr.unshift({ type: type, id: id });
    storeSet(RECENT_KEY, JSON.stringify(arr.slice(0, RECENT_MAX)));
  }

  /* ---------------- 通用小工具 ---------------- */

  function setTitle(name) {
    doc.title = name ? name + ' · 工具通' : SITE_TITLE;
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

  // 版块卡片右下角的条目徽标文案
  function sectionBadge(sec) {
    var n = sec.items ? sec.items.length : 0;
    if (!n) return { text: '筹备中', soon: true };
    if (sec.id === 'notice') return { text: n + ' 条公告', soon: false };
    return { text: n + ' 项', soon: false };
  }

  /* ---------------- 首页 ---------------- */

  function sectionCard(sec) {
    var badge = sectionBadge(sec);
    return u.el('a', {
      class: 'section-card tone-' + sec.tone,
      href: '#/s/' + sec.id,
      'data-section': sec.id
    },
      u.el('span', { class: 'sec-top' },
        u.el('span', { class: 'sec-icon', 'aria-hidden': 'true', text: sec.icon }),
        u.el('span', { class: 'sec-name', text: sec.name })
      ),
      u.el('span', { class: 'sec-desc', text: sec.desc }),
      u.el('span', { class: 'sec-foot' },
        u.el('span', { class: 'sec-badge' + (badge.soon ? ' is-soon' : ''), text: badge.text }),
        u.el('span', { class: 'sec-go', 'aria-hidden': 'true', text: '进入 →' })
      )
    );
  }

  // 搜索结果行：所属版块 + 条目名 + 打开方式
  var KIND_LABEL = { section: '版块', link: '外部链接', tool: '内置工具', notice: '公告' };
  var KIND_HOWTO = { section: '进入版块', link: '新窗口打开', tool: '站内页面', notice: '查看公告' };

  function resultRow(res) {
    // 外链走浏览器默认行为：新窗口打开，不由 SPA 路由接管
    var attrs = {
      class: 'result-link',
      href: res.href,
      target: res.external ? '_blank' : null,
      rel: res.external ? 'noopener noreferrer' : null
    };
    var metaKids = [];
    if (res.type === 'item') metaKids.push(u.el('span', { class: 'badge info', text: res.sectionName }));
    var kindLabel = KIND_LABEL[res.openKind] || '条目';
    // 公告条目的版块名与类型名相同，避免出现两个重复徽标
    if (!(res.type === 'item' && kindLabel === res.sectionName)) {
      metaKids.push(u.el('span', { class: 'badge', text: kindLabel }));
    }
    metaKids.push(u.el('span', { class: 'result-howto', text: (KIND_HOWTO[res.openKind] || '') + (res.external ? ' ↗' : '') }));

    return u.el('li', { class: 'result-item', 'data-kind': res.openKind, 'data-section': res.sectionId },
      u.el('a', attrs,
        u.el('span', { class: 'result-icon', 'aria-hidden': 'true', text: res.sectionIcon }),
        u.el('span', { class: 'result-main' },
          u.el('span', { class: 'result-title', text: res.title }),
          u.el('span', { class: 'result-desc', text: res.desc || '' }),
          u.el('span', { class: 'result-meta' }, metaKids)
        ),
        u.el('span', { class: 'result-go', 'aria-hidden': 'true', text: '→' })
      )
    );
  }

  function renderHome() {
    teardown();
    state.route = 'home';
    state.sectionId = null;
    state.toolId = null;
    setTitle('');
    u.clear(view);

    var home = { query: '' };
    var recentItems = getRecent();
    var totalEntries = 0;
    ToolHub.sections.forEach(function (sec) { totalEntries += sec.items ? sec.items.length : 0; });

    /* ----- 搜索框 ----- */
    var searchInput = u.el('input', {
      type: 'search',
      id: 'search-input',
      class: 'search-input',
      placeholder: '搜索版块与条目：成绩、单词、浏览器、公告…',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      'aria-label': '跨版块搜索内容',
      'aria-controls': 'section-grid'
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
      u.el('h1', {}, '按版块找内容，', u.el('span', { class: 'accent' }, '一站直达')),
      u.el('p', { class: 'hero-sub' },
        '工具通按 8 个版块组织内容：公告、工具、语文、数学、英语、物理、化学、地理。站内工具在你的浏览器本地运行，外部方案在新窗口打开。'),
      searchBox,
      u.el('p', { class: 'search-hint' }, '跨版块搜索名称、描述与关键词；按 / 聚焦搜索框，按 Esc 清空。')
    );

    /* ----- 搜索结果区（搜索时替换版块网格） ----- */
    var resultCount = u.el('span', { class: 'section-count', id: 'search-count', 'aria-live': 'polite' });
    var resultList = u.el('ul', { class: 'result-list', id: 'search-results' });
    var searchEmpty = u.el('div', { class: 'empty', id: 'search-empty', hidden: true },
      u.el('div', { class: 'empty-icon', 'aria-hidden': 'true' }, '🔍'),
      u.el('div', { class: 'empty-title' }, '没有找到匹配的内容'),
      u.el('p', { class: 'empty-text' }, '换个关键词试试，例如「成绩」「单词」「浏览器」「公告」；或清空搜索回到全部 8 个版块。'),
      u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { setQuery(''); searchInput.focus(); }
      }, '清空搜索')
    );
    var searchSection = u.el('section', {
      class: 'home-section', id: 'search-section', 'aria-labelledby': 'search-title', hidden: true
    },
      u.el('div', { class: 'section-head' }, u.el('h2', { id: 'search-title' }, '搜索结果'), resultCount),
      resultList,
      searchEmpty
    );

    /* ----- 8 个版块卡片 ----- */
    var grid = u.el('div', { class: 'section-grid', id: 'section-grid' });
    ToolHub.sections.forEach(function (sec) { grid.appendChild(sectionCard(sec)); });

    var sectionsSection = u.el('section', {
      class: 'home-section', id: 'sections-section', 'aria-labelledby': 'sections-title'
    },
      u.el('div', { class: 'section-head' },
        u.el('h2', { id: 'sections-title' }, '全部版块'),
        u.el('span', { class: 'section-count', id: 'section-count' },
          ToolHub.sections.length + ' 个版块 · ' + totalEntries + ' 条内容')
      ),
      grid
    );

    /* ----- 最近打开 ----- */
    var recentList = u.el('div', { class: 'recent-list', id: 'recent-list' });
    var recentSection = u.el('section', {
      class: 'home-section', id: 'recent-section', 'aria-labelledby': 'recent-title', hidden: true
    },
      u.el('div', { class: 'section-head' }, u.el('h2', { id: 'recent-title' }, '最近打开')),
      recentList
    );

    function recentNode(entry) {
      if (entry.type === 'section') {
        var sec = ToolHub.getSection(entry.id);
        if (!sec) return null;
        return u.el('a', { class: 'recent-item', href: '#/s/' + sec.id, title: sec.name + ' · ' + sec.desc },
          u.el('span', { class: 'recent-icon', 'aria-hidden': 'true', text: sec.icon }),
          u.el('span', { class: 'recent-label', text: sec.name }),
          u.el('span', { class: 'recent-tag', text: '版块' })
        );
      }
      var tool = ToolHub.getTool(entry.id);
      if (!tool) return null;
      return u.el('a', { class: 'recent-item', href: '#/t/' + tool.id, title: tool.name + ' · ' + tool.desc },
        u.el('span', { class: 'recent-icon', 'aria-hidden': 'true', text: tool.icon }),
        u.el('span', { class: 'recent-label', text: tool.name }),
        u.el('span', { class: 'recent-tag', text: '工具' })
      );
    }

    function renderRecent() {
      u.clear(recentList);
      for (var i = 0; i < recentItems.length; i++) {
        var node = recentNode(recentItems[i]);
        if (node) recentList.appendChild(node);
      }
      recentSection.hidden = recentItems.length === 0;
    }

    /* ----- 搜索应用 ----- */
    function apply() {
      var q = home.query.trim();
      var searching = q.length > 0;
      searchBox.classList.toggle('has-value', searching);

      if (!searching) {
        searchSection.hidden = true;
        sectionsSection.hidden = false;
        recentSection.hidden = recentItems.length === 0;
        return;
      }

      var list = ToolHub.searchSite(q);
      sectionsSection.hidden = true;
      recentSection.hidden = true;
      searchSection.hidden = false;
      u.clear(resultList);
      for (var i = 0; i < list.length; i++) resultList.appendChild(resultRow(list[i]));
      resultList.hidden = list.length === 0;
      searchEmpty.hidden = list.length !== 0;
      resultCount.textContent = '找到 ' + list.length + ' 条内容';
    }

    function setQuery(q) {
      home.query = q;
      if (searchInput.value !== q) searchInput.value = q;
      apply();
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

    view.appendChild(hero);
    view.appendChild(searchSection);
    view.appendChild(sectionsSection);
    view.appendChild(recentSection);

    renderRecent();
    apply();

    state.cleanup = function () {
      doc.removeEventListener('keydown', onKeydown);
    };
  }

  /* ---------------- 版块页 ---------------- */

  function entryNode(sec, item) {
    /* 公告卡片 */
    if (item.kind === 'notice') {
      var kids = [
        u.el('div', { class: 'notice-top' },
          u.el('span', { class: 'badge info', text: item.tag || '公告' }),
          u.el('span', { class: 'notice-date', text: item.date || '' })
        ),
        u.el('h3', { class: 'notice-title', text: item.title }),
        u.el('p', { class: 'notice-text', text: item.desc || '' })
      ];
      if (item.route) {
        kids.push(u.el('a', { class: 'notice-link', href: item.route }, item.routeLabel || '查看 →'));
      }
      return u.el('article', { class: 'notice-card', 'data-kind': 'notice', 'data-entry': item.id }, kids);
    }

    /* 内置工具 */
    if (item.kind === 'tool') {
      var tool = ToolHub.getTool(item.toolId);
      return u.el('a', {
        class: 'entry-card entry-tool',
        href: '#/t/' + item.toolId,
        'data-kind': 'tool',
        'data-entry': item.id
      },
        u.el('span', { class: 'entry-icon', 'aria-hidden': 'true', text: tool ? tool.icon : '🧰' }),
        u.el('span', { class: 'entry-main' },
          u.el('span', { class: 'entry-title', text: tool ? tool.name : item.title }),
          u.el('span', { class: 'entry-desc', text: item.desc || (tool ? tool.desc : '') }),
          u.el('span', { class: 'entry-meta' },
            u.el('span', { class: 'badge info', text: '内置工具' }),
            u.el('span', { class: 'badge', text: '站内页面' })
          )
        ),
        u.el('span', { class: 'entry-go', 'aria-hidden': 'true', text: '打开 →' })
      );
    }

    /* 外部链接：URL 原样写入 href（setAttribute），新窗口打开，不被 SPA 路由接管 */
    return u.el('a', {
      class: 'entry-card entry-link',
      href: item.url,
      target: '_blank',
      rel: 'noopener noreferrer',
      'data-kind': 'link',
      'data-entry': item.id,
      'aria-label': item.title + '（外部链接，在新窗口打开）'
    },
      u.el('span', { class: 'entry-icon', 'aria-hidden': 'true', text: '📄' }),
      u.el('span', { class: 'entry-main' },
        u.el('span', { class: 'entry-title', text: item.title }),
        u.el('span', { class: 'entry-desc', text: item.desc || '' }),
        u.el('span', { class: 'entry-meta' },
          u.el('span', { class: 'badge warn', text: '外部链接 ↗' }),
          u.el('span', { class: 'badge', text: '新窗口打开' })
        ),
        u.el('span', { class: 'entry-url', text: item.url })
      ),
      u.el('span', { class: 'entry-go', 'aria-hidden': 'true', text: '前往 ↗' })
    );
  }

  function renderSection(sec) {
    teardown();
    state.route = 'section';
    state.sectionId = sec.id;
    state.toolId = null;
    setTitle(sec.name);
    u.clear(view);
    pushRecent('section', sec.id);

    var items = sec.items || [];
    var page = u.el('article', { class: 'section-page tone-' + sec.tone });

    page.appendChild(u.el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' },
      u.el('a', { href: '#/', text: '首页' }),
      u.el('span', { class: 'sep', 'aria-hidden': 'true' }, '/'),
      u.el('span', { 'aria-current': 'page', text: sec.name })
    ));

    var h1 = u.el('h1', { text: sec.name, tabindex: '-1' });
    var countText = items.length
      ? items.length + (sec.id === 'notice' ? ' 条公告' : ' 项内容')
      : '内容筹备中';
    page.appendChild(u.el('header', { class: 'section-hero' },
      u.el('span', { class: 'sec-icon', 'aria-hidden': 'true', text: sec.icon }),
      u.el('div', { class: 'grow' },
        h1,
        u.el('p', { class: 'section-lead', text: sec.desc }),
        u.el('div', { class: 'section-meta' },
          u.el('span', { class: 'badge' + (items.length ? ' info' : ''), text: countText })
        )
      )
    ));

    if (!items.length) {
      /* 空版块：占位 + 去其他版块入口 */
      var others = ToolHub.sections.filter(function (s) { return s.id !== sec.id; });
      page.appendChild(u.el('div', { class: 'empty', id: 'section-empty' },
        u.el('div', { class: 'empty-icon', 'aria-hidden': 'true' }, sec.icon),
        u.el('div', { class: 'empty-title' }, '内容筹备中，敬请期待'),
        u.el('p', { class: 'empty-text' },
          '「' + sec.name + '」版块的内容正在整理，上线后会出现在这里。先去其他版块看看：'),
        u.el('div', { class: 'chips other-sections', role: 'group', 'aria-label': '其他版块' },
          others.map(function (s) {
            var n = s.items ? s.items.length : 0;
            return u.el('a', {
              class: 'chip',
              href: '#/s/' + s.id,
              'data-section': s.id,
              title: s.name + (n ? ' · ' + n + ' 条内容' : ' · 内容筹备中')
            },
              u.el('span', { 'aria-hidden': 'true', text: s.icon }),
              s.name,
              n ? u.el('span', { class: 'chip-count', text: String(n) }) : null);
          })
        ),
        u.el('div', { class: 'empty-actions mt-12' },
          u.el('a', { class: 'btn primary', href: '#/' }, '返回首页')
        )
      ));
    } else {
      var list = u.el('div', { class: 'entry-list', id: 'entry-list' });
      items.forEach(function (item) { list.appendChild(entryNode(sec, item)); });
      page.appendChild(list);
      page.appendChild(u.el('div', { class: 'row mt-16' }, u.el('a', { class: 'btn', href: '#/' }, '← 返回首页')));
    }

    view.appendChild(page);
    try { g.scrollTo(0, 0); } catch (e) { /* 忽略 */ }
    try { h1.focus({ preventScroll: true }); } catch (e2) { /* 忽略 */ }
  }

  /* ---------------- 工具页 ---------------- */

  function renderTool(tool) {
    teardown();
    state.route = 'tool';
    state.toolId = tool.id;
    state.sectionId = null;
    setTitle(tool.name);
    u.clear(view);

    var catName = ToolHub.categoryName(tool.category);
    var page = u.el('article', { class: 'tool-page' });
    page.appendChild(u.el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' },
      u.el('a', { href: '#/', text: '首页' }),
      u.el('span', { class: 'sep', 'aria-hidden': 'true' }, '/'),
      u.el('a', { href: '#/s/tools', text: '工具' }),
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
    if (!failed) pushRecent('tool', tool.id);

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
    var s = /^#\/s\/([A-Za-z0-9_-]+)\/?$/.exec(h);
    if (s) return { name: 'section', id: s[1] };
    var t = /^#\/t\/([A-Za-z0-9_-]+)\/?$/.exec(h);
    if (t) return { name: 'tool', id: t[1] };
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

  function currentHash() {
    if (state.route === 'section' && state.sectionId) return '#/s/' + state.sectionId;
    if (state.route === 'tool' && state.toolId) return '#/t/' + state.toolId;
    return '#/';
  }

  function route() {
    var r = parseRoute();
    if (r.name === 'skip') {
      // 直接带 #main 打开时视图还没渲染过，先渲染首页再定位
      if (!state.route) renderHome();
      var main = doc.getElementById('main');
      if (main) main.focus();
      replaceHash(currentHash());
      return;
    }
    if (r.name === 'home') { renderHome(); return; }
    if (r.name === 'section') {
      var sec = ToolHub.getSection(r.id);
      if (sec) { renderSection(sec); return; }
      u.toast('未找到版块「' + r.id + '」，已返回首页');
      goHome();
      return;
    }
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
