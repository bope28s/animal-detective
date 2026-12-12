import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'https://animal-detective-nine.vercel.app';
const OUT = process.argv[3] || 'screens/live';
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: '혼자 수사 시작' }).click();
await page.waitForSelector('.place-grid');
await sleep(500);

const closeSheet = async () => {
  const btn = page.getByRole('button', { name: '닫기' }).first();
  if (await btn.count()) {
    await btn.click();
    await sleep(250);
  }
};

let shot = false;
for (let i = 0; i < 5 && !shot; i += 1) {
  await page.locator('.place-card').nth(i).click();
  await sleep(300);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) {
    await btn.click();
    await page.locator('.observation').first().waitFor({ timeout: 6000 }).catch(() => {});
    await sleep(300);
  }
  const noteCard = page.locator('.locked-card', { hasText: '찢어진 메모' });
  if (await noteCard.count()) {
    await noteCard.first().getByRole('button', { name: /열기/ }).click();
    await sleep(500);
    await page.screenshot({ path: `${OUT}/55-minigame-note-before.png` });
    // 조각을 돌려 맞춘 뒤 완성 화면도 저장
    for (let p = 0; p < 4; p += 1) {
      for (let n = 0; n < 4; n += 1) {
        const rot = await page.locator('.torn-piece > span').nth(p).evaluate((el) => el.style.transform);
        if (!rot || /rotate\(0deg\)/.test(rot)) break;
        await page.locator('.torn-piece').nth(p).click();
        await sleep(120);
      }
    }
    await sleep(1200);
    await page.screenshot({ path: `${OUT}/55b-minigame-note-solved.png` }).catch(() => {});
    shot = true;
  }
  await closeSheet();
}
console.log('note captured:', shot);
await browser.close();
