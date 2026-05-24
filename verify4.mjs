import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

const consoleLogs = [];
page.on('console', msg => consoleLogs.push(msg.text()));

await page.goto('file:///C:/Users/Jelly/.Bingo/bible.html', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);

// Patch openReadMode to log the string BEFORE setting innerHTML
await page.evaluate(() => {
  const origBuild = buildReadHtml;
  buildReadHtml = function(p) {
    const result = origBuild(p);
    // Log the first 100 chars of what's built
    console.log('BUILD RESULT FIRST 100:', result.substring(0, 100));
    return result;
  };
  
  const origOpen = openReadMode;
  openReadMode = function(id) {
    const scroll = document.getElementById('read-scroll');
    const orig = scroll.__lookupSetter__('innerHTML');
    // Intercept innerHTML setter
    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    const origSet = descriptor.set;
    let calls = 0;
    Object.defineProperty(scroll, 'innerHTML', {
      set(val) {
        calls++;
        if (calls === 2) { // The real content (not placeholder)
          console.log('SETTING INNER HTML FIRST 150:', val.substring(0, 150));
        }
        origSet.call(this, val);
      },
      get() {
        return descriptor.get.call(this);
      },
      configurable: true
    });
    origOpen(id);
  };
});

// Inject test card
await page.evaluate(() => {
  dataCache.truth.push({ id: 99999, title:'Test', reference:'John 3:16', translation:'NIV',
    verse:'For God so loved the world.', symbol:'🕊️', tags:[], links:[], pages:[], connections:[], date:'2026-05-24' });
  passages = dataCache.truth; activeTab = 'truth'; render();
});

await page.locator('button.btn-sm').filter({ hasText: 'Read' }).first().click();
await page.waitForTimeout(600);

// Also check the raw class attribute
const classCheck = await page.evaluate(() => {
  const scroll = document.getElementById('read-scroll');
  const child = scroll.firstElementChild;
  return {
    className: child ? child.className : 'no child',
    classAttr: child ? child.getAttribute('class') : 'no child',
    charCodes: child ? [...child.getAttribute('class')].map(c => c.charCodeAt(0)) : []
  };
});

console.log('\n--- CLASS CHECK ---');
console.log(JSON.stringify(classCheck));
console.log('\n--- CONSOLE LOGS ---');
consoleLogs.forEach(l => console.log(l));

await browser.close();
