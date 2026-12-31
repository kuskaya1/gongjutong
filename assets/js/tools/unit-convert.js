/*
 * 工具通 · 单位换算
 * 长度 / 重量 / 温度 / 面积 / 体积 / 速度 / 数据存储 / 时间，类内任意单位互转，输入任一单位其余实时联动
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var TC = g.TCCore = g.TCCore || {};

  var CATEGORIES = [
    {
      id: 'length', name: '长度', icon: '📏',
      units: [
        { id: 'mm', name: '毫米', sym: 'mm', factor: 0.001 },
        { id: 'cm', name: '厘米', sym: 'cm', factor: 0.01 },
        { id: 'dm', name: '分米', sym: 'dm', factor: 0.1 },
        { id: 'm', name: '米', sym: 'm', factor: 1 },
        { id: 'km', name: '千米', sym: 'km', factor: 1000 },
        { id: 'in', name: '英寸', sym: 'in', factor: 0.0254 },
        { id: 'ft', name: '英尺', sym: 'ft', factor: 0.3048 },
        { id: 'yd', name: '码', sym: 'yd', factor: 0.9144 },
        { id: 'mi', name: '英里', sym: 'mi', factor: 1609.344 },
        { id: 'nmi', name: '海里', sym: 'nmi', factor: 1852 },
        { id: 'li', name: '市里', sym: '里', factor: 500 }
      ]
    },
    {
      id: 'mass', name: '重量', icon: '⚖️',
      units: [
        { id: 'mg', name: '毫克', sym: 'mg', factor: 1e-6 },
        { id: 'g', name: '克', sym: 'g', factor: 0.001 },
        { id: 'kg', name: '千克', sym: 'kg', factor: 1 },
        { id: 't', name: '吨', sym: 't', factor: 1000 },
        { id: 'jin', name: '市斤', sym: '斤', factor: 0.5 },
        { id: 'liang', name: '市两', sym: '两', factor: 0.05 },
        { id: 'oz', name: '盎司', sym: 'oz', factor: 0.028349523125 },
        { id: 'lb', name: '磅', sym: 'lb', factor: 0.45359237 },
        { id: 'st', name: '英石', sym: 'st', factor: 6.35029318 }
      ]
    },
    {
      id: 'temperature', name: '温度', icon: '🌡️', special: 'temperature',
      units: [
        { id: 'c', name: '摄氏度', sym: '°C' },
        { id: 'f', name: '华氏度', sym: '°F' },
        { id: 'k', name: '开尔文', sym: 'K' }
      ],
      note: '温度换算通过摄氏度中转：°F = °C × 9/5 + 32，K = °C + 273.15。'
    },
    {
      id: 'area', name: '面积', icon: '🗺️',
      units: [
        { id: 'mm2', name: '平方毫米', sym: 'mm²', factor: 1e-6 },
        { id: 'cm2', name: '平方厘米', sym: 'cm²', factor: 1e-4 },
        { id: 'm2', name: '平方米', sym: 'm²', factor: 1 },
        { id: 'km2', name: '平方千米', sym: 'km²', factor: 1e6 },
        { id: 'ha', name: '公顷', sym: 'ha', factor: 1e4 },
        { id: 'mu', name: '亩', sym: '亩', factor: 666.6666666666666 },
        { id: 'in2', name: '平方英寸', sym: 'in²', factor: 0.00064516 },
        { id: 'ft2', name: '平方英尺', sym: 'ft²', factor: 0.09290304 },
        { id: 'yd2', name: '平方码', sym: 'yd²', factor: 0.83612736 },
        { id: 'ac', name: '英亩', sym: 'ac', factor: 4046.8564224 },
        { id: 'mi2', name: '平方英里', sym: 'mi²', factor: 2589988.110336 }
      ]
    },
    {
      id: 'volume', name: '体积', icon: '🧪',
      units: [
        { id: 'ml', name: '毫升', sym: 'mL', factor: 0.001 },
        { id: 'cm3', name: '立方厘米', sym: 'cm³', factor: 0.001 },
        { id: 'l', name: '升', sym: 'L', factor: 1 },
        { id: 'm3', name: '立方米', sym: 'm³', factor: 1000 },
        { id: 'tsp', name: '茶匙（美）', sym: 'tsp', factor: 0.00492892159375 },
        { id: 'tbsp', name: '汤匙（美）', sym: 'tbsp', factor: 0.01478676478125 },
        { id: 'floz', name: '液量盎司（美）', sym: 'fl oz', factor: 0.0295735295625 },
        { id: 'cup', name: '杯（美）', sym: 'cup', factor: 0.2365882365 },
        { id: 'pt', name: '品脱（美）', sym: 'pt', factor: 0.473176473 },
        { id: 'qt', name: '夸脱（美）', sym: 'qt', factor: 0.946352946 },
        { id: 'gal', name: '加仑（美）', sym: 'gal', factor: 3.785411784 },
        { id: 'galuk', name: '加仑（英）', sym: 'gal(UK)', factor: 4.54609 }
      ]
    },
    {
      id: 'speed', name: '速度', icon: '🚀',
      units: [
        { id: 'mps', name: '米/秒', sym: 'm/s', factor: 1 },
        { id: 'kmh', name: '千米/小时', sym: 'km/h', factor: 1000 / 3600 },
        { id: 'mph', name: '英里/小时', sym: 'mph', factor: 0.44704 },
        { id: 'knot', name: '节', sym: 'kn', factor: 1852 / 3600 },
        { id: 'fps', name: '英尺/秒', sym: 'ft/s', factor: 0.3048 },
        { id: 'mach', name: '马赫', sym: 'Ma', factor: 340.29 }
      ]
    },
    {
      id: 'data', name: '数据存储', icon: '💾',
      units: [
        { id: 'bit', name: '比特', sym: 'bit', factor: 0.125 },
        { id: 'byte', name: '字节', sym: 'B', factor: 1 },
        { id: 'kb', name: '千字节', sym: 'KB', factor: 1024 },
        { id: 'mb', name: '兆字节', sym: 'MB', factor: 1048576 },
        { id: 'gb', name: '吉字节', sym: 'GB', factor: 1073741824 },
        { id: 'tb', name: '太字节', sym: 'TB', factor: 1099511627776 },
        { id: 'pb', name: '拍字节', sym: 'PB', factor: 1125899906842624 }
      ],
      note: '按二进制换算：1 KB = 1024 B，1 MB = 1024 KB，依此类推。'
    },
    {
      id: 'time', name: '时间', icon: '⏳',
      units: [
        { id: 'us', name: '微秒', sym: 'µs', factor: 1e-6 },
        { id: 'ms', name: '毫秒', sym: 'ms', factor: 0.001 },
        { id: 's', name: '秒', sym: 's', factor: 1 },
        { id: 'min', name: '分钟', sym: 'min', factor: 60 },
        { id: 'h', name: '小时', sym: 'h', factor: 3600 },
        { id: 'd', name: '天', sym: 'd', factor: 86400 },
        { id: 'wk', name: '周', sym: 'wk', factor: 604800 },
        { id: 'mo', name: '月（30 天）', sym: 'mo', factor: 2592000 },
        { id: 'yr', name: '年（365 天）', sym: 'yr', factor: 31536000 }
      ],
      note: '月按 30 天、年按 365 天计算。'
    }
  ];

  function findCategory(catId) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === catId) return CATEGORIES[i];
    return null;
  }

  function findUnit(cat, unitId) {
    for (var i = 0; i < cat.units.length; i++) if (cat.units[i].id === unitId) return cat.units[i];
    return null;
  }

  function toBase(cat, unit, value) {
    if (cat.special === 'temperature') {
      if (unit.id === 'c') return value;
      if (unit.id === 'f') return (value - 32) * 5 / 9;
      return value - 273.15; // k
    }
    return value * unit.factor;
  }

  function fromBase(cat, unit, baseValue) {
    if (cat.special === 'temperature') {
      if (unit.id === 'c') return baseValue;
      if (unit.id === 'f') return baseValue * 9 / 5 + 32;
      return baseValue + 273.15; // k
    }
    return baseValue / unit.factor;
  }

  // 纯函数：convert('length', 1, 'km', 'm') → 1000
  function convert(catId, value, fromId, toId) {
    var cat = findCategory(catId);
    if (!cat) return NaN;
    var from = findUnit(cat, fromId);
    var to = findUnit(cat, toId);
    if (!from || !to) return NaN;
    return fromBase(cat, to, toBase(cat, from, value));
  }

  TC.units = { categories: CATEGORIES, convert: convert, findCategory: findCategory };

  var NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

  ToolHub.register({
    id: 'unit-convert',
    name: '单位换算',
    icon: '📏',
    category: 'calc',
    keywords: ['单位', '换算', '长度', '重量', '温度', '面积', '体积', '速度', '存储', '时间', 'unit', 'convert'],
    desc: '长度、重量、温度、面积、体积、速度、数据存储、时间 8 大类单位互转，输入任一单位其余实时联动。',
    mount: function (root) {
      var catId = 'length';
      var sourceUnit = null;
      var rows = {};

      var chipsWrap = u.el('div', { class: 'chips', role: 'group', 'aria-label': '换算类别' });
      var chipEls = {};
      var noteEl = u.el('div', { class: 'hint mt-8' });
      var errorEl = u.el('div', { class: 'msg err mt-12', role: 'alert', hidden: true });
      var grid = u.el('div', { class: 'unit-grid mt-12' });

      CATEGORIES.forEach(function (c) {
        var chip = u.el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false' },
          u.el('span', { 'aria-hidden': 'true', text: c.icon }), c.name);
        chip.addEventListener('click', function () { switchCategory(c.id); });
        chipEls[c.id] = chip;
        chipsWrap.appendChild(chip);
      });

      function cat() { return findCategory(catId); }

      function buildGrid() {
        u.clear(grid);
        rows = {};
        var c = cat();
        c.units.forEach(function (unit) {
          var inputId = 'unit-' + unit.id;
          var input = u.el('input', {
            type: 'text', class: 'unit-input', id: inputId, inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
            'aria-label': unit.name + '（' + unit.sym + '）', placeholder: '—'
          });
          input.addEventListener('input', function () { onInput(unit.id); });
          input.addEventListener('focus', function () { input.select(); });
          var row = u.el('div', { class: 'unit-row', dataset: { unit: unit.id } },
            u.el('label', { class: 'unit-label', for: inputId },
              u.el('span', { text: unit.name }),
              u.el('span', { class: 'unit-sym', text: unit.sym })),
            input
          );
          rows[unit.id] = { row: row, input: input, unit: unit };
          grid.appendChild(row);
        });
      }

      function markSource() {
        Object.keys(rows).forEach(function (id) {
          rows[id].row.classList.toggle('is-source', id === sourceUnit);
        });
      }

      function switchCategory(id) {
        catId = id;
        Object.keys(chipEls).forEach(function (k) {
          chipEls[k].setAttribute('aria-pressed', k === catId ? 'true' : 'false');
        });
        var c = cat();
        noteEl.textContent = c.note || '在任意一栏输入数值，其余单位实时换算。';
        buildGrid();
        // 默认：第一单位 = 1
        sourceUnit = c.units[0].id;
        rows[sourceUnit].input.value = '1';
        recompute(sourceUnit, 1);
        markSource();
        errorEl.hidden = true;
      }

      function recompute(fromId, value) {
        var c = cat();
        var from = findUnit(c, fromId);
        var base = toBase(c, from, value);
        c.units.forEach(function (unit) {
          if (unit.id === fromId) return;
          var v = fromBase(c, unit, base);
          rows[unit.id].input.value = isFinite(v) ? u.numStr(v, 12) : '';
        });
      }

      function onInput(unitId) {
        var raw = rows[unitId].input.value.trim();
        sourceUnit = unitId;
        markSource();
        if (raw === '') {
          errorEl.hidden = true;
          cat().units.forEach(function (unit) {
            if (unit.id !== unitId) rows[unit.id].input.value = '';
          });
          return;
        }
        var cleaned = raw.replace(/[,\s_]/g, '');
        if (!NUM_RE.test(cleaned)) {
          errorEl.hidden = false;
          errorEl.textContent = '「' + rows[unitId].unit.name + '」的输入不是有效数字：请输入十进制数或科学计数法（如 1.5、-20、3.2e5）。';
          cat().units.forEach(function (unit) {
            if (unit.id !== unitId) rows[unit.id].input.value = '';
          });
          return;
        }
        var num = Number(cleaned);
        if (!isFinite(num)) {
          errorEl.hidden = false;
          errorEl.textContent = '数值超出可计算范围。';
          return;
        }
        errorEl.hidden = true;
        recompute(unitId, num);
      }

      var copyAll = u.copyBtn(function () {
        if (!sourceUnit) return '';
        var c = cat();
        var lines = [];
        c.units.forEach(function (unit) {
          var v = rows[unit.id].input.value;
          if (v !== '') lines.push(unit.name + '（' + unit.sym + '）：' + u.groupDigits(v));
        });
        return lines.join('\n');
      }, '复制全部结果', { primary: true });

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '类别'),
        chipsWrap,
        noteEl,
        errorEl,
        grid,
        u.el('div', { class: 'toolbar mt-12' }, copyAll)
      ));

      switchCategory('length');
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
