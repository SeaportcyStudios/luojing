/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · 本地存档
 * ============================================================
 * 只存本机，不上传。刷新、关标签页、重开浏览器都还在。
 * 若 localStorage 不可用（隐私模式、file:// 限制），静默降级为不存档。
 * ============================================================
 */
(function () {
  'use strict';

  var PREFIX = 'luojing:';
  var available = (function () {
    try {
      var k = PREFIX + '__probe';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function get(key, def) {
    if (!available) return def;
    try {
      var raw = localStorage.getItem(PREFIX + key);
      if (raw == null) return def;
      return JSON.parse(raw);
    } catch (e) {
      return def;
    }
  }

  function set(key, val) {
    if (!available) return false;
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function remove(key) {
    if (!available) return;
    try { localStorage.removeItem(PREFIX + key); } catch (e) {}
  }

  function clearAll() {
    if (!available) return;
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  window.Diting = window.Diting || {};
  window.Diting.store = {
    available: available,
    get: get,
    set: set,
    remove: remove,
    clearAll: clearAll
  };
})();
