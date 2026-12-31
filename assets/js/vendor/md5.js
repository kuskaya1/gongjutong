/*
 * 工具通 · MD5（RFC 1321）纯 JS 实现
 * 输入 Uint8Array，输出 16 字节 Uint8Array。挂载于 TCCore.md5。
 */
(function (g) {
  'use strict';

  var TC = g.TCCore = g.TCCore || {};

  // 每轮左移位数
  var S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ];

  // K[i] = floor(|sin(i + 1)| * 2^32)
  var K = new Uint32Array(64);
  for (var i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  }

  function rotl(x, n) {
    return ((x << n) | (x >>> (32 - n))) >>> 0;
  }

  TC.md5 = function (input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var len = bytes.length;
    // 填充：0x80 + 若干 0 + 8 字节小端长度（bit）
    var withPad = ((len + 8) >> 6) + 1; // 块数
    var total = withPad * 64;
    var buf = new Uint8Array(total);
    buf.set(bytes, 0);
    buf[len] = 0x80;
    var bitLenLo = (len << 3) >>> 0;
    var bitLenHi = Math.floor(len / 536870912) >>> 0; // len * 8 / 2^32
    buf[total - 8] = bitLenLo & 0xFF;
    buf[total - 7] = (bitLenLo >>> 8) & 0xFF;
    buf[total - 6] = (bitLenLo >>> 16) & 0xFF;
    buf[total - 5] = (bitLenLo >>> 24) & 0xFF;
    buf[total - 4] = bitLenHi & 0xFF;
    buf[total - 3] = (bitLenHi >>> 8) & 0xFF;
    buf[total - 2] = (bitLenHi >>> 16) & 0xFF;
    buf[total - 1] = (bitLenHi >>> 24) & 0xFF;

    var a0 = 0x67452301, b0 = 0xEFCDAB89, c0 = 0x98BADCFE, d0 = 0x10325476;
    var M = new Uint32Array(16);

    for (var off = 0; off < total; off += 64) {
      for (var j = 0; j < 16; j++) {
        var p = off + j * 4;
        M[j] = (buf[p] | (buf[p + 1] << 8) | (buf[p + 2] << 16) | (buf[p + 3] << 24)) >>> 0;
      }
      var A = a0, B = b0, C = c0, D = d0;
      for (var r = 0; r < 64; r++) {
        var F, gIdx;
        if (r < 16) { F = (B & C) | (~B & D); gIdx = r; }
        else if (r < 32) { F = (D & B) | (~D & C); gIdx = (5 * r + 1) & 15; }
        else if (r < 48) { F = B ^ C ^ D; gIdx = (3 * r + 5) & 15; }
        else { F = C ^ (B | ~D); gIdx = (7 * r) & 15; }
        F = (F + A + K[r] + M[gIdx]) >>> 0;
        A = D;
        D = C;
        C = B;
        B = (B + rotl(F, S[r])) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }

    var out = new Uint8Array(16);
    writeLE(out, 0, a0);
    writeLE(out, 4, b0);
    writeLE(out, 8, c0);
    writeLE(out, 12, d0);
    return out;
  };

  function writeLE(out, off, v) {
    out[off] = v & 0xFF;
    out[off + 1] = (v >>> 8) & 0xFF;
    out[off + 2] = (v >>> 16) & 0xFF;
    out[off + 3] = (v >>> 24) & 0xFF;
  }

})(typeof globalThis !== 'undefined' ? globalThis : window);
