import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] || 'https://animal-detective-nine.vercel.app';
const OUT = process.argv[3] || 'screens/live';
fs.mkdirSync(OUT, { recursive: true });
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByText('동물 탐정단').first().waitFor({ timeout: 20000 });
  return { ctx, page };
}

async function closeSheet(page) {
  const btn = page.getByRole('button', { name: '닫기' }).first();
  if (await btn.count()) {
    await btn.click();
    await sleep(250);
  }
}

async function solveMini(page, kind) {
  const title = await page.locator('.sheet-head h2').first().innerText();
  if (title.includes('자물쇠')) {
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
    for (let i = 0; i < 3; i += 1) {
      const up = page.locator('.dial-col').nth(i).locator('button').first();
      for (let k = 0; k < (digits[i] ?? 0); k += 1) {
        await up.click();
        await sleep(30);
      }
    }
    if (kind) await page.screenshot({ path: `${OUT}/${kind}-before.png` });
    await page.getByRole('button', { name: /자물쇠 열기/ }).click();
    await sleep(900);
  } else if (title.includes('발자국')) {
    if (kind) await page.screenshot({ path: `${OUT}/${kind}-before.png` });
    for (let i = 0; i < 5; i += 1) {
      await page.locator('.trace-opt').nth(i).click();
      await sleep(200);
      if (await page.locator('.trace-opt.trace-ok').count()) break;
    }
    await sleep(900);
  } else if (title.includes('메모')) {
    if (kind) await page.screenshot({ path: `${OUT}/${kind}-before.png` });
    for (let i = 0; i < 4; i += 1) {
      for (let n = 0; n < 4; n += 1) {
        const rot = await page.locator('.torn-piece > span').nth(i).evaluate((el) => el.style.transform);
        if (!rot || /rotate\(0deg\)/.test(rot)) break;
        await page.locator('.torn-piece').nth(i).click();
        await sleep(110);
      }
    }
    await sleep(1000);
  }
  if (await page.locator('.dial, .torn, .trace-options').count()) {
    await closeSheet(page);
  }
  await sleep(200);
}

/* ---------------------------------- 모바일 ---------------------------------- */
{
  const { ctx, page } = await newPage(390, 844);
  await page.screenshot({ path: `${OUT}/50-home-mobile.png` });
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(600);
  await page.screenshot({ path: `${OUT}/51-play-mobile.png` });

  let sceneIdx = -1;
  for (let i = 0; i < 5; i += 1) {
    await page.locator('.place-card').nth(i).click();
    await sleep(300);
    const btn = page.getByRole('button', { name: /조사하기/ });
    if (await btn.count()) {
      await btn.click();
      await page.locator('.observation').first().waitFor({ timeout: 6000 }).catch(() => {});
      await sleep(250);
    }
    if (await page.locator('.observation-scene').count()) {
      sceneIdx = i;
      await page.screenshot({ path: `${OUT}/52-room-scene-mobile.png` });
      const n = await page.locator('.locked-card').count();
      for (let k = 0; k < n; k += 1) {
        const openBtn = page.getByRole('button', { name: /열기 →/ }).first();
        if (!(await openBtn.count())) break;
        await openBtn.click();
        await sleep(400);
        const t = await page.locator('.sheet-head h2').first().innerText();
        const kind = t.includes('자물쇠') ? '53-minigame-dial' : t.includes('발자국') ? '54-minigame-trace' : '55-minigame-note';
        await solveMini(page, kind);
      }
      await page.screenshot({ path: `${OUT}/56-room-solved-mobile.png` });
    } else {
      // 다른 방의 찢어진 메모도 한 번 찍는다
      const noteOpen = page.getByRole('button', { name: /열기 →/ }).first();
      const noteCard = page.locator('.locked-card', { hasText: '찢어진 메모' });
      if ((await noteCard.count()) && (await page.locator('.torn').count()) === 0) {
        await page.screenshot({ path: `${OUT}/57-room-clean-mobile.png` });
      }
    }
    await closeSheet(page);
  }

  // 심문 + 수첩 + 지목
  await page.locator('.suspect-card').first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/58-interview-mobile.png` });
  await closeSheet(page);
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/59-notebook-mobile.png` });
  await closeSheet(page);
  await page.getByRole('button', { name: /정답 지목/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/60-accuse-mobile.png` });
  await ctx.close();
  console.log('sceneIdx', sceneIdx);
}

/* ---------------------------------- 데스크톱 ---------------------------------- */
{
  const { ctx, page } = await newPage(1280, 800);
  await page.screenshot({ path: `${OUT}/61-home-desktop.png` });
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(600);
  await page.screenshot({ path: `${OUT}/62-play-desktop.png` });
  await page.locator('.place-card').first().click();
  await sleep(300);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) await btn.click();
  await sleep(600);
  await page.screenshot({ path: `${OUT}/63-room-desktop.png` });
  await ctx.close();
}

await browser.close();
console.log('done');
