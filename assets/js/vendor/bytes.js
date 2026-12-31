/*
 * 工具通 · 核心字节工具（UTF-8 / Base64 / Hex）
 * 无任何外部依赖，浏览器与 Node 均可运行（挂载到 globalThis.TCCore）。
 */
(function (g) {
  'use strict';

  var TC = g.TCCore = g.TCCore || {};
  var bytes = TC.bytes = {};

  /* ---------------- UTF-8 ---------------- */

  // 字符串 → UTF-8 字节（Uint8Array）。孤立代理项按 U+FFFD 处理。
  bytes.utf8Encode = function (str) {
    str = String(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF) {
        var c2 = i + 1 < str.length ? str.charCodeAt(i + 1) : 0;
        if (c2 >= 0xDC00 && c2 <= 0xDFFF) {
          c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
          i++;
        } else {
          c = 0xFFFD;
        }
      } else if (c >= 0xDC00 && c <= 0xDFFF) {
        c = 0xFFFD;
      }
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      } else if (c < 0x10000) {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      } else {
        out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
      }
    }
    return new Uint8Array(out);
  };

  // UTF-8 字节 → 字符串；非法序列抛出 Error（带中文 message）。
  bytes.utf8Decode = function (arr) {
    var out = '';
    var n = arr.length;
    var i = 0;
    while (i < n) {
      var b = arr[i++];
      if (b < 0x80) { out += String.fromCharCode(b); continue; }
      var need, cp, min;
      if ((b & 0xE0) === 0xC0) { need = 1; cp = b & 0x1F; min = 0x80; }
      else if ((b & 0xF0) === 0xE0) { need = 2; cp = b & 0x0F; min = 0x800; }
      else if ((b & 0xF8) === 0xF0) { need = 3; cp = b & 0x07; min = 0x10000; }
      else throw new Error('非法的 UTF-8 起始字节 0x' + b.toString(16).toUpperCase());
      if (i + need > n) throw new Error('UTF-8 字节序列不完整');
      for (var k = 0; k < need; k++) {
        var b2 = arr[i++];
        if ((b2 & 0xC0) !== 0x80) throw new Error('非法的 UTF-8 续字节 0x' + b2.toString(16).toUpperCase());
        cp = (cp << 6) | (b2 & 0x3F);
      }
      if (cp < min || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) {
        throw new Error('非法的 UTF-8 码点（过长编码或代理项区）');
      }
      out += String.fromCodePoint(cp);
    }
    return out;
  };

  /* ---------------- Hex ---------------- */

  bytes.toHex = function (arr) {
    var s = '';
    for (var i = 0; i < arr.length; i++) {
      var h = arr[i].toString(16);
      s += h.length === 1 ? '0' + h : h;
    }
    return s;
  };

  // 宽松解析：允许空白/冒号/逗号/连字符分隔；非法返回 null。
  bytes.fromHex = function (str) {
    var clean = String(str).replace(/[\s:,-]+/g, '');
    if (clean.length === 0) return new Uint8Array(0);
    if (clean.length % 2 !== 0 || /[^0-9a-fA-F]/.test(clean)) return null;
    var out = new Uint8Array(clean.length / 2);
    for (var i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.substr(i * 2, 2), 16);
    }
    return out;
  };

  /* ---------------- Base64 ---------------- */

  var B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  var B64_LOOKUP = null;

  bytes.bytesToBase64 = function (arr, urlSafe) {
    var out = [];
    var n = arr.length;
    for (var i = 0; i < n; i += 3) {
      var b0 = arr[i];
      var b1 = i + 1 < n ? arr[i + 1] : 0;
      var b2 = i + 2 < n ? arr[i + 2] : 0;
      out.push(B64_ALPHABET.charAt(b0 >> 2));
      out.push(B64_ALPHABET.charAt(((b0 & 3) << 4) | (b1 >> 4)));
      out.push(i + 1 < n ? B64_ALPHABET.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=');
      out.push(i + 2 < n ? B64_ALPHABET.charAt(b2 & 63) : '=');
    }
    var s = out.join('');
    if (urlSafe) s = s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return s;
  };

  // 解码；非法输入抛出 Error（中文 message）。自动兼容标准/URL-safe 与缺省填充。
  bytes.base64ToBytes = function (str) {
    var s = String(str).replace(/\s+/g, '');
    if (s.length === 0) return new Uint8Array(0);
    if (!B64_LOOKUP) {
      B64_LOOKUP = {};
      for (var k = 0; k < B64_ALPHABET.length; k++) B64_LOOKUP[B64_ALPHABET.charAt(k)] = k;
    }
    // URL-safe → 标准
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    var pad = 0;
    while (s.charAt(s.length - 1) === '=' && pad < 2) { s = s.slice(0, -1); pad++; }
    if (s.indexOf('=') >= 0) throw new Error('Base64 填充符 "=" 只能出现在末尾');
    if (s.length % 4 === 1) throw new Error('Base64 长度不合法（模 4 余 1，无法解码）');
    var out = [];
    var i = 0;
    var n = s.length;
    while (i < n) {
      var chunk = s.slice(i, i + 4);
      var vals = [];
      for (var j = 0; j < chunk.length; j++) {
        var ch = chunk.charAt(j);
        var v = B64_LOOKUP[ch];
        if (v === undefined) {
          throw new Error('Base64 包含非法字符 "' + ch + '"（位置 ' + (i + j + 1) + '）');
        }
        vals.push(v);
      }
      var len = vals.length;
      if (len === 1) throw new Error('Base64 长度不合法（无法解码末尾单个字符）');
      out.push(((vals[0] << 2) | (vals[1] >> 4)) & 0xFF);
      if (len >= 3) out.push(((vals[1] << 4) | (vals[2] >> 2)) & 0xFF);
      if (len === 4) out.push(((vals[2] << 6) | vals[3]) & 0xFF);
      i += 4;
    }
    return new Uint8Array(out);
  };

  // 便捷：文本 → Base64
  bytes.textToBase64 = function (text, urlSafe) {
    return bytes.bytesToBase64(bytes.utf8Encode(text), urlSafe);
  };

  // 便捷：Base64 → 文本（非法 UTF-8 抛出带标记的错误）
  bytes.base64ToText = function (str) {
    var arr = bytes.base64ToBytes(str);
    try {
      return bytes.utf8Decode(arr);
    } catch (e) {
      var err = new Error('解码得到的字节不是合法的 UTF-8 文本（内容可能是二进制数据）');
      err.code = 'NOT_UTF8';
      err.bytes = arr;
      throw err;
    }
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
