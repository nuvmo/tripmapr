# Where have you been?

A website where users search for and mark the countries they've travelled to, see their travels visualised on an interactive world map, and get a fun or humorous fact about each country they add.

## 1. Purpose & Scope

Let a user build a personal travel history (countries visited), visualise it on a map, and get bite-sized entertainment (facts/trivia, often with a humorous tone) about each country. v1 is single-user-account based (no social/friends features), focused on a clean search → add → map → fact loop.

## 2. Core User Stories

1. As a visitor, I can create an account (or use the app anonymously in a demo/local mode) so my country list persists.
2. As a user, I can search for a country by name (with autocomplete/fuzzy matching, e.g. "Ivory Coast" / "Côte d'Ivoire") and add it to "Countries I've Been To."
3. As a user, I can remove a country I added by mistake.
4. As a user, I can see all my visited countries highlighted on a world map, with unvisited countries shown dimmed/grey.
5. As a user, when I add (or hover/click) a country, I see 1–3 interesting or humorous facts about it.
6. As a user, I can see summary stats: number of countries visited, % of world visited, % of population, continents covered, etc.
7. As a user, I can share a read-only view of my map (e.g. a link or an image export) with others.
8. As a user, I can optionally tag a country with a visit date or note (stretch goal).

## 3. Non-Goals (v1)

- No flight/itinerary tracking, trip planning, or booking integration.
- No social graph (following other users, comparing lists) — stretch/v2.
- No region/state-level granularity (country-level only in v1).
- No offline/native mobile app — responsive web only.

## 4. Information Architecture / Pages

| Page | Purpose |
|---|---|
| `/` Landing | Pitch + map preview + sign-up/login CTA |
| `/login`, `/signup` | Auth |
| `/app` (Dashboard) | Main map + search + stats, the core screen |
| `/app/country/:code` | Deep-dive on one country: facts, flag, stats, visited toggle |
| `/u/:username` (public) | Read-only shared map, optional |
| `/profile` | Account settings, export data, delete account |

## 5. Key Feature Details

### 5.1 Country Search
- Autocomplete search box (debounced, type-ahead) over all ~195–249 countries/territories (decide the authoritative list — see §9).
- Matches on common name, official name, and known aliases ("USA", "UK", "Holland"→Netherlands).
- Keyboard navigable, mobile-friendly (big touch targets).
- Selecting a result either adds it directly or opens a small confirm/fact card first (UX decision — recommend: adds immediately with an undo toast, and a facts card slides in).

### 5.2 Map Visualisation
- Interactive world map (zoomable/pannable) using an SVG/TopoJSON world map (country borders) — see §9 for library choice.
- Visited countries: filled with an accent colour (and optionally a gradient/intensity by visit count or number of visits over time — stretch).
- Unvisited: light grey/outline only.
- Hover/tap a country → tooltip with name, flag emoji, visited status, "Add" or "View facts" action.
- Legend + continent filter chips (e.g. "Show only Europe").
- Mobile: pinch-zoom, tap instead of hover.

### 5.3 Facts Engine
- Each country has a small curated set of facts, tagged by tone: `fun`, `humorous`, `surprising`, `historical`.
- On adding a country (or viewing its detail page), show a random fact from its pool, with a "give me another" shuffle button.
- Facts are short (≤ 240 characters), written to be skimmable and shareable (e.g. "Switzerland has enough bomb shelter capacity for 114% of its population.").
- Content needs moderation guidelines: factual accuracy preferred, humour should avoid punching down at nationalities, religions, or sensitive political topics (e.g. avoid jokes about conflict zones, disasters, or stereotypes that could offend). See §10.
- Facts sourced from a maintained JSON/DB dataset (curated manually and/or pulled from vetted public sources), not live LLM generation in v1, to keep content reviewed and consistent — an "AI remix" tone option is a plausible v2 stretch.

### 5.4 Stats & Gamification (light-touch)
- Countries visited count, % of world, % of global population visited, continents visited (x/7), "most remote country visited", etc.
- Simple badges (stretch): "Visited all of Scandinavia", "First continent complete".

### 5.5 Sharing / Export
- Public read-only link `/u/:username` showing the map + stats (privacy toggle: private by default, user opts in).
- "Export as image" (PNG snapshot of the map) for sharing on social media.
- Export data as JSON/CSV from profile settings.

## 6. Data Model (high level)

```
User
  id, email, username, password_hash, display_name, created_at, is_public (bool)

Country (static/reference data)
  code (ISO 3166-1 alpha-2, e.g. "FR"), name, official_name, aliases[],
  continent, flag_emoji, population, capital, centroid_lat/lng

Fact (static/reference data, many-to-one with Country)
  id, country_code, text, tone (enum: fun|humorous|surprising|historical), source_url (optional)

VisitedCountry (join table, user travel data)
  id, user_id, country_code, added_at, visited_on (optional date), note (optional, stretch)
```

## 7. API Sketch (REST, JSON)

```
POST   /api/auth/signup
POST   /api/auth/login
POST   /api/auth/logout

GET    /api/countries?query=fra          -> search/autocomplete
GET    /api/countries/:code              -> country detail + facts

GET    /api/me/visited                   -> list of user's visited countries
POST   /api/me/visited  { countryCode }  -> add
DELETE /api/me/visited/:countryCode      -> remove

GET    /api/me/stats                     -> aggregated stats

GET    /api/users/:username/public       -> public read-only profile (if is_public)
```

## 8. Suggested Tech Stack

- **Frontend:** Vue 3 (Composition API, `<script setup>`, TypeScript), or Nuxt 3 if SSR/SEO for public share pages matters (Nuxt also simplifies the `/u/:username` public route and image/OG previews).
- **State management:** Pinia for user session, visited-country list, and cached country/fact data.
- **Map:** Hand-rolled D3 + TopoJSON rendering inside a Vue component (SVG-based, same approach `react-simple-maps` takes, just without the React wrapper) for full control over per-country fill/hover/click; alternatively `vue3-world-map` or `jsvectormap`'s Vue wrapper if a ready-made component is preferred. Avoid heavy Leaflet/Mapbox tile-based maps for v1 — not needed since there's no street-level geography, just country shapes.
- **World map data:** Natural Earth / `world-atlas` TopoJSON (public domain, ISO country codes included).
- **Backend:** Node.js (Express/Fastify, or Nuxt's built-in Nitro server if using Nuxt) or a BaaS (Supabase/Firebase) for faster v1 — recommend Supabase: built-in auth (with `@supabase/supabase-js` driving Pinia state), Postgres, row-level security maps cleanly to per-user visited-country data.
- **Database:** Postgres (via Supabase) — `countries` and `facts` as seeded reference tables, `visited_countries` as the only table that grows per user.
- **Hosting:** Vercel/Netlify (both support Vue/Nuxt builds), Supabase (backend/db).

## 9. Open Decisions (flag before building)

1. **Country list authority**: ISO 3166-1 (249 entries, includes some non-sovereign territories) vs. UN member states (193) vs. "travel list" standards like the Nomad Mania / Travelers' Century Club list (~190–330, splits e.g. UK into England/Scotland for travel-counting purposes). This materially changes scope and the map's granularity — **recommend starting with ISO 3166-1 country-level for simplicity, revisit if users want sub-national splitting.**
2. **Anonymous vs. account-required use**: allow trying it with local-storage-only data before requiring signup?
3. **Facts content sourcing**: fully hand-curated (highest quality, most effort) vs. pulled from a licensed trivia API vs. LLM-generated with human review. Recommend hand-curated seed set (~3–5 facts × ~195 countries) for launch, sourced from CIA World Factbook, Wikipedia, and similar public-domain/open-license sources with attribution.
4. Should humour be a toggle (some users may want "just facts," no jokes)?

## 10. Content Guidelines for Facts

- Prioritise genuinely interesting, verifiable facts; humour should be observational/light (geography/culture trivia, odd laws, quirky records) not mocking.
- Avoid: jokes about war, genocide, poverty, natural disasters, or facts that reduce a country to a single negative stereotype.
- Each fact should ideally cite a source for trust/credibility, shown as a small "source" link or footnote.
- Content review pass (by a human) before any fact set ships, especially for politically sensitive countries/regions and territory-naming (e.g. Taiwan, Kosovo, Western Sahara) — follow a neutral, widely-accepted naming convention and document the choice.

## 11. Non-Functional Requirements

- **Performance**: map should render and be interactive in <1s on a typical connection; search autocomplete should respond in <100ms (client-side filter over a small static dataset, no server round-trip needed for search).
- **Accessibility**: map interactions must have a non-hover/non-map fallback (e.g. a plain searchable/sortable list view of countries, toggle "visited," alt-text/ARIA for all stats) — don't make the map the only way to add/view a country.
- **Responsive**: usable on mobile (map pinch/tap, search full-width).
- **Privacy**: visited-country data and account email private by default; explicit opt-in for any public sharing.

## 12. v2 / Stretch Ideas

- Social: follow friends, compare maps, "countries you haven't been that your friends have."
- Trip-level detail: multiple visits per country with dates, photos, notes.
- Region/state-level tracking (e.g. US states, Canadian provinces) as a separate overlay.
- "Bucket list" countries (not yet visited, want to go) shown in a different map colour.
- Leaderboards / achievements.
- AI-personalised facts ("facts most relevant to your other visited countries").
