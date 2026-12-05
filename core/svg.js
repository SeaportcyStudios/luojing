/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · SVG 绘图工具
 * 罗盘盘面、星图等共用。角度一律：0° = 正北 = SVG 正上方，顺时针。
 */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  /** 创建 SVG 元素 */
  function el(name, attrs, text) {
    var n = document.createElementNS(NS, name);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] != null) {
          n.setAttribute(k, attrs[k]);
        }
      }
    }
    if (text != null) n.textContent = text;
    return n;
  }

  /** 极坐标 → 平面坐标。deg: 0=正北，顺时针 */
  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  /** 扇形路径 */
  function sector(cx, cy, rOut, rIn, a0, a1) {
    var p0 = polar(cx, cy, rOut, a0);
    var p1 = polar(cx, cy, rOut, a1);
    var p2 = polar(cx, cy, rIn, a1);
    var p3 = polar(cx, cy, rIn, a0);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return 'M ' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) +
      ' A ' + rOut + ' ' + rOut + ' 0 ' + large + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) +
      ' L ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2) +
      ' A ' + rIn + ' ' + rIn + ' 0 ' + large + ' 0 ' + p3[0].toFixed(2) + ' ' + p3[1].toFixed(2) + ' Z';
  }

  /** 清空 SVG 子节点 */
  function clear(svg) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  window.Diting = window.Diting || {};
  window.Diting.svg = { el: el, polar: polar, sector: sector, clear: clear, NS: NS };
})();
