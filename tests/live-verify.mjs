import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'https://animal-detective-nine.vercel.app';
const OUT = 'screens/live';
const EXEC =
  '/workspace/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const PLACES = {
  train: ['engine', 'dining', 'sleeper', 'vista', 'cargo'],
  festival: ['bakery', 'flower', 'clock', 'post', 'tree'],
};
const THEME_LABEL = { train: '야간열차', festival: '축제' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

const probe = JSON.parse(fs.readFileSync('tests/cases/dial-probe.json', 'utf8'));
const results = [];
const check = (name, ok, extra) => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''}`);
};

const browser = await chromium.launch({
  executablePath: EXEC,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];

async function openCase(seed, theme) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    serviceWorkers: 'block',
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  // Math.random을 고정해 randomSeed()가 원하는 시드를 만들게 한다.
  await page.addInitScript((s) => {
    Math.random = () => (s + 0.5) / 1e8;
  }, seed);
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.home', { timeout: 20000 });
  await page.locator('.theme-card', { hasText: THEME_LABEL[theme] }).first().click();
  await page.locator('.diff-card', { hasText: '마스터' }).first().click();
  await page.getByRole('button', { name: /혼자 수사 시작/ }).click();
  await page.waitForSelector('.play', { timeout: 15000 });
  const savedSeed = await page.evaluate(() => JSON.parse(localStorage.getItem('ad.solo.v1')).state.mystery.seed);
  return { ctx, page, savedSeed };
}

async function closeSheet(page) {
  for (let i = 0; i < 4; i += 1) {
    const overlays = page.locator('.overlay');
    if ((await overlays.count()) === 0) break;
    await overlays.last().locator('.sheet-head .icon-btn').click();
    await sleep(280);
  }
}

async function checkNotebook(page, tag) {
  await page.getByRole('button', { name: /수첩/ }).first().click();
  await sleep(450);
  const rows = await page.locator('.method-list .method-row').count();
  const autoMarks = await page.locator('.method-row.mark-1').count();
  const tags = await page.locator('.method-tag').count();
  const disabled = await page.locator('.method-list .method-row[disabled]').count();
  const guide = await page.locator('.nb-section', { hasText: '수법 정리' }).innerText();
  check(`${tag} 수첩 수법 4칸`, rows === 4, rows);
  check(`${tag} 자동 ❌ 없음`, autoMarks === 0, autoMarks);
  check(`${tag} '소거 흔적으로 제외' 배지 없음`, tags === 0, tags);
  check(`${tag} 수법 칸 비활성 없음`, disabled === 0, disabled);
  check(`${tag} 직접 정리 안내 문구`, guide.includes('직접 ❌/⭕로 정리'), guide.slice(0, 80));
  const first = page.locator('.method-list .method-row').first();
  await first.click();
  await sleep(150);
  check(`${tag} 직접 클릭 → ❌`, (await first.locator('.method-mark').innerText()) === '❌');
  await first.click();
  await sleep(150);
  check(`${tag} 직접 클릭 → ⭕`, (await first.locator('.method-mark').innerText()) === '⭕');
  await page.locator('.sheet-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await sleep(250);
  await page.screenshot({ path: `${OUT}/${tag}-notebook-methods.png` });
  await closeSheet(page);
}

for (const row of probe) {
  const dialRoom = row.rooms.find((r) => r.locked.some((l) => l.game === 'dial' && l.kind !== 'method'));
  if (!dialRoom) continue;
  const clue = dialRoom.locked.find((l) => l.game === 'dial' && l.kind !== 'method');
  const tag = `${row.theme}-s${row.seed}-${clue.kind}`;
  const { ctx, page, savedSeed } = await openCase(row.seed, row.theme);
  check(`${tag} 시드 고정 확인`, savedSeed === row.seed, savedSeed);

  const idx = PLACES[row.theme].indexOf(dialRoom.place);
  await page.locator('.place-card').nth(idx).click();
  await sleep(400);
  const searchBtn = page.getByRole('button', { name: /조사하기/ });
  if (await searchBtn.count()) await searchBtn.first().click();
  await page.waitForSelector('.observation', { timeout: 8000 });
  await sleep(350);
  await page.screenshot({ path: `${OUT}/${tag}-01-room.png` });

  await page.locator(`.locked-card.clue-${clue.kind}`).getByRole('button', { name: /열기/ }).first().click();
  await page.waitForSelector('.sheet', { timeout: 8000 });
  await sleep(600);
  const riddle = await page.locator('.riddle li').allInnerTexts();
  const digits = await page.locator('.dial-digit').allInnerTexts();
  const clean = riddle.map((t) => t.replace(/^\d\s*/, '').trim());
  check(`${tag} 다이얼 힌트 2줄 이상`, riddle.length >= 2, riddle.length);
  check(`${tag} 다이얼 3자리 표시`, digits.length === 3, digits);
  check(
    `${tag} 힌트 문장이 엔진 값과 일치`,
    JSON.stringify(clean) === JSON.stringify(clue.riddle),
    { live: clean, engine: clue.riddle },
  );
  await page.screenshot({ path: `${OUT}/${tag}-02-dial.png` });
  await closeSheet(page);

  await checkNotebook(page, tag);
  await ctx.close();
}

check('JS 오류 없음', errors.length === 0, errors.slice(0, 3));

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length} checks · ${failed.length} failed`);
if (failed.length) {
  failed.forEach((f) => console.log('FAILED:', f.name));
  process.exit(1);
}
console.log('✅ LIVE ALL PASS');
