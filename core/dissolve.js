/**
 * 罗经 · 卡片粒子解散
 * ============================================================
 * 与摇一摇"上滑散卡"同一套粒子语言（复用 .sc-particles / .sc-flash 的 CSS 动画）。
 * 用法：Diting.dissolve.play(el, { onDone, haptic })
 * - el 可以是任意卡片元素（合集里的小卡也行，按自身 rect 撒点）
 * - 尊重 prefers-reduced-motion：直接淡出，不撒粒子
 * ============================================================ */
(function () {
  var D = window.Diting = window.Diting || {};
  if (D.dissolve) return;

  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* 清理上一次残留在同一容器里的粒子和闪光 */
  function clean(host) {
    if (!host) return;
    var stale = host.querySelectorAll('.sc-particles, .sc-flash');
    for (var i = 0; i < stale.length; i++) {
      if (stale[i].parentNode) stale[i].parentNode.removeChild(stale[i]);
    }
  }

  function play(el, opts) {
    opts = opts || {};
    if (!el) { if (opts.onDone) opts.onDone(); return; }
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      if (opts.onDone) opts.onDone();
    }

    if (opts.haptic !== false && D.haptic) {
      try { D.haptic('swipeLong'); } catch (e) {}
    }

    var host = el.parentNode || document.body;
    clean(host);
    var rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) { finish(); return; }

    if (reduced()) {
      el.style.transition = 'opacity .16s linear';
      el.style.opacity = '0';
      setTimeout(finish, 180);
      return;
    }

    /* 卡片本体：继续向上、轻微缩小、淡出（轻量模式不做 blur，省一次大图层重绘） */
    var dur = opts.duration || .5;
    el.style.transition = 'transform ' + dur + 's cubic-bezier(.22,.8,.3,1), opacity ' + dur + 's cubic-bezier(.4,0,.2,1)' +
      (opts.blur === false ? '' : ', filter ' + dur + 's cubic-bezier(.4,0,.7,1)');
    el.style.transform = 'translate3d(0,-' + (opts.lift || 64) + 'px,0) scale(.97)';
    el.style.opacity = '0';
    if (opts.blur !== false) el.style.filter = 'blur(7px)';

    /* 粒子/彩花/辉光在下一帧创建：卡片先起手，避免首帧建 100+ 节点造成卡顿 */
    requestAnimationFrame(function () {
      var burst = document.createElement('div');
      burst.className = 'sc-particles' + (opts.light ? ' lite' : '');
      burst.style.position = 'fixed';
      burst.style.left = rect.left + 'px';
      burst.style.top = rect.top + 'px';
      burst.style.width = rect.width + 'px';
      burst.style.height = rect.height + 'px';
      burst.style.zIndex = '95';

      var scale = opts.particleScale || 1;
      var COLS = Math.max(4, Math.min(12, Math.round(rect.width / 46 * scale)));
      var ROWS = Math.max(5, Math.min(16, Math.round(rect.height / 52 * scale)));
      var html = '';
      for (var i = 0; i < COLS * ROWS; i++) {
        var col = i % COLS, row = Math.floor(i / COLS);
        var pl = (col + 0.5) / COLS * 100 + (Math.random() - 0.5) * 12;
        var pt = (row + 0.5) / ROWS * 100 + (Math.random() - 0.5) * 8;
        var absTop = rect.top + (pt / 100) * rect.height;
        var roomAbove = Math.max(32, absTop - 12);
        var up = Math.min(roomAbove, 30 + (1 - row / ROWS) * 88 + Math.random() * 46);
        var petal = opts.rich && Math.random() < 0.42;
        var sz = petal ? (5.5 + Math.random() * 8) : (2.4 + Math.random() * 8);
        var col2 = Math.random() < 0.3 ? 'rgba(231,68,131,.9)' : (Math.random() < 0.5 ? '#F8E4AC' : '#ecbc56');
        var style = 'left:' + pl.toFixed(2) + '%;top:' + pt.toFixed(2) + '%;'
          + '--tx:' + ((Math.random() - 0.5) * 170).toFixed(0) + 'px;'
          + '--ty:' + (-up).toFixed(0) + 'px;'
          + '--d:' + (1.2 + Math.random() * 0.6).toFixed(2) + 's;'
          + '--sz:' + sz.toFixed(1) + 'px;'
          + '--c:' + col2 + ';'
          + 'animation-delay:' + ((ROWS - 1 - row) * 18 + Math.random() * 110).toFixed(0) + 'ms;';
        if (petal) style += '--rot:' + ((Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 280)).toFixed(0) + 'deg;';
        html += '<i' + (petal ? ' class="petal"' : '') + ' style="' + style + '"></i>';
      }
      burst.innerHTML = html;
      document.body.appendChild(burst);

      /* 辉光：从卡片中心炸开一层柔光（rich 模式） */
      if (opts.glow) {
        var glow = document.createElement('div');
        glow.className = 'sc-glow';
        var gw = Math.max(rect.width, rect.height) * 1.5;
        glow.style.width = gw + 'px';
        glow.style.height = gw + 'px';
        glow.style.left = (rect.left + rect.width / 2 - gw / 2) + 'px';
        glow.style.top = (rect.top + rect.height / 2 - gw / 2) + 'px';
        document.body.appendChild(glow);
        setTimeout(function () { if (glow.parentNode) glow.parentNode.removeChild(glow); }, 900);
      }

      /* 爆开闪光：只在需要时加，位置对准卡片中心 */
      if (opts.flash !== false) {
        var flash = document.createElement('div');
        flash.className = 'sc-flash';
        var fw = Math.max(rect.width, rect.height) * 1.15;
        flash.style.position = 'fixed';
        flash.style.width = fw + 'px';
        flash.style.height = fw + 'px';
        flash.style.left = (rect.left + rect.width / 2 - fw / 2) + 'px';
        flash.style.top = (rect.top + rect.height / 2 - fw / 2) + 'px';
        flash.style.zIndex = '94';
        document.body.appendChild(flash);
        setTimeout(function () { if (flash.parentNode) flash.parentNode.removeChild(flash); }, 700);
      }

      setTimeout(function () { if (burst.parentNode) burst.parentNode.removeChild(burst); }, 1900);
    });

    setTimeout(finish, Math.round(dur * 1000) + (opts.rich ? 360 : 160));
  }

  D.dissolve = { play: play };
})();
