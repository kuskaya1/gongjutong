/*
 * 工具通 · 二维码生成
 * 纯 JS QR 编码（TCCore.qr：版本 1–10、L/M/Q/H、字节模式 UTF-8）+ Canvas 渲染 + PNG 下载
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore;
  var B = TC.bytes;

  var ECC_OPTIONS = [
    { id: 'L', label: 'L · 7%', desc: '7% 容错，容量最大' },
    { id: 'M', label: 'M · 15%', desc: '15% 容错，日常推荐' },
    { id: 'Q', label: 'Q · 25%', desc: '25% 容错' },
    { id: 'H', label: 'H · 30%', desc: '30% 容错，容量最小' }
  ];

  ToolHub.register({
    id: 'qrcode',
    name: '二维码生成',
    icon: '🔳',
    category: 'generator',
    keywords: ['二维码', 'qrcode', 'qr', '生成', 'canvas', 'png', '扫码'],
    desc: '把网址、文本或联系方式生成二维码，可调纠错级别、尺寸、边距与颜色，支持下载 PNG。',
    mount: function (root) {
      var ecc = 'M';
      var lastRes = null;

      /* ---------- 左侧：输入与选项 ---------- */
      var textInput = u.el('textarea', {
        class: 'textarea', id: 'qr-text', spellcheck: 'false',
        placeholder: '输入网址、文本、Wi-Fi 配置等，例如 https://example.com'
      });
      textInput.value = 'https://kuskaya1.github.io/gongjutong/';

      var eccWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '纠错级别' });
      var eccChips = {};
      ECC_OPTIONS.forEach(function (opt) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', title: opt.desc }, opt.label);
        chip.addEventListener('click', function () { ecc = opt.id; render(); });
        eccChips[opt.id] = chip;
        eccWrap.appendChild(chip);
      });

      var sizeRange = u.el('input', { type: 'range', id: 'qr-size', min: '128', max: '1024', step: '32', value: '320' });
      var sizeVal = u.el('span', { class: 'range-val', text: '320 px' });
      var marginRange = u.el('input', { type: 'range', id: 'qr-margin', min: '0', max: '8', step: '1', value: '4' });
      var marginVal = u.el('span', { class: 'range-val', text: '4 模块' });

      var fgColor = u.el('input', { type: 'color', id: 'qr-fg', value: '#111827' });
      var bgColor = u.el('input', { type: 'color', id: 'qr-bg', value: '#ffffff' });
      var transparentChk = u.el('input', { type: 'checkbox' });

      var errorEl = u.el('div', { class: 'msg err', role: 'alert', hidden: true });

      /* ---------- 右侧：预览 ---------- */
      var canvas = u.el('canvas', { class: 'qr-canvas', id: 'qr-canvas', 'aria-label': '二维码预览', role: 'img' });
      canvas.hidden = true;
      var placeholder = u.el('div', { class: 'qr-placeholder' },
        u.el('div', { class: 'big', 'aria-hidden': 'true' }, '🔳'),
        u.el('div', {}, '在左侧输入内容，二维码会实时生成')
      );
      var stage = u.el('div', { class: 'qr-stage' }, canvas, placeholder);
      var meta = u.el('div', { class: 'qr-meta' }, '等待输入…');

      var downloadBtn = u.el('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          if (!lastRes) { u.toast('请先输入内容生成二维码'); return; }
          var name = 'qrcode-v' + lastRes.version + '-' + lastRes.ecc + '-' + u.fileStamp() + '.png';
          try {
            if (typeof canvas.toBlob === 'function') {
              canvas.toBlob(function (blob) {
                if (blob) u.downloadBlob(name, blob);
                else u.downloadDataUrl(name, canvas.toDataURL('image/png'));
              }, 'image/png');
            } else {
              u.downloadDataUrl(name, canvas.toDataURL('image/png'));
            }
          } catch (e) {
            u.toast('下载失败：' + (e && e.message ? e.message : '未知错误'));
          }
        }
      }, '⬇ 下载 PNG');

      function setError(message) {
        if (message) {
          errorEl.hidden = false;
          errorEl.textContent = message;
        } else {
          errorEl.hidden = true;
          errorEl.textContent = '';
        }
      }

      function draw(res) {
        var margin = Number(marginRange.value);
        var targetPx = Number(sizeRange.value);
        var totalModules = res.size + margin * 2;
        var scale = Math.max(1, Math.floor(targetPx / totalModules));
        var logical = scale * totalModules;
        var dpr = Math.min(g.devicePixelRatio || 1, 3);
        canvas.width = Math.round(logical * dpr);
        canvas.height = Math.round(logical * dpr);
        canvas.style.width = logical + 'px';
        var ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('当前浏览器不支持 Canvas 2D，无法绘制二维码');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, logical, logical);
        var transparent = transparentChk.checked;
        if (!transparent) {
          ctx.fillStyle = bgColor.value;
          ctx.fillRect(0, 0, logical, logical);
        }
        ctx.fillStyle = fgColor.value;
        var size = res.size;
        var mods = res.modules;
        for (var r = 0; r < size; r++) {
          var rowBase = r * size;
          var y = (margin + r) * scale;
          for (var c = 0; c < size; c++) {
            if (mods[rowBase + c]) ctx.fillRect((margin + c) * scale, y, scale, scale);
          }
        }
        canvas.classList.toggle('qr-checker', transparent);
      }

      function render() {
        sizeVal.textContent = sizeRange.value + ' px';
        marginVal.textContent = marginRange.value + ' 模块';
        bgColor.disabled = transparentChk.checked;
        ECC_OPTIONS.forEach(function (opt) {
          eccChips[opt.id].setAttribute('aria-pressed', opt.id === ecc ? 'true' : 'false');
        });

        var text = textInput.value;
        if (text === '') {
          lastRes = null;
          setError(null);
          canvas.hidden = true;
          placeholder.hidden = false;
          placeholder.lastChild.textContent = '在左侧输入内容，二维码会实时生成';
          meta.textContent = '等待输入…';
          downloadBtn.disabled = true;
          return;
        }
        var res;
        try {
          res = TC.qr.encode(text, { ecc: ecc });
        } catch (e) {
          lastRes = null;
          canvas.hidden = true;
          placeholder.hidden = false;
          placeholder.lastChild.textContent = '暂时无法生成，请查看下方提示';
          meta.textContent = '未生成';
          downloadBtn.disabled = true;
          if (e && e.code === 'TOO_LONG') {
            setError(e.message + '。请缩短内容，或把纠错级别调低（L 级容量最大）。');
          } else {
            setError('生成失败：' + (e && e.message ? e.message : String(e)));
          }
          return;
        }
        try {
          draw(res);
        } catch (e2) {
          lastRes = null;
          setError('绘制失败：' + (e2 && e2.message ? e2.message : String(e2)));
          return;
        }
        lastRes = res;
        setError(null);
        canvas.hidden = false;
        placeholder.hidden = true;
        downloadBtn.disabled = false;
        meta.textContent = '版本 ' + res.version + ' · ' + res.size + '×' + res.size + ' 模块 · 纠错 ' + res.ecc +
          ' · 掩码 ' + res.mask + ' · 内容 ' + res.byteLength + ' / ' + res.capacity + ' 字节 · 显示边长 ' +
          (Math.max(1, Math.floor(Number(sizeRange.value) / (res.size + Number(marginRange.value) * 2))) * (res.size + Number(marginRange.value) * 2)) + ' px';
      }

      [sizeRange, marginRange, fgColor, bgColor].forEach(function (el) {
        el.addEventListener('input', render);
      });
      transparentChk.addEventListener('change', render);
      textInput.addEventListener('input', render);

      /* ---------- 组装 ---------- */
      root.appendChild(u.el('div', { class: 'qr-layout' },
        u.el('div', { class: 'stack' },
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '内容'),
            textInput,
            errorEl
          ),
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '样式与纠错'),
            u.el('div', { class: 'field' },
              u.el('span', { class: 'label' }, '纠错级别（越高越耐遮挡，容量越小）'),
              eccWrap
            ),
            u.el('div', { class: 'field mt-12' },
              u.el('label', { class: 'label', for: 'qr-size' }, '目标尺寸'),
              u.el('div', { class: 'range-row' }, sizeRange, sizeVal)
            ),
            u.el('div', { class: 'field mt-12' },
              u.el('label', { class: 'label', for: 'qr-margin' }, '静区边距（模块数，建议 ≥ 4）'),
              u.el('div', { class: 'range-row' }, marginRange, marginVal)
            ),
            u.el('div', { class: 'color-pair mt-12' },
              u.field('前景色', fgColor),
              u.field('背景色', bgColor)
            ),
            u.el('div', { class: 'checks mt-12' },
              u.check('透明背景（PNG 保留透明通道）', transparentChk)
            ),
            u.el('div', { class: 'hint mt-8' }, '尺寸会取整为模块整数倍以保证边缘清晰（实际边长见右侧信息）；纯色块二维码，不含 logo。')
          )
        ),
        u.el('div', { class: 'stack' },
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '预览'),
            stage,
            meta,
            u.el('div', { class: 'toolbar mt-12' }, downloadBtn)
          ),
          u.el('section', { class: 'panel' },
            u.el('h2', { class: 'panel-title' }, '说明'),
            u.el('div', { class: 'hint' },
              '二维码使用字节模式（UTF-8）编码，中文与 emoji 不会乱码；支持版本 1–10（最多约 271 字节，纠错 L 时）。' +
              '全部计算在你的浏览器内完成，内容不会上传。'),
            u.el('div', { class: 'hint mt-8' },
              '小知识：内容越短、纠错级别越低，模块越少、越容易扫描；印刷品建议纠错 M 或 Q，并保留至少 4 模块静区。')
          )
        )
      ));

      render();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
