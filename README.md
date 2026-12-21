# Tripmapr

*where ya been?*

Search for countries you've travelled to, see them light up on a world map, and get a fun or
humorous fact about each one. Built from `SPEC.md`.

## Features

- **Map:** an interactive world map of 239 countries and territories. Pan by dragging; zoom with
  the scroll wheel, pinch or the buttons, up to 256×, so microstates like Monaco and Malta can be
  clicked directly. Border detail sharpens automatically once you zoom in.
- **Search** handles aliases and accents (try "Holland" or "Cote d'Ivoire"). Picking a result
  marks it visited, with an Undo popup, and flies the map to the country.
- **Country panel:** clicking a country opens a panel over the map with **Facts** (capital, a
  rotating fun fact, mark or unmark as visited) and an **All countries** list that works without
  the map. Each country also has a full details page (`/country/:code`) with a locator globe.
- **Stats:** countries visited, the percentage of the world's countries and of its population,
  and continents covered. Your visited list is grouped by continent, and continent filters dim
  the rest of the map.
- **Accounts (optional):** sign in with Google to sync across devices, keep multiple lists, and
  share any list as a public, read-only page (`/?share=<uid>`, plus `&list=<listId>` for extra
  lists). Signed
  out, your list is kept in `localStorage`, and it merges into your account when you sign in.
  You can delete your account and all its data from the sidebar. In apps' built-in browsers
  (Instagram, Facebook…), where Google blocks sign-in, the app says so and offers to copy the
  link for a regular browser.
- **Light and dark themes** and a phone layout (a full-screen map with bottom sheets).
- **Installable** as a web app ("Add to Home Screen" on iOS, "Install app" on Android and desktop
  Chrome). It opens full-screen with its own icon and respects the notch and home indicator.

## Stack

- Vue 3 (`<script setup>`, TypeScript) + Vite, Pinia, Vue Router
- D3 (`d3-geo`, `d3-zoom`) + `topojson-client` rendering `world-atlas` TopoJSON as SVG, with no
  map library
- Firebase: Auth (Google sign-in) and Firestore (lists and shares). Security rules are in
  `firestore.rules`.
- Font Awesome icons. Space Grotesk (headings) and Plus Jakarta Sans (body) are self-hosted via
  `@fontsource-variable`.

## Data

`scripts/generate-data.mjs` is a one-off build script; it doesn't run when the app runs. It
merges several public npm datasets into the static reference data the app ships with:

- `world-atlas`: map shapes and ISO numeric codes. It uses the 10m set, which includes small
  countries the 110m set leaves out.
- `i18n-iso-countries`: ISO 3166-1 alpha-2 codes
- `countries-list`: names, aliases, capitals and continents
- `country-json`: population, area, national dish, government type, climate and landlocked flag

It writes two files:

- `src/data/countries.generated.ts`: the 239 countries and territories that the map and search
  use
- `src/data/facts.generated.ts`: 2–4 facts per country. About 40 well-known countries have
  hand-curated facts; the rest are generated from templates using the merged data.

Don't edit those files by hand. Change the script and re-run `node scripts/generate-data.mjs`.
The script's comments explain the decisions made for Kosovo, Northern Cyprus and Somaliland
(SPEC.md §10). Map features with no ISO numeric code are matched by name, and the few that
aren't countries stay visible on the map but can't be clicked.

`scripts/generate-map-assets.mjs` copies the map's border data into `public/data/`:

- `countries-50m.json`: the default resolution, loaded first
- `countries-10m.json`: a higher-detail set, fetched once you zoom in past about 2.5×. Shapes in
  it that look corrupt are skipped.

Re-run it with `node scripts/generate-map-assets.mjs` if you update `world-atlas`.

`scripts/generate-brand-assets.mjs` renders the brand images in `public/brand/` with Playwright
and the app's own fonts:

- `apple-touch-icon.png`: the home-screen icon
- `og-image.png`: the link-preview card
- `logo-dark.png` and `logo-light.png`: the logo for dark and light backgrounds

Re-run it after changing the logo. The favicon, `public/favicon.svg`, is hand-written.

## Development

```sh
npm install
npm run dev     # start the dev server (http://localhost:5173)
npm run build   # type-check (vue-tsc) + production build into docs/
```

### Deployment

The site is hosted on GitHub Pages from the committed `docs/` folder, at `/tripmapr/` (https://nuvmo.github.io/tripmapr/)
(the production `base` in `vite.config.ts`). Run `npm run build` and commit `docs/` along with
your source changes. `public/404.html` redirects deep links such as `/country/FR` back into the
single-page app. GitHub Pages serves that page with HTTP 404, and link-preview services ignore
404s, so share links use the home URL's query string (`/?share=…`), which returns 200.

Firestore rules only take effect once deployed. `firebase.json` and `.firebaserc` are set up for
the project, so you can either run `npx firebase-tools deploy --only firestore:rules` or paste
`firestore.rules` into the Firebase console.

### Admin report

`npm run admin` prints every user, their lists (country and continent counts) and their share
links, plus the most-listed countries. Add `--countries` for each list's countries,
`--user <uid>` for one person, or `--json`. It's a local, read-only script using the Firebase
Admin SDK with your own Google credentials, and nothing to do with the web app. One-time setup:

```sh
gcloud auth application-default login
gcloud auth application-default set-quota-project tripmapr-98eb7
```

### Smoke tests

`scripts/smoke-test*.mjs` are Playwright smoke tests that run against the dev server:

| Script | Covers |
| --- | --- |
| `smoke-test.mjs` | Search, adding a country, facts, Undo |
| `smoke-test-2.mjs` | Map click add/remove, the list view fallback, `localStorage` persistence |
| `smoke-test-select.mjs` | Map clicks select without adding; search picks add |
| `smoke-test-clear.mjs` | Clicking the ocean clears the selection and closes the facts panel |
| `smoke-test-zoom.mjs` | Zoom controls |
| `smoke-test-detail.mjs` | The 50m → 10m detail upgrade |

Run `npm run dev` in one terminal, then `node scripts/smoke-test.mjs` (etc.) in another. The
tests print what they observe, with "(should be …)" hints and any console errors, rather than
failing on assertions.
