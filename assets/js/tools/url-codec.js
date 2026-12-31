/*
 * 工具通 · URL 编解码
 * encodeURIComponent / decodeURIComponent / encodeURI / decodeURI 四种模式，非法百分号编码报错，附查询参数解析表
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;

  var MODES = [
    { id: 'encodeURIComponent', label: 'encodeURIComponent', note: '编码参数值：编码 & = ? / # 等所有保留字符（最常用）' },
    { id: 'decodeURIComponent', label: 'decodeURIComponent', note: '解码参数值：还原 %XX 与 UTF-8 字节序列' },
    { id: 'encodeURI', label: 'encodeURI', note: '编码完整 URL：保留 : / ? # & = 等 URL 结构字符' },
    { id: 'decodeURI', label: 'decodeURI', note: '解码完整 URL：不还原被保留的结构字符' }
  ];

  function badPercentIndex(str) {
    var m = /%(?![0-9A-Fa-f]{2})/.exec(str);
    return m ? m.index : -1;
  }

  function tryDecode(mode, text) {
    try {
      return { ok: true, value: g[mode](text) };
    } catch (e) {
      var idx = badPercentIndex(text);
      var msg;
      if (idx >= 0) {
        msg = '解码失败：第 ' + (idx + 1) + ' 个字符处是无效的百分号编码（单独的 % 或后面不是两位十六进制数字）';
      } else {
        msg = '解码失败：包含不完整的 UTF-8 字节序列（例如 %E4%B8 被截断），或 %XX 组合不是合法的 UTF-8';
      }
      return { ok: false, message: msg };
    }
  }

  function safeDecodeComponent(s) {
    var plusFixed = s.replace(/\+/g, ' ');
    try {
      return { ok: true, value: decodeURIComponent(plusFixed) };
    } catch (e) {
      return { ok: false, value: null };
    }
  }

  // 解析查询参数（纯函数，供 UI 与测试使用）
  function parseQuery(input) {
    var s = String(input === null || input === undefined ? '' : input).trim();
    if (s === '') return null;
    var hadQueryMark = false;
    var looksLikeUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
    if (looksLikeUrl) {
      var q = s.indexOf('?');
      if (q < 0) return null;
      s = s.slice(q + 1);
      var hash = s.indexOf('#');
      if (hash >= 0) s = s.slice(0, hash);
      hadQueryMark = true;
    } else {
      if (s.charAt(0) === '?') { s = s.slice(1); hadQueryMark = true; }
      var h2 = s.indexOf('#');
      if (h2 >= 0 && s.indexOf('=') > h2) s = s.slice(0, h2);
    }
    if (s === '') return null;
    // 没有 ? / = / & 的普通文本不当作查询串；带 ? 的（如 ?flag）视为无值参数
    if (!hadQueryMark && s.indexOf('=') < 0 && s.indexOf('&') < 0) return null;
    var parts = s.split('&');
    var rows = [];
    for (var i = 0; i < parts.length && rows.length < 200; i++) {
      var part = parts[i];
      if (part === '') continue;
      var eq = part.indexOf('=');
      var rawKey = eq >= 0 ? part.slice(0, eq) : part;
      var rawVal = eq >= 0 ? part.slice(eq + 1) : '';
      var dk = safeDecodeComponent(rawKey);
      var dv = safeDecodeComponent(rawVal);
      rows.push({
        raw: part,
        key: dk.ok ? dk.value : rawKey,
        value: dv.ok ? dv.value : rawVal,
        keyOk: dk.ok,
        valueOk: dv.ok
      });
    }
    return rows;
  }

  var urlCodec = { parseQuery: parseQuery };

  ToolHub.register({
    id: 'url-codec',
    name: 'URL 编解码',
    icon: '🔗',
    category: 'codec',
    keywords: ['url', 'uri', '编码', '解码', 'encodeURIComponent', 'decodeURIComponent', '百分号', 'query', '查询参数'],
    desc: 'encodeURIComponent / decodeURIComponent / encodeURI / decodeURI 四种模式，并附带查询参数解析表。',
    mount: function (root) {
      var mode = 'encodeURIComponent';

      var chipsWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '编码模式' });
      var chipEls = {};
      MODES.forEach(function (m) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, m.label);
        chip.addEventListener('click', function () { mode = m.id; update(); });
        chipEls[m.id] = chip;
        chipsWrap.appendChild(chip);
      });
      var modeNote = u.el('div', { class: 'hint mt-8' });

      var input = u.el('textarea', {
        class: 'textarea code tall', id: 'url-input', spellcheck: 'false',
        placeholder: '输入要编码的文本或要解码的 URL / 查询字符串…'
      });
      var errorEl = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var out = u.el('pre', { class: 'out tall break-all', 'data-placeholder': '转换结果会显示在这里' });
      var statsEl = u.el('div', { class: 'hint mt-8' });

      var queryEmpty = u.el('div', { class: 'msg' }, '输入包含 ? 或 & 的查询字符串（如 ?a=1&b=hello%20world）或完整 URL 时，会自动解析为参数表。');
      var queryWrap = u.el('div', { class: 'table-wrap', hidden: true });
      var queryTable = u.el('table', { class: 'table' });
      queryTable.appendChild(u.el('thead', {},
        u.el('tr', {},
          u.el('th', { text: '#' }),
          u.el('th', { text: '参数名（解码后）' }),
          u.el('th', { text: '值（解码后）' }),
          u.el('th', { text: '原始片段' })
        )
      ));
      var queryBody = u.el('tbody');
      queryTable.appendChild(queryBody);
      queryWrap.appendChild(queryTable);
      var queryCount = u.el('div', { class: 'hint mt-8' });

      function update() {
        MODES.forEach(function (m) {
          chipEls[m.id].setAttribute('aria-pressed', m.id === mode ? 'true' : 'false');
        });
        var current = null;
        for (var i = 0; i < MODES.length; i++) if (MODES[i].id === mode) current = MODES[i];
        modeNote.textContent = current.note;

        errorEl.hidden = true;
        var text = input.value;

        if (text === '') {
          out.textContent = '';
          statsEl.textContent = '';
        } else if (mode.indexOf('encode') === 0) {
          try {
            var encoded = g[mode](text);
            out.textContent = encoded;
            statsEl.textContent = '输入 ' + u.fmtInt(Array.from(text).length) + ' 个字符 → 输出 ' +
              u.fmtInt(Array.from(encoded).length) + ' 个字符';
          } catch (e) {
            errorEl.hidden = false;
            errorEl.textContent = '编码失败：文本中包含无法编码的字符（例如孤立的代理项字符）';
            out.textContent = '';
            statsEl.textContent = '';
          }
        } else {
          var res = tryDecode(mode, text);
          if (res.ok) {
            out.textContent = res.value;
            statsEl.textContent = '输入 ' + u.fmtInt(Array.from(text).length) + ' 个字符 → 输出 ' +
              u.fmtInt(Array.from(res.value).length) + ' 个字符';
          } else {
            errorEl.hidden = false;
            errorEl.textContent = res.message;
            out.textContent = '';
            statsEl.textContent = '';
          }
        }

        // 查询参数解析
        var rows = parseQuery(text);
        u.clear(queryBody);
        if (!rows || rows.length === 0) {
          queryWrap.hidden = true;
          queryEmpty.hidden = false;
          queryCount.textContent = '';
          return;
        }
        queryEmpty.hidden = true;
        queryWrap.hidden = false;
        rows.forEach(function (r, idx) {
          queryBody.appendChild(u.el('tr', {},
            u.el('td', { class: 'num', text: String(idx + 1) }),
            u.el('td', { class: 'mono' }, r.key, r.keyOk ? null : u.el('span', { class: 'badge err', text: '解码失败' })),
            u.el('td', { class: 'mono' }, r.value === '' ? '（空）' : r.value, r.valueOk ? null : u.el('span', { class: 'badge err', text: '解码失败' })),
            u.el('td', { class: 'mono muted', text: r.raw })
          ));
        });
        queryCount.textContent = '共解析 ' + rows.length + ' 个参数' + (rows.length >= 200 ? '（仅显示前 200 个）' : '');
      }

      input.addEventListener('input', update);

      var copyBtn = u.copyBtn(function () { return out.textContent; }, '复制结果', { primary: true });
      var swapBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          if (!out.textContent) { u.toast('还没有可互换的结果'); return; }
          input.value = out.textContent;
          mode = mode.indexOf('encode') === 0 ? mode.replace('encode', 'decode') : mode.replace('decode', 'encode');
          update();
          input.focus();
        }
      }, '⇅ 结果放回输入并切换方向');
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { input.value = ''; update(); input.focus(); }
      }, '清空');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '转换模式'),
        chipsWrap,
        modeNote
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入'),
        input,
        errorEl
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '结果'),
        out,
        statsEl,
        u.el('div', { class: 'toolbar mt-12' }, copyBtn, swapBtn, clearBtn)
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '查询参数解析'),
        queryEmpty,
        queryWrap,
        queryCount
      ));

      update();
    }
  });

  // 将纯函数挂到全局，便于测试
  if (g.TCCore) {
    g.TCCore.urlCodec = urlCodec;
  }

})(typeof globalThis !== 'undefined' ? globalThis : window);
