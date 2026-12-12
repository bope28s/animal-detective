import fs from 'node:fs';
import { makeCase } from '../src/engine/mystery';
import type { MiniKind, ThemeId } from '../src/types';

interface Row {
  seed: number;
  theme: ThemeId;
  culprit: string;
  scene: string;
  method: string;
  games: { kind: string; game: MiniKind; place: string }[];
  elim: { place: string; methods: string[] }[];
}

const rows: Row[] = [];
for (const theme of ['train', 'festival'] as ThemeId[]) {
  for (let seed = 1; seed <= 400; seed += 1) {
    const m = makeCase(seed, theme);
    rows.push({
      seed,
      theme,
      culprit: m.culprit,
      scene: m.scene,
      method: m.method,
      games: m.rooms.flatMap((r) =>
        r.locked.map((c) => ({ kind: c.kind, game: c.game, place: r.placeId })),
      ),
      elim: m.rooms
        .filter((r) => r.eliminatedMethods.length)
        .map((r) => ({ place: r.placeId, methods: r.eliminatedMethods })),
    });
  }
}

const counts: Record<string, number> = {};
rows.forEach((r) => r.games.forEach((g) => (counts[g.game] = (counts[g.game] ?? 0) + 1)));
console.log('game assignment counts (800 cases × 3):', counts);

const pickOne = (game: MiniKind, theme: ThemeId) =>
  rows.filter(
    (r) => r.theme === theme && r.games.some((g) => g.game === game && g.kind === 'method'),
  ).slice(0, 6);

for (const g of ['cipher', 'sequence', 'scale', 'dial', 'note', 'trace'] as MiniKind[]) {
  console.log(
    `train / method=${g}:`,
    pickOne(g, 'train').map((r) => `s${r.seed}(${r.scene})`).join(' '),
  );
}

fs.mkdirSync('tests/cases', { recursive: true });
for (const theme of ['train', 'festival'] as ThemeId[]) {
  // 테스트용: 각 신규 미니게임이 수법 단서로 나오는 밤 테마 사건 + 조사 순서 확인용
  const chosen = new Set<number>();
  for (const g of ['cipher', 'sequence', 'scale'] as MiniKind[]) {
    const row = rows.find(
      (r) => r.theme === theme && r.games.some((x) => x.game === g && x.kind === 'method'),
    );
    if (row) chosen.add(row.seed);
  }
  for (const seed of chosen) {
    const m = makeCase(seed, theme);
    fs.writeFileSync(
      `tests/cases/${theme}-${seed}.json`,
      JSON.stringify({ seed, theme, mystery: m }, null, 1),
    );
  }
}
console.log('wrote cases:', fs.readdirSync('tests/cases'));
