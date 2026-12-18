import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForSelector('svg.map-svg path.country-shape');
await page.screenshot({ path: '/tmp/wyb-detail-0-default.png' });

const shapeCount = await page.locator('svg.map-svg path.country-shape').count();
console.log('shapes at 50m default:', shapeCount);

const riverLakeCount = await page.evaluate(() => ({
  rivers: document.querySelectorAll('.river-shape').length,
  lakes: document.querySelectorAll('.lake-shape').length,
  opacity: getComputedStyle(document.querySelector('.physical-layer')).opacity,
}));
console.log('rivers/lakes loaded (hidden at default zoom):', riverLakeCount);

// Zoom in near Europe to see detail + rivers/lakes fade in
for (let i = 0; i < 4; i++) {
  await page.locator('.map-zoom__btn[aria-label="Zoom in"]').click();
  await page.waitForTimeout(300);
}
await page.waitForTimeout(500); // let the 10m fetch complete
await page.screenshot({ path: '/tmp/wyb-detail-1-zoomed.png' });

const shapeCountZoomed = await page.locator('svg.map-svg path.country-shape').count();
console.log('shapes after zooming in (should be 10m, more features):', shapeCountZoomed);

const opacityAfter = await page.evaluate(
  () => getComputedStyle(document.querySelector('.physical-layer')).opacity,
);
console.log('physical layer opacity after zoom:', opacityAfter);

// France should still be clickable/selectable after the hi-res swap
const idx = await page.evaluate(() => {
  const paths = Array.from(document.querySelectorAll('svg.map-svg path.country-shape'));
  return paths.findIndex((p) => p.getAttribute('aria-label')?.startsWith('France'));
});
await page.evaluate((i) => {
  document.querySelectorAll('svg.map-svg path.country-shape')[i]
    .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}, idx);
await page.waitForTimeout(150);
const factCardText = await page.locator('.fact-card').innerText();
console.log('fact card after clicking France post-upgrade:\n', factCardText.split('\n')[0]);

console.log('CONSOLE/PAGE ERRORS:', errors);
await browser.close();
