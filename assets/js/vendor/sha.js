/*
 * 工具通 · SHA-1 / SHA-256 / SHA-384 / SHA-512 纯 JS 实现
 * 输入 Uint8Array，输出对应长度的 Uint8Array；挂载于 TCCore.sha1 / sha256 / sha384 / sha512。
 * SHA-512 系常量按 FIPS 180-4 定义用 BigInt 整数开方/开立方精确推导（避免手抄 80 个 64 位常量出错）。
 */
(function (g) {
  'use strict';

  var TC = g.TCCore = g.TCCore || {};

  /* ================= 公共小工具 ================= */

  function padMessage(bytes, blockSize, lengthFieldBytes) {
    var len = bytes.length;
    var total = Math.ceil((len + 1 + lengthFieldBytes) / blockSize) * blockSize;
    var buf = new Uint8Array(total);
    buf.set(bytes, 0);
    buf[len] = 0x80;
    // 64 位大端比特长度（JS 安全整数范围内精确）
    var bits = len * 8;
    var hi = Math.floor(bits / 4294967296);
    var lo = bits >>> 0;
    var p = total - lengthFieldBytes;
    if (lengthFieldBytes === 8) {
      buf[p] = (hi >>> 24) & 0xFF; buf[p + 1] = (hi >>> 16) & 0xFF;
      buf[p + 2] = (hi >>> 8) & 0xFF; buf[p + 3] = hi & 0xFF;
      buf[p + 4] = (lo >>> 24) & 0xFF; buf[p + 5] = (lo >>> 16) & 0xFF;
      buf[p + 6] = (lo >>> 8) & 0xFF; buf[p + 7] = lo & 0xFF;
    } else if (lengthFieldBytes === 16) {
      // 128 位长度，高 64 位恒为 0（输入长度远小于 2^64 bit）
      buf[p + 8] = (hi >>> 24) & 0xFF; buf[p + 9] = (hi >>> 16) & 0xFF;
      buf[p + 10] = (hi >>> 8) & 0xFF; buf[p + 11] = hi & 0xFF;
      buf[p + 12] = (lo >>> 24) & 0xFF; buf[p + 13] = (lo >>> 16) & 0xFF;
      buf[p + 14] = (lo >>> 8) & 0xFF; buf[p + 15] = lo & 0xFF;
    }
    return buf;
  }

  function rotl32(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function rotr32(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }

  /* ================= SHA-1 ================= */

  TC.sha1 = function (input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var H = new Uint32Array([0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]);
    var buf = padMessage(bytes, 64, 8);
    var W = new Uint32Array(80);
    for (var off = 0; off < buf.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        var p = off + i * 4;
        W[i] = ((buf[p] << 24) | (buf[p + 1] << 16) | (buf[p + 2] << 8) | buf[p + 3]) >>> 0;
      }
      for (i = 16; i < 80; i++) {
        W[i] = rotl32(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4];
      for (i = 0; i < 80; i++) {
        var f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
        else { f = b ^ c ^ d; k = 0xCA62C1D6; }
        var t = (rotl32(a, 5) + f + e + k + W[i]) >>> 0;
        e = d; d = c; c = rotl32(b, 30); b = a; a = t;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0;
      H[3] = (H[3] + d) >>> 0; H[4] = (H[4] + e) >>> 0;
    }
    var out = new Uint8Array(20);
    for (i = 0; i < 5; i++) writeBE32(out, i * 4, H[i]);
    return out;
  };

  function writeBE32(out, p, v) {
    out[p] = (v >>> 24) & 0xFF; out[p + 1] = (v >>> 16) & 0xFF;
    out[p + 2] = (v >>> 8) & 0xFF; out[p + 3] = v & 0xFF;
  }

  /* ================= SHA-256 ================= */

  var K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  TC.sha256 = function (input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    var H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    var buf = padMessage(bytes, 64, 8);
    var W = new Uint32Array(64);
    for (var off = 0; off < buf.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        var p = off + i * 4;
        W[i] = ((buf[p] << 24) | (buf[p + 1] << 16) | (buf[p + 2] << 8) | buf[p + 3]) >>> 0;
      }
      for (i = 16; i < 64; i++) {
        var x = W[i - 15], y = W[i - 2];
        var s0 = (rotr32(x, 7) ^ rotr32(x, 18) ^ (x >>> 3)) >>> 0;
        var s1 = (rotr32(y, 17) ^ rotr32(y, 19) ^ (y >>> 10)) >>> 0;
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g2 = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = (rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25)) >>> 0;
        var ch = ((e & f) ^ (~e & g2)) >>> 0;
        var t1 = (h + S1 + ch + K256[i] + W[i]) >>> 0;
        var S0 = (rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22)) >>> 0;
        var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        var t2 = (S0 + maj) >>> 0;
        h = g2; g2 = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g2) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) writeBE32(out, i * 4, H[i]);
    return out;
  };

  /* ================= SHA-512 / SHA-384（BigInt） ================= */

  var MASK64 = (1n << 64n) - 1n;

  function primeList(count) {
    var primes = [];
    var n = 2;
    while (primes.length < count) {
      var isPrime = true;
      for (var i = 0; i < primes.length; i++) {
        var p = primes[i];
        if (p * p > n) break;
        if (n % p === 0) { isPrime = false; break; }
      }
      if (isPrime) primes.push(n);
      n++;
    }
    return primes;
  }

  function powBig(base, exp) {
    var r = 1n;
    for (var i = 0; i < exp; i++) r *= base;
    return r;
  }

  // floor(n^(1/k))
  function iroot(n, k) {
    if (n < 2n) return n;
    var bits = n.toString(2).length;
    var x = 1n << BigInt(Math.ceil(bits / k) + 1);
    var kBig = BigInt(k);
    for (;;) {
      var y = ((kBig - 1n) * x + n / powBig(x, k - 1)) / kBig;
      if (y >= x) return x;
      x = y;
    }
  }

  var BIG = null;
  function bigConstants() {
    if (BIG) return BIG;
    var primes = primeList(80);
    var i;
    var K = new Array(80);
    for (i = 0; i < 80; i++) {
      // floor(cbrt(p) * 2^64) 的低 64 位 = cbrt(p) 的小数部分 × 2^64
      K[i] = iroot(BigInt(primes[i]) << 192n, 3) & MASK64;
    }
    var H512 = new Array(8);
    for (i = 0; i < 8; i++) H512[i] = iroot(BigInt(primes[i]) << 128n, 2) & MASK64;
    var H384 = new Array(8);
    for (i = 0; i < 8; i++) H384[i] = iroot(BigInt(primes[8 + i]) << 128n, 2) & MASK64;
    BIG = { K: K, H512: H512, H384: H384 };
    return BIG;
  }

  function rotr64(x, n) {
    var nb = BigInt(n);
    return ((x >> nb) | (x << (64n - nb))) & MASK64;
  }

  function sha512Core(bytes, init, outLen) {
    var C = bigConstants();
    var K = C.K;
    var H = init.slice();
    var buf = padMessage(bytes, 128, 16);
    var W = new Array(80);
    for (var off = 0; off < buf.length; off += 128) {
      var i, p;
      for (i = 0; i < 16; i++) {
        p = off + i * 8;
        W[i] = (BigInt(buf[p]) << 56n) | (BigInt(buf[p + 1]) << 48n) | (BigInt(buf[p + 2]) << 40n) |
          (BigInt(buf[p + 3]) << 32n) | (BigInt(buf[p + 4]) << 24n) | (BigInt(buf[p + 5]) << 16n) |
          (BigInt(buf[p + 6]) << 8n) | BigInt(buf[p + 7]);
      }
      for (i = 16; i < 80; i++) {
        var w15 = W[i - 15], w2 = W[i - 2];
        var s0 = rotr64(w15, 1) ^ rotr64(w15, 8) ^ (w15 >> 7n);
        var s1 = rotr64(w2, 19) ^ rotr64(w2, 61) ^ (w2 >> 6n);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) & MASK64;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g2 = H[6], h = H[7];
      for (i = 0; i < 80; i++) {
        var S1 = rotr64(e, 14) ^ rotr64(e, 18) ^ rotr64(e, 41);
        var ch = (e & f) ^ ((e ^ MASK64) & g2);
        var t1 = (h + S1 + ch + K[i] + W[i]) & MASK64;
        var S0 = rotr64(a, 28) ^ rotr64(a, 34) ^ rotr64(a, 39);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) & MASK64;
        h = g2; g2 = f; f = e; e = (d + t1) & MASK64;
        d = c; c = b; b = a; a = (t1 + t2) & MASK64;
      }
      H[0] = (H[0] + a) & MASK64; H[1] = (H[1] + b) & MASK64; H[2] = (H[2] + c) & MASK64; H[3] = (H[3] + d) & MASK64;
      H[4] = (H[4] + e) & MASK64; H[5] = (H[5] + f) & MASK64; H[6] = (H[6] + g2) & MASK64; H[7] = (H[7] + h) & MASK64;
    }
    var out = new Uint8Array(outLen);
    for (var w = 0; w < outLen; w++) {
      var word = H[w >> 3];
      out[w] = Number((word >> BigInt(56 - (w & 7) * 8)) & 0xFFn);
    }
    return out;
  }

  TC.sha512 = function (input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    return sha512Core(bytes, bigConstants().H512, 64);
  };

  TC.sha384 = function (input) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    return sha512Core(bytes, bigConstants().H384, 48);
  };

})(typeof globalThis !== 'undefined' ? globalThis : window);
