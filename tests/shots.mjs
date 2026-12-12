import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:4173';
const OUT = process.argv[3] || 'screens/local';
fs.mkdirSync(OUT, { recursive: true });

const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const errors = [];

async function makePage(viewport, tag) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: tag === 'mobile' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${tag}: ${m.text().slice(0, 140)}`);
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByText('동물 탐정단').first().waitFor({ timeout: 15000 });
  return { ctx, page };
}

// --- 모바일 ---
{
  const { ctx, page } = await makePage({ width: 390, height: 844 }, 'mobile');
  await sleep(500);
  await page.screenshot({ path: `${OUT}/01-home-mobile.png` });

  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(600);
  await page.screenshot({ path: `${OUT}/02-play-mobile.png` });

  // 방 조사
  await page.locator('.place-card').first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/03-room-before-mobile.png` });
  const searchBtn = page.getByRole('button', { name: /조사하기/ });
  if (await searchBtn.count()) {
    await searchBtn.click();
    await sleep(500);
  }
  await page.screenshot({ path: `${OUT}/04-room-observation-mobile.png` });

  // 잠긴 단서가 있으면 첫 번째 미니게임 화면
  const openBtn = page.getByRole('button', { name: /열기 →/ }).first();
  if (await openBtn.count()) {
    await openBtn.click();
    await sleep(600);
    await page.screenshot({ path: `${OUT}/05-minigame-mobile.png` });
    await page.keyboard.press('Escape').catch(() => {});
    const close = page.getByRole('button', { name: '닫기' }).first();
    if (await close.count()) await close.click();
  }
  const close2 = page.getByRole('button', { name: '닫기' }).first();
  if (await close2.count()) await close2.click();
  await sleep(300);

  // 심문
  await page.locator('.suspect-card').first().click();
  await sleep(500);
  await page.screenshot({ path: `${OUT}/06-interview-mobile.png` });
  await page.getByRole('button', { name: '닫기' }).first().click();
  await sleep(300);

  // 수첩
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(500);
  await page.screenshot({ path: `${OUT}/07-notebook-mobile.png` });
  await page.getByRole('button', { name: '닫기' }).first().click();
  await sleep(300);

  // 지목 화면
  await page.getByRole('button', { name: /정답 지목/ }).first().click();
  await sleep(500);
  await page.screenshot({ path: `${OUT}/08-accuse-mobile.png` });

  await ctx.close();
}

// --- 데스크톱 ---
{
  const { ctx, page } = await makePage({ width: 1280, height: 800 }, 'desktop');
  await sleep(500);
  await page.screenshot({ path: `${OUT}/11-home-desktop.png` });
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(600);
  await page.screenshot({ path: `${OUT}/12-play-desktop.png` });
  await page.locator('.place-card').first().click();
  await sleep(400);
  const searchBtn = page.getByRole('button', { name: /조사하기/ });
  if (await searchBtn.count()) await searchBtn.click();
  await sleep(500);
  await page.screenshot({ path: `${OUT}/13-room-desktop.png` });
  await ctx.close();
}

await browser.close();
console.log('screens ->', OUT);
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no console errors');
