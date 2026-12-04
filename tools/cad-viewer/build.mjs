import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.join(here, '../../assets/planar/cad');
await fs.mkdir(output, { recursive: true });
await build({
  entryPoints: [path.join(here, 'main.js')],
  bundle: true, minify: true, format: 'iife', target: ['es2020'],
  outfile: path.join(output, 'viewer.bundle.js'),
  legalComments: 'eof',
});
await fs.copyFile(path.join(here, 'node_modules/three/LICENSE'), path.join(output, 'THREE-LICENSE.txt'));
const { size } = await fs.stat(path.join(output, 'viewer.bundle.js'));
console.log(`Built self-contained viewer: ${(size / 1024).toFixed(0)} KB. No CDN or runtime model fetch.`);
