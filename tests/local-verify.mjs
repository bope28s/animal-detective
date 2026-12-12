import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4173';
const OUT = process.env.OUT || 'screens/local';
const EXEC =
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const PLACES = {
  train: ['engine', 'dining', 'sleeper', 'vista', 'cargo'],
  festival: ['bakery', 'flower', 'clock', 'post', 'tree'],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', '4173', '--directory', 'dist'], {
  stdio: 'ignore',
});
await sleep(1200);

const results = [];
const check = (name, ok, extra) => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' :: ' + JSON.stringify(extra) : ''}`);
};

const browser = await chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];

function caseData(theme, seed) {
  return JSON.parse(fs.readFileSync(`tests/cases/${theme}-${seed}.json`, 'utf8'));
}

function saveFor(mystery, difficulty = 'master', extra = {}) {
  return {
    v: 3,
    state: {
      mystery,
      difficulty,
      searched: [],
      unlocked: [],
      interviewed: [],
      clues: [],
      marks: {},
      accusations: 0,
      ...extra,
    },
    over: null,
    penaltyUntil: 0,
    best: null,
  };
}

async function newPage(width, height, save) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 160));
  });
  if (save) {
    await page.addInitScript((s) => {
      if (!localStorage.getItem('ad.solo.v1')) localStorage.setItem('ad.solo.v1', JSON.stringify(s));
    }, save);
    await page.addInitScript(() => {
      window.__seq = [];
      window.__lastFlash = null;
      setInterval(() => {
        const idx = [...document.querySelectorAll('.seq-btn')].findIndex((e) =>
          e.classList.contains('flash'),
        );
        if (idx >= 0 && idx !== window.__lastFlash) window.__seq.push(idx);
        window.__lastFlash = idx >= 0 ? idx : null;
      }, 45);
    });
  }
  await page.goto(BASE, { waitUntil: 'networkidle' });
  return { ctx, page };
}

async function audit(page, label) {
  const failures = await page.evaluate(() => {
    const parse = (str) => {
      const m = str.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const lum = (c) => {
      const f = (v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const over = (top, bottom) => ({
      r: top.r * top.a + bottom.r * (1 - top.a),
      g: top.g * top.a + bottom.g * (1 - top.a),
      b: top.b * top.a + bottom.b * (1 - top.a),
      a: 1,
    });
    const bgOf = (el) => {
      const layers = [];
      let node = el;
      while (node && node !== document.documentElement) {
        const s = getComputedStyle(node);
        if (s.backgroundImage && s.backgroundImage !== 'none') return null;
        const c = parse(s.backgroundColor);
        if (c && c.a > 0) {
          layers.push(c);
          if (c.a >= 0.99) break;
        }
        node = node.parentElement;
      }
      let out = layers.length ? layers[layers.length - 1] : { r: 255, g: 253, b: 248, a: 1 };
      out = { ...out };
      for (let i = layers.length - 2; i >= 0; i -= 1) out = over(layers[i], out);
      return out;
    };
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.hero, .home-hero, .result-bg')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      const text = [...el.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent.trim())
        .join(' ')
        .trim();
      if (!text) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none') continue;
      if (parseFloat(s.opacity) < 0.5) continue;
      const fg = parse(s.color);
      const bg = bgOf(el);
      if (!fg || !bg) continue;
      const fgc = fg.a < 1 ? over(fg, bg) : fg;
      const L1 = lum(fgc);
      const L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const size = parseFloat(s.fontSize);
      const weight = parseInt(s.fontWeight, 10) || 400;
      const large = size >= 24 || (size >= 18.66 && weight >= 700);
      const need = large ? 3 : 4.5;
      if (ratio < need) {
        out.push({
          text: text.slice(0, 34),
          cls: String(el.className || '').slice(0, 52),
          color: s.color,
          bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
          ratio: Math.round(ratio * 100) / 100,
          size,
          need,
        });
      }
    }
    return out;
  });
  check(`대비 검사 ${label}`, failures.length === 0, failures.length ? failures.slice(0, 8) : undefined);
  return failures;
}

async function closeSheet(page) {
  for (let i = 0; i < 3; i += 1) {
    const btn = page.locator('.overlay .sheet-head button').first();
    if (!(await btn.count())) break;
    await btn.click({ force: true }).catch(() => {});
    await sleep(380);
    if (!(await page.locator('.overlay').count())) break;
  }
}

async function solveGame(page, clue) {
  const game = clue.game;
  if (game === 'dial') {
    for (let i = 0; i < 3; i += 1) {
      const up = page.locator('.dial-col').nth(i).locator('button').first();
      for (let k = 0; k < clue.puzzle.digits[i]; k += 1) {
        await up.click();
        await sleep(25);
      }
    }
    await page.getByRole('button', { name: /자물쇠 열기/ }).click();
  } else if (game === 'cipher') {
    for (const d of clue.puzzle.digits) {
      await page.locator('.keypad-key', { hasText: new RegExp(`^${d}$`) }).first().click();
      await sleep(90);
    }
  } else if (game === 'sequence') {
    await page.waitForFunction(
      () => (document.querySelector('.seq-status')?.textContent ?? '').includes('따라'),
      null,
      { timeout: 15000 },
    );
    const seq = await page.evaluate(() => window.__seq.slice(-4));
    for (const idx of seq) {
      await page.locator('.seq-btn').nth(idx).click();
      await sleep(180);
    }
  } else if (game === 'scale') {
    const target = clue.puzzle.weight;
    const weights = [1, 2, 3, 5];
    let combo = null;
    for (let mask = 1; mask < 16; mask += 1) {
      const chosen = weights.filter((_, i) => mask & (1 << i));
      if (chosen.reduce((a, b) => a + b, 0) === target) {
        combo = chosen;
        break;
      }
    }
    for (const w of combo ?? []) {
      await page.locator('.weight-btn', { hasText: `${w}g` }).first().click();
      await sleep(120);
    }
  } else if (game === 'trace') {
    const name = { leo: '레오', bruno: '브루노', ruby: '루비', ollie: '올리', mimi: '미미' }[clue.suspect];
    await page.locator('.trace-opt', { hasText: name }).first().click();
  } else if (game === 'note') {
    for (let i = 0; i < 4; i += 1) {
      for (let n = 0; n < 4; n += 1) {
        const rot = await page.locator('.torn-piece > span').nth(i).evaluate((el) => el.style.transform);
        if (!rot || /rotate\(0deg\)/.test(rot)) break;
        await page.locator('.torn-piece').nth(i).click();
        await sleep(110);
      }
    }
  }
  await sleep(1300);
}

/** 사건 현장을 찾아 조사하고, 수법 단서 미니게임을 연다. */
async function openScene(page, mystery) {
  const idx = PLACES[mystery.themeId].indexOf(mystery.scene);
  await page.locator('.place-card').nth(idx).click();
  await sleep(350);
  await page.getByRole('button', { name: /조사하기/ }).click();
  await page.waitForSelector('.observation', { timeout: 8000 });
  await sleep(250);
}

async function runNightCase(theme, seed, viewport, tag, opts = {}) {
  const { mystery } = caseData(theme, seed);
  const { ctx, page } = await newPage(viewport.width, viewport.height, saveFor(mystery));
  await page.waitForSelector('.play', { timeout: 15000 });
  const night = await page.locator('.play.theme-night').count();
  check(`${tag} 밤 테마 클래스 적용`, night === 1);
  await page.screenshot({ path: `${OUT}/${tag}-01-play.png` });
  await audit(page, `${tag} 플레이`);
  check(`${tag} 마스터 안내 표시`, (await page.locator('.master-guide').count()) === 1);
  check(`${tag} 현장을 미리 알려 주는 배지 없음`, (await page.locator('.place-badge').count()) === 0);

  await openScene(page, mystery);
  check(`${tag} 마스터는 현장을 색으로 표시하지 않음`, (await page.locator('.place-card.scene').count()) === 0);
  const obsText = await page.locator('.observation').innerText();
  const suspectNames = ['레오', '브루노', '루비', '올리', '미미'];
  check(`${tag} 마스터 방 단서에 용의자 이름 없음`, !suspectNames.some((n) => obsText.includes(n)), obsText.slice(0, 80));
  await page.screenshot({ path: `${OUT}/${tag}-02-room-scene.png` });
  await audit(page, `${tag} 방 조사`);

  const room = mystery.rooms.find((r) => r.placeId === mystery.scene);
  const methodIndex = room.locked.findIndex((c) => c.kind === 'method');
  const clue = room.locked[methodIndex];
  await page.locator('.locked-card.clue-method').getByRole('button', { name: /열기/ }).click();
  await page.waitForSelector('.sheet', { timeout: 8000 });
  await sleep(clue.game === 'sequence' ? 300 : 400);
  await page.screenshot({ path: `${OUT}/${tag}-03-minigame-${clue.game}.png` });
  await audit(page, `${tag} 미니게임 ${clue.game}`);

  await solveGame(page, clue);
  await page
    .waitForSelector('.locked-card.open .locked-text', { timeout: 6000 })
    .catch(() => {});
  const openText = await page.locator('.locked-card.open .locked-text').first().innerText().catch(() => '');
  const methodLabel = { magnet: '자석 낚싯대', cloak: '투명 망토', key: '만능 열쇠', smoke: '연기 구슬' }[mystery.method];
  check(`${tag} ${clue.game} 수법 단서 해금`, openText.length > 12, openText.slice(0, 70));
  check(
    `${tag} 잠긴 단서가 정답 이름을 직접 말하지 않음`,
    !openText.includes(methodLabel) && !suspectNames.some((n) => openText.includes(n)),
    openText.slice(0, 70),
  );
  await page.screenshot({ path: `${OUT}/${tag}-04-room-open.png` });
  await audit(page, `${tag} 단서 해금`);

  // 소거 단서가 보이는지 (조사한 방 중 하나)
  const elimRoom = mystery.rooms.find((r) => r.eliminatedMethods.length);
  if (elimRoom) {
    await closeSheet(page);
    const i = PLACES[mystery.themeId].indexOf(elimRoom.placeId);
    await page.locator('.place-card').nth(i).click();
    await sleep(300);
    const btn = page.getByRole('button', { name: /조사하기/ });
    if (await btn.count()) await btn.click();
    await sleep(500);
    check(`${tag} 수법 소거 단서 표시`, (await page.locator('.elim-note').count()) === 1);
    await page.screenshot({ path: `${OUT}/${tag}-05-elim.png` });
    await audit(page, `${tag} 소거 단서`);
  }

  await closeSheet(page);
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${tag}-06-notebook.png` });
  await audit(page, `${tag} 수첩`);
  check(`${tag} 수첩 수법 섹션`, (await page.locator('.method-list .method-row').count()) === 4);
  check(`${tag} 소거 수법 자동 ❌ 없음`, (await page.locator('.method-row.mark-1').count()) === 0);
  check(
    `${tag} 수법 직접 정리 안내`,
    (await page.locator('.nb-section', { hasText: '수법 정리' }).innerText()).includes('직접 ❌/⭕로 정리'),
  );
  {
    const first = page.locator('.method-list .method-row').first();
    await first.click();
    await sleep(180);
    check(`${tag} 수법 칸 직접 ❌`, (await first.locator('.method-mark').innerText()) === '❌');
    await first.click();
    await sleep(180);
    check(`${tag} 수법 칸 직접 ⭕`, (await first.locator('.method-mark').innerText()) === '⭕');
    await first.click();
    await sleep(180);
    check(`${tag} 수법 칸 빈칸 복귀`, (await first.locator('.method-mark').innerText()) === '-');
  }
  check(`${tag} 용의자 속성표 5명`, (await page.locator('.attr-table tbody tr').count()) === 5);
  check(`${tag} 원본 발자국 자동 노출 없음`, (await page.locator('.nb-print').count()) === 0);
  await page.locator('.sheet-body').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await sleep(300);
  await page.screenshot({ path: `${OUT}/${tag}-06b-notebook-methods.png` });
  await audit(page, `${tag} 수첩 수법 정리`);
  await closeSheet(page);

  await page.locator('.suspect-card').first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${tag}-07-interview.png` });
  await audit(page, `${tag} 심문`);
  const speech = await page.locator('.speech').innerText();
  check(`${tag} 조사 문구 자연스러움`, !speech.includes('은(는)'), speech.replace(/\n/g, ' ').slice(0, 50));
  await closeSheet(page);

  await page.getByRole('button', { name: /정답 지목/ }).click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${tag}-08-accuse.png` });
  await audit(page, `${tag} 지목`);
  check(`${tag} 지목 수법 선택`, (await page.locator('.method-pick .pick-card').count()) === 4);

  // 정답 지목 → 결과
  const names = { leo: '레오', bruno: '브루노', ruby: '루비', ollie: '올리', mimi: '미미' };
  await page.locator('.pick-grid .pick-card', { hasText: names[mystery.culprit] }).first().click();
  const placeName = await page.locator('.place-card').nth(PLACES[mystery.themeId].indexOf(mystery.scene)).locator('.place-name').innerText();
  await page.locator('.place-pick .pick-card', { hasText: placeName.trim() }).first().click();
  const methodNames = { magnet: '자석 낚싯대', cloak: '투명 망토', key: '만능 열쇠', smoke: '연기 구슬' };
  await page.locator('.method-pick .pick-card', { hasText: methodNames[mystery.method] }).first().click();
  await page.getByRole('button', { name: '지목하기' }).click();
  await sleep(250);
  await page.screenshot({ path: `${OUT}/${tag}-09-confirm.png` });
  await audit(page, `${tag} 지목 확인`);
  await page.getByRole('button', { name: '정말 지목합니다' }).click();
  await page.waitForSelector('.result-inner', { timeout: 10000 });
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${tag}-10-result.png`, fullPage: false });
  await audit(page, `${tag} 결과`);
  const result = await page.locator('.result-inner').innerText();
  check(`${tag} 마스터 완주`, result.includes('진범을 잡았다'), result.slice(0, 40));

  await ctx.close();
  return { mystery, clue };
}

/* ---------------------------------- 밤 테마 3사건 ---------------------------------- */
const run1 = await runNightCase('train', 3, { width: 390, height: 844 }, 'train-cipher');
const run2 = await runNightCase('train', 10, { width: 390, height: 844 }, 'train-sequence');
const run3 = await runNightCase('train', 8, { width: 1280, height: 800 }, 'train-scale-desktop');
check(
  '신규 미니게임 3종 실제 등장',
  [run1.clue.game, run2.clue.game, run3.clue.game].join(',') === 'cipher,sequence,scale',
  [run1.clue.game, run2.clue.game, run3.clue.game],
);

/* ---------------------------------- 주니어 모드 ---------------------------------- */
{
  const { mystery } = caseData('train', 4);
  const tag = 'train-junior';
  const { ctx, page } = await newPage(390, 844, saveFor(mystery, 'junior'));
  await page.waitForSelector('.play');
  check(`${tag} 마스터 안내 없음`, (await page.locator('.master-guide').count()) === 0);
  await page.screenshot({ path: `${OUT}/${tag}-01-play.png` });
  await audit(page, `${tag} 플레이`);
  await openScene(page, mystery);
  check(`${tag} 현장 표시 유지`, (await page.locator('.observation-scene').count()) === 1);
  await page.screenshot({ path: `${OUT}/${tag}-02-room.png` });
  await audit(page, `${tag} 방 조사`);
  const room = mystery.rooms.find((r) => r.placeId === mystery.scene);
  const clue = room.locked.find((c) => c.kind === 'method');
  const juniorNames = ['레오', '브루노', '루비', '올리', '미미'];
  const traceClue = room.locked.find((c) => c.kind === 'trace');
  if (traceClue) {
    await page.locator('.locked-card.clue-trace').getByRole('button', { name: /열기/ }).click();
    await page.waitForSelector('.sheet');
    await sleep(traceClue.game === 'sequence' ? 300 : 400);
    await solveGame(page, traceClue);
    await sleep(400);
    const traceText = await page.locator('.locked-card.open .locked-text').first().innerText().catch(() => '');
    check(`${tag} 흔적 단서가 이름을 직접 말하지 않음`, traceText.length > 8 && !juniorNames.some((n) => traceText.includes(n)), traceText.slice(0, 70));
  }
  await closeSheet(page);
  await page.locator('.place-card').nth(PLACES[mystery.themeId].indexOf(mystery.scene)).click();
  await sleep(350);
  await page.locator('.locked-card.clue-method').getByRole('button', { name: /열기/ }).click();
  await page.waitForSelector('.sheet');
  await sleep(clue.game === 'sequence' ? 300 : 400);
  await page.screenshot({ path: `${OUT}/${tag}-03-minigame-${clue.game}.png` });
  await audit(page, `${tag} 미니게임`);
  await solveGame(page, clue);
  await sleep(500);
  const openText = await page.locator('.locked-card.open .locked-text').first().innerText().catch(() => '');
  const methodName = { magnet: '자석 낚싯대', cloak: '투명 망토', key: '만능 열쇠', smoke: '연기 구슬' }[mystery.method];
  check(`${tag} 수법 이름을 직접 말하지 않음`, openText.length > 8 && !openText.includes(methodName), openText.slice(0, 70));
  await closeSheet(page);
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/${tag}-04-notebook.png` });
  await audit(page, `${tag} 수첩`);
  check(`${tag} 주니어 수첩 구성`, (await page.locator('.junior-method').count()) === 1 && (await page.locator('.attr-table').count()) === 0);
  await closeSheet(page);
  await page.getByRole('button', { name: /정답 지목/ }).click();
  await sleep(400);
  check(`${tag} 수법 선택 없음`, (await page.locator('.method-pick').count()) === 0);
  await page.screenshot({ path: `${OUT}/${tag}-05-accuse.png` });
  await audit(page, `${tag} 지목`);
  const names = { leo: '레오', bruno: '브루노', ruby: '루비', ollie: '올리', mimi: '미미' };
  await page.locator('.pick-grid .pick-card', { hasText: names[mystery.culprit] }).first().click();
  const placeName = await page.locator('.place-card').nth(PLACES[mystery.themeId].indexOf(mystery.scene)).locator('.place-name').innerText();
  await page.locator('.place-pick .pick-card', { hasText: placeName.trim() }).first().click();
  await page.getByRole('button', { name: '지목하기' }).click();
  await sleep(250);
  await page.getByRole('button', { name: '정말 지목합니다' }).click();
  await page.waitForSelector('.result-inner', { timeout: 10000 });
  await sleep(300);
  check(`${tag} 주니어 완주`, (await page.locator('.result-inner').innerText()).includes('진범을 잡았다'));
  await page.screenshot({ path: `${OUT}/${tag}-06-result.png` });
  await audit(page, `${tag} 결과`);
  await ctx.close();
}

/* ---------------------------------- 홈 미리보기(밤) ---------------------------------- */
{
  const { ctx, page } = await newPage(390, 844, null);
  await page.getByText('동물 탐정단').first().waitFor({ timeout: 15000 });
  await page.locator('.theme-card', { hasText: '동물 특급 야간열차' }).click();
  await sleep(400);
  await page.screenshot({ path: `${OUT}/home-night-preview.png` });
  await audit(page, '홈 밤 미리보기');
  const overscroll = await page.evaluate(() => ({
    html: getComputedStyle(document.documentElement).overscrollBehaviorY,
    body: getComputedStyle(document.body).overscrollBehaviorY,
    root: getComputedStyle(document.getElementById('root')).overscrollBehaviorY,
  }));
  check('당겨서 새로고침 억제(overscroll-behavior)', Object.values(overscroll).every((v) => v === 'none'), overscroll);
  await ctx.close();
}

/* ---------------------------------- 1인 새로고침 복구 ---------------------------------- */
{
  const { mystery } = caseData('train', 3);
  const { ctx, page } = await newPage(390, 844, saveFor(mystery));
  await page.waitForSelector('.play');
  const sceneIdx = PLACES[mystery.themeId].indexOf(mystery.scene);
  await openScene(page, mystery);
  await closeSheet(page);
  await page.locator('.suspect-card').first().click();
  await sleep(400);
  await closeSheet(page);
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(350);
  const cluesBefore = await page.locator('.clue-item').count();
  await closeSheet(page);
  const before = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ad.solo.v1'));
    return { seed: s.state.mystery.seed, searched: s.state.searched.length, interviewed: s.state.interviewed.length, clues: s.state.clues.length };
  });
  check('진행 상태 자동 저장', before.seed === mystery.seed && before.searched >= 1 && before.interviewed >= 1, before);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.play', { timeout: 15000 });
  await sleep(400);
  const after = await page.evaluate(() => ({
    play: Boolean(document.querySelector('.play')),
    seed: JSON.parse(localStorage.getItem('ad.solo.v1')).state.mystery.seed,
    searched: document.querySelectorAll('.place-card.searched').length,
    night: Boolean(document.querySelector('.play.theme-night')),
  }));
  check('새로고침 후 같은 사건·진행 복구', after.play && after.seed === mystery.seed && after.searched >= 1 && after.night, after);
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  const cluesAfter = await page.locator('.clue-item').count();
  check('새로고침 후 수첩 단서 유지', cluesAfter === cluesBefore && cluesAfter >= 2, { cluesBefore, cluesAfter });
  await page.screenshot({ path: `${OUT}/reload-notebook-restored.png` });
  await audit(page, '새로고침 복구 수첩');
  await closeSheet(page);

  // 홈으로 나가면 저장 삭제
  await page.getByRole('button', { name: '나가기' }).click();
  await sleep(500);
  const cleared = await page.evaluate(() => localStorage.getItem('ad.solo.v1'));
  check('홈으로 나가면 저장 삭제', cleared === null, cleared);
  check('나가면 홈 화면', (await page.locator('.home').count()) === 1);
  await ctx.close();
}

/* ---------------------------------- 온라인 새로고침 재입장 ---------------------------------- */
{
  const KEY = 'sb_publishable_dkjZaM0hOELQhgvkndECBQ_1G3uuNYF';
  const SUPA = 'https://ushboobehhbdkxbqhygx.supabase.co';
  const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
  const setup = async (name) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      serviceWorkers: 'block',
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`online: ${e.message}`));
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.getByText('동물 탐정단').first().waitFor({ timeout: 20000 });
    await page.getByRole('button', { name: '친구와 온라인 대전' }).click();
    await page.waitForSelector('.online-setup');
    await page.locator('.field input').first().fill(name);
    return { ctx, page };
  };
  const A = await setup('테스트A');
  const B = await setup('테스트B');
  await A.page.getByRole('button', { name: /방 만들기/ }).click();
  await A.page.waitForSelector('.lobby-code', { timeout: 20000 });
  const code = (await A.page.locator('.lobby-code').innerText()).trim();
  await B.page.locator('.code-input').fill(code);
  await B.page.getByRole('button', { name: '입장' }).click();
  await B.page.waitForSelector('.lobby-code', { timeout: 20000 });
  await sleep(800);
  await A.page.getByRole('button', { name: /수사 시작/ }).click();
  await B.page.waitForSelector('.play', { timeout: 20000 });
  await A.page.waitForSelector('.play', { timeout: 20000 });

  await B.page.locator('.place-card').first().click();
  await sleep(350);
  const search = B.page.getByRole('button', { name: /조사하기/ });
  if (await search.count()) await search.click();
  await sleep(600);
  await closeSheet(B.page);
  await B.page.locator('.suspect-card').first().click();
  await sleep(400);
  await closeSheet(B.page);
  const saved = await B.page.evaluate(() => localStorage.getItem('ad.room.v1'));
  check('온라인 방 세션 저장', Boolean(saved), saved);
  await B.page.reload({ waitUntil: 'networkidle' });
  await B.page.waitForSelector('.play', { timeout: 25000 }).catch(async () => {
    console.log('ONLINE RESTORE DEBUG', await B.page.evaluate(() => ({
      body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300),
      session: localStorage.getItem('ad.room.v1'),
      save: localStorage.getItem('ad.solo.v1'),
    })));
    await B.page.screenshot({ path: `${OUT}/online-restore-fail.png` });
    throw new Error('online restore failed');
  });
  await sleep(600);
  const bs = await B.page.evaluate(() => ({
    setup: Boolean(document.querySelector('.online-setup')),
    play: Boolean(document.querySelector('.play')),
    searched: document.querySelectorAll('.place-card.searched').length,
  }));
  check('온라인 새로고침 후 방 자동 재입장·진행 유지', !bs.setup && bs.play && bs.searched >= 1, bs);
  await B.page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(400);
  await B.page.screenshot({ path: `${OUT}/online-reload-notebook.png` });
  await closeSheet(B.page);

  await fetch(`${SUPA}/rest/v1/mystery_rooms?code=eq.${code}`, {
    method: 'PATCH',
    headers: { ...H, 'Content-Type': 'application/json' },
    body: JSON.stringify({ closed: true }),
  });
  await A.ctx.close();
  await B.ctx.close();
}

await browser.close();
server.kill();

console.log(errors.length ? `\nJS ERRORS:\n${errors.slice(0, 10).join('\n')}` : '\nno js errors');
const failed = results.filter((r) => !r.ok);
console.log(failed.length === 0 ? `\n✅ ${results.length} checks passed` : `\n❌ ${failed.length} failed of ${results.length}`);
process.exit(failed.length === 0 && errors.length === 0 ? 0 : 1);
