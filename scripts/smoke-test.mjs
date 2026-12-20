import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForSelector('svg.map-svg path.country-shape', { timeout: 10000 });

const shapeCount = await page.locator('svg.map-svg path.country-shape').count();
console.log('map shapes rendered:', shapeCount);

await page.screenshot({ path: '/tmp/tripmapr-01-dashboard.png', fullPage: true });

// Search flow
await page.fill('#country-search', 'Holland');
await page.waitForSelector('.search__results .search__result');
const resultText = await page.locator('.search__results .search__result').first().innerText();
console.log('search "Holland" ->', resultText);
await page.screenshot({ path: '/tmp/tripmapr-02-search.png' });
await page.locator('.search__results .search__result').first().click();

await page.waitForSelector('.fact-card');
const factCardText = await page.locator('.fact-card').innerText();
console.log('fact card after picking Holland result:\n', factCardText);
await page.screenshot({ path: '/tmp/tripmapr-03-factcard.png' });

const toastText = await page.locator('.toast').innerText().catch(() => null);
console.log('toast:', toastText);

const statsText = await page.locator('.stats__count-value').innerText();
console.log('stats after adding one country:\n', statsText);

// Click a different country directly on the map
const franceIndex = await page.evaluate(() => {
  const paths = Array.from(document.querySelectorAll('svg.map-svg path.country-shape'));
  return paths.findIndex((p) => p.getAttribute('aria-label')?.startsWith('France'));
});
console.log('france path index', franceIndex);
if (franceIndex >= 0) {
  await page.evaluate((idx) => {
    const paths = document.querySelectorAll('svg.map-svg path.country-shape');
    paths[idx].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }, franceIndex);
  await page.waitForTimeout(300);
  const factCardText2 = await page.locator('.fact-card').innerText();
  console.log('fact card after clicking France on map:\n', factCardText2);
  await page.screenshot({ path: '/tmp/tripmapr-04-france.png' });
}

// Shuffle fact
await page.locator('.fact-card__shuffle').click().catch(() => {});
await page.waitForTimeout(100);

// Country list view toggle
await page.locator('.sidebar__list-toggle').click();
await page.locator('.list-view__list').scrollIntoViewIfNeeded();
await page.screenshot({ path: '/tmp/tripmapr-05-listview.png', fullPage: true });

// Navigate to detail page
await page.goto('http://localhost:5173/country/JP', { waitUntil: 'networkidle' });
const detailText = await page.locator('.detail').innerText();
console.log('Japan detail page:\n', detailText);
await page.screenshot({ path: '/tmp/tripmapr-06-detail.png' });

console.log('CONSOLE ERRORS:', consoleErrors);

await browser.close();
