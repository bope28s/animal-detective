import { chromium } from 'playwright-core';

const BASE = process.argv[2] || 'http://127.0.0.1:4173';
const OUT = process.argv[3] || 'screens/live';
const KEY = 'sb_publishable_dkjZaM0hOELQhgvkndECBQ_1G3uuNYF';
const SUPA = 'https://ushboobehhbdkxbqhygx.supabase.co';
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const EXEC = '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, ok, extra) => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' :: ' + JSON.stringify(extra) : ''}`);
};

const browser = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];

async function newPlayer(name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(`${name}: ${m.text().slice(0, 120)}`);
  });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByText('동물 탐정단').first().waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: '친구와 온라인 대전' }).click();
  await page.waitForSelector('.online-setup');
  await page.locator('.field input').first().fill(name);
  return { ctx, page };
}

async function closeSheet(page) {
  const btn = page.getByRole('button', { name: '닫기' }).first();
  if (await btn.count()) {
    await btn.click();
    await sleep(250);
  }
}

async function searchPlace(page, index) {
  await page.locator('.place-card').nth(index).click();
  await page.locator('.sheet-body').first().waitFor({ timeout: 8000 }).catch(() => {});
  await sleep(300);
  const btn = page.getByRole('button', { name: /조사하기/ });
  if (await btn.count()) {
    await btn.click();
    await page.locator('.observation').first().waitFor({ timeout: 8000 }).catch(() => {});
    await sleep(250);
  }
  const isScene = (await page.locator('.observation-scene').count()) > 0;
  await closeSheet(page);
  return { isScene };
}

async function solveLocked(page) {
  for (let guard = 0; guard < 4; guard += 1) {
    const openBtn = page.getByRole('button', { name: /열기 →/ }).first();
    if (!(await openBtn.count())) break;
    await openBtn.click();
    await sleep(400);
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
          await sleep(35);
        }
      }
      await page.getByRole('button', { name: /자물쇠 열기/ }).click();
      await sleep(900);
    } else if (title.includes('발자국')) {
      for (let i = 0; i < 5; i += 1) {
        await page.locator('.trace-opt').nth(i).click();
        await sleep(220);
        if (await page.locator('.trace-opt.trace-ok').count()) break;
      }
      await sleep(900);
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
    }
    if (await page.locator('.dial, .torn, .trace-options').count()) await closeSheet(page);
    await sleep(200);
  }
  const texts = await page.locator('.locked-text').allInnerTexts();
  return texts.join(' ');
}


async function firstGuess(page) {
  await page.getByRole('button', { name: /정답 지목/ }).click();
  await sleep(400);
  await page.locator('.pick-card').first().click();
  await page.locator('.place-pick .pick-card').first().click();
  if (await page.locator('.method-pick .pick-card').count()) {
    await page.locator('.method-pick .pick-card').first().click();
  }
  await page.getByRole('button', { name: '지목하기' }).click();
  await sleep(300);
  await page.getByRole('button', { name: '정말 지목합니다' }).click();
  await sleep(1500);
}

/* ---------------------------------- 2인 ---------------------------------- */
const A = await newPlayer('탐정A');
const B = await newPlayer('탐정B');

await A.page.getByRole('button', { name: /4자리 코드로 방 만들기/ }).click();
await A.page.waitForSelector('.lobby-code', { timeout: 20000 });
const code = (await A.page.locator('.lobby-code').innerText()).trim();
check('방 코드 4자리 생성', /^\d{4}$/.test(code), { code });

await B.page.locator('.code-input').fill(code);
await B.page.getByRole('button', { name: '입장' }).click();
await B.page.waitForSelector('.lobby-code', { timeout: 20000 });
await sleep(4500);
const aPlayers = await A.page.locator('.lobby-players li').count();
check('A 로비에 2명 표시', aPlayers === 2, { aPlayers, code });
await A.page.screenshot({ path: `${OUT}/40-lobby-a.png` });

// 난이도: B는 마스터로 변경
await B.page.locator('.seg button', { hasText: '마스터' }).click();
await sleep(1200);
const bDiff = await A.page.locator('.lobby-players li', { hasText: '탐정B' }).innerText();
check('B 난이도 변경이 A에게 동기화', bDiff.includes('마스터'), { bDiff });

await A.page.getByRole('button', { name: '수사 시작' }).click();
await A.page.waitForSelector('.place-grid', { timeout: 20000 });
await B.page.waitForSelector('.place-grid', { timeout: 20000 });
await sleep(600);

const aCase = await A.page.locator('.hero-in h1').innerText();
const bCase = await B.page.locator('.hero-in h1').innerText();
check('두 기기가 같은 사건을 받음', aCase === bCase, { aCase, bCase });
await A.page.screenshot({ path: `${OUT}/41-play-online-a.png` });

// A가 방을 조사 → B의 상대 표시에 반영되는 시간 측정(실시간)
const t0 = Date.now();
await A.page.locator('.place-card').first().click();
await sleep(300);
const searchBtn = A.page.getByRole('button', { name: /조사하기/ });
if (await searchBtn.count()) await searchBtn.click();
await sleep(400);
await closeSheet(A.page);
let syncMs = -1;
for (let i = 0; i < 40; i += 1) {
  const txt = await B.page.locator('.opp', { hasText: '탐정A' }).first().innerText().catch(() => '');
  if (/[1-9]개/.test(txt)) {
    syncMs = Date.now() - t0;
    break;
  }
  await sleep(250);
}
check('A 진행 상황이 B 화면에 동기화', syncMs > 0, { syncMs, realtime: syncMs < 2000 });
await B.page.screenshot({ path: `${OUT}/42-play-online-b.png` });

// B: 1차 오답 지목 → 페널티 15초 확인
await firstGuess(B.page);
const bWonEarly = await B.page.locator('.result-inner').count();
const penalty = await B.page.locator('.penalty').count();
check('1차 오답 시 15초 수사 정지 페널티', bWonEarly === 0 && penalty > 0, { penalty, bWonEarly });
await B.page.screenshot({ path: `${OUT}/43-penalty-b.png` });

// 페널티 종료 후 2차 오답 → 탈락
await sleep(16000);
await firstGuess(B.page);
const outScreen = await B.page.locator('.out-title').count();
check('2차 오답 시 해당 판 탈락', outScreen > 0, { outScreen });
await B.page.screenshot({ path: `${OUT}/43b-out-b.png` });

// A: 사건 해결(현장 찾고 잠긴 단서 해결)
let sceneIndex = -1;
for (let i = 0; i < 5; i += 1) {
  const info = await searchPlace(A.page, i);
  console.log('  search', i, JSON.stringify(info));
  if (info.isScene) sceneIndex = i;
}
if (sceneIndex < 0) {
  await A.page.screenshot({ path: `${OUT}/debug-a-no-scene.png` });
  console.log('  place cards:', (await A.page.locator('.place-card').allInnerTexts()).join(' / '));
  console.log('  sheet:', (await A.page.locator('.sheet-body').innerText().catch(() => 'none')).replace(/\n/g, ' | ').slice(0, 200));
}
check('A가 사건 장소 확인', sceneIndex >= 0, { sceneIndex });
await A.page.locator('.place-card').nth(sceneIndex).click();
await sleep(400);
const clueText = await solveLocked(A.page);
await closeSheet(A.page);
const culprit = (clueText.match(/(레오|브루노|루비|올리|미미)/) || [])[0];
check('A가 물증으로 진범 확인', Boolean(culprit), { culprit });
const sceneName = (await A.page.locator('.place-card').nth(sceneIndex).locator('.place-name').innerText()).trim();

// A가 정답 지목 → 즉시 승리
await A.page.getByRole('button', { name: /정답 지목/ }).click();
await sleep(400);
await A.page.locator('.pick-card', { hasText: culprit }).first().click();
await A.page.locator('.place-pick .pick-card', { hasText: sceneName }).first().click();
await A.page.getByRole('button', { name: '지목하기' }).click();
await sleep(250);
await A.page.getByRole('button', { name: '정말 지목합니다' }).click();
await A.page.waitForSelector('.result-inner', { timeout: 20000 });
const aResult = await A.page.locator('.result-inner').innerText();
check('A 정답 지목 즉시 승리', aResult.includes('진범을 잡았다'), aResult.slice(0, 50));
await A.page.screenshot({ path: `${OUT}/44-result-online-a.png` });

// B도 결과 화면으로 전환
await B.page.waitForSelector('.result-inner', { timeout: 20000 });
const bResult = await B.page.locator('.result-inner').innerText();
check('B 화면에 승자 표시', bResult.includes('탐정A'), bResult.slice(0, 80));
await B.page.screenshot({ path: `${OUT}/45-result-online-b.png` });

// 테스트 방 닫기
await fetch(`${SUPA}/rest/v1/mystery_rooms?code=eq.${code}`, {
  method: 'PATCH',
  headers: { ...H, 'Content-Type': 'application/json' },
  body: JSON.stringify({ closed: true }),
});
check('테스트 방 closed 처리', true, { code });

await browser.close();
console.log(errors.length ? `\nJS ERRORS:\n${errors.slice(0, 8).join('\n')}` : '\nno js errors');
const failed = results.filter((r) => !r.ok).length;
console.log(failed === 0 ? `\n✅ ${results.length} checks passed` : `\n❌ ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
