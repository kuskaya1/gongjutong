/*
 * 工具通 · 时间戳转换
 * 秒 / 毫秒自动识别并双向转换；本地 / UTC / ISO / 相对时间；当前时间实时刷新
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var time = TC.time = {};

  function p2(n) { return n < 10 ? '0' + n : String(n); }

  time.pad2 = p2;

  // 识别时间戳单位：10 位及以下数字按「秒」，11 位及以上按「毫秒」
  time.detectUnit = function (str) {
    var s = String(str === null || str === undefined ? '' : str).trim();
    if (!/^-?\d+$/.test(s)) return null;
    var digits = s.replace('-', '').length;
    return digits <= 10 ? 's' : 'ms';
  };

  time.formatLocal = function (ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' +
      p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  };

  time.formatUTC = function (ms) {
    var d = new Date(ms);
    return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' +
      p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) + ':' + p2(d.getUTCSeconds());
  };

  time.formatLocalInput = function (ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' +
      p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  };

  time.tzLabel = function (ms) {
    var d = new Date(ms);
    var off = -d.getTimezoneOffset();
    var sign = off >= 0 ? '+' : '-';
    var abs = Math.abs(off);
    return 'UTC' + sign + p2(Math.floor(abs / 60)) + ':' + p2(abs % 60);
  };

  time.weekday = function (ms) {
    return '星期' + '日一二三四五六'.charAt(new Date(ms).getDay());
  };

  time.relative = function (ms, now) {
    now = now === undefined ? Date.now() : now;
    var diff = ms - now;
    var abs = Math.abs(diff);
    var future = diff > 0;
    var sec = Math.round(abs / 1000);
    if (sec < 10) return '刚刚';
    var tail = future ? '后' : '前';
    if (sec < 60) return sec + ' 秒' + tail;
    var min = Math.floor(sec / 60);
    if (min < 60) return min + ' 分钟' + tail;
    var hr = Math.floor(min / 60);
    if (hr < 24) return hr + ' 小时' + tail;
    var day = Math.floor(hr / 24);
    if (day < 30) return day + ' 天' + tail;
    if (day < 365) return Math.floor(day / 30) + ' 个月' + tail;
    return Math.floor(day / 365) + ' 年' + tail;
  };

  /*
   * 解析日期文本 → { ok, ms }
   * 支持：时间戳、now、YYYY-MM-DD[ HH:mm[:ss]][Z|±hh:mm]、ISO 8601、常见英文/斜杠日期格式
   * 不带时区的日期时间一律按本地时间解析（日期文本默认本地更符合直觉）。
   */
  time.parseDate = function (input) {
    var s = String(input === null || input === undefined ? '' : input).trim();
    if (s === '') return { ok: false, reason: 'empty' };
    if (/^now$/i.test(s) || s === '现在') return { ok: true, ms: Date.now() };
    if (/^-?\d{10}$/.test(s)) return { ok: true, ms: Number(s) * 1000 };
    if (/^-?\d{11,16}$/.test(s)) return { ok: true, ms: Number(s) };

    var m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(s);
    if (m) {
      var Y = +m[1], Mo = +m[2], D = +m[3];
      var h = m[4] !== undefined ? +m[4] : 0;
      var mi = m[5] !== undefined ? +m[5] : 0;
      var se = m[6] !== undefined ? +m[6] : 0;
      var msPart = m[7] ? Number((m[7] + '00').slice(0, 3)) : 0;
      var tz = m[8];
      if (Mo < 1 || Mo > 12 || D < 1 || D > 31 || h > 23 || mi > 59 || se > 59) return { ok: false, reason: 'range' };
      if (tz) {
        var offsetMin = 0;
        if (tz.toUpperCase() !== 'Z') {
          var sign = tz.charAt(0) === '-' ? -1 : 1;
          var digits = tz.slice(1).replace(':', '');
          offsetMin = sign * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4)));
        }
        var utcMs = Date.UTC(Y, Mo - 1, D, h, mi, se, msPart) - offsetMin * 60000;
        var chk = new Date(utcMs + offsetMin * 60000);
        if (chk.getUTCFullYear() !== Y || chk.getUTCMonth() !== Mo - 1 || chk.getUTCDate() !== D) return { ok: false, reason: 'invalid-day' };
        return { ok: true, ms: utcMs };
      }
      var d = new Date(Y, Mo - 1, D, h, mi, se, msPart);
      if (d.getFullYear() !== Y || d.getMonth() !== Mo - 1 || d.getDate() !== D) return { ok: false, reason: 'invalid-day' };
      return { ok: true, ms: d.getTime() };
    }

    var parsed = Date.parse(s);
    if (!isNaN(parsed)) return { ok: true, ms: parsed };
    return { ok: false, reason: 'unrecognized' };
  };

  ToolHub.register({
    id: 'timestamp',
    name: '时间戳转换',
    icon: '⏱️',
    category: 'codec',
    keywords: ['时间戳', 'timestamp', 'unix', '时间', '日期', 'utc', 'iso', '毫秒', '秒'],
    desc: 'Unix 时间戳与日期时间双向转换，秒 / 毫秒自动识别，同时给出本地、UTC、ISO 与相对时间。',
    mount: function (root) {
      /* ---------- 当前时间 ---------- */
      var clockBig = u.el('span', { class: 'ts-big' });
      var clockDate = u.el('span', { class: 'ts-date' });
      var clockSec = u.el('span', { class: 'ts-date' });
      var clockMs = u.el('span', { class: 'ts-date' });
      var clockUtc = u.el('span', { class: 'ts-date' });
      var clockBox = u.el('div', { class: 'ts-clock' },
        u.el('div', { class: 'row-between', style: { width: '100%' } },
          u.el('div', { class: 'row' }, u.el('span', { class: 'tag' }, '当前时间'), clockBig, clockDate),
          u.el('div', { class: 'row' },
            u.copyBtn(function () { return String(Math.floor(Date.now() / 1000)); }, '复制秒'),
            u.copyBtn(function () { return String(Date.now()); }, '复制毫秒')
          )
        ),
        u.el('div', { class: 'row', style: { width: '100%' } }, clockSec, clockMs, clockUtc)
      );

      function tick() {
        var now = Date.now();
        var d = new Date(now);
        clockBig.textContent = p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
        clockDate.textContent = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + time.weekday(now) + ' ' + time.tzLabel(now);
        clockSec.textContent = '秒：' + Math.floor(now / 1000);
        clockMs.textContent = '毫秒：' + now;
        clockUtc.textContent = 'UTC：' + time.formatUTC(now);
      }

      /* ---------- 时间戳 → 日期 ---------- */
      var tsInput = u.el('input', {
        type: 'text', inputmode: 'numeric', class: 'input code', id: 'ts-input', spellcheck: 'false', autocomplete: 'off',
        placeholder: '例如 1700000000（秒）或 1700000000000（毫秒）'
      });
      var tsError = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      function rcard(label) {
        var value = u.el('div', { class: 'res-value', text: '—' });
        return { el: u.el('div', { class: 'res-card' }, u.el('div', { class: 'res-label', text: label }), value), set: function (v) { value.textContent = v; } };
      }
      var tsCards = {
        local: rcard('本地时间'),
        utc: rcard('UTC 时间'),
        iso: rcard('ISO 8601'),
        week: rcard('星期'),
        rel: rcard('相对现在'),
        unit: rcard('解析为')
      };
      var tsGrid = u.el('div', { class: 'res-grid mt-12' },
        tsCards.local.el, tsCards.utc.el, tsCards.iso.el, tsCards.week.el, tsCards.rel.el, tsCards.unit.el);

      function tsToDate() {
        var raw = tsInput.value.trim();
        if (raw === '') {
          tsError.hidden = true;
          tsCards.local.set('—'); tsCards.utc.set('—'); tsCards.iso.set('—'); tsCards.week.set('—'); tsCards.rel.set('—'); tsCards.unit.set('—');
          return;
        }
        var unit = time.detectUnit(raw);
        if (!unit) {
          tsError.hidden = false;
          tsError.textContent = '请输入纯数字时间戳（如 1700000000 或 1700000000000），不要包含字母、小数点或其他符号。';
          tsCards.local.set('—'); tsCards.utc.set('—'); tsCards.iso.set('—'); tsCards.week.set('—'); tsCards.rel.set('—'); tsCards.unit.set('—');
          return;
        }
        var n = Number(raw);
        var ms = unit === 's' ? n * 1000 : n;
        var d = new Date(ms);
        if (isNaN(d.getTime())) {
          tsError.hidden = false;
          tsError.textContent = '时间戳超出可表示范围（有效范围约 1970 年 ± 27 万年）。';
          return;
        }
        tsError.hidden = true;
        tsCards.local.set(time.formatLocal(ms) + ' ' + time.tzLabel(ms));
        tsCards.utc.set(time.formatUTC(ms));
        tsCards.iso.set(d.toISOString());
        tsCards.week.set(time.weekday(ms));
        tsCards.rel.set(time.relative(ms, Date.now()));
        tsCards.unit.set(unit === 's' ? '秒（10 位及以下按秒）' : '毫秒（11 位及以上按毫秒）');
      }
      tsInput.addEventListener('input', tsToDate);

      var tsCopyFn = function () {
        var lines = [];
        ['本地时间', 'UTC 时间', 'ISO 8601', '星期', '相对现在', '解析为'].forEach(function (k) {
          var key = { '本地时间': 'local', 'UTC 时间': 'utc', 'ISO 8601': 'iso', '星期': 'week', '相对现在': 'rel', '解析为': 'unit' }[k];
          var v = tsCards[key].el.querySelector('.res-value').textContent;
          lines.push(k + '：' + v);
        });
        return lines.join('\n');
      };

      /* ---------- 日期 → 时间戳 ---------- */
      var datePicker = u.el('input', { type: 'datetime-local', class: 'input', id: 'ts-date-picker', step: '1' });
      datePicker.value = time.formatLocalInput(Date.now());
      var dateText = u.el('input', {
        type: 'text', class: 'input code', id: 'ts-date-text', spellcheck: 'false', autocomplete: 'off',
        placeholder: '或输入日期文本：2024-01-01 08:00:00 / 2024-01-01T08:00:00Z / now'
      });
      var dateError = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var dateCards = {
        sec: rcard('秒时间戳'),
        ms: rcard('毫秒时间戳'),
        iso: rcard('ISO 8601（UTC）'),
        local: rcard('本地时间'),
        rel: rcard('相对现在')
      };
      var dateGrid = u.el('div', { class: 'res-grid mt-12' }, dateCards.sec.el, dateCards.ms.el, dateCards.iso.el, dateCards.local.el, dateCards.rel.el);
      var lastGoodMs = null;

      function fillDateCards(ms) {
        lastGoodMs = ms;
        var d = new Date(ms);
        dateCards.sec.set(String(Math.floor(ms / 1000)));
        dateCards.ms.set(String(ms));
        dateCards.iso.set(d.toISOString());
        dateCards.local.set(time.formatLocal(ms) + ' ' + time.tzLabel(ms));
        dateCards.rel.set(time.relative(ms, Date.now()));
      }

      function dateToTs() {
        var txt = dateText.value.trim();
        var ms = null;
        if (txt !== '') {
          var r = time.parseDate(txt);
          if (!r.ok) {
            dateError.hidden = false;
            dateError.textContent = r.reason === 'invalid-day'
              ? '日期不存在（例如 2 月 30 日），请检查年月日。'
              : '无法识别的日期格式。支持：2024-01-01、2024-01-01 08:00:00、2024-01-01T08:00:00Z、2024/01/01、now 等。';
            ['sec', 'ms', 'iso', 'local', 'rel'].forEach(function (k) { dateCards[k].set('—'); });
            lastGoodMs = null;
            return;
          }
          dateError.hidden = true;
          ms = r.ms;
        } else {
          dateError.hidden = true;
          if (datePicker.value === '') {
            ['sec', 'ms', 'iso', 'local', 'rel'].forEach(function (k) { dateCards[k].set('—'); });
            lastGoodMs = null;
            return;
          }
          var dv = new Date(datePicker.value);
          if (isNaN(dv.getTime())) {
            dateError.hidden = false;
            dateError.textContent = '无法解析所选的日期时间。';
            return;
          }
          ms = dv.getTime();
        }
        fillDateCards(ms);
      }
      datePicker.addEventListener('input', function () { if (dateText.value.trim() !== '') { dateText.value = ''; } dateToTs(); });
      dateText.addEventListener('input', dateToTs);
      dateText.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          dateToTs();
          if (lastGoodMs !== null) u.toast('已解析为 ' + Math.floor(lastGoodMs / 1000) + '（秒）');
        }
      });

      /* ---------- 组装 ---------- */
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '当前时间'),
        clockBox
      ));

      root.appendChild(u.el('div', { class: 'split' },
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '时间戳 → 日期时间'),
          u.field('Unix 时间戳', tsInput, '秒级（10 位及以下）与毫秒级（11 位及以上）自动识别'),
          tsError,
          tsGrid,
          u.el('div', { class: 'toolbar mt-12' },
            u.copyBtn(tsCopyFn, '复制全部结果', { primary: true }),
            u.el('button', { type: 'button', class: 'btn', onclick: function () { tsInput.value = String(Date.now()); tsToDate(); } }, '填入当前毫秒'),
            u.el('button', { type: 'button', class: 'btn', onclick: function () { tsInput.value = String(Math.floor(Date.now() / 1000)); tsToDate(); } }, '填入当前秒')
          )
        ),
        u.el('section', { class: 'panel' },
          u.el('h2', { class: 'panel-title' }, '日期时间 → 时间戳'),
          u.field('选择日期时间（本地时区）', datePicker),
          u.field('或输入日期文本', dateText, '文本优先于选择器；不带时区的日期按本地时间解析'),
          dateError,
          dateGrid,
          u.el('div', { class: 'toolbar mt-12' },
            u.copyBtn(function () { return lastGoodMs === null ? '' : String(Math.floor(lastGoodMs / 1000)); }, '复制秒时间戳', { primary: true }),
            u.copyBtn(function () { return lastGoodMs === null ? '' : String(lastGoodMs); }, '复制毫秒时间戳'),
            u.el('button', { type: 'button', class: 'btn', onclick: function () { dateText.value = time.formatLocalInput(Date.now()).replace('T', ' '); dateToTs(); } }, '填入当前时间')
          )
        )
      ));

      tick();
      tsInput.value = String(Math.floor(Date.now() / 1000));
      tsToDate();
      dateToTs();

      var timer = g.setInterval(tick, 1000);
      return function cleanup() {
        g.clearInterval(timer);
      };
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
