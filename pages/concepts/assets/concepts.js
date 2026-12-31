/*
 * 工具通 · 物理互动笔记（pages/concepts）共享小脚本
 * 只做一件事：在长页面右下角挂一个「回到顶部」按钮，滚动超过一屏后出现。
 * 无外部依赖、无网络请求；页面内的物理模拟各自内联在对应 HTML 里。
 */
(function () {
  'use strict';

  function mountToTop() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'to-top';
    btn.textContent = '↑ 顶部';
    btn.setAttribute('aria-label', '回到页面顶部');
    btn.tabIndex = -1;
    document.body.appendChild(btn);

    var ticking = false;

    function sync() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var show = y > 700;
      btn.classList.toggle('is-shown', show);
      btn.tabIndex = show ? 0 : -1;
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(sync);
    }, { passive: true });

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      var back = document.querySelector('.cn-back');
      if (back) back.focus({ preventScroll: true });
    });

    sync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountToTop);
  } else {
    mountToTop();
  }
})();
