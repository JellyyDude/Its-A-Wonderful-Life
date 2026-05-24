import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto('file:///C:/Users/Jelly/.Bingo/bible.html', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);

// Inject test card
await page.evaluate(() => {
  dataCache.truth.push({ id: 99999, title:'Test', reference:'John 3:16', translation:'NIV',
    verse:'For God so loved the world.', symbol:'🕊️', tags:[], links:[], pages:[], connections:[], date:'2026-05-24' });
  passages = dataCache.truth; activeTab = 'truth'; render();
});

await page.locator('button.btn-sm').filter({ hasText: 'Read' }).first().click();
await page.waitForTimeout(600);

// Check class names DIRECTLY via evaluate (avoid Playwright innerHTML encoding issues)
const info = await page.evaluate(() => {
  const scroll = document.getElementById('read-scroll');
  if (!scroll) return { error: 'read-scroll not found' };
  const firstChild = scroll.firstElementChild;
  if (!firstChild) return { error: 'no children in read-scroll', scrollHTML: scroll.innerHTML.substring(0, 200) };
  
  return {
    firstChildTag: firstChild.tagName,
    firstChildClassName: firstChild.className,
    firstChildClassAttr: firstChild.getAttribute('class'),
    scrollWidth: scroll.offsetWidth,
    firstChildWidth: firstChild.offsetWidth,
    innerHTML200: scroll.innerHTML.substring(0, 200),
    // Test if we can find inner elements
    hasReadHero: !!scroll.querySelector('.read-hero'),
    hasReadScrollInner: !!scroll.querySelector('.read-scroll-inner'),
  };
});

console.log('DOM info:', JSON.stringify(info, null, 2));

await browser.close();
