import { METHODS, SUSPECTS, THEMES } from '../data/content';
import type {
  LockedClue,
  MethodId,
  Mystery,
  RoomClue,
  SuspectId,
  Testimony,
  ThemeId,
  World,
} from '../types';
import { hashSeed, makeRng, pick, shuffle, type Rng } from './rng';

const IDS: SuspectId[] = SUSPECTS.map((s) => s.id);
const ALL_METHODS: MethodId[] = METHODS.map((m) => m.id);

export function hasBatchim(word: string): boolean {
  const trimmed = word.trim();
  if (!trimmed) return false;
  const code = trimmed.charCodeAt(trimmed.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

/** josa('빵집', '은/는') -> '빵집은' */
export function josa(word: string, pair: string): string {
  const [withFinal, withoutFinal = withFinal] = pair.split('/');
  return word + (hasBatchim(word) ? withFinal : withoutFinal);
}

export function suspectOf(id: SuspectId) {
  return SUSPECTS.find((s) => s.id === id)!;
}

export function methodOf(id: MethodId) {
  return METHODS.find((m) => m.id === id)!;
}

export function placeOf(themeId: ThemeId, id: string) {
  return THEMES[themeId].places.find((p) => p.id === id)!;
}

function buildTestimonies(
  culprit: SuspectId,
  claimedPlace: string,
  claimedOf: SuspectId,
  placement: Record<SuspectId, string>,
  placeIds: string[],
  rng: Rng,
): Testimony[] {
  return IDS.map((s) => {
    if (s === culprit) {
      // 진범은 다른 사람의 장소를 자기 알리바이로 내세우고, 그 사람을 보지 못했다고 거짓말한다.
      return { suspectId: s, place: claimedPlace, absent: claimedOf };
    }
    // 4명은 100% 정직: 자기 자리와, 그 자리에서 못 본 사람을 사실대로 말한다.
    const candidates = IDS.filter((t) => t !== s);
    return { suspectId: s, place: placement[s], absent: pick(candidates, rng) };
  });
}

function observationForClean(
  themeId: ThemeId,
  placeId: string,
  occupant: SuspectId,
  stolen: string,
): string {
  const t = THEMES[themeId];
  const place = t.places.find((p) => p.id === placeId)!;
  const s = suspectOf(occupant);
  if (t.mood === 'day') {
    return `${josa(place.name, '은/는')} 조용하다. 사라진 ${stolen}의 흔적은 없다. 먼지가 앉은 바닥에 ${josa(
      s.name,
      '의',
    )} ${s.foot}${hasBatchim(s.foot) ? '이' : '가'} 선명하게 찍혀 있다.`;
  }
  return `${josa(place.name, '은/는')} 조용하다. 사라진 ${stolen}의 흔적은 없다. 희미한 등잔불 아래 ${josa(
    s.name,
    '의',
  )} ${s.foot}${hasBatchim(s.foot) ? '이' : '가'} 또렷하게 남아 있다.`;
}

function observationForScene(themeId: ThemeId, placeId: string, stolen: string): string {
  const t = THEMES[themeId];
  const place = t.places.find((p) => p.id === placeId)!;
  if (t.mood === 'day') {
    return `${place.name + '에'} 들어서자 공기가 싸늘하다. 진열대가 텅 비어 있고, ${josa(
      stolen,
      '이/가',
    )} 감쪽같이 사라졌다! 바닥의 발자국은 흐릿하게 번져 있어 누구인지 알아볼 수 없다.`;
  }
  return `${place.name + '에'} 들어서자 촛불이 흔들린다. 유리 진열장이 열려 있고, ${josa(
    stolen,
    '이/가',
  )} 사라졌다! 바닥의 발자국은 흐릿하게 번져 있어 누구인지 알아볼 수 없다.`;
}

function buildRooms(
  themeId: ThemeId,
  scene: string,
  occupantByPlace: Record<string, SuspectId>,
  culprit: SuspectId,
  method: MethodId,
  claimedPlace: string,
  stolen: string,
  rng: Rng,
): RoomClue[] {
  const t = THEMES[themeId];
  const placeIds = t.places.map((p) => p.id);
  const otherPlaces = placeIds.filter((p) => p !== scene);
  const notePlace = pick(otherPlaces, rng);

  const digits: [number, number, number] = [
    1 + Math.floor(rng() * 9),
    1 + Math.floor(rng() * 9),
    1 + Math.floor(rng() * 9),
  ];

  return t.places.map((place) => {
    const isScene = place.id === scene;
    const occupied = occupantByPlace[place.id];
    const locked: LockedClue[] = [];
    if (isScene) {
      locked.push({ kind: 'trace', suspect: culprit });
      locked.push({
        kind: 'dial',
        digits,
        rewardMethod: method,
        riddle: t.mood === 'day'
          ? [
              `${place.name + '의'} 시계는 ${digits[0]}시에서 멈춰 있다.`,
              `계단은 ${digits[1]}칸, 처마에는 등불이 ${digits[2]}개 걸려 있다.`,
            ]
          : [
              `${place.name + '의'} 압력계는 ${digits[0]}에서 멈춰 있다.`,
              `벽에는 나사가 ${digits[1]}개, 선반에는 램프가 ${digits[2]}개 놓여 있다.`,
            ],
      });
    }
    if (place.id === notePlace) {
      locked.push({ kind: 'note', lockedPlace: claimedPlace });
    }
    return {
      placeId: place.id,
      isScene,
      occupantKnown: !isScene,
      occupant: occupied,
      observation: isScene
        ? observationForScene(themeId, place.id, stolen)
        : observationForClean(themeId, place.id, occupied, stolen),
      locked,
    } satisfies RoomClue;
  });
}

function buildWorld(seedNum: number, themeId: ThemeId): Mystery {
  const rng = makeRng(hashSeed(seedNum, themeId));
  const t = THEMES[themeId];
  const placeIds = t.places.map((p) => p.id);

  const culprit = pick(IDS, rng);
  const scene = pick(placeIds, rng);
  const method = pick(ALL_METHODS, rng);
  const stolen = pick(t.stolen, rng);

  const others = shuffle(IDS.filter((s) => s !== culprit), rng);
  const remaining = shuffle(placeIds.filter((p) => p !== scene), rng);
  const placement = { [culprit]: scene } as Record<SuspectId, string>;
  others.forEach((s, i) => {
    placement[s] = remaining[i];
  });

  const claimedOf = pick(others, rng);
  const claimedPlace = placement[claimedOf];

  const occupantByPlace: Record<string, SuspectId> = {};
  (Object.keys(placement) as SuspectId[]).forEach((s) => {
    occupantByPlace[placement[s]] = s;
  });

  const testimonies = buildTestimonies(culprit, claimedPlace, claimedOf, placement, placeIds, rng);
  const rooms = buildRooms(themeId, scene, occupantByPlace, culprit, method, claimedPlace, stolen, rng);

  return {
    seed: seedNum,
    themeId,
    culprit,
    scene,
    method,
    stolen,
    placement,
    testimonies,
    rooms,
  };
}

/* ------------------------------------------------------------------ */
/* Solver: 모든 후보 세계를 만들어 증언/증거와 맞는 것만 남긴다.          */
/* ------------------------------------------------------------------ */

const PERM4: number[][] = (() => {
  const out: number[][] = [];
  const rec = (arr: number[], rest: number[]) => {
    if (!rest.length) {
      out.push(arr);
      return;
    }
    rest.forEach((v, i) => rec([...arr, v], rest.filter((_, j) => j !== i)));
  };
  rec([], [0, 1, 2, 3]);
  return out;
})();

function worldsFor(themeId: ThemeId): World[] {
  const placeIds = THEMES[themeId].places.map((p) => p.id);
  const worlds: World[] = [];
  for (const culprit of IDS) {
    for (const scene of placeIds) {
      const others = IDS.filter((s) => s !== culprit);
      const rest = placeIds.filter((p) => p !== scene);
      for (const perm of PERM4) {
        const placement = { [culprit]: scene } as Record<SuspectId, string>;
        others.forEach((s, i) => {
          placement[s] = rest[perm[i]];
        });
        for (const method of ALL_METHODS) {
          worlds.push({ culprit, scene, method, placement });
        }
      }
    }
  }
  return worlds;
}

const WORLD_CACHE = new Map<ThemeId, World[]>();
function allWorlds(themeId: ThemeId): World[] {
  if (!WORLD_CACHE.has(themeId)) WORLD_CACHE.set(themeId, worldsFor(themeId));
  return WORLD_CACHE.get(themeId)!;
}

export function statementTruth(testimony: Testimony, world: World): boolean {
  const atPlace = world.placement[testimony.suspectId] === testimony.place;
  const notSeen = world.placement[testimony.absent] !== testimony.place;
  return atPlace && notSeen;
}

/** 진범 1명은 증언이 거짓, 나머지 4명은 증언이 참. */
export function matchesTestimonies(mystery: Mystery, world: World): boolean {
  for (const t of mystery.testimonies) {
    const truth = statementTruth(t, world);
    if (t.suspectId === world.culprit) {
      if (truth) return false;
    } else if (!truth) {
      return false;
    }
  }
  return true;
}

/**
 * level 0: 증언만
 * level 1: 증언 + 방 관찰(부서진 방 확인, 다른 방의 선명한 발자국)
 * level 2: + 잠긴 단서(흔적 대조·자물쇠)
 */
export function matchesEvidence(mystery: Mystery, world: World, level: 0 | 1 | 2): boolean {
  if (level >= 1) {
    if (world.scene !== mystery.scene) return false;
    for (const room of mystery.rooms) {
      if (room.occupantKnown && world.placement[room.occupant] !== room.placeId) return false;
    }
  }
  if (level >= 2) {
    for (const room of mystery.rooms) {
      for (const clue of room.locked) {
        if (clue.kind === 'trace' && world.placement[clue.suspect] !== room.placeId) return false;
        if (clue.kind === 'dial' && world.method !== clue.rewardMethod) return false;
      }
    }
  }
  return true;
}

export interface SolveResult {
  worlds: World[];
  triples: string[];
  culprits: SuspectId[];
  methods: MethodId[];
}

export function solve(mystery: Mystery, level: 0 | 1 | 2): SolveResult {
  const worlds = allWorlds(mystery.themeId).filter(
    (w) => matchesTestimonies(mystery, w) && matchesEvidence(mystery, w, level),
  );
  const triples = Array.from(new Set(worlds.map((w) => `${w.culprit}|${w.scene}|${w.method}`)));
  const culprits = Array.from(new Set(worlds.map((w) => w.culprit)));
  const methods = Array.from(new Set(worlds.map((w) => w.method)));
  return { worlds, triples, culprits, methods };
}

export interface CaseCheck {
  ok: boolean;
  reasons: string[];
}

/** 유일해 보장 조건을 검사한다. */
export function checkCase(mystery: Mystery): CaseCheck {
  const reasons: string[] = [];
  const l0 = solve(mystery, 0);
  const l1 = solve(mystery, 1);
  const l2 = solve(mystery, 2);

  if (l0.culprits.length < 2) reasons.push('증언만으로 진범이 특정됨');
  if (!l0.culprits.includes(mystery.culprit)) reasons.push('증언만으로 진범 후보에서 참 해답이 빠짐');
  if (l1.triples.length < 2) reasons.push('방 관찰만으로 해가 유일해짐');
  if (l2.triples.length !== 1) reasons.push(`잠긴 단서 포함 해 ${l2.triples.length}개 (1개여야 함)`);
  const truth = `${mystery.culprit}|${mystery.scene}|${mystery.method}`;
  if (l2.triples[0] !== truth) reasons.push('유일해가 실제 사건과 다름');
  if (l0.triples.length < 2) reasons.push('증언만으로 해가 유일해짐');
  return { ok: reasons.length === 0, reasons };
}

export function makeCase(seed: number, themeId: ThemeId, maxTries = 80): Mystery {
  for (let attempt = 0; attempt < maxTries; attempt += 1) {
    const candidate = buildWorld(hashSeed(seed, themeId, attempt), themeId);
    candidate.seed = seed;
    if (checkCase(candidate).ok) return candidate;
  }
  // 이론상 도달하지 않는다. 안전용으로 마지막 후보를 돌려준다.
  const fallback = buildWorld(hashSeed(seed, themeId, 0), themeId);
  fallback.seed = seed;
  return fallback;
}

/** 진범이 거짓말한 지점을 문장으로 만든다(정답 공개용). */
export function contradictionOf(mystery: Mystery): string {
  const culprit = mystery.culprit;
  const t = mystery.testimonies.find((x) => x.suspectId === culprit)!;
  const s = suspectOf(culprit);
  const claimed = placeOf(mystery.themeId, t.place);
  const real = placeOf(mystery.themeId, mystery.scene);
  return `${josa(s.name, '은/는')} "${claimed.name + '에'} 있었다"고 말했지만, ${josa(
    real.name,
    '에서',
  )} ${s.name + '의'} 발자국과 ${methodOf(mystery.method).traceText}${
    hasBatchim(methodOf(mystery.method).traceText) ? '이' : '가'
  } 발견됐다.`;
}
