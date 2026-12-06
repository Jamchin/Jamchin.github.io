// HONG MK1 base-bearing iterations viewer. Built to assets/hongmk1/cad/bearings.bundle.js by build-mk1.mjs.
// Same frame as Onshape: Z up (the bearing axis).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.querySelector('[data-bearings]');
if (root) init(root).catch(err => { console.error(err); const s = root.querySelector('[data-status]'); if (s) s.textContent = 'The 3D view could not load.'; });

async function init(root) {
  const base = root.dataset.base || 'assets/hongmk1/cad/';
  const $ = s => root.querySelector(s);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let meta, buf;
  if (location.protocol === 'file:') {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + 'bearings-data.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
    meta = window.BEARINGS_DATA.meta; buf = Uint8Array.from(atob(window.BEARINGS_DATA.bin), c => c.charCodeAt(0)).buffer; window.BEARINGS_DATA = null;
  } else {
    [meta, buf] = await Promise.all([fetch(base + 'bearings.json').then(r => r.json()), fetch(base + 'bearings.bin').then(r => r.arrayBuffer())]);
  }
  const positions = new Float32Array(buf, 0, meta.vertexCount * 3);
  const normals = new Int8Array(buf, meta.normalOffset, meta.vertexCount * 3);
  const indices = new Uint32Array(buf, meta.indexOffset);

  const canvas = $('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-200, -300, 400); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 2000);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.1; controls.autoRotateSpeed = 2;
  controls.autoRotate = !reduce;

  // One group per iteration. Each part is positioned by its own centre so it can be exploded along Z.
  const models = meta.models.map(m => {
    const group = new THREE.Group(); group.visible = false; scene.add(group);
    const meshes = m.parts.map(p => {
      let lo = Infinity, hi = -1;
      for (let k = p.idxStart; k < p.idxStart + p.idxCount; k++) { const v = indices[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(lo * 3, (hi + 1) * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(normals.subarray(lo * 3, (hi + 1) * 3), v => v / 127), 3));
      const idx = new Uint32Array(p.idxCount); for (let k = 0; k < p.idxCount; k++) idx[k] = indices[p.idxStart + k] - lo;
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const isBall = p.role === 'ball';
      const mat = new THREE.MeshStandardMaterial({ color: isBall ? 0xe0a23a : new THREE.Color(...p.color), metalness: isBall ? 0.7 : 0.1, roughness: isBall ? 0.3 : 0.5, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat); mesh.userData.role = p.role; group.add(mesh); return mesh;
    });
    return { ...m, group, meshes, radius: Math.hypot(...m.stats.size) / 2 };
  });

  const state = { i: +(root.dataset.start || 3), explode: 0, xray: false };
  // Explode: rings and cage separate along the bearing axis, as in a bearing exploded view.
  const LIFT = { outer: -1, ball: 0, cage: 0.55, inner: 1.15, other: 0 };
  const tabs = [...root.querySelectorAll('[data-iter]')];
  let needs = true, visible = true, tween = null;
  function frameCamera(model, instant) {
    const d = model.radius * 3.4;
    const to = new THREE.Vector3(-0.8, -1, 0.9).normalize().multiplyScalar(d);
    if (instant || reduce) { camera.position.copy(to); controls.target.set(0, 0, model.stats.height / 2); controls.update(); }
    else tween = { from: camera.position.clone(), to, t: 0, target: new THREE.Vector3(0, 0, model.stats.height / 2), tfrom: controls.target.clone() };
  }
  function apply() {
    models.forEach((m, k) => {
      m.group.visible = k === state.i;
      if (k !== state.i) return;
      const lift = state.explode * m.radius * 0.5;
      m.meshes.forEach(mesh => {
        mesh.position.z = (LIFT[mesh.userData.role] ?? 0) * lift;
        mesh.material.transparent = state.xray; mesh.material.opacity = state.xray ? 0.3 : 1; mesh.material.depthWrite = !state.xray;
      });
    });
    tabs.forEach((t, k) => { t.setAttribute('aria-pressed', String(k === state.i)); });
    const s = models[state.i].stats, set = (key, v) => { const el = $(`[data-spec="${key}"]`); if (el) el.textContent = v; };
    set('name', models[state.i].name);
    set('balls', s.balls + ' × Ø' + s.ballDia);
    set('inner', 'Ø' + s.innerDia);
    set('outer', s.outerWidth + ' × ' + s.outerDepth);
    set('height', s.height + ' mm');
    set('cage', s.cagePieces ? s.cagePieces + '-piece cage, Ø' + s.cageDia : 'None');
    root.querySelectorAll('[data-note]').forEach(n => { n.hidden = +n.dataset.note !== state.i; });
    needs = true;
  }
  function select(i, instant) { state.i = i; frameCamera(models[i], instant); apply(); }
  tabs.forEach((t, k) => t.addEventListener('click', () => select(k)));
  $('[data-explode]').addEventListener('input', e => { state.explode = +e.target.value / 100; apply(); });
  const xr = $('[data-xray]'); xr.addEventListener('click', () => { state.xray = !state.xray; xr.setAttribute('aria-pressed', String(state.xray)); apply(); });
  const rot = $('[data-rotate]');
  const setAuto = v => { controls.autoRotate = v; rot.setAttribute('aria-pressed', String(v)); needs = true; };
  rot.addEventListener('click', () => setAuto(!controls.autoRotate)); setAuto(controls.autoRotate);
  controls.addEventListener('start', () => { setAuto(false); tween = null; });
  controls.addEventListener('change', () => { needs = true; });
  root.querySelectorAll('[data-bview]').forEach(b => b.addEventListener('click', () => {
    setAuto(false);
    const m = models[state.i], d = m.radius * 3.4, v = { iso: [-0.8, -1, 0.9], top: [0, -0.0005, 1], side: [-1, 0, 0.08] }[b.dataset.bview];
    tween = { from: camera.position.clone(), to: new THREE.Vector3(...v).normalize().multiplyScalar(d), t: 0, target: controls.target.clone(), tfrom: controls.target.clone() };
  }));

  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) needs = true; }).observe(canvas);
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true; }
  new ResizeObserver(resize).observe(canvas);
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.5);
      const e = 1 - Math.pow(1 - tween.t, 3);
      const a = tween.from.clone().normalize(), b = tween.to.clone().normalize();
      const dir = a.dot(b) < -0.999 ? a.clone().lerp(b, e).normalize() : a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), e));
      const len = tween.from.length() + (tween.to.length() - tween.from.length()) * e;
      controls.target.lerpVectors(tween.tfrom, tween.target, e);
      camera.position.copy(controls.target).add(dir.multiplyScalar(len));
      if (tween.t >= 1) tween = null; needs = true;
    }
    if (controls.update() || controls.autoRotate) needs = true;
    if (needs) { renderer.render(scene, camera); needs = false; }
  }
  select(state.i, true); resize(); requestAnimationFrame(frame);
  root.dataset.ready = 'true';
}
