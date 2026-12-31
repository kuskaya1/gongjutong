/*
 * 工具通 · 复利与贷款计算
 * 复利：本金 / 年利率 / 年数 / 复利频率 / 每期追加 → 终值、累计投入、总收益 + 年度成长柱状图与表格
 * 贷款：等额本息 / 等额本金 → 月供、总利息、总还款、首期明细 + 还款进度条与年度/月度明细表
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};

  /* ================= 纯函数 ================= */

  var finance = TC.finance = {};

  /*
   * 复利计算
   * opts = { principal, annualRatePct, years, frequency (每年期数；0 = 连续复利), contribution (每期期末追加) }
   * → { finalValue, totalContrib, totalInterest, effectiveRate (有效年利率 %) }
   */
  finance.compound = function (opts) {
    var P = opts.principal;
    var r = opts.annualRatePct / 100;
    var t = opts.years;
    var m = opts.frequency;
    var pmt = opts.contribution || 0;
    if (m === 0) {
      var cont = P * Math.exp(r * t);
      return {
        finalValue: cont,
        totalContrib: P,
        totalInterest: cont - P,
        effectiveRate: (Math.exp(r) - 1) * 100,
        periods: 0,
        periodicRate: 0,
        note: '连续复利不计每期追加'
      };
    }
    var i = r / m;
    var n = m * t;
    var growth = Math.pow(1 + i, n);
    var fv = P * growth + (i === 0 ? pmt * n : pmt * (growth - 1) / i);
    var contrib = P + pmt * n;
    return {
      finalValue: fv,
      totalContrib: contrib,
      totalInterest: fv - contrib,
      effectiveRate: (Math.pow(1 + i, m) - 1) * 100,
      periods: n,
      periodicRate: i
    };
  };

  // 年度成长表（用于柱状图与表格）
  finance.compoundSchedule = function (opts) {
    var list = [];
    var years = opts.years;
    var steps = Math.ceil(years - 1e-9);
    for (var y = 1; y <= steps; y++) {
      var yy = Math.min(y, years);
      var res = finance.compound({
        principal: opts.principal,
        annualRatePct: opts.annualRatePct,
        years: yy,
        frequency: opts.frequency,
        contribution: opts.contribution || 0
      });
      list.push({ year: yy, contribute: res.totalContrib, balance: res.finalValue, interest: res.totalInterest });
    }
    return list;
  };

  /*
   * 贷款计算
   * opts = { amount, annualRatePct, months, method: 'equalPayment' | 'equalPrincipal' }
   */
  finance.loan = function (opts) {
    var P = opts.amount;
    var i = opts.annualRatePct / 100 / 12;
    var n = opts.months;
    if (opts.method === 'equalPrincipal') {
      var mp = P / n;
      var firstInterest = P * i;
      var firstPayment = mp + firstInterest;
      var lastPayment = mp + mp * i;
      var totalInterest = P * i * (n + 1) / 2;
      return {
        method: 'equalPrincipal',
        months: n,
        monthlyRate: i,
        monthlyPrincipal: mp,
        firstPayment: firstPayment,
        lastPayment: lastPayment,
        decreasePerMonth: mp * i,
        totalInterest: totalInterest,
        totalPayment: P + totalInterest,
        firstMonth: { payment: firstPayment, interest: firstInterest, principal: mp, balanceAfter: P - mp }
      };
    }
    var monthly = i === 0 ? P / n : P * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1);
    var totalPayment = monthly * n;
    var totalInterest = totalPayment - P;
    var fi = P * i;
    var fp = monthly - fi;
    return {
      method: 'equalPayment',
      months: n,
      monthlyRate: i,
      monthly: monthly,
      totalInterest: totalInterest,
      totalPayment: totalPayment,
      firstMonth: { payment: monthly, interest: fi, principal: fp, balanceAfter: P - fp }
    };
  };

  // 逐月还款明细（末期抹平浮点误差）
  finance.loanSchedule = function (opts) {
    var res = finance.loan(opts);
    var P = opts.amount;
    var i = res.monthlyRate;
    var n = opts.months;
    var rows = [];
    var balance = P;
    for (var k = 1; k <= n; k++) {
      var interest = balance * i;
      var principal, payment;
      if (res.method === 'equalPayment') {
        payment = res.monthly;
        principal = payment - interest;
      } else {
        principal = res.monthlyPrincipal;
        payment = principal + interest;
      }
      if (k === n) {
        principal = balance;
        payment = principal + interest;
      }
      balance = Math.max(0, balance - principal);
      rows.push({ period: k, payment: payment, principal: principal, interest: interest, balance: balance });
    }
    return rows;
  };

  // 月度明细 → 年度汇总
  finance.yearlyFromMonthly = function (rows) {
    var out = [];
    for (var i = 0; i < rows.length; i += 12) {
      var chunk = rows.slice(i, i + 12);
      var agg = { year: out.length + 1, payment: 0, principal: 0, interest: 0, balance: chunk[chunk.length - 1].balance };
      for (var j = 0; j < chunk.length; j++) {
        agg.payment += chunk[j].payment;
        agg.principal += chunk[j].principal;
        agg.interest += chunk[j].interest;
      }
      out.push(agg);
    }
    return out;
  };

  /* ================= 界面 ================= */

  var NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

  function parseNum(raw) {
    var s = String(raw).trim().replace(/[,\s]/g, '');
    if (s === '' || !NUM_RE.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function money(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    return '¥' + u.fmtNum(v, 2);
  }

  function kpi(label, hl) {
    var v = u.el('div', { class: 'kpi-value', text: '—' });
    return {
      el: u.el('div', { class: 'kpi' + (hl ? ' hl' : '') }, v, u.el('div', { class: 'kpi-label', text: label })),
      set: function (t) { v.textContent = t; }
    };
  }

  function numField(label, id, value, placeholder, hint) {
    var input = u.el('input', {
      type: 'text', inputmode: 'decimal', class: 'input', id: id, value: value === undefined ? '' : String(value),
      placeholder: placeholder || '', autocomplete: 'off', spellcheck: 'false'
    });
    return { input: input, node: u.field(label, input, hint) };
  }

  function tableShell(headers) {
    var table = u.el('table', { class: 'table' });
    table.appendChild(u.el('thead', {}, u.el('tr', {}, headers.map(function (h) {
      return u.el('th', { class: h.num ? 'num' : null, text: h.text });
    }))));
    var tbody = u.el('tbody');
    table.appendChild(tbody);
    return { wrap: u.el('div', { class: 'table-scroll' }, table), tbody: tbody };
  }

  ToolHub.register({
    id: 'compound-interest',
    name: '复利与贷款计算',
    icon: '📈',
    category: 'calc',
    keywords: ['复利', '贷款', '利息', '月供', '等额本息', '等额本金', '利率', '收益', 'compound', 'loan', 'mortgage'],
    desc: '复利终值、每期追加与贷款月供（等额本息 / 等额本金）计算，附成长柱状图与还款明细表。',
    mount: function (root) {
      var mode = 'compound';

      var modeWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '计算类型' });
      var modeChips = {};
      [['compound', '复利计算'], ['loan', '贷款计算']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () {
          mode = pair[0];
          modeChips.compound.setAttribute('aria-pressed', mode === 'compound' ? 'true' : 'false');
          modeChips.loan.setAttribute('aria-pressed', mode === 'loan' ? 'true' : 'false');
          compoundPanel.hidden = mode !== 'compound';
          loanPanel.hidden = mode !== 'loan';
          if (mode === 'compound') runCompound(); else runLoan();
        });
        modeChips[pair[0]] = chip;
        modeWrap.appendChild(chip);
      });

      /* ================= 复利面板 ================= */

      var cp = {
        principal: numField('本金（元）', 'ci-principal', 100000, '例如 100000'),
        rate: numField('年利率（%）', 'ci-rate', 6, '例如 6'),
        years: numField('年数', 'ci-years', 10, '例如 10'),
        contrib: numField('每期追加（元）', 'ci-contrib', 0, '每期期末追加，默认 0', '每期期末投入；连续复利时不可用')
      };
      var freqSel = u.el('select', { class: 'select', id: 'ci-freq' },
        u.el('option', { value: '1' }, '每年（1 次/年）'),
        u.el('option', { value: '2' }, '每半年（2 次/年）'),
        u.el('option', { value: '4' }, '每季度（4 次/年）'),
        u.el('option', { value: '12' }, '每月（12 次/年）'),
        u.el('option', { value: '365' }, '每日（365 次/年）'),
        u.el('option', { value: '0' }, '连续复利（e^rt）')
      );
      freqSel.value = '1';
      var freqField = u.field('复利频率', freqSel);
      freqField.style.flex = '1 1 200px';

      var ciError = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var ciKpis = {
        finalValue: kpi('终值（本息合计）', true),
        totalContrib: kpi('累计投入'),
        totalInterest: kpi('总收益（利息）'),
        effectiveRate: kpi('有效年利率')
      };
      var ciBars = u.el('div', { class: 'fin-bars', 'aria-label': '逐年成长柱状图（下段为累计投入，上段为收益）' });
      var ciAxis = u.el('div', { class: 'bar-axis' });
      var ciTable = tableShell([
        { text: '年度', num: true }, { text: '累计投入', num: true }, { text: '期末终值', num: true }, { text: '累计收益', num: true }
      ]);

      function runCompound() {
        var P = parseNum(cp.principal.input.value);
        var r = parseNum(cp.rate.input.value);
        var t = parseNum(cp.years.input.value);
        var freq = Number(freqSel.value);
        var pmt = parseNum(cp.contrib.input.value);
        ciError.hidden = true;
        cp.contrib.input.disabled = freq === 0;
        if (pmt === null && cp.contrib.input.value.trim() !== '') pmt = null;

        var err = null;
        if (P === null) err = '本金必须是数字';
        else if (P < 0) err = '本金不能为负数';
        else if (r === null) err = '年利率必须是数字';
        else if (r < -100 || r > 1000) err = '年利率请在 -100% 到 1000% 之间';
        else if (t === null) err = '年数必须是数字';
        else if (t <= 0 || t > 100) err = '年数需在 0–100 之间（大于 0）';
        else if (freq === 0 && cp.contrib.input.value.trim() !== '' && parseNum(cp.contrib.input.value) !== 0) {
          err = '连续复利不支持每期追加，请把「每期追加」留空或改为 0，或改选其它复利频率';
        } else if (pmt === null) err = '每期追加必须是数字（留空视为 0）';
        else if (pmt < 0) err = '每期追加不能为负数';

        if (err) {
          ciError.hidden = false;
          ciError.textContent = err;
          Object.keys(ciKpis).forEach(function (k) { ciKpis[k].set('—'); });
          u.clear(ciBars);
          u.clear(ciAxis);
          u.clear(ciTable.tbody);
          return;
        }
        if (cp.contrib.input.value.trim() === '') pmt = 0;

        var opts = { principal: P, annualRatePct: r, years: t, frequency: freq, contribution: pmt };
        var res = finance.compound(opts);
        var list = finance.compoundSchedule(opts);

        ciKpis.finalValue.set(money(res.finalValue));
        ciKpis.totalContrib.set(money(res.totalContrib));
        ciKpis.totalInterest.set(money(res.totalInterest));
        ciKpis.effectiveRate.set(u.fmtNum(res.effectiveRate, 4) + '%');

        // 柱状图（最多约 40 根）
        u.clear(ciBars);
        var max = 0;
        list.forEach(function (it) { if (it.balance > max) max = it.balance; });
        var step = Math.max(1, Math.ceil(list.length / 40));
        list.forEach(function (it, idx) {
          if (idx % step !== 0 && idx !== list.length - 1) return;
          var h = max > 0 ? Math.max(2, Math.round(it.balance / max * 100)) : 2;
          var hp = it.balance > 0 ? Math.max(1, Math.min(h, Math.round(it.contribute / it.balance * h))) : h;
          var hi = Math.max(0, h - hp);
          ciBars.appendChild(u.el('div', {
            class: 'bar-col',
            title: '第 ' + u.numStr(it.year, 6) + ' 年：终值 ' + money(it.balance) + '（投入 ' + money(it.contribute) + '，收益 ' + money(it.interest) + '）'
          },
            u.el('div', { class: 'bar-seg interest', style: { height: hi + '%' } }),
            u.el('div', { class: 'bar-seg principal', style: { height: hp + '%' } })
          ));
        });
        u.clear(ciAxis);
        ciAxis.appendChild(u.el('span', { text: list.length ? '第 1 年' : '' }));
        ciAxis.appendChild(u.el('span', { text: list.length ? '第 ' + u.numStr(t, 6) + ' 年' : '' }));

        u.clear(ciTable.tbody);
        list.forEach(function (it) {
          ciTable.tbody.appendChild(u.el('tr', {},
            u.el('td', { class: 'num', text: u.numStr(it.year, 6) }),
            u.el('td', { class: 'num', text: money(it.contribute) }),
            u.el('td', { class: 'num', text: money(it.balance) }),
            u.el('td', { class: 'num', text: money(it.interest) })
          ));
        });
      }

      var compoundPanel = u.el('div', {},
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '复利参数'),
          u.el('div', { class: 'field-row' },
            cp.principal.node, cp.rate.node, cp.years.node, freqField, cp.contrib.node
          ),
          ciError
        ),
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '计算结果'),
          u.el('div', { class: 'fin-kpis' }, ciKpis.finalValue.el, ciKpis.totalContrib.el, ciKpis.totalInterest.el, ciKpis.effectiveRate.el),
          ciBars,
          ciAxis,
          u.el('div', { class: 'legend' },
            u.el('span', { class: 'legend-item' }, u.el('span', { class: 'legend-dot principal' }), '累计投入本金'),
            u.el('span', { class: 'legend-item' }, u.el('span', { class: 'legend-dot interest' }), '累计收益（利息）'),
            u.el('span', { class: 'muted' }, '柱高 = 期末终值；悬停可看每年明细')
          )
        ),
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '逐年成长表'),
          ciTable.wrap,
          u.el('div', { class: 'hint mt-8' }, '公式：终值 = 本金 × (1 + r/m)^(m×t) + 每期追加 × [((1 + r/m)^(m×t) − 1) ÷ (r/m)]；每期追加按期末年金计算。')
        )
      );

      /* ================= 贷款面板 ================= */

      var ln = {
        amount: numField('贷款金额（元）', 'loan-amount', 1000000, '例如 1000000'),
        rate: numField('年利率（%）', 'loan-rate', 3.9, '例如 3.9'),
        term: numField('期限', 'loan-term', 30, '例如 30')
      };
      var termUnit = u.el('select', { class: 'select', id: 'loan-term-unit', 'aria-label': '期限单位' },
        u.el('option', { value: 'year' }, '年'),
        u.el('option', { value: 'month' }, '月')
      );
      var termField = u.field('期限单位', termUnit);
      termField.style.flex = '0 1 110px';

      var method = 'equalPayment';
      var methodWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '还款方式' });
      var methodChips = {};
      [['equalPayment', '等额本息（每月还款额相同）'], ['equalPrincipal', '等额本金（每月本金相同，月供递减）']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () { method = pair[0]; runLoan(); });
        methodChips[pair[0]] = chip;
        methodWrap.appendChild(chip);
      });

      var lnError = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var lnKpis = {
        monthly: kpi('月供（等额本息）', true),
        first: kpi('首月还款', true),
        last: kpi('末月还款'),
        totalInterest: kpi('总利息'),
        totalPayment: kpi('还款总额'),
        interestRatio: kpi('利息占比')
      };
      var stackPrincipal = u.el('span', { class: 'seg principal' });
      var stackInterest = u.el('span', { class: 'seg interest' });
      var stackBar = u.el('div', { class: 'stack-bar', 'aria-label': '本金与利息占比' }, stackPrincipal, stackInterest);
      var stackLegend = u.el('div', { class: 'legend' });
      var lnTable = tableShell([
        { text: '期数', num: true }, { text: '还款额', num: true }, { text: '本金', num: true }, { text: '利息', num: true }, { text: '剩余本金', num: true }
      ]);
      var scheduleMode = 'year';
      var schedWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '明细粒度' });
      var schedChips = {};
      [['year', '按年'], ['month', '按月']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () { scheduleMode = pair[0]; runLoan(); });
        schedChips[pair[0]] = chip;
        schedWrap.appendChild(chip);
      });

      function runLoan() {
        var amount = parseNum(ln.amount.input.value);
        var rate = parseNum(ln.rate.input.value);
        var term = parseNum(ln.term.input.value);
        var unit = termUnit.value;
        lnError.hidden = true;
        Object.keys(methodChips).forEach(function (k) {
          methodChips[k].setAttribute('aria-pressed', k === method ? 'true' : 'false');
        });
        Object.keys(schedChips).forEach(function (k) {
          schedChips[k].setAttribute('aria-pressed', k === scheduleMode ? 'true' : 'false');
        });

        var err = null;
        var months = null;
        if (amount === null) err = '贷款金额必须是数字';
        else if (amount <= 0) err = '贷款金额必须大于 0';
        else if (rate === null) err = '年利率必须是数字';
        else if (rate < 0 || rate > 100) err = '年利率请在 0% 到 100% 之间';
        else if (term === null) err = '期限必须是数字';
        else {
          months = unit === 'year' ? Math.round(term * 12) : Math.round(term);
          if (months < 1) err = '期限至少为 1 个月';
          else if (months > 600) err = '期限最长支持 600 个月（50 年）';
        }
        if (err) {
          lnError.hidden = false;
          lnError.textContent = err;
          Object.keys(lnKpis).forEach(function (k) { lnKpis[k].set('—'); });
          u.clear(lnTable.tbody);
          stackPrincipal.style.width = '0%';
          stackInterest.style.width = '0%';
          u.clear(stackLegend);
          return;
        }

        var opts = { amount: amount, annualRatePct: rate, months: months, method: method };
        var res = finance.loan(opts);
        var rows = finance.loanSchedule(opts);

        if (res.method === 'equalPayment') {
          lnKpis.monthly.set(money(res.monthly));
          lnKpis.first.set(money(res.firstMonth.payment));
          lnKpis.last.set(money(res.monthly));
          lnKpis.monthly.el.querySelector('.kpi-label').textContent = '月供（每月固定）';
          lnKpis.first.el.hidden = true;
          lnKpis.last.el.hidden = true;
        } else {
          lnKpis.monthly.set(money(res.firstPayment));
          lnKpis.monthly.el.querySelector('.kpi-label').textContent = '首月月供';
          lnKpis.first.el.hidden = false;
          lnKpis.last.el.hidden = false;
          lnKpis.first.set(money(res.firstPayment));
          lnKpis.first.el.querySelector('.kpi-label').textContent = '首月还款';
          lnKpis.last.set(money(res.lastPayment));
          lnKpis.last.el.querySelector('.kpi-label').textContent = '末月还款（每月递减 ' + money(res.decreasePerMonth) + '）';
        }
        lnKpis.totalInterest.set(money(res.totalInterest));
        lnKpis.totalPayment.set(money(res.totalPayment));
        lnKpis.interestRatio.set(u.fmtNum(res.totalInterest / res.totalPayment * 100, 2) + '%');

        var pPct = res.totalPayment > 0 ? amount / res.totalPayment * 100 : 0;
        stackPrincipal.style.width = pPct + '%';
        stackInterest.style.width = (100 - pPct) + '%';
        u.clear(stackLegend);
        stackLegend.appendChild(u.el('span', { class: 'legend-item' }, u.el('span', { class: 'legend-dot principal' }), '本金 ' + money(amount) + '（' + u.fmtNum(pPct, 1) + '%）'));
        stackLegend.appendChild(u.el('span', { class: 'legend-item' }, u.el('span', { class: 'legend-dot interest' }), '利息 ' + money(res.totalInterest) + '（' + u.fmtNum(100 - pPct, 1) + '%）'));

        // 明细表
        u.clear(lnTable.tbody);
        if (scheduleMode === 'year') {
          var yearly = finance.yearlyFromMonthly(rows);
          yearly.forEach(function (y, i) {
            lnTable.tbody.appendChild(u.el('tr', {},
              u.el('td', { class: 'num', text: '第 ' + y.year + ' 年' }),
              u.el('td', { class: 'num', text: money(y.payment) }),
              u.el('td', { class: 'num', text: money(y.principal) }),
              u.el('td', { class: 'num', text: money(y.interest) }),
              u.el('td', { class: 'num', text: money(y.balance) })
            ));
          });
        } else {
          rows.forEach(function (r) {
            lnTable.tbody.appendChild(u.el('tr', {},
              u.el('td', { class: 'num', text: '第 ' + r.period + ' 期' }),
              u.el('td', { class: 'num', text: money(r.payment) }),
              u.el('td', { class: 'num', text: money(r.principal) }),
              u.el('td', { class: 'num', text: money(r.interest) }),
              u.el('td', { class: 'num', text: money(r.balance) })
            ));
          });
        }
      }

      var loanPanel = u.el('div', { hidden: true },
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '贷款参数'),
          u.el('div', { class: 'field-row' },
            ln.amount.node, ln.rate.node, ln.term.node, termField
          ),
          u.el('div', { class: 'field mt-12' },
            u.el('span', { class: 'label' }, '还款方式'),
            methodWrap
          ),
          lnError
        ),
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '计算结果'),
          u.el('div', { class: 'fin-kpis' },
            lnKpis.monthly.el, lnKpis.first.el, lnKpis.last.el,
            lnKpis.totalInterest.el, lnKpis.totalPayment.el, lnKpis.interestRatio.el),
          stackBar,
          stackLegend,
          u.el('div', { class: 'hint mt-8' }, '等额本息：月供 = 本金 × i × (1+i)^n ÷ ((1+i)^n − 1)，i 为月利率；等额本金：每月本金相同，月供逐月递减，总利息 = 本金 × i × (n+1) ÷ 2。')
        ),
        u.el('section', { class: 'panel' },
          u.el('div', { class: 'row-between' },
            u.el('h2', { class: 'panel-title', style: { marginBottom: '0' } }, '还款明细'),
            schedWrap
          ),
          u.el('div', { class: 'mt-12' }, lnTable.wrap)
        )
      );

      /* ================= 组装 ================= */

      root.appendChild(u.el('div', { class: 'row', style: { marginBottom: '16px' } },
        u.el('span', { class: 'label' }, '计算类型'), modeWrap));
      root.appendChild(compoundPanel);
      root.appendChild(loanPanel);
      modeChips.compound.setAttribute('aria-pressed', 'true');
      modeChips.loan.setAttribute('aria-pressed', 'false');

      var debouncedCompound = u.debounce(runCompound, 60);
      var debouncedLoan = u.debounce(runLoan, 120);
      [cp.principal.input, cp.rate.input, cp.years.input, cp.contrib.input].forEach(function (el) {
        el.addEventListener('input', debouncedCompound);
      });
      freqSel.addEventListener('change', runCompound);
      [ln.amount.input, ln.rate.input, ln.term.input].forEach(function (el) {
        el.addEventListener('input', debouncedLoan);
      });
      termUnit.addEventListener('change', runLoan);

      runCompound();
      runLoan();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
