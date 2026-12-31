/*
 * 工具通 · 浏览器功能支持检测
 * JavaScript 语法 / Web API / CSS 特性 / 媒体格式（canPlayType）+ 设备与环境信息
 * 逐项给出 ✓ 支持 / ◐ 部分支持 / ✕ 不支持 与检测方式说明，并可复制完整报告
 */
(function (g) {
  'use strict';

  var ToolHub = g.ToolHub;
  var u = ToolHub.util;
  var doc = g.document;

  /* ================= 检测项定义 ================= */

  // 用 new Function 做语法/语义检测（解析失败即不支持）
  function syntaxTest(code) {
    return function () {
      return new Function(code)() === true;
    };
  }

  function cssSupports() {
    return g.CSS && typeof g.CSS.supports === 'function' ? g.CSS.supports.bind(g.CSS) : null;
  }
  function cssProp(prop, value) {
    return function () {
      var s = cssSupports();
      return s ? s(prop, value) : false;
    };
  }
  function cssSelector(sel) {
    return function () {
      var s = cssSupports();
      if (!s) return false;
      try {
        return s('selector(' + sel + ')');
      } catch (e) {
        return false;
      }
    };
  }
  function mediaTest(mime) {
    return function () {
      var el = mime.indexOf('audio/') === 0 ? doc.createElement('audio') : doc.createElement('video');
      var r = el.canPlayType(mime);
      if (r === 'probably') return true;
      if (r === 'maybe') return 'partial';
      return false;
    };
  }

  var JS_CHECKS = [
    { name: 'Promise', note: '检测：typeof Promise', test: function () { return typeof Promise === 'function'; } },
    { name: 'async / await', note: '检测：new Function 解析 async 函数', test: syntaxTest('return typeof (async function () { await 0; }) === "function" && typeof Promise === "function";') },
    { name: 'Promise.allSettled / Promise.any', note: '检测：静态方法是否存在', test: function () { return typeof Promise.allSettled === 'function' && typeof Promise.any === 'function'; } },
    { name: '可选链 ?.', note: '检测：new Function 执行 o?.a?.b', test: syntaxTest('var o = { a: { b: 1 } }; return o?.a?.b === 1 && o?.x?.y === undefined;') },
    { name: '空值合并 ??', note: '检测：null ?? 3 与 0 ?? 5', test: syntaxTest('return (null ?? 3) === 3 && (0 ?? 5) === 0;') },
    { name: '逻辑赋值 ??= ||= &&=', note: '检测：new Function 执行逻辑赋值', test: syntaxTest('var a = null; a ??= 5; var b = 0; b ||= 7; var c = 1; c &&= 2; return a === 5 && b === 7 && c === 2;') },
    { name: 'BigInt', note: '检测：typeof BigInt 与 64 位运算', test: function () { return typeof BigInt === 'function' && BigInt(2) ** BigInt(64) > 0; } },
    { name: 'Class 字段 / 私有字段 #x', note: '检测：new Function 解析 class 字段与 #private', test: syntaxTest('class A { x = 1; static s = 2; #p = 3; get p() { return this.#p; } } var a = new A(); return a.x === 1 && A.s === 2 && a.p === 3;') },
    { name: '解构与展开语法（...）', note: '检测：数组 / 对象解构与展开', test: syntaxTest('var [a, ...rest] = [1, 2, 3]; var o = { ...{ x: 1 }, y: 2 }; return a === 1 && rest.length === 2 && o.x === 1 && o.y === 2;') },
    { name: '模板字符串', note: '检测：`v${n}` 插值', test: syntaxTest('var n = 2; return `v${n}` === "v2";') },
    { name: '默认参数', note: '检测：function f(a = 1)', test: syntaxTest('function f(a = 1) { return a; } return f() === 1;') },
    { name: 'for...of 迭代', note: '检测：for (const v of array)', test: syntaxTest('var s = 0; for (const v of [1, 2, 3]) s += v; return s === 6;') },
    { name: '生成器 Generators', note: '检测：function* 与 yield', test: syntaxTest('function* gen() { yield 1; } return gen().next().value === 1;') },
    { name: '异常原因 Error.cause', note: '检测：new Error(msg, { cause })', test: syntaxTest('try { throw new Error("x", { cause: 42 }); } catch (e) { return e.cause === 42; }') },
    { name: 'Proxy 与 Reflect', note: '检测：typeof Proxy / Reflect', test: function () { return typeof Proxy === 'function' && typeof Reflect === 'object' && Reflect !== null; } },
    { name: 'Array.prototype.at()', note: '检测：typeof [].at', test: function () { return typeof [].at === 'function' && [1, 2, 3].at(-1) === 3; } },
    { name: 'Array flat / flatMap', note: '检测：typeof [].flat', test: function () { return typeof [].flat === 'function' && typeof [].flatMap === 'function'; } },
    { name: 'Object.fromEntries / Object.hasOwn', note: '检测：静态方法是否存在', test: function () { return typeof Object.fromEntries === 'function' && typeof Object.hasOwn === 'function'; } },
    { name: 'Object.groupBy / Map.groupBy', note: '检测：分组静态方法（2024 新增）', test: function () { return typeof Object.groupBy === 'function' && typeof Map.groupBy === 'function'; } },
    { name: 'String.prototype.replaceAll', note: '检测：typeof "".replaceAll', test: function () { return typeof ''.replaceAll === 'function'; } },
    { name: 'String.prototype.normalize', note: '检测：Unicode 规范化', test: function () { return typeof ''.normalize === 'function'; } },
    { name: 'Intl 国际化 API', note: '检测：Intl.NumberFormat / DateTimeFormat', test: function () { return typeof Intl === 'object' && typeof Intl.NumberFormat === 'function' && typeof Intl.DateTimeFormat === 'function'; } },
    { name: 'structuredClone', note: '检测：深拷贝全局函数', test: function () { return typeof structuredClone === 'function'; } },
    { name: 'globalThis', note: '检测：全局对象引用', test: function () { return typeof globalThis !== 'undefined'; } }
  ];

  var API_CHECKS = [
    { name: 'fetch', note: '检测：typeof fetch', test: function () { return typeof fetch === 'function'; } },
    { name: 'AbortController / AbortSignal', note: '检测：取消异步任务', test: function () { return typeof AbortController === 'function' && typeof AbortSignal === 'function'; } },
    { name: 'URL / URLSearchParams', note: '检测：URL 解析与查询参数', test: function () { return typeof URL === 'function' && typeof URLSearchParams === 'function'; } },
    { name: 'FormData', note: '检测：表单数据构造', test: function () { return typeof FormData === 'function'; } },
    { name: 'Blob / File / FileReader', note: '检测：二进制数据与文件读取', test: function () { return typeof Blob === 'function' && typeof File === 'function' && typeof FileReader === 'function'; } },
    { name: 'Clipboard API（navigator.clipboard）', secure: true, note: '需要安全上下文与用户手势；不可用时本工具自动降级到 textarea + execCommand', test: function () { return !!(g.navigator && g.navigator.clipboard && typeof g.navigator.clipboard.writeText === 'function'); } },
    { name: 'Web Crypto（crypto.subtle）', secure: true, note: 'SHA 系列原生摘要；不可用时本工具自动改用内置纯 JS 实现', test: function () { return !!(g.crypto && g.crypto.subtle && typeof g.crypto.subtle.digest === 'function'); } },
    { name: 'localStorage', note: '检测：try/catch 实际读写', test: function () { try { var k = '__th_probe__'; g.localStorage.setItem(k, '1'); g.localStorage.removeItem(k); return true; } catch (e) { return false; } } },
    { name: 'sessionStorage', note: '检测：try/catch 实际读写', test: function () { try { var k = '__th_probe__'; g.sessionStorage.setItem(k, '1'); g.sessionStorage.removeItem(k); return true; } catch (e) { return false; } } },
    { name: 'IndexedDB', note: '检测：typeof indexedDB', test: function () { return typeof g.indexedDB === 'object' && g.indexedDB !== null; } },
    { name: 'Web Workers', note: '检测：typeof Worker', test: function () { return typeof g.Worker === 'function'; } },
    { name: 'Service Worker', secure: true, note: '离线缓存与拦截请求，仅 HTTPS / localhost 可用', test: function () { return !!(g.navigator && 'serviceWorker' in g.navigator); } },
    { name: 'WebSocket', note: '检测：typeof WebSocket', test: function () { return typeof g.WebSocket === 'function'; } },
    { name: 'EventSource（SSE 服务器推送）', note: '检测：typeof EventSource', test: function () { return typeof g.EventSource === 'function'; } },
    { name: 'WebRTC（RTCPeerConnection）', note: '检测：typeof RTCPeerConnection', test: function () { return typeof g.RTCPeerConnection === 'function'; } },
    { name: 'WebGL', note: '检测：canvas.getContext("webgl")', test: function () { try { return !!doc.createElement('canvas').getContext('webgl'); } catch (e) { return false; } } },
    { name: 'WebGL 2', note: '检测：canvas.getContext("webgl2")', test: function () { try { return !!doc.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } } },
    { name: 'WebGPU', secure: true, note: 'navigator.gpu 存在即算支持；实际可用性取决于显卡与驱动', test: function () { return !!(g.navigator && g.navigator.gpu); } },
    { name: 'WebAssembly', note: '检测：typeof WebAssembly', test: function () { return typeof g.WebAssembly === 'object' && g.WebAssembly !== null; } },
    { name: 'Web Share（系统分享）', secure: true, note: '移动端支持更好；桌面端多不支持', test: function () { return !!(g.navigator && typeof g.navigator.share === 'function'); } },
    { name: 'Geolocation 定位', secure: true, note: '需要 HTTPS 与用户授权', test: function () { return !!(g.navigator && 'geolocation' in g.navigator) && g.navigator.geolocation !== null; } },
    { name: 'Notification 通知', secure: true, note: '需要用户授权', test: function () { return typeof g.Notification === 'function'; } },
    { name: 'Vibration 震动', note: '主要在移动端浏览器可用', test: function () { return !!(g.navigator && typeof g.navigator.vibrate === 'function'); } },
    { name: 'Battery Status（电量）', note: 'navigator.getBattery；Firefox / Safari 未实现', test: function () { return !!(g.navigator && typeof g.navigator.getBattery === 'function'); } },
    { name: 'Web Bluetooth', secure: true, note: 'Chromium 系桌面 / 安卓；需 HTTPS 与用户授权', test: function () { return !!(g.navigator && g.navigator.bluetooth); } },
    { name: 'Web USB', secure: true, note: 'Chromium 系；需 HTTPS 与用户授权', test: function () { return !!(g.navigator && g.navigator.usb); } },
    { name: 'Web Serial（串口）', secure: true, note: 'Chromium 系桌面；需 HTTPS 与用户授权', test: function () { return !!(g.navigator && g.navigator.serial); } },
    { name: 'Web MIDI', secure: true, note: '需要 HTTPS 与用户授权', test: function () { return !!(g.navigator && typeof g.navigator.requestMIDIAccess === 'function'); } },
    { name: 'SpeechSynthesis（语音合成）', note: '检测：window.speechSynthesis', test: function () { return typeof g.speechSynthesis === 'object' && g.speechSynthesis !== null; } },
    { name: 'SpeechRecognition（语音识别）', note: '仅带 webkit 前缀时为部分支持', test: function () { if (typeof g.SpeechRecognition === 'function') return true; if (typeof g.webkitSpeechRecognition === 'function') return 'partial'; return false; } },
    { name: 'File System Access（本地文件读写）', secure: true, note: '检测：showOpenFilePicker；Chromium 系桌面', test: function () { return typeof g.showOpenFilePicker === 'function'; } },
    { name: 'Drag & Drop（拖放）', note: '检测：draggable 属性支持', test: function () { return 'draggable' in doc.createElement('div') || 'ondragstart' in g; } },
    { name: 'Fullscreen API', note: '检测：document.fullscreenEnabled', test: function () { return doc.fullscreenEnabled === true || typeof doc.documentElement.requestFullscreen === 'function'; } },
    { name: 'Picture-in-Picture 画中画', secure: true, note: '检测：document.pictureInPictureEnabled', test: function () { return doc.pictureInPictureEnabled === true; } },
    { name: 'Payment Request（支付请求）', secure: true, note: '检测：typeof PaymentRequest', test: function () { return typeof g.PaymentRequest === 'function'; } },
    { name: 'Credentials / WebAuthn', secure: true, note: '检测：navigator.credentials 与 PublicKeyCredential', test: function () { return !!(g.navigator && g.navigator.credentials) && typeof g.PublicKeyCredential === 'function'; } },
    { name: 'IntersectionObserver', note: '检测：typeof IntersectionObserver', test: function () { return typeof g.IntersectionObserver === 'function'; } },
    { name: 'ResizeObserver', note: '检测：typeof ResizeObserver', test: function () { return typeof g.ResizeObserver === 'function'; } },
    { name: 'MutationObserver', note: '检测：typeof MutationObserver', test: function () { return typeof g.MutationObserver === 'function'; } },
    { name: 'PerformanceObserver', note: '检测：typeof PerformanceObserver', test: function () { return typeof g.PerformanceObserver === 'function'; } },
    { name: 'BroadcastChannel', note: '检测：多标签页通信', test: function () { return typeof g.BroadcastChannel === 'function'; } },
    { name: 'requestIdleCallback', note: '仅带 webkit 前缀时为部分支持', test: function () { if (typeof g.requestIdleCallback === 'function') return true; if (typeof g.webkitRequestIdleCallback === 'function') return 'partial'; return false; } },
    { name: 'matchMedia', note: '检测：window.matchMedia', test: function () { return typeof g.matchMedia === 'function'; } },
    { name: 'History API（pushState）', note: '检测：history.pushState', test: function () { return !!(g.history && typeof g.history.pushState === 'function'); } },
    { name: 'navigator.sendBeacon', note: '页面关闭前可靠发送统计', test: function () { return !!(g.navigator && typeof g.navigator.sendBeacon === 'function'); } },
    { name: 'Canvas 2D', note: '检测：canvas.getContext("2d")', test: function () { try { return !!doc.createElement('canvas').getContext('2d'); } catch (e) { return false; } } },
    { name: 'OffscreenCanvas', note: '检测：typeof OffscreenCanvas', test: function () { return typeof g.OffscreenCanvas === 'function'; } },
    { name: 'Web Audio API（AudioContext）', note: '仅带 webkit 前缀时为部分支持', test: function () { if (typeof g.AudioContext === 'function') return true; if (typeof g.webkitAudioContext === 'function') return 'partial'; return false; } },
    { name: 'Web Animations（element.animate）', note: '检测：Element.prototype.animate', test: function () { return typeof g.Element !== 'undefined' && typeof g.Element.prototype.animate === 'function'; } },
    { name: 'dialog 元素（showModal）', note: '有 dialog 元素但无 showModal 时为部分支持', test: function () { if (typeof g.HTMLDialogElement === 'function' && typeof g.HTMLDialogElement.prototype.showModal === 'function') return true; if (typeof g.HTMLDialogElement === 'function') return 'partial'; return false; } },
    { name: 'Popover API', note: '检测：HTMLElement.prototype.showPopover', test: function () { return typeof g.HTMLElement !== 'undefined' && typeof g.HTMLElement.prototype.showPopover === 'function'; } },
    { name: 'View Transitions（document.startViewTransition）', note: '检测：页面过渡 API', test: function () { return typeof doc.startViewTransition === 'function'; } },
    { name: 'Navigation API', note: '检测：window.navigation', test: function () { return typeof g.navigation === 'object' && g.navigation !== null; } },
    { name: 'EyeDropper（屏幕取色器）', secure: true, note: 'Chromium 系桌面', test: function () { return typeof g.EyeDropper === 'function'; } }
  ];

  var CSS_CHECKS = [
    { name: 'Grid 布局', note: 'CSS.supports("display", "grid")', test: cssProp('display', 'grid') },
    { name: 'Subgrid', note: 'CSS.supports("grid-template-columns", "subgrid")', test: cssProp('grid-template-columns', 'subgrid') },
    { name: 'Flexbox', note: 'CSS.supports("display", "flex")', test: cssProp('display', 'flex') },
    { name: 'Flex 布局的 gap', note: 'CSS.supports("gap", "1rem")；旧版 Safari 的 flex gap 不支持', test: cssProp('gap', '1rem') },
    { name: '容器查询（container queries）', note: 'CSS.supports("container-type", "inline-size")', test: cssProp('container-type', 'inline-size') },
    { name: ':has() 选择器', note: 'CSS.supports("selector(:has(*))")', test: cssSelector(':has(*)') },
    { name: ':is() / :where()', note: 'CSS.supports("selector(:is(a))")', test: cssSelector(':is(a)') },
    { name: ':focus-visible', note: 'CSS.supports("selector(:focus-visible)")', test: cssSelector(':focus-visible') },
    { name: 'CSS 嵌套（nesting）', note: 'CSS.supports("selector(&)")', test: cssSelector('&') },
    { name: 'View Transitions（CSS）', note: 'CSS.supports("view-transition-name", "none")', test: cssProp('view-transition-name', 'none') },
    { name: 'backdrop-filter', note: '仅带 -webkit- 前缀时为部分支持', test: function () { var s = cssSupports(); if (!s) return false; if (s('backdrop-filter', 'blur(2px)')) return true; if (s('-webkit-backdrop-filter', 'blur(2px)')) return 'partial'; return false; } },
    { name: 'aspect-ratio', note: 'CSS.supports("aspect-ratio", "1")', test: cssProp('aspect-ratio', '1') },
    { name: 'clamp() / min() / max()', note: 'CSS.supports("width", "clamp(1px, 2vw, 3px)")', test: cssProp('width', 'clamp(1px, 2vw, 3px)') },
    { name: 'color-mix()', note: 'CSS.supports("color", "color-mix(in srgb, red 50%, blue)")', test: cssProp('color', 'color-mix(in srgb, red 50%, blue)') },
    { name: 'oklch() 颜色空间', note: 'CSS.supports("color", "oklch(0.6 0.15 250)")', test: cssProp('color', 'oklch(0.6 0.15 250)') },
    { name: 'CSS 自定义属性（var()）', note: 'CSS.supports("color", "var(--x)")', test: cssProp('color', 'var(--x)') },
    { name: 'position: sticky', note: 'CSS.supports("position", "sticky")', test: cssProp('position', 'sticky') },
    { name: 'Scroll Snap', note: 'CSS.supports("scroll-snap-type", "x mandatory")', test: cssProp('scroll-snap-type', 'x mandatory') },
    { name: 'scroll-behavior: smooth', note: 'CSS.supports("scroll-behavior", "smooth")', test: cssProp('scroll-behavior', 'smooth') },
    { name: 'text-wrap: balance', note: 'CSS.supports("text-wrap", "balance")', test: cssProp('text-wrap', 'balance') },
    { name: 'accent-color', note: 'CSS.supports("accent-color", "red")', test: cssProp('accent-color', 'red') },
    { name: '100dvh 动态视口单位', note: 'CSS.supports("height", "100dvh")', test: cssProp('height', '100dvh') },
    { name: 'CSS 逻辑属性（padding-inline）', note: 'CSS.supports("padding-inline", "1px")', test: cssProp('padding-inline', '1px') },
    { name: 'CSS Anchor Positioning', note: 'CSS.supports("anchor-name", "--a")', test: cssProp('anchor-name', '--a') }
  ];

  var MEDIA_CHECKS = [
    { name: 'MP4 / H.264（avc1）', note: 'video.canPlayType(\'video/mp4; codecs="avc1.42E01E"\')', test: mediaTest('video/mp4; codecs="avc1.42E01E"') },
    { name: 'WebM / VP8', note: 'video.canPlayType(\'video/webm; codecs="vp8"\')', test: mediaTest('video/webm; codecs="vp8"') },
    { name: 'WebM / VP9', note: 'video.canPlayType(\'video/webm; codecs="vp9"\')', test: mediaTest('video/webm; codecs="vp9"') },
    { name: 'MP4 / AV1', note: 'video.canPlayType(\'video/mp4; codecs="av01.0.05M.08"\')', test: mediaTest('video/mp4; codecs="av01.0.05M.08"') },
    { name: 'WebM / AV1', note: 'video.canPlayType(\'video/webm; codecs="av01.0.05M.08"\')', test: mediaTest('video/webm; codecs="av01.0.05M.08"') },
    { name: 'MP4 / H.265（HEVC）', note: 'video.canPlayType(\'video/mp4; codecs="hvc1.1.6.L93.B0"\')', test: mediaTest('video/mp4; codecs="hvc1.1.6.L93.B0"') },
    { name: 'HLS（m3u8）', note: 'video.canPlayType("application/vnd.apple.mpegurl")；桌面 Chrome / Firefox 一般不支持', test: mediaTest('application/vnd.apple.mpegurl') },
    { name: 'MP3', note: 'audio.canPlayType("audio/mpeg")', test: mediaTest('audio/mpeg') },
    { name: 'AAC', note: 'audio.canPlayType(\'audio/mp4; codecs="mp4a.40.2"\')', test: mediaTest('audio/mp4; codecs="mp4a.40.2"') },
    { name: 'Opus（WebM）', note: 'audio.canPlayType(\'audio/webm; codecs="opus"\')', test: mediaTest('audio/webm; codecs="opus"') },
    { name: 'Opus（Ogg）', note: 'audio.canPlayType(\'audio/ogg; codecs="opus"\')', test: mediaTest('audio/ogg; codecs="opus"') },
    { name: 'Vorbis（Ogg）', note: 'audio.canPlayType(\'audio/ogg; codecs="vorbis"\')', test: mediaTest('audio/ogg; codecs="vorbis"') },
    { name: 'FLAC', note: 'audio.canPlayType("audio/flac")', test: mediaTest('audio/flac') },
    { name: 'WAV（PCM）', note: 'audio.canPlayType(\'audio/wav; codecs="1"\')', test: mediaTest('audio/wav; codecs="1"') }
  ];

  var GROUPS = [
    { id: 'js', title: 'JavaScript 语言与内置对象', items: JS_CHECKS },
    { id: 'api', title: 'Web API', items: API_CHECKS },
    { id: 'css', title: 'CSS 特性', items: CSS_CHECKS },
    { id: 'media', title: '媒体格式支持（canPlayType）', items: MEDIA_CHECKS }
  ];

  var STATUS_MARK = { yes: '✓', partial: '◐', no: '✕' };
  var STATUS_TEXT = { yes: '支持', partial: '部分支持', no: '不支持' };

  /* ================= 环境信息 ================= */

  function envList() {
    var n = g.navigator || {};
    var list = [];
    function add(k, v) { list.push({ k: k, v: String(v) }); }
    add('浏览器标识', n.userAgent || '未知');
    add('平台', n.platform || '未提供');
    add('CPU 逻辑核数', typeof n.hardwareConcurrency === 'number' ? n.hardwareConcurrency + ' 核' : '未提供');
    add('设备内存', typeof n.deviceMemory === 'number' ? '约 ' + n.deviceMemory + ' GB' : '未提供（仅 Chromium 系）');
    add('屏幕分辨率', g.screen ? g.screen.width + ' × ' + g.screen.height : '未知');
    add('视口尺寸', g.innerWidth + ' × ' + g.innerHeight);
    add('设备像素比 DPR', String(g.devicePixelRatio || 1));
    add('颜色深度', g.screen ? g.screen.colorDepth + ' 位' : '未知');
    add('语言', (n.languages && n.languages.length ? n.languages.join(', ') : n.language) || '未知');
    var tz = '未知';
    try {
      var ro = Intl.DateTimeFormat().resolvedOptions();
      tz = (ro.timeZone || '未知') + '（UTC' + (new Date().getTimezoneOffset() <= 0 ? '+' : '-') +
        u.pad2(Math.floor(Math.abs(new Date().getTimezoneOffset()) / 60)) + ':' + u.pad2(Math.abs(new Date().getTimezoneOffset()) % 60) + '）';
    } catch (e) { /* 忽略 */ }
    add('时区', tz);
    add('在线状态', n.onLine ? '在线' : '离线');
    add('Cookie 已启用', n.cookieEnabled ? '是' : '否');
    add('触屏', (n.maxTouchPoints && n.maxTouchPoints > 0) ? '支持（' + n.maxTouchPoints + ' 个触点）' : '未检测到触屏');
    var reduce = false, dark = false;
    try { reduce = g.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* 忽略 */ }
    try { dark = g.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* 忽略 */ }
    add('减少动效偏好', reduce ? '开启（reduce）' : '未开启');
    add('系统配色偏好', dark ? '深色' : '浅色');
    add('安全上下文', g.isSecureContext ? '是（可调用安全相关 API）' : '否（部分 API 受限）');
    add('页面协议', g.location ? g.location.protocol : '未知');
    return list;
  }

  /* ================= 界面 ================= */

  ToolHub.register({
    id: 'browser-support',
    name: '浏览器功能支持检测',
    icon: '🧭',
    category: 'browser',
    keywords: ['浏览器', '支持', '检测', '特性', '兼容性', 'browser', 'support', 'can i use', 'feature', 'ua'],
    desc: '逐项检测当前浏览器对 JavaScript 语法、Web API、CSS 特性与媒体格式的支持情况，并给出环境信息与可复制报告。',
    mount: function (root) {
      var summaryWrap = u.el('div', { class: 'bs-summary' });
      var progress = u.el('div', { class: 'progress', 'aria-hidden': 'true' });
      var progressYes = u.el('span', { class: 'p-yes' });
      var progressPartial = u.el('span', { class: 'p-partial' });
      var progressNo = u.el('span', { class: 'p-no' });
      progress.appendChild(progressYes);
      progress.appendChild(progressPartial);
      progress.appendChild(progressNo);
      var groupsWrap = u.el('div', {});
      var envWrap = u.el('div', { class: 'env-grid' });
      var stampEl = u.el('div', { class: 'hint' });
      var reportText = '';
      var lastResults = null;

      function pill(cls, n, l) {
        return u.el('div', { class: 'bs-pill ' + cls }, u.el('div', { class: 'n', text: String(n) }), u.el('div', { class: 'l', text: l }));
      }

      function evaluateAll() {
        var all = [];
        var groupsOut = [];
        var secureOk = g.isSecureContext === true;
        GROUPS.forEach(function (grp) {
          var items = [];
          grp.items.forEach(function (item) {
            var raw;
            try { raw = item.test(); } catch (e) { raw = false; }
            var status = raw === 'partial' ? 'partial' : (raw ? 'yes' : 'no');
            var note = item.note || '';
            if (status === 'yes' && item.secure && !secureOk) {
              status = 'partial';
              note = (note ? note + '；' : '') + '需要 HTTPS / localhost 安全上下文，当前页面不满足，实际调用可能不可用';
            }
            var entry = { name: item.name, note: note, status: status };
            items.push(entry);
            all.push(entry);
          });
          groupsOut.push({ id: grp.id, title: grp.title, items: items });
        });
        return { all: all, groups: groupsOut };
      }

      function render() {
        var res = evaluateAll();
        lastResults = res;
        var yes = 0, partial = 0, no = 0;
        res.all.forEach(function (it) {
          if (it.status === 'yes') yes++;
          else if (it.status === 'partial') partial++;
          else no++;
        });
        var total = res.all.length;
        var rate = total ? Math.round((yes + partial * 0.5) / total * 100) : 0;

        u.clear(summaryWrap);
        summaryWrap.appendChild(pill('yes', yes, '已支持'));
        summaryWrap.appendChild(pill('partial', partial, '部分支持'));
        summaryWrap.appendChild(pill('no', no, '不支持'));
        summaryWrap.appendChild(pill('rate', rate + '%', '综合支持率（共 ' + total + ' 项）'));

        progressYes.style.width = (total ? yes / total * 100 : 0) + '%';
        progressPartial.style.width = (total ? partial / total * 100 : 0) + '%';
        progressNo.style.width = (total ? no / total * 100 : 0) + '%';

        // 分组列表
        u.clear(groupsWrap);
        res.groups.forEach(function (grp) {
          var gYes = 0;
          grp.items.forEach(function (it) { if (it.status === 'yes') gYes++; });
          var list = u.el('div', { class: 'bs-list' });
          grp.items.forEach(function (it) {
            list.appendChild(u.el('div', { class: 'bs-item ' + it.status, title: STATUS_TEXT[it.status] },
              u.el('span', { class: 'bs-status', 'aria-hidden': 'true', text: STATUS_MARK[it.status] }),
              u.el('span', { class: 'bs-name' }, it.name, u.el('span', { class: 'sr-only' }, '：' + STATUS_TEXT[it.status])),
              u.el('span', { class: 'bs-note', text: it.note || '—' })
            ));
          });
          groupsWrap.appendChild(u.el('section', { class: 'bs-group' },
            u.el('div', { class: 'bs-group-head' },
              u.el('h3', { text: grp.title }),
              u.el('span', { class: 'badge ' + (gYes === grp.items.length ? 'ok' : 'info'), text: gYes + ' / ' + grp.items.length + ' 支持' })
            ),
            list
          ));
        });

        // 环境信息
        var env = envList();
        u.clear(envWrap);
        env.forEach(function (e) {
          envWrap.appendChild(u.el('div', { class: 'env-item' },
            u.el('div', { class: 'env-key', text: e.k }),
            u.el('div', { class: 'env-val', text: e.v })
          ));
        });

        var now = new Date();
        stampEl.textContent = '检测时间：' + now.getFullYear() + '-' + u.pad2(now.getMonth() + 1) + '-' + u.pad2(now.getDate()) + ' ' +
          u.pad2(now.getHours()) + ':' + u.pad2(now.getMinutes()) + ':' + u.pad2(now.getSeconds()) + ' · 共 ' + total + ' 项检测（' + yes + ' 支持 / ' + partial + ' 部分 / ' + no + ' 不支持）';

        // 报告文本
        var lines = [];
        lines.push('工具通 · 浏览器能力检测报告');
        lines.push('检测时间：' + stampEl.textContent.replace('检测时间：', ''));
        lines.push('综合支持率：' + rate + '%（已支持 ' + yes + ' / 部分支持 ' + partial + ' / 不支持 ' + no + ' / 共 ' + total + ' 项）');
        lines.push('');
        lines.push('[ 环境信息 ]');
        env.forEach(function (e) { lines.push(e.k + '：' + e.v); });
        res.groups.forEach(function (grp) {
          var gy = 0;
          grp.items.forEach(function (it) { if (it.status === 'yes') gy++; });
          lines.push('');
          lines.push('[ ' + grp.title + ' ] ' + gy + ' / ' + grp.items.length + ' 支持');
          grp.items.forEach(function (it) {
            lines.push(STATUS_MARK[it.status] + ' ' + it.name + (it.note ? ' — ' + it.note : ''));
          });
        });
        reportText = lines.join('\n');
      }

      var copyReport = u.copyBtn(function () { return reportText; }, '复制检测报告', { primary: true });
      var refreshBtn = u.el('button', { type: 'button', class: 'btn', onclick: render }, '重新检测');

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('div', { class: 'row-between' },
          u.el('h2', { class: 'panel-title', style: { marginBottom: '0' } }, '检测汇总'),
          u.el('div', { class: 'toolbar' }, refreshBtn, copyReport)
        ),
        u.el('div', { class: 'mt-12' }, summaryWrap),
        progress,
        stampEl,
        u.el('div', { class: 'hint' },
          '判定规则：✓ 支持 · ◐ 部分支持（仅有前缀实现 / canPlayType 返回 maybe / 需要安全上下文但当前不满足）· ✕ 不支持。' +
          '所有检测都在本地执行，不发送任何数据。')
      ));

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '设备与运行环境'),
        envWrap
      ));

      root.appendChild(u.el('section', { class: 'panel' },
        u.el('h2', { class: 'panel-title' }, '逐项检测结果'),
        groupsWrap
      ));

      render();
    }
  });

})(typeof globalThis !== 'undefined' ? globalThis : window);
