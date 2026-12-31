/*
 * 工具通 · 颜色转换
 * HEX / RGB / HSL / HSV 互转（四组输入任意编辑实时同步）+ 取色器 + 随机颜色 + WCAG 对比度提示
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};

  /* ================= 纯函数 ================= */

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function clamp01(n) { return clamp(n, 0, 1); }

  function parseHex(str) {
    var s = String(str === null || str === undefined ? '' : str).trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      s = s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16)
    };
  }

  function rgbToHex(rgb) {
    function h2(n) { var s = clamp(Math.round(n), 0, 255).toString(16); return s.length === 1 ? '0' + s : s; }
    return ('#' + h2(rgb.r) + h2(rgb.g) + h2(rgb.b)).toUpperCase();
  }

  function rgbToHsl(rgb) {
    var r = rgb.r / 255, gg = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, gg, b), min = Math.min(r, gg, b);
    var h = 0, s = 0, l = (max + min) / 2;
    var d = max - min;
    if (d !== 0) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((gg - b) / d) % 6;
      else if (max === gg) h = (b - r) / d + 2;
      else h = (r - gg) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }

  function hueSector(h, c, x) {
    if (h < 60) return [c, x, 0];
    if (h < 120) return [x, c, 0];
    if (h < 180) return [0, c, x];
    if (h < 240) return [0, x, c];
    if (h < 300) return [x, 0, c];
    return [c, 0, x];
  }

  function hslToRgb(hsl) {
    var h = ((hsl.h % 360) + 360) % 360;
    var s = clamp01(hsl.s / 100);
    var l = clamp01(hsl.l / 100);
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var sec = hueSector(h, c, x);
    return {
      r: Math.round((sec[0] + m) * 255),
      g: Math.round((sec[1] + m) * 255),
      b: Math.round((sec[2] + m) * 255)
    };
  }

  function rgbToHsv(rgb) {
    var r = rgb.r / 255, gg = rgb.g / 255, b = rgb.b / 255;
    var max = Math.max(r, gg, b), min = Math.min(r, gg, b);
    var d = max - min;
    var h = 0;
    var s = max === 0 ? 0 : d / max;
    var v = max;
    if (d !== 0) {
      if (max === r) h = ((gg - b) / d) % 6;
      else if (max === gg) h = (b - r) / d + 2;
      else h = (r - gg) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return { h: h, s: s * 100, v: v * 100 };
  }

  function hsvToRgb(hsv) {
    var h = ((hsv.h % 360) + 360) % 360;
    var s = clamp01(hsv.s / 100);
    var v = clamp01(hsv.v / 100);
    var c = v * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = v - c;
    var sec = hueSector(h, c, x);
    return {
      r: Math.round((sec[0] + m) * 255),
      g: Math.round((sec[1] + m) * 255),
      b: Math.round((sec[2] + m) * 255)
    };
  }

  function srgbToLinear(v) {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function luminance(rgb) {
    return 0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b);
  }

  function contrastRatio(a, b) {
    var la = luminance(a), lb = luminance(b);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  TC.color = {
    parseHex: parseHex,
    rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    rgbToHsv: rgbToHsv,
    hsvToRgb: hsvToRgb,
    luminance: luminance,
    contrast: contrastRatio
  };

  /* ================= 界面 ================= */

  function fmt1(n) { return String(Math.round(n * 10) / 10); }

  function grade(ratio) {
    if (ratio >= 7) return { text: 'AAA', cls: 'ok' };
    if (ratio >= 4.5) return { text: 'AA', cls: 'ok' };
    if (ratio >= 3) return { text: 'AA 大字', cls: 'warn' };
    return { text: '不达标', cls: 'err' };
  }

  ToolHub.register({
    id: 'color-convert',
    name: '颜色转换',
    icon: '🎨',
    category: 'calc',
    keywords: ['颜色', 'color', 'hex', 'rgb', 'hsl', 'hsv', '取色', '转换', '对比度', 'wcag'],
    desc: 'HEX / RGB / HSL / HSV 互转，带取色器、随机颜色与 WCAG 对比度提示。',
    mount: function (root) {
      var rgb = { r: 79, g: 70, b: 229 };

      /* ---------- 左侧：预览与对比度 ---------- */
      var swatch = u.el('div', { class: 'swatch-lg', id: 'col-swatch', 'aria-label': '颜色预览' });
      var picker = u.el('input', { type: 'color', id: 'col-picker', value: '#4f46e5', 'aria-label': '取色器' });
      var randomBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          applyRgb({ r: Math.floor(Math.random() * 256), g: Math.floor(Math.random() * 256), b: Math.floor(Math.random() * 256) }, 'random');
        }
      }, '🎲 随机颜色');

      var sampleWhite = u.el('div', { class: 'contrast-sample', text: '示例文字 Aa 123' });
      var sampleBlack = u.el('div', { class: 'contrast-sample', text: '示例文字 Aa 123' });
      var ratioWhite = u.el('div', { class: 'small' });
      var ratioBlack = u.el('div', { class: 'small' });
      var badgeWhite = u.el('span', { class: 'badge' });
      var badgeBlack = u.el('span', { class: 'badge' });

      var contrastWrap = u.el('div', { class: 'contrast-grid' },
        u.el('div', { class: 'contrast-card' }, sampleWhite, u.el('div', { class: 'row-between' }, ratioWhite, badgeWhite)),
        u.el('div', { class: 'contrast-card' }, sampleBlack, u.el('div', { class: 'row-between' }, ratioBlack, badgeBlack))
      );

      /* ---------- 右侧：四组输入 ---------- */
      function numInput(id, min, max, label) {
        return u.el('input', {
          type: 'text', inputmode: 'decimal', class: 'input', id: id, autocomplete: 'off', spellcheck: 'false',
          placeholder: '', 'aria-label': label
        });
      }
      var hexInput = u.el('input', {
        type: 'text', class: 'input code', id: 'col-hex', autocomplete: 'off', spellcheck: 'false',
        placeholder: '#4F46E5', maxlength: '9'
      });
      var rIn = numInput('col-r', 0, 255, '红色通道 R');
      var gIn = numInput('col-g', 0, 255, '绿色通道 G');
      var bIn = numInput('col-b', 0, 255, '蓝色通道 B');
      var hIn = numInput('col-h', 0, 360, '色相 H');
      var sIn = numInput('col-s', 0, 100, '饱和度 S');
      var lIn = numInput('col-l', 0, 100, '亮度 L');
      var hhIn = numInput('col-hh', 0, 360, '色相 H（HSV）');
      var hsIn = numInput('col-hs', 0, 100, '饱和度 S（HSV）');
      var hvIn = numInput('col-hv', 0, 100, '明度 V');

      var hexErr = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var rgbErr = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var hslErr = u.el('div', { class: 'msg err', role: 'alert', hidden: true });
      var hsvErr = u.el('div', { class: 'msg err', role: 'alert', hidden: true });

      function trio(a, b, c, names) {
        return u.el('div', { class: 'triple' },
          u.field(names[0], a), u.field(names[1], b), u.field(names[2], c));
      }

      /* ---------- 输出行 ---------- */
      function outRow(name) {
        var val = u.el('span', { class: 'fmt-val', text: '—' });
        var copy = u.copyBtn(function () { return val.textContent; }, '复制', { small: true, ariaLabel: '复制 ' + name });
        return {
          el: u.el('div', { class: 'color-out-row' }, u.el('span', { class: 'fmt-name', text: name }), val, copy),
          set: function (v) { val.textContent = v; }
        };
      }
      var outRows = {
        hex: outRow('HEX'),
        rgb: outRow('RGB'),
        hsl: outRow('HSL'),
        hsv: outRow('HSV'),
        css: outRow('CSS')
      };

      function clearErrors() {
        [hexErr, rgbErr, hslErr, hsvErr].forEach(function (e) { e.hidden = true; e.textContent = ''; });
      }

      function renderDerived() {
        var hex = rgbToHex(rgb);
        var hsl = rgbToHsl(rgb);
        var hsv = rgbToHsv(rgb);
        swatch.style.background = hex;
        picker.value = hex.toLowerCase();
        outRows.hex.set(hex);
        outRows.rgb.set('rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')');
        outRows.hsl.set('hsl(' + fmt1(hsl.h) + ', ' + fmt1(hsl.s) + '%, ' + fmt1(hsl.l) + '%)');
        outRows.hsv.set('hsv(' + fmt1(hsv.h) + ', ' + fmt1(hsv.s) + '%, ' + fmt1(hsv.v) + '%)');
        outRows.css.set('--color: ' + hex + ';');

        var white = { r: 255, g: 255, b: 255 };
        var black = { r: 0, g: 0, b: 0 };
        var rw = contrastRatio(rgb, white);
        var rb = contrastRatio(rgb, black);
        sampleWhite.style.background = hex;
        sampleWhite.style.color = '#ffffff';
        sampleBlack.style.background = hex;
        sampleBlack.style.color = '#000000';
        ratioWhite.textContent = '白字对比度 ' + rw.toFixed(2) + ' : 1';
        ratioBlack.textContent = '黑字对比度 ' + rb.toFixed(2) + ' : 1';
        var gw = grade(rw), gb = grade(rb);
        badgeWhite.className = 'badge ' + gw.cls;
        badgeWhite.textContent = gw.text;
        badgeBlack.className = 'badge ' + gb.cls;
        badgeBlack.textContent = gb.text;
      }

      function syncInputs(source) {
        var hex = rgbToHex(rgb);
        if (source !== 'hex') hexInput.value = hex;
        if (source !== 'rgb') { rIn.value = String(rgb.r); gIn.value = String(rgb.g); bIn.value = String(rgb.b); }
        if (source !== 'hsl') {
          var hsl = rgbToHsl(rgb);
          hIn.value = fmt1(hsl.h); sIn.value = fmt1(hsl.s); lIn.value = fmt1(hsl.l);
        }
        if (source !== 'hsv') {
          var hsv = rgbToHsv(rgb);
          hhIn.value = fmt1(hsv.h); hsIn.value = fmt1(hsv.s); hvIn.value = fmt1(hsv.v);
        }
      }

      function applyRgb(newRgb, source) {
        rgb = { r: clamp(Math.round(newRgb.r), 0, 255), g: clamp(Math.round(newRgb.g), 0, 255), b: clamp(Math.round(newRgb.b), 0, 255) };
        syncInputs(source);
        renderDerived();
      }

      function parseNum(raw) {
        var s = String(raw).trim();
        if (s === '') return NaN;
        if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
        return Number(s);
      }

      hexInput.addEventListener('input', function () {
        clearErrors();
        if (hexInput.value.trim() === '') { hexErr.hidden = false; hexErr.textContent = '请输入 HEX 颜色，例如 #4F46E5 或 #F0A'; return; }
        var c = parseHex(hexInput.value);
        if (!c) {
          hexErr.hidden = false;
          hexErr.textContent = '无效的 HEX 颜色：应为 #RGB 或 #RRGGBB（3 位或 6 位十六进制数字）。';
          return;
        }
        applyRgb(c, 'hex');
      });

      function onTriple(source, inputs, errEl, parseFn) {
        var probe = { r: 0 };
        try {
          probe = parseFn();
        } catch (e) {
          errEl.hidden = false;
          errEl.textContent = e.message;
          return;
        }
        clearErrors();
        applyRgb(probe, source);
      }

      function readTriple(inputs, label, ranges) {
        var vals = [];
        for (var i = 0; i < inputs.length; i++) {
          var v = parseNum(inputs[i].value);
          if (isNaN(v)) throw new Error(label + ' 的三个分量都必须是数字。');
          if (v < ranges[i][0] || v > ranges[i][1]) {
            throw new Error(label + ' 的 ' + ranges[i][2] + ' 必须在 ' + ranges[i][0] + '–' + ranges[i][1] + ' 之间。');
          }
          vals.push(v);
        }
        return vals;
      }

      [rIn, gIn, bIn].forEach(function (el) {
        el.addEventListener('input', function () {
          onTriple('rgb', null, rgbErr, function () {
            var v = readTriple([rIn, gIn, bIn], 'RGB', [[0, 255, 'R'], [0, 255, 'G'], [0, 255, 'B']]);
            return { r: v[0], g: v[1], b: v[2] };
          });
        });
      });
      [hIn, sIn, lIn].forEach(function (el) {
        el.addEventListener('input', function () {
          onTriple('hsl', null, hslErr, function () {
            var v = readTriple([hIn, sIn, lIn], 'HSL', [[0, 360, 'H'], [0, 100, 'S'], [0, 100, 'L']]);
            return hslToRgb({ h: v[0], s: v[1], l: v[2] });
          });
        });
      });
      [hhIn, hsIn, hvIn].forEach(function (el) {
        el.addEventListener('input', function () {
          onTriple('hsv', null, hsvErr, function () {
            var v = readTriple([hhIn, hsIn, hvIn], 'HSV', [[0, 360, 'H'], [0, 100, 'S'], [0, 100, 'V']]);
            return hsvToRgb({ h: v[0], s: v[1], v: v[2] });
          });
        });
      });

      picker.addEventListener('input', function () {
        var c = parseHex(picker.value);
        if (c) { clearErrors(); applyRgb(c, 'hex'); }
      });

      /* ---------- 组装 ---------- */
      root.appendChild(u.el('div', { class: 'color-layout' },
        u.el('div', { class: 'stack' },
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '颜色预览'),
            swatch,
            u.el('div', { class: 'field-row' },
              u.el('div', { class: 'grow' }, u.field('取色器（点击选色）', picker)),
              u.el('div', { class: 'field', style: { justifyContent: 'flex-end' } }, u.el('span', { class: 'label' }, ' '), randomBtn)
            )
          ),
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, 'WCAG 对比度'),
            contrastWrap,
            u.el('div', { class: 'hint mt-8' }, '对比度按 WCAG 2.x 相对亮度公式计算：正文 AA ≥ 4.5:1，AAA ≥ 7:1；大字（≥18pt 或 14pt 粗体）AA ≥ 3:1。')
          )
        ),
        u.el('div', { class: 'stack' },
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '编辑任意一种格式'),
            u.field('HEX', hexInput),
            hexErr,
            u.el('div', { class: 'mt-12' }, trio(rIn, gIn, bIn, ['R (0–255)', 'G (0–255)', 'B (0–255)'])),
            rgbErr,
            u.el('div', { class: 'mt-12' }, trio(hIn, sIn, lIn, ['H (0–360)', 'S (%)', 'L (%)'])),
            hslErr,
            u.el('div', { class: 'mt-12' }, trio(hhIn, hsIn, hvIn, ['H (0–360)', 'S (%)', 'V (%)'])),
            hsvErr,
            u.el('div', { class: 'hint mt-8' }, '修改任意一组，其余三组与预览、对比度实时同步；输入非法时只提示错误，不覆盖其他值。')
          ),
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '各格式输出'),
            outRows.hex.el, outRows.rgb.el, outRows.hsl.el, outRows.hsv.el, outRows.css.el
          )
        )
      ));

      applyRgb(rgb, 'init');
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
