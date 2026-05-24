import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import { writeFileSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fileUrl = 'file:///C:/Users/Jelly/.Bingo/bible.html';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

// Capture ALL console messages and errors
const consoleLogs = [];
const jsErrors = [];
page.on('console', msg => consoleLogs.push(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', err => jsErrors.push(err.message));

await page.goto(fileUrl, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000);

// Screenshot 1: initial state
await page.screenshot({ path: 'ss1_initial.png', fullPage: false });

// Check what's visible
const apiError = await page.locator('#api-error-banner').isVisible();
const apiErrorText = apiError ? await page.locator('#api-error-banner').innerText() : 'none';
const gridHTML = await page.locator('#grid').innerHTML();
const emptyVisible = await page.locator('#empty-state').isVisible();

// Inject a test card directly into passages to bypass Obsidian requirement
const injected = await page.evaluate(() => {
  try {
    // Inject a minimal test card
    const testCard = {
      id: 99999,
      title: 'Test Card',
      reference: 'John 3:16',
      translation: 'NIV',
      verse: 'For God so loved the world.',
      symbol: '🕊️',
      tags: ['Love'],
      links: [{ label: 'Bible Gateway', url: 'https://www.biblegateway.com' }],
      pages: [],
      connections: [],
      date: '2026-05-24'
    };
    // Inject into dataCache and passages
    dataCache.truth.push(testCard);
    passages = dataCache.truth;
    activeTab = 'truth';
    render();
    return 'injected ok, passages length: ' + passages.length;
  } catch(e) {
    return 'inject error: ' + e.message;
  }
});

await page.waitForTimeout(500);
await page.screenshot({ path: 'ss2_with_card.png', fullPage: false });

// Check if card rendered
const cardExists = await page.locator('.card').count();
const readBtn = await page.locator('button.btn-sm').filter({ hasText: 'Read' }).first();
const readBtnExists = await readBtn.count() > 0;

// Click Read button if it exists
let readResult = 'no Read button found';
let overlayVisible = false;
if (readBtnExists) {
  await readBtn.click();
  await page.waitForTimeout(800);
  overlayVisible = await page.locator('#read-overlay').evaluate(el => el.classList.contains('open'));
  const scrollHTML = await page.locator('#read-scroll').innerHTML();
  readResult = overlayVisible 
    ? 'OVERLAY OPENED - scroll innerHTML length: ' + scrollHTML.length
    : 'OVERLAY DID NOT OPEN';
  await page.screenshot({ path: 'ss3_after_read_click.png', fullPage: false });
}

// Also check the overlay CSS state
const overlayCSS = await page.locator('#read-overlay').evaluate(el => ({
  display: getComputedStyle(el).display,
  classList: el.className
}));

console.log('=== RESULTS ===');
console.log('API error visible:', apiError, '|', apiErrorText);
console.log('Empty state visible:', emptyVisible);
console.log('Grid HTML length:', gridHTML.length);
console.log('Inject result:', injected);
console.log('Cards in DOM:', cardExists);
console.log('Read button exists:', readBtnExists);
console.log('Read click result:', readResult);
console.log('Overlay CSS:', JSON.stringify(overlayCSS));
console.log('--- JS ERRORS ---');
jsErrors.forEach(e => console.log('ERROR:', e));
console.log('--- CONSOLE LOGS ---');
consoleLogs.forEach(l => console.log(l));

await browser.close();
