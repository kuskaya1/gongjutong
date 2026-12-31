/*
 * 工具通 · 哈希计算
 * MD5（纯 JS）/ SHA-1 / SHA-256 / SHA-384 / SHA-512（Web Crypto 优先，纯 JS 回退）
 * 支持文本（UTF-8）与十六进制字节输入、十六进制大小写切换、逐行复制、期望值比对
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore;
  var B = TC.bytes;

  var ALGOS = [
    { id: 'md5', name: 'MD5', bits: 128, subtle: null },
    { id: 'sha1', name: 'SHA-1', bits: 160, subtle: 'SHA-1' },
    { id: 'sha256', name: 'SHA-256', bits: 256, subtle: 'SHA-256' },
    { id: 'sha384', name: 'SHA-384', bits: 384, subtle: 'SHA-384' },
    { id: 'sha512', name: 'SHA-512', bits: 512, subtle: 'SHA-512' }
  ];

  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var h = bytes[i].toString(16);
      s += h.length === 1 ? '0' + h : h;
    }
    return s;
  }

  ToolHub.register({
    id: 'hash',
    name: '哈希计算',
    icon: '🛡️',
    category: 'generator',
    keywords: ['哈希', 'hash', 'md5', 'sha1', 'sha256', 'sha512', '摘要', '校验', 'checksum'],
    desc: '计算文本的 MD5、SHA-1、SHA-256、SHA-384、SHA-512 摘要，支持大小写切换与比对。',
    mount: function (root) {
      var upper = false;
      var token = 0;
      var hashes = { md5: '', sha1: '', sha256: '', sha384: '', sha512: '' };
      var hexMode = false;

      /* ---------- 输入 ---------- */
      var input = u.el('textarea', {
        class: 'textarea code', id: 'hash-input', spellcheck: 'false',
        placeholder: '在此输入或粘贴要计算哈希的文本…'
      });
      var hexChk = u.el('input', { type: 'checkbox' });
      var byteInfo = u.el('div', { class: 'hint mt-8' }, '输入 0 字节');
      var inputError = u.el('div', { class: 'msg err mt-8', role: 'alert', hidden: true });
      var engineNote = u.el('div', { class: 'hint mt-8' });

      /* ---------- 大小写切换 ---------- */
      var caseWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '十六进制大小写' });
      var caseLower = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'true' }, '小写 a-f');
      var caseUpper = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' }, '大写 A-F');
      caseLower.addEventListener('click', function () { upper = false; renderValues(); });
      caseUpper.addEventListener('click', function () { upper = true; renderValues(); });
      caseWrap.appendChild(caseLower);
      caseWrap.appendChild(caseUpper);

      /* ---------- 结果表 ---------- */
      var table = u.el('table', { class: 'table hash-table' });
      table.appendChild(u.el('thead', {},
        u.el('tr', {},
          u.el('th', { text: '算法' }),
          u.el('th', { text: '哈希值（十六进制）' }),
          u.el('th', { class: 'act', text: '操作' })
        )
      ));
      var tbody = u.el('tbody');
      var valueEls = {};
      ALGOS.forEach(function (a) {
        var val = u.el('span', { class: 'h-val', text: '—' });
        valueEls[a.id] = val;
        var copy = u.copyBtn(function () { return hashes[a.id] ? (upper ? hashes[a.id].toUpperCase() : hashes[a.id]) : ''; }, '复制', { small: true, ariaLabel: '复制 ' + a.name + ' 结果' });
        tbody.appendChild(u.el('tr', {},
          u.el('td', { class: 'alg-cell' }, a.name, u.el('div', { class: 'hint', text: a.bits + ' 位' })),
          u.el('td', { class: 'hash-cell' }, val),
          u.el('td', { class: 'act' }, copy)
        ));
      });
      table.appendChild(tbody);
      var tableWrap = u.el('div', { class: 'table-wrap' }, table);

      /* ---------- 比对 ---------- */
      var compareInput = u.el('input', {
        type: 'text', class: 'input code', id: 'hash-compare', spellcheck: 'false', autocomplete: 'off',
        placeholder: '粘贴一个期望的哈希值，自动与上方结果比对…'
      });
      var compareBadge = u.el('span', { class: 'badge', hidden: true });

      function applyCase(h) { return upper ? h.toUpperCase() : h; }

      function renderValues() {
        caseLower.setAttribute('aria-pressed', upper ? 'false' : 'true');
        caseUpper.setAttribute('aria-pressed', upper ? 'true' : 'false');
        ALGOS.forEach(function (a) {
          valueEls[a.id].textContent = hashes[a.id] ? applyCase(hashes[a.id]) : '—';
        });
        updateCompare();
      }

      function updateCompare() {
        var want = compareInput.value.replace(/\s+/g, '').toLowerCase();
        if (!want) { compareBadge.hidden = true; return; }
        var hit = null;
        for (var i = 0; i < ALGOS.length; i++) {
          if (hashes[ALGOS[i].id] && hashes[ALGOS[i].id].toLowerCase() === want) { hit = ALGOS[i]; break; }
        }
        compareBadge.hidden = false;
        if (hit) {
          compareBadge.className = 'badge ok';
          compareBadge.textContent = '✓ 与 ' + hit.name + ' 结果一致';
        } else {
          compareBadge.className = 'badge err';
          compareBadge.textContent = '✗ 与以上 5 种结果均不一致';
        }
      }

      function setHash(id, hex) {
        hashes[id] = hex;
        valueEls[id].textContent = applyCase(hex);
      }

      function clearHashes() {
        ALGOS.forEach(function (a) { hashes[a.id] = ''; valueEls[a.id].textContent = '—'; });
      }

      function bytesFromInput() {
        if (hexMode) {
          var b = B.fromHex(input.value);
          if (b === null) throw new Error('十六进制格式无效：只能包含 0-9、a-f、A-F 以及空白 / 冒号 / 逗号 / 连字符，且有效字符数必须为偶数。');
          return b;
        }
        return B.utf8Encode(input.value);
      }

      function compute() {
        var my = ++token;
        var bytes;
        try {
          bytes = bytesFromInput();
        } catch (e) {
          inputError.hidden = false;
          inputError.textContent = e.message;
          clearHashes();
          byteInfo.textContent = '输入 0 字节';
          return;
        }
        inputError.hidden = true;
        byteInfo.textContent = '输入 ' + u.fmtInt(bytes.length) + ' 字节' + (hexMode ? '（按十六进制解析）' : '（UTF-8）');

        if (bytes.length === 0 && !hexMode && input.value === '') {
          clearHashes();
          engineNote.textContent = '输入文本后自动计算；所有计算均在本地完成，内容不会上传。';
          return;
        }

        // MD5：始终使用纯 JS 实现
        setHash('md5', toHex(TC.md5(bytes)));
        updateCompare();

        var subtle = g.crypto && g.crypto.subtle && typeof g.crypto.subtle.digest === 'function';
        if (!subtle) {
          engineNote.textContent = '当前环境不支持 Web Crypto（如部分 file:// 环境），SHA 系列已自动改用内置纯 JS 实现计算，结果完全一致。';
          ['sha1', 'sha256', 'sha384', 'sha512'].forEach(function (id) { setHash(id, toHex(TC[id](bytes))); });
          updateCompare();
          return;
        }
        engineNote.textContent = 'MD5 使用内置纯 JS 实现；SHA 系列使用浏览器 Web Crypto 计算（不可用时自动回退内置实现）。';
        ALGOS.forEach(function (a) {
          if (!a.subtle) return;
          var p;
          try {
            p = g.crypto.subtle.digest(a.subtle, bytes);
          } catch (e) {
            setHash(a.id, toHex(TC[a.id](bytes)));
            updateCompare();
            return;
          }
          Promise.resolve(p).then(function (buf) {
            if (my !== token) return; // 已有更新的输入，丢弃过期结果
            setHash(a.id, toHex(new Uint8Array(buf)));
            updateCompare();
          }, function () {
            if (my !== token) return;
            setHash(a.id, toHex(TC[a.id](bytes)));
            updateCompare();
          });
        });
      }

      var debounced = u.debounce(compute, 120);
      input.addEventListener('input', debounced);
      hexChk.addEventListener('change', function () {
        hexMode = hexChk.checked;
        input.placeholder = hexMode ? '输入十六进制字节，例如 48 65 6c 6c 6f（即 "Hello"）' : '在此输入或粘贴要计算哈希的文本…';
        compute();
      });
      compareInput.addEventListener('input', updateCompare);

      var copyAll = u.copyBtn(function () {
        if (!hashes.md5) return '';
        return ALGOS.map(function (a) { return a.name + ': ' + applyCase(hashes[a.id]); }).join('\n');
      }, '复制全部', { primary: true });
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { input.value = ''; compute(); input.focus(); }
      }, '清空');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入'),
        input,
        u.el('div', { class: 'checks mt-12' }, u.check('按十六进制字节解析输入（适合计算文件 / 二进制的哈希）', hexChk)),
        byteInfo,
        inputError
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('div', { class: 'row-between' },
          u.el('h2', { class: 'panel-title', style: { marginBottom: '0' } }, '哈希结果'),
          caseWrap
        ),
        u.el('div', { class: 'mt-12' }, tableWrap),
        u.el('div', { class: 'toolbar mt-12' }, copyAll, clearBtn),
        engineNote
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '哈希比对'),
        u.el('div', { class: 'row' },
          u.el('div', { class: 'grow' }, u.field('期望的哈希值', compareInput)),
          compareBadge
        ),
        u.el('div', { class: 'hint mt-8' }, '大小写不敏感，自动忽略空格与换行；比对仅在本机进行。')
      ));

      engineNote.textContent = '输入文本后自动计算；所有计算均在本地完成，内容不会上传。';
      compute();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
