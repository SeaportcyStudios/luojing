/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/**
 * 罗经 · 返回栈（Back Stack）
 * ============================================================
 * 一处收口所有"返回"来源：安卓返回键 / 鸿蒙返回键 / Esc / 屏幕边缘滑动。
 * 各功能打开时把自己的关闭函数压栈，返回时从栈顶依次询问，谁处理了谁消费。
 *
 * 约定：
 *   - handler 返回 false 表示"这一层不归我管"，继续往下一层问；
 *   - 栈空时：原生壳里直接结束 App（AndroidShell/HarmonyShell.finishApp），
 *     浏览器里什么都不做（交给浏览器自己的后退）。
 *
 * 各层顺序（从底到顶）：
 *   政策弹层 / 解读抽屉 / 日期·时间·下拉选择器 / 摇一摇（guide→result→reading）
 * 实际以压栈顺序为准，后打开的在栈顶、先响应。
 * ============================================================ */
(function (global) {
  'use strict';

  var D = global.Diting = global.Diting || {};
  if (D.back) return;

  var stack = [];
  var seq = 0;

  function push(fn) {
    var token = { id: ++seq };
    stack.push({ token: token, fn: fn });
    return token;
  }

  function remove(token) {
    if (!token) return false;
    for (var i = stack.length - 1; i >= 0; i--) {
      if (stack[i].token === token) { stack.splice(i, 1); return true; }
    }
    return false;
  }

  function depth() { return stack.length; }

  function dispatch() {
    for (var i = stack.length - 1; i >= 0; i--) {
      var h = stack[i];
      var handled = false;
      try { handled = h.fn() !== false; } catch (e) { handled = false; }
      if (handled) return true;
    }
    return false;
  }

  function shellBridge() {
    return global.AndroidShell || global.HarmonyShell || null;
  }

  function exitApp() {
    var shell = shellBridge();
    if (shell && typeof shell.finishApp === 'function') {
      try { shell.finishApp(); return true; } catch (e) {}
    }
    return false;
  }

  /* 根部退出：必须连续按两次（2s 内），第一次只给提示。
     Android 的通用习惯，避免"想关弹层却一下退出应用"。 */
  var EXIT_WINDOW = 2000;
  var lastExitPress = 0;
  var hintEl = null;
  var hintTimer = null;

  function showExitHint(text) {
    try {
      if (!hintEl) {
        hintEl = document.createElement('div');
        hintEl.className = 'exit-hint';
        document.body.appendChild(hintEl);
      }
      hintEl.textContent = text;
      hintEl.classList.remove('on');
      void hintEl.offsetWidth;
      hintEl.classList.add('on');
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        if (hintEl) hintEl.classList.remove('on');
      }, 1700);
    } catch (e) {}
  }

  function exitWithConfirm() {
    if (!shellBridge()) return false;          /* 浏览器里没有"退出应用"这回事 */
    var now = Date.now();
    if (now - lastExitPress < EXIT_WINDOW) {
      lastExitPress = 0;
      if (hintEl) hintEl.classList.remove('on');
      return exitApp();
    }
    lastExitPress = now;
    showExitHint('再按一次退出');
    if (D.haptic) { try { D.haptic('tap'); } catch (e) {} }
    return true;                                /* 第一次按：留在应用里 */
  }

  D.back = {
    push: push,
    remove: remove,
    depth: depth,
    dispatch: dispatch,
    exitApp: exitApp,
    /* 原生返回键统一入口：处理了返回 true；没处理则由壳结束 App */
    native: function () {
      if (dispatch()) {
        lastExitPress = 0;   /* 关掉任何一层后，退出确认要重新计 */
        return true;
      }
      return exitWithConfirm();
    }
  };

  /* 原生壳调用这个：Android 用 evaluateJavascript 读返回值，鸿蒙直接不关心 */
  global.__onNativeBack = function () {
    return D.back.native();
  };
})(window);
