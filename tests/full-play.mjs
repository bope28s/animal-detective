import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://127.0.0.1:4173';
const OUT = process.argv[3] || 'screens/local';
fs.mkdirSync(OUT, { recursive: true });
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, ok, extra) => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' :: ' + JSON.stringify(extra) : ''}`);
};

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];

async function newPage(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text().slice(0, 140));
  });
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

/** 방 하나를 조사하고 관찰 내용을 돌려준다. */
async function searchPlace(page, index) {
  await page.locator('.place-card').nth(index).click();
  await sleep(250);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) {
    await btn.click();
    await sleep(300);
  }
  const obs = await page.locator('.observation').first().innerText();
  const isScene = (await page.locator('.observation-scene').count()) > 0;
  const locked = await page.locator('.locked-card').count();
  return { obs, isScene, locked };
}

/** 잠긴 단서(미니게임)를 모두 푼다. 열린 단서의 텍스트를 돌려준다. */
async function solveLocked(page) {
  const solved = [];
  for (let guard = 0; guard < 4; guard += 1) {
    const openBtn = page.getByRole('button', { name: /열기 →/ }).first();
    if (!(await openBtn.count())) break;
    await openBtn.click();
    await sleep(350);
    const title = await page.locator('.sheet-head h2').first().innerText();

    if (title.includes('자물쇠')) {
      // 번호 배지(1/2/3)를 제외한 본문에서 숫자만 뽑는다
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
        for (let n = 0; n < digits[i] % 10; n += 1) {
          await up.click();
          await sleep(30);
        }
      }
      await page.getByRole('button', { name: /자물쇠 열기/ }).click();
      await sleep(900);
      solved.push('dial');
    } else if (title.includes('발자국')) {
      // 보기 5개를 차례로 눌러 정답을 찾는다(오답은 그대로 다시 시도 가능).
      for (let i = 0; i < 5; i += 1) {
        await page.locator('.trace-opt').nth(i).click();
        await sleep(200);
        if (await page.locator('.trace-opt.trace-ok').count()) break;
      }
      await sleep(900);
      solved.push('trace');
    } else if (title.includes('메모')) {
      for (let i = 0; i < 4; i += 1) {
        for (let n = 0; n < 4; n += 1) {
          const rot = await page.locator('.torn-piece > span').nth(i).evaluate((el) => el.style.transform);
          if (!rot || /rotate\(0deg\)/.test(rot)) break;
          await page.locator('.torn-piece').nth(i).click();
          await sleep(120);
        }
      }
      await sleep(1000);
      solved.push('note');
    }
    // 미니게임이 스스로 닫혀 방 화면으로 돌아왔는지 확인
    const stillOpen = await page.locator('.dial, .torn, .trace-options').count();
    if (stillOpen) await closeSheet(page);
    await sleep(200);
  }
  const texts = await page.locator('.locked-text').allInnerTexts();
  return { solved, texts };
}

/* ------------------------------ 1인 완주 ------------------------------ */
{
  const { ctx, page } = await newPage(390, 844);
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(500);
  await page.screenshot({ path: `${OUT}/20-play-top-mobile.png` });

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('모바일 가로 스크롤 없음', overflow <= 1, { overflow });

  const places = [];
  for (let i = 0; i < 5; i += 1) {
    const info = await searchPlace(page, i);
    const name = await page.locator('.sheet-head h2').first().innerText();
    places.push({ i, name, ...info });
    await closeSheet(page);
  }
  const scene = places.find((p) => p.isScene);
  check('사건 장소 1곳 확인', places.filter((p) => p.isScene).length === 1, { scene: scene?.name });

  // 장소 화면(수첩 기록 반영) 캡처
  await page.screenshot({ path: `${OUT}/21-play-searched-mobile.png` });

  // 현장 재방문 → 잠긴 단서 전부 해결
  await page.locator('.place-card').nth(scene.i).click();
  await sleep(300);
  await page.screenshot({ path: `${OUT}/22-scene-locked-mobile.png` });
  const locked = await solveLocked(page);
  check('현장 잠긴 단서 해결', locked.solved.length >= 2, locked.solved);
  const openClues = await page.locator('.locked-text').count();
  const totalClues = await page.locator('.locked-card').count();
  check('잠긴 단서 전부 열림', openClues === totalClues, { openClues, totalClues });
  await page.screenshot({ path: `${OUT}/23-scene-solved-mobile.png` });
  await closeSheet(page);

  // 잠긴 단서 텍스트에서 진범 이름 찾기
  const culpritName = locked.texts.map((t) => (t.match(/(레오|브루노|루비|올리|미미)/) || [])[0]).find(Boolean);
  check('흔적 대조로 진범 확인', Boolean(culpritName), { culpritName });

  // 심문 2명
  for (let i = 0; i < 2; i += 1) {
    await page.locator('.suspect-card').nth(i).click();
    await sleep(250);
    await page.screenshot({ path: `${OUT}/24-interview-mobile.png` });
    await closeSheet(page);
  }

  // 수첩
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/25-notebook-mobile.png` });
  const nbOverflow = await page.evaluate(() => {
    const t = document.querySelector('.nb-table');
    return t ? t.scrollWidth - t.clientWidth : 0;
  });
  check('수첩 표가 화면 폭에 맞음', nbOverflow <= 2, { nbOverflow });
  await closeSheet(page);

  // 지목
  await page.getByRole('button', { name: /정답 지목/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/26-accuse-mobile.png` });
  await page.locator('.pick-card', { hasText: culpritName }).first().click();
  await sleep(150);
  const scenePlaceName = scene.name.replace(/^[^ ]+ /, '');
  await page.locator('.place-pick .pick-card', { hasText: scenePlaceName }).first().click();
  await sleep(150);
  await page.getByRole('button', { name: '지목하기' }).click();
  await sleep(300);
  await page.getByRole('button', { name: '정말 지목합니다' }).click();
  await sleep(1500);

  const resultText = await page.locator('.result-inner').innerText();
  check('1인 플레이 승리 결과', resultText.includes('진범을 잡았다'), resultText.slice(0, 60));
  await page.screenshot({ path: `${OUT}/27-result-mobile.png` });

  const starCount = await page.locator('.star.on').count();
  check('별점 표시', starCount >= 1, { starCount });

  await ctx.close();
}

/* ------------------------------ 데스크톱 ------------------------------ */
{
  const { ctx, page } = await newPage(1280, 800);
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(600);
  await page.screenshot({ path: `${OUT}/28-play-desktop.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('데스크톱 가로 스크롤 없음', overflow <= 1, { overflow });
  await page.locator('.place-card').first().click();
  await sleep(300);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) await btn.click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/29-room-desktop.png` });
  await ctx.close();
}

/* ------------------------------ 마스터(3요소) 완주 ------------------------------ */
{
  const METHODS = ['자석 낚싯대', '투명 망토', '만능 열쇠', '연기 구슬'];
  const { ctx, page } = await newPage(390, 844);
  await page.locator('.diff-card', { hasText: '마스터' }).click();
  await sleep(150);
  await page.getByRole('button', { name: '혼자 수사 시작' }).click();
  await page.waitForSelector('.place-grid');
  await sleep(400);

  let sceneIndex = -1;
  for (let i = 0; i < 5; i += 1) {
    const info = await searchPlace(page, i);
    if (info.isScene && sceneIndex < 0) sceneIndex = i;
    await closeSheet(page);
  }
  check('마스터: 사건 장소 확인', sceneIndex >= 0, { sceneIndex });

  await page.locator('.place-card').nth(sceneIndex).click();
  await sleep(300);
  const locked = await solveLocked(page);
  const joined = locked.texts.join(' ');
  const culpritName = (joined.match(/(레오|브루노|루비|올리|미미)/) || [])[0];
  const methodName = METHODS.find((m) => joined.includes(m));
  check('마스터: 수법이 잠긴 단서로만 공개', Boolean(methodName) && Boolean(culpritName), { culpritName, methodName });
  await closeSheet(page);

  await page.getByRole('button', { name: /정답 지목/ }).first().click();
  await sleep(400);
  const sceneName = (await page.locator('.place-card').nth(sceneIndex).locator('.place-name').innerText()).trim();
  await page.locator('.pick-card', { hasText: culpritName }).first().click();
  await page.locator('.place-pick .pick-card', { hasText: sceneName }).first().click();
  await page.locator('.method-pick .pick-card', { hasText: methodName }).first().click();
  await sleep(200);
  await page.screenshot({ path: `${OUT}/30-accuse-master-mobile.png` });
  await page.getByRole('button', { name: '지목하기' }).click();
  await sleep(250);
  await page.getByRole('button', { name: '정말 지목합니다' }).click();
  await sleep(1500);
  const resultText = await page.locator('.result-inner').innerText();
  check('마스터: 3요소 지목 승리', resultText.includes('진범을 잡았다'), resultText.slice(0, 50));
  await page.screenshot({ path: `${OUT}/31-result-master-mobile.png` });
  await ctx.close();
}

await browser.close();
console.log(errors.length ? `\nJS ERRORS:\n${errors.join('\n')}` : '\nno js errors');
const failed = results.filter((r) => !r.ok).length;
console.log(failed === 0 ? `\n✅ ${results.length} checks passed` : `\n❌ ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
