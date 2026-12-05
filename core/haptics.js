/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/**
 * 罗经 · 触感反馈（震动）
 * ============================================================
 * 2026-11-30：哥要求"涉及效果的传感器和触感不能忘"。
 * 一条通道，三种环境：
 *   1. APK      → window.AndroidHaptics（Kotlin 桥，见 HapticsBridge.kt）
 *   2. HAP      → window.HarmonyHaptics（ArkTS 桥，见 Index.ets）
 *   3. 浏览器    → navigator.vibrate（安卓 Chrome 支持；iOS 不支持，静默跳过）
 *
 * 用法：
 *   Diting.haptic('tap')     轻点：按钮、导航、选择项
 *   Diting.haptic('cast')    摇卦：连击三下，像掷钱
 *   Diting.haptic('shakeCast') 摇一摇摇出卦：短两下 + 持续一段
 *   Diting.haptic('success') 出结果
 *   Diting.haptic('warn')    校验失败 / 需要注意
 *   Diting.haptic([12,30,12]) 自定义毫秒数组
 *
 * 约定：
 *   - 只在"用户主动操作导致状态变化"时震，滚动、悬停、入场不动它；
 *   - 尊重系统降级：拿不到通道就什么都不做，绝不报错；
 *   - 统一节流 40ms，避免连点时糊成一片长震。
 * ============================================================ */
(function (global) {
  'use strict';

  /* 时长说明：部分安卓/鸿蒙机型对 <20ms 的震动直接忽略或极弱，
     所以所有"轻震"都拉到 26–32ms，保证能明确感觉到。 */
  var PATTERNS = {
    tap: [45],             /* 普通按钮 */
    select: [48],          /* 选项切换 / 列表条目 / chip */
    toggle: [50],          /* 展开/收起、开关 */
    focus: [40],           /* 输入框聚焦 */
    wheel: [32],           /* 滚轮一格 */
    confirm: [30, 90, 30], /* 确定：两下 */
    read: [170],           /* 看解读：长震一段 */
    cast: [26, 48, 26, 48, 26],
    /* 摇一摇：摇动时短三下 */
    shakeTick: [26, 56, 26, 56, 26],
    /* 摇出卦：长震一段 */
    castLong: [460],
    /* 上滑散卦：比出卦更长 */
    swipeLong: [580],
    success: [24, 50, 34],
    warn: [40, 60, 40]
  };

  var last = 0;
  var lastLongKind = {};

  function resolve(ms) {
    if (typeof ms === 'string') return PATTERNS[ms] || PATTERNS.tap;
    if (Array.isArray(ms)) return ms;
    if (typeof ms === 'number' && ms > 0) return [ms];
    return PATTERNS.tap;
  }

  function nativeBridge() {
    return global.AndroidHaptics || global.HarmonyHaptics || null;
  }

  function canVibrate() {
    return !!(global.navigator && typeof global.navigator.vibrate === 'function');
  }

  /* 短震动走系统触摸反馈（View.performHapticFeedback），
     它和系统 UI 的点按反馈同一条通道，部分 OEM 上比裸 vibrator 明显。 */
  function viaSystemFeedback(kindName, pattern) {
    var bridge = global.AndroidHaptics;
    if (!bridge || typeof bridge.hapticFeedback !== 'function') return false;
    var total = 0;
    for (var i = 0; i < pattern.length; i++) total += pattern[i];
    if (total > 120) return false;              /* 长震仍用波形 */
    var kind = (kindName === 'wheel') ? 'wheel'
      : (kindName === 'focus') ? 'focus'
      : (kindName === 'confirm') ? 'confirm'
      : (kindName === 'tap' || kindName === 'select' || kindName === 'toggle') ? 'tap'
      : 'tap';
    try { return bridge.hapticFeedback(kind) !== false; } catch (e) { return false; }
  }

  function haptic(ms) {
    var pattern = resolve(ms);
    var now = Date.now();
    /* 长震（出卦/解读/上滑）不参与 40ms 节流：
       否则"摇三下短震"刚打完，紧接着的出卦长震会被吞掉。 */
    var total = 0;
    for (var pi = 0; pi < pattern.length; pi++) total += pattern[pi];
    if (total <= 120 && now - last < 40) return false;
    /* 同一种长震 300ms 内去重：按钮点按的自动长震 + 业务代码里的长震只响一次 */
    if (typeof ms === 'string' && total > 120) {
      if (lastLongKind[ms] && now - lastLongKind[ms] < 300) return false;
      lastLongKind[ms] = now;
    }
    last = now;

    /* 先试系统触摸反馈通道（仅安卓桥提供） */
    var okSys = viaSystemFeedback(typeof ms === 'string' ? ms : '', pattern);

    var ok = false;
    var bridge = nativeBridge();
    if (bridge) {
      try {
        if (typeof bridge.vibrate === 'function') {
          /* 原生侧收 JSON 数组，一次调用完成整段节奏 */
          ok = bridge.vibrate(JSON.stringify(pattern)) !== false;
        }
      } catch (e) { ok = false; }
    }
    if (!ok && canVibrate()) {
      try { ok = global.navigator.vibrate(pattern); } catch (e) { ok = false; }
    }
    return ok || okSys;
  }

  global.Diting = global.Diting || {};
  global.Diting.haptic = haptic;
  global.Diting.hapticPatterns = PATTERNS;
  global.Diting.hapticAvailable = function () {
    return !!nativeBridge() || canVibrate();
  };

  /* ---------- 默认绑定：这些交互自动带轻震 ----------
     只挂在"会改变状态"的元素上，动效/滚动不震。 */
  var HAPTIC_ATTR = '[data-haptic]';
  var TAP_SEL = 'button, [role="tab"], [role="button"], .nav-item, .chip, .seg-item, .sp-item, .dp-item, ' +
    '.tp-quick button, .tp-chip, .sc-back-exit, .sc-exit, .share-do, .share-size, ' +
    'summary, .rules-toggle, .lk-chip, .style-item, .spot, .spot-row, .spot-more, .pill, .tab, ' +
    '.palace tr, .row, .list-item, .link, a[data-external]';
  var CONFIRM_SEL = '.dp-ok, .tp-ok, .sp-ok, .dp-apply, [data-confirm]';
  var FOCUS_SEL = 'input, textarea, select, .dp-trigger, .tp-trigger, .sp-trigger, .sel-trigger, ' +
    '.sit-range, .range';
  var WHEEL_SEL = '.sp-list, .dp-list, .tp-list, .sp-panel, .dp-panel, .tp-panel';
  var READ_SEL = '[data-read], .read-btn, .ly-read, .mh-read, .read, .btn-read';

  var lastWheel = 0;

  function onPointerDown(e) {
    var el = e.target;
    if (!el || !el.closest) return;
    /* 明确指定节奏的优先 */
    var attrEl = el.closest(HAPTIC_ATTR);
    if (attrEl) {
      var pat = attrEl.getAttribute('data-haptic');
      if (pat) { haptic(pat); return; }
    }
    if (el.closest(CONFIRM_SEL)) { haptic('confirm'); return; }
    if (el.closest(READ_SEL)) { haptic('read'); return; }
    /* 文字兜底：任何写「解读」的按钮都给长震 */
    var btnEl = el.closest('button, [role="button"], .chip, .sc-read');
    if (btnEl) {
      var txt = (btnEl.textContent || '').trim();
      if (txt.indexOf('解读') >= 0) { haptic('read'); return; }
    }
    if (el.closest(FOCUS_SEL)) { haptic('focus'); return; }
    if (el.closest('summary')) { haptic('toggle'); return; }
    if (el.closest(TAP_SEL)) { haptic('select'); return; }
  }

  function onWheel(e) {
    var el = e.target;
    if (!el || !el.closest) return;
    if (!el.closest(WHEEL_SEL)) return;
    var now = Date.now();
    if (now - lastWheel < 55) return;   /* 滚轮一格一震，别糊成一片 */
    lastWheel = now;
    haptic('wheel');
  }

  /* 触感自检：连续点 3 下底部版本号 → 弹提示 + 打一段确定节奏，
     用来区分"桥没起来"还是"某个按钮没覆盖"。 */
  var verTaps = 0, verTimer = null;
  function selfTest() {
    var ok = !!nativeBridge() || canVibrate();
    var bridgeName = global.AndroidHaptics ? 'AndroidHaptics'
      : (global.HarmonyHaptics ? 'HarmonyHaptics'
      : (canVibrate() ? 'navigator.vibrate' : 'none'));
    haptic('confirm');
    setTimeout(function () { haptic('read'); }, 200);
    var el = document.createElement('div');
    el.className = 'share-toast';
    el.textContent = '触感自检：' + (ok ? '可用 · ' + bridgeName : '不可用（系统可能关闭了触感）');
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
    setTimeout(function () {
      el.classList.remove('on');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 2400);
    return ok;
  }
  global.Diting.hapticSelfTest = selfTest;

  function bind() {
    if (!global.document) return;
    document.addEventListener('click', function (e) {
      var el = e.target;
      if (!el || !el.closest) return;
      if (!el.closest('.foot-ver')) return;
      verTaps++;
      if (verTimer) clearTimeout(verTimer);
      verTimer = setTimeout(function () { verTaps = 0; }, 1200);
      if (verTaps >= 3) { verTaps = 0; selfTest(); }
    }, { passive: true, capture: true });
    if (global.PointerEvent) {
      document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    } else {
      document.addEventListener('touchstart', onPointerDown, { passive: true, capture: true });
      document.addEventListener('mousedown', onPointerDown, { passive: true, capture: true });
    }
    document.addEventListener('wheel', onWheel, { passive: true, capture: true });

    /* 手机上的"滚轮"：日期/时间/选择器的滚动列，滚动一格震一下 */
    var lastScrollTick = 0;
    var WHEEL_COL = '.dp-wheel, .tp-wheel, .sp-wheel, .dp-wheel-wrap, .tp-wheel-wrap, .sp-wheel-wrap';
    document.addEventListener('scroll', function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches(WHEEL_COL)) return;
      var now = Date.now();
      if (now - lastScrollTick < 150) return;   /* 滚动一格一震，别糊成连续震 */
      lastScrollTick = now;
      haptic('wheel');
    }, { passive: true, capture: true });
    document.addEventListener('pointerdown', function (e) {
      var el = e.target;
      if (!el || !el.closest) return;
      if (el.closest(WHEEL_COL)) haptic('wheel');
    }, { passive: true, capture: true });

    /* 滑块（方位/角度等）：拖动时一小段一震 */
    var lastRange = 0;
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || !el.matches || !el.matches('input[type="range"]')) return;
      var now = Date.now();
      if (now - lastRange < 90) return;
      lastRange = now;
      haptic('wheel');
    }, { passive: true, capture: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})(window);
