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
at https://nuvmo.github.io/tripmapr/. The Firebase project has also changed: it's now
**`tripmapr-98eb7`** (see the Firebase section). localStorage keys use the `tripmapr:` prefix
and are defined in `src/lib/storage.ts`. They replaced the old `wyb:` keys on 2026-12-20, and by
the user's choice there was no migration, so values stored under the old keys were dropped.

`README.md` is the user-facing overview (features, data pipeline, deployment, smoke tests). Keep
it in step with notable feature changes.

## Commands

```sh
npm run dev      # Vite dev server at http://localhost:5173 (base path "/")
npm run build    # vue-tsc type-check + production build into docs/
node scripts/generate-data.mjs        # regenerate src/data/*.generated.ts
node scripts/generate-map-assets.mjs  # copy world-atlas 50m/10m TopoJSON into public/data/
node scripts/generate-brand-assets.mjs  # render public/brand/*.png (icon, link preview, logos)
```

- `npm run build` writes to **`docs/`**, which is committed: GitHub Pages serves the site from
  `docs/` at `/tripmapr/` (production base path, set in `vite.config.ts`). Rebuild
  after source changes so `docs/` stays in sync; old hashed bundles get deleted, which is expected.
- `public/404.html` is the SPA redirect trick so deep links (e.g. `/country/FR`) work on
  GitHub Pages; `index.html` restores the path before the router runs.
- No unit test runner. Testing is Playwright **smoke tests** in `scripts/smoke-test*.mjs` that
  expect the dev server on port 5173: start it in the background
  (`npx vite --port 5173 --strictPort`), run `node scripts/smoke-test*.mjs`, then stop it
  (`pkill -f "vite --port 5173"`). They print values with "(should be N)" hints and page/console
  errors rather than asserting, so read the output.
- **Port 5173 may not be Tripmapr.** The user runs other Vite projects (e.g. their portfolio
  site) that can hold 5173, and `--strictPort` then fails, or tests silently hit the wrong
  site and time out waiting for the map. Check the page `<title>`. If it's taken, run Tripmapr
  on a spare port (e.g. 5199), with copies of the smoke tests pointed at it. Never kill a
  server you didn't start.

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
  - Any other path redirects to `/` (catch-all route in `src/router/index.ts`)
  - `ShareView.vue`: read-only shared list at **`/?share=<uid>&list=<listId>`** (`list` is
    omitted for the main list). `App.vue` renders it instead of the Dashboard when the home URL
    has `?share`. Build and parse these URLs only through `src/lib/shareLinks.ts`. There's no
    `/share/…` path route: the app wasn't public yet, so the old format was simply dropped.
    - Why the query string: on GitHub Pages any path route is served by `404.html` with HTTP
      404, and link-preview services discard 404s, so shares got no preview. The home URL
      returns 200 with the OG tags. Previews are still the generic card, because crawlers don't
      run JS. Per-list previews would need hosting with edge functions (e.g. Cloudflare Pages);
      that was offered as a later option.
- `src/components/`
  - `AppHeader.vue`: the always-dark mesh-gradient header (dashboard and detail page): sign-in on
    the left, `BrandMark` centred, `ThemeToggle` on the right. ShareView has its own header with
    the same styling (see UI conventions).
  - `BrandMark.vue`: the Tripmapr wordmark and tagline, linking home (`tag="h1"` in `AppHeader`;
    a `<div>` in the share header, where the list name is the `<h1>`)
  - `PinMark.vue`: the map pin that dots the "i" in the wordmark; also the app icon
  - `ThemeToggle.vue`: the light/dark switch, used in `AppHeader` and the share page header
  - `SheetSidebar.vue`: the left sidebar on desktop; on phones (≤760px) a bottom sheet with a
    collapsed "peek" of height `--drawer-peek`
  - `WorldMap.vue`: the SVG map. Exposes `focusCountry(code, obstructionRects, zoom)`
  - `CountryPanel.vue`: overlay panel on the map's right with Facts / All countries tabs, plus
    the "All countries" launcher button; a bottom sheet on phones
  - `VisitedList.vue`: visited countries grouped by continent. Groups start **collapsed**. Adding
    a country opens its continent's group, via `visited.$onAction('add')`: search, "Mark as
    visited", the All countries list, and Undo. It's deliberately hooked to the action, not to
    the entries, so loading, cloud sync and switching lists don't open groups.
  - `FactCard`, `CountryListView`, `StatsPanel`, `SearchBox`, `ListSwitcher`, `LocatorMap`
- `src/stores/`
  - `visited.ts`: lists, entries, Firestore sync and sharing
  - `auth.ts`
  - `theme.ts`: sets `data-theme` on `<html>`
- `src/lib/`
  - `mapData.ts`: cached feature loader, `topoKey`, `largestPolygon` (used by `LocatorMap`)
  - `continents.ts`: names and display order
  - `storage.ts`: localStorage key names
  - `pageTitle.ts`: `usePageTitle()`, which sets the browser tab title to "<title> · Tripmapr"
    and is KeepAlive-safe
  - `stats.ts`, `search.ts`, `icons.ts`, `firebase.ts`
- `src/data/*.generated.ts`: **generated, don't hand-edit** (change `scripts/generate-data.mjs`
  and re-run).
- `src/App.vue`: wraps the router view in `<KeepAlive include="Dashboard,ShareView">` so going to
  a detail page and back keeps the panel, selection, zoom and scroll. Each shared list is keyed
  `share:<uid>:<listId>`.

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
  the visible area. It frames the area from `focusBounds()` (above) and caps fly-to zoom at 64×.

## Firebase / Firestore

- **Project:** `tripmapr-98eb7`, set in `src/lib/firebase.ts` and `.firebaserc`. The user
  changed it on 2026-12-20 from the original `where-have-you-been-cfbf3`, editing the config
  themselves.
  - **Old data:** nothing was migrated from the old project. Earlier cloud lists and share links
    don't exist in the new one. A migration would need the user's admin credentials for both
    projects.
  - **Verified setup:** Firestore created, our rules deployed, Google sign-in enabled, and
    `nuvmo.github.io` an authorised domain. Re-check with the probes below if sign-in or sync
    breaks.
- **Data model:**
  - Main list at `visited/{uid}` as `{entries, name}`.
  - Extra lists at `visited/{uid}/lists/{listId}` as `{name, entries, createdAt}`.
  - Public shares at `shares/{uid}` for the main list and `shares/{uid}/lists/{listId}` for the
    others, as `{entries, displayName, listName}`.
  - The main list ID is `'main'` (`MAIN_LIST_ID`). It uses the original pre-multi-list paths;
    keep that layout.
- **Signed out:** only the main list, from `localStorage` (`tripmapr:visited`). It's merged into the
  cloud copy on sign-in. The active list ID is stored in `tripmapr:activeList`.
- **Echo suppression:** `lastPushedJson` per list, so the store ignores its own Firestore
  snapshots coming back.
- **Rules:** `firestore.rules` enforces ownership **and document shape**: only the fields the app
  writes, `entries` a list of at most 300, text fields length-capped (list names 60, display
  name 100), and list IDs at most 40 chars. The rules language has no loops, so individual
  entries aren't checked. **If the store ever writes a new field, add it to the rules or the
  write will be rejected.**
  - **Testing rules:** run them in the Firestore emulator with
    `npx firebase-tools emulators:exec --only firestore --project demo-tripmapr "node <test>"`.
    Write the test with the app's own Firebase SDK and
    `connectFirestoreEmulator(db, '127.0.0.1', 8080, { mockUserToken: { user_id } })`. It last
    passed 31 allow/deny cases on 2026-12-21.
  - **Emulator caveats:** it needs Java (**25+** since firebase-tools 16), and this machine has
    none (only Apple's stub). Download a portable Temurin JRE into the scratchpad and set `JAVA_HOME`/`PATH`. The sandbox also
    blocks `~/.config`, so set `HOME` and `XDG_CONFIG_HOME` to a scratch folder. Delete the
    `firestore-debug.log` it leaves in the repo.
- **Deploying:** `firestore.rules` changes do nothing until deployed.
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
- **Sign-in errors:** `auth.signIn()` maps Firebase error codes to friendly messages in
  `auth.error`, shown in the sidebar (closing the popup isn't an error).
- **In-app browsers:** Google blocks sign-in in apps' built-in webviews (Instagram, Facebook,
  Messenger, TikTok…: "403 disallowed_useragent"), and that's where share links get opened.
  `src/lib/inAppBrowser.ts` detects them by user agent. Sign-in then doesn't open Google at
  all: the sidebar explains and offers "Copy link to this page". Only list known webviews;
  apps using Safari View Controller / Custom Tabs (e.g. WhatsApp) work and mustn't match.
- **Account deletion:** "Delete my account" (signed-in sidebar, inline two-step confirm) calls
  `auth.deleteAccount()`: `visited.deleteAllData()` removes every list and share doc plus the
  local copy, then `deleteUser`, re-authenticating with a popup if Firebase demands a recent
  login. Share panel text tells people a share shows the list and their display name.
- **Admin report:** `npm run admin` (`admin/report.mjs`) prints every user, their lists,
  country counts and share links. Flags: `--countries`, `--user <uid>`, `--json`.
  - It uses the **Admin SDK** (dev dependency `firebase-admin`), which bypasses the rules, with
    the user's own gcloud Application Default Credentials (`gcloud auth application-default
    login` + `set-quota-project tripmapr-98eb7`). No key files; `.gitignore` blocks them anyway.
  - It's deliberately **not part of the web app**: an in-app admin view would need an admin
    exception in the rules, and hiding a page with `import.meta.env.DEV` protects no data.
    Never add admin reads to the app or the rules.
  - It imports `src/data/countries.generated.ts` and `src/lib/continents.ts` directly (Node 22.6+
    strips TS types), so those must stay free of non-erasable TS syntax (enums, namespaces).
  - Test it against the emulators (`FIRESTORE_EMULATOR_HOST` / `FIREBASE_AUTH_EMULATOR_HOST`
    switch it over). The auth emulator only starts with an `emulators.auth` block in
    `firebase.json`; use a scratch copy via `--config` rather than changing the repo's.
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
  - **Never size things with plain `vh`.** On iOS browsers (Safari, Brave…) `vh` is the height
    with the browser bars hidden, so an `82vh` sheet ran off the top of the screen in Brave,
    hiding its handle and the panel's close button. Use `var(--visible-height)` (`100dvh`, with
    a `100vh` fallback). Cap bottom sheets at `var(--sheet-max-height)` so their top stays
    below the header.
  - Test in WebKit, the engine every iOS browser uses. Install it with
    `PLAYWRIGHT_BROWSERS_PATH=<scratchpad>/pw-browsers npx playwright install webkit`, then run
    with `pw.webkit.launch()` and the same env var. Playwright can't show real browser bars or
    the on-screen keyboard, so also test short viewports (e.g. 390×520) and confirm on a device.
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
- **Header height.** Both headers (AppHeader and the share header) use a fixed
  `height: var(--app-header-height)`, which is 4.5rem on desktop and 3.5rem on phones, defined
  in `style.css`. Keep it that way so pages don't jump.
- **Share page header.** On desktop it's a three-column grid: list name on the left (the `<h1>`,
  truncated, with the owner line under it), `BrandMark` centred, and "Track your own trips" +
  `ThemeToggle` on the right. On phones the header matches the main one (brand centred, toggle
  right). The list name, owner line and "Try Tripmapr" move to a `.share__subbar` below it.
  The title text is computed once (`titleText`/`subtitleText`) and rendered in both places;
  the hidden copy is `display: none`, so only one `<h1>` is exposed.
- **Dark is the default theme**, regardless of the OS setting. A theme picked with the toggle
  (`tripmapr:theme` in `localStorage`) wins. The default and the key are used in two places that
  must agree: the pre-paint script in `index.html` and `src/stores/theme.ts`, which takes the key
  from `STORAGE_KEYS`.

## Brand

- **Wordmark:** "Tr**ı**pmapr" in Space Grotesk 700. The "i" is a **pushpin**: the font's
  dotless `ı` is the needle, and `PinMark` adds the rest of the needle plus a round head (0.24em
  across, top at 0.76em, clearing x-height). The "i" has 0.02em of extra side spacing so the
  head clears the "r". The user rejected an earlier teardrop map-pin dot as looking off, and the
  current geometry was picked from rendered variants.
  - The pin's head is **red** (`--color-pin`: `#ff5a52` on dark, `#d63c3c` on light), like a
    classic pushpin. The needle keeps the letter's green. The icon uses the same red head over a
    green needle.
  - Colours: "Trip" in `--color-accent-strong`, "mapr" in `--color-text`. The user chose this
    split, reversed from the earlier "mapr" accent.
  - Tagline: "where *ya* been?" in Plus Jakarta Sans, right-aligned under the name, with a
    **real** italic. `main.ts` imports `wght-italic.css`; without it the browser fakes the slant.
  - Screen readers get "Tripmapr: where ya been?"; the drawn letters are `aria-hidden`.
- **Phones:** the tagline is 12px on phones and hidden below 360px wide. Tracking loosens to
  -0.015em on phones.
- **Light backgrounds:** the logo works there automatically, because the colours are theme tokens
  and the light accent is the dark green.
- **Assets:**
  - `public/favicon.svg` is hand-written. It draws a **bolder** version of the pushpin (bigger
    head, needle point) on a `#141a20` tile, because the wordmark's thin proportions vanish at
    16px. Its pin must match `ICON_PIN` in the generator script.
  - `public/brand/*.png` (apple-touch-icon, og-image 1200×630, logo-dark/light) are generated
    by `scripts/generate-brand-assets.mjs`. Re-run it after any logo change.
- **Link previews:** `index.html` carries Open Graph and Twitter tags with absolute
  `https://nuvmo.github.io/tripmapr/...` URLs. Share links (`/?share=…`) are served from it with
  200, so they get the generic card. `public/404.html` has no preview tags: everything served
  through it returns 404, which unfurlers skip.
- **Installable web app:** `public/manifest.webmanifest` sets the name, `short_name`
  "Tripmapr", standalone display and the dark `#141a20` colours. It uses **relative** URLs
  (`./`, `brand/...`) so the same file works at `/` in dev and `/tripmapr/` in production.
  - Icons: `icon-192`, `icon-512` (rounded tile) and `icon-maskable-512` (full-bleed, pin scaled
    to 80% inside the safe zone), all generated by `generate-brand-assets.mjs`.
  - iOS tags: `apple-mobile-web-app-title` and `status-bar-style: black-translucent`, so the
    dark header shows under the clock.
  - Chrome reported no installability errors (checked via CDP `Page.getInstallabilityErrors`
    against the production build). There's no service worker, so no offline support; offline
    was offered as a later option.
  - **Unverified:** Firebase Google sign-in (popup) inside an installed iOS home-screen app.
    It's a known trouble spot, so check it on a device.
- **Safe areas:** `viewport-fit=cover` is on, so when installed the app draws under the notch
  and home indicator.
  - Layout pads with `--safe-top`/`--safe-bottom` (`env(safe-area-inset-*)`, 0 in a normal
    browser). Headers grow by `--safe-top`, and their absolutely positioned buttons centre at
    `50% + safe-top/2`.
  - `--drawer-peek`, sheet content and panel bodies include `--safe-bottom`, and the toast and
    `--sheet-max-height` include `--safe-top`. Anything new fixed to the top or bottom edge
    must do the same.
  - To test, override the two variables (e.g. 47px/34px) in WebKit.
- **Tab titles:** pages use `usePageTitle()`: "Japan · Tripmapr", "<list name> · Tripmapr",
  otherwise "Tripmapr — where ya been?".

## How we work (user preferences)

- **Visual verification.** The user iterates on UI by looking at the result, so verify visually:
  - Take Playwright screenshots, put them in the session scratchpad, and look at them before
    reporting.
  - Cover desktop (1440 and 1024), phone (390–400px), and light and dark themes.
  - The scratchpad is outside the repo, so import Playwright by absolute path:
    `<repo root>/node_modules/playwright/index.mjs`.
  - Start the dev server with its output going to a log, and wait for Vite's `ready` line before
    running scripts. Polling with curl can pass too early.
  - **Share pages** need a real shared list, so test them by injecting state (**dev server
    only**: `__vueParentComponent` doesn't exist in production builds):
    `document.querySelector('.share').__vueParentComponent.setupState` (set `loading`,
    `notFound`, `listName`, `displayName`, `codes`). The stats and map won't reflect injected
    codes. The Firestore listener keeps the network busy, so use `waitUntil: 'load'`, not
    `networkidle`. `/?share=<anything>` shows the "not found" state with the real header.
  - To test the production build with GitHub Pages behaviour (including the 404 status for
    unknown paths), serve `docs/` at `/tripmapr/` with a tiny Node server that falls back to
    `404.html` with status 404.
- **Testing signed-in UI.** Google sign-in can't be automated. Fake it in Playwright through Pinia:
  `document.querySelector('#app').__vue_app__.config.globalProperties.$pinia._s.get('auth'|'visited')`
  (set `auth.user`, call `visited.add(...)`). Say clearly in the report that real Firestore
  wasn't exercised.
- **Checks before reporting.** Run `npm run build` (type-check) and all smoke tests. Update a
  smoke test when a UI change intentionally breaks its selectors, and say so in the report.
- **Git.** Don't commit or push unless asked; the user reviews first. Commits bundle the rebuilt
  `docs/` with the source change.
  - **"Build and commit"** means build and commit only, no push. **"Ship"** means commit, push,
    and then confirm the live site: poll https://nuvmo.github.io/tripmapr/ until it serves the
    new `index-*.js` hash, then run a Playwright check against the live URL. A 404 on a direct
    deep-link load is expected, because Pages serves `404.html`, which redirects.
  - The user sometimes edits files in parallel (e.g. they switched the Firebase config) and
    sometimes pushes themselves. Before committing, check `git status`/`git diff` for changes you
    didn't make. Call them out rather than silently sweeping them into your commit message.
- **Reports.** Keep them concise: what changed, how it was verified, what wasn't verified, and
  any trade-offs or follow-ups as options rather than doing them unasked.
- **Bugs.** When the user reports one, find the root cause and check for the same class of bug
  elsewhere. For example, the "Kosovo dot near Cyprus" bug was really every ID-less feature
  sharing one key, and auditing all the dots also found Australia's stray one.
- **Design requests are often iterative** ("try another one"). Change one thing, show it, and
  offer to adjust.

## Deferred / open

- **More sign-in methods** (email link, email + password, GitHub, Microsoft…): the user
  started this and then set it aside. Ask which ones they want before building; each needs
  enabling in the Firebase console, and the OAuth ones need provider apps.
- **Old links:** `nuvmo.github.io/where-have-you-been/...` URLs from before the repo rename
  404. A tiny `where-have-you-been` repo that redirects to `/tripmapr/` would fix that, if
  wanted.
- **Data migration** from `where-have-you-been-cfbf3` to `tripmapr-98eb7`, if the user wants old
  cloud lists and shares back. They would run a script with their credentials.
