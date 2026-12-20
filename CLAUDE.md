# CLAUDE.md

Notes for Claude when working in this repo: how the app is built, what's fragile, and how
we work together. Keep this file current when you change something it describes.

## What this is

**Tripmapr** ("where ya been?") — a travel tracker. Search for or click countries you've visited, see
them fill in on a world map, get stats and fun facts per country. Vue 3 + Vite SPA, deployed
to GitHub Pages; optional Google sign-in with Firestore sync, multiple lists and public
read-only share links. `SPEC.md` is the original product spec.

**Naming:** the product is **Tripmapr**, with the tagline "where ya been?" (lowercase,
"ya" emphasised). The repo is `nuvmo/tripmapr` (renamed from `where-have-you-been`), and the site is served
at https://nuvmo.github.io/tripmapr/. The Firebase project is `tripmapr-98eb7`. It replaced
the original `where-have-you-been-cfbf3`, and data in the old project wasn't migrated. The old
name lives on only in the `wyb:` localStorage keys, which must **not** be renamed: that would
wipe signed-out users' lists.

`README.md` is the user-facing overview (features, data pipeline, deployment, smoke tests). Keep
it in step with notable feature changes.

## Commands

```sh
npm run dev      # Vite dev server at http://localhost:5173 (base path "/")
npm run build    # vue-tsc type-check + production build into docs/
node scripts/generate-data.mjs        # regenerate src/data/*.generated.ts
node scripts/generate-map-assets.mjs  # copy world-atlas 50m/10m TopoJSON into public/data/
```

- `npm run build` writes to **`docs/`**, which is committed: GitHub Pages serves the site from
  `docs/` at `/tripmapr/` (production base path, set in `vite.config.ts`). Rebuild
  after source changes so `docs/` stays in sync; old hashed bundles get deleted, which is expected.
- `public/404.html` is the SPA redirect trick so deep links (`/country/FR`, `/share/...`) work on
  GitHub Pages; `index.html` restores the path before the router runs.
- No unit test runner. Testing is Playwright **smoke tests** in `scripts/smoke-test*.mjs` that
  expect the dev server on port 5173: start it in the background
  (`npx vite --port 5173 --strictPort`), run `node scripts/smoke-test*.mjs`, then stop it
  (`pkill -f "vite --port 5173"`). They print values with "(should be N)" hints and page/console
  errors rather than asserting, so read the output.

## Stack

- Vue 3 `<script setup>` + TypeScript, Pinia, Vue Router (history mode)
- d3-geo / d3-zoom / topojson-client rendering `world-atlas` TopoJSON as SVG (Natural Earth 1
  projection), no map library
- Firebase v13: Auth (Google popup) + Firestore. Config is in `src/lib/firebase.ts` (public web
  config, not secret)
- Font Awesome (icons must be registered in `src/lib/icons.ts` before use with `<FontAwesomeIcon>`)
- Fonts: Space Grotesk (headings, `--font-heading`) and Plus Jakarta Sans (body), self-hosted via
  `@fontsource-variable`

## Layout of the code

- `src/views/`
  - `Dashboard.vue` (`/`): sidebar + map + overlay panel, toasts, sharing, welcome card
  - `CountryDetail.vue` (`/country/:code`): full details with a `LocatorMap` globe
  - `ShareView.vue` (`/share/:uid/:listId?`): read-only shared list
- `src/components/`
  - `AppHeader.vue`: mesh-gradient header with sign-in and theme toggle (dashboard and detail page;
    ShareView has its own header with the same gradient)
  - `ThemeToggle.vue`: the light/dark switch, used in `AppHeader` and the share page header
  - `SheetSidebar.vue`: the left sidebar on desktop; on phones (≤760px) a bottom sheet with a
    collapsed "peek" of height `--drawer-peek`
  - `WorldMap.vue`: the SVG map. Exposes `focusCountry(code, obstructionRects, zoom)`
  - `CountryPanel.vue`: overlay panel on the map's right with Facts / All countries tabs, plus
    the "All countries" launcher button; a bottom sheet on phones
  - `FactCard`, `CountryListView`, `VisitedList` (grouped by continent, collapsible),
    `StatsPanel`, `SearchBox`, `ListSwitcher`, `LocatorMap`
- `src/stores/`
  - `visited.ts`: lists, entries, Firestore sync and sharing
  - `auth.ts`
  - `theme.ts`: sets `data-theme` on `<html>`
- `src/lib/`
  - `mapData.ts`: cached feature loader, `topoKey`, `largestPolygon`
  - `continents.ts`: names and display order
  - `stats.ts`, `search.ts`, `icons.ts`, `firebase.ts`
- `src/data/*.generated.ts`: **generated, don't hand-edit** (change `scripts/generate-data.mjs`
  and re-run).
- `src/App.vue`: wraps the router view in `<KeepAlive include="Dashboard,ShareView">` so going to
  a detail page and back keeps the panel, selection, zoom and scroll. Share pages are keyed by
  path.

## Data and map gotchas (learned the hard way)

- **Country list source.** `generate-data.mjs` reads world-atlas **10m** (the 110m file omits
  microstates like Malta and Andorra). There are 239 countries and territories. The script must
  reproduce the existing files byte-for-byte when inputs are unchanged. Check `git diff src/data`
  after re-running, and confirm existing countries and facts didn't change.
- **Features without an ID.** Some map features have no ISO numeric ID: Kosovo, N. Cyprus,
  Somaliland, Siachen, Indian Ocean Ter., and others. `String(f.id)` turns all of them into
  `"undefined"`, so they collide.
  - Always use `topoKey()` from `src/lib/mapData.ts`; the generator has a matching copy, so keep
    them in sync. Kosovo's topoId is `name:Kosovo`.
  - Shapes with no country (N. Cyprus, Somaliland, etc.) are deliberately non-interactive
    (SPEC §10).
- **Duplicate IDs.** Ashmore and Cartier Is. shares Australia's ID `036`, in both the 50m and
  10m data. The generator dedupes by alpha-2 code. In `WorldMap.vue`, every per-feature lookup
  must use `featureKey()` (topoId + name), never topoId alone. Keying by topoId once made
  fly-to aim at the reef and made the 10m upgrade replace mainland Australia with the reef's
  outline.
- **Fly-to framing.** `focusBounds()` fits the country's largest polygon plus any polygons at
  least 3% of its size and within 1.5× its diagonal. That gives Japan's main islands, France
  without French Guiana, and the USA with Alaska.
- **Resolution switching.** The map loads 50m first and swaps to 10m past 2.5× zoom.
  - Some 10m features are corrupt (e.g. the Maldives spans the globe). `isSaneUpgrade` rejects
    them.
  - Gibraltar, Tuvalu and U.S. Minor Outlying Is. exist only in 10m and are appended on upgrade.
    U.S. Minor Outlying Is. fails the sanity guard, so it never gets a shape; it's search-only.
- **Zoom.** Max zoom is 256× and each button press doubles or halves it. That's how tiny
  countries become clickable. The user explicitly rejected dot markers for small countries, so
  don't reintroduce them.
- **Antarctica.** It's excluded from the projection's fit so the rest of the world is bigger, but
  `translateExtent` extends down so you can pan to it.
- **Selected outline.** It's drawn as a separate overlay path on top of all shapes. Stroking the
  shape itself got half-covered by neighbours drawn later.
- **Map coordinates.** Zoom transforms are in viewBox units (960×500). `focusCountry` converts
  screen rects of overlays (the panel, phone sheets) into viewBox space to centre the country in
  the visible area. It fits the **largest polygon**, so France fits mainland France, not French
  Guiana.

## Firebase / Firestore

- **Data model:**
  - Main list at `visited/{uid}` as `{entries, name}`.
  - Extra lists at `visited/{uid}/lists/{listId}` as `{name, entries, createdAt}`.
  - Public shares at `shares/{uid}` for the main list and `shares/{uid}/lists/{listId}` for the
    others, as `{entries, displayName, listName}`.
  - The main list ID is `'main'` (`MAIN_LIST_ID`). It keeps the original paths so old data and
    share links still work.
- **Signed out:** only the main list, from `localStorage` (`wyb:visited`). It's merged into the
  cloud copy on sign-in. The active list ID is stored in `wyb:activeList`.
- **Echo suppression:** `lastPushedJson` per list, so the store ignores its own Firestore
  snapshots coming back.
- **Rules:** `firestore.rules` changes do nothing until deployed.
  - `firebase.json` and `.firebaserc` point at project `tripmapr-98eb7`. There's no
    Firebase CLI installed, so the user deploys via the console or
    `npx firebase-tools deploy --only firestore:rules` (needs their login).
  - To check whether rules are live without auth, make two unauthenticated GETs against
    `https://firestore.googleapis.com/v1/projects/tripmapr-98eb7/databases/(default)/documents/...`:
    - `shares/probe/lists/probe` should return 404 (public read allowed).
    - `visited/probe` should return 403 (private).
    If both return 404, the project is on the console's open "test mode" rules instead.
  - Sign-in setup is visible via the public endpoint
    `identitytoolkit/v3/relyingparty/getProjectConfig?key=<apiKey>`, which lists the authorised
    domains. To check a provider is enabled, POST `accounts:createAuthUri` with its `providerId`.
- **Errors:** sync failures set `visited.syncError`, which the sidebar shows. Don't let Firestore
  promises go uncaught in click handlers.

## UI conventions

- **Theme tokens.** Colours are CSS custom properties in `src/style.css` (`--color-*`,
  `--color-header-bg`, `--header-mesh`), with a `[data-theme='dark']` override block. Every new
  colour needs a light and a dark value. Use `color-mix()` with tokens for tints rather than new
  hex values where possible.
- **Overlays never resize the map.** The country panel floats over the map (the user asked for
  this). Containers use `.has-country-panel` / `--open`, which set `--map-right-inset` so the zoom
  controls and continent filters slide clear.
- **Phones (≤760px):**
  - The map is full-screen, the sidebar is a bottom sheet, and the country panel is a bottom
    sheet above it (z-index 15 > 12).
  - Toasts sit at the top, under the header.
  - Map padding-bottom and the launcher position use `--drawer-peek`.
- **Selecting a country:**
  - From search, lists or suggestions: fly to it (`selectCountry(code)` → `focusCountry(..., true)`).
  - From a map click: only pan if it's hidden under an overlay (`'reveal'` mode).
- **Undo.** Destructive actions (remove a country) show an Undo toast. Keep that consistent.
- **Touch targets** are at least 32px, and bigger under `@media (pointer: coarse)`.
- **Visited signalling.** Visited countries get a fill and a darker stroke, not colour alone.
- **Header.** No flags in the header. It uses the mesh gradient (`--header-mesh`). It's
  **always dark**, whatever theme is selected: it has the `.always-dark` class (AppHeader and
  ShareView's header), which reuses the dark theme's values from the `[data-theme='dark']` block
  in `style.css`. Everything else follows the user's theme.
- **Dark is the default theme**, regardless of the OS setting. A theme picked with the toggle
  (`wyb:theme` in `localStorage`) wins. The default is set in two places that must agree: the
  pre-paint script in `index.html` and `loadInitialTheme()` in `src/stores/theme.ts`.

## How we work (user preferences)

- **Visual verification.** The user iterates on UI by looking at the result, so verify visually:
  - Take Playwright screenshots, put them in the session scratchpad, and look at them before
    reporting.
  - Cover desktop (1440 and 1024), phone (390–400px), and light and dark themes.
  - The scratchpad is outside the repo, so import Playwright by absolute path:
    `<repo root>/node_modules/playwright/index.mjs`.
- **Testing signed-in UI.** Google sign-in can't be automated. Fake it in Playwright through Pinia:
  `document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('auth'|'visited')`
  (set `auth.user`, call `visited.add(...)`). Say clearly in the report that real Firestore
  wasn't exercised.
- **Checks before reporting.** Run `npm run build` (type-check) and all smoke tests. Update a
  smoke test when a UI change intentionally breaks its selectors, and say so in the report.
- **Git.** Don't commit or push unless asked; the user reviews first. Commits so far bundle the
  rebuilt `docs/` with the source change.
- **Reports.** Keep them concise: what changed, how it was verified, what wasn't verified, and
  any trade-offs or follow-ups as options rather than doing them unasked.
- **Bugs.** When the user reports one, find the root cause and check for the same class of bug
  elsewhere. For example, the "Kosovo dot near Cyprus" bug was really every ID-less feature
  sharing one key, and auditing all the dots also found Australia's stray one.
- **Design requests are often iterative** ("try another one"). Change one thing, show it, and
  offer to adjust.
