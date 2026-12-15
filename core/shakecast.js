/*! © 2026 SeaportcyStudios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/**
 * 罗经 · 摇一摇起卦（沉浸层）v6
 * ============================================================
 * 2026-11-30 终极重做（哥的第三轮投诉：模糊没解决、阅读层不合理、倾斜没生效）：
 *
 *   1. 全部动画改成 **纯 2D**：不再用 perspective / preserve-3d / rotateY。
 *      —— 之前整卡发虚的根因就是 3D 子树里的内容被栅格化后放大重采样；
 *         2D 的 scaleY/scaleX/width/height 由布局和栅格化直接处理，文字始终 1:1，
 *         所以卡片可以放心从 360 宽放大到 820 宽，字还是实的。阅读层因此删掉。
 *   2. 倾斜（鼠标/陀螺仪）统一到一个 2D 位姿：轻微位移 + 微旋转 + 微缩放。
 *      - PC：document pointermove
 *      - 手机/原生：监听 bg.js 广播的 `diting:tilt` 事件（不再去改写 window.__onTilt，
 *        那个入口之前被两个模块互相覆盖，才出现"有的没有、有的异常"）
 *      - 引导卡与结果卡各有一份位姿，互不干扰
 *   3. 翻转用 scaleX 挤压（0 → 1）表现，看得出"翻过去"，但不是 3D，不会糊。
 *   4. 放大与翻面排序：先翻（0.3s）→ 再放大（0.45s），关闭反之。
 *   5. 上滑散成粒子、边缘滑动退出、ESC、点击/空格起卦、触感全部保留。
 * ============================================================ */
(function (global) {
  'use strict';

  var D = global.Diting = global.Diting || {};
  if (D.shakeCast) return;

  /* 摇动判定参数（"别太灵敏、也别太迟钝"的折中）：
     - 24 m/s²：一次有意的甩动峰值通常 25–45，走路/掏手机很少持续超过 20
     - 1.4s 内累计 3 次冲量：单次抖动不够，连续摇一下就能出
     - 两次冲量至少隔 100ms：避免同一次晃动被拆成 3 个采样点误判
     - 采样下限 60ms：控制传感器事件频率 */
  var SHAKE_THRESHOLD = 24;
  var SHAKE_WINDOW = 1400;
  var SHAKE_COUNT = 3;
  var SHAKE_IMPULSE_GAP = 100;
  /* 罗盘式 3D 俯仰：鼠标/陀螺仪两轴直给（rotateX 上下、rotateY 左右），
     不做 CSS 缓动（传感器输入加缓动只会变成"拖泥带水的橡皮筋"）。 */
  var TILT_GUIDE = 13;     /* 摇一摇引导卡：幅度给足 */
  var TILT_CARD = 7;       /* 结果卡：收敛，避免大卡片上显得夸张 */
  var PERSPECTIVE = 820;   /* 景深：越小越"立体"，太大就成斜切了 */
  var SMOOTH = 0.12;       /* 输入一阶低通：压住传感器噪声（3D 罗盘倾斜保留，只把抖动滤掉） */
  var TILT_EASE = 0.14;   /* rAF 插值系数，60fps 下约 0.1s 收敛 */

  var layer, guide, guideTilt, stageEl, wrapEl, cardEl, readBtn;
  var frontMain, frontFoot, backBody, exitBtn;
  var open = false;

  /* 摇一摇需要加速度计；只在摇一摇开启时启动，关闭/后台立即停止 */
  function startMotionSensor() {
    if (window.__luojingPrivacyConsent !== true) return;
    if (typeof window.__luojingSyncNativeConsent === 'function') window.__luojingSyncNativeConsent(true);
    try {
      if (window.HarmonySensor && typeof window.HarmonySensor.startMotion === 'function') {
        window.HarmonySensor.startMotion();
      } else if (window.AndroidSensor && typeof window.AndroidSensor.start === 'function') {
        window.AndroidSensor.start();
      }
    } catch (e) {}
  }
  function stopMotionSensor() {
    try {
      if (window.HarmonySensor && typeof window.HarmonySensor.stopMotion === 'function') {
        window.HarmonySensor.stopMotion();
      } else if (window.AndroidSensor && typeof window.AndroidSensor.stop === 'function') {
        window.AndroidSensor.stop();
      }
    } catch (e) {}
  }
  var phase = 'idle';
  var opts = null;
  var impulses = [];
  var lastMotion = 0;
  var swipe = null;
  var edgeSwipe = null;   /* 全局捕获阶段的边缘返回手势，独立于 layer 子节点 */

  function haptic(kind) { if (D.haptic) D.haptic(kind); }

  /* 散卡时会把操作区临时内联隐藏；任何一次出卦/打开/复位都清掉，避免按钮不可见但可点 */
  function clearActionsHidden() {
    if (!layer) return;
    var acts = layer.querySelector('.sc-actions');
    if (!acts) return;
    acts.style.transition = '';
    acts.style.opacity = '';
    acts.style.pointerEvents = '';
  }

  /* ---------------- DOM ---------------- */
  /* 保留按钮状态：前卡/阅读卡共用（castNow 在 build 外，必须模块级） */
  function syncSaveLabels() {
    if (!layer) return;
    var canSave = typeof opts.save === 'function';
    var saved = false;
    try { saved = canSave && typeof opts.isSaved === 'function' && !!opts.isSaved(); } catch (e) {}
    var list = layer.querySelectorAll('.sc-save, .sc-back-save');
    for (var i = 0; i < list.length; i++) {
      list[i].hidden = !canSave;
      list[i].style.display = canSave ? '' : 'none';
      if (!canSave) continue;
      list[i].textContent = saved ? '已保留' : '保留';
      list[i].classList.toggle('saved', saved);
    }
  }

  function build() {
    if (layer) return;
    layer = document.createElement('div');
    layer.className = 'sc-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = [
      '<button class="sc-exit" type="button" aria-label="退出">退出</button>',
      '<div class="sc-guide-tilt">',
        '<div class="sc-guide" role="button" tabindex="0" aria-label="摇一摇起卦">',
          '<div class="sc-icon" aria-hidden="true">',
            '<span class="sc-ring sc-ring-a"></span>',
            '<span class="sc-ring sc-ring-b"></span>',
            '<span class="sc-pip"></span>',
          '</div>',
          '<p class="sc-word">摇一摇</p>',
          '<p class="sc-tip">拿起设备摇一摇 · 或点击此处</p>',
        '</div>',
      '</div>',
      '<div class="sc-stage">',
        '<div class="sc-tilt"><div class="sc-tilt-in">',
          '<div class="sc-card">',
            '<div class="sc-face sc-front">',
              '<div class="sc-front-main"></div>',
              '<div class="sc-front-foot"></div>',
            '</div>',
            '<div class="sc-face sc-back">',
              '<div class="sc-back-head"><span class="sc-back-title">解读</span>',
                '<button class="sc-back-save" type="button">保留</button>' +
                '<button class="sc-back-share" type="button" aria-label="分享这张卡">' +
                  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"/><path d="M8 7l4-4 4 4"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>' +
                '</button>',
                '<button class="sc-back-exit" type="button">退出</button></div>',
              '<div class="sc-back-body"></div>',
            '</div>',
          '</div>',
        '</div></div>',
        '<div class="sc-actions">',
          '<div class="sc-action-row">',
            '<button class="sc-read" type="button">看解读</button>',
            '<button class="sc-save" type="button">保留</button>' +
          '</div>',
          '<p class="sc-hint">不想要这卦？向上滑动卡片，散掉重摇</p>',
        '</div>',
      '</div>'
    ].join('');

    document.body.appendChild(layer);

    /* 阅读态正文可滚动时，滚动容器可能把边缘手势吃掉。
       在左右边缘放独立触摸条，只负责边缘返回，确保滚动后仍能命中。 */
    ['l', 'r'].forEach(function (side) {
      var strip = document.createElement('div');
      strip.className = 'sc-edge sc-edge-' + side;
      strip.setAttribute('aria-hidden', 'true');
      layer.appendChild(strip);
      bindEdgeStrip(strip, side);
    });

    /* 原生壳（APK/HAP）标记：全局按 App 惯例禁选中 */
    try {
      if (window.AndroidSensor || window.HarmonySensor) document.body.classList.add('is-app');
    } catch (e) {}

    guide = layer.querySelector('.sc-guide');
    guideTilt = layer.querySelector('.sc-guide-tilt');
    stageEl = layer.querySelector('.sc-stage');
    /* 倾斜要作用在"卡座"上（卡片 + 金线一起倾），内层 .sc-tilt-in 保持干净 */
    wrapEl = layer.querySelector('.sc-tilt-in');
    cardEl = layer.querySelector('.sc-card');
    readBtn = layer.querySelector('.sc-read');
    function doSave(btn) {
      if (typeof opts.save !== 'function') return;
      var res = null;
      try { res = opts.save(); } catch (e) {}
      if (res && res.ok) {
        var saved = !!res.saved;
        btn.textContent = saved ? '已保留' : '保留';
        btn.classList.toggle('saved', saved);
      } else if (res && res.reason === 'full') { btn.textContent = '已满'; }
      syncSaveLabels();
      if (res && res.ok && Diting.haptic) Diting.haptic(res.saved ? 'success' : 'tap');
    }
    var frontSaveBtn = layer.querySelector('.sc-save');
    if (frontSaveBtn) frontSaveBtn.addEventListener('click', function (e) {
      e.stopPropagation(); doSave(frontSaveBtn);
    });
    var backSaveBtn = layer.querySelector('.sc-back-save');
    if (backSaveBtn) backSaveBtn.addEventListener('click', function (e) {
      e.stopPropagation(); doSave(backSaveBtn);
    });
    var backShareBtn = layer.querySelector('.sc-back-share');
    if (backShareBtn) {
      backShareBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (window.Diting && window.Diting.share) {
          /* 兜底：沉浸模式里若还没登记结果卡，先让模块补一次 */
          if (!window.Diting.share._card() && typeof opts.share === 'function') {
            try { opts.share(); } catch (err) {}
          }
          window.Diting.share.open();
        }
      });
    }
    frontMain = layer.querySelector('.sc-front-main');
    frontFoot = layer.querySelector('.sc-front-foot');
    backBody = layer.querySelector('.sc-back-body');
    exitBtn = layer.querySelector('.sc-exit');

    guide.addEventListener('click', function () { castNow('click'); });
    guide.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); castNow('key'); }
    });
    readBtn.addEventListener('click', flipToBack);
    layer.querySelector('.sc-back-exit').addEventListener('click', function (e) {
      e.stopPropagation();
      flipToFront();
    });
    exitBtn.addEventListener('click', close);

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    /* 陀螺仪：只听广播，不去抢 window.__onTilt */
    window.addEventListener('diting:tilt', function (e) {
      var d = (e && e.detail) || {};
      onTiltAngles(d.beta, d.gamma);
    });

    /* 鼠标：pointer 通道（忽略 touch 指针） */
    layer.addEventListener('pointerdown', onPointerDown, { passive: true });
    layer.addEventListener('pointermove', onPointerMove, { passive: true });
    layer.addEventListener('pointerup', onPointerUp, { passive: true });
    layer.addEventListener('pointercancel', onPointerUp, { passive: true });
    /* 触摸：touch 通道（WebView 里 touch 事件比 pointer 稳） */
    layer.addEventListener('touchstart', onTouchStart, { passive: false });
    layer.addEventListener('touchmove', onTouchMove, { passive: false });
    layer.addEventListener('touchend', onTouchEnd, { passive: true });
    layer.addEventListener('touchcancel', onTouchEnd, { passive: true });
    /* 兜底：收不到 up 也能结束手势 */
    window.addEventListener('pointerup', onGlobalUp, { passive: true });
    window.addEventListener('pointercancel', onGlobalUp, { passive: true });
    window.addEventListener('touchend', onGlobalUp, { passive: true });
    window.addEventListener('touchcancel', onGlobalUp, { passive: true });

    window.__onMotion = function (ax, ay, az) { onMotion(ax, ay, az); };
  }

  /* ---------------- 输入 ---------------- */
  function onKey(e) {
    if (!open) return;
    if (e.key === 'Escape') {
      if (window.Diting && window.Diting.back) window.Diting.back.dispatch();
      else close();
      return;
    }
    if (phase === 'guide' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      castNow('key');
    }
  }

  function onPointer(e) {
    if (!open || e.pointerType === 'touch' || phase === 'turn') return;
    var x = (e.clientX / global.innerWidth - 0.5) * 2;      /* 右为正 */
    var y = (e.clientY / global.innerHeight - 0.5) * 2;     /* 下为正 */
    /* 鼠标：右 → 卡片向右偏转（rotateY），上 → 卡片上仰（rotateX） */
    applyPose(-y, x);
  }

  var tiltWarmAt = 0;
  function onTiltAngles(beta, gamma) {
    if (!open || phase === 'turn' || phase === 'back') return;
    if (!tiltWarmAt) tiltWarmAt = Date.now();
    /* 预热期不是锁死：倾斜增益从 0 渐进到 1，进入时自然跟上手，不会先僵住再被猛拉 */
    var tiltGain = Math.min(1, (Date.now() - tiltWarmAt) / 1200);
    var b = beta == null ? 45 : beta;
    var g = gamma == null ? 0 : gamma;
    /* 死区：传感器刚启动时的细小抖动直接忽略，避免卡片颤 */
    if (Math.abs(b - lastTiltB) < 1.5 && Math.abs(g - lastTiltG) < 1.5) return;
    lastTiltB = b; lastTiltG = g;
    renderTilt(((b - 45) / 45) * tiltGain, (g / 45) * tiltGain);
  }
  var lastTiltB = 45, lastTiltG = 0;

  function clearTilt() {
    sPitch = 0; sYaw = 0;
    if (guideTilt) guideTilt.style.transform = '';
    if (wrapEl) wrapEl.style.transform = '';
    if (guide) guide.style.transform = '';
  }

  /* 把当前倾斜过渡到"平直"（或从平直过渡回倾斜），动画结束再继续后续动作。
     这样点解读时是"倾斜 → 平直 → 翻面"，而不是直接跳平。 */
  function glideFlat(el, ms, cb) {
    if (!el) { if (cb) cb(); return; }
    el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.4,0,.2,1)';
    el.style.transform = 'perspective(' + PERSPECTIVE + 'px) rotateX(0deg) rotateY(0deg)';
    setTimeout(function () {
      if (el) el.style.transition = 'none';
      if (cb) cb();
    }, ms + 10);
  }

  function glideBackTilt(el, ms) {
    if (!el) return;
    var max = (phase === 'guide') ? TILT_GUIDE : TILT_CARD;
    el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.2,1.18,.32,1)';
    el.style.transform = 'perspective(' + PERSPECTIVE + 'px)' +
      ' rotateX(' + (sPitch * max).toFixed(2) + 'deg)' +
      ' rotateY(' + (sYaw * max).toFixed(2) + 'deg)';
    setTimeout(function () { el.style.transition = 'none'; }, ms + 20);
  }

  /* 平滑后的当前值（一阶低通）。传感器原始值直接写会抖，加缓动又成橡皮筋，
     一阶低通是中间路线：跟手但有阻尼。 */
  var sPitch = 0, sYaw = 0;

  /* pitch ∈[-1,1]（上为正）、yaw ∈[-1,1]（右为正） */
  /* 倾斜目标值（传感器事件只写这里，rAF 里统一消费） */
  var tiltTargetP = 0, tiltTargetY = 0, tiltRaf = 0, lastTf = '';

  function renderTilt(pitch, yaw) {
    if (!(phase === 'guide' || phase === 'result' || phase === 'cast')) return;
    tiltTargetP = Math.max(-1, Math.min(1, pitch == null ? 0 : pitch));
    tiltTargetY = Math.max(-1, Math.min(1, yaw == null ? 0 : yaw));
    if (!tiltRaf) tiltRaf = global.requestAnimationFrame(tiltTick);
  }

  function tiltTick() {
    tiltRaf = 0;
    if (!(phase === 'guide' || phase === 'result' || phase === 'cast')) return;
    var dp = tiltTargetP - sPitch, dy = tiltTargetY - sYaw;
    if (Math.abs(dp) < 0.002 && Math.abs(dy) < 0.002) {
      sPitch = tiltTargetP; sYaw = tiltTargetY;
    } else {
      sPitch += dp * SMOOTH;
      sYaw += dy * SMOOTH;
      tiltRaf = global.requestAnimationFrame(tiltTick);
    }
    var isGuide = phase === 'guide';
    var max = isGuide ? TILT_GUIDE : TILT_CARD;
    /* 罗盘式效果：两轴 3D 俯仰（上下 rotateX、左右 rotateY）。
       保持 rAF 合批 + 量化 + 静止吸附，只压抖动、不减效果。 */
    var rx = sPitch * max, ry = sYaw * max;
    if (Math.abs(rx) < 0.03) rx = 0;
    if (Math.abs(ry) < 0.03) ry = 0;
    var tf = 'perspective(' + PERSPECTIVE + 'px)' +
             ' rotateX(' + rx.toFixed(2) + 'deg)' +
             ' rotateY(' + ry.toFixed(2) + 'deg)';
    if (tf === lastTf) return;
    lastTf = tf;
    if (isGuide && guideTilt) guideTilt.style.transform = tf;
    else if (wrapEl) wrapEl.style.transform = tf;
  }

  function applyPose(pitch, yaw) {
    renderTilt(pitch, yaw);
  }

  function onDeviceMotion(e) {
    var a = e.accelerationIncludingGravity || e.acceleration;
    if (!a || a.x == null) return;
    onMotion(a.x, a.y, a.z);
  }

  function onMotion(ax, ay, az) {
    if (!open || phase !== 'guide') return;
    var now = Date.now();
    if (now - lastMotion < 60) return;
    lastMotion = now;
    var mag = Math.sqrt((ax || 0) * (ax || 0) + (ay || 0) * (ay || 0) + (az || 0) * (az || 0));
    if (mag < SHAKE_THRESHOLD) return;
    /* 同一次晃动里的连续高值不算独立冲量（否则一晃就过） */
    if (impulses.length && now - impulses[impulses.length - 1] < SHAKE_IMPULSE_GAP) return;
    impulses.push(now);
    haptic('shakeTick');                 /* 摇动中：短震一下，连续摇就是三下 */
    impulses = impulses.filter(function (t) { return now - t < SHAKE_WINDOW; });
    if (impulses.length >= SHAKE_COUNT) {
      impulses = [];
      castNow('shake');
    }
  }

  /* ---------------- 手势：上滑跟手（指针 + 触摸双通道） ----------
     滑的过程中卡片跟着手指走（可随时滑回去），松手时：
       · 距离够 或 是快速一甩 → 消散
       · 否则 → 弹回原位
     触摸用 touch 事件、鼠标用 pointer 事件，两条通道互斥，避免互相打断。 */
  var dragCard = null;
  var lastEnd = null;   /* 调试：最近一次松手的判定数据 */
  var MOUSE_MIN = 30;         /* 鼠标：位移阈值 */
  var MOUSE_RATIO = 0.10;
  var TOUCH_MIN = 26;         /* 触屏：位移阈值（短促上滑也够用） */
  var FLING_TOUCH = -0.45;    /* 触屏"甩"的速度阈值 px/ms（窗口速度） */
  var FLING_MOUSE = -0.50;
  var FLING_MIN_DIST = 12;    /* 甩动也至少要有这么多位移，防误触 */
  var VIEW_GAP = 10;          /* 卡片上滑时距视口顶至少留这么多 */
  var MAX_DRAG_RATIO = 0.30;  /* 手动拖到极限：最多卡片高度的 30% */
  var MAX_DRAG_PX = 150;      /* 或 150px，取更小者 */
  var TOP_KEEP = 28;          /* 卡片顶部至少离"退出按钮下沿"这么远 */
  var MAX_DOWN_PX = 34;       /* 往下最多拉这么多（阻尼后） */

  function nowMs() { return Date.now(); }

  function edgeZone(isTouch) {
    if (isTouch) return 52;              /* 触摸屏：手指起点离边缘 52px 内都算边缘手势 */
    try {
      return (global.matchMedia && global.matchMedia('(pointer: coarse)').matches) ? 52 : 24;
    } catch (e) { return 40; }
  }

  function beginDrag(x, y, isTouch) {
    /* 只要功能开着就记录起点：边缘横滑在"阅读态/结果卡/引导卡"都要能用，
       只有"卡片拖拽"才限定在 result 阶段。 */
    if (!open || !cardEl) return;
    var rect = cardEl.getBoundingClientRect();
    var onCard = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
    var w = global.innerWidth;
    var ez = edgeZone(isTouch);
    var edge = x < ez ? 'left' : (x > w - ez ? 'right' : null);
    swipe = {x0: x, y0: y, edge: edge, card: onCard};
    if (phase !== 'result' || !onCard) { dragCard = null; return; }
    /* 上限要避开左上角的"退出"按钮 */
    var exitBottom = 54;
    try {
      var ex = exitBtn || layer.querySelector('.sc-exit');
      if (ex) exitBottom = ex.getBoundingClientRect().bottom;
    } catch (e) {}
    var topLimit = Math.max(40, rect.top - (exitBottom + TOP_KEEP));
    var maxDrag = Math.min(MAX_DRAG_PX, rect.height * MAX_DRAG_RATIO, topLimit);
    dragCard = {
      startY: y, dy: 0, active: true, down: true,
      h: rect.height, top: rect.top, touch: !!isTouch, maxDrag: maxDrag,
      lastY: y, lastT: nowMs(), vy: 0, samples: [{t: nowMs(), y: y}]
    };
  }

  function moveDrag(x, y) {
    if (!open) return false;

    /* 边缘横滑优先：横向位移明显大于纵向就判为返回，取消卡片拖拽 */
    if (swipe && swipe.edge) {
      var edx = x - swipe.x0, edy = y - swipe.y0;
      if (Math.abs(edx) > 30 && Math.abs(edx) > Math.abs(edy) * 1.5) {
        var towardExit = (swipe.edge === 'left' && edx > 0) || (swipe.edge === 'right' && edx < 0);
        if (towardExit) {
          swipe = null;
          dragCard = null;
          if (cardEl) { cardEl.style.transition = ''; cardEl.style.transform = ''; cardEl.style.opacity = ''; }
          edgeBackAction();
          return true;
        }
      }
    }

    if (dragCard && dragCard.active && dragCard.down && phase === 'result') {
      var raw = y - dragCard.startY;
      var dy = raw > 0 ? Math.min(raw * 0.18, MAX_DOWN_PX) : raw;
      /* 上拖的极限：卡片高度的 30%，且不超过 150px；也别越过视口顶 */
      if (dy < -dragCard.maxDrag) dy = -dragCard.maxDrag;
      if (dy < VIEW_GAP - dragCard.top) dy = VIEW_GAP - dragCard.top;
      /* 记录瞬时速度（px/ms，负数=向上） */
      var t2 = nowMs();
      dragCard.lastY = y; dragCard.lastT = t2;
      /* 记录采样点，松手时按"时间窗口"算速度（见 windowVelocity） */
      dragCard.samples.push({t: t2, y: y});
      if (dragCard.samples.length > 16) dragCard.samples.shift();
      dragCard.dy = dy;
      /* 任何方向都实时跟手：往下拉回原位、拉过头也都跟着，松手再弹回 */
      var k = Math.max(-1, Math.min(1, dy / dragCard.h));
      cardEl.style.transition = 'none';
      cardEl.style.transform = 'translate3d(0,' + dy.toFixed(1) + 'px,0) scale(' + (1 + k * 0.02).toFixed(3) + ')';
      cardEl.style.opacity = String(Math.max(0.55, 1 + Math.min(0, k) * 0.55));
      if (wrapEl) wrapEl.style.transform = 'none';
      return Math.abs(dy) > 2;
    }
    if (swipe && swipe.edge) {
      var dx = x - swipe.x0, dyy = y - swipe.y0;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dyy) * 1.5) {
        var towardExit = (swipe.edge === 'left' && dx > 0) || (swipe.edge === 'right' && dx < 0);
        if (towardExit) {
          swipe = null;
          if (window.Diting && window.Diting.back) window.Diting.back.dispatch();
          else close();
        }
      }
    }
    return false;
  }

  /* 用最近 40ms（不够就用 ≥16ms 的最早样本）算平均速度，避开单帧毛刺 */
  function windowVelocity(samples) {
    if (!samples || samples.length < 2) return 0;
    var last = samples[samples.length - 1];
    var pick = null, fallback = null;
    for (var i = samples.length - 2; i >= 0; i--) {
      var dt = last.t - samples[i].t;
      var ddy = Math.abs(last.y - samples[i].y);
      if (dt >= 40 && ddy >= 10) { pick = samples[i]; break; }
      if (dt >= 12 && ddy >= 10 && !fallback) fallback = samples[i];
    }
    if (!pick) pick = fallback;
    if (!pick) return 0;
    var d = last.t - pick.t;
    if (d <= 0) return 0;
    return (last.y - pick.y) / d;
  }

  function endDrag() {
    var dc = dragCard;
    dragCard = null;
    swipe = null;
    edgeSwipe = null;
    if (!dc || !dc.active || !dc.down || phase !== 'result') return;
    var dist = -dc.dy;                       /* 上滑距离（正数） */
    dc.vyWindow = windowVelocity(dc.samples);
    var minPx = dc.touch ? TOUCH_MIN : MOUSE_MIN;
    var fling = dc.touch ? FLING_TOUCH : FLING_MOUSE;
    var byDist = dist >= minPx;
    /* 甩动：平滑速度或"最快一瞬"任一达标即算，短促上滑也能触发 */
    var fast = dc.vyWindow;   /* 由窗口速度给出，避免单帧毛刺 */
    var byFling = fast <= fling && dist >= FLING_MIN_DIST;
    lastEnd = {dist: dist, minPx: minPx, byDist: byDist, byFling: byFling, vyWindow: dc.vyWindow, fling: fling, dy: dc.dy, touch: dc.touch};
    if (byDist || byFling) {
      /* 松手先停一帧：卡片保持在松手位置，下一帧再起手，避免"松手→解散"之间的跳档 */
      if (cardEl) cardEl.style.willChange = 'transform, opacity';
      var fromY = dc.dy;
      requestAnimationFrame(function () {
        if (phase !== 'result') return;
        dismissFromDrag(fromY);
      });
    } else {
      /* 包括"往下拉/拉回原位"：一律弹回原位，避免停在偏移状态 */
      springBackCard();
    }
  }

  function onPointerDown(e) {
    if (e.pointerType === 'touch') return;      /* 触摸交给 touch 通道 */
    if (e.button !== undefined && e.button !== 0) return;
    beginDrag(e.clientX, e.clientY, false);
  }
  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    if (e.buttons === 0) { dragCard = null; return; }   /* 鼠标已松开：不拖 */
    moveDrag(e.clientX, e.clientY);
  }
  function onPointerUp() { endDrag(); }

  function onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    var t0 = e.touches[0];
    if (phase === 'back') {
      /* 阅读态：不拦滚动，但记录边缘起点，横滑仍可返回（先翻面） */
      var w = global.innerWidth;
      var ez = edgeZone(true);
      var edge = t0.clientX < ez ? 'left' : (t0.clientX > w - ez ? 'right' : null);
      swipe = edge ? { x0: t0.clientX, y0: t0.clientY, edge: edge, card: false } : null;
      dragCard = null;
      return;
    }
    beginDrag(t0.clientX, t0.clientY, true);
    if (dragCard && e.cancelable) { try { e.preventDefault(); } catch (err) {} }
  }
  function onTouchMove(e) {
    if (phase === 'back') {
      if (swipe && swipe.edge && e.touches && e.touches[0]) {
        var tx = e.touches[0].clientX - swipe.x0;
        var ty = e.touches[0].clientY - swipe.y0;
        if (Math.abs(tx) > 64 && Math.abs(tx) > Math.abs(ty) * 1.6) {
          var toward = (swipe.edge === 'left' && tx > 0) || (swipe.edge === 'right' && tx < 0);
          if (toward) {
            swipe = null;
            edgeBackAction();
          }
        }
      }
      return;
    }
    /* 注意：边缘横滑时 dragCard 为空（手指落在卡片外），所以这里不能只认 dragCard */
    if ((!dragCard && !swipe) || !e.touches || !e.touches.length) return;
    /* 只要手势在进行中就阻止默认行为：否则"往下拉"会触发页面回弹/下拉刷新，
       浏览器直接 touchcancel 掉手势，表现就是"拖回原位后再也滑不动" */
    if (e.cancelable && !(inNativeShell() && swipe && swipe.edge)) { try { e.preventDefault(); } catch (err) {} }
    var t0 = e.touches[0];
    moveDrag(t0.clientX, t0.clientY);
  }
  function onTouchEnd() { endDrag(); }

  /* 兜底：真机上偶尔收不到 up，window 上再收一次，保证状态不残留 */
  function onGlobalUp() {
    if (!open) return;
    if (dragCard || swipe) endDrag();
    edgeSwipe = null;
  }

  /* ---------------- 边缘返回：文档捕获阶段统一识别 ----------------
     只挂在 layer 冒泡阶段时，子节点/滚动层一旦处理或 stopPropagation，
     边缘手势就会「没反应」。这里在 document capture 阶段先识别，命中即走统一返回栈。 */
  function releaseEdgeCard() {
    dragCard = null;
    swipe = null;
    edgeSwipe = null;
    if (cardEl) {
      cardEl.style.transition = "";
      cardEl.style.transform = "";
      cardEl.style.opacity = "";
    }
  }
  function inNativeShell() {
    return !!(window.AndroidSensor || window.HarmonySensor);
  }
  function edgeBackAction() {
    if (!open) return;
    if (phase === 'back') { flipToFront(); return; }
    if (phase === 'result') { dismissFromDrag(0); return; }
    close();
  }
  function bindEdgeStrip(strip, side) {
    var start = null;
    strip.addEventListener('touchstart', function (e) {
      if (!open || !e.touches || e.touches.length !== 1) { start = null; return; }
      var t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, id: t.identifier };
    }, { passive: true });
    strip.addEventListener('touchmove', function (e) {
      if (!open || !start || !e.touches) return;
      var t = null;
      for (var i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === start.id) { t = e.touches[i]; break; }
      }
      if (!t) return;
      var dx = t.clientX - start.x;
      var dy = t.clientY - start.y;
      var toward = side === 'l' ? dx : -dx;
      if (toward > 28 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        start = null;
        if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
        edgeBackAction();
      }
    }, { passive: false });
    strip.addEventListener('touchend', function () { start = null; }, { passive: true });
    strip.addEventListener('touchcancel', function () { start = null; }, { passive: true });
  }
  function onEdgeStart(e) {
    if (!open || !e.touches || e.touches.length !== 1) { edgeSwipe = null; return; }
    var t = e.touches[0];
    var w = global.innerWidth;
    var ez = Math.max(56, edgeZone(true));
    var edge = t.clientX < ez ? 'left' : (t.clientX > w - ez ? 'right' : null);
    edgeSwipe = edge ? { id: t.identifier, x0: t.clientX, y0: t.clientY, edge: edge, ready: false } : null;
  }
  function onEdgeMove(e) {
    if (!edgeSwipe || !open || !e.touches) return;
    var t = null;
    for (var i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === edgeSwipe.id) { t = e.touches[i]; break; }
    }
    if (!t) return;
    var dx = t.clientX - edgeSwipe.x0;
    var dy = t.clientY - edgeSwipe.y0;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    var toward = (edgeSwipe.edge === 'left' && dx > 0) || (edgeSwipe.edge === 'right' && dx < 0);
    if (!toward) return;
    /* 原生壳：只标记候选，不 preventDefault，也不在这里抢返回。
       系统手势能走 onBackPress 就走系统；系统没吃掉时由 touchend 兜底。 */
    if (inNativeShell()) { edgeSwipe.ready = true; return; }
    edgeSwipe = null;
    releaseEdgeCard();
    if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
    try { e.stopPropagation(); } catch (err) {}
    edgeBackAction();
  }
  function onEdgeEnd() {
    var ready = !!(edgeSwipe && edgeSwipe.ready);
    edgeSwipe = null;
    if (!ready || !open) return;
    /* 原生壳兜底：只有系统返回没有把它关掉时才补一次，避免双触发。 */
    edgeBackAction();
  }

  document.addEventListener("touchstart", onEdgeStart, { capture: true, passive: true });
  document.addEventListener("touchmove", onEdgeMove, { capture: true, passive: false });
  document.addEventListener("touchend", onEdgeEnd, { capture: true, passive: true });
  document.addEventListener("touchcancel", onEdgeEnd, { capture: true, passive: true });

  /* 没到阈值：弹回原位（可继续操作） */
  function springBackCard() {
    if (!cardEl) return;
    dragCard = null;
    cardEl.style.transition = 'transform .52s cubic-bezier(.16,1,.3,1),opacity .36s cubic-bezier(.2,.8,.3,1)';
    cardEl.style.transform = '';
    cardEl.style.opacity = '';
    setTimeout(function () {
      if (!cardEl) return;
      cardEl.style.transition = '';
      if (wrapEl) wrapEl.style.transform = '';
    }, 540);
  }

  /* ---------------- 状态 ---------------- */
  function resetCard() {
    if (layer) layer.classList.add('sc-reset');
    layer.classList.remove('sc-result', 'sc-flipped', 'sc-expand', 'sc-burst');
    stageEl.classList.remove('sc-on', 'sc-flip', 'sc-expand');
    readBtn.classList.remove('on');
    var actsR = layer.querySelector('.sc-actions');
    if (actsR) { actsR.style.transition = ''; actsR.style.opacity = ''; actsR.style.pointerEvents = ''; }
    clearActionsHidden();
    var f = layer.querySelector('.sc-front');
    var b = layer.querySelector('.sc-back');
    if (f) f.classList.remove('out');
    if (b) b.classList.remove('show');
    clearTilt();
    void (layer && layer.offsetWidth);
    setTimeout(function () { if (layer) layer.classList.remove('sc-reset'); }, 40);
  }

  function openLayer(userOpts) {
    if (window.__luojingPrivacyConsent !== true) {
      if (typeof window.__showPrivacyGate === 'function') window.__showPrivacyGate();
      return;
    }
    opts = userOpts || {};
    build();
    dragCard = null;
    swipe = null;
    edgeSwipe = null;
    impulses = [];
    phase = 'guide';
    open = true;
    startMotionSensor();
    clearTilt();
    frontMain.innerHTML = '';
    frontFoot.innerHTML = '';
    backBody.innerHTML = '';
    layer.hidden = false;
    layer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('shake-open');
    clearActionsHidden();
    haptic('tap');
    try { syncSaveLabels(); } catch (e) {}
    requestAnimationFrame(function () {
      layer.classList.add('sc-on');
      if (guide) guide.focus({ preventScroll: true });
    });
    if (global.DeviceOrientationEvent && typeof global.DeviceOrientationEvent.requestPermission === 'function') {
      try { global.DeviceOrientationEvent.requestPermission().catch(function () {}); } catch (e) {}
    }
  }

  function castNow(source) {
    if (!open || phase !== 'guide') return;
    dragCard = null;
    swipe = null;
    edgeSwipe = null;
    phase = 'cast';
    /* 真正"摇"出来的才用"短两下+持续"，点击/空格保持原来的三连点 */
    haptic(source === 'shake' ? 'castLong' : 'cast');
    var built = null;
    try {
      if (typeof opts.cast === 'function') opts.cast(source);
      built = typeof opts.build === 'function' ? opts.build() : null;
    } catch (err) {
      built = null;
      if (global.console) console.error('[shakeCast] cast failed', err);
    }
    if (!built) { phase = 'guide'; return; }

    /* 出卦后把结果卡交给分享模块（沉浸模式不走模块页的 buildInsight） */
    if (typeof opts.share === 'function') {
      try { opts.share(); } catch (e) {}
    }

    frontMain.innerHTML = built.front || '';
    frontFoot.innerHTML = built.foot || '';
    backBody.innerHTML = built.back || '';

    layer.classList.add('sc-result');
    stageEl.classList.add('sc-on');
    readBtn.classList.add('on');
    try { syncSaveLabels(); } catch (e) {}
    phase = 'result';
    clearActionsHidden();
    /* 出卦立刻把结果同步回模块（模块与摇一摇共用同一份结果） */
    if (typeof opts.result === 'function') {
      setTimeout(function () { try { opts.result(); } catch (e) {} }, 60);
    }
    /* 出卦只震一次（长震），不再补 success */
  }

  function rejectCard(fromY) {
    if (phase !== 'result') return;
    dismissFromDrag(typeof fromY === 'number' ? fromY : 0);
  }

  /* 从当前拖拽位置开始：卡片继续上滑并淡出，粒子按卡片区域铺开、带随机延迟，两者同一动势 */
  function dismissFromDrag(fromY) {
    if (phase !== 'result') return;
    phase = 'cast';
    dragCard = null;

    /* 清理上一次可能还在飘的粒子/闪光，避免快速连点时叠一堆 */
    try {
      var stale = layer.querySelectorAll('.sc-particles, .sc-flash');
      for (var si = 0; si < stale.length; si++) {
        if (stale[si].parentNode) stale[si].parentNode.removeChild(stale[si]);
      }
    } catch (e) {}

    var rect = cardEl.getBoundingClientRect();
    /* 此时卡片已被拖动过，rect.top 是“已经上移后”的位置；
       判断会不会滑出视口，必须用拖动前的原始 top（dragCard.top）。 */
    var baseTop = (dragCard && dragCard.top) || rect.top;
    var startY = fromY != null ? fromY : 0;

    /* 卡片起手位移按原逻辑保留；粒子/彩花/辉光交给通用散卡（与我的卦象同款） */
    var extra = Math.min(64, Math.max(22, Math.abs(startY) * 0.22));
    var targetY = startY - extra;
    var limitUp = -(Math.max(0, baseTop - VIEW_GAP));
    if (targetY < limitUp) targetY = limitUp;
    if (wrapEl) wrapEl.style.transform = 'none';

    function dismissDone() {
      if (!open) return;
      resetCard();
      var actsD = layer.querySelector('.sc-actions');
      if (actsD) { actsD.style.transition = ''; actsD.style.opacity = ''; actsD.style.pointerEvents = ''; }
      if (cardEl) {
        cardEl.style.filter = '';
        cardEl.style.transform = '';
        cardEl.style.opacity = '';
        cardEl.style.transition = '';
      }
      layer.classList.add('sc-result');
      setTimeout(function () {
        if (!open) return;
        layer.classList.remove('sc-result');
        phase = 'guide';
      }, 90);
    }

    requestAnimationFrame(function () {
      haptic('swipeLong');
      var acts = layer.querySelector('.sc-actions');
      if (acts) { acts.style.transition = 'opacity .14s cubic-bezier(.4,0,.2,1)'; acts.style.opacity = '0'; acts.style.pointerEvents = 'none'; }
      if (Diting.dissolve) {
        Diting.dissolve.play(cardEl, {
          rich: true,
          glow: true,
          flash: true,
          light: true,
          blur: false,
          particleScale: 1.34,
          duration: 0.72,
          lift: Math.max(40, Math.abs(targetY) || 48),
          haptic: false,
          onDone: dismissDone
        });
      } else {
        dismissDone();
      }
    });
  }

  /* 打开解读：倾斜 → 平直（过渡）→ 翻面 → 放大 → 阅读态 */
  function flipToBack() {
    try { syncSaveLabels(); } catch (e) {}
    if (phase !== 'result') return;
    phase = 'turn';
    haptic('read');          /* 看解读：长震一段 */
    readBtn.classList.remove('on');

    var f = layer.querySelector('.sc-front');
    var b = layer.querySelector('.sc-back');

    /* 先让卡片从当前倾斜姿态平滑回到平直 */
    glideFlat(wrapEl, 220, function () {
      if (!open) return;
      layer.classList.add('sc-flipped');
      stageEl.classList.add('sc-flip');
      setTimeout(function () {
        if (f) f.classList.add('out');
        if (b) b.classList.add('show');
      }, 90);
      /* 翻面基本完成后再放大：FLIP，只动 transform */
      setTimeout(function () {
        if (!open || !cardEl) return;
        var before = cardEl.getBoundingClientRect();
        cardEl.style.transition = 'none';
        stageEl.classList.add('sc-expand');
        var after = cardEl.getBoundingClientRect();
        if (!after.width || !after.height) return;
        var sx = before.width / after.width;
        var sy = before.height / after.height;
        cardEl.style.transformOrigin = '50% 50%';
        cardEl.style.transform = 'scale(' + sx + ',' + sy + ')';
        void cardEl.offsetWidth;                       /* 强制一次布局，避免合并 */
        cardEl.style.transition = 'transform .46s cubic-bezier(.16,1,.3,1)';
        cardEl.style.transform = 'none';
        setTimeout(function () { if (cardEl) cardEl.style.transition = ''; }, 480);
      }, 420);
      setTimeout(function () {
        if (!open) return;
        phase = 'back';
        layer.classList.add('sc-reading');   /* 阅读态放开 touch-action，保证后卡片能滑 */
        clearTilt();
        if (b) b.scrollTop = 0;
        if (backBody) backBody.scrollTop = 0;
      }, 900);
    });
  }

  /* 关闭解读：先缩小（等它缩完）→ 再翻回正面 → 平滑恢复倾斜 */
  function flipToFront() {
    if (phase !== 'back') return;
    phase = 'turn';
    layer.classList.remove('sc-reading');
    haptic('tap');
    if (cardEl) {
      var big = cardEl.getBoundingClientRect();
      cardEl.style.transition = 'none';
      stageEl.classList.remove('sc-expand');
      var small = cardEl.getBoundingClientRect();
      if (small.width && small.height) {
        cardEl.style.transformOrigin = '50% 50%';
        cardEl.style.transform = 'scale(' + (big.width / small.width) + ',' + (big.height / small.height) + ')';
        void cardEl.offsetWidth;
        cardEl.style.transition = 'transform .42s cubic-bezier(.55,.06,.32,1)';
        cardEl.style.transform = 'none';
        setTimeout(function () { if (cardEl) cardEl.style.transition = ''; }, 440);
      }
    } else {
      stageEl.classList.remove('sc-expand');
    }

    /* 缩回完成后再翻面，避免"边缩边翻"糊成一团 */
    setTimeout(function () {
      if (!open) return;
      var f = layer.querySelector('.sc-front');
      var b = layer.querySelector('.sc-back');
      if (b) b.classList.remove('show');
      if (f) f.classList.remove('out');
      setTimeout(function () {
        if (!open) return;
        stageEl.classList.remove('sc-flip');
        layer.classList.remove('sc-flipped');
        setTimeout(function () {
          if (!open) return;
          phase = 'result';
          readBtn.classList.add('on');
          /* 从平直平滑回到当前倾斜姿态（不是瞬间卡回去） */
          glideBackTilt(wrapEl, 300);
        }, 240);
      }, 300);
    }, 440);
  }

  function close() {
    if (!open) return;
    open = false;
    stopMotionSensor();
    phase = 'idle';
    dragCard = null;
    swipe = null;
    edgeSwipe = null;
    clearTilt();
    resetCard();
    layer.classList.remove('sc-on');
    document.body.classList.remove('shake-open');
    haptic('tap');
    setTimeout(function () {
      layer.hidden = true;
      layer.setAttribute('aria-hidden', 'true');
      if (opts && typeof opts.exit === 'function') opts.exit();
      opts = null;
    }, 320);
  }

  /* 返回键 / Esc / 边缘滑动统一栈（只注册一次）：
       阅读态 → 回到前卡片
       结果卡 → 散掉回到摇一摇卡
       引导卡 → 退出功能回到模块
     注意：这个 handler 永远在栈底附近，弹层/抽屉自己会压在它上面。 */
  if (D.back) {
    D.back.push(function () {
      if (!open) return false;
      if (phase === 'back') { flipToFront(); return true; }
      if (phase === 'result') { dismissFromDrag(0); return true; }
      if (phase === 'guide') { close(); return true; }
      return true;   /* 过渡中：吃掉这次返回，避免连点穿透 */
    });
  }

  D.shakeCast = {
    open: openLayer,
    close: close,
    isOpen: function () { return open; },
    phase: function () { return phase; },
    _shake: function () { if (phase === 'guide') castNow('test'); },
    _reject: function () { rejectCard(); },
    _pose: function (pitch, roll) { applyPose(pitch, roll); },
    _lastEnd: function () { return lastEnd; },
    _edge: function () { return edgeSwipe; }
  };
})(window);
