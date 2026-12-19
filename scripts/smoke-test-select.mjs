import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

// Visited count: the stats card's headline, or 0 while the first-visit welcome card shows.
async function visitedCount() {
  if (await page.locator('.welcome').count()) return '0';
  return page.locator('.stats__count-value').innerText();
}
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForSelector('svg.map-svg path.country-shape');

async function clickCountryByName(name) {
  const idx = await page.evaluate((n) => {
    const paths = Array.from(document.querySelectorAll('svg.map-svg path.country-shape'));
    return paths.findIndex((p) => p.getAttribute('aria-label')?.startsWith(n));
  }, name);
  await page.evaluate((i) => {
    document.querySelectorAll('svg.map-svg path.country-shape')[i]
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }, idx);
}

// Clicking a country on the map should only select it, not mark it visited
await clickCountryByName('Canada');
await page.waitForTimeout(150);
let stats = await visitedCount();
console.log('stats after clicking Canada on map (should still be 0):', stats);
let toggleLabel = await page.locator('.fact-card__toggle').innerText();
console.log('fact card toggle button label:', toggleLabel);
const toastVisible = await page.locator('.toast').count();
console.log('toast shown after map click (should be 0):', toastVisible);

// Explicitly marking visited via the fact card button should still work
await page.locator('.fact-card__toggle').click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('stats after explicit Mark as visited click:', stats);
toggleLabel = await page.locator('.fact-card__toggle').innerText();
console.log('fact card toggle button label now:', toggleLabel);

// Search-pick should still auto-add (unchanged behavior)
await page.fill('#country-search', 'Brazil');
await page.waitForSelector('.search__results .search__result');
await page.locator('.search__results .search__result').first().click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('stats after search-picking Brazil (should be 2):', stats);
const toastAfterSearch = await page.locator('.toast').innerText().catch(() => null);
console.log('toast after search pick:', toastAfterSearch);

console.log('PAGE ERRORS:', errors);
await browser.close();
