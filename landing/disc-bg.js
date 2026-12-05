/* ============================================================
   罗经 · 背景罗盘（独立页共用）
   ------------------------------------------------------------
   与落地页同一套盘：Canvas 画纹理，贴到 3D 平面上。
   独立页把它当成纯背景，不做滚动驱动、不抢阅读。
   ============================================================ */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const GOLD = 0xecbc56;
const PINK = 0xe74483;

const SHAN = ['子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬'];
const GUA = ['乾','坎','艮','震','巽','离','坤','兑'];
const TR = [[1,1,1],[0,1,0],[0,0,1],[1,0,0],[0,1,1],[1,0,1],[0,0,0],[1,1,0]];

function mkCanvas(s) {
  const c = document.createElement('canvas');
  c.width = c.height = s;
  return c;
}

/* ---------- 二十四山 ---------- */
function textureShan(size) {
  const c = mkCanvas(size), x = c.getContext('2d');
  const cx = size / 2, cy = size / 2, R = size * 0.46;

  x.strokeStyle = 'rgba(236,188,86,0.32)';
  x.lineWidth = size * 0.0016;
  x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(cx, cy, R * 0.90, 0, Math.PI * 2); x.stroke();

  x.font = (size * 0.040) + 'px serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const major = i % 6 === 0;

    x.strokeStyle = major ? 'rgba(236,188,86,0.50)' : 'rgba(236,188,86,0.20)';
    x.lineWidth = major ? size * 0.0024 : size * 0.0012;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * R * 0.90, cy + Math.sin(a) * R * 0.90);
    const r2 = major ? 0.76 : 0.82;
    x.lineTo(cx + Math.cos(a) * R * r2, cy + Math.sin(a) * R * r2);
    x.stroke();

    x.save();
    x.translate(cx + Math.cos(a) * R * 0.68, cy + Math.sin(a) * R * 0.68);
    x.rotate(a + Math.PI / 2);
    x.fillStyle = major ? 'rgba(236,188,86,0.78)' : 'rgba(236,188,86,0.42)';
    x.fillText(SHAN[i], 0, 0);
    x.restore();
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/* ---------- 八卦 ---------- */
function textureGua(size) {
  const c = mkCanvas(size), x = c.getContext('2d');
  const cx = size / 2, cy = size / 2, R = size * 0.455;

  x.strokeStyle = 'rgba(236,188,86,0.24)';
  x.lineWidth = size * 0.0014;
  x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(cx, cy, R * 0.86, 0, Math.PI * 2); x.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = R * 0.70;

    x.save();
    x.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    x.rotate(a + Math.PI / 2);

    const w = size * 0.085, gap = size * 0.014, h = size * 0.009;
    TR[i].forEach(function (yang, k) {
      const y = (k - 1) * (h + gap) * 1.9;
      x.fillStyle = 'rgba(236,188,86,0.62)';
      if (yang) x.fillRect(-w / 2, y, w, h);
      else {
        x.fillRect(-w / 2, y, w * 0.40, h);
        x.fillRect(w * 0.10, y, w * 0.40, h);
      }
    });

    x.rotate(-(a + Math.PI / 2));
    x.font = (size * 0.030) + 'px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(240,90,150,0.78)';
    x.fillText(GUA[i], 0, -size * 0.085);
    x.restore();
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/* ---------- 细刻度 ---------- */
function textureTicks(size) {
  const c = mkCanvas(size), x = c.getContext('2d');
  const cx = size / 2, cy = size / 2, R = size * 0.47;

  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const major = i % 10 === 0, mid = i % 5 === 0;
    const len = major ? 0.075 : mid ? 0.045 : 0.022;
    x.strokeStyle = major ? 'rgba(236,188,86,0.46)' : mid ? 'rgba(236,188,86,0.24)' : 'rgba(236,188,86,0.11)';
    x.lineWidth = major ? size * 0.002 : size * 0.001;
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    x.lineTo(cx + Math.cos(a) * R * (1 - len), cy + Math.sin(a) * R * (1 - len));
    x.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/* ---------- 中心光 ---------- */
function glowTex() {
  const c = mkCanvas(256), x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,240,205,0.92)');
  g.addColorStop(0.2, 'rgba(240,196,100,0.46)');
  g.addColorStop(0.5, 'rgba(231,68,131,0.16)');
  g.addColorStop(1, 'rgba(231,68,131,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/* ---------- 启动 ---------- */
function boot() {
  const cv = document.createElement('canvas');
  cv.id = 'bgGl';
  document.body.insertBefore(cv, document.body.firstChild);

  const renderer = new THREE.WebGLRenderer({
    canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 200);

  const group = new THREE.Group();
  scene.add(group);

  function makeDisc(tex, radius, y, opacity) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: opacity,
      depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    group.add(m);
    return m;
  }

  const dShan = makeDisc(textureShan(1024), 3.9, 0, 0.40);
  const dGua  = makeDisc(textureGua(1024),  2.6, 0.03, 0.36);
  const dTick = makeDisc(textureTicks(1024), 4.5, -0.02, 0.30);

  const glowMat = new THREE.SpriteMaterial({
    map: glowTex(), transparent: true, opacity: 0.26,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(4.2, 4.2, 1);
  scene.add(glow);

  /* 星尘：金粉两色粒子，落地页同款 */
  const N = window.innerWidth < 768 ? 1100 : 2600;
  const posArr = new Float32Array(N * 3);
  const colArr = new Float32Array(N * 3);
  const c1 = new THREE.Color(GOLD), c2 = new THREE.Color(PINK), tmpC = new THREE.Color();

  for (let i = 0; i < N; i++) {
    const r = 2 + Math.pow(Math.random(), 0.6) * 11;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    posArr[i*3]   = r * Math.sin(ph) * Math.cos(th);
    posArr[i*3+1] = r * Math.cos(ph) * 0.55;
    posArr[i*3+2] = r * Math.sin(ph) * Math.sin(th);
    tmpC.copy(c1).lerp(c2, Math.random());
    colArr[i*3] = tmpC.r; colArr[i*3+1] = tmpC.g; colArr[i*3+2] = tmpC.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.044, vertexColors: true, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  /* 指针 */
  const ns = new THREE.Shape();
  ns.moveTo(0, 0.62); ns.lineTo(0.085, 0); ns.lineTo(0, -0.30); ns.lineTo(-0.085, 0); ns.closePath();
  const needleMat = new THREE.MeshBasicMaterial({
    color: GOLD, transparent: true, opacity: 0.46, side: THREE.DoubleSide
  });
  const needle = new THREE.Mesh(new THREE.ShapeGeometry(ns), needleMat);
  needle.rotation.x = -Math.PI / 2;
  needle.position.y = 0.05;
  group.add(needle);

  const hub = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 20),
    new THREE.MeshBasicMaterial({ color: 0x040404 })
  );
  hub.rotation.x = -Math.PI / 2;
  hub.position.y = 0.06;
  group.add(hub);

  /* 相机：铺满背景，偏左避开正文 */
  const wide = window.innerWidth >= 900;
  camera.position.set(wide ? -2.0 : 0, wide ? 10.0 : 9.2, wide ? 6.4 : 6.8);
  camera.lookAt(camera.position.x, 0, 0);

  /* 鼠标轻微倾斜（幅度比落地页小） */
  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', function (e) {
    tx = (e.clientX / window.innerWidth - 0.5) * 2;
    ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  const clock = new THREE.Clock();

  function tick() {
    requestAnimationFrame(tick);
    const t = clock.getElapsedTime();

    cx += (tx - cx) * 0.04;
    cy += (ty - cy) * 0.04;

    group.rotation.x = cy * 0.12;
    group.rotation.z = -cx * 0.07;

    stars.rotation.y = t * 0.012;
    dTick.rotation.z = t * 0.035;
    dShan.rotation.z = -t * 0.022;
    dGua.rotation.z = t * 0.030;

    renderer.render(scene, camera);
  }
  tick();

  let rt = null;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      const w = window.innerWidth >= 900;
      camera.position.set(w ? -2.0 : 0, w ? 10.0 : 9.2, w ? 6.4 : 6.8);
      camera.lookAt(camera.position.x, 0, 0);
    }, 180);
  });
}

/* 让出一帧再启动，避免和首屏文字抢渲染 */
if (document.readyState === 'complete') {
  setTimeout(boot, 60);
} else {
  window.addEventListener('load', function () { setTimeout(boot, 60); });
}
