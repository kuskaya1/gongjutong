/*
 * 工具通 · 百分比计算
 * X 的 Y% / A 是 B 的百分之几 / A 到 B 变化百分比 / 按比例增减（折扣）/ 利润率
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};

  /* ================= 纯函数 ================= */

  var percent = TC.percent = {
    // X 的 Y%
    of: function (x, y) { return x * y / 100; },
    // A 是 B 的百分之几（B = 0 返回 NaN）
    whatPercent: function (a, b) { return b === 0 ? NaN : a / b * 100; },
    // 从 A 到 B 的变化百分比（A = 0 返回 NaN）；正数为增长，负数为下降
    changePercent: function (a, b) { return a === 0 ? NaN : (b - a) / a * 100; },
    // 原值按百分比增减（r 为负表示减少）
    applyPercent: function (p, r) { return p * (1 + r / 100); },
    /*
     * 利润率：成本 cost、售价 price
     * → { profit, marginOnCost, marginOnPrice }（分母为 0 的项为 NaN）
     */
    profit: function (cost, price) {
      var profit = price - cost;
      return {
        profit: profit,
        marginOnCost: cost === 0 ? NaN : profit / cost * 100,
        marginOnPrice: price === 0 ? NaN : profit / price * 100
      };
    }
  };

  /* ================= 界面 ================= */

  var NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

  function parseNum(raw) {
    var s = String(raw).trim().replace(/[,\s]/g, '');
    if (s === '' || !NUM_RE.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function fmt(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e15 || a < 1e-6)) return v.toExponential(4).replace(/\.?0+e/, 'e');
    return u.fmtNum(v, 6);
  }

  function fmtPct(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    return u.fmtNum(v, 4) + '%';
  }

  ToolHub.register({
    id: 'percent-calc',
    name: '百分比计算',
    icon: '💯',
    category: 'calc',
    keywords: ['百分比', '百分数', '折扣', '利润率', '增减', '比例', 'percent', 'discount', 'margin'],
    desc: 'X 的 Y%、A 是 B 的百分之几、变化百分比、折扣增减与利润率，实时给出结果与算式。',
    mount: function (root) {
      function makeCard(title, fieldsDef, computeFn) {
        var inputs = {};
        var controls = [];
        var fieldsWrap = u.el('div', { class: 'calc-fields' });
        fieldsDef.forEach(function (f) {
          var el;
          if (f.options) {
            el = u.el('select', { class: 'select', id: 'pc-' + f.key, 'aria-label': f.label },
              f.options.map(function (o) { return u.el('option', { value: o.value }, o.label); }));
          } else {
            el = u.el('input', {
              type: 'text', inputmode: 'decimal', class: 'input', id: 'pc-' + f.key,
              placeholder: f.placeholder || '0', 'aria-label': f.label, autocomplete: 'off', spellcheck: 'false'
            });
          }
          inputs[f.key] = el;
          controls.push(el);
          var field = u.field(f.label, el);
          if (f.grow) field.style.flex = f.grow;
          fieldsWrap.appendChild(field);
        });

        var valueEl = u.el('span', { class: 'calc-value', text: '—' });
        var formulaEl = u.el('div', { class: 'calc-formula', text: '输入数值后自动计算' });

        function update() {
          var vals = {};
          var anyFilled = false;
          var badLabel = null;
          fieldsDef.forEach(function (f) {
            if (f.options) {
              vals[f.key] = inputs[f.key].value;
              anyFilled = true;
              return;
            }
            var raw = inputs[f.key].value.trim();
            if (raw === '') {
              vals[f.key] = null;
              return;
            }
            anyFilled = true;
            var n = parseNum(raw);
            if (n === null && badLabel === null) badLabel = f.label;
            vals[f.key] = n;
          });
          if (badLabel !== null) {
            valueEl.textContent = '「' + badLabel + '」不是有效数字';
            valueEl.className = 'calc-value is-error';
            formulaEl.textContent = '';
            return;
          }
          if (!anyFilled) {
            valueEl.textContent = '—';
            valueEl.className = 'calc-value';
            formulaEl.textContent = '输入数值后自动计算';
            return;
          }
          var res = computeFn(vals);
          if (res.error) {
            valueEl.textContent = res.error;
            valueEl.className = 'calc-value is-error';
            formulaEl.textContent = '';
            return;
          }
          valueEl.textContent = res.value;
          valueEl.className = 'calc-value';
          formulaEl.textContent = res.formula || '';
        }

        controls.forEach(function (el) {
          el.addEventListener('input', update);
          el.addEventListener('change', update);
        });

        var node = u.el('section', { class: 'calc-card' },
          u.el('h3', { class: 'calc-title' }, title),
          fieldsWrap,
          u.el('div', { class: 'calc-result' }, valueEl, formulaEl)
        );
        return { node: node, update: update };
      }

      var cards = [];

      // 1. X 的 Y%
      cards.push(makeCard('X 的 Y% 是多少', [
        { key: 'x', label: '数值 X', placeholder: '例如 200' },
        { key: 'y', label: '百分比 Y（%）', placeholder: '例如 20' }
      ], function (v) {
        if (v.x === null || v.y === null) return { error: '请填写 X 与 Y' };
        var r = percent.of(v.x, v.y);
        return {
          value: fmt(r),
          formula: fmt(v.x) + ' × ' + fmt(v.y) + '% = ' + fmt(v.x) + ' × ' + fmt(v.y) + ' ÷ 100 = ' + fmt(r)
        };
      }));

      // 2. A 是 B 的百分之几
      cards.push(makeCard('A 是 B 的百分之几', [
        { key: 'a', label: '数值 A', placeholder: '例如 40' },
        { key: 'b', label: '数值 B', placeholder: '例如 200' }
      ], function (v) {
        if (v.a === null || v.b === null) return { error: '请填写 A 与 B' };
        if (v.b === 0) return { error: 'B 不能为 0（除数不能为零）' };
        var r = percent.whatPercent(v.a, v.b);
        return {
          value: fmtPct(r),
          formula: fmt(v.a) + ' ÷ ' + fmt(v.b) + ' × 100% = ' + fmtPct(r)
        };
      }));

      // 3. A 到 B 的变化百分比
      cards.push(makeCard('A 到 B 变化了百分之几', [
        { key: 'a', label: '起始值 A', placeholder: '例如 200' },
        { key: 'b', label: '结束值 B', placeholder: '例如 250' }
      ], function (v) {
        if (v.a === null || v.b === null) return { error: '请填写 A 与 B' };
        if (v.a === 0) return { error: '起始值 A 不能为 0（除数为零）' };
        var r = percent.changePercent(v.a, v.b);
        var word = r > 0 ? '增长' : (r < 0 ? '下降' : '无变化');
        var value = (r > 0 ? '+' : '') + fmtPct(r) + (r === 0 ? '' : ' · ' + word + ' ' + fmtPct(Math.abs(r)));
        return {
          value: value,
          formula: '(B − A) ÷ A × 100% = (' + fmt(v.b) + ' − ' + fmt(v.a) + ') ÷ ' + fmt(v.a) + ' × 100% = ' +
            fmtPct(r) + '（' + (r === 0 ? '没有变化' : (r > 0 ? '增长' : '下降')) + '）'
        };
      }));

      // 4. 按比例增减 / 折扣
      cards.push(makeCard('按比例增减（折扣 / 加价）', [
        { key: 'p', label: '原值', placeholder: '例如 199' },
        { key: 'r', label: '百分比（%）', placeholder: '例如 20' },
        { key: 'dir', label: '方向', options: [{ value: 'inc', label: '增加' }, { value: 'dec', label: '减少' }], grow: '0 1 110px' }
      ], function (v) {
        if (v.p === null || v.r === null) return { error: '请填写原值与百分比' };
        var sign = v.dir === 'inc' ? 1 : -1;
        var r = sign * v.r;
        var result = percent.applyPercent(v.p, r);
        var diff = result - v.p;
        return {
          value: fmt(result),
          formula: fmt(v.p) + ' × (1 ' + (r >= 0 ? '+ ' : '− ') + fmt(Math.abs(v.r)) + '%) = ' + fmt(result) +
            '（' + (diff >= 0 ? '增加 ' : '减少 ') + fmt(Math.abs(diff)) + '）· 折扣示例：原价 199 打 8 折 = 减少 20% → 159.2'
        };
      }));

      // 5. 利润率
      cards.push(makeCard('利润率（成本 / 售价）', [
        { key: 'c', label: '成本', placeholder: '例如 100' },
        { key: 's', label: '售价', placeholder: '例如 150' }
      ], function (v) {
        if (v.c === null || v.s === null) return { error: '请填写成本与售价' };
        if (v.c === 0) return { error: '成本不能为 0（成本利润率为除数为零）' };
        if (v.s === 0) return { error: '售价不能为 0（销售毛利率为除数为零）' };
        var res = percent.profit(v.c, v.s);
        var word = res.profit >= 0 ? '利润' : '亏损';
        return {
          value: '成本利润率 ' + fmtPct(res.marginOnCost),
          formula: word + ' = 售价 − 成本 = ' + fmt(v.s) + ' − ' + fmt(v.c) + ' = ' + fmt(res.profit) +
            ' · 成本利润率 = 利润 ÷ 成本 × 100% = ' + fmtPct(res.marginOnCost) +
            ' · 销售毛利率 = 利润 ÷ 售价 × 100% = ' + fmtPct(res.marginOnPrice)
        };
      }));

      var grid = u.el('div', { class: 'calc-grid' });
      cards.forEach(function (c) { grid.appendChild(c.node); c.update(); });
      root.appendChild(grid);
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
