import { makeCase, checkCase, solve, solveMasterSingle } from '../src/engine/mystery';
import type { ThemeId } from '../src/types';

declare const process: { env: Record<string, string | undefined>; exit(code?: number): void };

const THEMES: ThemeId[] = ['festival', 'train'];
const SEED_COUNT = Number(process.env.SEEDS ?? 150);

let checked = 0;
let failed = 0;
const culpritCount: Record<string, number> = {};
const methodCount: Record<string, number> = {};
const gameCount: Record<string, number> = {};
const junior = { l0Ambiguous: 0, l1Ambiguous: 0, unique: 0 };
const master = { l0Ambiguous: 0, l1Ambiguous: 0, unique: 0, minSingle: 99 };

const started = Date.now();

for (const themeId of THEMES) {
  for (let seed = 1; seed <= SEED_COUNT; seed += 1) {
    const mystery = makeCase(seed, themeId);
    const check = checkCase(mystery);
    checked += 1;
    if (!check.ok) {
      failed += 1;
      if (failed <= 12) {
        console.error(`FAIL seed=${seed} theme=${themeId}: ${check.reasons.join(', ')}`);
      }
      continue;
    }

    const j0 = solve(mystery, 0, 'junior');
    const j1 = solve(mystery, 1, 'junior');
    const j2 = solve(mystery, 2, 'junior');
    const m1 = solve(mystery, 1, 'master');
    const m2 = solve(mystery, 2, 'master');
    if (j0.culprits.length >= 2) junior.l0Ambiguous += 1;
    if (j1.triples.length >= 2) junior.l1Ambiguous += 1;
    if (j2.triples.length === 1) junior.unique += 1;
    if (m1.culprits.length >= 2) master.l0Ambiguous += 1;
    if (m1.triples.length >= 2) master.l1Ambiguous += 1;
    if (m2.triples.length === 1) master.unique += 1;
    const single = Math.min(...mystery.rooms.map((r) => solveMasterSingle(mystery, r.placeId).culprits.length));
    master.minSingle = Math.min(master.minSingle, single);

    culpritCount[mystery.culprit] = (culpritCount[mystery.culprit] ?? 0) + 1;
    methodCount[mystery.method] = (methodCount[mystery.method] ?? 0) + 1;
    mystery.rooms.forEach((r) =>
      r.locked.forEach((c) => {
        gameCount[c.game] = (gameCount[c.game] ?? 0) + 1;
      }),
    );

    // 자물쇠 다이얼(dial)은 trace/note/method 어느 자리에 배정되어도 힌트 문장이 2줄 이상 있어야 한다.
    mystery.rooms.forEach((r) =>
      r.locked.forEach((c) => {
        if (c.game !== 'dial') return;
        const lines = c.riddle?.length ?? 0;
        if (lines < 2) {
          failed += 1;
          console.error(
            `FAIL seed=${seed} theme=${themeId}: dial clue kind=${c.kind} place=${r.placeId} riddle=${lines}줄 (2줄 이상이어야 함)`,
          );
        }
      }),
    );

    // 두 난이도 모두 실제 정답을 유일해로 포함해야 한다.
    const truth = `${mystery.culprit}|${mystery.scene}|${mystery.method}`;
    if (j2.triples[0] !== truth || j2.worlds[0].culprit !== mystery.culprit) {
      failed += 1;
      console.error(`FAIL seed=${seed} theme=${themeId}: junior culprit mismatch`);
    }
    if (m2.triples[0] !== truth || m2.worlds[0].culprit !== mystery.culprit) {
      failed += 1;
      console.error(`FAIL seed=${seed} theme=${themeId}: master culprit mismatch`);
    }
  }
}

const secs = ((Date.now() - started) / 1000).toFixed(1);
console.log(`\n검사한 사건: ${checked}건 (테마 2종 × 시드 ${SEED_COUNT}개) · ${secs}s`);
console.log(`주니어 — 증언만으로 후보 2명 이상: ${junior.l0Ambiguous}/${checked}`);
console.log(`주니어 — 방 관찰만으로 해 2개 이상: ${junior.l1Ambiguous}/${checked}`);
console.log(`주니어 — 증언+방 관찰+잠긴 단서 유일해: ${junior.unique}/${checked}`);
console.log(`마스터 — 증언만으로 후보 2명 이상: ${master.l0Ambiguous}/${checked}`);
console.log(`마스터 — 방 일반 단서만으로 후보·해 2개 이상: ${master.l1Ambiguous}/${checked}`);
console.log(`마스터 — 전체 단서 조합 유일해: ${master.unique}/${checked}`);
console.log(`마스터 — 방 한 곳만 조합했을 때 최소 진범 후보 수: ${master.minSingle} (2 이상이어야 함)`);
console.log('진범 분포:', culpritCount);
console.log('수법 분포:', methodCount);
console.log('미니게임 배정:', gameCount);
console.log(failed === 0 ? '\n✅ ALL PASS' : `\n❌ ${failed} failures`);
process.exit(failed === 0 ? 0 : 1);
