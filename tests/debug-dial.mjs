import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://127.0.0.1:4173';
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.on('console', (m) => console.log('console:', m.type(), m.text().slice(0, 120)));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '혼자 수사 시작' }).click();
await page.waitForSelector('.place-grid');

// find the scene by searching rooms
let sceneIdx = -1;
for (let i = 0; i < 5; i += 1) {
  await page.locator('.place-card').nth(i).click();
  await sleep(200);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) await btn.click();
  await sleep(250);
  if (await page.locator('.observation-scene').count()) sceneIdx = i;
  await page.getByRole('button', { name: '닫기' }).first().click();
  await sleep(200);
}
console.log('scene idx', sceneIdx);
await page.locator('.place-card').nth(sceneIdx).click();
await sleep(250);

// open the dial (second locked clue)
const lockedCards = page.locator('.locked-card');
const n = await lockedCards.count();
console.log('locked cards', n);
let dialIdx = -1;
for (let i = 0; i < n; i += 1) {
  const t = await lockedCards.nth(i).innerText();
  console.log('card', i, t.replace(/\n/g, ' | '));
  if (t.includes('자물쇠')) dialIdx = i;
}
await lockedCards.nth(dialIdx).getByRole('button', { name: /열기/ }).click();
await sleep(400);

const digits = await page.locator('.riddle li').evaluateAll((els) =>
  els
    .map((el) => {
      const clone = el.cloneNode(true);
      clone.querySelector('.riddle-num')?.remove();
      return clone.textContent || '';
    })
    .join(' ')
    .match(/\d+/g)
    .map(Number),
);
console.log('parsed digits', digits);
console.log('riddle raw', await page.locator('.riddle').innerText());

for (let i = 0; i < 3; i += 1) {
  const up = page.locator('.dial-col').nth(i).locator('button').first();
  const label = await up.getAttribute('aria-label');
  for (let k = 0; k < (digits[i] ?? 0); k += 1) {
    await up.click();
    await sleep(40);
  }
  console.log('col', i, 'aria', label, 'digit now', await page.locator('.dial-digit').nth(i).innerText());
}
await page.getByRole('button', { name: /자물쇠 열기/ }).click();
await sleep(400);
console.log('dial-open class?', await page.locator('.dial.dial-open').count(), 'btn text', await page.getByRole('button', { name: /열렸다|자물쇠 열기/ }).innerText());
await sleep(900);
console.log('dial still there?', await page.locator('.dial').count());
console.log('room body:', (await page.locator('.sheet-body').innerText()).replace(/\n/g, ' | ').slice(0, 300));
await browser.close();
