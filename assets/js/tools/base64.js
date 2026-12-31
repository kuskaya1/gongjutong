/*
 * 工具通 · Base64 编解码
 * UTF-8 安全（中文 / emoji 不乱码）；支持标准与 URL-safe 变体；非法输入给出明确错误
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore;
  var B = TC.bytes;

  function hexDump(bytes, max) {
    var n = Math.min(bytes.length, max || 128);
    var parts = [];
    for (var i = 0; i < n; i++) {
      var h = bytes[i].toString(16);
      parts.push(h.length === 1 ? '0' + h : h);
    }
    return parts.join(' ') + (bytes.length > n ? ' …（共 ' + bytes.length + ' 字节）' : '');
  }

  ToolHub.register({
    id: 'base64',
    name: 'Base64 编解码',
    icon: '🔐',
    category: 'codec',
    keywords: ['base64', '编码', '解码', 'encode', 'decode', 'url-safe', 'utf-8'],
    desc: '文本与 Base64 互转，完整支持中文与 emoji，提供标准与 URL-safe 两种变体。',
    mount: function (root) {
      var mode = 'encode';
      var variant = 'standard';

      var modeWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '转换方向' });
      var modeChips = {};
      [['encode', '编码：文本 → Base64'], ['decode', '解码：Base64 → 文本']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () { mode = pair[0]; update(); });
        modeChips[pair[0]] = chip;
        modeWrap.appendChild(chip);
      });

      var varWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': 'Base64 变体' });
      var varChips = {};
      [['standard', '标准（+ / ，带 = 填充）'], ['urlsafe', 'URL-safe（- _ ，无填充）']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () { variant = pair[0]; update(); });
        varChips[pair[0]] = chip;
        varWrap.appendChild(chip);
      });

      var input = u.el('textarea', {
        class: 'textarea code tall', id: 'b64-input', spellcheck: 'false',
        placeholder: '在此输入要编码的文本，或粘贴要解码的 Base64 字符串…'
      });
      var errorEl = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var out = u.el('pre', { class: 'out tall break-all', 'data-placeholder': '转换结果会显示在这里' });
      var statsEl = u.el('div', { class: 'hint mt-8' });
      var hexBox = u.el('div', { class: 'mt-8', hidden: true });
      var hexPre = u.el('pre', { class: 'out', style: { maxHeight: '140px' } });
      hexBox.appendChild(u.el('div', { class: 'hint', text: '解码得到的原始字节（十六进制，前 128 字节）：' }));
      hexBox.appendChild(hexPre);

      function showError(msg) {
        errorEl.hidden = false;
        errorEl.textContent = msg;
        out.textContent = '';
        statsEl.textContent = '';
      }

      function update() {
        modeChips.encode.setAttribute('aria-pressed', mode === 'encode' ? 'true' : 'false');
        modeChips.decode.setAttribute('aria-pressed', mode === 'decode' ? 'true' : 'false');
        varChips.standard.setAttribute('aria-pressed', variant === 'standard' ? 'true' : 'false');
        varChips.urlsafe.setAttribute('aria-pressed', variant === 'urlsafe' ? 'true' : 'false');
        errorEl.hidden = true;
        hexBox.hidden = true;
        var text = input.value;
        if (text === '') {
          out.textContent = '';
          statsEl.textContent = '';
          return;
        }
        if (mode === 'encode') {
          var bytes = B.utf8Encode(text);
          var b64 = B.bytesToBase64(bytes, variant === 'urlsafe');
          out.textContent = b64;
          statsEl.textContent = '输入 ' + u.fmtInt(Array.from(text).length) + ' 个字符（UTF-8 占 ' + u.fmtInt(bytes.length) +
            ' 字节）→ 输出 ' + u.fmtInt(b64.length) + ' 个 Base64 字符';
          return;
        }
        // 解码
        var raw;
        try {
          raw = B.base64ToBytes(text);
        } catch (e) {
          showError('Base64 解码失败：' + e.message);
          return;
        }
        try {
          var decoded = B.utf8Decode(raw);
          out.textContent = decoded;
          statsEl.textContent = 'Base64 ' + u.fmtInt(text.replace(/\s+/g, '').length) + ' 个字符 → 解码 ' + u.fmtInt(raw.length) +
            ' 字节 → 文本 ' + u.fmtInt(Array.from(decoded).length) + ' 个字符';
        } catch (e2) {
          out.textContent = '';
          statsEl.textContent = '';
          errorEl.hidden = false;
          errorEl.textContent = '解码得到 ' + raw.length + ' 字节，但不是合法的 UTF-8 文本（内容可能是图片等二进制数据），无法以文本显示。';
          hexBox.hidden = false;
          hexPre.textContent = hexDump(raw, 128);
        }
      }

      input.addEventListener('input', update);

      var copyBtn = u.copyBtn(function () { return out.textContent; }, '复制结果', { primary: true });
      var swapBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          var result = out.textContent;
          if (!result) { u.toast('还没有可互换的结果'); return; }
          input.value = result;
          mode = mode === 'encode' ? 'decode' : 'encode';
          update();
          input.focus();
        }
      }, '⇅ 结果放回输入并切换方向');
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { input.value = ''; update(); input.focus(); }
      }, '清空');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '转换方向'),
        modeWrap,
        u.el('div', { class: 'hint mt-8' }, 'Base64 变体（仅编码时生效；解码时自动兼容标准与 URL-safe，忽略空白与换行）：'),
        varWrap
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入'),
        input,
        errorEl,
        hexBox
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '结果'),
        out,
        statsEl,
        u.el('div', { class: 'toolbar mt-12' }, copyBtn, swapBtn, clearBtn)
      ));

      update();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
