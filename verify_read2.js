const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    const t = msg.type();
    if (t === 'error' || t === 'warn') errors.push(`[${t}] ${msg.text()}`);
  });

  const filePath = 'file:///C:/Users/Jelly/.Bingo/bible.html';
  await page.goto(filePath, { waitUntil: 'domcontentloaded' });
  // Wait longer for async data load
  await page.waitForTimeout(4000);

  console.log('=== Console messages ===');
  errors.forEach(e => console.log(e));

  // Dump all classes on the page to understand structure
  const allClasses = await page.evaluate(() => {
    const els = document.querySelectorAll('*[class]');
    const seen = new Set();
    els.forEach(el => el.className.split(' ').forEach(c => c && seen.add(c)));
    return [...seen].slice(0, 60);
  });
  console.log('\n=== All CSS classes on page ===');
  console.log(allClasses.join(', '));

  // Check body text snippet
  const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 500));
  console.log('\n=== Body text (first 500 chars) ===');
  console.log(bodyText);

  // Dump all buttons
  const buttons = await page.evaluate(() => {
    return [...document.querySelectorAll('button')].map(b => ({
      text: b.textContent.trim().substring(0, 40),
      onclick: b.getAttribute('onclick') || ''
    }));
  });
  console.log('\n=== Buttons ===');
  buttons.forEach(b => console.log(JSON.stringify(b)));

  await browser.close();
})();
