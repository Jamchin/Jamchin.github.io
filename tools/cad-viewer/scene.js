import * as THREE from 'three';
import model from './model.json' with { type: 'json' };

export const partInfo = {
  base: { title: 'Base', name: 'Base', text: 'The fixed support for the arm. The shoulder joint connects the base to the first link.', offset: [0, 0, 0] },
  shoulder: { title: 'Shoulder', name: 'Link 1 · 80 cm', text: 'The shoulder connects the base to the 80 cm first link and supports the links farther along the arm.', offset: [0, 0, .24] },
  elbow: { title: 'Elbow', name: 'Link 2 · 50 cm', text: 'The elbow connects the first and second links. Together, these joints position the wrist in the plane.', offset: [0, 0, .48] },
  wrist: { title: 'Wrist', name: 'Link 3 · 15 cm', text: 'The wrist sets the final link’s orientation. At pickup and drop-off, this link points straight down.', offset: [0, 0, .72] },
};

export function createAssembly() {
  const assembly = new THREE.Group();
  const parts = new Map();
  for (const data of model.parts) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
    geometry.setIndex(data.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(...data.color),
      metalness: .18, roughness: .48,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = data.name;
    mesh.userData.part = data.id;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 28),
      new THREE.LineBasicMaterial({ color: 0x25384a, transparent: true, opacity: .2 }),
    );
    mesh.add(edges);
    assembly.add(mesh);
    parts.set(data.id, mesh);
  }
  return { assembly, parts };
}

export function setExplosion(parts, amount) {
  for (const [id, part] of parts) {
    part.position.fromArray(partInfo[id].offset).multiplyScalar(amount);
  }
}

export function assemblyBounds(parts, amount) {
  const bounds = new THREE.Box3();
  for (const [id, part] of parts) {
    const box = part.geometry.boundingBox.clone();
    box.translate(new THREE.Vector3().fromArray(partInfo[id].offset).multiplyScalar(amount));
    bounds.union(box);
  }
  return bounds;
}

export function jointPosition(id, amount, frontSurface = false) {
  return new THREE.Vector3().fromArray(model.joints[id])
    .addScaledVector(new THREE.Vector3().fromArray(partInfo[id].offset), amount)
    .add(new THREE.Vector3(0, 0, frontSurface ? .073 : 0));
}

// Fit the enclosing sphere at either landscape or phone aspect ratios.
export function fitDistance(bounds, aspect, verticalFov = 36) {
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const vertical = THREE.MathUtils.degToRad(verticalFov) / 2;
  const horizontal = Math.atan(Math.tan(vertical) * aspect);
  return sphere.radius / Math.sin(Math.min(vertical, horizontal)) * 1.18;
}

export { model };
