import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto('file:///C:/Users/Jelly/.Bingo/bible.html', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1000);

// Inject test card and open read mode
await page.evaluate(() => {
  dataCache.truth.push({ id: 99999, title:'Test Card', reference:'John 3:16', translation:'NIV',
    verse:'For God so loved the world that he gave his one and only Son.',
    symbol:'🕊️', tags:['Love'], links:[{label:'Bible Gateway',url:'https://biblegateway.com'}],
    pages:[], connections:[], date:'2026-05-24' });
  passages = dataCache.truth;
  activeTab = 'truth';
  render();
});

await page.locator('button.btn-sm').filter({ hasText: 'Read' }).first().click();
await page.waitForTimeout(600);

// Get computed widths of key elements
const sizes = await page.evaluate(() => {
  const scroll   = document.getElementById('read-scroll');
  const inner    = scroll ? scroll.querySelector('.read-scroll-inner') : null;
  const hero     = scroll ? scroll.querySelector('.read-hero') : null;
  const getSize  = el => el ? { w: el.offsetWidth, h: el.offsetHeight, display: getComputedStyle(el).display, alignItems: getComputedStyle(el).alignItems } : null;
  return { scroll: getSize(scroll), inner: getSize(inner), hero: getSize(hero) };
});

console.log('Element sizes:', JSON.stringify(sizes, null, 2));

// Get the actual innerHTML of read-scroll to see what's rendered
const html = await page.locator('#read-scroll').innerHTML();
console.log('\nScroll inner HTML (first 600 chars):\n', html.substring(0, 600));

await browser.close();
