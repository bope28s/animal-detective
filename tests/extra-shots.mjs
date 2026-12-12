import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'https://animal-detective-nine.vercel.app';
const OUT = process.argv[3] || 'screens/live';
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByText('동물 탐정단').first().waitFor({ timeout: 20000 });
await sleep(4000);

const sw = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false };
  const regs = await navigator.serviceWorker.getRegistrations();
  const cachesKeys = 'caches' in window ? await caches.keys() : [];
  let cached = 0;
  for (const key of cachesKeys) {
    const c = await caches.open(key);
    cached += (await c.keys()).length;
  }
  return { supported: true, registrations: regs.length, controller: Boolean(navigator.serviceWorker.controller), caches: cachesKeys, cachedEntries: cached };
});
console.log('SW:', JSON.stringify(sw));

// 밤 테마(야간열차) 화면
await page.locator('.theme-card', { hasText: '동물 특급 야간열차' }).click();
await sleep(400);
await page.screenshot({ path: `${OUT}/70-home-night-mobile.png` });
await page.getByRole('button', { name: '혼자 수사 시작' }).click();
await page.waitForSelector('.place-grid');
await sleep(700);
await page.screenshot({ path: `${OUT}/71-play-night-mobile.png` });
await page.locator('.place-card').first().click();
await sleep(300);
const btn = page.getByRole('button', { name: /조사하기/ });
if (await btn.count()) await btn.click();
await sleep(500);
await page.screenshot({ path: `${OUT}/72-room-night-mobile.png` });

const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log('overflow', overflow);
await browser.close();
