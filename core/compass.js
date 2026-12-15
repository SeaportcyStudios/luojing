/*! © 2026 SeaportcyStudios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 SeaportcyStudios. All rights reserved.
 * 罗经全量版 · 手机罗盘
 * ============================================================
 * 两条路径：
 *   1. APK 内：走 Android 原生桥（AndroidSensor），读数稳定
 *   2. 浏览器：走 DeviceOrientation，需要 HTTPS 或 localhost
 *
 * 网页侧统一回调：方位角度数，0=正北，顺时针
 * ============================================================
 */
(function () {
  'use strict';

  var listeners = [];
  var running = false;
  var available = (typeof DeviceOrientationEvent !== 'undefined');

  /* ---- 原生桥：Android 或 HarmonyOS ---- */
  // Android 的桥有 available()；鸿蒙的桥只有 start()/stop()，存在即视为可用
  var nativeBridge = null;
  if (typeof window.AndroidSensor !== 'undefined') {
    nativeBridge = window.AndroidSensor;
  } else if (typeof window.HarmonySensor !== 'undefined') {
    nativeBridge = window.HarmonySensor;
  }
  var nativeRunning = false;

  function nativeAvailable() {
    if (!nativeBridge) return false;
    try {
      return (typeof nativeBridge.available === 'function')
        ? !!nativeBridge.available()
        : true;
    } catch (e) { return false; }
  }

  /* 原生回调入口（Kotlin 侧调用 window.__onCompass(deg)） */
  function ensureNativeHook() {
    window.__onCompass = function (deg) {
      var v = parseFloat(deg);
      if (!isFinite(v)) return;
      var out = stabilize(v);
      if (out == null) return;
      window.__compassLast = { deg: out, at: Date.now() };
      try { window.dispatchEvent(new CustomEvent('diting:heading', { detail: { deg: out } })); } catch (e) {}
      listeners.forEach(function (cb) {
        try { cb(out); } catch (err) {}
      });
    };
  }

  function startNative() {
    if (nativeRunning) return true;
    ensureNativeHook();
    try {
      var ok = nativeBridge.start();
      /* 鸿蒙桥 start() 没有返回值：undefined 也当作启动成功，否则每次都会重复 start */
      nativeRunning = (ok === false) ? false : true;
      return nativeRunning;
    } catch (e) {
      return false;
    }
  }

  function stopNative() {
    if (!nativeRunning) return;
    nativeRunning = false;
    try { nativeBridge.stop(); } catch (e) {}
    window.__onCompass = null;
  }

  /* ---- 浏览器 DeviceOrientation ---- */
  var smoothOut = null;
  var warmStart = 0;
  var lastEmit = 0;

  /* 自适应低通：刚启动时磁力计还没稳定，用更重的平滑；稳定后放松，跟手更快 */
  function stabilize(raw) {
    var now = Date.now();
    if (!warmStart) warmStart = now;
    var warming = (now - warmStart) < 1200;
    var alpha = warming ? 0.12 : 0.34;
    if (smoothOut == null) smoothOut = raw;
    var d = angleDelta(smoothOut, raw);
    /* 死区：小于 0.25° 的抖动直接忽略 */
    if (Math.abs(d) < 0.25 && !warming) return null;
    smoothOut = (smoothOut + d * alpha + 360) % 360;
    /* 发送节流：最多 30Hz */
    if (now - lastEmit < 30) return null;
    lastEmit = now;
    return smoothOut;
  }

  function onOrient(e) {
    // 【诊断】把原始事件数字段暴露出来，方便真机排查
    window.__lastOrient = {
      alpha: e.alpha, beta: e.beta, gamma: e.gamma,
      absolute: e.absolute,
      compass: e.webkitCompassHeading,
      hasAcc: !!e.accelerationIncludingGravity
    };

    var h = null;
    // iOS：webkitCompassHeading 已是「面向方向」，顺时针从北
    if (typeof e.webkitCompassHeading === 'number' && isFinite(e.webkitCompassHeading)) {
      h = e.webkitCompassHeading;
    } else if (e.absolute && typeof e.alpha === 'number' && isFinite(e.alpha)) {
      h = (360 - e.alpha) % 360;
    } else if (typeof e.alpha === 'number' && isFinite(e.alpha)) {
      // 部分安卓只给 alpha 不给 absolute，先按可用处理（误差由用户校准）
      h = (360 - e.alpha) % 360;
    }
    if (h === null) return;

    var out = stabilize(h);
    if (out == null) return;
    window.__compassSmooth = out;
    window.__compassLast = { deg: out, at: Date.now() };

    listeners.forEach(function (cb) {
      try { window.dispatchEvent(new CustomEvent('diting:heading', { detail: { deg: out } })); } catch (e) {}
      try { cb(out); } catch (err) {}
    });
  }

  /* 处理 0/360 跨越，避免滤波时反向跳变 */
  function angleDelta(from, to) {
    var d = to - from;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  }

  function attach() {
    if (running) return;
    window.addEventListener('deviceorientationabsolute', onOrient, true);
    window.addEventListener('deviceorientation', onOrient, true);
    running = true;
  }

  function detach() {
    if (!running) return;
    window.removeEventListener('deviceorientationabsolute', onOrient, true);
    window.removeEventListener('deviceorientation', onOrient, true);
    running = false;
  }

  /**
   * 开始监听
   * @param {Function} cb 收到朝向度数（0=北，顺时针）
   * @param {Function} onFail 失败回调，参数为原因
   */
  var noDataRetry = null;
  var startSeq = 0;
  function kickRetry() {
    if (noDataRetry) clearTimeout(noDataRetry);
    var at = Date.now();
    noDataRetry = setTimeout(function () {
      var lastSeen = window.__compassLast;
      if (lastSeen && lastSeen.at > at - 200) return;   /* 已有数据 */
      if (nativeAvailable()) {
        /* 首次启动传感器有时不推数据：再踢一次 start（原生侧幂等） */
        try { nativeBridge.start(); } catch (e) {}
      }
    }, 1000);
  }

  function start(cb, onFail) {
    var mySeq = ++startSeq;
    /* 隐私说明未明确同意前绝不启动任何传感器；undefined 也视为未同意。 */
    if (window.__luojingPrivacyConsent !== true) {
      if (onFail) onFail('请先阅读并同意隐私说明');
      return false;
    }

    // 优先走 APK 原生桥；先把同意状态同步给原生，避免桥还没收到状态。
    if (typeof window.__luojingSyncNativeConsent === 'function') window.__luojingSyncNativeConsent(true);
    if (nativeAvailable()) {
      listeners.push(cb);
      kickRetry();
      if (!startNative()) {
        listeners.pop();
        if (onFail) onFail('当前设备没有可用的方向传感器，请手动输入方位');
        return false;
      }
      /* 原生桥也可能“启动成功但不推数据”；超时后明确失败，避免按钮永久卡在读取中。 */
      var nativeStartAt = Date.now();
      setTimeout(function () {
        if (mySeq !== startSeq || !nativeRunning) return;
        var seen = window.__compassLast;
        if (!seen || seen.at < nativeStartAt) {
          try { nativeBridge.stop(); } catch (e) {}
          nativeRunning = false;
          listeners = [];
          if (onFail) onFail('当前设备没有可用的方向传感器，请手动输入方位');
        }
      }, 2500);
      return true;
    }

    if (!available) {
      if (onFail) onFail('当前设备没有可用的方向传感器，请手动输入方位');
      return false;
    }
    /* 首点即有值：最近 8 秒内的读数直接回放一次 */
    var cached = window.__compassLast;
    if (cached && Date.now() - cached.at < 8000) {
      try { cb(cached.deg); } catch (e) {}
    }
    listeners.push(cb);
    kickRetry();

    /* 桌面/部分平板：DeviceOrientationEvent 存在但没有罗盘数据。
       没有新读数就失败并释放监听，避免持续读取卡死。 */
    var browserStartAt = Date.now();
    setTimeout(function () {
      if (mySeq !== startSeq || !running) return;
      var seen = window.__compassLast;
      if (!seen || seen.at < browserStartAt) {
        detach();
        listeners = [];
        if (onFail) onFail('当前设备没有可用的方向传感器，请手动输入方位');
      }
    }, 1800);

    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      // iOS 13+：必须由用户手势触发授权
      DeviceOrientationEvent.requestPermission().then(function (p) {
        if (p === 'granted') {
          attach();
          // iOS 有时授权后不立即推数据，补一次探测
          setTimeout(function () {
            if (!window.__lastOrient && onFail) onFail('已授权但未收到传感器数据');
          }, 1500);
        } else if (onFail) {
          onFail('未获得传感器授权');
        }
      }).catch(function () {
        if (onFail) onFail('申请传感器授权失败');
      });
    } else {
      attach();
    }
    return true;
  }

  function stop(cb) {
    if (cb) {
      listeners = listeners.filter(function (x) { return x !== cb; });
    } else {
      listeners = [];
    }
    if (listeners.length) return;

    if (nativeRunning) stopNative();
    detach();
  }

  /* 开机预热：原生壳下先静默跑 6 秒，把首帧读数缓存下来。
     这样用户第一次点「用手机读向」能立刻回放一个值，不再"点了没反应"。 */
  /* 不再在启动时预热传感器：必须在用户同意隐私说明并主动使用读向功能后才启动 */

  window.Diting = window.Diting || {};
  window.Diting.compass = {
    available: available || nativeAvailable(),
    native: nativeAvailable(),
    start: start,
    stop: stop,
    isRunning: function () { return running || nativeRunning; },
    /** 诊断用：最后一条原始事件 */
    lastEvent: function () { return window.__lastOrient || null; }
  };
})();
