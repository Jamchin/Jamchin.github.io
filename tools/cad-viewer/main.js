import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createAssembly, setExplosion, assemblyBounds, jointPosition, fitDistance, partInfo, model } from './scene.js';

const root = document.getElementById('cad-viewer');
if (root) {
  try { initialize(root); }
  catch (error) {
    root.dataset.ready = 'false';
    root.querySelector('[data-cad-status]').textContent = 'The 3D view is unavailable in this browser. The simulation preview is shown instead.';
    console.warn('Planar CAD viewer could not start.', error);
  }
}

function initialize(root) {
  const viewport = root.querySelector('[data-cad-viewport]');
  const canvas = root.querySelector('canvas');
  const labelLayer = root.querySelector('[data-cad-labels]');
  const leaderLayer = root.querySelector('[data-cad-leaders]');
  const status = root.querySelector('[data-cad-status]');
  const title = root.querySelector('[data-cad-title]');
  const description = root.querySelector('[data-cad-description]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .01, 30);
  const { assembly, parts } = createAssembly();
  scene.add(assembly);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c9eaa, 2.5));
  const key = new THREE.DirectionalLight(0xfff7ec, 3.5);
  key.position.set(-1.3, 2.4, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: .1, far: 8 });
  key.shadow.bias = -.00015;
  key.shadow.normalBias = .002;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd3e8ff, 2);
  fill.position.set(1.5, .7, -1.5);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: .14 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.077;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(2.8, 28, 0xbac6d0, 0xd1dbe2);
  grid.position.set(.3, -.079, .2);
  grid.material.transparent = true;
  grid.material.opacity = .45;
  scene.add(grid);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reducedMotion.matches;
  controls.dampingFactor = .12;
  controls.minDistance = .45;
  controls.maxDistance = 8;
  controls.minPolarAngle = .08;
  controls.maxPolarAngle = Math.PI - .08;
  controls.cursorStyle = 'grab';
  controls.target.set(.3, .39, 0);

  let amount = 0, exploded = false, selected = null, showLabels = true;
  let transition = null, frameRequest = 0, visible = true, contextLost = false;
  let width = 1, height = 1;
  const isoDirection = new THREE.Vector3(1.25, .55, 2.4).normalize();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const selectable = [...parts.values()];
  const jointIds = ['shoulder', 'elbow', 'wrist'];
  const connections = jointIds.map((id, i) => {
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color: 0x6a7f8c, dashSize: .018, gapSize: .012, transparent: true, opacity: .65 }));
    line.visible = false;
    scene.add(line);
    return { id, parent: ['base', 'shoulder', 'elbow'][i], line };
  });
  const labels = jointIds.map((id) => {
    const button = labelLayer.querySelector(`[data-part="${id}"]`);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3.5');
    leaderLayer.append(line, dot);
    return { id, button, line, dot };
  });

  function invalidate() {
    if (!frameRequest && visible && !document.hidden && !contextLost) frameRequest = requestAnimationFrame(frame);
  }

  function updateConnections() {
    for (const { id, parent, line } of connections) {
      const center = new THREE.Vector3().fromArray(model.joints[id]);
      const from = center.clone().addScaledVector(new THREE.Vector3().fromArray(partInfo[parent].offset), amount);
      const to = jointPosition(id, amount);
      const positions = line.geometry.attributes.position;
      positions.setXYZ(0, ...from.toArray());
      positions.setXYZ(1, ...to.toArray());
      positions.needsUpdate = true;
      line.computeLineDistances();
      line.geometry.computeBoundingSphere();
      line.visible = amount > .01;
    }
  }

  function updateLabels() {
    labelLayer.hidden = !showLabels;
    leaderLayer.style.display = showLabels ? '' : 'none';
    if (!showLabels) return;
    camera.updateMatrixWorld();
    const placed = [];
    for (const { id, button, line, dot } of labels) {
      const point = jointPosition(id, amount, true).project(camera);
      const inView = point.z > -1 && point.z < 1 && Math.abs(point.x) < 1.1 && Math.abs(point.y) < 1.1;
      button.hidden = !inView;
      line.style.display = dot.style.display = inView ? '' : 'none';
      if (!inView) continue;
      const px = (point.x + 1) * width / 2;
      const py = (1 - point.y) * height / 2;
      const w = button.offsetWidth, h = button.offsetHeight;
      let x = THREE.MathUtils.clamp(px + 18, 8, width - w - 8);
      let y = THREE.MathUtils.clamp(py - h - 10, 8, height - h - 50);
      for (const prev of placed) {
        if (x < prev.x + prev.w + 6 && x + w + 6 > prev.x && y < prev.y + prev.h + 6 && y + h + 6 > prev.y) {
          y = prev.y + prev.h + 8;
          if (y + h > height - 50) y = prev.y - h - 8;
        }
      }
      placed.push({ x, y, w, h });
      button.style.transform = `translate(${x}px, ${y}px)`;
      line.setAttribute('x1', px); line.setAttribute('y1', py);
      line.setAttribute('x2', x + Math.min(w / 2, 18)); line.setAttribute('y2', y + h / 2);
      dot.setAttribute('cx', px); dot.setAttribute('cy', py);
    }
  }

  function frame(now) {
    frameRequest = 0;
    if (transition) {
      const fraction = Math.min(1, (now - transition.start) / transition.duration);
      const ease = fraction * fraction * (3 - 2 * fraction);
      amount = THREE.MathUtils.lerp(transition.fromAmount, transition.toAmount, ease);
      if (transition.camera) {
        camera.position.lerpVectors(transition.fromCamera, transition.toCamera, ease);
        controls.target.lerpVectors(transition.fromTarget, transition.toTarget, ease);
      }
      setExplosion(parts, amount);
      updateConnections();
      if (fraction === 1) transition = null;
    }
    const moving = controls.update();
    updateLabels();
    renderer.render(scene, camera);
    if (transition || moving) invalidate();
  }

  function viewFor(targetAmount, direction) {
    const bounds = assemblyBounds(parts, targetAmount);
    const target = bounds.getCenter(new THREE.Vector3());
    const distance = fitDistance(bounds, camera.aspect, camera.fov);
    return { target, position: target.clone().addScaledVector(direction, distance) };
  }

  function fitView(direction = isoDirection) {
    const view = viewFor(amount, direction);
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
    invalidate();
  }

  function selectPart(id) {
    selected = id;
    for (const [key, mesh] of parts) {
      mesh.material.emissive.setHex(key === id ? 0x8c4e20 : 0x000000);
      mesh.material.emissiveIntensity = key === id ? .25 : 0;
      mesh.children[0].material.color.setHex(key === id ? 0xc05934 : 0x25384a);
      mesh.children[0].material.opacity = key === id ? .7 : .2;
    }
    root.querySelectorAll('[data-part]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.part === id)));
    title.textContent = id ? `${partInfo[id].title} · ${partInfo[id].name}` : 'Four-part assembly';
    // Base has no separate link name.
    if (id === 'base') title.textContent = 'Base · fixed support';
    description.textContent = id ? partInfo[id].text : 'Select a joint label or a part to inspect the arm. This is the exported CAD pose; simulation recordings are below.';
    invalidate();
  }

  function toggleExplosion() {
    exploded = !exploded;
    const targetAmount = exploded ? 1 : 0;
    root.querySelector('[data-cad-action="explode"]').setAttribute('aria-pressed', String(exploded));
    status.textContent = exploded ? 'Exploded assembly · parts separated along the joint axes' : 'Assembled · original CAD pose';
    let direction = camera.position.clone().sub(controls.target).normalize();
    if (exploded && Math.abs(direction.z) > .7) direction = new THREE.Vector3(-1.8, .65, 2.6).normalize();
    const view = viewFor(targetAmount, direction);
    if (reducedMotion.matches) {
      transition = null; amount = targetAmount;
      setExplosion(parts, amount); updateConnections();
      camera.position.copy(view.position); controls.target.copy(view.target);
    } else {
      transition = {
        start: performance.now(), duration: 550,
        fromAmount: amount, toAmount: targetAmount, camera: true,
        fromCamera: camera.position.clone(), toCamera: view.position,
        fromTarget: controls.target.clone(), toTarget: view.target,
      };
    }
    invalidate();
  }

  function reset() {
    transition = null; amount = 0; exploded = false; showLabels = true;
    setExplosion(parts, 0); updateConnections(); selectPart(null);
    root.querySelector('[data-cad-action="explode"]').setAttribute('aria-pressed', 'false');
    root.querySelector('[data-cad-action="labels"]').setAttribute('aria-pressed', 'true');
    status.textContent = 'Assembled · original CAD pose';
    fitView();
  }

  root.querySelectorAll('[data-part]').forEach(button => button.addEventListener('click', () => selectPart(button.dataset.part)));
  root.querySelectorAll('[data-cad-action]').forEach(button => button.addEventListener('click', () => {
    switch (button.dataset.cadAction) {
      case 'explode': toggleExplosion(); break;
      case 'reset': reset(); break;
      case 'labels':
        showLabels = !showLabels;
        button.setAttribute('aria-pressed', String(showLabels)); invalidate(); break;
      case 'front':
        transition = null; amount = exploded ? 1 : 0;
        setExplosion(parts, amount); updateConnections();
        fitView(new THREE.Vector3(0, 0, 1)); break;
      case 'zoom-in': if (transition) transition.camera = false; controls.dollyIn(1 / 1.2); controls.update(); invalidate(); break;
      case 'zoom-out': if (transition) transition.camera = false; controls.dollyOut(1 / 1.2); controls.update(); invalidate(); break;
    }
  }));

  // A drag changes the view; only a short, single-pointer click selects a part.
  let down = null, multiplePointers = false;
  const activePointers = new Set();
  canvas.addEventListener('pointerdown', event => {
    activePointers.add(event.pointerId);
    if (activePointers.size === 1) { down = { x: event.clientX, y: event.clientY }; multiplePointers = false; }
    else multiplePointers = true;
  });
  canvas.addEventListener('pointerup', event => {
    const click = down && !multiplePointers && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 5;
    activePointers.delete(event.pointerId);
    if (click) {
      const rect = canvas.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      scene.updateMatrixWorld(true);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(selectable, false)[0];
      if (hit) selectPart(hit.object.userData.part);
    }
    if (!activePointers.size) down = null;
  });
  canvas.addEventListener('pointercancel', event => { activePointers.delete(event.pointerId); down = null; });
  canvas.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', 'Home', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    if (transition) transition.camera = false;
    switch (event.key) {
      case 'ArrowLeft': controls.rotateLeft(.12); break;
      case 'ArrowRight': controls.rotateLeft(-.12); break;
      case 'ArrowUp': controls.rotateUp(.12); break;
      case 'ArrowDown': controls.rotateUp(-.12); break;
      case '+': case '=': controls.dollyIn(1 / 1.2); break;
      case '-': case '_': controls.dollyOut(1 / 1.2); break;
      case 'Home': reset(); break;
      case 'Escape': selectPart(null); break;
    }
    controls.update(); invalidate();
  });
  controls.addEventListener('change', invalidate);
  controls.addEventListener('start', () => { if (transition) transition.camera = false; });

  function resize() {
    const newWidth = viewport.clientWidth, newHeight = viewport.clientHeight;
    if (!newWidth || !newHeight) return;
    const changed = newWidth !== width || newHeight !== height;
    width = newWidth; height = newHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (changed) {
      // Finish a transition before reframing after a device rotation.
      if (transition) { amount = transition.toAmount; transition = null; setExplosion(parts, amount); updateConnections(); }
      const direction = camera.position.clone().sub(controls.target).normalize();
      fitView(direction.lengthSq() ? direction : isoDirection);
    }
    invalidate();
  }
  new ResizeObserver(resize).observe(viewport);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) invalidate();
    else { cancelAnimationFrame(frameRequest); frameRequest = 0; }
  }, { rootMargin: '120px' }).observe(root);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frameRequest); frameRequest = 0; }
    else invalidate();
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); contextLost = true;
    cancelAnimationFrame(frameRequest); frameRequest = 0;
    root.dataset.ready = 'false';
    status.textContent = 'The 3D view was interrupted. Reload the page to reopen it.';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false; root.dataset.ready = 'true';
    status.textContent = exploded ? 'Exploded assembly · parts separated along the joint axes' : 'Assembled · original CAD pose';
    resize(); invalidate();
  });

  // Render before replacing the fallback image, so a failed context stays usable.
  width = viewport.clientWidth; height = viewport.clientHeight;
  camera.aspect = width / height; camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  selectPart(null); fitView();
  renderer.render(scene, camera);
  root.dataset.ready = 'true';
  status.textContent = 'Assembled · original CAD pose';
  invalidate();
}
