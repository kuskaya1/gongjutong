/*
 * 工具通 · 随机密码生成器
 * 加密随机（crypto.getRandomValues + 拒绝采样）、每个勾选字符集至少出现一次、强度条与熵值提示
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var pw = TC.pw = {};

  var SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    digits: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.<>?/~'
  };
  // 易混淆字符：数字 0/1、字母 O/o/l/I、竖线、反引号、引号、分号、冒号、逗号、句点
  var AMBIGUOUS = '0OoIl1|`\'";:,.';

  pw.SETS = SETS;
  pw.AMBIGUOUS = AMBIGUOUS;

  function getCrypto() {
    var c = g.crypto || g.msCrypto;
    if (!c || typeof c.getRandomValues !== 'function') {
      throw new Error('当前环境不支持 crypto.getRandomValues，无法生成安全随机数');
    }
    return c;
  }

  // [0, max) 均匀随机整数（无模偏差）
  function randomInt(max) {
    if (max <= 1) return 0;
    var c = getCrypto();
    var buf = new Uint32Array(1);
    var limit = Math.floor(4294967296 / max) * max;
    for (;;) {
      c.getRandomValues(buf);
      if (buf[0] < limit) return buf[0] % max;
    }
  }

  function filterAmbiguous(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (AMBIGUOUS.indexOf(s.charAt(i)) < 0) out += s.charAt(i);
    }
    return out;
  }

  /*
   * generate({ length, upper, lower, digits, symbols, excludeAmbiguous })
   * → { password, poolSize, entropy, groupCount }
   * 约束：每个选中的字符集至少出现 1 个；长度不足以保证时抛错。
   */
  pw.generate = function (opts) {
    opts = opts || {};
    var length = Math.floor(Number(opts.length));
    if (!isFinite(length) || length < 1) throw new Error('密码长度至少为 1');
    if (length > 256) throw new Error('密码长度不能超过 256');
    var groups = [];
    var pool = '';
    var defs = [['upper', SETS.upper], ['lower', SETS.lower], ['digits', SETS.digits], ['symbols', SETS.symbols]];
    for (var i = 0; i < defs.length; i++) {
      if (!opts[defs[i][0]]) continue;
      var chars = opts.excludeAmbiguous ? filterAmbiguous(defs[i][1]) : defs[i][1];
      if (chars.length === 0) continue;
      groups.push(chars);
      pool += chars;
    }
    if (groups.length === 0) throw new Error('请至少选择一种字符集');
    if (length < groups.length) {
      throw new Error('密码长度不足：至少需要 ' + groups.length + ' 位，才能让所选的 ' + groups.length + ' 类字符都至少出现一次');
    }
    var chars = [];
    for (i = 0; i < groups.length; i++) {
      chars.push(groups[i].charAt(randomInt(groups[i].length)));
    }
    while (chars.length < length) {
      chars.push(pool.charAt(randomInt(pool.length)));
    }
    for (i = chars.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var t = chars[i]; chars[i] = chars[j]; chars[j] = t;
    }
    return {
      password: chars.join(''),
      poolSize: pool.length,
      entropy: length * Math.log(pool.length) / Math.LN2,
      groupCount: groups.length
    };
  };

  pw.strength = function (entropy) {
    if (entropy < 40) return { level: 1, label: '弱' };
    if (entropy < 60) return { level: 2, label: '中等' };
    if (entropy < 90) return { level: 3, label: '强' };
    return { level: 4, label: '很强' };
  };

  ToolHub.register({
    id: 'password',
    name: '随机密码生成器',
    icon: '🔑',
    category: 'generator',
    keywords: ['密码', 'password', '随机', '强度', '熵', '安全', '生成'],
    desc: '用加密级随机数生成强密码，可选字符集、长度与数量，显示强度条与熵值。',
    mount: function (root) {
      var lengthRange = u.el('input', { type: 'range', id: 'pw-length', min: '6', max: '64', step: '1', value: '16' });
      var lengthVal = u.el('span', { class: 'range-val', text: '16 位' });
      var countRange = u.el('input', { type: 'range', id: 'pw-count', min: '1', max: '20', step: '1', value: '1' });
      var countVal = u.el('span', { class: 'range-val', text: '1 个' });

      var chkUpper = u.el('input', { type: 'checkbox', checked: true });
      var chkLower = u.el('input', { type: 'checkbox', checked: true });
      var chkDigits = u.el('input', { type: 'checkbox', checked: true });
      var chkSymbols = u.el('input', { type: 'checkbox', checked: true });
      var chkExclude = u.el('input', { type: 'checkbox' });

      var pwdText = u.el('div', { class: 'pwd-text', id: 'pw-output', 'aria-live': 'polite' }, '—');
      var meterFill = u.el('div', { class: 'meter-fill' });
      var meterLabel = u.el('span', { class: 'meter-label', text: '—' });
      var meter = u.el('div', { class: 'meter' },
        u.el('div', { class: 'meter-track', role: 'img', 'aria-label': '密码强度' }, meterFill),
        meterLabel
      );
      var infoEl = u.el('div', { class: 'hint mt-8' });
      var errorEl = u.el('div', { class: 'msg err', role: 'alert', hidden: true });

      var currentList = [];

      function currentOpts() {
        return {
          length: Number(lengthRange.value),
          upper: chkUpper.checked,
          lower: chkLower.checked,
          digits: chkDigits.checked,
          symbols: chkSymbols.checked,
          excludeAmbiguous: chkExclude.checked
        };
      }

      function generate() {
        lengthVal.textContent = lengthRange.value + ' 位';
        countVal.textContent = countRange.value + ' 个';
        var opts = currentOpts();
        var count = Number(countRange.value);
        errorEl.hidden = true;
        try {
          var first = pw.generate(opts);
          var list = [first.password];
          for (var i = 1; i < count; i++) list.push(pw.generate(opts).password);
          currentList = list;
          pwdText.textContent = list.join('\n');
          var st = pw.strength(first.entropy);
          meterFill.style.width = Math.min(100, Math.round(first.entropy / 128 * 100)) + '%';
          meterFill.className = 'meter-fill lv' + st.level;
          meterLabel.textContent = st.label + ' · 熵 ≈ ' + first.entropy.toFixed(1) + ' bit';
          infoEl.textContent = '字符池 ' + first.poolSize + ' 个字符 · 每个已选字符集至少出现 1 次 · 已用 Fisher–Yates 洗牌打乱位置 · 全部字符由 crypto.getRandomValues 生成';
        } catch (e) {
          currentList = [];
          pwdText.textContent = '—';
          meterFill.style.width = '0%';
          meterFill.className = 'meter-fill';
          meterLabel.textContent = '—';
          infoEl.textContent = '';
          errorEl.hidden = false;
          errorEl.textContent = e.message;
        }
      }

      var copyBtn = u.copyBtn(function () { return currentList.join('\n'); }, '复制密码', { primary: true });
      var regenBtn = u.el('button', { type: 'button', class: 'btn', onclick: generate }, '↻ 重新生成');

      [lengthRange, countRange].forEach(function (el) { el.addEventListener('input', generate); });
      [chkUpper, chkLower, chkDigits, chkSymbols, chkExclude].forEach(function (el) {
        el.addEventListener('change', generate);
      });

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '生成结果'),
        pwdText,
        u.el('div', { class: 'mt-12' }, meter),
        infoEl,
        errorEl,
        u.el('div', { class: 'toolbar mt-12' }, regenBtn, copyBtn)
      ));

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '选项'),
        u.el('div', { class: 'field' },
          u.el('label', { class: 'label', for: 'pw-length' }, '密码长度'),
          u.el('div', { class: 'range-row' }, lengthRange, lengthVal)
        ),
        u.el('div', { class: 'field mt-12' },
          u.el('label', { class: 'label', for: 'pw-count' }, '生成数量'),
          u.el('div', { class: 'range-row' }, countRange, countVal)
        ),
        u.el('div', { class: 'field mt-12' },
          u.el('span', { class: 'label' }, '字符集（每个已选字符集至少出现一次）'),
          u.el('div', { class: 'checks' },
            u.check('大写字母 A-Z', chkUpper),
            u.check('小写字母 a-z', chkLower),
            u.check('数字 0-9', chkDigits),
            u.check('符号 !@#$…', chkSymbols),
            u.check('排除易混淆字符（0 O o 1 l I | 等）', chkExclude, '排除 0 O o I l 1 | 反引号 引号 分号 冒号 逗号 句点，方便人工抄写')
          )
        ),
        u.el('div', { class: 'hint mt-8' },
          '提示：熵值 = 长度 × log2(字符池大小)，是密码强度的理论上限估计；16 位全字符集约 105 bit，足以抵御离线暴力破解。')
      ));

      generate();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
