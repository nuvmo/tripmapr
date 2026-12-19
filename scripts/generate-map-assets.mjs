// One-off build script: prepares the static map assets served from public/data/.
// Not run at app runtime. Re-run with `node scripts/generate-map-assets.mjs` if the
// source npm package (world-atlas) is updated.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'public/data');
fs.mkdirSync(outDir, { recursive: true });

// Country borders: 50m is the default (much less jagged than the old 110m default),
// 10m is fetched lazily by the map component once the user zooms in close, for
// crisp detail without penalising the initial page load (10m is ~3.6MB vs ~750KB).
for (const res of ['50m', '10m']) {
  const src = path.join(root, `node_modules/world-atlas/countries-${res}.json`);
  const dest = path.join(outDir, `countries-${res}.json`);
  fs.copyFileSync(src, dest);
  console.log(`Copied countries-${res}.json`);
}

// Remove the old 110m file — superseded by the 50m default above.
const oldFile = path.join(outDir, 'countries-110m.json');
if (fs.existsSync(oldFile)) {
  fs.unlinkSync(oldFile);
  console.log('Removed old countries-110m.json');
}
