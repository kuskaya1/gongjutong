/*
 * 工具通 · 字数统计
 * 实时统计：中文字符 / 英文字符 / 数字 / 词数 / 总字符（含、不含空格）/ 行数 / 段落数 / 预计阅读时长
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var text = TC.text = TC.text || {};

  function isHan(cp) {
    return (cp >= 0x4E00 && cp <= 0x9FFF) ||
      (cp >= 0x3400 && cp <= 0x4DBF) ||
      (cp >= 0xF900 && cp <= 0xFAFF) ||
      (cp >= 0x20000 && cp <= 0x2EBEF) ||
      (cp >= 0x2E80 && cp <= 0x2EFF);
  }

  function readingSeconds(han, latinWords) {
    var minutes = han / 300 + latinWords / 200;
    return Math.round(minutes * 60);
  }

  function formatDuration(seconds) {
    if (!seconds || seconds <= 0) return '0 秒';
    if (seconds < 60) return '约 ' + seconds + ' 秒';
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return s === 0 ? '约 ' + m + ' 分钟' : '约 ' + m + ' 分 ' + s + ' 秒';
  }

  // 纯函数：文本 → 统计对象（供 UI 与测试共用）
  text.stats = function (input) {
    var str = String(input === null || input === undefined ? '' : input);
    var han = 0, latin = 0, digits = 0, chars = 0, other = 0;
    for (var i = 0; i < str.length; i++) {
      var cp = str.codePointAt(i);
      if (cp > 0xFFFF) i++;
      chars++;
      if (isHan(cp)) han++;
      else if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) latin++;
      else if (cp >= 48 && cp <= 57) digits++;
      else other++;
    }
    var ws = str.match(/\s/g);
    var wsCount = ws ? ws.length : 0;
    var latinWords = (str.match(/[A-Za-z0-9]+(?:['\u2019\-][A-Za-z0-9]+)*/g) || []).length;
    var words = han + latinWords;
    var lines = str === '' ? 0 : str.split(/\r\n|\r|\n/).length;
    var norm = str.replace(/\r\n?/g, '\n');
    var trimmed = norm.trim();
    var paragraphs = 0;
    if (trimmed !== '') {
      paragraphs = trimmed.split(/\n[ \t]*\n+/).filter(function (p) { return p.trim() !== ''; }).length;
    }
    var seconds = readingSeconds(han, latinWords);
    return {
      chars: chars,
      charsNoSpace: chars - wsCount,
      han: han,
      latin: latin,
      digits: digits,
      other: other,
      latinWords: latinWords,
      words: words,
      lines: lines,
      paragraphs: paragraphs,
      readingSeconds: seconds,
      readingText: formatDuration(seconds)
    };
  };

  text.formatDuration = formatDuration;

  ToolHub.register({
    id: 'word-count',
    name: '字数统计',
    icon: '📝',
    category: 'text',
    keywords: ['字数', '字符', '统计', '词数', '行数', '段落', '阅读时长', 'word', 'count'],
    desc: '实时统计中英文字符、词数、行数、段落数与预计阅读时长。',
    mount: function (root) {
      var input = u.el('textarea', {
        class: 'textarea tall', id: 'wc-input', placeholder: '在此输入或粘贴文本，统计结果会实时更新…',
        spellcheck: 'false'
      });

      var cards = {};
      function card(key, label, primary) {
        var value = u.el('div', { class: 'stat-value', text: '0' });
        cards[key] = value;
        return u.el('div', { class: 'stat-card' + (primary ? ' is-primary' : '') },
          value, u.el('div', { class: 'stat-label', text: label }));
      }

      var grid = u.el('div', { class: 'stat-grid', 'aria-live': 'polite' },
        card('chars', '总字符（含空格）', true),
        card('han', '中文字符'),
        card('latin', '英文字符'),
        card('digits', '数字字符'),
        card('words', '词数'),
        card('charsNoSpace', '字符（不含空格）'),
        card('lines', '行数'),
        card('paragraphs', '段落数'),
        card('readingText', '预计阅读时长')
      );

      var bytesHint = u.el('div', { class: 'hint mt-12' });

      function summaryText() {
        var s = text.stats(input.value);
        return [
          '字数统计',
          '总字符（含空格）：' + s.chars,
          '总字符（不含空格）：' + s.charsNoSpace,
          '中文字符：' + s.han,
          '英文字符：' + s.latin,
          '数字字符：' + s.digits,
          '词数：' + s.words,
          '行数：' + s.lines,
          '段落数：' + s.paragraphs,
          '预计阅读时长：' + s.readingText
        ].join('\n');
      }

      function update() {
        var s = text.stats(input.value);
        cards.chars.textContent = u.fmtInt(s.chars);
        cards.han.textContent = u.fmtInt(s.han);
        cards.latin.textContent = u.fmtInt(s.latin);
        cards.digits.textContent = u.fmtInt(s.digits);
        cards.words.textContent = u.fmtInt(s.words);
        cards.charsNoSpace.textContent = u.fmtInt(s.charsNoSpace);
        cards.lines.textContent = u.fmtInt(s.lines);
        cards.paragraphs.textContent = u.fmtInt(s.paragraphs);
        cards.readingText.textContent = s.readingText;
        var bytes = TC.bytes ? TC.bytes.utf8Encode(input.value).length : null;
        bytesHint.textContent = 'UTF-8 编码占用 ' + u.fmtInt(bytes === null ? u.byteLen(input.value) : bytes) +
          ' 字节 · 中文按字计词，英文按单词计词，段落按空行分隔，阅读速度按中文 300 字/分、英文 200 词/分估算。';
      }

      input.addEventListener('input', update);

      var clearBtn = u.el('button', { type: 'button', class: 'btn', onclick: function () { input.value = ''; update(); input.focus(); } }, '清空');
      var copyBtn = u.copyBtn(summaryText, '复制统计', { primary: true });
      var pasteFocusBtn = u.el('button', { type: 'button', class: 'btn', onclick: function () { input.focus(); } }, '定位输入框');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入文本'),
        input,
        u.el('div', { class: 'toolbar mt-12' }, copyBtn, clearBtn, pasteFocusBtn)
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '统计结果'),
        grid,
        bytesHint
      ));

      update();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
