import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'https://animal-detective-nine.vercel.app';
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.on('console', (m) => console.log('console:', m.type(), m.text().slice(0, 160)));
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 200)));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '친구와 온라인 대전' }).click();
await page.waitForSelector('.online-setup');
await page.locator('.field input').first().fill('탐정Z');
await page.getByRole('button', { name: /4자리 코드로 방 만들기/ }).click();
await page.waitForSelector('.lobby-code');
const code = (await page.locator('.lobby-code').innerText()).trim();
console.log('code', code);
await page.getByRole('button', { name: '수사 시작' }).click();
await page.waitForSelector('.place-grid');
await sleep(600);

await page.locator('.place-card').first().click();
await sleep(400);
console.log('sheet before:', (await page.locator('.sheet-body').innerText()).replace(/\n/g, ' | ').slice(0, 200));
const btn = page.getByRole('button', { name: /조사하기/ });
console.log('button count', await btn.count());
if (await btn.count()) await btn.click();
await sleep(1500);
const body = await page.locator('.sheet-body').innerText().catch(() => 'NO SHEET');
console.log('sheet after:', body.replace(/\n/g, ' | ').slice(0, 300));
console.log('observation count', await page.locator('.observation').count(), 'scene', await page.locator('.observation-scene').count());
console.log('error text', await page.locator('.error').count());
await page.screenshot({ path: 'screens/live/debug-online.png' });

// REST 상태 확인
const KEY = 'sb_publishable_dkjZaM0hOELQhgvkndECBQ_1G3uuNYF';
const r = await fetch(`https://ushboobehhbdkxbqhygx.supabase.co/rest/v1/mystery_rooms?code=eq.${code}&select=state,version`, {
  headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
});
const j = await r.json();
console.log('room state:', JSON.stringify(j).slice(0, 500));
await fetch(`https://ushboobehhbdkxbqhygx.supabase.co/rest/v1/mystery_rooms?code=eq.${code}`, {
  method: 'PATCH',
  headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ closed: true }),
});
await browser.close();
