# Where have you been?

Search for countries you've travelled to, see them light up on a world map, and get a fun or
humorous fact about each one. Built from `SPEC.md`.

## Status

This is a v1 implementation of the spec's core loop (search → add → map → fact), built as a
**local-first, no-login** app: your visited-country list lives in `localStorage`, matching the
"anonymous/local mode" option discussed in `SPEC.md` §9.2. Auth, a backend, public share links and
sharing/export are not implemented yet — see `SPEC.md` for the full v1/v2 scope.

## Stack

- Vue 3 (`<script setup>`, TypeScript) + Vite
- Pinia for the visited-countries store (persisted to `localStorage`)
- Vue Router for the dashboard (`/`) and per-country detail pages (`/country/:code`)
- D3 (`d3-geo`, `d3-zoom`) + `topojson-client` rendering `world-atlas` TopoJSON directly in a Vue
  component (no React-specific map library needed), with click/drag-to-pan and scroll/pinch/button
  zoom
- `@fontsource-variable/fraunces` (headings) + `@fontsource-variable/plus-jakarta-sans` (body),
  self-hosted so there's no external font-CDN dependency at runtime

## Data

`scripts/generate-data.mjs` is a one-off build script (not run at app runtime) that merges several
public npm datasets — `world-atlas` (map shapes + ISO numeric codes), `i18n-iso-countries`
(ISO 3166-1 alpha-2 codes), `countries-list` (names/aliases/capitals/continents) and `country-json`
(population, area, national dish, government type, climate, landlocked flag) — into:

- `src/data/countries.generated.ts` — the 175 countries/territories the map and search use
- `src/data/facts.generated.ts` — 2–4 facts per country, a mix of hand-curated facts for ~40
  well-known countries and templated facts generated from the merged dataset

Re-run it with `node scripts/generate-data.mjs` if you update those npm packages or want to
hand-edit the curated facts in the script. See the script's comments for the ISO-code decisions
made for Kosovo, Northern Cyprus and Somaliland (SPEC.md §10).

`scripts/generate-map-assets.mjs` prepares the map's own static assets into `public/data/`:

- `countries-50m.json` — the default country-border resolution (noticeably smoother than the
  original 110m)
- `countries-10m.json` — a higher-detail border set the map fetches lazily and swaps in once the
  user zooms in past ~2.5×, for crisp close-up edges without penalising first load
- `physical-features.json` — rivers and lakes (from Natural Earth via `sane-topojson`), decoded to
  plain GeoJSON and coordinate-rounded to ~100m precision to keep the file small; rendered as a
  decorative layer that fades in once zoomed in, so it doesn't clutter the world-view

Re-run it with `node scripts/generate-map-assets.mjs` if you update `world-atlas` or
`sane-topojson`.

## Development

```sh
npm install
npm run dev     # start the dev server
npm run build   # type-check (vue-tsc) + production build
```

`scripts/smoke-test*.mjs` are Playwright smoke tests: `smoke-test.mjs` and `smoke-test-2.mjs` cover
search → add → fact → undo, map click add/remove, the accessible list-view fallback, and
localStorage persistence; `smoke-test-zoom.mjs` covers the zoom controls; `smoke-test-detail.mjs`
covers the 50m→10m detail upgrade and the rivers/lakes fade-in. Run `npm run dev` in one terminal,
then `node scripts/smoke-test.mjs` (etc.) in another (requires the `playwright` devDependency,
already installed).
