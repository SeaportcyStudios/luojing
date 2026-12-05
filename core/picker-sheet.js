/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/**
 * 罗经 · 选择器卡片（日期 / 时间）共享组件
 * ============================================================
 * 只解决一个问题：移动端软键盘弹出时，把底部卡片"抬到键盘之上"。
 *
 * 最优做法（不看输入框焦点、不猜键盘状态）：
 *   直接读 visualViewport —— 它反映真实可见区域。
 *   键盘高度 = window.innerHeight - visualViewport.height（减去 offsetTop）。
 *   把这个高度写进 CSS 变量 --kp-float，卡片用 transform 抬起来。
 *
 * 好处：
 *   - 键盘怎么关都行（点键盘 ×、点空白、返回键）：visibleViewport 一变就归位；
 *   - 不需要检测 focus，不会出现"键盘收了但卡片还挂着"；
 *   - 卡片高度保持内容驱动，不做持久拔高，不产生空洞；
 *   - transform + transition，高度变化有过渡动画；
 *   - 桌面端没有软键盘，偏移恒为 0。
 */
(function () {
  'use strict';

  var D = window.Diting = window.Diting || {};
  D.ui = D.ui || {};

  function visibleHeight() {
    var vv = window.visualViewport;
    if (vv && vv.height) return vv.height + (vv.offsetTop || 0);
    return window.innerHeight;
  }

  var LAST = null;

  var LAST = null;

  var LAST = null;

  function watch(mask) {
    if (!mask) return null;
    function panelEl() { return mask.querySelector('.dp-panel, .tp-panel'); }

    function apply(px) {
      var el = panelEl();
      if (!el) return;
      var v = Math.max(0, Math.min(420, Math.round(px || 0)));
      el.style.transform = v ? 'translateY(' + (-v) + 'px)' : '';
    }

    var isMobile = window.matchMedia('(max-width: 620px)').matches;
    /* 打开选择器时暂停背景氛围动画：键盘动画期间少一条持续重绘，合成更稳 */
    if (isMobile) document.documentElement.classList.add('picker-open');
    if (!isMobile) return { destroy: function () {}, setOffset: function () {} };

    var vv = window.visualViewport;
    var base = window.innerHeight;

    function update() {
      var vh = window.innerHeight;
      if (vh > base) base = vh;
      var visible = (vv && vv.height) ? (vv.height + (vv.offsetTop || 0)) : vh;
      /* 窗口不随键盘缩放时（Android 沉浸式 / 鸿蒙）用原生上报的 __ime；
         visualViewport 有变化时作为兜底 */
      apply(Math.max(base - vh, vh - visible));
    }
    bindFocusLift(mask);

    if (vv) { vv.addEventListener('resize', update); vv.addEventListener('scroll', update); }
    window.addEventListener('resize', update);
    update();

    LAST = {
      setOffset: apply,
      destroy: function () {
        if (vv) { vv.removeEventListener('resize', update); vv.removeEventListener('scroll', update); }
        window.removeEventListener('resize', update);
        blurActive(mask);
        apply(0);
        document.documentElement.classList.remove('picker-open');
      }
    };
    return LAST;
  }

  /* Android WebView 键盘弹出时 visualViewport 不一定缩，
     原生壳会通过 window.__ime(cssPx) 把真实键盘高度传进来。 */
  /* 键盘高度缓存：原生在动画结束时回写真实值，网页聚焦时先用缓存值预判抬起 */
  var kbHeight = 0;
  try {
    window.addEventListener('orientationchange', function () { kbHeight = 0; });
  } catch (e) {}
  var kbDur = 240;
  /* 记住上次键盘高度：冷启动后第一次聚焦也能准确预判，不会跳一下 */
  try {
    var savedKb = parseInt(localStorage.getItem('luojing:kb'), 10);
    if (savedKb > 40 && savedKb < 420) kbHeight = savedKb;
  } catch (e) {}

  function blurActive(mask) {
    var a = document.activeElement;
    if (a && mask && mask.contains(a) && a.blur) a.blur();
  }

  /* 平板/桌面走 PC 布局（居中弹窗）：键盘不会盖住卡片，不需要任何位移 */
  function isMobileNow() {
    try { return window.matchMedia('(max-width: 620px)').matches; } catch (e) { return false; }
  }

  function reducedMotion() {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function applyIme(px, dur) {
    var el = document.querySelector('.dp-mask.show .dp-panel, .dp-mask.show .tp-panel, .tp-mask.show .dp-panel, .tp-mask.show .tp-panel');
    var v = Math.max(0, Math.min(420, Math.round(Number(px) || 0)));
    var d = reducedMotion() ? 0 : Math.round(Number(dur) || 240);
    if (!el) return;
    /* PC 布局（平板/桌面）：键盘不会盖住居中弹窗，卡片保持不动，也不写缓存 */
    if (!isMobileNow()) {
      el.style.transition = '';
      el.style.transform = '';
      return;
    }
    if (v > 40) {
      kbHeight = v;
      kbDur = d;
      try { localStorage.setItem('luojing:kb', String(v)); } catch (e) {}
    }
    el.style.transition = 'transform ' + d + 'ms cubic-bezier(.2,.85,.3,1)';
    void el.offsetHeight;
    el.style.transform = v ? 'translateY(' + (-v) + 'px)' : '';
  }
  window.__ime = applyIme;
  window.__imeSmooth = applyIme;

  /* 输入框聚焦：立刻用"上次键盘高度"平滑抬起（不等系统动画，避免感知延迟） */
  function bindFocusLift(mask) {
    mask.addEventListener('focusin', function (e) {
      if (!isMobileNow()) return;
      if (!e.target || !e.target.classList) return;
      if (!e.target.classList.contains('dp-type') && !e.target.classList.contains('tp-type')) return;
      applyIme(kbHeight > 40 ? kbHeight : 280, kbDur);
    });
    mask.addEventListener('focusout', function (e) {
      if (!isMobileNow()) return;
      if (!e.target || !e.target.classList) return;
      if (!e.target.classList.contains('dp-type') && !e.target.classList.contains('tp-type')) return;
      applyIme(0, kbDur);
    });
  }

  D.ui.sheet = { watch: watch, visibleHeight: visibleHeight, last: function () { return LAST; } };
})();
