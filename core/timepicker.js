/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * 罗经全量版 · 时间选择器
 * © 2026 Seaportcy Studios. All rights reserved.
 * ============================================================
 * 与日期选择器同构：触发器 + 双模式弹层（打字 / 滚轮）。
 * 复用 .dp-* 样式，只多两列滚轮（时 / 分）。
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

  var el = null;
  var state = { target: null, h: 12, mi: 0, mode: 'wheel', opts: {} };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(h, mi) { return pad(h) + ':' + pad(mi); }

  /* 解析：1200 / 12:00 / 12.00 / 930 */
  function parse(str) {
    if (!str) return null;
    var s = String(str).replace(/[^\d]/g, '');
    if (!s.length) return null;
    var h, mi;
    if (s.length <= 2) { h = +s; mi = 0; }
    else if (s.length === 3) { h = +s.slice(0, 1); mi = +s.slice(1); }
    else { h = +s.slice(0, 2); mi = +s.slice(2, 4); }
    if (h > 23 || mi > 59) return null;
    return { h: h, mi: mi };
  }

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
      '<div class="dp-panel dp-panel-time" role="dialog" aria-modal="true" aria-label="选择时间">' +
        '<div class="dp-head">' +
          '<span class="dp-title">选择时间</span>' +
          '<button class="dp-close" type="button" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="dp-tabs" role="tablist">' +
          '<button type="button" class="dp-tab" data-mode="type" role="tab">打字</button>' +
          '<button type="button" class="dp-tab on" data-mode="wheel" role="tab">滚轮</button>' +
        '</div>' +
        '<div class="dp-body">' +
          '<div class="dp-type-wrap" style="display:none">' +
            '<input class="dp-type" type="text" inputmode="numeric" placeholder="1200 或 12:00" aria-label="输入时间">' +
            '<p class="dp-hint">敲 1200 就是 12:00</p>' +
            '<div class="tp-quick" role="group" aria-label="常用时辰">' +
              '<button type="button" data-h="0">子夜 00</button>' +
              '<button type="button" data-h="6">卯时 06</button>' +
              '<button type="button" data-h="12">午时 12</button>' +
              '<button type="button" data-h="18">酉时 18</button>' +
            '</div>' +
          '</div>' +
          '<div class="dp-wheel-wrap dp-wheel-time">' +
            '<div class="dp-wheel" data-col="h" aria-label="时"></div>' +
            '<div class="dp-colon">:</div>' +
            '<div class="dp-wheel" data-col="mi" aria-label="分"></div>' +
            '<div class="dp-band"></div>' +
          '</div>' +
          '<div class="dp-extra"></div>' +
        '</div>' +
        '<div class="dp-foot">' +
          '<button type="button" class="dp-now">现在</button>' +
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
  bindKeyboardLift(el, '.tp-panel');

    el.addEventListener('click', function (e) {
      if (e.target === el) { close(); return; }
      var b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('dp-close')) { close(); return; }
      if (b.classList.contains('dp-tab')) { setMode(b.getAttribute('data-mode')); return; }
      if (b.hasAttribute('data-h')) {
        state.h = +b.getAttribute('data-h'); state.mi = 0;
        syncWheels(); syncType(); updateExtra();
        return;
      }
      if (b.classList.contains('dp-now')) {
        var t = new Date();
        state.h = t.getHours(); state.mi = t.getMinutes();
        syncWheels(); syncType(); updateExtra();
        return;
      }
      if (b.classList.contains('dp-ok')) { commit(); return; }
    });

    var typeInp = el.querySelector('.dp-type');
    typeInp.addEventListener('input', function () {
      var p = parse(this.value);
      if (p) { state.h = p.h; state.mi = p.mi; syncWheels(); updateExtra(); }
    });
    typeInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });

    el.querySelectorAll('.dp-wheel').forEach(function (w) {
      w.addEventListener('scroll', function () {
        clearTimeout(w._t);
        w._t = setTimeout(function () { readWheel(w); }, 100);
      }, { passive: true });
    });

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });

    return el;
  }

  function fill(list, cur) {
    return list.map(function (v) {
      return '<div class="dp-item' + (v === cur ? ' on' : '') + '">' + pad(v) + '</div>';
    }).join('');
  }

  function buildWheels() {
    var hs = [], ms = [];
    for (var i = 0; i < 24; i++) hs.push(i);
    for (var j = 0; j < 60; j++) ms.push(j);
    el.querySelector('[data-col=h]').innerHTML = fill(hs, state.h);
    el.querySelector('[data-col=mi]').innerHTML = fill(ms, state.mi);
  }

  function scrollTo(col, value) {
    var w = el.querySelector('[data-col=' + col + ']');
    if (!w) return;
    w.style.scrollSnapType = 'none';       // 程序滚动先关吸附，否则会吸到相邻格
    w.dataset.programmatic = '1';
    var items = w.querySelectorAll('.dp-item');
    Array.prototype.forEach.call(items, function (it) {
      if (+it.textContent === value) {
        w.scrollTop = it.offsetTop - w.clientHeight / 2 + it.offsetHeight / 2;
        requestAnimationFrame(function () {
          w.style.scrollSnapType = '';
          setTimeout(function () { delete w.dataset.programmatic; }, 80);
        });
      }
    });
  }

  function syncWheels() {
    buildWheels();
    requestAnimationFrame(function () {
      scrollTo('h', state.h);
      scrollTo('mi', state.mi);
    });
  }

  function readWheel(w) {
    if (w.dataset.programmatic === '1') return;
    var col = w.getAttribute('data-col');
    var items = w.querySelectorAll('.dp-item');
    var center = w.scrollTop + w.clientHeight / 2;
    var best = null, bestDist = Infinity;
    Array.prototype.forEach.call(items, function (it) {
      var d = Math.abs(it.offsetTop + it.offsetHeight / 2 - center);
      if (d < bestDist) { bestDist = d; best = it; }
    });
    if (!best) return;
    var v = +best.textContent;
    if (col === 'h') state.h = v; else state.mi = v;
    Array.prototype.forEach.call(items, function (it) {
      it.classList.toggle('on', +it.textContent === v);
    });
    syncType();
    updateExtra();
  }

  function blurTypeInput() {
    var a = document.activeElement;
    if (a && a.classList && (a.classList.contains('tp-type') || a.classList.contains('dp-type')) && a.blur) a.blur();
  }

  function setMode(mode) {
    state.mode = mode;
    if (mode !== 'type') {
      blurTypeInput();
      if (sheetHandle) sheetHandle.setOffset(0);
    }
    el.querySelectorAll('.dp-tab').forEach(function (t) {
      t.classList.toggle('on', t.getAttribute('data-mode') === mode);
    });
    var tw = el.querySelector('.dp-type-wrap');
    var ww = el.querySelector('.dp-wheel-wrap');
    tw.style.display = '';      // 清掉旧版残留的 inline display:none
    ww.style.display = '';
    tw.classList.toggle('is-off', mode !== 'type');
    ww.classList.toggle('is-off', mode !== 'wheel');
    if (mode === 'wheel') syncWheels(); else syncType();
  }

  function syncType() {
    var inp = el.querySelector('.dp-type');
    if (inp && document.activeElement !== inp) inp.value = fmt(state.h, state.mi);
  }

  /* 时辰提示：把 24 小时制折算成十二时辰，这是原生没有的 */
  function updateExtra() {
    var box = el.querySelector('.dp-extra');
    if (!box) return;
    var names = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    var idx = Math.floor(((state.h + 1) % 24) / 2);
    var shi = names[idx] + '时';
    var range = names[idx] + '时 ' + pad((idx * 2 + 23) % 24) + ':00–' + pad((idx * 2 + 1) % 24) + ':59';
    box.innerHTML = '<span>' + fmt(state.h, state.mi) + '</span><b>' + shi + '　' + range + '</b>';
  }

  function open(opts) {
    opts = opts || {};
    state.opts = opts;
    state.target = opts.target || null;
    var p = parse(opts.value);
    if (p) { state.h = p.h; state.mi = p.mi; }
    else { var t = new Date(); state.h = t.getHours(); state.mi = t.getMinutes(); }

    build();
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
    syncType();
    updateExtra();
    document.documentElement.style.overflow = 'hidden';
  }

  var sheetHandle = null;

  function close() {
    if (!el) return;
    blurTypeInput();
    el.classList.remove('show');
    if (sheetHandle) { sheetHandle.destroy(); sheetHandle = null; }
    document.documentElement.style.overflow = '';
    state.target = null;
  }

  function commit() {
    /* 提交前强制把滚轮当前值同步进 state：
       滚轮读数走防抖，滚完立刻点确定会拿到旧值。 */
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
        if (col === 'h') state.h = v;
        if (col === 'mi') state.mi = v;
      });
    }

    var v = fmt(state.h, state.mi);
    var t = state.target;
    if (t) {
      t.value = v;
      t.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (state.opts && state.opts.onPick) state.opts.onPick(v);
    close();
  }

  function attach(input, opts) {
    if (!input || input.dataset.tpAttached === '1') return;
    input.dataset.tpAttached = '1';
    input.style.display = 'none';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'dp-trigger dp-trigger-time';
    trigger.innerHTML = '<span class="dp-trigger-text"></span>' +
      '<i class="dp-trigger-icon"><svg viewBox="0 0 16 16" fill="none" aria-hidden="true">' +
      '<circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.15"/>' +
      '<path d="M8 4.8V8.2l2.4 1.4" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/>' +
      '</svg></i>';
    input.parentNode.insertBefore(trigger, input.nextSibling);

    function render() {
      var p = parse(input.value);
      trigger.querySelector('.dp-trigger-text').textContent = p ? fmt(p.h, p.mi) : '选择时间';
    }
    render();
    input.addEventListener('change', render);

    trigger.addEventListener('click', function () {
      open({ value: input.value, target: input, mode: (opts && opts.mode) || 'wheel' });
    });
  }

  function attachAll(root, opts) {
    (root || document).querySelectorAll('input[type=time]').forEach(function (i) {
      attach(i, opts);
    });
  }

  window.Diting = window.Diting || {};
  window.Diting.timepicker = { open: open, close: close, attach: attach, attachAll: attachAll, parse: parse };
})();
