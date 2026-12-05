/*! © 2026 Seaportcy Studios.
 *  罗经 (Luojing) — Licensed under GNU AGPL-3.0-or-later.
 *  可自由使用、修改、分发（含商用），但必须保留版权、作者署名与许可证声明；
 *  修改版须显著标注修改并同样以 AGPL 开源。
 *  项目主页 / 商业授权入口（闭源商用须申请授权）：https://seaportcy.com/studios
 *  版权识别码：SPC-LJ-2026-CANARY-7Q4M2X9K
 */

/*!
 * © 2026 Seaportcy Studios. All rights reserved.
 * 罗经全量版 · 多环罗盘
 * ============================================================
 * 盘 = 4 个可独立旋转的同心环，每个环有弹簧惯性。
 *
 * 环：
 *   0  外刻度环
 *   1  二十四山
 *   2  八卦爻线（外圈）
 *   3  卦名（内圈）
 *
 * 惯性模型（弹簧 + 阻尼）：
 *   vel  += (target - rot) * k     k = 0.10  ~ 0.22（不同环不同刚度）
 *   vel  *= damp                   damp = 0.86 ~ 0.94
 *   rot  += vel
 *
 * 这样给 target 一个大幅变化，环会"甩出去再慢慢停"，
 * 正是黄历那种"转盘锁定"的观感。
 *
 * 每个模块按自己的功能拆不同的环、给不同的目标角。
 * ============================================================ */
(function () {
  'use strict';
  if (typeof THREE === 'undefined') return;

  var GOLD = 0xecbc56, PINK = 0xe74483;
  var SHAN = ['子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙',
              '午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬'];
  /* 后天八卦，按方位序：0°=北=坎，顺时针每 45° 一卦 */
  var GUA = ['坎','艮','震','巽','离','坤','兑','乾'];
  /* 对应上面的卦序：坎☵ 艮☶ 震☳ 巽☴ 离☲ 坤☷ 兑☱ 乾☰ */
  var YAO = [[0,1,0],[0,0,1],[1,0,0],[0,1,1],[1,0,1],[0,0,0],[1,1,0],[1,1,1]];

  var canvas, renderer, scene, camera;
  var tiltGroup, spinGroup, disc, rings = [], stars, taiji, glowSprite;
  var needle = null, hub = null;
  var glowBase = 0.30;
  /* 每个环在常态下的不透明度（文档页要按落地页独立页重设） */
  var RING_OPACITY = 0.92;
  /* 文档页专用贴图（按落地页 disc-bg.js 的绘制参数生成，首次进弹层时才做） */
  var docMaps = null;
  var docMapOwner = [];   // 记录换下的原贴图，退出时换回
  var W = 0, H = 0;
  var raf = null, lastTs = 0, running = false, reduced = false;
  var tx = 0, ty = 0, cx = 0, cy = 0;
  var t0 = 0;
  var mode = 'liuyao';
  var followYaw = 0;      // 空间/玄空：跟随方位角
  var followTarget = 0;

  /* 盘的整体位姿 */
  var pose = {
    px:0, py:0, s:1, rx:0, rz:0,
    camX:0, camY:10.6, camZ:7.8,
    tpx:0, tpy:0, ts:1, trx:0, trz:0,
    tCamX:0, tCamY:10.6, tCamZ:7.8
  };

  /* 相机默认位（主站各模块共用） */
  var CAM_DEFAULT = [0, 10.6, 7.8];

  /* 模块切换时的"收-放"脉冲：镜头推移时盘先缩一下再落位 */
  var trans = { t0: 0, dur: 0, amp: 0 };

  /* ---------- 纹理 ---------- */

  /* ---------- cubic-bezier 求值器 ----------
     用来做"单向减速"的转场：快起、慢收、不回头。
     弹簧模型会过冲回弹，那是震动不是惯性。 */
  function bezier(x1, y1, x2, y2) {
    function A(a1,a2){ return 1 - 3*a2 + 3*a1; }
    function B(a1,a2){ return 3*a2 - 6*a1; }
    function C(a1){ return 3*a1; }
    function calc(t,a1,a2){ return ((A(a1,a2)*t + B(a1,a2))*t + C(a1))*t; }
    function slope(t,a1,a2){ return 3*A(a1,a2)*t*t + 2*B(a1,a2)*t + C(a1); }
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) {
        var s = slope(t, x1, x2);
        if (s === 0) break;
        t -= (calc(t, x1, x2) - x) / s;
      }
      return calc(t, y1, y2);
    };
  }

  /* 标准减速：快起慢收，收尾带一点惯性，但不过冲 */
  var EASE_OUT = bezier(.32, .72, 0, 1);
  /* 转盘锁定：起手极快，尾段拖很长，像轮盘慢慢咬合 */
  var EASE_LOCK = bezier(.16, .84, .16, 1);

  function mkCanvas(s){ var c=document.createElement('canvas'); c.width=c.height=s; return c; }

  function texTick(size){
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx=size/2, cy=size/2, R=size*0.487;
    x.strokeStyle='rgba(236,188,86,0.45)'; x.lineWidth=size*0.0030;
    x.beginPath(); x.arc(cx,cy,R,0,Math.PI*2); x.stroke();
    for (var i=0;i<180;i++){
      var a=(i/180)*Math.PI*2, major=i%15===0, mid=i%5===0;
      var len = major?0.070:mid?0.042:0.020;
      x.strokeStyle = major?'rgba(236,188,86,0.88)' : mid?'rgba(236,188,86,0.40)' : 'rgba(236,188,86,0.16)';
      x.lineWidth = major?size*0.0040 : size*0.0018;
      x.beginPath();
      x.moveTo(cx+Math.cos(a)*R, cy+Math.sin(a)*R);
      x.lineTo(cx+Math.cos(a)*R*(1-len), cy+Math.sin(a)*R*(1-len));
      x.stroke();
    }
    return new THREE.CanvasTexture(c);
  }

  function texShan(size){
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx=size/2, cy=size/2, R=size*0.480;
    x.strokeStyle='rgba(236,188,86,0.40)'; x.lineWidth=size*0.0026;
    x.beginPath(); x.arc(cx,cy,R,0,Math.PI*2); x.stroke();
    x.beginPath(); x.arc(cx,cy,R*0.88,0,Math.PI*2); x.stroke();
    x.font=(size*0.050)+'px Songti SC,STSong,serif';
    x.textAlign='center'; x.textBaseline='middle';
    for (var i=0;i<24;i++){
      var a=(i/24)*Math.PI*2-Math.PI/2, major=i%6===0;
      x.strokeStyle = major?'rgba(236,188,86,0.88)':'rgba(236,188,86,0.36)';
      x.lineWidth = major?size*0.0040:size*0.0019;
      x.beginPath();
      x.moveTo(cx+Math.cos(a)*R*0.88, cy+Math.sin(a)*R*0.88);
      var r2 = major?0.74:0.80;
      x.lineTo(cx+Math.cos(a)*R*r2, cy+Math.sin(a)*R*r2);
      x.stroke();
      x.save();
      x.translate(cx+Math.cos(a)*R*0.66, cy+Math.sin(a)*R*0.66);
      x.rotate(a+Math.PI/2);
      x.fillStyle = major?'rgba(236,188,86,0.94)':'rgba(236,188,86,0.54)';
      x.fillText(SHAN[i],0,0);
      x.restore();
    }
    return new THREE.CanvasTexture(c);
  }

  /* 八卦爻线：外圈 */
  function texGua(size){
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx=size/2, cy=size/2, R=size*0.485;
    x.strokeStyle='rgba(236,188,86,0.34)'; x.lineWidth=size*0.0024;
    x.beginPath(); x.arc(cx,cy,R,0,Math.PI*2); x.stroke();
    x.beginPath(); x.arc(cx,cy,R*0.82,0,Math.PI*2); x.stroke();
    for (var i=0;i<8;i++){
      var a=(i/8)*Math.PI*2-Math.PI/2, rr=R*0.68;
      x.save(); x.translate(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr); x.rotate(a+Math.PI/2);
      var w=size*0.100, gap=size*0.017, h=size*0.013;
      for (var k=0;k<3;k++){
        var y=(k-1)*(h+gap)*1.9;
        x.fillStyle='rgba(236,188,86,0.82)';
        if (YAO[i][k]) x.fillRect(-w/2,y,w,h);
        else { x.fillRect(-w/2,y,w*0.40,h); x.fillRect(w*0.10,y,w*0.40,h); }
      }
      x.restore();
    }
    return new THREE.CanvasTexture(c);
  }

  /* 卦名：内圈 */
  function texName(size){
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx=size/2, cy=size/2, R=size*0.480;
    x.strokeStyle='rgba(236,188,86,0.30)'; x.lineWidth=size*0.0022;
    x.beginPath(); x.arc(cx,cy,R,0,Math.PI*2); x.stroke();
    x.font=(size*0.095)+'px Songti SC,STSong,serif';
    x.textAlign='center'; x.textBaseline='middle';
    for (var i=0;i<8;i++){
      var a=(i/8)*Math.PI*2-Math.PI/2;
      var px = cx + Math.cos(a)*R*0.62;
      var py = cy + Math.sin(a)*R*0.62;
      x.save();
      x.translate(px, py);
      x.rotate(a+Math.PI/2);
      x.fillStyle='rgba(240,90,150,0.90)';
      x.fillText(GUA[i],0,0);
      x.restore();
    }
    return new THREE.CanvasTexture(c);
  }

  /* ---------- 文档页贴图 ----------
     与落地页独立页（landing/disc-bg.js 及三张政策页里的内联版）逐参数一致：
     同样的半径比例、字号、刻度数量（120 条而非 180）、线宽与透明度。
     只有进政策弹层时才生成 —— 1024² × 3 张，别让模块页白背这份内存。 */

  var SHAN_DOC = ['子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙',
                  '午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬'];
  var GUA_DOC = ['乾','坎','艮','震','巽','离','坤','兑'];
  var TR_DOC = [[1,1,1],[0,1,0],[0,0,1],[1,0,0],[0,1,1],[1,0,1],[0,0,0],[1,1,0]];

  /* 二十四山 */
  function texShanDoc(size) {
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx = size / 2, cy = size / 2, R = size * 0.46;

    x.strokeStyle = 'rgba(236,188,86,0.32)';
    x.lineWidth = size * 0.0016;
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, R * 0.90, 0, Math.PI * 2); x.stroke();

    x.font = (size * 0.040) + 'px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';

    for (var i = 0; i < 24; i++) {
      var a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      var major = i % 6 === 0;

      x.strokeStyle = major ? 'rgba(236,188,86,0.50)' : 'rgba(236,188,86,0.20)';
      x.lineWidth = major ? size * 0.0024 : size * 0.0012;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * R * 0.90, cy + Math.sin(a) * R * 0.90);
      var r2 = major ? 0.76 : 0.82;
      x.lineTo(cx + Math.cos(a) * R * r2, cy + Math.sin(a) * R * r2);
      x.stroke();

      x.save();
      x.translate(cx + Math.cos(a) * R * 0.68, cy + Math.sin(a) * R * 0.68);
      x.rotate(a + Math.PI / 2);
      x.fillStyle = major ? 'rgba(236,188,86,0.78)' : 'rgba(236,188,86,0.42)';
      x.fillText(SHAN_DOC[i], 0, 0);
      x.restore();
    }

    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  }

  /* 八卦：爻线 + 卦名（落地页把卦名画在这一环里，所以第四环在文档页要隐藏） */
  function texGuaDoc(size) {
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx = size / 2, cy = size / 2, R = size * 0.455;

    x.strokeStyle = 'rgba(236,188,86,0.24)';
    x.lineWidth = size * 0.0014;
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, R * 0.86, 0, Math.PI * 2); x.stroke();

    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      var rr = R * 0.70;

      x.save();
      x.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      x.rotate(a + Math.PI / 2);

      var w = size * 0.085, gap = size * 0.014, h = size * 0.009;
      for (var k = 0; k < 3; k++) {
        var y = (k - 1) * (h + gap) * 1.9;
        x.fillStyle = 'rgba(236,188,86,0.62)';
        if (TR_DOC[i][k]) x.fillRect(-w / 2, y, w, h);
        else {
          x.fillRect(-w / 2, y, w * 0.40, h);
          x.fillRect(w * 0.10, y, w * 0.40, h);
        }
      }

      x.rotate(-(a + Math.PI / 2));
      x.font = (size * 0.030) + 'px serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = 'rgba(240,90,150,0.78)';
      x.fillText(GUA_DOC[i], 0, -size * 0.085);
      x.restore();
    }

    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  }

  /* 细刻度：落地页是 120 条（产品端模块页用 180 条） */
  function texTickDoc(size) {
    var c = mkCanvas(size), x = c.getContext('2d');
    var cx = size / 2, cy = size / 2, R = size * 0.47;

    for (var i = 0; i < 120; i++) {
      var a = (i / 120) * Math.PI * 2;
      var major = i % 10 === 0, mid = i % 5 === 0;
      var len = major ? 0.075 : mid ? 0.045 : 0.022;
      x.strokeStyle = major ? 'rgba(236,188,86,0.46)' : mid ? 'rgba(236,188,86,0.24)' : 'rgba(236,188,86,0.11)';
      x.lineWidth = major ? size * 0.002 : size * 0.001;
      x.beginPath();
      x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      x.lineTo(cx + Math.cos(a) * R * (1 - len), cy + Math.sin(a) * R * (1 - len));
      x.stroke();
    }

    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  }

  function buildDocMaps() {
    if (docMaps) return docMaps;
    docMaps = [texTickDoc(1024), texShanDoc(1024), texGuaDoc(1024)];
    return docMaps;
  }

  /* ---------- 场景 ---------- */

  function buildScene() {
    if (renderer) {
      renderer.setSize(W, H, false);
      camera.aspect = W/H; camera.updateProjectionMatrix();
      return;
    }

    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(48, W/H, 0.1, 200);
    camera.position.set(0, 10.5, 8.0);
    camera.lookAt(0, 0, 0);

    /* 倾斜层：把盘放平，并承载模块的俯仰/侧倾 */
    tiltGroup = new THREE.Group();
    tiltGroup.rotation.x = -Math.PI/2;
    scene.add(tiltGroup);

    /* 自转层：绕盘面法线转，方位跟随作用在这一层 */
    spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    /* disc 作为兼容别名，内部的东西都挂到 spinGroup */
    disc = spinGroup;

    var defs = [
      { tex: texTick(512), r: 4.7, y: 0.000, k: 0.18, damp: 0.90, base: 1.00 },  // 0 刻度
      { tex: texShan(512), r: 3.9, y: 0.012, k: 0.15, damp: 0.89, base: 1.00 },  // 1 山
      { tex: texGua(512),  r: 3.0, y: 0.024, k: 0.13, damp: 0.88, base: 1.00 },  // 2 爻线
      { tex: texName(512), r: 2.1, y: 0.036, k: 0.11, damp: 0.87, base: 1.00 }   // 3 卦名
    ];

    defs.forEach(function (d) {
      var geo = new THREE.CircleGeometry(d.r, 96);
      var mat = new THREE.MeshBasicMaterial({
        map: d.tex, transparent: true, opacity: 0.92,
        depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });
      var m = new THREE.Mesh(geo, mat);
      m.position.y = d.y;
      disc.add(m);
      rings.push({
        mesh: m,
        rot: 0,
        drift: 0,          // 常态缓慢自转速度
        baseY: d.y,
        /* 补间：单向减速，不振荡 */
        tw: null
      });
    });

    /* 中心光 */
    var gc = mkCanvas(256), gx = gc.getContext('2d');
    var g = gx.createRadialGradient(128,128,0,128,128,128);
    g.addColorStop(0,'rgba(255,240,205,0.92)');
    g.addColorStop(0.24,'rgba(240,196,100,0.40)');
    g.addColorStop(0.58,'rgba(231,68,131,0.14)');
    g.addColorStop(1,'rgba(231,68,131,0)');
    gx.fillStyle=g; gx.fillRect(0,0,256,256);

    glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(gc), transparent: true, opacity: 0.30,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glowSprite.scale.set(4.6,4.6,1);
    disc.add(glowSprite);

    /* 天池：盘心的太极。
       罗盘中心的本来面目就是太极 —— 五行、八卦、二十四山都从这里派生。
       它比一根指针诚实：不承诺"指向"，只表示"这里是原点"。 */
    var taijiCanvas = mkCanvas(256);
    var tj = taijiCanvas.getContext('2d');
    var tcx = 128, tcy = 128, tr = 108;

    /* 外圈细线 */
    tj.strokeStyle = 'rgba(236,188,86,0.50)';
    tj.lineWidth = 2.4;
    tj.beginPath(); tj.arc(tcx, tcy, tr, 0, Math.PI*2); tj.stroke();

    /* 太极：一半实、一半空 */
    tj.fillStyle = 'rgba(236,188,86,0.30)';
    tj.beginPath();
    tj.arc(tcx, tcy, tr*0.90, -Math.PI/2, Math.PI/2);
    tj.arc(tcx, tcy + tr*0.45, tr*0.45, Math.PI/2, -Math.PI/2, true);
    tj.arc(tcx, tcy - tr*0.45, tr*0.45, Math.PI/2, -Math.PI/2);
    tj.closePath();
    tj.fill();

    /* 两个点：一明一暗 */
    tj.fillStyle = 'rgba(236,188,86,0.78)';
    tj.beginPath(); tj.arc(tcx, tcy - tr*0.45, tr*0.14, 0, Math.PI*2); tj.fill();
    tj.fillStyle = 'rgba(18,15,12,0.90)';
    tj.beginPath(); tj.arc(tcx, tcy + tr*0.45, tr*0.14, 0, Math.PI*2); tj.fill();

    /* 内圈细边，收住图形 */
    tj.strokeStyle = 'rgba(236,188,86,0.34)';
    tj.lineWidth = 1.4;
    tj.beginPath(); tj.arc(tcx, tcy, tr*0.90, 0, Math.PI*2); tj.stroke();

    taiji = new THREE.Mesh(
      new THREE.PlaneGeometry(1.30, 1.30),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(taijiCanvas),
        transparent: true,
        opacity: 0.66,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      })
    );
    taiji.position.y = 0.08;
    disc.add(taiji);

    /* 指针与轴心：落地页独立页盘心的样子。
       常态模块里不用（那里用太极），只在文档页出现。 */
    var ns = new THREE.Shape();
    ns.moveTo(0, 0.62); ns.lineTo(0.085, 0); ns.lineTo(0, -0.30); ns.lineTo(-0.085, 0); ns.closePath();
    needle = new THREE.Mesh(
      new THREE.ShapeGeometry(ns),
      new THREE.MeshBasicMaterial({
        color: GOLD, transparent: true, opacity: 0.46, side: THREE.DoubleSide
      })
    );
    needle.rotation.x = -Math.PI / 2;
    needle.position.y = 0.05;
    needle.visible = false;
    disc.add(needle);

    hub = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 20),
      new THREE.MeshBasicMaterial({ color: 0x040404 })
    );
    hub.rotation.x = -Math.PI / 2;
    hub.position.y = 0.06;
    hub.visible = false;
    disc.add(hub);

    /* 星尘：参数按落地页独立页对齐（2600 / 窄屏 1100，size .044，opacity .62）。
       之前模块页只有 900 颗，彩花明显比独立页稀，景深也出不来。
       现在全站一套，文档页不再单独建一层。 */
    var N = W < 768 ? 1100 : 2600;
    var pos = new Float32Array(N*3), col = new Float32Array(N*3);
    var c1 = new THREE.Color(GOLD), c2 = new THREE.Color(PINK), tmp = new THREE.Color();
    for (var k=0;k<N;k++){
      var r = 2 + Math.pow(Math.random(),0.6)*11;
      var th = Math.random()*Math.PI*2;
      var ph = Math.acos(2*Math.random()-1);
      pos[k*3]=r*Math.sin(ph)*Math.cos(th);
      pos[k*3+1]=r*Math.cos(ph)*0.55;
      pos[k*3+2]=r*Math.sin(ph)*Math.sin(th);
      tmp.copy(c1).lerp(c2, Math.random());
      col[k*3]=tmp.r; col[k*3+1]=tmp.g; col[k*3+2]=tmp.b;
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos,3));
    sg.setAttribute('color', new THREE.BufferAttribute(col,3));
    stars = new THREE.Points(sg, new THREE.PointsMaterial({
      size: 0.044, vertexColors: true, transparent: true, opacity: 0.62,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    }));
    scene.add(stars);
  }

  /* ---------- 模块位姿 ---------- */

  function layoutFor(name) {
    var L = {
      liuyao:   { px: 0.0,  py: -0.4, s: 1.25, rx: 0.00,  rz: 0.00, drift: [0.020, -0.014, 0.018, -0.022]  },
      bazi:     { px: 4.2,  py: -2.4, s: 2.40, rx: -0.48, rz: 0.70, drift: [0, 0, 0, 0]  },
      almanac:  { px: 0.0,  py: 1.7,  s: 1.60, rx: 0.34,  rz: 0.00, drift: [0.006, -0.005, 0.004, -0.004]  },
      space:    { px: -1.2, py: 0.3,  s: 1.35, rx: -0.30, rz: -0.18, drift: [0, 0, 0, 0]         },
      mingzhai: { px: 4.0,  py: 0.2,  s: 1.95, rx: -0.32, rz: 0.45, drift: [0, 0, 0, 0]  },
      hehun:    { px: 0.0,  py: 1.1,  s: 1.42, rx: -0.42, rz: 0.62, drift: [0, 0, 0, 0]   },
      xuankong: { px: 0.0,  py: 1.0,  s: 1.15, rx: 0.42,  rz: 0.00, drift: [0, 0, 0, 0]         },
      meihua:   { px: -4.0, py: -2.2, s: 2.20, rx: -0.55, rz: -0.75, drift: [0.020, -0.014, 0.018, -0.022]  },
    };
    /* 文档页（政策弹层）：参数直接对齐落地页独立页。
       落地页 camera 宽屏 (-2,10,6.4)、窄屏 (0,9.2,6.8)，group.scale 1.85，
       三环常转 dTick 0.035 / dShan -0.022 / dGua 0.030。 */
    L.doc = {
      px: 0.0, py: 0.0, s: 1.85, rx: 0.0, rz: 0.0,
      cam: window.innerWidth >= 900 ? [-2.0, 10.0, 6.4] : [0, 9.2, 6.8],
      drift: [0.035, -0.022, 0.030, 0.0]
    };

    return L[name] || L.liuyao;
  }

  /* ---------- 文档页外观 ----------
     产品端的盘是四环 + 盘心太极；落地页独立页是三环 + 指针轴心。
     进文档页时把这层差异抹平，退出时原样还原。 */
  var DOC_RING_SCALE = [4.5 / 4.7, 1.0, 2.6 / 3.0, 1.0];
  var DOC_RING_OPACITY = [0.46, 0.62, 0.55, 0.92];

  var STAR_SIZE = 0.044, STAR_OPACITY = 0.62;

  function setDocLook(on) {
    /* 文档页里版面更满，星点要保持可见：稍放大、稍提亮，退出还原 */
    if (stars) {
      stars.material.size = on ? 0.058 : STAR_SIZE;
      stars.material.opacity = on ? 0.78 : STAR_OPACITY;
      stars.material.needsUpdate = true;
    }
    /* 贴图：前三环换成落地页那套（刻度 120 条、字形比例一致），退出时换回 */
    if (on) buildDocMaps();
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i];
      /* 第四环（卦名）落地页独立页没有 —— 命名已经画在八卦环里了 */
      r.mesh.visible = !(on && i === 3);
      r.mesh.scale.setScalar(on ? DOC_RING_SCALE[i] : 1);
      r.mesh.material.opacity = on ? DOC_RING_OPACITY[i] : RING_OPACITY;
      if (i < 3) {
        if (on) {
          if (!docMapOwner[i]) docMapOwner[i] = r.mesh.material.map;
          r.mesh.material.map = docMaps[i];
        } else if (docMapOwner[i]) {
          r.mesh.material.map = docMapOwner[i];
          docMapOwner[i] = null;
        }
        r.mesh.material.needsUpdate = true;
      }
    }
    if (taiji) taiji.visible = !on;
    if (needle) needle.visible = on;
    if (hub) hub.visible = on;
    glowBase = on ? 0.26 : 0.30;
    if (glowSprite) glowSprite.scale.set(on ? 4.2 : 4.6, on ? 4.2 : 4.6, 1);
    /* 星尘只有一层（参数已按独立页对齐），文档页不再隐藏它 */
    /* 视角：落地页独立页是 46°（产品端模块用 48°） */
    if (camera) {
      camera.fov = on ? 46 : 48;
      camera.updateProjectionMatrix();
    }
  }

  function assemble(name) {
    var L = layoutFor(name);

    /* 方位类模块每次进入都重置基准，下次拖动从 0 开始算增量 */
    if (name === 'space' || name === 'xuankong' || name === 'mingzhai') {
      followTarget = 0;
      followYaw = 0;
      lastFollowDeg = 0;
    }

    pose.tpx = L.px; pose.tpy = L.py; pose.ts = L.s;
    pose.trx = L.rx || 0; pose.trz = L.rz || 0;

    /* 相机：模块没指定就用默认位 */
    var cam = L.cam || CAM_DEFAULT;
    pose.tCamX = cam[0]; pose.tCamY = cam[1]; pose.tCamZ = cam[2];

    for (var i = 0; i < rings.length; i++) {
      rings[i].drift = (L.drift && L.drift[i]) || 0;
    }
  }

  /* ---------- 环操作 ---------- */

  /* 给某个环排一个补间。
     deg 是"这次要转的量"。
     如果该环还有没走完的补间，就把增量累加到它的终点上 ——
     否则拖动时连续触发会把补间反复重置，永远走不完。 */
  function tweenRing(idx, deg, dur, ease) {
    var r = rings[idx];
    if (!r) return;
    var now = performance.now();

    var from, to;
    if (r.tw) {
      /* 从当前实际位置起步，终点在原目标上累加 */
      from = r.tw.value(now);
      to = r.tw.to + deg;
    } else {
      from = r.rot;
      to = r.rot + deg;
    }

    r.tw = {
      from: from,
      to: to,
      start: now,
      dur: dur || 780,
      ease: ease || EASE_OUT,
      value: function (t) {
        var p = (t - this.start) / this.dur;
        if (p >= 1) p = 1;
        return this.from + (this.to - this.from) * this.ease(p);
      }
    };
    r.rot = from;
  }

  /* 让指定的环各转 deg 弧度 —— 方向可正可负 */
  function spinRings(list) {
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (item == null) continue;
      if (item.i < 0 || item.i >= rings.length) continue;
      tweenRing(item.i, item.deg, item.dur || 760, EASE_OUT);
    }
  }

  /* 转盘锁定：快速转几圈，长时间减速咬合 */
  function spinLock(idx, turns, jitter) {
    if (!rings[idx]) return;
    var t = (turns || 3) * Math.PI * 2 + (Math.random() - 0.5) * (jitter || 0.6);
    tweenRing(idx, t, 1500, EASE_LOCK);
  }

  /* 方位输入：分环差值转。
     指针已经去掉，不需要"整盘对准某个读数"，
     也就不该整盘同角度转 —— 那样八个环看着像一块铁板。
     改成像其他模块那样各环不同倍率、不同方向地滚，
     有层次、有差值，读数的变化能看出来，但不假装在指示。 */
  var lastFollowDeg = 0;
  var _preDocMode = null;
  var _preDocOpacity = null;
  function setFollow(deg) {
    deg = deg || 0;
    var delta = (deg - lastFollowDeg) * Math.PI / 180;
    lastFollowDeg = deg;

    /* 各环倍率：外圈转最多，越往里越少，方向交替 */
    tweenRing(0, delta *  1.00, 900, EASE_OUT);
    tweenRing(1, delta * -0.65, 900, EASE_OUT);
    tweenRing(2, delta *  0.45, 900, EASE_OUT);
    tweenRing(3, delta * -0.32, 900, EASE_OUT);
  }

  /* ---------- 输入 ---------- */

  function bindPointer() {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      tx = (e.clientX/window.innerWidth - 0.5)*2;
      ty = (e.clientY/window.innerHeight - 0.5)*2;
    }, { passive: true });
    window.addEventListener('pointerleave', function(){ tx=0; ty=0; }, { passive: true });
  }

  function bindGyro() {
    function apply(b, g){
      if (b==null) b=0; if (g==null) g=0;
      var drifting = isDriftMode();
      if (!drifting) {
        tx = Math.max(-90,Math.min(90,g))/90;
        ty = Math.max(-90,Math.min(90,b-45))/90;
        /* 陀螺仪也驱动 follow（空间/玄空要用） */
        followTarget = (Math.max(-90,Math.min(90,g)) / 90) * Math.PI;
      }
      /* 注意：drift（沉浸层）时只是"背景不吃"，**广播必须照发**，
         否则卡片拿不到陀螺数据——之前我在上面写了 early return，把自己也掐了。 */
      /* 广播出去给别的模块（摇一摇卡片倾斜等）。
         别的模块不要改写 window.__onTilt —— 那是这里的入口，互相覆盖就"有的没有"。 */
      try {
        window.dispatchEvent(new CustomEvent('diting:tilt', { detail: { beta: b, gamma: g } }));
      } catch (e) {}
    }

    /* 原生壳：Android/Harmony 的传感器桥都会推 window.__onTilt(beta, gamma)。
       桥的实际方法名是 available()/start()/stop()（不是旧代码里的 startOrientation，
       那个名字从来不存在，所以 APK 里的陀螺倾斜一直是断的）。 */
    var bridge = window.AndroidSensor || window.HarmonySensor;
    /* 平滑参数：避免传感器原始噪声把背景盘抖起来 */
    var smB = null, smG = null;
    var warmAt = 0;
    function smoothApply(beta, gamma) {
      var now = Date.now();
      if (!warmAt) warmAt = now;
      var warming = (now - warmAt) < 1600;
      var a = warming ? 0.07 : 0.22;
      if (smB == null) { smB = beta; smG = gamma; }
      smB += (beta - smB) * a;
      smG += (gamma - smG) * a;
      if (warming) return;                       /* 预热期先不驱动，等读数稳 */
      if (Math.abs(beta - lastB) < 0.8 && Math.abs(gamma - lastG) < 0.8) return;
      lastB = beta; lastG = gamma;
      apply(smB, smG);
    }
    var lastB = 0, lastG = 0;
    if (bridge) {
      window.__onTilt = smoothApply;
      /* 罗盘模块（空间/玄空）会自己 start/stop 传感器，退出模块时会把传感器停掉。
         倾斜是全局效果，这里做一次"保活"：页面可见时每 3 秒确认传感器还开着，
         start() 在原生侧是幂等的（running 标记），重复调用不会重复注册。 */
      var keepAlive = function () {
        if (document.hidden) return;
        try { bridge.start(); } catch (e) {}
      };
      keepAlive();
      setInterval(keepAlive, 6000);
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) keepAlive();
      }, { passive: true });
    }

    /* 浏览器：标准事件；iOS Safari 13+ 必须在用户手势里申请权限 */
    var DOE = window.DeviceOrientationEvent;
    function listen() {
      window.addEventListener('deviceorientation', function(e){
        if (e.beta==null && e.gamma==null) return;
        smoothApply(e.beta, e.gamma);
      }, { passive: true });
    }
    if (!DOE) return;
    if (typeof DOE.requestPermission === 'function') {
      var ask = function () {
        DOE.requestPermission().then(function (st) {
          if (st === 'granted') listen();
        }).catch(function () {});
        window.removeEventListener('pointerdown', ask);
      };
      window.addEventListener('pointerdown', ask, { once: true, passive: true });
    } else {
      listen();
    }
  }

  /* ---------- 渲染 ---------- */

  /* 沉浸层里背景进入"自走"模式：不吃传感器，只按时间自己差值旋转 */
  function isDriftMode() {
    return !!(document.body && document.body.classList.contains('shake-open'));
  }

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    /* 摇一摇/分享等全屏浮层打开时冻结背景，把 GPU 让给浮层动画 */
    var bodyCls = (document.body && document.body.className) || '';
    if (bodyCls.indexOf('shake-open') >= 0 || bodyCls.indexOf('share-open') >= 0) { lastTs = 0; return; }
    if (!t0) t0 = ts;
    var t = (ts - t0)/1000;
    var dt = lastTs ? Math.min((ts-lastTs)/1000, 0.05) : 0.016;
    lastTs = ts;

    /* 位姿缓动 */
    /* 位姿缓动：位移大，所以给稍慢的系数，看得出"镜头推移" */
    var k = 0.032;
    pose.px += (pose.tpx - pose.px)*k;
    pose.py += (pose.tpy - pose.py)*k;
    pose.s  += (pose.ts  - pose.s )*k;
    pose.rx += (pose.trx - pose.rx)*k;
    pose.rz += (pose.trz - pose.rz)*k;

    var drift = isDriftMode();
    if (drift) {
      /* 背景自走：两条不同周期的正弦，视觉上是"盘自己在慢慢转"，与传感器无关 */
      cx += (Math.sin(t * 0.19) * 0.30 - cx) * 0.035;
      cy += (Math.cos(t * 0.13) * 0.16 - cy) * 0.035;
    } else {
      cx += (tx - cx)*0.045;
      cy += (ty - cy)*0.045;
    }
    /* 调试/自检用：外部可以观测背景是"自走"还是"跟手" */
    window.__bgDrift = { drift: drift, cx: Number(cx.toFixed(4)), cy: Number(cy.toFixed(4)) };

    /* 收放脉冲：切换途中盘会先缩进去一点，再随着落位展开 */
    var transMul = 1;
    if (trans.dur > 0) {
      var tp = (ts - trans.t0) / trans.dur;
      if (tp >= 1) { trans.dur = 0; }
      else {
        /* sin 曲线：0 → 1 → 0，取负号变成"收" */
        transMul = 1 - Math.sin(tp * Math.PI) * trans.amp;
      }
    }

    /* 相机缓动：不同模块/文档页有各自的机位 */
    if (camera) {
      var ck = 0.045;
      pose.camX += (pose.tCamX - pose.camX) * ck;
      pose.camY += (pose.tCamY - pose.camY) * ck;
      pose.camZ += (pose.tCamZ - pose.camZ) * ck;
      camera.position.set(pose.camX, pose.camY, pose.camZ);
      camera.lookAt(0, 0, 0);
    }

    /* 倾斜层：位置、缩放、俯仰、模块侧倾 */
    tiltGroup.position.set(pose.px, pose.py, 0);
    tiltGroup.scale.setScalar(pose.s * transMul);
    tiltGroup.rotation.x = -Math.PI/2 + pose.rx + cy*0.16;
    tiltGroup.rotation.z = pose.rz + (-cx*0.10);

    /* 自转层：方位跟随，绕盘面法线转 */
    spinGroup.rotation.z = 0;

    /* 方位已改为各环独立补间，这里不再需要 followYaw 缓动 */
    followYaw = 0;

    /* 每个环：贝塞尔补间 + 常态漂移
       补间是单向的，走到 to 就停住，不会回头。 */
    var nowMs = ts;
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i];

      if (r.tw) {
        var v = r.tw.value(nowMs);
        r.rot = v;
        if ((nowMs - r.tw.start) >= r.tw.dur) {
          r.rot = r.tw.to;
          r.tw = null;
        }
      }

      /* 常态缓慢自转 */
      r.rot += r.drift * dt;

      /* 各环自己转自己的（方位增量已由 setFollow 分发到 r.rot 上） */
      r.mesh.rotation.z = r.rot;
    }

    /* 指针固定不动，它是读数基准线 */
    if (taiji) taiji.rotation.z = t * 0.055;

    if (glowSprite) {
      glowSprite.material.opacity = glowBase + Math.sin(t*0.9)*0.02;
    }

    if (stars) stars.rotation.y = t*0.012;

    renderer.render(scene, camera);
  }

  function start(){ if (running || reduced) return; running=true; lastTs=0; raf=requestAnimationFrame(frame); }
  function stop(){ running=false; if (raf){ cancelAnimationFrame(raf); raf=null; } }

  /* ---------- 对外 ---------- */

  function setMode(name){
    mode = name;
    assemble(name);

    /* 切模块时环的自转归零 —— 否则上一个模块累积的 drift 和触发转动会残留，
       方位读数就永远差一截，指针指不到正确的位置。 */
    for (var i = 0; i < rings.length; i++) {
      rings[i].tw = null;
      rings[i].rot = 0;
    }

    /* 方位类模块每次进入都从正北开始 */
    if (name === 'space' || name === 'xuankong' || name === 'mingzhai') {
      followTarget = 0;
      followYaw = 0;
    }

    /* 每次切模块都给一次收放脉冲 */
    trans.t0 = performance.now();
    trans.dur = 1100;
    trans.amp = 0.16;
  }

  window.BgLayer = {
    setMode: setMode,
    /* 让指定环各转 deg 度（弧度），带惯性 */
    spin: spinRings,
    /* 转盘锁定：某个环快速转几圈后慢慢停 */
    spinLock: spinLock,
    /* 跟随角度 */
    setFollow: setFollow,
    setOpacity: function(v){ if (canvas) canvas.style.opacity = String(Math.max(0, Math.min(1, v))); },
    /* 文档页（政策弹层）进出。
       盘的不透明度跟着落地页独立页走：桌面 .9；窄屏从 .42 一路抬到 .60（弹层里盘要看得见）。 */
    enterDoc: function(){
      if (mode && mode !== 'doc') _preDocMode = mode;
      if (canvas) {
        _preDocOpacity = canvas.style.opacity;
        canvas.style.opacity = (window.innerWidth < 768 ? '.78' : '.95');
      }
      setDocLook(true);
      setMode('doc');
    },
    exitDoc: function(){
      if (canvas && _preDocOpacity != null) canvas.style.opacity = _preDocOpacity;
      _preDocOpacity = null;
      setDocLook(false);
      if (_preDocMode) { setMode(_preDocMode); _preDocMode = null; }
    },
    /* 调试：读每个环的角度与补间状态，用来验证缓动曲线形状 */
    /* 读当前位姿与相机，用来和落地页独立页对比 */
    pose: function(){
      return {
        mode: mode,
        cam: [Math.round(pose.camX * 100) / 100, Math.round(pose.camY * 100) / 100, Math.round(pose.camZ * 100) / 100],
        targetCam: [pose.tCamX, pose.tCamY, pose.tCamZ],
        scale: Math.round(pose.s * 1000) / 1000,
        targetScale: pose.ts,
        rx: Math.round(pose.rx * 1000) / 1000,
        rz: Math.round(pose.rz * 1000) / 1000,
        fov: camera ? camera.fov : null,
        ringRadii: rings.map(function (r) {
          return r.mesh.geometry.parameters.radius || null;
        }),
        ringOpacity: rings.map(function (r) { return r.mesh.material.opacity; }),
        canvasOpacity: canvas ? canvas.style.opacity : null
      };
    },
    debug: function(){
      return rings.map(function(r){
        return {
          rot: Math.round((r.rot + followYaw) * 1000) / 1000,
          /* 实际 mesh 上的旋转，验证赋值真的生效了 */
          meshRot: Math.round(r.mesh.rotation.z * 1000) / 1000,
          meshRotDeg: Math.round(r.mesh.rotation.z * 180 / Math.PI * 10) / 10,
          meshVisible: r.mesh.visible,
          meshParentType: r.mesh.parent ? r.mesh.parent.type : null,
          own: Math.round(r.rot * 1000) / 1000,
          follow: Math.round(followYaw * 1000) / 1000,
          degrees: Math.round((r.rot + followYaw) * 180 / Math.PI * 10) / 10,
          followDeg: Math.round(followYaw * 180 / Math.PI * 10) / 10,
          taijiDeg: taiji ? Math.round(taiji.rotation.z * 180 / Math.PI * 10) / 10 : null,
          tweening: !!r.tw
        };
      });
    },
    pause: stop,
    resume: start,
    /* 兼容旧调用 */
    act: function(name, opts){
      if (name === 'switch') return;                 // 切模块不再震动
      if (name === 'shake') { spinRings([{i:0,deg:1.2},{i:1,deg:-1.0},{i:2,deg:0.9},{i:3,deg:-0.8}]); }
      if (name === 'result') { spinRings([{i:0,deg:0.5},{i:1,deg:0.4},{i:2,deg:0.35},{i:3,deg:0.3}]); }
    }
  };

  /* ---------- 初始化 ---------- */

  function init() {
    if (document.getElementById('bg3d')) return;
    W = window.innerWidth; H = window.innerHeight;

    canvas = document.createElement('canvas');
    canvas.id = 'bg3d';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;' +
      'opacity:' + (W < 768 ? '.70' : '.95') + ';' +
      'transition:opacity 1.2s cubic-bezier(.32,.72,0,1)';
    document.body.insertBefore(canvas, document.body.firstChild);

    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { reduced = false; }

    buildScene();
    bindPointer();
    bindGyro();

    var initMode = 'liuyao';
    var onItem = document.querySelector('.nav-item.on');
    if (onItem) {
      var tmap = { '六爻':'liuyao','八字':'bazi','黄历':'almanac','空间':'space',
                   '命宅':'mingzhai','合婚':'hehun','玄空':'xuankong','梅花':'meihua' };
      var tt = (onItem.textContent || '').trim();
      if (tmap[tt]) initMode = tmap[tt];
    }

    var L = layoutFor(initMode);
    pose.px = L.px; pose.py = L.py; pose.s = L.s;
    pose.rx = L.rx || 0; pose.rz = L.rz || 0;
    assemble(initMode);

    if (reduced) renderer.render(scene, camera); else start();

    document.addEventListener('visibilitychange', function(){ if (document.hidden) stop(); else start(); });

    /* 文档页：滚动驱动 */
    if (/privacy|terms|legal/.test(location.pathname)) {
      window.addEventListener('scroll', function () {
        var y = window.scrollY || document.documentElement.scrollTop || 0;
        if (tiltGroup) {
          tiltGroup.rotation.z = pose.rz - y * 0.0012;
          tiltGroup.position.y = pose.py - y * 0.0006;
        }
      }, { passive: true });
    }

    var rt = null;
    window.addEventListener('resize', function(){
      clearTimeout(rt);
      rt = setTimeout(function(){
        W = window.innerWidth; H = window.innerHeight;
        /* 文档页有自己的不透明度，别被模块态的值盖掉 */
        canvas.style.opacity = (mode === 'doc')
          ? (W < 768 ? '.78' : '.95')
          : (W < 768 ? '.70' : '.95');
        buildScene();
        if (reduced) renderer.render(scene, camera);
      }, 240);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
