/*
 * 工具通 · 大小写转换
 * 全部大写 / 全部小写 / 句首大写 / 每词首字母大写 / 交替大小写 / 反转文本
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var text = TC.text = TC.text || {};

  function toSentenceCase(s) {
    return s.toLowerCase().replace(/(^\s*[a-z])|([.!?。！？]\s*[a-z])/g, function (m) {
      return m.toUpperCase();
    });
  }

  function toTitleCase(s) {
    return s.toLowerCase().replace(/(^|[^A-Za-z0-9'\u2019])([a-z])/g, function (m, p1, p2) {
      return p1 + p2.toUpperCase();
    });
  }

  function toAlternating(s) {
    var out = '';
    var upper = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch >= 'A' && ch <= 'Z' || ch >= 'a' && ch <= 'z') {
        out += upper ? ch.toUpperCase() : ch.toLowerCase();
        upper = !upper;
      } else {
        out += ch;
      }
    }
    return out;
  }

  function reverseText(s) {
    return Array.from(s).reverse().join('');
  }

  var MODES = [
    { id: 'upper', label: '全部大写', fn: function (s) { return s.toUpperCase(); }, example: 'Hello World → HELLO WORLD' },
    { id: 'lower', label: '全部小写', fn: function (s) { return s.toLowerCase(); }, example: 'Hello World → hello world' },
    { id: 'sentence', label: '句首大写', fn: toSentenceCase, example: 'hello world. how are you? → Hello world. How are you?' },
    { id: 'title', label: '每词首字母大写', fn: toTitleCase, example: 'hello world-foo → Hello World-Foo' },
    { id: 'alternating', label: '交替大小写', fn: toAlternating, example: 'abcdef → aBcDeF' },
    { id: 'reverse', label: '反转文本', fn: reverseText, example: 'abc 中文 → 文中 cba' }
  ];

  // 纯函数入口（供测试）
  text.convertCase = function (mode, str) {
    for (var i = 0; i < MODES.length; i++) {
      if (MODES[i].id === mode) return MODES[i].fn(String(str));
    }
    return String(str);
  };
  text.caseModes = MODES;

  ToolHub.register({
    id: 'case-convert',
    name: '大小写转换',
    icon: '🔠',
    category: 'text',
    keywords: ['大写', '小写', '首字母', '标题', '大小写', '反转', 'case', 'upper', 'lower', 'title'],
    desc: '全大写、全小写、句首大写、每词首字母大写、交替大小写与文本反转。',
    mount: function (root) {
      var mode = 'upper';

      var input = u.el('textarea', {
        class: 'textarea', id: 'cc-input', placeholder: '在此输入或粘贴文本…', spellcheck: 'false'
      });

      var out = u.el('pre', { class: 'out tall', 'data-placeholder': '转换结果会显示在这里', 'aria-live': 'polite' });
      var modeHint = u.el('div', { class: 'hint' });

      var chips = u.el('div', { class: 'chips', role: 'group', 'aria-label': '转换方式' });
      var chipEls = [];
      MODES.forEach(function (m) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', dataset: { mode: m.id } }, m.label);
        chip.addEventListener('click', function () {
          mode = m.id;
          apply();
        });
        chipEls.push(chip);
        chips.appendChild(chip);
      });

      function apply() {
        var m = null;
        for (var i = 0; i < MODES.length; i++) if (MODES[i].id === mode) m = MODES[i];
        chipEls.forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.mode === mode ? 'true' : 'false'); });
        modeHint.textContent = '示例：' + m.example;
        out.textContent = input.value === '' ? '' : m.fn(input.value);
      }

      input.addEventListener('input', apply);

      var copyBtn = u.copyBtn(function () { return out.textContent; }, '复制结果', { primary: true });
      var replaceBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          if (!out.textContent) { u.toast('还没有可替换的结果'); return; }
          input.value = out.textContent;
          apply();
          input.focus();
        }
      }, '结果替换输入');
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { input.value = ''; apply(); input.focus(); }
      }, '清空');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '转换方式'),
        chips,
        modeHint
      ));
      root.appendChild(u.el('div', { class: 'split' },
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '输入文本'),
          input
        ),
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '转换结果'),
          out
        )
      ));
      root.appendChild(u.el('div', { class: 'toolbar mt-16' }, copyBtn, replaceBtn, clearBtn));

      apply();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
