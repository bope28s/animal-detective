import { makeCase, checkCase, solve } from '../src/engine/mystery';
import type { ThemeId } from '../src/types';

declare const process: { env: Record<string, string | undefined>; exit(code?: number): void };

const THEMES: ThemeId[] = ['festival', 'train'];
const SEED_COUNT = Number(process.env.SEEDS ?? 150);

let checked = 0;
let failed = 0;
const culpritCount: Record<string, number> = {};
const methodCount: Record<string, number> = {};
const tableCount = { testimonyOnly: 0, observationOnly: 0, locked: 0 };

for (const themeId of THEMES) {
  for (let seed = 1; seed <= SEED_COUNT; seed += 1) {
    const mystery = makeCase(seed, themeId);
    const check = checkCase(mystery);
    checked += 1;
    if (!check.ok) {
      failed += 1;
      console.error(`FAIL seed=${seed} theme=${themeId}: ${check.reasons.join(', ')}`);
      continue;
    }
    const l0 = solve(mystery, 0);
    const l1 = solve(mystery, 1);
    const l2 = solve(mystery, 2);
    if (l0.triples.length >= 2) tableCount.testimonyOnly += 1;
    if (l1.triples.length >= 2) tableCount.observationOnly += 1;
    if (l2.triples.length === 1) tableCount.locked += 1;
    culpritCount[mystery.culprit] = (culpritCount[mystery.culprit] ?? 0) + 1;
    methodCount[mystery.method] = (methodCount[mystery.method] ?? 0) + 1;
    // 진범/장소/수법 외에 '거짓말하는 사람'도 유일해야 한다.
    if (l2.worlds[0].culprit !== mystery.culprit) {
      failed += 1;
      console.error(`FAIL seed=${seed} theme=${themeId}: culprit mismatch`);
    }
  }
}

console.log(`\n검사한 사건: ${checked}건 (테마 2종 × 시드 ${SEED_COUNT}개)`);
console.log(`증언만으로 해가 2개 이상(모호함 유지): ${tableCount.testimonyOnly}/${checked}`);
console.log(`방 관찰만으로 해가 2개 이상(잠긴 단서 필요): ${tableCount.observationOnly}/${checked}`);
console.log(`증언+방 관찰+잠긴 단서 = 유일해: ${tableCount.locked}/${checked}`);
console.log('진범 분포:', culpritCount);
console.log('수법 분포:', methodCount);
console.log(failed === 0 ? '\n✅ ALL PASS' : `\n❌ ${failed} failures`);
process.exit(failed === 0 ? 0 : 1);
