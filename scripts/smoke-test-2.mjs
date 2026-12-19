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

// 1) Click Germany on the map: should only select it, not mark it visited
await clickCountryByName('Germany');
await page.waitForTimeout(150);
let stats = await visitedCount();
console.log('after clicking Germany on map (should still be 0):', stats);

// 2) Mark it visited via the fact card's explicit button, then undo it again
await page.locator('.fact-card__toggle').click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('after explicit Mark as visited click:', stats);
await page.locator('.fact-card__toggle').click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('after clicking it again to remove:', stats);
const germanyBtn = await page.locator('.fact-card__toggle').innerText();
console.log('Germany toggle button label:', germanyBtn);

// 3) Search-pick still auto-adds with an Undo toast
await page.fill('#country-search', 'Spain');
await page.waitForSelector('.search__results .search__result');
await page.locator('.search__results .search__result').first().click();
await page.waitForTimeout(100);
await page.locator('.toast__undo').click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('after undo of Spain search-add:', stats);

// 4) Toggle via the accessible list view instead of the map
await page.locator('.sidebar__list-toggle').click();
await page.locator('.list-view__list').scrollIntoViewIfNeeded();
const italyToggle = page.locator('.list-view__row', { hasText: 'Italy' }).locator('.list-view__toggle');
await italyToggle.click();
await page.waitForTimeout(150);
stats = await visitedCount();
console.log('after marking Italy visited via list view:', stats);
const italyBtnLabel = await italyToggle.innerText();
console.log('Italy list-view button now reads:', italyBtnLabel);

// 5) Reload the page and confirm persistence (localStorage)
await page.reload({ waitUntil: 'networkidle' });
stats = await visitedCount();
console.log('stats after reload (should still show Italy):', stats);

console.log('PAGE ERRORS:', errors);
await browser.close();
