/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * 罗经全量版 · 日期选择器
 * © 2026 Seaportcy Studios. All rights reserved.
 * ============================================================
 * 自绘以摆脱系统面板，同时把原生的两个优势重建出来：
 *   1. 打字输入 —— 直接敲 19900615，自动补分隔符，比原生分段点选更快
 *   2. 滚轮    —— CSS scroll-snap，用浏览器原生滚动惯性
 *
 * 集成方式：不改任何模块代码。attach() 会隐藏原生 input，
 * 插入自绘触发器，选完把值写回原生 input 并派发 change。
 * 想回退：删掉这个脚本即可，原生控件立刻回来。
 * ============================================================
 */
(function () {
  /* 原生键盘高度回调：Android WebView 不会缩 visualViewport，
     由 MainActivity 把 IME 高度通过 evaluateJavascript 传进来，这里统一抬面板。 */

  'use strict';

  /* 滚动到某一格：必须临时关掉 scroll-snap。
     snap-type: y mandatory 会拦截程序化滚动（实测 scrollTo 后 scrollTop 不变），
     所以先关吸附 → 平滑滚动 → 停稳后恢复吸附，让它校正到最近的对齐点。 */
  /* 滚动到某一格。
     坑：容器是 scroll-snap-type: y mandatory，它会拦截程序化滚动——
     实测 scrollTo({behavior:smooth|auto}) 在当前 Chromium 下 scrollTop 完全不变；
     唯一有效的是先关吸附、再直接赋 scrollTop。
     过渡就靠 rAF 逐帧赋值实现（200ms ease-out）。 */
  function smoothTo(node, target, dur) {
    var prev = node.style.scrollSnapType;
    node.style.scrollSnapType = 'none';
    void node.offsetHeight;   // 强制重排，让 snap 关闭先落地
    var start = node.scrollTop;
    var delta = target - start;
    if (Math.abs(delta) < 1) { node.style.scrollSnapType = prev || ''; return; }
    var d = dur || 200;
    var t0 = 0;
    function step(now) {
      if (!t0) t0 = now;
      var p = Math.min((now - t0) / d, 1);
      var e = 1 - Math.pow(1 - p, 3);   // ease-out cubic
      node.scrollTop = start + delta * e;
      if (p < 1) {
        setTimeout(function () { step(performance.now()); }, 16);
      } else {
        node.style.scrollSnapType = prev || '';   // 恢复吸附
      }
    }
    step(performance.now());
  }

  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  var el = null;          // 弹层根
  var state = {
    target: null,         // 关联的原生 input
    y: 2000, m: 1, d: 1,
    mode: 'type',
    opts: {}
  };

  /* ---------- 日期工具 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }
  function fmt(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function fmtDisplay(y, m, d) { return y + '/' + pad(m) + '/' + pad(d); }
  function clampDay() {
    var max = daysInMonth(state.y, state.m);
    if (state.d > max) state.d = max;
  }

  /* 解析各种写法：19900615 / 1990-06-15 / 1990/6/15 / 1990.6.15 */
  function parse(str) {
    if (!str) return null;
    var s = String(str).replace(/[^\d]/g, '');
    var y, m, d;
    if (s.length === 8) {
      y = +s.slice(0, 4); m = +s.slice(4, 6); d = +s.slice(6, 8);
    } else if (s.length === 6) {
      y = +s.slice(0, 4); m = +s.slice(4, 5); d = +s.slice(5, 6);
    } else {
      return null;
    }
    if (!y || !m || !d) return null;
    if (y < 1900 || y > 2200) return null;
    if (m < 1 || m > 12) return null;
    if (d < 1 || d > daysInMonth(y, m)) return null;
    return { y: y, m: m, d: d };
  }

  /* ---------- 构建弹层 ---------- */
  /* ---------- 鼠标滚轮：一次一格 ---------- */
  /* 浏览器滚轮一次约 100px，而一格 48px，scroll-snap 会直接吸到第二格。
     这里拦下来，自己按格滚动。 */
  function bindWheelStep() {
    if (!el || el.dataset.wheelBound === '1') return;
    el.dataset.wheelBound = '1';
    el.querySelectorAll('.dp-wheel').forEach(function (w) {
      var locked = false;
      w.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) < 1) return;
        e.preventDefault();
        if (locked) return;
        locked = true;
        var dir = e.deltaY > 0 ? 1 : -1;
        var items = w.querySelectorAll('.dp-item');
        /* 用 scrollTop 实时定位当前项：.on 有 110ms 防抖，
           快速连滚时会滞后，导致每次滚一格都从同一个旧起点出发 */
        var cur = 0, _bd = Infinity;
        var _ctr = w.scrollTop + w.clientHeight / 2;
        for (var i = 0; i < items.length; i++) {
          var _c = items[i].offsetTop + items[i].offsetHeight / 2;
          var _d = Math.abs(_c - _ctr);
          if (_d < _bd) { _bd = _d; cur = i; }
        }
        var next = Math.max(0, Math.min(items.length - 1, cur + dir));
        var it = items[next];
        if (it) {
          var target = it.offsetTop - w.clientHeight / 2 + it.offsetHeight / 2;
          smoothTo(w, target, 200);

          /* 立即同步高亮：.on 的常规更新有 110ms 防抖，滚轮不能等它 */

          for (var _j = 0; _j < items.length; _j++) items[_j].classList.remove('on');

          it.classList.add('on');
        }
        setTimeout(function () { locked = false; }, 90);
      }, { passive: false });
    });
  }

  function build() {
    if (el) return el;

    el = document.createElement('div');
    el.className = 'dp-mask';
    el.innerHTML =
      '<div class="dp-panel" role="dialog" aria-modal="true" aria-label="选择日期">' +
        '<div class="dp-head">' +
          '<span class="dp-title">选择日期</span>' +
          '<button class="dp-close" type="button" aria-label="关闭">✕</button>' +
        '</div>' +

        '<div class="dp-tabs" role="tablist">' +
          '<button type="button" class="dp-tab on" data-mode="type" role="tab">打字</button>' +
          '<button type="button" class="dp-tab" data-mode="wheel" role="tab">滚轮</button>' +
        '</div>' +

        '<div class="dp-body">' +
          /* 打字模式 */
          '<div class="dp-type-wrap">' +
            '<input class="dp-type" type="text" inputmode="numeric" ' +
              'placeholder="19900615 或 1990/06/15" aria-label="输入日期">' +
            '<p class="dp-hint">直接敲数字，自动补分隔符</p>' +
          '</div>' +

          /* 滚轮模式 */
          '<div class="dp-wheel-wrap">' +
            '<div class="dp-wheel" data-col="y" aria-label="年"></div>' +
            '<div class="dp-wheel" data-col="m" aria-label="月"></div>' +
            '<div class="dp-wheel" data-col="d" aria-label="日"></div>' +
            '<div class="dp-band"></div>' +
          '</div>' +

          /* 黄历附加信息 */
          '<div class="dp-extra"></div>' +
        '</div>' +

        '<div class="dp-foot">' +
          '<button type="button" class="dp-today">今天</button>' +
          '<button type="button" class="dp-ok">确定</button>' +
        '</div>' +
      '</div>';

  
  /* 键盘弹出时把面板抬起来：visualViewport 高度变小 = 键盘占了空间。
     抬升量做上限，避免面板顶出屏幕。 */
  function bindKeyboardLift(mask, panelSel) {
    if (!window.visualViewport) return;
    var panel = mask.querySelector(panelSel);
    if (!panel) return;
    function update() {
      var vv = window.visualViewport;
      var kb = Math.max(0, (window.innerHeight - (vv.height + vv.offsetTop)));
      var shift = Math.min(kb, 340);
      panel.style.setProperty('--kb', shift + 'px');
      panel.classList.toggle('kb-open', shift > 60);
    }
    window.visualViewport.addEventListener('resize', update);
    window.visualViewport.addEventListener('scroll', update);
    update();
  }

  document.body.appendChild(el);
  bindKeyboardLift(el, '.dp-panel');

    /* --- 事件 --- */
    el.addEventListener('pointerdown', function (e) {
      /* 记录按下的位置是否在面板内：面板会因键盘收起而瞬间缩回，
         若只看 click 的 target，会被算成 mask → 误关闭弹层 */
      el._downInside = !!(e.target && e.target.closest && e.target.closest('.dp-panel, .tp-panel'));
    }, { passive: true, capture: true });
    el.addEventListener('click', function (e) {
      var wasInside = el._downInside;
      el._downInside = false;
      if (e.target === el) {
        if (wasInside) return;   /* 从面板内开始的手势，即使 target 落到 mask 也不关闭 */
        close();
        return;
      }
      var b = e.target.closest('button');
      if (!b) return;

      if (b.classList.contains('dp-close')) { close(); return; }
      if (b.classList.contains('dp-tab')) { setMode(b.getAttribute('data-mode')); return; }
      if (b.classList.contains('dp-today')) {
        var t = new Date();
        state.y = t.getFullYear(); state.m = t.getMonth() + 1; state.d = t.getDate();
        clampDay(); syncWheels(); syncTypeInput(); updateExtra();
        return;
      }
      if (b.classList.contains('dp-ok')) { commit(); return; }
    });

    /* 打字输入 */
    var typeInput = el.querySelector('.dp-type');
    /* 聚焦时卡片长高（CSS min-height 过渡），输入框露到键盘上方；失焦 180ms 后收回到紧凑高度 */
    var dpPanel = el.querySelector('.dp-panel');
    var kbHideTimer = null;
    typeInput.addEventListener('input', function () {
      var p = parse(this.value);
      if (p) {
        state.y = p.y; state.m = p.m; state.d = p.d;
        syncWheels();
        updateExtra();
      }
    });
    /* 输入框固定在切换栏下方 10px，不再做键盘长高 */
    typeInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });

    /* 滚轮：滚动停止后读取值 */
    el.querySelectorAll('.dp-wheel').forEach(function (w) {
      w.addEventListener('scroll', function () {
        clearTimeout(w._t);
        w._t = setTimeout(function () { readWheel(w); }, 110);
      }, { passive: true });
    });

    /* 键盘 */
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });

    return el;
  }

  /* ---------- 滚轮 ---------- */
  function fillWheel(wheel, list, cur, padZero) {
    wheel.innerHTML = list.map(function (v) {
      var label = padZero && v < 10 ? '0' + v : String(v);
      return '<div class="dp-item' + (v === cur ? ' on' : '') + '" data-v="' + v + '">' + label + '</div>';
    }).join('');
  }

  function buildWheels() {
    var yList = [], mList = [], dList = [];
    for (var y = 1900; y <= 2200; y++) yList.push(y);
    for (var m = 1; m <= 12; m++) mList.push(m);
    var maxD = daysInMonth(state.y, state.m);
    for (var d = 1; d <= maxD; d++) dList.push(d);

    fillWheel(el.querySelector('[data-col=y]'), yList, state.y, false);
    fillWheel(el.querySelector('[data-col=m]'), mList, state.m, true);
    fillWheel(el.querySelector('[data-col=d]'), dList, state.d, true);
  }

  function scrollWheelTo(col, value) {
    var wheel = el.querySelector('[data-col=' + col + ']');
    if (!wheel) return;
    wheel.style.scrollSnapType = 'none';       // 程序滚动先关吸附，否则会吸到相邻格
    wheel.dataset.programmatic = '1';
    var items = wheel.querySelectorAll('.dp-item');
    Array.prototype.forEach.call(items, function (it) {
      if (+(it.dataset.v || it.textContent) === value) {
        var target = it.offsetTop - wheel.clientHeight / 2 + it.offsetHeight / 2;
        wheel.scrollTop = target;
        requestAnimationFrame(function () {
          wheel.style.scrollSnapType = '';
          setTimeout(function () { delete wheel.dataset.programmatic; }, 80);
        });
      }
    });
  }

  function syncWheels() {
    buildWheels();
    requestAnimationFrame(function () {
      scrollWheelTo('y', state.y);
      scrollWheelTo('m', state.m);
      scrollWheelTo('d', state.d);
    });
  }

  function readWheel(wheel) {
    if (wheel.dataset.programmatic === '1') return;
    var col = wheel.getAttribute('data-col');
    var items = wheel.querySelectorAll('.dp-item');
    var center = wheel.scrollTop + wheel.clientHeight / 2;
    var best = null, bestDist = Infinity;
    Array.prototype.forEach.call(items, function (it) {
      var c = it.offsetTop + it.offsetHeight / 2;
      var dist = Math.abs(c - center);
      if (dist < bestDist) { bestDist = dist; best = it; }
    });
    if (!best) return;
    var v = +(best.dataset.v || best.textContent);

    if (col === 'y') state.y = v;
    if (col === 'm') state.m = v;
    if (col === 'd') state.d = v;

    if (col === 'y' || col === 'm') {
      clampDay();
      buildWheels();
      requestAnimationFrame(function () {
        scrollWheelTo('y', state.y);
        scrollWheelTo('m', state.m);
        scrollWheelTo('d', state.d);
      });
    }

    Array.prototype.forEach.call(wheel.querySelectorAll('.dp-item'), function (it) {
      it.classList.toggle('on', +(it.dataset.v || it.textContent) === v);
    });

    syncTypeInput();
    updateExtra();
  }

  /* ---------- 模式 ---------- */
  function applySize() { /* 尺寸交给 CSS（按 data-mode / kb-focus） */ }

  function blurTypeInput() {
    var a = document.activeElement;
    if (a && a.classList && (a.classList.contains('dp-type') || a.classList.contains('tp-type')) && a.blur) a.blur();
  }

  function setMode(mode) {
    var panelEl = el.querySelector('.dp-panel');
    if (panelEl) panelEl.dataset.mode = mode;
    /* 切到滚轮：收起键盘，卡片不再需要抬起 */
    if (mode !== 'type') {
      blurTypeInput();
      if (sheetHandle) sheetHandle.setOffset(0);
    }

    state.mode = mode;
    /* 等内部 is-off 类切换完成后再套一次尺寸，确保隐藏那一栏不占位 */
    setTimeout(function () { applySize(mode); }, 60);
    el.querySelectorAll('.dp-tab').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-mode') === mode);
    });
    var tw = el.querySelector('.dp-type-wrap');
    var ww = el.querySelector('.dp-wheel-wrap');
    tw.style.display = '';      // 清掉旧版残留的 inline display:none
    ww.style.display = '';
    tw.classList.toggle('is-off', mode !== 'type');
    ww.classList.toggle('is-off', mode !== 'wheel');

    if (mode === 'wheel') syncWheels();
    else syncTypeInput();
  }

  function syncTypeInput() {
    var inp = el.querySelector('.dp-type');
    if (inp && document.activeElement !== inp) {
      inp.value = fmtDisplay(state.y, state.m, state.d);
    }
  }

  /* ---------- 黄历附加信息 ---------- */
  function updateExtra() {
    var box = el.querySelector('.dp-extra');
    if (!box) return;
    if (!window.Diting.lunar) { box.innerHTML = ''; return; }
    try {
      var L = window.Diting.lunar.solarToLunar(state.y, state.m, state.d);
      if (L && L.ok !== false) {
        var txt = '农历 ' + (L.isLeap ? '闰' : '') + (L.monthName || '') + (L.dayName || '');
        var week = WEEK[new Date(state.y, state.m - 1, state.d).getDay()];
        box.innerHTML = '<span>' + fmtDisplay(state.y, state.m, state.d) + '　周' + week + '</span><b>' + txt + '</b>';
      } else {
        box.innerHTML = '';
      }
    } catch (e) { box.innerHTML = ''; }
  }

  /* ---------- 开关 ---------- */
  function open(opts) {
    opts = opts || {};
    state.opts = opts;
    state.target = opts.target || null;

    var init = opts.value || null;
    var p = parse(init);
    if (p) { state.y = p.y; state.m = p.m; state.d = p.d; }
    else {
      var t = new Date();
      state.y = t.getFullYear(); state.m = t.getMonth() + 1; state.d = t.getDate();
    }

    build();
    if (sheetHandle) { sheetHandle.destroy(); sheetHandle = null; }
    if (el.parentNode) el.parentNode.removeChild(el);
    document.body.appendChild(el);
    bindWheelStep();
    el.classList.remove('show');
    void el.offsetHeight;   // 强制重排，否则插入与加类合并成一帧，过渡不触发
    el.classList.add('show');

    if (window.Diting && window.Diting.ui && window.Diting.ui.sheet) {
      sheetHandle = window.Diting.ui.sheet.watch(el);
    }
    setMode(opts.mode || 'wheel');
    if ((opts.mode || 'wheel') === 'wheel') syncWheels();
    syncTypeInput();
    updateExtra();

    setTimeout(function () {
      var inp = el.querySelector('.dp-type');
      if (state.mode === 'type' && inp) { inp.focus(); inp.select(); }
    }, 60);

    document.documentElement.style.overflow = 'hidden';
  }

  function close() {
    if (!el) return;
    blurTypeInput();
    el.classList.remove('show');
    if (sheetHandle) { sheetHandle.destroy(); sheetHandle = null; }
    document.documentElement.style.overflow = '';
    state.target = null;
  }

  var sheetHandle = null;

  function commit() {
    /* 提交前强制把三个滚轮的当前值同步进 state。
       滚轮读数走 110ms 防抖，用户滚完立刻点「确定」时 state 可能还是旧值，
       会导致回填错位——这里以 DOM 为准重算一次。 */
    if (el) {
      el.querySelectorAll('.dp-wheel').forEach(function (w) {
        var col = w.getAttribute('data-col');
        var items = w.querySelectorAll('.dp-item');
        if (!items.length) return;
        var center = w.scrollTop + w.clientHeight / 2;
        var best = null, bestDist = Infinity;
        Array.prototype.forEach.call(items, function (it) {
          var c = it.offsetTop + it.offsetHeight / 2;
          var d = Math.abs(c - center);
          if (d < bestDist) { bestDist = d; best = it; }
        });
        if (!best) return;
        var v = +(best.dataset.v || best.textContent);
        if (!isFinite(v)) return;
        if (col === 'y') state.y = v;
        if (col === 'm') state.m = v;
        if (col === 'd') state.d = v;
      });
      // 月份变化可能让日越界（如 1/31 → 2/31）
      var maxD = daysInMonth(state.y, state.m);
      if (state.d > maxD) state.d = maxD;
    }

    var v = fmt(state.y, state.m, state.d);
    var t = state.target;
    if (t) {
      t.value = v;
      t.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (state.opts && state.opts.onPick) state.opts.onPick(v);
    close();
  }

  /* ---------- 渐进增强：替换原生 date input ---------- */
  function attach(input, opts) {
    if (!input || input.dataset.dpAttached === '1') return;
    input.dataset.dpAttached = '1';
    opts = opts || {};

    // 隐藏原生控件（它仍在，值仍有效，模块的 change 监听照旧）
    input.style.display = 'none';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'dp-trigger';
    trigger.innerHTML = '<span class="dp-trigger-text"></span>' +
      '<i class="dp-trigger-icon"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
      '<rect x="2" y="3.6" width="12" height="10.4" rx="2.2" stroke="currentColor" stroke-width="1.15"/>' +
      '<path d="M2 7.2h12" stroke="currentColor" stroke-width="1.15"/>' +
      '<path d="M5.6 2.2v2.6M10.4 2.2v2.6" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/>' +
      '</svg></i>';

    input.parentNode.insertBefore(trigger, input.nextSibling);

    function render() {
      var p = parse(input.value);
      trigger.querySelector('.dp-trigger-text').textContent =
        p ? fmtDisplay(p.y, p.m, p.d) : '选择日期';
    }
    render();

    // 模块如果改了 input.value，触发器要跟着变
    var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (desc && desc.set) {
      Object.defineProperty(input, 'value', {
        configurable: true,
        get: function () { return desc.get.call(this); },
        set: function (v) { desc.set.call(this, v); render(); }
      });
    }
    input.addEventListener('change', render);

    trigger.addEventListener('click', function () {
      open({
        value: input.value,
        mode: opts.mode || 'wheel',
        lunar: true,
        target: input
      });
    });
  }

  /** 给容器内所有原生 date input 套上自绘触发器 */
  function attachAll(root, opts) {
    (root || document).querySelectorAll('input[type=date]').forEach(function (inp) {
      attach(inp, opts);
    });
  }

  window.Diting = window.Diting || {};
  window.Diting.datepicker = {
    open: open,
    close: close,
    attach: attach,
    attachAll: attachAll,
    parse: parse,
    format: fmt
  };
})();
