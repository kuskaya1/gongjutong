/*
 * 工具通 · JSON 格式化 / 校验
 * 独立实现的 JSON 语法校验器（精确定位行/列与原因）→ 格式化（2/4 空格 / Tab）→ 压缩 → 转义 / 去转义
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};
  var B = TC.bytes;

  /* ================= 纯函数：JSON 语法校验器 ================= */

  /*
   * validate(src) → { ok:true } | { ok:false, code, message, pos, line, col }
   * 逐字符递归下降，定位首个语法错误；错误信息为中文。
   */
  function validate(src) {
    src = String(src === null || src === undefined ? '' : src);
    if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1);
    var n = src.length;
    var i = 0;

    function fail(code, message, pos) {
      var e = new Error(message);
      e.jsonCode = code;
      e.jsonPos = pos === undefined ? i : pos;
      throw e;
    }

    function ws() {
      while (i < n) {
        var c = src.charCodeAt(i);
        if (c === 32 || c === 10 || c === 13 || c === 9) i++;
        else break;
      }
    }

    function isDigit(ch) { return ch >= '0' && ch <= '9'; }

    function parseString() {
      var start = i;
      i++;
      while (i < n) {
        var c = src.charCodeAt(i);
        if (c === 34) { i++; return; }
        if (c === 92) {
          i++;
          if (i >= n) fail('invalid-string', '字符串中的转义序列不完整：反斜杠后缺少字符', i - 1);
          var e = src.charAt(i);
          if (e === '"' || e === '\\' || e === '/' || e === 'b' || e === 'f' || e === 'n' || e === 'r' || e === 't') { i++; continue; }
          if (e === 'u') {
            var hex = src.substr(i + 1, 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('invalid-unicode', '无效的 \\u 转义：后面需要 4 位十六进制数字（0-9a-f）', i - 1);
            i += 5;
            continue;
          }
          fail('invalid-escape', '无效的转义序列 "\\' + e + '"', i - 1);
        }
        if (c < 0x20) {
          if (c === 10) fail('invalid-string', '字符串中不允许直接换行：请写成 \\n', i);
          if (c === 13) fail('invalid-string', '字符串中不允许直接回车：请用 \\r', i);
          if (c === 9) fail('invalid-string', '字符串中不允许直接出现制表符：请写成 \\t', i);
          fail('invalid-string', '字符串中包含未转义的控制字符（U+' + c.toString(16).toUpperCase() + '）', i);
        }
        i++;
      }
      fail('invalid-string', '字符串未闭合：缺少结尾的双引号 "', start);
    }

    function parseNumber() {
      var start = i;
      if (src.charAt(i) === '-') i++;
      if (i >= n) fail('invalid-number', '数字不完整：负号后缺少数字', start);
      if (src.charAt(i) === '0') {
        i++;
      } else if (isDigit(src.charAt(i))) {
        i++;
        while (isDigit(src.charAt(i))) i++;
      } else {
        fail('invalid-number', '无效的数字', start);
      }
      if (src.charAt(i) === '.') {
        i++;
        if (!isDigit(src.charAt(i))) fail('invalid-number', '小数点后必须有数字', i);
        while (isDigit(src.charAt(i))) i++;
      }
      if (src.charAt(i) === 'e' || src.charAt(i) === 'E') {
        i++;
        if (src.charAt(i) === '+' || src.charAt(i) === '-') i++;
        if (!isDigit(src.charAt(i))) fail('invalid-number', '指数部分必须有数字（如 1e5、1.5e-3）', i);
        while (isDigit(src.charAt(i))) i++;
      }
      if (isDigit(src.charAt(i))) fail('invalid-number', '数字不合法：不允许前导零（如 01）', i);
      if (i < n && /[A-Za-z_$]/.test(src.charAt(i))) fail('invalid-number', '数字后紧跟非法字符 "' + src.charAt(i) + '"', i);
    }

    function parseValue() {
      ws();
      if (i >= n) fail('unexpected-end', '意外的输入结束：此处应为一个值（对象、数组、字符串、数字、true、false 或 null）');
      var c = src.charAt(i);
      if (c === '{') return parseObject();
      if (c === '[') return parseArray();
      if (c === '"') return parseString();
      if (c === '-' || isDigit(c)) return parseNumber();
      if (src.substr(i, 4) === 'true') { i += 4; return; }
      if (src.substr(i, 5) === 'false') { i += 5; return; }
      if (src.substr(i, 4) === 'null') { i += 4; return; }
      if (c === "'") fail('unexpected-char', '意外的单引号 \'：JSON 的字符串必须使用双引号 "', i);
      if (c === '/') fail('unexpected-char', '此处不允许出现 "/"：JSON 不支持注释', i);
      if (c === '}' || c === ']') fail('unexpected-char', '意外的 "' + c + '"：此处缺少值', i);
      if (c === ',') fail('unexpected-char', '意外的 ","：此处应为一个值', i);
      if (c === ';' || c === ')') fail('unexpected-char', '意外的 "' + c + '"：不是合法的 JSON 值', i);
      fail('unexpected-char', '意外的字符 "' + c + '"：此处应为一个值', i);
    }

    function parseObject() {
      i++; // {
      ws();
      if (src.charAt(i) === '}') { i++; return; }
      for (;;) {
        ws();
        if (i >= n) fail('unexpected-end', "对象未闭合：缺少 '}'");
        if (src.charAt(i) !== '"') {
          if (src.charAt(i) === '}') fail('expected-key', "对象的键必须是双引号字符串（此处不应直接出现 '}'，注意 JSON 不允许尾随逗号）", i);
          if (src.charAt(i) === "'") fail('expected-key', '对象的键必须使用双引号，不能用单引号', i);
          if (/[A-Za-z_$]/.test(src.charAt(i))) fail('expected-key', '对象的键必须用双引号包裹（例如 "name": 1）', i);
          fail('expected-key', '对象的键必须是双引号字符串', i);
        }
        parseString();
        ws();
        if (src.charAt(i) !== ':') {
          if (i >= n) fail('unexpected-end', "对象的键后缺少 ':' 与值，且对象未闭合：缺少 '}'");
          fail('expected-colon', "对象的键后应为 ':'（键和值之间必须有冒号）", i);
        }
        i++;
        parseValue();
        ws();
        if (src.charAt(i) === ',') { i++; continue; }
        if (src.charAt(i) === '}') { i++; return; }
        if (i >= n) fail('unexpected-end', "对象未闭合：缺少 '}'");
        fail('expected-comma-or-end', "期望 ',' 或 '}'", i);
      }
    }

    function parseArray() {
      i++; // [
      ws();
      if (src.charAt(i) === ']') { i++; return; }
      for (;;) {
        ws();
        if (i >= n) fail('unexpected-end', "数组未闭合：缺少 ']'");
        if (src.charAt(i) === ']') {
          fail('expected-value', "意外的 ']'：数组元素之间不允许有空位（注意 JSON 不允许尾随逗号）", i);
        }
        parseValue();
        ws();
        if (src.charAt(i) === ',') { i++; continue; }
        if (src.charAt(i) === ']') { i++; return; }
        if (i >= n) fail('unexpected-end', "数组未闭合：缺少 ']'");
        fail('expected-comma-or-end', "期望 ',' 或 ']'", i);
      }
    }

    try {
      ws();
      if (i >= n) {
        return { ok: false, code: 'empty', message: '输入为空：请先粘贴或输入 JSON 内容', pos: 0, line: 1, col: 1 };
      }
      parseValue();
      ws();
      if (i < n) {
        fail('trailing', '顶层值之后存在多余内容（一个 JSON 只能有一个顶层值）', i);
      }
      return { ok: true };
    } catch (e) {
      if (!e.jsonCode) throw e;
      var pos = Math.max(0, Math.min(e.jsonPos, n));
      var line = 1;
      var lastBreak = -1;
      for (var k = 0; k < pos; k++) {
        if (src.charCodeAt(k) === 10) { line++; lastBreak = k; }
      }
      return {
        ok: false,
        code: e.jsonCode,
        message: e.message,
        pos: pos,
        line: line,
        col: pos - lastBreak
      };
    }
  }

  // 生成带 × 定位的代码片段（单行截取 + 脱字符）
  function caretSnippet(src, line, col) {
    var lines = String(src).split('\n');
    var l = lines[line - 1];
    if (l === undefined) return '';
    l = l.replace(/\r$/, '');
    var start = Math.max(0, (col - 1) - 40);
    var seg = l.slice(start, start + 80);
    var disp = seg.replace(/\t/g, ' ');
    var caret = Math.max(0, (col - 1) - start);
    return disp + '\n' + new Array(caret + 1).join(' ') + '^';
  }

  function typeName(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return '数组';
    var t = typeof v;
    if (t === 'object') return '对象';
    if (t === 'string') return '字符串';
    if (t === 'number') return '数字';
    if (t === 'boolean') return '布尔值';
    return t;
  }

  function topCount(v) {
    if (Array.isArray(v)) return v.length;
    if (v && typeof v === 'object') return Object.keys(v).length;
    return 0;
  }

  /*
   * formatJson(src, indent) → { ok, output?, summary?, error? }
   * indent: 2 | 4 | '\t' | 'min'
   */
  function formatJson(src, indent) {
    var text = String(src === null || src === undefined ? '' : src);
    var clean = text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
    var v = validate(clean);
    if (!v.ok) return { ok: false, error: v };
    var data;
    try {
      data = JSON.parse(clean);
    } catch (e2) {
      return { ok: false, error: { code: 'parse', message: e2.message, pos: 0, line: 1, col: 1 } };
    }
    var output;
    if (indent === 'min' || indent === 0 || indent === '0') {
      output = JSON.stringify(data);
    } else {
      // JSON.stringify 的第三个参数若传字符串会原样作为缩进单元（"2" → 每层 2 个字符 "2"），
      // 所以这里统一归一化：'tab' → '\t'，数字字符串 → 数字（空格数）
      var ind;
      if (indent === 'tab' || indent === '\t') ind = '\t';
      else {
        var nn = Number(indent);
        ind = (nn >= 1 && nn <= 10) ? Math.floor(nn) : 2;
      }
      output = JSON.stringify(data, null, ind);
    }
    var inBytes = (B ? B.utf8Encode(clean) : new Uint8Array(clean.length)).length;
    var outBytes = (B ? B.utf8Encode(output) : new Uint8Array(output.length)).length;
    return {
      ok: true,
      output: output,
      summary: 'JSON 有效 · 类型：' + typeName(data) +
        (topCount(data) ? ' · 顶层' + (Array.isArray(data) ? '元素 ' : '键 ') + topCount(data) + ' 个' : '') +
        ' · 原始 ' + u.fmtInt(inBytes) + ' 字节 → 输出 ' + u.fmtInt(outBytes) + ' 字节'
    };
  }

  function escapeString(text) {
    return JSON.stringify(String(text));
  }

  function unescapeString(text) {
    var t = String(text === null || text === undefined ? '' : text).trim();
    if (t === '') throw new Error('输入为空：请粘贴转义后的字符串');
    // 情况 1：整体是带双引号的 JSON 字符串字面量
    try {
      var v = JSON.parse(t);
      if (typeof v === 'string') return v;
    } catch (e) { /* 继续尝试 */ }
    // 情况 2：不含外层引号的转义内容，包一层引号再解析
    try {
      return JSON.parse('"' + t + '"');
    } catch (e2) {
      throw new Error('无法去转义：输入中包含不合法的转义序列或未转义的双引号（' + String(e2.message).replace(/^JSON\.parse: /, '') + '）');
    }
  }

  TC.json = {
    validate: validate,
    format: formatJson,
    caretSnippet: caretSnippet,
    escape: escapeString,
    unescape: unescapeString,
    typeName: typeName
  };

  /* ================= 界面 ================= */

  ToolHub.register({
    id: 'json-format',
    name: 'JSON 格式化 / 校验',
    icon: '🧩',
    category: 'codec',
    keywords: ['json', '格式化', '校验', '美化', '压缩', '转义', 'format', 'validate', 'minify'],
    desc: '格式化、压缩、校验 JSON 并精确定位错误行号列号，支持转义与去转义字符串。',
    mount: function (root) {
      var input = u.el('textarea', {
        class: 'textarea tall code', id: 'json-input', spellcheck: 'false',
        placeholder: '在此粘贴 JSON，例如：\n{"name":"工具通","tools":17,"tags":["文本","编码"]}'
      });

      var indentSel = u.el('select', { class: 'select', id: 'json-indent', 'aria-label': '缩进方式', style: { maxWidth: '120px' } },
        u.el('option', { value: '2' }, '2 空格'),
        u.el('option', { value: '4' }, '4 空格'),
        u.el('option', { value: 'tab' }, 'Tab'),
        u.el('option', { value: 'min' }, '压缩为一行')
      );

      var statusEl = u.el('div', { class: 'msg', 'aria-live': 'polite' }, '粘贴 JSON 后点击「格式化」或「校验」');
      var errorBox = u.el('div', { class: 'errbox mt-8', hidden: true });
      var out = u.el('pre', { class: 'out tall', 'data-placeholder': '格式化结果会显示在这里' });

      function showError(err) {
        u.clear(errorBox);
        errorBox.hidden = false;
        var head = '第 ' + err.line + ' 行，第 ' + err.col + ' 列：' + err.message;
        errorBox.appendChild(u.el('div', { class: 'msg err', role: 'alert' }, head));
        var snip = caretSnippet(input.value, err.line, err.col);
        if (snip) errorBox.appendChild(u.el('pre', { class: 'caret-snippet', 'aria-hidden': 'true', text: snip }));
        statusEl.className = 'msg err';
        statusEl.textContent = 'JSON 校验失败：' + err.message + '（第 ' + err.line + ' 行，第 ' + err.col + ' 列）';
      }

      function clearError() {
        errorBox.hidden = true;
        u.clear(errorBox);
      }

      function runFormat(mode) {
        clearError();
        if (input.value.trim() === '') {
          statusEl.className = 'msg warn';
          statusEl.textContent = '请先输入 JSON 内容';
          out.textContent = '';
          return;
        }
        var indent = mode === 'min' ? 'min' : indentSel.value;
        var res = formatJson(input.value, indent);
        if (!res.ok) {
          showError(res.error);
          out.textContent = '';
          return;
        }
        out.textContent = res.output;
        statusEl.className = 'msg ok';
        statusEl.textContent = '✓ ' + res.summary + (mode === 'min' ? '（已压缩为一行）' : '');
      }

      function runValidate() {
        clearError();
        if (input.value.trim() === '') {
          statusEl.className = 'msg warn';
          statusEl.textContent = '请先输入 JSON 内容';
          return;
        }
        var clean = input.value.charCodeAt(0) === 0xFEFF ? input.value.slice(1) : input.value;
        var res = validate(clean);
        if (!res.ok) {
          showError(res);
          return;
        }
        try {
          var data = JSON.parse(clean);
          statusEl.className = 'msg ok';
          statusEl.textContent = '✓ JSON 有效 · 类型：' + typeName(data) +
            (topCount(data) ? ' · 顶层' + (Array.isArray(data) ? '元素 ' : '键 ') + topCount(data) + ' 个' : '');
        } catch (e) {
          statusEl.className = 'msg ok';
          statusEl.textContent = '✓ JSON 语法有效';
        }
      }

      function runEscape() {
        clearError();
        if (input.value === '') { u.toast('请先输入内容'); return; }
        out.textContent = escapeString(input.value);
        statusEl.className = 'msg ok';
        statusEl.textContent = '✓ 已转义为 JSON 字符串字面量（带外层双引号，可直接粘贴到 JSON 或代码中）';
      }

      function runUnescape() {
        clearError();
        try {
          var text = unescapeString(input.value);
          out.textContent = text;
          statusEl.className = 'msg ok';
          statusEl.textContent = '✓ 已去除转义（共 ' + text.length + ' 个字符）';
        } catch (e) {
          statusEl.className = 'msg err';
          statusEl.textContent = e.message;
          out.textContent = '';
        }
      }

      var btnFormat = u.el('button', { type: 'button', class: 'btn primary', onclick: function () { runFormat('pretty'); } }, '格式化');
      var btnMin = u.el('button', { type: 'button', class: 'btn', onclick: function () { runFormat('min'); } }, '压缩');
      var btnCheck = u.el('button', { type: 'button', class: 'btn', onclick: runValidate }, '校验');
      var btnEscape = u.el('button', { type: 'button', class: 'btn', onclick: runEscape }, '转义为字符串');
      var btnUnescape = u.el('button', { type: 'button', class: 'btn', onclick: runUnescape }, '去转义');
      var btnClear = u.el('button', {
        type: 'button', class: 'btn', onclick: function () {
          input.value = ''; out.textContent = ''; clearError();
          statusEl.className = 'msg'; statusEl.textContent = '粘贴 JSON 后点击「格式化」或「校验」';
          input.focus();
        }
      }, '清空');
      var btnSample = u.el('button', {
        type: 'button', class: 'btn ghost', onclick: function () {
          input.value = '{\n  "name": "工具通",\n  "version": "1.0.0",\n  "tools": 17,\n  "tags": ["文本", "编码", "生成器", "计算"],\n  "offline": true,\n  "author": { "name": "全栈工坊", "github": "kuskaya1" }\n}';
          runFormat('pretty');
        }
      }, '填入示例');

      input.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          runFormat('pretty');
        }
      });

      var copyBtn = u.copyBtn(function () { return out.textContent; }, '复制结果', { primary: true });

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '输入 JSON'),
        input,
        u.el('div', { class: 'toolbar mt-12' },
          btnFormat, btnMin, btnCheck, btnEscape, btnUnescape,
          u.el('span', { class: 'spacer' }),
          indentSel, btnSample, btnClear
        ),
        u.el('div', { class: 'hint mt-8' }, '快捷键：Ctrl / ⌘ + Enter 格式化；缩进方式对「格式化」生效。')
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '结果'),
        statusEl,
        errorBox,
        u.el('div', { class: 'mt-12' }, out),
        u.el('div', { class: 'toolbar mt-12' }, copyBtn)
      ));
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
