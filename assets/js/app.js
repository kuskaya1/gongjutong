/*
 * 工具通 · 应用外壳 v3
 * 职责：主题切换 / hash 路由（#/、#/s/<sectionId>、#/t/<toolId>）/ 首页（hero + 公告大框 + 8 版块卡片）/
 *       最近打开 / 版块页（含「关于」页）与条目渲染 / 工具挂载与清理
 * 数据来源：ToolHub.notices / ToolHub.sections / ToolHub.about（assets/js/sections.js）
 *          与 ToolHub.tools（各工具 register）
 * 说明：全站没有搜索框，也没有全局 click 拦截——外链是普通 <a>，在当前页面由浏览器默认行为打开。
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
        // 失效记录（版块/工具已删除，如 v2 的 notice 版块）直接丢弃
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

  function breadcrumb(items) {
    var kids = [];
    items.forEach(function (it, i) {
      if (i > 0) kids.push(u.el('span', { class: 'sep', 'aria-hidden': 'true' }, '/'));
      if (it.href) kids.push(u.el('a', { href: it.href, text: it.text }));
      else kids.push(u.el('span', { 'aria-current': 'page', text: it.text }));
    });
    return u.el('nav', { class: 'breadcrumb', 'aria-label': '面包屑' }, kids);
  }

  // 版块卡片右下角的徽标文案
  function sectionBadge(sec) {
    if (sec.layout === 'about') return { text: '关于本站', soon: false };
    var n = sec.items ? sec.items.length : 0;
    if (!n) return { text: '筹备中', soon: true };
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

  // 单条公告（首页公告大框内逐条直接呈现，不折叠、不跳转也能读完）
  function noticeItem(n) {
    var kids = [
      u.el('div', { class: 'notice-top' },
        u.el('span', { class: 'badge info', text: n.tag || '公告' }),
        u.el('time', { class: 'notice-date', datetime: n.date || null, text: n.date || '' })
      ),
      u.el('h3', { class: 'notice-title', text: n.title }),
      u.el('p', { class: 'notice-text', text: n.desc || '' })
    ];
    if (n.route) kids.push(u.el('a', { class: 'notice-link', href: n.route }, n.routeLabel || '查看 →'));
    return u.el('li', { class: 'notice-item', 'data-notice': n.id }, kids);
  }

  // 首页公告大框：居中、独立于 8 张版块卡片，直接列出全部公告
  function noticeBoard() {
    var list = ToolHub.notices || [];
    if (!list.length) return null;
    var latest = '';
    for (var i = 0; i < list.length; i++) {
      var d = String(list[i].date || '');
      if (d > latest) latest = d;
    }
    return u.el('section', {
      class: 'notice-board tone-amber',
      id: 'notice-board',
      'aria-labelledby': 'notice-board-title'
    },
      u.el('header', { class: 'notice-board-head' },
        u.el('h2', { class: 'notice-board-title', id: 'notice-board-title' },
          u.el('span', { 'aria-hidden': 'true', text: '📣' }),
          '公告'
        ),
        u.el('span', {
          class: 'notice-board-meta',
          text: '最新更新 ' + (latest || '—') + ' · 共 ' + list.length + ' 条'
        })
      ),
      u.el('ul', { class: 'notice-list', id: 'notice-list' }, list.map(noticeItem))
    );
  }

  function renderHome() {
    teardown();
    state.route = 'home';
    state.sectionId = null;
    state.toolId = null;
    setTitle('');
    u.clear(view);

    var recentItems = getRecent();
    var totalEntries = 0;
    ToolHub.sections.forEach(function (sec) { totalEntries += sec.items ? sec.items.length : 0; });
    var noticeCount = (ToolHub.notices || []).length;

    var hero = u.el('section', { class: 'hero' },
      u.el('span', { class: 'hero-badge' }, '纯前端 · 零依赖 · 数据不上传'),
      u.el('h1', {}, '按版块找内容，', u.el('span', { class: 'accent' }, '一站直达')),
      u.el('p', { class: 'hero-sub' },
        '工具通按 8 个版块组织内容：关于、工具、语文、数学、英语、物理、化学、地理。站内工具在你的浏览器本地运行，外部方案在当前页面打开。')
    );

    /* ----- 公告大框（居中，独立于版块卡片） ----- */
    var board = noticeBoard();

    /* ----- 8 个版块卡片 ----- */
    var grid = u.el('div', { class: 'section-grid', id: 'section-grid' },
      ToolHub.sections.map(sectionCard));

    var sectionsSection = u.el('section', {
      class: 'home-section', id: 'sections-section', 'aria-labelledby': 'sections-title'
    },
      u.el('div', { class: 'section-head' },
        u.el('h2', { id: 'sections-title' }, '全部版块'),
        u.el('span', { class: 'section-count', id: 'section-count' },
          ToolHub.sections.length + ' 个版块 · ' + totalEntries + ' 条内容' +
          (noticeCount ? ' · ' + noticeCount + ' 条公告' : ''))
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

    view.appendChild(hero);
    if (board) view.appendChild(board);
    view.appendChild(sectionsSection);
    view.appendChild(recentSection);
    renderRecent();
  }

  /* ---------------- 关于页（#/s/about） ---------------- */

  function aboutBlock(id, icon, title, kids) {
    return u.el('section', { class: 'panel about-block', id: id },
      u.el('h2', { class: 'about-h' },
        u.el('span', { class: 'about-h-icon', 'aria-hidden': 'true', text: icon }),
        title
      ),
      kids
    );
  }

  function aboutContent() {
    var about = ToolHub.about || {};
    var wrap = u.el('div', { class: 'about-page', id: 'about-page' });

    /* ① 站点定位 */
    var introKids = (about.intro || []).map(function (p) {
      return u.el('p', { class: 'about-p', text: p });
    });
    if (about.highlights && about.highlights.length) {
      introKids.push(u.el('ul', { class: 'about-highlights' }, about.highlights.map(function (h) {
        return u.el('li', { class: 'about-hl' },
          u.el('div', { class: 'about-hl-title' },
            u.el('span', { 'aria-hidden': 'true', text: h.icon || '·' }),
            u.el('span', { text: h.title })
          ),
          u.el('p', { class: 'about-hl-text', text: h.text })
        );
      })));
    }
    wrap.appendChild(aboutBlock('about-intro', '🎯', '站点定位', introKids));

    /* ② 版块导览（由 ToolHub.sections 生成，不重复维护） */
    var guide = u.el('ul', { class: 'guide-list', id: 'about-guide' }, ToolHub.sections.map(function (s) {
      var current = s.id === 'about';
      var inner = [
        u.el('span', { class: 'guide-icon tone-' + s.tone, 'aria-hidden': 'true', text: s.icon }),
        u.el('span', { class: 'guide-main' },
          u.el('span', { class: 'guide-name', text: current ? s.name + '（当前页）' : s.name }),
          u.el('span', { class: 'guide-desc', text: s.desc })
        )
      ];
      if (current) {
        return u.el('li', { class: 'guide-cell' },
          u.el('span', { class: 'guide-item is-current', 'aria-current': 'page', 'data-section': s.id }, inner));
      }
      return u.el('li', { class: 'guide-cell' },
        u.el('a', { class: 'guide-item', href: '#/s/' + s.id, 'data-section': s.id, title: '前往「' + s.name + '」版块' }, inner));
    }));
    wrap.appendChild(aboutBlock('about-guide', '🧭', '版块导览', [
      u.el('p', { class: 'about-p' }, '全站 8 个版块，点任意一项可直接前往：'),
      guide
    ]));

    /* ③ 站点信息与更新记录 */
    var infoKids = [
      u.el('dl', { class: 'kv about-info' }, (about.info || []).map(function (row) {
        return [u.el('dt', { text: row.k }), u.el('dd', { text: row.v })];
      }))
    ];
    if (about.changelog && about.changelog.length) {
      infoKids.push(u.el('h3', { class: 'about-sub' }, '更新记录'));
      infoKids.push(u.el('ol', { class: 'changelog', id: 'about-changelog' }, about.changelog.map(function (c) {
        return u.el('li', { class: 'changelog-item' },
          u.el('span', { class: 'changelog-ver', text: c.version }),
          u.el('span', { class: 'changelog-date', text: c.date }),
          u.el('span', { class: 'changelog-text', text: c.text })
        );
      })));
    }
    wrap.appendChild(aboutBlock('about-info', '📋', '站点信息与更新记录', infoKids));

    /* ④ 相关链接（当前页面打开，不设 target） */
    var linkKids = [
      u.el('p', { class: 'about-p' }, '以下链接均在当前页面打开：'),
      u.el('div', { class: 'about-links', id: 'about-links' }, (about.links || []).map(function (l) {
        return u.el('a', { class: 'about-link', href: l.url, 'data-link': l.label },
          u.el('span', { class: 'about-link-icon', 'aria-hidden': 'true', text: l.icon || '🔗' }),
          u.el('span', { class: 'about-link-main' },
            u.el('span', { class: 'about-link-label', text: l.label }),
            u.el('span', { class: 'about-link-url', text: l.url }),
            l.desc ? u.el('span', { class: 'about-link-desc', text: l.desc }) : null
          ),
          u.el('span', { class: 'about-link-go', 'aria-hidden': 'true', text: '前往 ↗' })
        );
      }))
    ];
    wrap.appendChild(aboutBlock('about-links', '🔗', '相关链接', linkKids));

    return wrap;
  }

  /* ---------------- 版块页 ---------------- */

  function entryNode(sec, item) {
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

    /* 站内独立页面（pages/ 下的静态 HTML）：相对路径原样写入 href，点击整页跳转，不经 SPA 路由 */
    if (item.kind === 'page') {
      return u.el('a', {
        class: 'entry-card entry-page',
        href: item.url,
        'data-kind': 'page',
        'data-entry': item.id,
        'aria-label': item.title + '（站内页面，在当前页面打开）'
      },
        u.el('span', { class: 'entry-icon', 'aria-hidden': 'true', text: item.icon || '📘' }),
        u.el('span', { class: 'entry-main' },
          u.el('span', { class: 'entry-title', text: item.title }),
          u.el('span', { class: 'entry-desc', text: item.desc || '' }),
          u.el('span', { class: 'entry-meta' },
            u.el('span', { class: 'badge info', text: '站内页面' }),
            u.el('span', { class: 'badge', text: '当前页打开' })
          )
        ),
        u.el('span', { class: 'entry-go', 'aria-hidden': 'true', text: '打开 →' })
      );
    }

    /* 外部链接：URL 原样写入 href（setAttribute），不设 target —— 点击在当前页面打开，不由 SPA 路由接管 */
    return u.el('a', {
      class: 'entry-card entry-link',
      href: item.url,
      'data-kind': 'link',
      'data-entry': item.id,
      'aria-label': item.title + '（外部链接，在当前页面打开）'
    },
      u.el('span', { class: 'entry-icon', 'aria-hidden': 'true', text: '📄' }),
      u.el('span', { class: 'entry-main' },
        u.el('span', { class: 'entry-title', text: item.title }),
        u.el('span', { class: 'entry-desc', text: item.desc || '' }),
        u.el('span', { class: 'entry-meta' },
          u.el('span', { class: 'badge warn', text: '外部链接 ↗' }),
          u.el('span', { class: 'badge', text: '当前页打开' })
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
    var isAbout = sec.layout === 'about';
    var page = u.el('article', { class: 'section-page tone-' + sec.tone });

    page.appendChild(breadcrumb([{ href: '#/', text: '首页' }, { text: sec.name }]));

    var h1 = u.el('h1', { text: sec.name, tabindex: '-1' });
    var countText = isAbout ? '站点介绍' : (items.length ? items.length + ' 项内容' : '内容筹备中');
    page.appendChild(u.el('header', { class: 'section-hero' },
      u.el('span', { class: 'sec-icon', 'aria-hidden': 'true', text: sec.icon }),
      u.el('div', { class: 'grow' },
        h1,
        u.el('p', { class: 'section-lead', text: sec.desc }),
        u.el('div', { class: 'section-meta' },
          u.el('span', { class: 'badge' + (isAbout || items.length ? ' info' : ''), text: countText })
        )
      )
    ));

    if (isAbout) {
      page.appendChild(aboutContent());
      page.appendChild(u.el('div', { class: 'row mt-16' }, u.el('a', { class: 'btn', href: '#/' }, '← 返回首页')));
    } else if (!items.length) {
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
              title: s.name + (s.layout === 'about' ? ' · 站点介绍' : (n ? ' · ' + n + ' 条内容' : ' · 内容筹备中'))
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
      var list = u.el('div', { class: 'entry-list', id: 'entry-list' },
        items.map(function (item) { return entryNode(sec, item); }));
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
    page.appendChild(breadcrumb([
      { href: '#/', text: '首页' },
      { href: '#/s/tools', text: '工具' },
      { text: tool.name }
    ]));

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
