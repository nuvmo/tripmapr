import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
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

console.log('panel open before any selection (should be 0):', await page.locator('.panel').count());

await clickCountryByName('Canada');
await page.waitForTimeout(150);
console.log('fact card visible after selecting Canada:', await page.locator('.fact-card').count());

// Click on open ocean (empty space within the svg, away from any landmass)
const svgBox = await page.locator('svg.map-svg').boundingBox();
await page.mouse.click(svgBox.x + svgBox.width * 0.5, svgBox.y + svgBox.height * 0.15);
await page.waitForTimeout(350); // panel has a 200ms close transition
console.log('fact card visible after clicking empty ocean (should be 0):', await page.locator('.fact-card').count());
console.log('panel open after clicking empty ocean (should be 0):', await page.locator('.panel').count());

// Select again, then click a different stretch of ocean to confirm it still clears
await clickCountryByName('Brazil');
await page.waitForTimeout(150);
console.log('fact card visible after selecting Brazil:', await page.locator('.fact-card').count());

await page.mouse.click(svgBox.x + svgBox.width * 0.05, svgBox.y + svgBox.height * 0.5);
await page.waitForTimeout(350);
console.log('fact card visible after another ocean click (should be 0):', await page.locator('.fact-card').count());

console.log('PAGE ERRORS:', errors);
await browser.close();
