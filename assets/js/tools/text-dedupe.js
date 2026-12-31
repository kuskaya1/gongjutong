/*
 * 工具通 · 文本去重与排序
 * 按行去重（保留首次 / 保留最后一次 / 不去重）、去除空行、去除首尾空格、
 * 升序 / 降序 / 按长度排序 / 随机打乱 / 反转行序
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var text = TC.text = TC.text || {};

  function mulberry32(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cmp(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }

  function shuffleWithSeed(arr, seed) {
    var rnd = mulberry32(seed == null ? 1 : seed);
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /*
   * 纯函数：dedupe(input, opts)
   * opts = { keep:'first'|'last'|'none', sort:'none'|'asc'|'desc'|'lenAsc'|'lenDesc'|'shuffle',
   *          reverse, removeEmpty, trim, ignoreCase, shuffleSeed }
   */
  text.dedupe = function (input, opts) {
    opts = opts || {};
    var keep = opts.keep || 'first';
    var sort = opts.sort || 'none';
    var norm = String(input === null || input === undefined ? '' : input).replace(/\r\n?/g, '\n');
    var rawLines = norm === '' ? [] : norm.split('\n');
    var total = rawLines.length;
    var lines = rawLines.slice();

    function keyOf(l) { return opts.ignoreCase ? l.toLowerCase() : l; }

    if (opts.trim) {
      lines = lines.map(function (l) { return l.trim(); });
    }
    var removedEmpty = 0;
    if (opts.removeEmpty) {
      var nonEmpty = [];
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].trim() === '') removedEmpty++;
        else nonEmpty.push(lines[i]);
      }
      lines = nonEmpty;
    }

    var removedDuplicates = 0;
    if (keep !== 'none') {
      var seen = Object.create(null);
      var kept = [];
      if (keep === 'last') {
        for (var k = lines.length - 1; k >= 0; k--) {
          var keyL = '#' + keyOf(lines[k]);
          if (!seen[keyL]) { seen[keyL] = true; kept.push(lines[k]); } else removedDuplicates++;
        }
        kept.reverse();
      } else {
        for (var j = 0; j < lines.length; j++) {
          var keyF = '#' + keyOf(lines[j]);
          if (!seen[keyF]) { seen[keyF] = true; kept.push(lines[j]); } else removedDuplicates++;
        }
      }
      lines = kept;
    }

    if (sort === 'asc') lines.sort(cmp);
    else if (sort === 'desc') lines.sort(function (a, b) { return cmp(b, a); });
    else if (sort === 'lenAsc') lines.sort(function (a, b) { return (a.length - b.length) || cmp(a, b); });
    else if (sort === 'lenDesc') lines.sort(function (a, b) { return (b.length - a.length) || cmp(a, b); });
    else if (sort === 'shuffle') lines = shuffleWithSeed(lines, opts.shuffleSeed);

    if (opts.reverse) lines.reverse();

    return {
      lines: lines,
      text: lines.join('\n'),
      total: total,
      afterFilter: total - removedEmpty,
      resultCount: lines.length,
      removedDuplicates: removedDuplicates,
      removedEmpty: removedEmpty
    };
  };

  ToolHub.register({
    id: 'text-dedupe',
    name: '文本去重与排序',
    icon: '🧹',
    category: 'text',
    keywords: ['去重', '重复', '排序', '空行', '打乱', '反转', 'dedupe', 'sort', 'unique'],
    desc: '按行去重、去除空行与首尾空格，支持升序、降序、按长度排序、随机打乱与反转行序。',
    mount: function (root) {
      var input = u.el('textarea', {
        class: 'textarea', id: 'td-input', placeholder: '每行一条数据，例如：\n苹果\n香蕉\n苹果\n 香蕉 ', spellcheck: 'false'
      });

      var keepSel = u.el('select', { class: 'select', id: 'td-keep' },
        u.el('option', { value: 'first' }, '保留首次出现'),
        u.el('option', { value: 'last' }, '保留最后一次'),
        u.el('option', { value: 'none' }, '不去重（仅处理空行/排序）')
      );
      var sortSel = u.el('select', { class: 'select', id: 'td-sort' },
        u.el('option', { value: 'none' }, '保持原顺序'),
        u.el('option', { value: 'asc' }, '升序（A → Z）'),
        u.el('option', { value: 'desc' }, '降序（Z → A）'),
        u.el('option', { value: 'lenAsc' }, '按长度升序（短 → 长）'),
        u.el('option', { value: 'lenDesc' }, '按长度降序（长 → 短）'),
        u.el('option', { value: 'shuffle' }, '随机打乱')
      );
      var chkRemoveEmpty = u.el('input', { type: 'checkbox' });
      var chkTrim = u.el('input', { type: 'checkbox' });
      var chkIgnoreCase = u.el('input', { type: 'checkbox' });
      var chkReverse = u.el('input', { type: 'checkbox' });

      var statsEl = u.el('div', { class: 'msg info', 'aria-live': 'polite' }, '输入文本后自动处理');
      var out = u.el('pre', { class: 'out tall', 'data-placeholder': '处理结果会显示在这里' });

      var shuffleSeed = 1;
      var shuffleBtn = u.el('button', {
        type: 'button', class: 'btn sm',
        onclick: function () {
          shuffleSeed++;
          if (sortSel.value !== 'shuffle') { sortSel.value = 'shuffle'; }
          update();
        }
      }, '🔀 重新打乱');

      function currentOpts() {
        return {
          keep: keepSel.value,
          sort: sortSel.value,
          reverse: chkReverse.checked,
          removeEmpty: chkRemoveEmpty.checked,
          trim: chkTrim.checked,
          ignoreCase: chkIgnoreCase.checked,
          shuffleSeed: shuffleSeed
        };
      }

      function update() {
        var res = text.dedupe(input.value, currentOpts());
        out.textContent = res.text;
        if (res.total === 0) {
          statsEl.className = 'msg';
          statsEl.textContent = '输入文本后自动处理（空行与重复行数量会显示在这里）';
        } else {
          statsEl.className = 'msg info';
          statsEl.textContent = '原始 ' + res.total + ' 行 → 结果 ' + res.resultCount + ' 行' +
            '（去除重复 ' + res.removedDuplicates + ' 行，去除空行 ' + res.removedEmpty + ' 行）';
        }
        shuffleBtn.hidden = sortSel.value !== 'shuffle';
      }

      [keepSel, sortSel, chkRemoveEmpty, chkTrim, chkIgnoreCase, chkReverse].forEach(function (el) {
        el.addEventListener('change', update);
      });
      input.addEventListener('input', update);

      var copyBtn = u.copyBtn(function () { return out.textContent; }, '复制结果', { primary: true });
      var replaceBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          if (input.value === '') { u.toast('还没有可替换的内容'); return; }
          input.value = out.textContent;
          update();
          input.focus();
        }
      }, '结果替换输入');
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { input.value = ''; update(); input.focus(); }
      }, '清空');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入文本（每行一条）'),
        input
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '处理选项'),
        u.el('div', { class: 'field-row' },
          u.field('去重方式', keepSel),
          u.field('排序方式', sortSel)
        ),
        u.el('div', { class: 'checks mt-12' },
          u.check('去除空行', chkRemoveEmpty),
          u.check('去除每行首尾空格', chkTrim),
          u.check('忽略大小写', chkIgnoreCase),
          u.check('反转行序', chkReverse)
        ),
        u.el('div', { class: 'msg warn mt-12' },
          '提示：字符排序按 Unicode 码点比较（数字、大写字母在前，中文按编码顺序）；「去除首尾空格」在去重之前执行。')
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '处理结果', shuffleBtn),
        statsEl,
        u.el('div', { class: 'mt-12' }, out),
        u.el('div', { class: 'toolbar mt-12' }, copyBtn, replaceBtn, clearBtn)
      ));

      update();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
