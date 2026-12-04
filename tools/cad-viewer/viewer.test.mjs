import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createAssembly, assemblyBounds, setExplosion, fitDistance, jointPosition, model } from './scene.js';

const { parts, assembly } = createAssembly();

test('all four source parts have finite, correctly indexed geometry', () => {
  assert.deepEqual([...parts.keys()].sort(), ['base', 'elbow', 'shoulder', 'wrist']);
  for (const part of parts.values()) {
    const { position, normal } = part.geometry.attributes;
    assert.equal(position.count, normal.count);
    assert.ok(position.count > 100);
    assert.ok([...position.array, ...normal.array].every(Number.isFinite));
    assert.ok([...part.geometry.index.array].every(index => index >= 0 && index < position.count));
    assert.ok(part.geometry.boundingSphere.radius > 0);
  }
  const source = fs.readFileSync(new URL('../../assets/planar/cad/assembly.step', import.meta.url));
  assert.equal(createHash('sha256').update(source).digest('hex'), model.sourceSHA256);
});

test('source joint centers agree with the 80 cm and 50 cm link dimensions', () => {
  const shoulder = jointPosition('shoulder', 0);
  const elbow = jointPosition('elbow', 0);
  const wrist = jointPosition('wrist', 0);
  assert.ok(Math.abs(shoulder.distanceTo(elbow) - .8) < 1e-8);
  assert.ok(Math.abs(elbow.distanceTo(wrist) - .5) < 1e-8);
  for (const [a, b, id] of [['base','shoulder','shoulder'], ['shoulder','elbow','elbow'], ['elbow','wrist','wrist']]) {
    const center = jointPosition(id, 0);
    for (const key of [a, b]) assert.ok(parts.get(key).geometry.boundingBox.containsPoint(center), `${id} is not within ${key}`);
  }
});

test('exploding separates parts without deforming geometry and reassembles exactly', () => {
  const original = new Map([...parts].map(([id,p])=>[id,Array.from(p.geometry.attributes.position.array)]));
  for (let i=0;i<5;i++) {
    setExplosion(parts, 1);
    const boxes = [...parts.values()].map(p=>p.geometry.boundingBox.clone().translate(p.position));
    for (let a=0;a<boxes.length;a++) for(let b=a+1;b<boxes.length;b++) assert.equal(boxes[a].intersectsBox(boxes[b]), false, 'Exploded components intersect');
    setExplosion(parts, 0);
    for (const [id,part] of parts) {
      assert.deepEqual(part.position.toArray(), [0,0,0]);
      assert.deepEqual(Array.from(part.geometry.attributes.position.array),original.get(id));
    }
  }
});

test('assembled and exploded geometry fits desktop, tablet, and phone viewports', () => {
  for (const [width,height] of [[960,480],[600,400],[350,400],[280,400]]) {
    for (const amount of [0,.5,1]) {
      setExplosion(parts,amount);
      const bounds = assemblyBounds(parts,amount);
      for (const direction of [new THREE.Vector3(0,0,1),new THREE.Vector3(1.25,.55,2.4).normalize(),new THREE.Vector3(-1.8,.65,2.6).normalize()]) {
        const camera = new THREE.PerspectiveCamera(36,width/height,.01,30);
        const center = bounds.getCenter(new THREE.Vector3());
        camera.position.copy(center).addScaledVector(direction,fitDistance(bounds,width/height));
        camera.lookAt(center);camera.updateMatrixWorld();
        assembly.updateMatrixWorld(true);
        for (const part of parts.values()) {
          const position = part.geometry.attributes.position;
          for (let i=0;i<position.count;i++) {
            const p=new THREE.Vector3().fromBufferAttribute(position,i).add(part.position).project(camera);
            assert.ok(Math.abs(p.x)<.91 && Math.abs(p.y)<.91 && Math.abs(p.z)<1,`Clipped geometry at ${width}x${height}, explosion=${amount}`);
          }
        }
      }
    }
  }
  setExplosion(parts,0);
});

test('ray picking the visible CAD surfaces resolves all four components', () => {
  setExplosion(parts,1);assembly.updateMatrixWorld(true);
  const allParts=[...parts.values()];
  for(const part of allParts) {
    const center=part.geometry.boundingBox.getCenter(new THREE.Vector3()).add(part.position);
    const ray=new THREE.Raycaster(center.clone().add(new THREE.Vector3(0,0,2)),new THREE.Vector3(0,0,-1));
    let found=ray.intersectObjects(allParts,false).some(hit=>hit.object===part);
    const vertices=part.geometry.attributes.position;
    for(let i=0;!found && i<vertices.count;i+=11){
      const p=new THREE.Vector3().fromBufferAttribute(vertices,i).add(part.position);
      ray.set(p.clone().add(new THREE.Vector3(.001,.001,2)),new THREE.Vector3(0,0,-1));
      found=ray.intersectObjects(allParts,false).some(hit=>hit.object===part);
    }
    assert.ok(found,`Cannot select ${part.name}`);
  }
  setExplosion(parts,0);
});
