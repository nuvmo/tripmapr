import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await page.waitForSelector('svg.map-svg path.country-shape');
await page.screenshot({ path: '/tmp/tripmapr-zoom-0.png' });

function transformOf() {
  return page.evaluate(() => document.querySelector('.map-svg g')?.getAttribute('transform'));
}

console.log('initial transform:', await transformOf());

// Zoom in 3 times
for (let i = 0; i < 3; i++) {
  await page.locator('.map-zoom__btn[aria-label="Zoom in"]').click();
  await page.waitForTimeout(250);
}
console.log('after 3x zoom in:', await transformOf());
await page.screenshot({ path: '/tmp/tripmapr-zoom-1.png' });

// Country click still works while zoomed
const idx = await page.evaluate(() => {
  const paths = Array.from(document.querySelectorAll('svg.map-svg path.country-shape'));
  return paths.findIndex((p) => p.getAttribute('aria-label')?.startsWith('Germany'));
});
await page.evaluate((i) => {
  document.querySelectorAll('svg.map-svg path.country-shape')[i]
    .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}, idx);
await page.waitForTimeout(150);
const factCardText = await page.locator('.fact-card').innerText();
console.log('fact card after clicking Germany while zoomed:\n', factCardText.split('\n')[0]);

// Zoom out
await page.locator('.map-zoom__btn[aria-label="Zoom out"]').click();
await page.waitForTimeout(250);
console.log('after 1x zoom out:', await transformOf());

// Reset
await page.locator('.map-zoom__btn[aria-label="Reset zoom"]').click();
await page.waitForTimeout(250);
console.log('after reset:', await transformOf());
await page.screenshot({ path: '/tmp/tripmapr-zoom-2.png' });

// Reset button should now be disabled at identity scale
const resetDisabled = await page.locator('.map-zoom__btn[aria-label="Reset zoom"]').isDisabled();
const zoomOutDisabled = await page.locator('.map-zoom__btn[aria-label="Zoom out"]').isDisabled();
console.log('reset disabled at identity:', resetDisabled, 'zoom-out disabled at min:', zoomOutDisabled);

console.log('PAGE ERRORS:', errors);
await browser.close();
