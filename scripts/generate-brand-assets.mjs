// One-off build script: renders the Tripmapr brand images into public/brand/ with
// Playwright, using the real self-hosted fonts, so they match the in-app wordmark
// (src/components/BrandMark.vue). Not run at app runtime. Re-run after changing the logo:
//
//   node scripts/generate-brand-assets.mjs
//
// Outputs:
//   apple-touch-icon.png  180×180  home-screen icon (same pin as public/favicon.svg, full-bleed:
//                                  iOS rounds the corners itself)
//   icon-192.png          192×192  web app manifest icon (rounded tile, like the favicon)
//   icon-512.png          512×512  web app manifest icon (rounded tile)
//   icon-maskable-512.png 512×512  manifest "maskable" icon: full-bleed, pin kept well inside
//                                  the central safe zone, so Android can crop it to any shape
//   og-image.png          1200×630 link-preview card (og:image / twitter:image)
//   logo-dark.png         wordmark + tagline for dark backgrounds (transparent)
//   logo-light.png        wordmark + tagline for light backgrounds (transparent)

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'public/brand');
fs.mkdirSync(outDir, { recursive: true });

const fontUrl = (pkg, file) => pathToFileURL(path.join(root, 'node_modules/@fontsource-variable', pkg, 'files', file)).href;

// The pushpin "i". Keep in sync with src/components/PinMark.vue and public/favicon.svg.
// Units are 0.01em of Space Grotesk 700: head 24 across, stem 12.5 wide.
// The head is a red pushpin (--color-pin); the needle takes the letter's colour.
const PIN_TOP = (pin) => `<rect x="5.75" y="12" width="12.5" height="15"/><circle cx="12" cy="12" r="12" fill="${pin}"/>`; // viewBox 0 0 24 27
// The icon version (favicon/app icon) is bolder, with a needle point, so it reads at 16px.
// Keep in sync with public/favicon.svg. viewBox 0 0 64 64.
const ICON_PIN = (c) => `<path fill="${c.accent}" d="M28.25 22h7.5v24.5L32 54l-3.75-7.5Z"/><circle fill="${c.pin}" cx="32" cy="22" r="11.5"/>`;

// Brand colours (dark and light theme tokens from src/style.css).
const DARK = { bg: '#141a20', text: '#e8eaf0', muted: '#9aa0ad', accent: '#7fe8cc', pin: '#ff5a52', land: '#2e3545' };
const LIGHT = { text: '#1b1f2a', muted: '#5c6270', accent: '#0f5c49', pin: '#d63c3c' };

const css = `
  @font-face { font-family: 'SG'; font-weight: 300 700; src: url(${fontUrl('space-grotesk', 'space-grotesk-latin-wght-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'PJ'; font-weight: 200 800; src: url(${fontUrl('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2')}) format('woff2'); }
  @font-face { font-family: 'PJ'; font-style: italic; font-weight: 200 800; src: url(${fontUrl('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-italic.woff2')}) format('woff2'); }
  * { margin: 0; box-sizing: border-box; }
  body { background: transparent; }
  .mark { display: inline-flex; flex-direction: column; align-items: flex-end; line-height: 1; }
  .name { font-family: 'SG'; font-weight: 700; letter-spacing: -0.03em; }
  .i { position: relative; display: inline-block; margin: 0 0.02em; }
  .pin { position: absolute; left: 0.1325em; bottom: 0.49em; width: 0.24em; height: 0.27em; transform: translateX(-50%); fill: currentColor; }
  .tagline { font-family: 'PJ'; font-weight: 500; letter-spacing: 0.01em; margin-top: 0.36em; }
  .tagline em { font-style: italic; font-weight: 700; }
`;

const wordmark = (c, size) => `
  <div class="mark" id="mark" style="font-size:${size}px">
    <span class="name" style="color:${c.text}"><span style="color:${c.accent}">Tr<span class="i">ı<svg class="pin" viewBox="0 0 24 27">${PIN_TOP(c.pin)}</svg></span>p</span>mapr</span>
    <span class="tagline" style="font-size:0.44em;color:${c.muted}">where <em style="color:${c.accent}">ya</em> been?</span>
  </div>`;

// Faint world map for the preview card's background.
const topo = JSON.parse(fs.readFileSync(path.join(root, 'public/data/countries-50m.json'), 'utf-8'));
const land = feature(topo, topo.objects.countries).features.filter((f) => f.id !== '010');
const projection = geoNaturalEarth1().fitSize([1500, 760], { type: 'FeatureCollection', features: land });
const mapPath = land.map((f) => geoPath(projection)(f) ?? '').join(' ');

// The favicon design (rounded dark tile + pin) at a given pixel size, with transparent corners.
const tileIcon = (px) => `<svg viewBox="0 0 64 64" width="${px}" height="${px}" style="display:block">
  <rect width="64" height="64" rx="14" fill="${DARK.bg}"/>${ICON_PIN(DARK)}</svg>`;

const pages = {
  'apple-touch-icon.png': {
    size: [180, 180],
    html: `<div style="width:180px;height:180px;background:${DARK.bg};display:flex;align-items:center;justify-content:center">
      <svg viewBox="0 0 64 64" width="180" height="180">${ICON_PIN(DARK)}</svg></div>`,
  },
  'icon-192.png': { size: [192, 192], html: tileIcon(192), transparent: true },
  'icon-512.png': { size: [512, 512], html: tileIcon(512), transparent: true },
  'icon-maskable-512.png': {
    size: [512, 512],
    // Full-bleed background; the pin is scaled to 80% about the centre, inside the 40%-radius safe circle.
    html: `<div style="width:512px;height:512px;background:${DARK.bg}">
      <svg viewBox="0 0 64 64" width="512" height="512"><g transform="translate(32 32) scale(0.8) translate(-32 -32)">${ICON_PIN(DARK)}</g></svg></div>`,
  },
  'og-image.png': {
    size: [1200, 630],
    html: `<div style="position:relative;width:1200px;height:630px;overflow:hidden;background-color:${DARK.bg};
        background-image:
          radial-gradient(ellipse 45% 70% at 0% 0%, rgb(220 100 90 / 0.30), transparent 70%),
          radial-gradient(ellipse 40% 80% at 25% 100%, rgb(210 150 60 / 0.22), transparent 70%),
          radial-gradient(ellipse 40% 70% at 60% 0%, rgb(60 140 200 / 0.32), transparent 70%),
          radial-gradient(ellipse 45% 80% at 85% 100%, rgb(45 212 168 / 0.26), transparent 70%),
          radial-gradient(ellipse 35% 70% at 100% 10%, rgb(130 100 230 / 0.30), transparent 70%);">
        <svg viewBox="0 0 1500 760" style="position:absolute;left:-150px;top:-40px;width:1500px;height:760px;opacity:0.22">
          <path d="${mapPath}" fill="${DARK.land}" stroke="#4a5368" stroke-width="0.6"/>
        </svg>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center">${wordmark(DARK, 150)}</div>
      </div>`,
  },
  'logo-dark.png': { size: null, html: `<div style="padding:24px;display:inline-block">${wordmark(DARK, 96)}</div>`, transparent: true },
  'logo-light.png': { size: null, html: `<div style="padding:24px;display:inline-block">${wordmark(LIGHT, 96)}</div>`, transparent: true },
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tripmapr-brand-'));
const browser = await chromium.launch();
try {
  for (const [file, spec] of Object.entries(pages)) {
    const htmlFile = path.join(tmp, file.replace('.png', '.html'));
    fs.writeFileSync(htmlFile, `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${spec.html}</body>`);
    const [w, h] = spec.size ?? [1600, 600];
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(pathToFileURL(htmlFile).href);
    await page.evaluate(() => document.fonts.ready);
    const target = spec.size ? page : page.locator('body > div');
    await target.screenshot({ path: path.join(outDir, file), omitBackground: !!spec.transparent });
    await page.close();
    console.log(`Wrote public/brand/${file}`);
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
