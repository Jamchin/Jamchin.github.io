// Converts the HONG MK1 STEP assembly into assets/hongmk1/cad/mk1.bin + mk1.json for the web viewer.
// Usage: node convert-mk1.mjs "/path/to/Full assembly.step"
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import occtModule from 'occt-import-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const input = path.resolve(process.argv[2]);
const out = path.resolve(here, '../../assets/hongmk1/cad');
const source = await fs.readFile(input);
const occt = await occtModule();
const r = occt.ReadStepFile(source, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.4, angularDeflection: 0.3 });
if (!r.success) throw new Error('STEP import failed');

// Keep the STEP/Onshape frame as is: Z is up, X right, Y into the screen from the Front view. The viewer matches Onshape's standard views.
const P = [], N = [], I = [], parts = [];
let vBase = 0;
const gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
r.meshes.forEach((m, i) => {
  const a = m.attributes.position.array, n = m.attributes.normal.array;
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (let j = 0; j < a.length; j += 3) {
    const p = [a[j], a[j + 1], a[j + 2]];
    P.push(...p.map(v => Math.round(v * 100) / 100));
    N.push(...[n[j], n[j + 1], n[j + 2]].map(v => Math.max(-127, Math.min(127, Math.round(v * 127)))));
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); gmin[k] = Math.min(gmin[k], p[k]); gmax[k] = Math.max(gmax[k], p[k]); }
  }
  const idxStart = I.length;
  for (const v of m.index.array) I.push(v + vBase);
  vBase += a.length / 3;
  parts.push({ i, name: m.name, color: m.color || [0.7, 0.7, 0.7], tris: (I.length - idxStart) / 3, idxStart, idxCount: I.length - idxStart, min, max });
});
// Node tree: top-level children of the root are parts or sub-assemblies.
let top = r.root; while (top.children && top.children.length === 1 && !(top.meshes && top.meshes.length)) top = top.children[0];
const tree = (top.children || []).map(c => ({ name: c.name, meshes: collect(c) }));

// Subsystems, grouped by position along the arm and by part name. Keys are the first mesh index of each top-level node.
// Edit the lists below to regroup, then re-run this script.
const GROUPS = [
  { id: 'base', name: 'Turret & base', swatch: '#8d8a8c', blurb: 'The rotating base: a stepper motor with a 25-tooth spur gear, and the Ø84 mm ball bearing under the turret plate (V3 is shown here; see the bearing iterations below).', first: [86, 79, 66, 92, 94, 10, 11, 3, 5, 17] },
  { id: 'shoulder', name: 'Shoulder', swatch: '#fa7e61', blurb: 'Servo holder, lid, input shaft and axle, with spacers and a shaft collar.', first: [85, 12, 6, 42, 18, 9, 19, 16] },
  { id: 'elbow', name: 'Elbow & upper arm', swatch: '#f9ab55', blurb: 'The second servo holder, the arm link, output shaft and axles, held with shaft collars.', first: [20, 1, 2, 7, 4, 8, 13, 14, 95, 15] },
  { id: 'wrist', name: 'Elbow roll', swatch: '#b6da35', blurb: 'The Ø58.5 mm roll housing with its custom ball bearing (outer ring, inner cylinder, two cage halves and six balls), plus the lid and mounting parts around it.', first: [22, 21, 0] },
  { id: 'claw', name: 'Claw', swatch: '#3e7cb1', blurb: 'Thirteen parts: linkages, a 9-tooth spur gear, bodies and the claw holder.', first: [43] },
  { id: 'sensors', name: 'Position sensors', swatch: '#d5d6c8', blurb: 'Six potentiometer assemblies for joint position.', first: [32, 37, 56, 61, 80, 87] },
];
const used = new Set();
const groups = GROUPS.map(g => ({ id: g.id, name: g.name, swatch: g.swatch, blurb: g.blurb,
  meshes: g.first.flatMap(f => { const n = tree.find(t => t.meshes[0] === f); if (!n) throw new Error('No node starting at mesh ' + f); used.add(n); return n.meshes; }) }));
const missing = tree.filter(t => !used.has(t));
if (missing.length) throw new Error('Ungrouped: ' + missing.map(t => t.name + '@' + t.meshes[0]).join(', '));
function collect(n) { return [...(n.meshes || []), ...(n.children || []).flatMap(collect)]; }

const pos = new Float32Array(P), nor = new Int8Array(N), idx = new Uint32Array(I);
const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.alloc((4 - nor.byteLength % 4) % 4), Buffer.from(idx.buffer)]);
await fs.mkdir(out, { recursive: true });
await fs.writeFile(path.join(out, 'mk1.bin'), bin);
const meta = { source: path.basename(input), sha256: createHash('sha256').update(source).digest('hex'), units: 'mm',
  vertexCount: pos.length / 3, normalOffset: pos.byteLength, indexOffset: pos.byteLength + nor.byteLength + (4 - nor.byteLength % 4) % 4,
  bounds: { min: gmin, max: gmax }, parts, tree, groups };
await fs.writeFile(path.join(out, 'mk1.json'), JSON.stringify(meta));
// file:// fallback: browsers block fetch() from a double-clicked HTML file, so the same data is also written as a script.
await fs.writeFile(path.join(out, 'mk1-data.js'), 'window.MK1_DATA=' + JSON.stringify({ meta, bin: bin.toString('base64') }) + ';');
console.log(`${parts.length} parts, ${I.length / 3} tris, ${(bin.length / 1e6).toFixed(2)} MB`);
console.log('bounds', gmin.map(Math.round), gmax.map(Math.round));
