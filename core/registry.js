/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · 模块注册表
 * 设计：所有术数功能都是平级模块，UI 只负责挂载与切换。
 * 新增一个术数 = 新增一个模块文件 + 在 index.html 里多引一行，不改框架。
 */
(function () {
  'use strict';

  var mods = [];
  var byId = {};

  /**
   * 注册模块
   * @param {Object} m
   *   - id       {string} 唯一标识
   *   - name     {string} 显示名
   *   - icon     {string} 图标字符
   *   - subtitle {string} 一句话说明
   *   - order    {number} 排序，小的在前
   *   - create   {function(el, api)} 挂载，返回 {destroy?}
   */
  function register(m) {
    if (!m || !m.id) throw new Error('模块必须有 id');
    if (!m.create) throw new Error('模块 ' + m.id + ' 缺少 create');
    if (byId[m.id]) throw new Error('模块 id 重复: ' + m.id);
    byId[m.id] = m;
    mods.push(m);
    mods.sort(function (a, b) { return (a.order || 99) - (b.order || 99); });
    return m;
  }

  function list() { return mods.slice(); }
  function get(id) { return byId[id] || null; }

  /** 通用小工具 */
  var util = {
    /** 归一化角度到 [0,360) */
    norm: function (d) {
      var x = d % 360;
      return x < 0 ? x + 360 : x;
    },
    /** 数字保留 n 位 */
    round: function (n, p) {
      var f = Math.pow(10, p || 1);
      return Math.round(n * f) / f;
    },
    /** 安全的 HTML 转义 */
    esc: function (s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    },
    /** 创建元素 */
    h: function (tag, cls, html) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (html != null) e.innerHTML = html;
      return e;
    }
  };

  window.Diting = window.Diting || {};
  window.Diting.registry = { register: register, list: list, get: get };
  window.Diting.util = util;
})();
