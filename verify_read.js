const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));

  const filePath = 'file:///' + path.resolve('C:\\Users\\Jelly\\.Bingo\\bible.html').replace(/\\/g, '/');
  await page.goto(filePath, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // 1. Check for JS errors
  console.log('JS errors:', errors.length ? errors.join('\n') : 'none');

  // 2. Check for API error banner or empty state
  const banner = await page.$('.api-error, .error-banner, [class*="error"]');
  console.log('Error banner:', banner ? 'YES' : 'none visible');

  // 3. Check cards visible
  const cards = await page.$$('.card, [class*="card"]');
  console.log('Cards found:', cards.length);

  // 4. Find a Read button and click it
  const readBtn = await page.$('button[onclick*="openReadMode"], .read-btn, button:has-text("Read")');
  if (!readBtn) {
    // Try text content match
    const allBtns = await page.$$('button');
    let found = null;
    for (const btn of allBtns) {
      const txt = await btn.textContent();
      if (txt && txt.includes('Read')) { found = btn; break; }
    }
    if (found) {
      console.log('Clicking Read button...');
      await found.click();
      await page.waitForTimeout(800);
    } else {
      console.log('No Read button found');
    }
  } else {
    console.log('Clicking Read button...');
    await readBtn.click();
    await page.waitForTimeout(800);
  }

  // 5. Check overlay opened
  const overlay = await page.$('#read-overlay');
  const overlayOpen = overlay ? await overlay.evaluate(el => el.classList.contains('open')) : false;
  console.log('Overlay open:', overlayOpen);

  // 6. Check read-scroll-inner exists and has content
  const scrollInner = await page.$('.read-scroll-inner');
  console.log('read-scroll-inner found:', !!scrollInner);

  if (scrollInner) {
    const innerHtml = await scrollInner.innerHTML();
    console.log('Inner HTML length:', innerHtml.length);
    console.log('First 300 chars:', innerHtml.substring(0, 300));

    // Check CSS applied: hero should have specific styling
    const hero = await page.$('.read-hero');
    console.log('.read-hero found:', !!hero);

    const verse = await page.$('.read-verse');
    console.log('.read-verse found:', !!verse);
    if (verse) {
      const verseText = await verse.textContent();
      console.log('Verse text:', verseText.substring(0, 80));
    }

    // Check class attribute char codes (the smoking gun from before)
    const heroClass = await page.evaluate(() => {
      const el = document.querySelector('.read-scroll-inner > .read-hero');
      if (!el) return null;
      const cn = el.className;
      return { className: cn, charCodes: [...cn].map(c => c.charCodeAt(0)) };
    });
    console.log('Hero class info:', JSON.stringify(heroClass));
  }

  // 7. Check links section
  const linksBlock = await page.$('.read-links-block');
  console.log('.read-links-block found:', !!linksBlock);

  await browser.close();
})();
