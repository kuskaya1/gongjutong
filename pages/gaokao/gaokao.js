/* 工具通 · 高考真题整页浏览（共享脚本，经典脚本，defer 加载）
   功能：页码导航当前页高亮（滚动联动）；无 JS 时页码锚点照常可用。 */
(function () {
  'use strict';

  var pagerLinks = document.querySelectorAll('.pager a[href^="#p"]');
  if (!pagerLinks.length) return;
  if (typeof window.IntersectionObserver !== 'function') return;

  var linkByPage = {};
  for (var i = 0; i < pagerLinks.length; i++) {
    var a = pagerLinks[i];
    var id = a.getAttribute('href').slice(1);
    linkByPage[id] = a;
  }

  var figures = document.querySelectorAll('.paper .page');
  if (!figures.length) return;

  var visible = {};
  var currentId = null;

  function setCurrent(id) {
    if (id === currentId) return;
    currentId = id;
    for (var key in linkByPage) {
      if (!Object.prototype.hasOwnProperty.call(linkByPage, key)) continue;
      var link = linkByPage[key];
      if (key === id) {
        link.classList.add('is-current');
        link.setAttribute('aria-current', 'true');
      } else {
        link.classList.remove('is-current');
        link.removeAttribute('aria-current');
      }
    }
  }

  var observer = new IntersectionObserver(function (entries) {
    for (var j = 0; j < entries.length; j++) {
      var entry = entries[j];
      var id = entry.target.id;
      if (entry.isIntersecting) {
        visible[id] = entry.intersectionRatio;
      } else {
        delete visible[id];
      }
    }
    var best = null;
    var bestRatio = -1;
    for (var pageId in visible) {
      if (!Object.prototype.hasOwnProperty.call(visible, pageId)) continue;
      if (visible[pageId] > bestRatio) {
        bestRatio = visible[pageId];
        best = pageId;
      }
    }
    if (best) setCurrent(best);
  }, { rootMargin: '-96px 0px -40% 0px', threshold: [0, 0.05, 0.2, 0.5, 0.8, 1] });

  for (var k = 0; k < figures.length; k++) {
    observer.observe(figures[k]);
  }
})();
