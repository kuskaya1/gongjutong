/*
 * 工具通 · 公共工具函数（挂在 ToolHub.util）
 * 注意：本文件加载时不触碰 DOM，仅在调用函数时访问 document。
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub = g.ToolHub || {};
  var u = ToolHub.util = {};

  /* ---------------- 文本 / 转义 ---------------- */

  u.esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  };

  u.uid = (function () {
    var n = 0;
    return function (prefix) { n++; return (prefix || 'th') + '-' + n; };
  })();

  u.clamp = function (n, min, max) {
    n = Number(n);
    if (!isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  };

  u.pad2 = function (n) { return n < 10 ? '0' + n : String(n); };

  /* ---------------- DOM 构建 ---------------- */

  function append(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      for (var i = 0; i < child.length; i++) append(node, child[i]);
      return;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(g.document.createTextNode(String(child)));
      return;
    }
    node.appendChild(child);
  }

  /*
   * el('div', { class: 'x', text: 'hi', onclick: fn }, child1, 'text', [child2, child3])
   * 用户输入一律走 text 或文本子节点，不拼 innerHTML。
   */
  u.el = function (tag, attrs) {
    var node = g.document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
        var v = attrs[k];
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'dataset') {
          for (var d in v) {
            if (Object.prototype.hasOwnProperty.call(v, d)) node.dataset[d] = v[d];
          }
        } else if (k === 'style' && typeof v === 'object') {
          for (var p in v) {
            if (Object.prototype.hasOwnProperty.call(v, p)) node.style[p] = v[p];
          }
        } else if (k.slice(0, 2) === 'on' && typeof v === 'function') {
          node.addEventListener(k.slice(2), v);
        } else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected' ||
          k === 'readOnly' || k === 'hidden' || k === 'indeterminate') {
          node[k] = v;
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  };

  u.clear = function (node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
    return node;
  };

  // 带 label 的表单字段；返回 wrapper，控件 id 会自动关联 label
  u.field = function (labelText, control, hint) {
    var id = control.id || u.uid('f');
    control.id = id;
    var kids = [u.el('label', { class: 'label', for: id, text: labelText }), control];
    if (hint) kids.push(u.el('div', { class: 'hint', text: hint }));
    return u.el('div', { class: 'field' }, kids);
  };

  // 复选框 + 文案的 label（外包裹，无需 for/id）
  u.check = function (labelText, input, title) {
    return u.el('label', { class: 'check', title: title || null }, input, u.el('span', { text: labelText }));
  };

  u.msg = function (text, type) {
    return u.el('div', {
      class: 'msg' + (type ? ' ' + type : ''),
      role: type === 'err' ? 'alert' : null
    }, text);
  };

  // 生成一组按钮并返回容器（供工具栏使用）
  u.toolbar = function (children) {
    return u.el('div', { class: 'toolbar' }, children);
  };

  /* ---------------- 数字格式化 ---------------- */

  // 数字 → 简洁字符串（默认 12 位有效数字，去掉浮点噪声尾巴）；不补千分位，适合写回输入框
  u.numStr = function (v, sig) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    if (v === 0) return '0';
    sig = sig || 12;
    var a = Math.abs(v);
    if (a >= 1e21) return v.toExponential(6);
    if (a < 1e-9) return v.toExponential(6).replace(/\.?0+e/, 'e');
    return String(Number(v.toPrecision(sig)));
  };

  // 给整数字符串加千分位（保留符号与小数部分）
  u.groupDigits = function (s) {
    var parts = String(s).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  };

  u.fmtInt = function (n) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    return u.groupDigits(String(Math.round(n)));
  };

  // 带千分位的普通数字（默认最多 8 位小数）
  u.fmtNum = function (v, frac) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    frac = frac === undefined ? 8 : frac;
    var s = v.toFixed(frac);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return u.groupDigits(s);
  };

  // UTF-8 字节数（轻量版本；精确场景用 TCCore.bytes.utf8Encode(str).length）
  u.byteLen = function (str) {
    str = String(str);
    var len = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) len += 1;
      else if (c < 0x800) len += 2;
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) { len += 4; i++; }
      else len += 3;
    }
    return len;
  };

  /* ---------------- 剪贴板 ---------------- */

  u.copy = function (text) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var doc = g.document;
          var ta = doc.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          ta.style.left = '0';
          ta.style.opacity = '0';
          doc.body.appendChild(ta);
          ta.select();
          try { ta.setSelectionRange(0, ta.value.length); } catch (e) { /* 忽略 */ }
          var ok = false;
          try { ok = doc.execCommand('copy'); } catch (e2) { ok = false; }
          doc.body.removeChild(ta);
          resolve(!!ok);
        } catch (e3) {
          resolve(false);
        }
      }
      try {
        if (g.navigator && g.navigator.clipboard && typeof g.navigator.clipboard.writeText === 'function') {
          g.navigator.clipboard.writeText(text).then(function () { resolve(true); }, fallback);
        } else {
          fallback();
        }
      } catch (e) {
        fallback();
      }
    });
  };

  /*
   * 复制按钮：getText 为字符串或返回字符串（或 Promise<string>）的函数。
   * 点击后按钮文案短暂变为「已复制 ✓」。可选 opts.primary / opts.small / opts.label。
   */
  u.copyBtn = function (getText, label, opts) {
    opts = opts || {};
    label = label || '复制';
    var btn = u.el('button', {
      type: 'button',
      class: 'btn' + (opts.primary ? ' primary' : '') + (opts.small ? ' sm' : ''),
      'aria-label': opts.ariaLabel || null
    }, label);
    var timer = null;
    btn.addEventListener('click', function () {
      var result;
      try {
        result = typeof getText === 'function' ? getText() : getText;
      } catch (e) {
        u.toast('没有可复制的内容');
        return;
      }
      Promise.resolve(result).then(function (text) {
        if (text === null || text === undefined || text === '') {
          u.toast('没有可复制的内容');
          return null;
        }
        return u.copy(String(text)).then(function (okCopy) {
          if (okCopy) {
            btn.textContent = '已复制 ✓';
            btn.classList.add('is-copied');
            clearTimeout(timer);
            timer = setTimeout(function () {
              btn.textContent = label;
              btn.classList.remove('is-copied');
            }, 1600);
          } else {
            u.toast('复制失败，请手动选中文本复制');
          }
        });
      });
    });
    return btn;
  };

  /* ---------------- 轻提示（非阻塞） ---------------- */

  u.toast = function (text) {
    var region = g.document.getElementById('toast-region');
    if (!region) return;
    region.textContent = text;
    region.classList.add('show');
    clearTimeout(region._timer);
    region._timer = setTimeout(function () { region.classList.remove('show'); }, 1900);
  };

  /* ---------------- 其它 ---------------- */

  u.debounce = function (fn, wait) {
    var timer = null;
    function debounced() {
      var ctx = this;
      var args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, wait);
    }
    debounced.cancel = function () { clearTimeout(timer); timer = null; };
    return debounced;
  };

  u.downloadBlob = function (filename, blob) {
    var url = g.URL.createObjectURL(blob);
    var a = u.el('a', { href: url, download: filename, style: { display: 'none' } });
    g.document.body.appendChild(a);
    a.click();
    g.setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      g.URL.revokeObjectURL(url);
    }, 300);
  };

  u.downloadText = function (filename, text, mime) {
    u.downloadBlob(filename, new g.Blob([text], { type: mime || 'text/plain;charset=utf-8' }));
  };

  u.downloadDataUrl = function (filename, dataUrl) {
    var a = u.el('a', { href: dataUrl, download: filename, style: { display: 'none' } });
    g.document.body.appendChild(a);
    a.click();
    g.setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 300);
  };

  // 文件名用时间戳：20261231-1901
  u.fileStamp = function () {
    var d = new Date();
    return d.getFullYear() + u.pad2(d.getMonth() + 1) + u.pad2(d.getDate()) + '-' + u.pad2(d.getHours()) + u.pad2(d.getMinutes());
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
