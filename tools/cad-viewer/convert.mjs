import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import occtModule from 'occt-import-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const input = path.resolve(process.argv[2] || path.join(here, '../../assets/planar/cad/assembly.step'));
const source = await fs.readFile(input);
const occt = await occtModule();
const imported = occt.ReadStepFile(source, {
  linearUnit: 'millimeter',
  linearDeflectionType: 'absolute_value',
  linearDeflection: 0.3,
  angularDeflection: 0.25,
});
if (!imported.success || imported.meshes.length !== 4) throw new Error('Expected the four-part planar assembly.');

// STEP has X along the joint axes and Z up. Cyclic permutation keeps the
// handedness, with Y up for the viewer. All assembly transforms are identity.
const transform = (array, scale = 1) => {
  const result = [];
  for (let i = 0; i < array.length; i += 3) {
    result.push(...[array[i + 1], array[i + 2], array[i]].map(v => +((v * scale).toFixed(6))));
  }
  return result;
};
const ids = { Base: 'base', Link1: 'shoulder', Link2: 'elbow', link3: 'wrist' };
const model = {
  source: 'Assembly 1.step',
  sourceSHA256: createHash('sha256').update(source).digest('hex'),
  units: 'meter',
  // Centers verified against cylindrical surfaces in the supplied STEP.
  // In the STEP frame: (0,0,0), (0,.138918542,.787846202),
  // and (0,.621881455,.658436680). Link-center distances: .8 m and .5 m.
  joints: {
    shoulder: [0, 0, 0],
    elbow: [.138918542, .787846202, 0],
    wrist: [.621881455, .658436680, 0],
  },
  parts: imported.meshes.map(mesh => {
    if (!ids[mesh.name]) throw new Error(`Unexpected part: ${mesh.name}`);
    return {
      id: ids[mesh.name], name: mesh.name,
      color: mesh.color,
      positions: transform(mesh.attributes.position.array, .001),
      normals: transform(mesh.attributes.normal.array),
      indices: mesh.index.array,
    };
  }),
};
await fs.writeFile(path.join(here, 'model.json'), JSON.stringify(model));
console.log(`Converted ${model.parts.length} parts; ${model.parts.reduce((n, p) => n + p.indices.length / 3, 0)} triangles.`);
