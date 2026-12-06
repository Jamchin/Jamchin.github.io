// HONG MK1 interactive CAD viewer. Built to assets/hongmk1/cad/viewer.bundle.js by build-mk1.mjs.
// Frame matches Onshape: Z up, X right and Y away from you in the Front view.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.querySelector('[data-mk1]');
if (root) init(root).catch(err => { console.error(err); setStatus(root, 'The 3D view could not load. The write-up below still works.', true); });

function setStatus(root, text, error) {
  const el = root.querySelector('[data-status]');
  if (el) { el.textContent = text; el.dataset.error = error ? 'true' : 'false'; }
}

// Onshape standard views as camera directions (from the target toward the camera).
const VIEWS = {
  iso: [-1, -1, 1],      // Front + Left + Top, as in Onshape's isometric
  front: [0, -1, 0],
  back: [0, 1, 0],
  side: [-1, 0, 0],      // "Left"
  right: [1, 0, 0],
  top: [0, -0.0005, 1],  // tiny offset keeps screen-up = +Y
  bottom: [0, -0.0005, -1],
};

async function init(root) {
  const base = root.dataset.base || 'assets/hongmk1/cad/';
  const canvas = root.querySelector('canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setStatus(root, 'Loading model…');
  let meta, buf;
  if (location.protocol === 'file:') {
    // A double-clicked page can't fetch() local files, so read the same data from a script tag instead.
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = base + 'mk1-data.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
    const d = window.MK1_DATA; meta = d.meta;
    buf = Uint8Array.from(atob(d.bin), c => c.charCodeAt(0)).buffer; window.MK1_DATA = null;
  } else {
    [meta, buf] = await Promise.all([fetch(base + 'mk1.json').then(r => r.json()), fetch(base + 'mk1.bin').then(r => r.arrayBuffer())]);
  }
  const positions = new Float32Array(buf, 0, meta.vertexCount * 3);
  const normals = new Int8Array(buf, meta.normalOffset, meta.vertexCount * 3);
  const indices = new Uint32Array(buf, meta.indexOffset);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-250, -400, 450); scene.add(key);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
  camera.up.set(0, 0, 1); // Z up, set before the controls are created
  const controls = new OrbitControls(camera, canvas); // turntable orbit around Z, so "up" stays up
  controls.enableDamping = true; controls.dampingFactor = 0.1; controls.rotateSpeed = 0.9;
  controls.autoRotateSpeed = 1.6;

  const bmin = new THREE.Vector3(...meta.bounds.min), bmax = new THREE.Vector3(...meta.bounds.max);
  const centre = bmin.clone().add(bmax).multiplyScalar(0.5);
  const size = bmax.clone().sub(bmin);
  const radius = size.length() / 2;
  const model = new THREE.Group(); model.position.copy(centre).negate(); scene.add(model);

  const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e4);
  const groups = meta.groups.map(g => {
    const holder = new THREE.Group(); holder.name = g.name; model.add(holder);
    const gbox = new THREE.Box3();
    const meshes = g.meshes.map(mi => {
      const p = meta.parts[mi];
      let lo = Infinity, hi = -1;
      for (let k = p.idxStart; k < p.idxStart + p.idxCount; k++) { const v = indices[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(lo * 3, (hi + 1) * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(normals.subarray(lo * 3, (hi + 1) * 3), v => v / 127), 3));
      const idx = new Uint32Array(p.idxCount); for (let k = 0; k < p.idxCount; k++) idx[k] = indices[p.idxStart + k] - lo;
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingBox();
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...p.color), metalness: 0.15, roughness: 0.55, clippingPlanes: [clip], side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userInfo = { part: p, group: g };
      mesh.userData.centre = geo.boundingBox.getCenter(new THREE.Vector3());
      holder.add(mesh); gbox.union(geo.boundingBox);
      return mesh;
    });
    return { ...g, holder, meshes, centre: gbox.getCenter(new THREE.Vector3()) };
  });

  // ---------- UI state ----------
  const state = { explode: 0, xray: false, wire: false, section: 1, axis: 'x', selected: null, isolate: null };
  const $ = s => root.querySelector(s);
  const list = $('[data-parts]');
  list.innerHTML = '';
  groups.forEach(g => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="sw" style="--c:${g.swatch || '#fa7e61'}"></span><span class="nm"></span><small>${g.meshes.length}</small>`;
    b.querySelector('.nm').textContent = g.name;
    li.append(b); list.append(li);
    b.addEventListener('click', () => { state.isolate = state.isolate === g.id ? null : g.id; state.selected = null; apply(); });
    g.button = b;
  });

  function apply() {
    groups.forEach(g => {
      const on = !state.isolate || state.isolate === g.id;
      g.holder.visible = on;
      g.button.setAttribute('aria-pressed', String(state.isolate === g.id));
      g.button.classList.toggle('dim', !on);
      g.holder.position.copy(g.centre).sub(centre).multiplyScalar(state.explode * 1.1);
      g.meshes.forEach(m => {
        m.position.copy(m.userData.centre).sub(g.centre).multiplyScalar(state.explode * 0.9);
        const sel = state.selected === m;
        m.material.wireframe = state.wire;
        m.material.transparent = state.xray && !sel; m.material.opacity = state.xray && !sel ? 0.28 : 1; m.material.depthWrite = !(state.xray && !sel);
        m.material.emissive.set(sel ? 0xfa7e61 : 0x000000); m.material.emissiveIntensity = sel ? 0.55 : 0;
      });
    });
    $('[data-isolate-clear]').hidden = !state.isolate;
    // Section plane: keeps everything on the low side of the cut along the chosen axis.
    const a = state.axis, i = 'xyz'.indexOf(a), lo = -size.getComponent(i) / 2 - 1, hi = size.getComponent(i) / 2 + 1;
    clip.normal.set(0, 0, 0).setComponent(i, -1);
    clip.constant = state.section >= 0.999 ? 1e4 : lo + (hi - lo) * state.section;
    root.querySelectorAll('[data-axis]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.axis === a)));
    showInfo(state.selected);
    needs = true;
  }
  const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };
  on('[data-explode]', 'input', e => { state.explode = +e.target.value / 100; apply(); });
  on('[data-section]', 'input', e => { state.section = +e.target.value / 100; apply(); });
  root.querySelectorAll('[data-axis]').forEach(b => b.addEventListener('click', () => { state.axis = b.dataset.axis; apply(); }));
  const toggle = (sel, key) => on(sel, 'click', e => { state[key] = !state[key]; e.currentTarget.setAttribute('aria-pressed', String(state[key])); apply(); });
  toggle('[data-xray]', 'xray'); toggle('[data-wire]', 'wire');
  on('[data-isolate-clear]', 'click', () => { state.isolate = null; apply(); });
  const rotateBtn = $('[data-rotate]');
  const setAuto = v => { controls.autoRotate = v; rotateBtn && rotateBtn.setAttribute('aria-pressed', String(v)); needs = true; };
  on('[data-rotate]', 'click', () => setAuto(!controls.autoRotate));
  controls.addEventListener('start', () => { if (controls.autoRotate) setAuto(false); tween = null; });
  on('[data-reset]', 'click', () => {
    Object.assign(state, { explode: 0, section: 1, selected: null, isolate: null, xray: false, wire: false });
    $('[data-explode]').value = 0; $('[data-section]').value = 100;
    ['[data-xray]', '[data-wire]'].forEach(s => $(s).setAttribute('aria-pressed', 'false'));
    setAuto(false); goTo(VIEWS.iso); apply();
  });

  // ---------- camera moves ----------
  const DIST = radius * 3.7;
  let tween = null;
  function goTo(dir, instant) {
    dir = [...dir];
    if (!dir[0] && !dir[1]) dir[1] = -0.0005; // straight above/below: nudge so screen-up stays +Y
    const to = new THREE.Vector3(...dir).normalize().multiplyScalar(DIST);
    if (reduce || instant) { camera.position.copy(to); controls.target.set(0, 0, 0); controls.update(); needs = true; return; }
    tween = { from: camera.position.clone(), to, t: 0 };
  }
  root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { setAuto(false); goTo(VIEWS[b.dataset.view]); }));
  function stepTween(dt) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / 0.45);
    const e = 1 - Math.pow(1 - tween.t, 3);
    const a = tween.from.clone().normalize(), b = tween.to.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(a, b);
    // Rotate along the shortest arc; fall back to a straight blend for opposite directions.
    const dir = a.dot(b) < -0.999 ? a.clone().lerp(b, e).normalize() : a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, e));
    camera.position.copy(dir.multiplyScalar(DIST));
    controls.update(); needs = true;
    if (tween.t >= 1) tween = null;
  }

  // ---------- view cube (CSS 3D, tracks the camera; click faces, edges or corners) ----------
  const cube = $('[data-cube]');
  const FACES = [
    { id: 'front', label: 'Front', n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
    { id: 'back', label: 'Back', n: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, -1] },
    { id: 'left', label: 'Left', n: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, -1] },
    { id: 'right', label: 'Right', n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, -1] },
    { id: 'top', label: 'Top', n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
    { id: 'bottom', label: 'Bottom', n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
  ];
  const HALF = 36;
  const faceEls = [];
  if (cube) {
    const inner = document.createElement('div'); inner.className = 'cube-inner'; cube.append(inner);
    FACES.forEach(f => {
      const el = document.createElement('div'); el.className = 'cube-face'; el.dataset.face = f.id;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const c = document.createElement('button'); c.type = 'button'; c.className = 'cube-cell';
        const dir = [0, 1, 2].map(k => f.n[k] + i * f.u[k] + j * f.v[k]);
        const names = [dir[0] < 0 ? 'Left' : dir[0] > 0 ? 'Right' : '', dir[1] < 0 ? 'Front' : dir[1] > 0 ? 'Back' : '', dir[2] > 0 ? 'Top' : dir[2] < 0 ? 'Bottom' : ''].filter(Boolean);
        c.setAttribute('aria-label', 'View from ' + names.join(' / '));
        if (i === 0 && j === 0) { c.textContent = f.label; c.classList.add('face'); }
        else c.classList.add(i && j ? 'corner' : 'edge');
        c.addEventListener('click', () => { setAuto(false); goTo(dir); });
        el.append(c);
      }
      inner.append(el); faceEls.push({ f, el });
    });
  }
  const mat4 = new THREE.Matrix4(), rv = new THREE.Matrix4(), mw = new THREE.Matrix4(), F = new THREE.Matrix4().makeScale(1, -1, 1);
  function syncCube() {
    if (!cube) return;
    camera.updateMatrixWorld();
    rv.extractRotation(camera.matrixWorldInverse.copy(camera.matrixWorld).invert());
    faceEls.forEach(({ f, el }) => {
      const [u, v, n] = [f.u, f.v, f.n];
      mw.set(u[0], v[0], n[0], n[0] * HALF, u[1], v[1], n[1], n[1] * HALF, u[2], v[2], n[2], n[2] * HALF, 0, 0, 0, 1);
      mat4.copy(F).multiply(rv).multiply(mw);
      el.style.transform = `matrix3d(${mat4.elements.map(x => +x.toFixed(5)).join(',')})`;
    });
  }

  // ---------- selection ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(groups.filter(g => g.holder.visible).flatMap(g => g.meshes), false)
      .find(h => state.section >= 0.999 || h.point.dot(clip.normal) + clip.constant >= 0);
    state.selected = hit ? hit.object : null; apply();
  });
  function showInfo(mesh) {
    const box = $('[data-info]');
    box.innerHTML = '';
    const h = document.createElement('h3'), p = document.createElement('p');
    if (!mesh) {
      const g = groups.find(x => x.id === state.isolate);
      h.textContent = g ? g.name : 'Select a part';
      p.textContent = g ? (g.blurb || '') : 'Click anything in the model, or pick a subsystem on the left.';
      box.append(h, p); return;
    }
    const { part, group } = mesh.userInfo;
    const d = [0, 1, 2].map(i => (part.max[i] - part.min[i]).toFixed(1));
    h.textContent = part.name; p.textContent = group.name;
    const dl = document.createElement('dl');
    dl.innerHTML = `<div><dt>Bounding box (X × Y × Z)</dt><dd>${d[0]} × ${d[1]} × ${d[2]} mm</dd></div><div><dt>Triangles</dt><dd>${part.tris.toLocaleString()}</dd></div>`;
    box.append(h, p, dl);
  }

  // ---------- render loop ----------
  let needs = true, visible = true, last = performance.now();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) needs = true; }).observe(canvas);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true;
  }
  new ResizeObserver(resize).observe(canvas);
  controls.addEventListener('change', () => { needs = true; });
  // Keyboard: arrows orbit, +/- zoom, Esc clears.
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', e => {
    const p = camera.position, step = 0.12;
    let r = p.length(), th = Math.atan2(p.y, p.x), ph = Math.acos(p.z / r); // Z-up spherical: theta around Z, phi down from +Z
    if (e.key === 'ArrowLeft') th += step; else if (e.key === 'ArrowRight') th -= step;
    else if (e.key === 'ArrowUp') ph = Math.max(0.02, ph - step); else if (e.key === 'ArrowDown') ph = Math.min(Math.PI - 0.02, ph + step);
    else if (e.key === '+' || e.key === '=') r *= 0.9; else if (e.key === '-') r *= 1.1;
    else if (e.key === 'Escape') { state.selected = null; apply(); return; } else return;
    e.preventDefault(); tween = null;
    p.set(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph)); controls.update(); needs = true;
  });
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible) return;
    stepTween(dt);
    if (controls.update() || controls.autoRotate) needs = true;
    if (needs) { renderer.render(scene, camera); syncCube(); needs = false; }
  }
  goTo(VIEWS.iso, true); resize(); apply(); requestAnimationFrame(frame);
  setStatus(root, `${meta.parts.length} parts · ${meta.parts.reduce((n, p) => n + p.tris, 0).toLocaleString()} triangles · drag to orbit, scroll to zoom`);
  root.dataset.ready = 'true';
  window.__mk1 = { groups, state, apply, goTo, camera, controls };
}
