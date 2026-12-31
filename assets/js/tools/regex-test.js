/*
 * 工具通 · 正则测试
 * 高亮所有匹配、列出匹配项与捕获组、统计数量与耗时、友好错误提示、替换预览、常用模板
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var doc = g.document;

  var FLAGS = [
    { f: 'g', label: 'g 全局', title: '全局匹配：找出所有匹配而不是只找第一个' },
    { f: 'i', label: 'i 忽略大小写', title: '忽略大小写' },
    { f: 'm', label: 'm 多行', title: '多行模式：^ 和 $ 匹配每一行的开头和结尾' },
    { f: 's', label: 's 点匹配换行', title: 'dotAll：让 . 也能匹配换行符' },
    { f: 'u', label: 'u Unicode', title: 'Unicode 模式：支持 \\p{...}、码点转义与 astral 字符' },
    { f: 'y', label: 'y 粘性', title: 'sticky：只从 lastIndex 位置开始匹配' }
  ];

  var PRESETS = [
    { name: '邮箱地址', pattern: '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', flags: 'gi' },
    { name: '中国大陆手机号', pattern: '(?<!\\d)1[3-9]\\d{9}(?!\\d)', flags: 'g' },
    { name: 'URL 链接', pattern: 'https?://[^\\s<>"\']+', flags: 'gi' },
    { name: 'IPv4 地址', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
    { name: '日期 YYYY-MM-DD', pattern: '\\b\\d{4}-\\d{2}-\\d{2}\\b', flags: 'g' },
    { name: '时间 HH:mm:ss', pattern: '\\b\\d{1,2}:\\d{2}(?::\\d{2})?\\b', flags: 'g' },
    { name: '中文字符', pattern: '[\\u4e00-\\u9fff]+', flags: 'g' },
    { name: '十六进制颜色', pattern: '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b', flags: 'g' },
    { name: 'HTML 标签', pattern: '<\\/?[A-Za-z][A-Za-z0-9-]*\\b[^>]*>', flags: 'g' },
    { name: '重复单词', pattern: '\\b(\\w+)\\s+\\1\\b', flags: 'gi' }
  ];

  var ERR_RULES = [
    [/Unterminated group/i, '分组括号未闭合：缺少右括号 )'],
    [/Unmatched '\)'/i, '多余的右括号 )'],
    [/Nothing to repeat/i, '量词（* + ? {n}）前面没有可重复的内容'],
    [/Invalid character class/i, '字符类 [...] 无效或未闭合'],
    [/Range out of order/i, '字符范围顺序颠倒（如 [z-a]）'],
    [/Invalid named capture/i, '命名分组语法无效（应为 (?<name>...)）'],
    [/Invalid group/i, '分组语法无效'],
    [/Invalid escape/i, '转义序列无效'],
    [/Invalid property name/i, 'Unicode 属性名无效（使用 \\p{...} 需要勾选 u 标志）'],
    [/Invalid unicode escape/i, 'Unicode 转义无效（\\uXXXX 需 4 位十六进制，勾选 u 后可用 \\u{...}）'],
    [/Invalid flags/i, '标志无效'],
    [/Invalid regular expression/i, '正则表达式语法错误']
  ];

  function friendlyError(message) {
    var raw = String(message || '');
    // 去掉 V8 前缀 "Invalid regular expression: /.../: "
    var cleaned = raw.replace(/^Invalid regular expression:\s*\/[\s\S]*\/[a-z]*:\s*/i, '');
    for (var i = 0; i < ERR_RULES.length; i++) {
      if (ERR_RULES[i][0].test(raw)) return ERR_RULES[i][1];
    }
    return cleaned || '正则表达式无效';
  }

  function displayValue(v) {
    if (v === undefined) return '（未参与匹配）';
    if (v === '') return '（空）';
    var s = String(v).replace(/\n/g, '⏎').replace(/\r/g, '␍').replace(/\t/g, '⇥');
    return s.length > 140 ? s.slice(0, 140) + '…（共 ' + s.length + ' 字符）' : s;
  }

  // 执行正则（返回全部匹配或单次匹配）；超过 limit 条时截断并标记 truncated
  function runRegex(re, text, limit) {
    var matches = [];
    var truncated = false;
    if (re.global || re.sticky) {
      re.lastIndex = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        matches.push(m);
        if (m[0] === '') {
          re.lastIndex++;
          if (re.lastIndex > text.length) break;
        }
        if (matches.length >= limit) { truncated = true; break; }
      }
    } else {
      var one = re.exec(text);
      if (one) matches.push(one);
    }
    return { matches: matches, truncated: truncated };
  }

  ToolHub.register({
    id: 'regex-test',
    name: '正则测试',
    icon: '🧪',
    category: 'text',
    keywords: ['正则', 'regex', 'regexp', '匹配', '捕获组', '替换', 'replace', '高亮'],
    desc: '实时高亮匹配结果、列出捕获组、统计匹配数量与耗时，并支持替换预览。',
    mount: function (root) {
      var patternInput = u.el('input', {
        type: 'text', class: 'input code', id: 'rx-pattern', spellcheck: 'false', autocomplete: 'off',
        placeholder: '输入正则表达式，不需要写两边的斜杠，例如 \\d+',
        'aria-label': '正则表达式'
      });
      var flagsValue = u.el('span', { class: 'regex-flags', text: 'g', title: '当前生效的标志' });
      var regexRow = u.el('div', { class: 'regex-row' },
        u.el('span', { class: 'regex-delim', 'aria-hidden': 'true' }, '/'),
        patternInput,
        u.el('span', { class: 'regex-delim', 'aria-hidden': 'true' }, '/'),
        flagsValue
      );

      var flagBoxes = {};
      var flagsWrap = u.el('div', { class: 'checks mt-12', role: 'group', 'aria-label': '正则标志' });
      FLAGS.forEach(function (item) {
        var cb = u.el('input', { type: 'checkbox', checked: item.f === 'g' });
        cb.addEventListener('change', update);
        flagBoxes[item.f] = cb;
        flagsWrap.appendChild(u.check(item.label, cb, item.title));
      });

      var presetSel = u.el('select', { class: 'select', 'aria-label': '常用正则模板' },
        u.el('option', { value: '' }, '插入常用模板…'),
        PRESETS.map(function (p, i) { return u.el('option', { value: String(i) }, p.name); })
      );
      presetSel.addEventListener('change', function () {
        var idx = presetSel.value;
        if (idx === '') return;
        var p = PRESETS[Number(idx)];
        patternInput.value = p.pattern;
        FLAGS.forEach(function (item) { flagBoxes[item.f].checked = p.flags.indexOf(item.f) >= 0; });
        presetSel.value = '';
        update();
        patternInput.focus();
      });

      var errorEl = u.el('div', { class: 'msg err mt-12', role: 'alert', hidden: true });

      var textArea = u.el('textarea', {
        class: 'textarea tall', id: 'rx-text', spellcheck: 'false',
        placeholder: '在此输入或粘贴待测试的文本…'
      });
      textArea.value = '联系邮箱：hello@example.com、support@toolhub.cn\n订单号 A-1024，金额 ¥129.00，日期 2026-10-05\n备用邮箱：dev.team+test@mail.example.org';

      var summaryEl = u.el('div', { class: 'msg', 'aria-live': 'polite' }, '输入正则与文本后自动匹配');
      var hlWrap = u.el('pre', { class: 'hl-wrap mt-12', 'data-placeholder': '高亮预览会显示在这里', 'aria-label': '匹配高亮预览' });
      var matchList = u.el('ul', { class: 'match-list mt-12' });
      var listNote = u.el('div', { class: 'hint mt-8' });

      var replaceInput = u.el('input', {
        type: 'text', class: 'input code', id: 'rx-replace', spellcheck: 'false', autocomplete: 'off',
        placeholder: '替换为… 支持 $1、$&、$<name>；留空表示删除匹配内容'
      });
      var replaceOut = u.el('pre', { class: 'out', 'data-placeholder': '替换结果会显示在这里' });

      var MAX_MATCHES = 5000;
      var HIGHLIGHT_TEXT_LIMIT = 20000;
      var LIST_LIMIT = 200;

      function currentFlags() {
        var f = '';
        FLAGS.forEach(function (item) { if (flagBoxes[item.f].checked) f += item.f; });
        return f;
      }

      function renderHighlight(text, matches) {
        u.clear(hlWrap);
        if (text.length > HIGHLIGHT_TEXT_LIMIT) {
          hlWrap.textContent = '文本较长（' + text.length + ' 字符），为保持流畅已跳过高亮预览；匹配项见下方列表。';
          return;
        }
        if (!matches.length) {
          hlWrap.textContent = text;
          return;
        }
        var cursor = 0;
        var marks = 0;
        for (var i = 0; i < matches.length && marks < 3000; i++) {
          var m = matches[i];
          if (m[0].length === 0) continue;
          if (m.index < cursor) continue;
          if (m.index > cursor) hlWrap.appendChild(doc.createTextNode(text.slice(cursor, m.index)));
          hlWrap.appendChild(u.el('mark', { class: marks % 2 ? 'alt' : null, text: m[0] }));
          cursor = m.index + m[0].length;
          marks++;
        }
        if (cursor < text.length) hlWrap.appendChild(doc.createTextNode(text.slice(cursor)));
      }

      function renderList(matches) {
        u.clear(matchList);
        var n = Math.min(matches.length, LIST_LIMIT);
        for (var i = 0; i < n; i++) {
          var m = matches[i];
          var kids = [
            u.el('span', { class: 'match-idx', text: '#' + (i + 1) }),
            u.el('span', { class: 'match-pos', text: m[0].length === 0 ? '位置 ' + m.index + '（空匹配）' : '位置 ' + m.index + '–' + (m.index + m[0].length - 1) }),
            u.el('span', { class: 'match-val', text: displayValue(m[0]) })
          ];
          for (var gi = 1; gi < m.length; gi++) {
            kids.push(u.el('span', { class: 'match-group' }, '$' + gi + ' = ', u.el('b', { text: displayValue(m[gi]) })));
          }
          if (m.groups) {
            Object.keys(m.groups).forEach(function (name) {
              kids.push(u.el('span', { class: 'match-group' }, '名 ' + name + ' = ', u.el('b', { text: displayValue(m.groups[name]) })));
            });
          }
          matchList.appendChild(u.el('li', {}, kids));
        }
      }

      function update() {
        var pattern = patternInput.value;
        var flags = currentFlags();
        var text = textArea.value;
        flagsValue.textContent = flags || '—';
        errorEl.hidden = true;

        if (pattern === '') {
          summaryEl.className = 'msg';
          summaryEl.textContent = '请输入正则表达式（也可以从右上角选择常用模板）';
          u.clear(hlWrap);
          hlWrap.textContent = text;
          u.clear(matchList);
          listNote.textContent = '';
          replaceOut.textContent = '';
          return;
        }

        var re;
        try {
          re = new RegExp(pattern, flags);
        } catch (e) {
          errorEl.hidden = false;
          errorEl.textContent = '正则表达式无效：' + friendlyError(e.message);
          summaryEl.className = 'msg';
          summaryEl.textContent = '修正正则表达式后会重新匹配';
          u.clear(hlWrap);
          u.clear(matchList);
          listNote.textContent = '';
          replaceOut.textContent = '';
          return;
        }

        var t0 = (g.performance && g.performance.now) ? g.performance.now() : Date.now();
        var result;
        try {
          result = runRegex(re, text, MAX_MATCHES);
        } catch (e2) {
          errorEl.hidden = false;
          errorEl.textContent = '匹配过程中出错：' + (e2 && e2.message ? e2.message : String(e2));
          return;
        }
        var t1 = (g.performance && g.performance.now) ? g.performance.now() : Date.now();
        var ms = t1 - t0;

        var count = result.matches.length;
        summaryEl.className = 'msg ' + (count ? 'ok' : '');
        summaryEl.textContent = (count ? '找到 ' + count + ' 处匹配' : '没有匹配') +
          (result.truncated ? '（已达到上限 ' + MAX_MATCHES + ' 条，仅统计前 ' + MAX_MATCHES + ' 条）' : '') +
          ' · 耗时 ' + (ms < 0.01 ? '< 0.01' : ms.toFixed(2)) + ' ms' +
          ' · 文本 ' + text.length + ' 字符';

        renderHighlight(text, result.matches);
        renderList(result.matches);
        listNote.textContent = count > LIST_LIMIT ? '共 ' + count + ' 处匹配，列表仅显示前 ' + LIST_LIMIT + ' 条。' : '';

        // 替换预览（用新 RegExp 避免 lastIndex 干扰）
        try {
          var reReplace = new RegExp(pattern, flags);
          replaceOut.textContent = text.replace(reReplace, replaceInput.value);
        } catch (e3) {
          replaceOut.textContent = '';
        }
      }

      patternInput.addEventListener('input', update);
      textArea.addEventListener('input', update);
      replaceInput.addEventListener('input', update);

      var copyReplaced = u.copyBtn(function () { return replaceOut.textContent; }, '复制替换结果', { primary: true });
      var clearBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () { textArea.value = ''; patternInput.value = ''; update(); patternInput.focus(); }
      }, '清空');
      var fillSampleBtn = u.el('button', {
        type: 'button', class: 'btn',
        onclick: function () {
          patternInput.value = '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}';
          FLAGS.forEach(function (item) { flagBoxes[item.f].checked = 'gi'.indexOf(item.f) >= 0; });
          replaceInput.value = '[邮箱]$&';
          update();
        }
      }, '填入示例');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('div', { class: 'row-between' },
          u.el('h2', { class: 'panel-title', style: { marginBottom: '0' } }, '正则表达式'),
          presetSel
        ),
        u.el('div', { class: 'mt-12' }, regexRow),
        flagsWrap,
        errorEl,
        u.el('div', { class: 'mt-12' }, u.el('div', { class: 'toolbar' }, fillSampleBtn, clearBtn))
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '测试文本'),
        textArea
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '匹配结果'),
        summaryEl,
        hlWrap,
        matchList,
        listNote
      ));
      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '替换预览'),
        u.field('替换为', replaceInput),
        u.el('div', { class: 'mt-12' }, replaceOut),
        u.el('div', { class: 'toolbar mt-12' }, copyReplaced)
      ));

      presetSel.style.maxWidth = '200px';
      update();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
