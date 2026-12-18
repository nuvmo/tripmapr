// One-off build script: prepares the static map assets served from public/data/.
// Not run at app runtime. Re-run with `node scripts/generate-map-assets.mjs` if the
// source npm packages (world-atlas, sane-topojson) are updated.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feature } from 'topojson-client';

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

// Physical features (rivers, lakes) for in-map decoration, from Natural Earth via
// sane-topojson. Decoded to plain GeoJSON here (rather than shipped as topojson)
// since it's just two unrelated layers — no meaningful arc-sharing to exploit, and
// it keeps the runtime map component simpler (no topojson parsing for this layer).
const physical = JSON.parse(
  fs.readFileSync(path.join(root, 'node_modules/sane-topojson/dist/world_50m.json'), 'utf-8'),
);

const rivers = feature(physical, physical.objects.rivers);
const lakes = feature(physical, physical.objects.lakes);

// Round coordinates to ~100m precision — plenty for decorative lines/lakes at the
// zoom levels this map supports, and it roughly halves the JSON size vs. the
// full double-precision floats feature() produces.
const PRECISION = 3;
function roundCoords(node) {
  if (typeof node[0] === 'number') {
    return node.map((n) => Math.round(n * 10 ** PRECISION) / 10 ** PRECISION);
  }
  return node.map(roundCoords);
}
function roundGeometry(fc) {
  for (const f of fc.features) {
    f.geometry.coordinates = roundCoords(f.geometry.coordinates);
  }
  return fc;
}

fs.writeFileSync(
  path.join(outDir, 'physical-features.json'),
  JSON.stringify({ rivers: roundGeometry(rivers), lakes: roundGeometry(lakes) }),
);
console.log(`Wrote physical-features.json (${rivers.features.length} rivers, ${lakes.features.length} lakes)`);
