/*
 * 工具通 · UUID 生成器
 * UUID v4（crypto.getRandomValues）、ULID（48 位时间 + 80 位随机）、NanoID 风格短 ID
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var id = TC.id = {};

  function getCrypto() {
    var c = g.crypto || g.msCrypto;
    if (!c || typeof c.getRandomValues !== 'function') {
      throw new Error('当前环境不支持 crypto.getRandomValues，无法生成安全随机数');
    }
    return c;
  }

  id.randomBytes = function (n) {
    var arr = new Uint8Array(n);
    getCrypto().getRandomValues(arr);
    return arr;
  };

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var h = bytes[i].toString(16);
      s += h.length === 1 ? '0' + h : h;
    }
    return s;
  }

  // UUID v4（RFC 4122 / 9562）：小写、带连字符
  id.uuid4 = function () {
    var b = id.randomBytes(16);
    b[6] = (b[6] & 0x0F) | 0x40; // version 4
    b[8] = (b[8] & 0x3F) | 0x80; // variant 10xx
    var h = toHex(b);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  };

  var CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

  // 把字节流按 5 bit 一组编码为 Crockford Base32（固定 chars 位）
  // 要点：1) 逐字节后把 buffer 收敛到剩余位数，避免超过 32 位时位运算溢出；
  //       2) 目标位数多于数据位数时（ULID 的 48 位时间放进 10 字符 = 50 位）先补高位 0，
  //          否则低位的残余比特会错位（数值放大 4 倍）。
  function encodeBase32(bytes, chars) {
    var out = '';
    var totalBits = chars * 5;
    var dataBits = bytes.length * 8;
    var bits = totalBits > dataBits ? totalBits - dataBits : 0;
    var buffer = 0;
    for (var i = 0; i < bytes.length; i++) {
      buffer = (buffer << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        out += CROCKFORD.charAt((buffer >>> bits) & 31);
      }
      buffer &= (1 << bits) - 1;
    }
    if (bits > 0) out += CROCKFORD.charAt((buffer << (5 - bits)) & 31);
    return out.slice(0, chars);
  }

  // ULID：26 字符（10 位时间 + 16 位随机），默认大写
  id.ulid = function (nowMs) {
    var ms = nowMs === undefined ? Date.now() : nowMs;
    var t = new Uint8Array(6);
    var v = Math.floor(ms);
    for (var i = 5; i >= 0; i--) {
      t[i] = v % 256;
      v = Math.floor(v / 256);
    }
    return encodeBase32(t, 10) + encodeBase32(id.randomBytes(10), 16);
  };

  // NanoID 默认字母表（64 字符），长度默认 21
  var NANO_ALPHABET = 'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';

  id.nanoAlphabet = NANO_ALPHABET;

  id.nanoid = function (size) {
    var len = size || 21;
    var bytes = id.randomBytes(len);
    var out = '';
    for (var i = 0; i < len; i++) {
      out += NANO_ALPHABET.charAt(bytes[i] & 63); // 64 字符表，& 63 无偏
    }
    return out;
  };

  id.formatUuid = function (uuid, upper, noHyphen) {
    var s = upper ? uuid.toUpperCase() : uuid.toLowerCase();
    return noHyphen ? s.replace(/-/g, '') : s;
  };

  ToolHub.register({
    id: 'uuid',
    name: 'UUID 生成器',
    icon: '🆔',
    category: 'generator',
    keywords: ['uuid', 'guid', 'ulid', 'nanoid', '唯一', 'id', '随机', '短id'],
    desc: '批量生成 UUID v4、ULID 与 NanoID 风格短 ID，支持大写与去连字符。',
    mount: function (root) {
      var type = 'uuid';
      var lastList = [];

      var typeWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': 'ID 类型' });
      var typeChips = {};
      [['uuid', 'UUID v4'], ['ulid', 'ULID（26 位）'], ['nano', 'NanoID（21 位）']].forEach(function (pair) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, pair[1]);
        chip.addEventListener('click', function () { type = pair[0]; updateTypeHint(); generate(); });
        typeChips[pair[0]] = chip;
        typeWrap.appendChild(chip);
      });

      var typeHint = u.el('div', { class: 'hint mt-8' });
      var TYPE_HINTS = {
        uuid: 'UUID v4：122 位随机数，共 2^122 种可能，碰撞概率可忽略；使用 crypto.getRandomValues 生成（非 Math.random）。',
        ulid: 'ULID：前 10 位为毫秒时间戳（Crockford Base32），后 16 位为 80 位随机数；按字典序即按时间序，适合做数据库主键。',
        nano: 'NanoID 风格：21 位短 ID，字符表 64 个（A-Z a-z 0-9 _ -），总组合数 64^21 ≈ 2^126，与 UUID v4 相当但更短。'
      };

      var countInput = u.el('input', { type: 'number', class: 'input', id: 'uuid-count', min: '1', max: '100', step: '1', value: '5', inputmode: 'numeric' });
      countInput.style.maxWidth = '110px';
      var upperChk = u.el('input', { type: 'checkbox' });
      var noHyphenChk = u.el('input', { type: 'checkbox' });

      var errorEl = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var out = u.el('pre', { class: 'out tall id-out', 'data-placeholder': '生成的 ID 会显示在这里' });
      var infoEl = u.el('div', { class: 'hint mt-8' });

      var uuidOnlyWrap = u.el('div', { class: 'checks mt-12' },
        u.check('大写（ULID 本就为大写）', upperChk),
        u.check('去掉连字符（仅 UUID）', noHyphenChk)
      );

      function updateTypeHint() {
        typeHint.textContent = TYPE_HINTS[type];
        Object.keys(typeChips).forEach(function (k) {
          typeChips[k].setAttribute('aria-pressed', k === type ? 'true' : 'false');
        });
        noHyphenChk.disabled = type !== 'uuid';
      }

      function generate() {
        errorEl.hidden = true;
        var count = Math.floor(Number(countInput.value));
        if (!isFinite(count) || count < 1 || count > 100) {
          errorEl.hidden = false;
          errorEl.textContent = '生成数量需为 1–100 之间的整数。';
          return;
        }
        var list = [];
        try {
          for (var i = 0; i < count; i++) {
            if (type === 'uuid') {
              list.push(id.formatUuid(id.uuid4(), upperChk.checked, noHyphenChk.checked));
            } else if (type === 'ulid') {
              var ul = id.ulid();
              list.push(upperChk.checked ? ul : ul.toLowerCase());
            } else {
              var nid = id.nanoid(21);
              list.push(upperChk.checked ? nid.toUpperCase() : nid);
            }
          }
        } catch (e) {
          errorEl.hidden = false;
          errorEl.textContent = '生成失败：' + (e && e.message ? e.message : String(e));
          return;
        }
        lastList = list;
        out.textContent = list.join('\n');
        infoEl.textContent = '已生成 ' + list.length + ' 个' + (type === 'uuid' ? ' UUID v4' : type === 'ulid' ? ' ULID' : ' NanoID') +
          ' · 每条 ' + list[0].length + ' 个字符';
      }

      var generateBtn = u.el('button', { type: 'button', class: 'btn primary', onclick: generate }, '重新生成');
      var copyBtn = u.copyBtn(function () { return lastList.join('\n'); }, '复制全部');

      countInput.addEventListener('input', generate);
      upperChk.addEventListener('change', generate);
      noHyphenChk.addEventListener('change', generate);

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '生成选项'),
        u.el('div', { class: 'field' },
          u.el('span', { class: 'label' }, '类型'),
          typeWrap
        ),
        typeHint,
        u.el('div', { class: 'field-row mt-12' },
          u.field('数量（1–100）', countInput),
          u.field('快捷数量', u.el('div', { class: 'toolbar' },
            u.el('button', { type: 'button', class: 'btn sm', onclick: function () { countInput.value = '1'; generate(); } }, '1 个'),
            u.el('button', { type: 'button', class: 'btn sm', onclick: function () { countInput.value = '5'; generate(); } }, '5 个'),
            u.el('button', { type: 'button', class: 'btn sm', onclick: function () { countInput.value = '20'; generate(); } }, '20 个'),
            u.el('button', { type: 'button', class: 'btn sm', onclick: function () { countInput.value = '100'; generate(); } }, '100 个')
          ))
        ),
        uuidOnlyWrap,
        errorEl,
        u.el('div', { class: 'toolbar mt-12' }, generateBtn)
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '生成结果'),
        out,
        infoEl,
        u.el('div', { class: 'toolbar mt-12' }, copyBtn)
      ));

      updateTypeHint();
      generate();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
