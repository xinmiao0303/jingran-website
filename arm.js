import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

const $ = (i) => document.getElementById(i);
const canvas = $('armc');
if (canvas) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { window.__armErr && window.__armErr('当前浏览器未开启 WebGL，无法显示三维机械臂'); throw e; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0a0f1c, 14, 26);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(6.2, 4.6, 7.4);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0.6, 1.5, 0.4);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 5;
  controls.maxDistance = 16;
  controls.minPolarAngle = 0.15;               // 几乎可以从正上方俯视
  controls.maxPolarAngle = Math.PI / 2 - 0.03; // 最低到贴地平视
  controls.rotateSpeed = 0.8;
  controls.update();
  const home = { pos: camera.position.clone(), tgt: controls.target.clone() };
  canvas.addEventListener('dblclick', () => { camera.position.copy(home.pos); controls.target.copy(home.tgt); });

  // lights
  scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x0b1020, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 9, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x22d3ee, 1.2);
  rim.position.set(-6, 4, -5);
  scene.add(rim);

  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x0d1428, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(18, 36, 0x2f4f9a, 0x1a2747);
  grid.material.transparent = true; grid.material.opacity = 0.55; grid.position.y = 0.002; scene.add(grid);

  // materials
  const M = {
    body: new THREE.MeshStandardMaterial({ color: 0xe8edf5, roughness: 0.38, metalness: 0.15 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x232b3d, roughness: 0.5, metalness: 0.55 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8a96ad, roughness: 0.3, metalness: 0.8 }),
    cyan: new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, emissiveIntensity: 0.6, roughness: 0.3 }),
    work: new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.4, metalness: 0.2 }),
    table: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 }),
  };
  const upperMat = M.body.clone();
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const cylY = (r1, r2, h, seg, mat) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
  const cylZ = (r, h, seg, mat) => { const m = cylY(r, r, h, seg, mat); m.rotation.x = Math.PI / 2; return m; };
  const rbox = (w, h, d, mat) => mesh(new THREE.BoxGeometry(w, h, d), mat);

  // robot hierarchy (arm plane = local XY, joints rotate around local Z)
  const L1 = 1.25, L2 = 1.7, L3 = 1.45;
  const robot = new THREE.Group(); scene.add(robot);
  const base = cylY(0.95, 1.0, 0.16, 48, M.dark); base.position.y = 0.08; robot.add(base);
  const ring = cylY(0.82, 0.82, 0.05, 48, M.cyan); ring.position.y = 0.185; robot.add(ring);

  const turret = new THREE.Group(); turret.position.y = 0.21; robot.add(turret);
  const tBody = cylY(0.5, 0.58, 0.5, 40, M.body); tBody.position.y = 0.25; turret.add(tBody);
  const tCap = cylY(0.46, 0.5, 0.08, 40, M.dark); tCap.position.y = 0.54; turret.add(tCap);
  const column = rbox(0.56, L1 - 0.58, 0.62, M.body); column.position.set(-0.1, 0.58 + (L1 - 0.79) / 2, 0); turret.add(column);

  const shoulder = new THREE.Group(); shoulder.position.set(0, L1 - 0.21, 0); turret.add(shoulder);
  const sHouse = cylZ(0.34, 0.84, 40, M.dark); shoulder.add(sHouse);
  [0.44, -0.44].forEach((z) => { const c = cylZ(0.25, 0.05, 40, M.cyan); c.position.z = z; shoulder.add(c); });
  const motor = cylZ(0.2, 0.36, 32, M.steel); motor.position.z = -0.62; shoulder.add(motor);

  const upper = new THREE.Group(); upper.position.z = 0.16; shoulder.add(upper);
  const uLink = rbox(L2, 0.34, 0.3, upperMat); uLink.position.x = L2 / 2; upper.add(uLink);
  const uTail = rbox(0.42, 0.4, 0.34, M.steel); uTail.position.x = -0.24; upper.add(uTail);

  const elbow = new THREE.Group(); elbow.position.x = L2; upper.add(elbow);
  const eHouse = cylZ(0.25, 0.56, 36, M.dark); eHouse.position.z = 0.12; elbow.add(eHouse);
  const eCap = cylZ(0.18, 0.05, 36, M.cyan); eCap.position.z = 0.42; elbow.add(eCap);

  const fore = new THREE.Group(); fore.position.z = -0.12; elbow.add(fore);
  const fMotor = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.42, 32), M.steel); fMotor.rotation.z = Math.PI / 2; fMotor.position.x = -0.12; fore.add(fMotor);
  const fLink = mesh(new THREE.CylinderGeometry(0.13, 0.16, L3 - 0.3, 32), M.body); fLink.rotation.z = -Math.PI / 2; fLink.position.x = (L3 - 0.3) / 2 + 0.05; fore.add(fLink);
  const wrist = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 32), M.dark); wrist.rotation.z = Math.PI / 2; wrist.position.x = L3 - 0.13; fore.add(wrist);
  const flange = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 32), M.cyan); flange.rotation.z = Math.PI / 2; flange.position.x = L3 + 0.03; fore.add(flange);
  const tool = new THREE.Group(); tool.position.x = L3 + 0.06; fore.add(tool);
  const palm = rbox(0.1, 0.42, 0.16, M.dark); palm.position.x = 0.05; tool.add(palm);
  const f1 = rbox(0.32, 0.06, 0.1, M.steel), f2 = f1.clone(); tool.add(f1, f2);
  const tip = new THREE.Object3D(); tip.position.x = 0.36; tool.add(tip);

  // workcell
  const table = rbox(1.2, 0.6, 1.2, M.table); table.position.set(2.2, 0.3, 1.6); scene.add(table);
  const top = rbox(1.32, 0.06, 1.32, M.dark); top.position.set(2.2, 0.63, 1.6); scene.add(top);
  const part = rbox(0.38, 0.38, 0.38, M.work); part.position.set(2.2, 0.85, 1.6); scene.add(part);
  // reach ring
  const reach = new THREE.Mesh(new THREE.RingGeometry(L2 + L3 - 0.02, L2 + L3 + 0.02, 96), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.35 }));
  reach.rotation.x = -Math.PI / 2; reach.position.y = 0.01; scene.add(reach);

  // trail
  const TN = 140, tPos = new Float32Array(TN * 3), tCol = new Float32Array(TN * 3);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  const trail = new THREE.Line(tGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  trail.frustumCulled = false; scene.add(trail);
  let tCount = 0;
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshBasicMaterial({ color: 0x5ee6ff }));
  scene.add(glow);
  const alarmRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 64), new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true }));
  alarmRing.visible = false; shoulder.add(alarmRing);

  // UI
  const j1 = $('j1'), j2 = $('j2'), j3 = $('j3');
  let auto = false, fault = false, temp = 34, grip = 0.6, T = 0;
  const cur = [+j1.value, +j2.value, +j3.value];
  [j1, j2, j3].forEach((s) => s.addEventListener('input', () => { if (auto) { auto = false; $('auto').classList.remove('on'); $('auto').textContent = '自动演示'; } }));
  $('auto').onclick = function () { auto = !auto; this.classList.toggle('on', auto); this.textContent = auto ? '停止演示' : '自动演示'; };
  $('fault').onclick = function () { fault = !fault; this.classList.toggle('on', fault); this.textContent = fault ? '解除故障' : '模拟故障'; $('aa').classList.toggle('show', fault); };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
  }
  let visible = true;
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(canvas);

  const v = new THREE.Vector3(), clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05); T += dt;
    resize();
    if (auto) {
      j1.value = Math.round(Math.sin(T * 0.5) * 110);
      j2.value = Math.round(48 + Math.sin(T * 0.8) * 28);
      j3.value = Math.round(-75 + Math.sin(T * 1.15) * 40);
      grip = 0.5 + 0.5 * Math.sin(T * 1.6);
    }
    const tgt = [+j1.value, +j2.value, +j3.value];
    const k = fault ? 0.03 : 0.14;
    for (let i = 0; i < 3; i++) cur[i] += (tgt[i] - cur[i]) * k;
    $('v1').textContent = tgt[0] + '°'; $('v2').textContent = tgt[1] + '°'; $('v3').textContent = tgt[2] + '°';
    const d2r = Math.PI / 180;
    turret.rotation.y = -cur[0] * d2r;
    upper.rotation.z = cur[1] * d2r;
    fore.parent.rotation.z = cur[2] * d2r; // elbow
    const g = 0.07 + grip * 0.1; f1.position.set(0.21, g, 0); f2.position.set(0.21, -g, 0);

    const pulse = 0.5 + 0.5 * Math.sin(T * 8);
    upperMat.color.set(0xe8edf5); upperMat.emissive.setRGB(fault ? 0.55 * pulse + 0.2 : 0, 0, 0);
    if (fault) upperMat.color.lerp(new THREE.Color(0xef4444), 0.45);
    alarmRing.visible = fault; alarmRing.scale.setScalar(1 + pulse * 0.5); alarmRing.material.opacity = 1 - pulse * 0.7;

    tip.getWorldPosition(v);
    glow.position.copy(v);
    if (tCount < TN) tCount++; else { tPos.copyWithin(0, 3); }
    const idx = (tCount - 1) * 3; tPos[idx] = v.x; tPos[idx + 1] = v.y; tPos[idx + 2] = v.z;
    for (let i = 0; i < tCount; i++) { const a = i / tCount; tCol[i * 3] = 0.37 * a; tCol[i * 3 + 1] = 0.9 * a; tCol[i * 3 + 2] = 1.0 * a; }
    tGeo.setDrawRange(0, tCount); tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;

    const a2 = cur[1] * d2r, b = (cur[1] + cur[2]) * d2r;
    const reachH = Math.abs(L2 * Math.cos(a2) + L3 * Math.cos(b));
    let load = Math.round(15 + reachH / (L2 + L3) * 72); if (fault) load = 118;
    temp += ((fault ? 84 : 30 + load * 0.2) - temp) * 0.015;
    $('ex').textContent = Math.round(v.x * 400) + ' / ' + Math.round(v.z * 400);
    $('ey').textContent = Math.round(v.y * 400) + ' mm';
    const ld = $('ld'); ld.textContent = load + '%'; ld.style.color = load > 100 ? '#f87171' : (load > 75 ? '#fbbf24' : '');
    const te = $('tp'); te.textContent = temp.toFixed(1) + '℃'; te.style.color = temp > 60 ? '#f87171' : '';

    controls.update();
    renderer.render(scene, camera);
  }
  frame();
}
