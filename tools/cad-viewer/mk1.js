// HONG MK1 interactive CAD viewer. Built to assets/hongmk1/cad/viewer.bundle.js by build-mk1.mjs.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const root = document.querySelector('[data-mk1]');
if (root) init(root).catch(err => { console.error(err); setStatus(root, 'The 3D view could not load. The write-up below still works.', true); });

function setStatus(root, text, error) {
  const el = root.querySelector('[data-status]');
  if (el) { el.textContent = text; el.dataset.error = error ? 'true' : 'false'; }
}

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
    const bytes = Uint8Array.from(atob(d.bin), c => c.charCodeAt(0)); buf = bytes.buffer; window.MK1_DATA = null;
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
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(250, 400, 300); scene.add(key);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;

  // Normalise: model centre to the origin, in mm.
  const bmin = new THREE.Vector3(...meta.bounds.min), bmax = new THREE.Vector3(...meta.bounds.max);
  const centre = bmin.clone().add(bmax).multiplyScalar(0.5);
  const size = bmax.clone().sub(bmin);
  const radius = size.length() / 2;
  const model = new THREE.Group(); model.position.copy(centre).negate(); scene.add(model);

  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e4);
  const groupsCfg = meta.groups;
  const partInfo = new Map();
  const groups = groupsCfg.map(g => {
    const holder = new THREE.Group(); holder.name = g.name; model.add(holder);
    const gbox = new THREE.Box3();
    const meshes = g.meshes.map(mi => {
      const p = meta.parts[mi];
      const geo = new THREE.BufferGeometry();
      const vs = new Set(); // vertex range from index slice
      let lo = Infinity, hi = -1;
      for (let k = p.idxStart; k < p.idxStart + p.idxCount; k++) { const v = indices[k]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const n = hi - lo + 1;
      geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(lo * 3, (hi + 1) * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from(normals.subarray(lo * 3, (hi + 1) * 3), v => v / 127)), 3));
      const idx = new Uint32Array(p.idxCount); for (let k = 0; k < p.idxCount; k++) idx[k] = indices[p.idxStart + k] - lo;
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingBox();
      const col = new THREE.Color(...p.color);
      const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.15, roughness: 0.55, clippingPlanes: [clip], side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userInfo = { part: p, group: g, baseColor: col.clone() };
      mesh.userData.centre = geo.boundingBox.getCenter(new THREE.Vector3());
      holder.add(mesh); gbox.union(geo.boundingBox);
      partInfo.set(mesh, mesh.userInfo);
      return mesh;
    });
    const gc = gbox.getCenter(new THREE.Vector3());
    return { ...g, holder, meshes, centre: gc, visible: true };
  });

  // ---------- UI state ----------
  const state = { explode: 0, xray: false, wire: false, section: 1, selected: null, isolate: null };
  const $ = s => root.querySelector(s);
  const list = $('[data-parts]');
  list.innerHTML = '';
  groups.forEach(g => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.group = g.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="sw" style="--c:${g.swatch || '#fa7e61'}"></span><span class="nm"></span><small>${g.meshes.length}</small>`;
    b.querySelector('.nm').textContent = g.name;
    li.append(b); list.append(li);
    b.addEventListener('click', () => { state.isolate = state.isolate === g.id ? null : g.id; apply(); });
    g.button = b;
  });

  function apply() {
    groups.forEach(g => {
      const on = !state.isolate || state.isolate === g.id;
      g.holder.visible = on;
      g.button.setAttribute('aria-pressed', String(state.isolate === g.id));
      g.button.classList.toggle('dim', !on);
    });
    $('[data-isolate-clear]').hidden = !state.isolate;
    if (!state.selected) showInfo(null);
    const k = state.explode * radius * 0.9;
    groups.forEach(g => {
      const dir = g.centre.clone().sub(centre);
      g.holder.position.copy(dir).multiplyScalar(state.explode * 1.1);
      g.meshes.forEach(m => {
        const d = m.userData.centre.clone().sub(g.centre);
        m.position.copy(d).multiplyScalar(state.explode * 0.9);
        m.material.wireframe = state.wire;
        m.material.transparent = state.xray; m.material.opacity = state.xray ? 0.28 : 1; m.material.depthWrite = !state.xray;
        const sel = state.selected === m;
        m.material.emissive.set(sel ? 0xfa7e61 : 0x000000); m.material.emissiveIntensity = sel ? 0.55 : 0;
        if (sel) { m.material.transparent = false; m.material.opacity = 1; m.material.depthWrite = true; }
      });
    });
    clip.constant = (state.section >= 0.999) ? 1e4 : (-bmin.z + (-(bmax.z - bmin.z)) * 0 ) ; // set in sectionUpdate
    sectionUpdate();
    renderOnce();
  }
  function sectionUpdate() {
    // Clip along the model's long axis (world z after centring): plane normal -z keeps z <= constant.
    const zmin = -size.z / 2 - 1, zmax = size.z / 2 + 1;
    clip.constant = state.section >= 0.999 ? 1e4 : zmin + (zmax - zmin) * state.section;
  }
  const bind = (sel, fn, ev = 'input') => { const el = $(sel); if (el) el.addEventListener(ev, e => { fn(e.target); apply(); }); };
  bind('[data-explode]', el => state.explode = +el.value / 100);
  bind('[data-section]', el => state.section = +el.value / 100);
  const toggle = (sel, key) => { const el = $(sel); if (!el) return; el.addEventListener('click', () => { state[key] = !state[key]; el.setAttribute('aria-pressed', String(state[key])); apply(); }); };
  toggle('[data-xray]', 'xray'); toggle('[data-wire]', 'wire');
  $('[data-isolate-clear]').addEventListener('click', () => { state.isolate = null; apply(); });
  $('[data-reset]').addEventListener('click', () => { state.explode = 0; state.section = 1; state.selected = null; state.isolate = null; state.xray = false; state.wire = false; $('[data-explode]').value = 0; $('[data-section]').value = 100; ['[data-xray]', '[data-wire]'].forEach(s => $(s).setAttribute('aria-pressed', 'false')); showInfo(null); view('iso'); apply(); });
  const rotate = $('[data-rotate]');
  let auto = !reduce;
  if (rotate) { rotate.setAttribute('aria-pressed', String(auto)); rotate.addEventListener('click', () => { auto = !auto; rotate.setAttribute('aria-pressed', String(auto)); renderOnce(); }); }
  controls.addEventListener('start', () => { if (auto) { auto = false; rotate && rotate.setAttribute('aria-pressed', 'false'); } });

  const views = { iso: [1, 0.75, 1.15], front: [0, 0, 1], side: [1, 0, 0], top: [0, 1, 0.001] };
  function view(name) {
    const v = new THREE.Vector3(...views[name]).normalize().multiplyScalar(radius * 3.7);
    camera.position.copy(v); controls.target.set(0, 0, 0); controls.update(); renderOnce();
  }
  root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => view(b.dataset.view)));

  // ---------- selection ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const meshes = groups.filter(g => g.holder.visible).flatMap(g => g.meshes);
    const hit = ray.intersectObjects(meshes, false).find(h => h.point.dot(clip.normal) + clip.constant >= 0 || state.section >= 0.999);
    state.selected = hit ? hit.object : null;
    showInfo(state.selected); apply();
  });
  function showInfo(mesh) {
    const box = $('[data-info]');
    if (!mesh) {
      const g = groups.find(x => x.id === state.isolate);
      box.innerHTML = '';
      const h = document.createElement('h3'), p = document.createElement('p');
      h.textContent = g ? g.name : 'Select a part';
      p.textContent = g ? (g.blurb || '') : 'Click anything in the model, or pick a subsystem on the left.';
      box.append(h, p); return;
    }
    const { part, group } = mesh.userInfo;
    const d = [0, 1, 2].map(i => (part.max[i] - part.min[i]).toFixed(1));
    box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = part.name;
    const p = document.createElement('p'); p.textContent = group.name;
    const dl = document.createElement('dl');
    dl.innerHTML = `<div><dt>Bounding box</dt><dd>${d[0]} × ${d[2]} × ${d[1]} mm</dd></div><div><dt>Triangles</dt><dd>${part.tris.toLocaleString()}</dd></div>`;
    box.append(h, p, dl);
  }

  // ---------- render loop ----------
  let needs = true, visible = true;
  function renderOnce() { needs = true; }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) needs = true; }).observe(canvas);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true;
  }
  new ResizeObserver(resize).observe(canvas);
  controls.addEventListener('change', renderOnce);
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    if (auto) { model.rotation.y += 0.004; needs = true; }
    controls.update();
    if (needs) { renderer.render(scene, camera); needs = false; }
  }
  // Keyboard: arrows rotate, +/- zoom, Esc clears.
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', e => {
    const s = 0.12;
    if (e.key === 'ArrowLeft') model.rotation.y -= s; else if (e.key === 'ArrowRight') model.rotation.y += s;
    else if (e.key === '+' || e.key === '=') camera.position.multiplyScalar(0.9); else if (e.key === '-') camera.position.multiplyScalar(1.1);
    else if (e.key === 'Escape') { state.selected = null; showInfo(null); apply(); } else return;
    e.preventDefault(); renderOnce();
  });

  view('iso'); resize(); apply(); showInfo(null); frame();
  setStatus(root, `${meta.parts.length} parts · ${(meta.parts.reduce((n, p) => n + p.tris, 0)).toLocaleString()} triangles · drag to orbit, scroll to zoom`);
  root.dataset.ready = 'true';
  window.__mk1 = { groups, state, apply, view };
}
