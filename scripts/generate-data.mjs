// One-off build script: merges open datasets (world-atlas, countries-list, country-json,
// i18n-iso-countries) into the static reference data the app ships with
// (src/data/countries.generated.ts, src/data/facts.generated.ts).
//
// This is NOT run at app runtime — it is a data-prep step, matching SPEC.md section 5.3
// ("Facts sourced from a maintained JSON dataset ... not live generation").
// Re-run with `node scripts/generate-data.mjs` if the source npm packages are updated.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import iso from 'i18n-iso-countries';
import en from 'i18n-iso-countries/langs/en.json' with { type: 'json' };
import { countries as countriesList } from 'countries-list';

iso.registerLocale(en);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

// Read the 10m set: it has every feature the 50m/10m maps can draw (see
// generate-map-assets.mjs). The 110m set omits small countries such as Malta and
// Andorra, which would leave them unselectable on the map and missing from search.
const topo = JSON.parse(
  fs.readFileSync(path.join(root, 'node_modules/world-atlas/countries-10m.json'), 'utf-8'),
);
const features = topo.objects.countries.geometries;

function loadCJ(file) {
  const p = path.join(root, 'node_modules/country-json/src', file);
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function indexByCountry(rows, valueKey) {
  const map = new Map();
  for (const row of rows) {
    const key = normalizeName(row.country);
    map.set(key, row[valueKey]);
  }
  return map;
}

function normalizeName(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const population = indexByCountry(loadCJ('country-by-population.json'), 'population');
const dish = indexByCountry(loadCJ('country-by-national-dish.json'), 'dish');
const landlocked = indexByCountry(loadCJ('country-by-landlocked.json'), 'landlocked');
const government = indexByCountry(loadCJ('country-by-government-type.json'), 'government');
const avgTemp = indexByCountry(loadCJ('country-by-yearly-average-temperature.json'), 'temperature');
const area = indexByCountry(loadCJ('country-by-surface-area.json'), 'area');

// Extra candidate names to try against the country-json dataset, for cases where
// neither the countries-list common name nor its aliases match (keyed by alpha-2).
const EXTRA_NAME_CANDIDATES = {
  VA: ['Holy See (Vatican City State)', 'Holy See'],
  CI: ["Cote d'Ivoire"],
  MK: ['Macedonia'],
  SZ: ['Swaziland'],
  CZ: ['Czech Republic'],
  CV: ['Cape Verde'],
  TL: ['East Timor', 'Timor-Leste'],
  CD: [
    'Congo (Kinshasa)',
    'Democratic Republic of the Congo',
    'The Democratic Republic of Congo',
    'The Democratic Republic of the Congo',
  ],
  CG: ['Congo (Brazzaville)', 'Republic of the Congo', 'Congo'],
  FJ: ['Fiji Islands'],
  BN: ['Brunei Darussalam'],
  RU: ['Russian Federation'],
  IR: ['Iran, Islamic Republic of'],
  VE: ['Venezuela, Bolivarian Republic of'],
  BO: ['Bolivia, Plurinational State of'],
  MD: ['Moldova, Republic of'],
  VN: ['Viet Nam'],
  TW: ['Taiwan, Province of China'],
  FM: ['Micronesia, Federated States of'],
  KR: ['Korea, Republic of'],
  KP: ["Korea, Democratic People's Republic of"],
  SY: ['Syrian Arab Republic'],
  LA: ["Lao People's Democratic Republic"],
  TZ: ['Tanzania, United Republic of'],
  GB: ['United Kingdom of Great Britain and Northern Ireland'],
  US: ['United States of America'],
};

// Tries each candidate name, in order, against a country-json index map and
// returns the first hit — more robust than a single hand-picked override.
function lookupByCandidates(map, candidates) {
  for (const candidate of candidates) {
    const key = normalizeName(candidate);
    if (map.has(key)) return map.get(key);
  }
  return null;
}

function flagEmoji(alpha2) {
  return alpha2
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(c.codePointAt(0) + 127397));
}

// A few features in the topojson have no ISO 3166-1 numeric code:
// N. Cyprus, Somaliland (not separately coded; folded into Cyprus/Somalia for v1),
// and Kosovo (no ISO code assigned; many orgs use the provisional "XK").
const SPECIAL_CODES = {
  Kosovo: 'XK',
};

// Two entries the country-json dataset omits entirely (rather than naming
// differently), so no candidate-name match can find them. Figures are recent
// rough estimates (UN/World Bank-order-of-magnitude), used only for the
// "% of world population visited" stat, not presented as precise.
const POPULATION_FALLBACK = {
  TW: 23_900_000,
  XK: 1_770_000,
};

const SPECIAL_META = {
  XK: {
    name: 'Kosovo',
    continent: 'EU',
    capital: 'Pristina',
    note: 'Partially recognised; no ISO 3166-1 code is assigned, so this app uses the common provisional code "XK" (as used by the EU, Switzerland and others). Shown for map completeness; included in search and visited-country tracking like any other entry.',
  },
};

// Map-shape key, matching topoKey() in WorldMap.vue. Features with no numeric id
// (Kosovo, N. Cyprus, Somaliland, ...) are keyed by name so they can't collide.
function topoKey(feature) {
  return feature.id != null ? String(feature.id) : `name:${feature.properties.name}`;
}

const results = [];
const skipped = [];

for (const feature of features) {
  const numeric = String(feature.id).padStart(3, '0');
  let alpha2 = iso.numericToAlpha2(numeric);
  const topoName = feature.properties.name;

  if (!alpha2 && SPECIAL_CODES[topoName]) {
    alpha2 = SPECIAL_CODES[topoName];
  }

  if (!alpha2) {
    // N. Cyprus, Somaliland: no widely-accepted ISO code; keep the map shape
    // visible but non-interactive rather than inventing a code (see SPEC.md s10).
    skipped.push({ topoId: feature.id, name: topoName });
    continue;
  }

  // Some minor territories share their parent's numeric code (e.g. Ashmore and
  // Cartier Is. carries Australia's 036). One entry per country; the extra shape
  // still maps to it via topoId.
  if (results.some((r) => r.code === alpha2)) continue;

  const special = SPECIAL_META[alpha2];
  const meta = countriesList[alpha2];

  if (!meta && !special) {
    skipped.push({ topoId: feature.id, name: topoName, alpha2, reason: 'no countries-list entry' });
    continue;
  }

  const name = special?.name ?? meta.name;
  const continent = special?.continent ?? meta.continent;
  const capital = special?.capital ?? meta.capital ?? null;
  const aliases = meta?.alias ?? [];

  const candidates = [name, ...aliases, ...(EXTRA_NAME_CANDIDATES[alpha2] ?? [])];

  results.push({
    code: alpha2,
    topoId: topoKey(feature),
    name,
    officialName: meta?.native && meta.native !== name ? meta.native : null,
    aliases,
    continent,
    flagEmoji: special ? '' : flagEmoji(alpha2),
    capital,
    population: lookupByCandidates(population, candidates) ?? POPULATION_FALLBACK[alpha2] ?? null,
    areaKm2: lookupByCandidates(area, candidates),
    note: special?.note ?? null,
    raw: {
      dish: lookupByCandidates(dish, candidates),
      landlocked: lookupByCandidates(landlocked, candidates) === '1',
      government: lookupByCandidates(government, candidates),
      avgTempC: lookupByCandidates(avgTemp, candidates),
    },
  });
}

results.sort((a, b) => a.name.localeCompare(b.name));

console.log(`Mapped ${results.length} countries, skipped ${skipped.length}:`, skipped);

// ---- Facts generation -------------------------------------------------

function pick(arr, n) {
  return arr.slice(0, n);
}

function buildAutoFacts(c) {
  const facts = [];
  const r = c.raw;

  if (r.dish) {
    const dishes = r.dish
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean)
      .join(', ');
    facts.push({
      text: `${c.name}'s national dish is ${dishes} — if you haven't tried it, that's your homework.`,
      tone: 'fun',
    });
  }

  if (r.landlocked) {
    facts.push({
      text: `${c.name} is landlocked — not a single metre of coastline, so its navy (if it has one) does its sailing on rivers and lakes.`,
      tone: 'surprising',
    });
  }
  // Note: the source dataset's coastline-length field mixes units inconsistently
  // across countries (thousands of km vs. km) with no reliable way to tell them
  // apart automatically, so it is intentionally not used to generate a fact.

  if (typeof r.avgTempC === 'number') {
    facts.push({
      text: `The average year-round temperature in ${c.name} is roughly ${Math.round(r.avgTempC)}°C.`,
      tone: 'fun',
    });
  }

  if (r.government) {
    facts.push({
      text: `${c.name}'s system of government is officially classed as a "${r.government}".`,
      tone: 'historical',
    });
  }

  if (typeof c.population === 'number') {
    facts.push({
      text: `${c.name} is home to roughly ${c.population.toLocaleString()} people.`,
      tone: 'surprising',
    });
  }

  if (c.capital) {
    facts.push({
      text: `The capital of ${c.name} is ${c.capital}.`,
      tone: 'fun',
    });
  }

  return pick(facts, 3);
}

// Hand-curated facts for well-known countries, written to match SPEC.md's content
// guidelines (genuinely interesting/verifiable, light humour, nothing that punches
// down at a nationality, religion, conflict or disaster). These take priority over
// the auto-generated facts above wherever present.
const CURATED = {
  FR: [
    { text: 'France shares a land border with Brazil — thanks to French Guiana, a region of France in South America.', tone: 'surprising' },
    { text: 'The French call the Eiffel Tower "La dame de fer" ("the Iron Lady"). It was meant to be dismantled after 20 years.', tone: 'historical' },
  ],
  CH: [
    { text: "Switzerland's bomb-shelter capacity is enough to shelter more than its entire population — the country takes neutrality seriously, just in case.", tone: 'humorous' },
    { text: 'Switzerland has four official languages: German, French, Italian and Romansh.', tone: 'fun' },
  ],
  JP: [
    { text: 'Japan has more than 5 million vending machines — about one for every 23 people.', tone: 'humorous' },
    { text: 'Japan is made up of 14,125 islands.', tone: 'surprising' },
  ],
  AU: [
    { text: "Australia is wider than the Moon's diameter.", tone: 'surprising' },
    { text: 'A 2013 census found there are more kangaroos than people in Australia.', tone: 'humorous' },
  ],
  CA: [
    { text: 'Canada has more lakes than the rest of the world combined.', tone: 'surprising' },
    { text: "Ketchup-flavoured potato chips are a mainstream, beloved flavour in Canada.", tone: 'humorous' },
  ],
  NZ: [
    { text: "New Zealand was the first country to grant women the right to vote, in 1893.", tone: 'historical' },
    { text: 'There are more sheep than people in New Zealand — by a wide margin.', tone: 'humorous' },
  ],
  IS: [
    { text: 'Iceland has no mosquitoes — one of the only places on Earth that can claim that.', tone: 'surprising' },
    { text: "Icelanders famously use a phone app to check they aren't dating a distant cousin, since the population is so small and interrelated.", tone: 'humorous' },
  ],
  IT: [
    { text: 'Italy has more UNESCO World Heritage Sites than any other country.', tone: 'fun' },
    { text: 'Pineapple on pizza is treated as a minor diplomatic incident in much of Italy — Hawaiian pizza was not invented there.', tone: 'humorous' },
  ],
  DE: [
    { text: 'Germany is home to over 1,500 different types of sausage.', tone: 'fun' },
    { text: 'The German word "Kummerspeck" (literally "grief bacon") describes the weight gained from emotional overeating.', tone: 'humorous' },
  ],
  NL: [
    { text: 'About a quarter of the Netherlands sits below sea level.', tone: 'surprising' },
    { text: 'There are more bicycles than people in the Netherlands.', tone: 'fun' },
  ],
  GB: [
    { text: 'The United Kingdom has no written constitution — it runs on centuries of tradition and precedent instead.', tone: 'surprising' },
    { text: "Big Ben is technically the name of the bell, not the clock tower.", tone: 'fun' },
  ],
  US: [
    { text: 'The United States has no official national language at the federal level.', tone: 'surprising' },
    { text: 'There are more Pizza Huts in the United States than McDonald\'s... just kidding, the opposite is true, but the US still has the most fast food restaurants per capita.', tone: 'humorous' },
  ],
  BR: [
    { text: 'Brazil is the only country in South America where Portuguese, not Spanish, is the official language.', tone: 'surprising' },
    { text: 'The Amazon River has no bridges across its entire length.', tone: 'surprising' },
  ],
  IN: [
    { text: 'India has 22 officially recognised languages and hundreds more spoken day to day.', tone: 'fun' },
    { text: "India's Kumbh Mela festival can draw crowds large enough to be visible from space.", tone: 'surprising' },
  ],
  CN: [
    { text: 'China spans five geographical time zones but uses only one official time nationwide.', tone: 'surprising' },
    { text: 'The Great Wall of China is not, contrary to popular myth, visible to the naked eye from space.', tone: 'fun' },
  ],
  EG: [
    { text: 'The Great Pyramid of Giza was the tallest man-made structure in the world for almost 3,800 years.', tone: 'historical' },
  ],
  MX: [
    { text: 'Mexico City is sinking at a rate of up to 50cm a year in some areas, built as it is on an old lake bed.', tone: 'surprising' },
    { text: 'Chocolate, chilli peppers, corn and avocados all originate from Mexico.', tone: 'fun' },
  ],
  TH: [
    { text: 'Thailand is the only Southeast Asian country never colonised by a European power.', tone: 'historical' },
  ],
  GR: [
    { text: 'Greece has over 6,000 islands and islets, but only around 227 of them are inhabited.', tone: 'surprising' },
  ],
  ES: [
    { text: 'Spaniards eat 12 grapes at midnight on New Year\'s Eve, one per chime of the clock, for good luck.', tone: 'fun' },
  ],
  PT: [
    { text: 'Portugal is home to the oldest bookstore in the world still in operation, open since 1732.', tone: 'historical' },
  ],
  SE: [
    { text: 'Sweden has a public holiday tradition of eating cinnamon buns called "Kanelbullens dag".', tone: 'humorous' },
  ],
  NO: [
    { text: 'Norway gifts London a Christmas tree for Trafalgar Square every year, as thanks for support during WWII.', tone: 'historical' },
  ],
  FI: [
    { text: "Finland has an official sauna count estimated in the millions — more saunas than cars.", tone: 'humorous' },
  ],
  IE: [
    { text: "Ireland's national symbol is the harp, making it one of the only countries with a musical instrument as its emblem.", tone: 'fun' },
  ],
  KR: [
    { text: 'South Korea has one of the fastest average internet speeds in the world.', tone: 'fun' },
  ],
  SG: [
    { text: 'Chewing gum has been banned for sale in Singapore since 1992 (with some medical/dental exceptions).', tone: 'humorous' },
  ],
  AE: [
    { text: 'Dubai\'s police force includes a fleet of supercars, including Lamborghinis and Ferraris.', tone: 'humorous' },
  ],
  TR: [
    { text: "Turkey is transcontinental — Istanbul straddles both Europe and Asia across the Bosphorus.", tone: 'surprising' },
  ],
  MA: [
    { text: 'Morocco was the first country to officially recognise the United States as a sovereign nation, in 1777.', tone: 'historical' },
  ],
  ZA: [
    { text: 'South Africa has three capital cities: Pretoria, Cape Town and Bloemfontein.', tone: 'surprising' },
  ],
  AR: [
    { text: 'Argentines drink more beef per capita than almost anyone else on Earth, and more yerba mate tea too.', tone: 'fun' },
  ],
  PE: [
    { text: 'Peru has over 3,000 varieties of potato, far more than any supermarket aisle would suggest.', tone: 'fun' },
  ],
  CL: [
    { text: "Chile is over 4,300km long but on average only about 180km wide.", tone: 'surprising' },
  ],
  RU: [
    { text: 'Russia spans 11 time zones, more than any other country.', tone: 'surprising' },
  ],
  VN: [
    { text: 'Vietnam is the world\'s second-largest exporter of coffee, after Brazil.', tone: 'fun' },
  ],
  PH: [
    { text: 'The Philippines consists of more than 7,600 islands.', tone: 'surprising' },
  ],
  ID: [
    { text: 'Indonesia is the largest archipelago nation on Earth, spanning over 17,000 islands.', tone: 'surprising' },
  ],
  KE: [
    { text: 'Kenya\'s long-distance runners have dominated world marathon rankings for decades, with many champions from the Kalenjin community.', tone: 'fun' },
  ],
  MG: [
    { text: 'About 90% of Madagascar\'s wildlife exists nowhere else on Earth.', tone: 'surprising' },
  ],
};

for (const c of results) {
  const curated = CURATED[c.code];
  const auto = buildAutoFacts(c);
  const facts = curated ? [...curated, ...auto].slice(0, 4) : auto;
  c.facts = facts.map((f, i) => ({ id: `${c.code}-${i}`, text: f.text, tone: f.tone }));
  delete c.raw;
}

// ---- Write output -------------------------------------------------

const countriesOut = results.map(({ facts, note, ...rest }) => ({ ...rest, note }));
const factsOut = Object.fromEntries(results.map((c) => [c.code, c.facts]));

const countriesTs = `// AUTO-GENERATED by scripts/generate-data.mjs — do not hand-edit.
// Re-run the script to regenerate from source npm packages.
export interface Country {
  code: string;
  topoId: string;
  name: string;
  officialName: string | null;
  aliases: string[];
  continent: 'AF' | 'AN' | 'AS' | 'EU' | 'NA' | 'OC' | 'SA';
  flagEmoji: string;
  capital: string | null;
  population: number | null;
  areaKm2: number | null;
  note: string | null;
}

export const countries: Country[] = ${JSON.stringify(countriesOut, null, 2)};
`;

const factsTs = `// AUTO-GENERATED by scripts/generate-data.mjs — do not hand-edit.
export interface Fact {
  id: string;
  text: string;
  tone: 'fun' | 'humorous' | 'surprising' | 'historical';
}

export const factsByCountry: Record<string, Fact[]> = ${JSON.stringify(factsOut, null, 2)};
`;

fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/countries.generated.ts'), countriesTs);
fs.writeFileSync(path.join(root, 'src/data/facts.generated.ts'), factsTs);

console.log('Wrote src/data/countries.generated.ts and src/data/facts.generated.ts');
