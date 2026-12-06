import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(here, '../../assets/hongmk1/cad');
await fs.mkdir(output, { recursive: true });
for (const [entry, outfile] of [['mk1.js', 'viewer.bundle.js'], ['bearings.js', 'bearings.bundle.js']]) {
  await build({ entryPoints: [path.join(here, entry)], bundle: true, minify: true, format: 'iife', target: ['es2020'], outfile: path.join(output, outfile), legalComments: 'eof' });
}
await fs.copyFile(path.join(here, 'node_modules/three/LICENSE'), path.join(output, 'THREE-LICENSE.txt'));
console.log('built viewer + bearings bundles');
