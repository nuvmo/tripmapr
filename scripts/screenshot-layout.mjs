import { chromium } from 'playwright';

const browser = await chromium.launch();

const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await desktop.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await desktop.waitForSelector('svg.map-svg path.country-shape');
await desktop.screenshot({ path: '/tmp/tripmapr-sidebar-desktop.png' });

// Select a country to see the fact card in the sidebar
const idx = await desktop.evaluate(() => {
  const paths = Array.from(document.querySelectorAll('svg.map-svg path.country-shape'));
  return paths.findIndex((p) => p.getAttribute('aria-label')?.startsWith('Japan'));
});
await desktop.evaluate((i) => {
  document.querySelectorAll('svg.map-svg path.country-shape')[i]
    .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}, idx);
await desktop.waitForTimeout(200);
await desktop.screenshot({ path: '/tmp/tripmapr-sidebar-desktop-selected.png' });

const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobile.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
await mobile.waitForSelector('svg.map-svg path.country-shape');
await mobile.screenshot({ path: '/tmp/tripmapr-sidebar-mobile.png', fullPage: true });

await browser.close();
console.log('done');
