// Converts the four HONG MK1 base-bearing STEP files into assets/hongmk1/cad/bearings.{bin,json} + bearings-data.js.
// Usage: node convert-bearings.mjs <folder containing the four .step files>
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import occtModule from 'occt-import-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || '.');
const out = path.resolve(here, '../../assets/hongmk1/cad');
// Order = iteration order. Edit labels here.
const MODELS = [
  { id: 'v1', file: 'Small base Bearing Assembly.step', label: 'Iteration 1', name: 'Small base bearing' },
  { id: 'v2', file: 'Base Cap V2 Assembly.step', label: 'Iteration 2', name: 'Base cap V2' },
  { id: 'v3', file: 'Base cap V3 Assembly.step', label: 'Iteration 3', name: 'Base cap V3' },
  { id: 'v4', file: 'Base Cap V4 Assembly.step', label: 'Iteration 4', name: 'Base cap V4' },
];
const occt = await occtModule();
const P = [], N = [], I = [];
let vBase = 0;
const models = [];
for (const m of MODELS) {
  const r = occt.ReadStepFile(await fs.readFile(path.join(dir, m.file)), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.1, angularDeflection: 0.2 });
  if (!r.success) throw new Error('Import failed: ' + m.file);
  const gmin = [1e9, 1e9, 1e9], gmax = [-1e9, -1e9, -1e9];
  const parts = r.meshes.map(mesh => {
    const a = mesh.attributes.position.array, n = mesh.attributes.normal.array;
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let j = 0; j < a.length; j += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], a[j + k]); max[k] = Math.max(max[k], a[j + k]); }
    for (let k = 0; k < 3; k++) { gmin[k] = Math.min(gmin[k], min[k]); gmax[k] = Math.max(gmax[k], max[k]); }
    return { mesh, a, n, min, max };
  });
  // Centre each model on its own bounds (XY) and sit it on Z = 0.
  const off = [(gmin[0] + gmax[0]) / 2, (gmin[1] + gmax[1]) / 2, gmin[2]];
  const outParts = parts.map(({ mesh, a, n, min, max }) => {
    for (let j = 0; j < a.length; j += 3) {
      P.push(...[0, 1, 2].map(k => Math.round((a[j + k] - off[k]) * 1000) / 1000));
      N.push(...[0, 1, 2].map(k => Math.max(-127, Math.min(127, Math.round(n[j + k] * 127)))));
    }
    const idxStart = I.length;
    for (const v of mesh.index.array) I.push(v + vBase);
    vBase += a.length / 3;
    const dims = [0, 1, 2].map(k => +(max[k] - min[k]).toFixed(2));
    const nm = mesh.name;
    const ball = Math.max(...dims) < 8 && Math.max(...dims) - Math.min(...dims) < 0.1; // near-spherical, small
    const role = ball ? 'ball' : /inner/i.test(nm) ? 'inner' : /outer/i.test(nm) ? 'outer' : /cage|part 1/i.test(nm) ? 'cage' : 'other';
    return { name: nm, role, color: mesh.color || [0.8, 0.8, 0.8], dims, tris: (I.length - idxStart) / 3, idxStart, idxCount: I.length - idxStart,
      cz: +(((min[2] + max[2]) / 2) - off[2]).toFixed(3) };
  });
  const by = r => outParts.filter(p => p.role === r);
  const balls = by('ball'), inner = by('inner')[0], outer = by('outer')[0], cages = by('cage');
  models.push({ ...m, parts: outParts,
    stats: { balls: balls.length, ballDia: balls.length ? +Math.max(...balls[0].dims).toFixed(2) : null,
      innerDia: inner ? Math.max(inner.dims[0], inner.dims[1]) : null, innerHeight: inner ? inner.dims[2] : null,
      outerWidth: outer ? outer.dims[0] : null, outerDepth: outer ? outer.dims[1] : null, outerHeight: outer ? outer.dims[2] : null,
      cagePieces: cages.length, cageDia: cages.length ? Math.max(cages[0].dims[0], cages[0].dims[1]) : null,
      height: +(gmax[2] - gmin[2]).toFixed(2), size: [gmax[0] - gmin[0], gmax[1] - gmin[1], gmax[2] - gmin[2]].map(v => +v.toFixed(2)),
      tris: outParts.reduce((s, p) => s + p.tris, 0) } });
}
const pos = new Float32Array(P), nor = new Int8Array(N), idx = new Uint32Array(I);
const pad = (4 - nor.byteLength % 4) % 4;
const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.alloc(pad), Buffer.from(idx.buffer)]);
const meta = { units: 'mm', vertexCount: pos.length / 3, normalOffset: pos.byteLength, indexOffset: pos.byteLength + nor.byteLength + pad, models };
await fs.mkdir(out, { recursive: true });
await fs.writeFile(path.join(out, 'bearings.bin'), bin);
await fs.writeFile(path.join(out, 'bearings.json'), JSON.stringify(meta));
await fs.writeFile(path.join(out, 'bearings-data.js'), 'window.BEARINGS_DATA=' + JSON.stringify({ meta, bin: bin.toString('base64') }) + ';'); // file:// fallback
console.log((bin.length / 1e6).toFixed(2) + ' MB');
models.forEach(m => console.log(m.id, JSON.stringify(m.stats)));
