import { BANDS, METHODS, SUSPECTS, THEMES } from '../data/content';
import type {
  BandId,
  Difficulty,
  LockedClue,
  MasterAttribute,
  MethodId,
  MiniKind,
  MiniPuzzle,
  Mystery,
  RoomClue,
  SuspectId,
  Testimony,
  ThemeId,
  TraceVariant,
  World,
} from '../types';
import { hashSeed, makeRng, pick, shuffle, type Rng } from './rng';

const IDS: SuspectId[] = SUSPECTS.map((s) => s.id);
const ALL_METHODS: MethodId[] = METHODS.map((m) => m.id);
const ALL_GAMES: MiniKind[] = ['dial', 'note', 'trace', 'cipher', 'sequence', 'scale'];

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

/* ------------------------------------------------------------------ */
/* 마스터 모드: 속성 단서                                              */
/* ------------------------------------------------------------------ */

interface Predicate {
  key: string;
  text: string;
  members: SuspectId[];
}

/** 이번 사건의 겉옷 색 배정: 두 색은 2명씩, 한 색은 1명. */
function buildBands(rng: Rng): Record<SuspectId, BandId> {
  const order = shuffle(IDS, rng);
  const colors = shuffle<BandId>(['red', 'blue', 'yellow', 'green', 'purple'], rng).slice(0, 3);
  const out = {} as Record<SuspectId, BandId>;
  out[order[0]] = colors[0];
  out[order[1]] = colors[0];
  out[order[2]] = colors[1];
  out[order[3]] = colors[1];
  out[order[4]] = colors[2];
  return out;
}

/** 2~3명이 동시에 해당되는 속성 목록. 정답 이름을 직접 말하지 않는다. */
function masterPredicates(bands: Record<SuspectId, BandId>): Predicate[] {
  const list: Predicate[] = [
    { key: 'toes4', text: '발가락이 네 개 찍힌 자국', members: ['leo', 'mimi'] },
    { key: 'long-tail', text: '바닥에 길게 끌린 꼬리 자국', members: ['leo', 'mimi'] },
    { key: 'short-tail', text: '짧고 뭉툭한 꼬리가 스친 자리', members: ['bruno', 'ruby', 'ollie'] },
    { key: 'cloth', text: '목도리나 망토에서 풀린 천 실밥', members: ['leo', 'mimi'] },
    { key: 'apron', text: '앞치마 끈이나 주머니에서 떨어진 실', members: ['bruno', 'ruby'] },
    { key: 'ears', text: '뾰족한 귀가 스친 자국', members: ['leo', 'ruby', 'mimi'] },
    { key: 'heavy', text: '무게가 실린 깊은 발소리', members: ['bruno', 'ollie'] },
    { key: 'light', text: '가볍고 잦은 발소리', members: ['ruby', 'mimi'] },
  ];
  (Object.keys(BANDS) as BandId[]).forEach((band) => {
    const members = IDS.filter((id) => bands[id] === band);
    if (members.length >= 2) {
      list.push({
        key: `band-${band}`,
        text: `${BANDS[band].name} 겉옷에서 떨어진 실밥`,
        members,
      });
    }
  });
  return list;
}

function pickPredicate(
  predicates: Predicate[],
  member: SuspectId,
  rng: Rng,
  used: Set<string>,
): Predicate {
  const candidates = predicates.filter(
    (p) => p.members.includes(member) && p.members.length >= 2 && p.members.length <= 3,
  );
  const fresh = candidates.filter((p) => !used.has(p.key));
  const chosen = pick(fresh.length ? fresh : candidates, rng);
  used.add(chosen.key);
  return chosen;
}

function toAttribute(p: Predicate): MasterAttribute {
  return { key: p.key, text: p.text, members: p.members };
}

/* ------------------------------------------------------------------ */
/* 미니게임 퍼즐 생성                                                  */
/* ------------------------------------------------------------------ */

const CIPHER_ICONS = ['🐾', '🌙', '⭐', '🍄', '🗝️', '🦴', '🍯', '🎩', '🔔', '🕯️'];

function dialDigits(rng: Rng): [number, number, number] {
  return [2 + Math.floor(rng() * 8), 2 + Math.floor(rng() * 8), 2 + Math.floor(rng() * 8)];
}

function directLine(placeName: string, noun: string, d: number): string {
  if (noun === '시계' || noun === '압력계') {
    return `${placeName}의 ${noun} 바늘은 ${josa(String(d), '을/를')} 가리키고 있다.`;
  }
  return `${josa(`${placeName}의 ${noun}`, '에는')} ${d}개 표시가 새겨져 있다.`;
}

/** 숫자 세 자리를 직접 읽지 않고도 풀 수 있는 힌트 문장 3줄. */
function dialRiddle(
  placeName: string,
  mood: 'day' | 'night',
  digits: [number, number, number],
  rng: Rng,
): string[] {
  const nouns = shuffle(
    mood === 'day'
      ? ['시계', '계단', '등불', '나사', '램프', '상자']
      : ['압력계', '밸브', '톱니', '나사', '램프', '상자'],
    rng,
  ).slice(0, 3);

  return digits.map((d, i) => {
    const noun = nouns[i];
    const kinds =
      d % 3 === 0 ? ['sum', 'diff', 'times', 'direct'] : ['sum', 'diff', 'direct'];
    const kind = pick(kinds, rng);
    if (kind === 'sum' && d >= 3) {
      const a = 1 + Math.floor(rng() * (d - 2));
      return `${josa(noun, '은/는')} 왼쪽에 ${a}개, 오른쪽에 ${d - a}개 있다. 합치면 몇 개일까?`;
    }
    if (kind === 'diff') {
      const b = 1 + Math.floor(rng() * 3);
      return `${josa(noun, '이/가')} ${d + b}개 중 ${b}개가 망가졌다. 멀쩡한 것은 몇 개일까?`;
    }
    if (kind === 'times') {
      return `${josa(noun, '이/가')} ${d / 3}줄에 3개씩 놓여 있다. 모두 몇 개일까?`;
    }
    return directLine(placeName, noun, d);
  });
}

function buildCipherPuzzle(rng: Rng): MiniPuzzle {
  const icons = shuffle(CIPHER_ICONS, rng).slice(0, 4);
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, 4);
  const iconDigits: Record<string, number> = {};
  icons.forEach((icon, i) => {
    iconDigits[icon] = nums[i];
  });
  const codeIcons = shuffle(icons, rng).slice(0, 3);
  const digits = codeIcons.map((icon) => iconDigits[icon]) as [number, number, number];
  return { icons, iconDigits, codeIcons, digits };
}

function buildSequencePuzzle(rng: Rng): MiniPuzzle {
  const sequence = [0, 1, 2, 3].map(() => Math.floor(rng() * 4));
  // 네 번 모두 같은 색이면 너무 김빠지므로 최소 두 색이 섞이게 한다.
  if (new Set(sequence).size < 2) sequence[0] = (sequence[0] + 1) % 4;
  return { sequence };
}

function buildScalePuzzle(rng: Rng): MiniPuzzle {
  // 1·2·3·5g 추로 만들 수 있는 무게 중, 최소 두 개를 올려야 맞는 값.
  return { weight: 6 + Math.floor(rng() * 6) };
}

function buildPuzzle(
  game: MiniKind,
  rng: Rng,
  placeName: string,
  mood: 'day' | 'night',
): { puzzle: MiniPuzzle; riddle?: string[] } {
  switch (game) {
    case 'dial': {
      const digits = dialDigits(rng);
      return { puzzle: { digits }, riddle: dialRiddle(placeName, mood, digits, rng) };
    }
    case 'cipher':
      return { puzzle: buildCipherPuzzle(rng) };
    case 'sequence':
      return { puzzle: buildSequencePuzzle(rng) };
    case 'scale':
      return { puzzle: buildScalePuzzle(rng) };
    case 'trace':
      return { puzzle: { variant: pick<TraceVariant>(['foot', 'fur', 'prop'], rng) } };
    default:
      return { puzzle: { noteStyle: Math.floor(rng() * 3) } };
  }
}

/* ------------------------------------------------------------------ */
/* 사건 구성                                                          */
/* ------------------------------------------------------------------ */

function buildTestimonies(
  culprit: SuspectId,
  claimedPlace: string,
  claimedOf: SuspectId,
  placement: Record<SuspectId, string>,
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

/** 마스터: 이름 없이 속성·소거 단서만 보여 준다. */
function masterObservationFor(
  themeId: ThemeId,
  placeId: string,
  attribute: MasterAttribute,
  isScene: boolean,
  stolen: string,
): string {
  const t = THEMES[themeId];
  const place = t.places.find((p) => p.id === placeId)!;
  const moodLine = t.mood === 'day' ? '창가로 햇살이 비스듬히 든다.' : '등잔불이 낮게 흔들린다.';
  const head = isScene
    ? `${place.name}에 들어서자 공기가 싸늘하다. 진열대가 비어 있고 ${josa(stolen, '이/가')} 보이지 않는다.`
    : `${josa(place.name, '은/는')} 조용하다. ${moodLine}`;
  const trace = `${josa(attribute.text, '이/가')} 희미하게 남아 있다.`;
  return `${head} ${trace}`;
}

function buildRooms(
  themeId: ThemeId,
  scene: string,
  occupantByPlace: Record<string, SuspectId>,
  culprit: SuspectId,
  method: MethodId,
  claimedPlace: string,
  stolen: string,
  bands: Record<SuspectId, BandId>,
  rng: Rng,
): RoomClue[] {
  const t = THEMES[themeId];
  const placeIds = t.places.map((p) => p.id);
  const otherPlaces = placeIds.filter((p) => p !== scene);
  const notePlace = pick(otherPlaces, rng);
  // 사건 현장도, 메모가 있는 방도 아닌 곳 한 곳에서 수법 소거 단서를 찾는다.
  const elimPlace = pick(
    otherPlaces.filter((p) => p !== notePlace),
    rng,
  );

  // 세 개의 잠긴 단서에 서로 다른 미니게임 3종을 배정한다.
  const games = shuffle(ALL_GAMES, rng).slice(0, 3);
  // 방에서 2개, 잠긴 단서에서 1개를 지워 수법이 하나만 남게 한다.
  const wrongMethods = ALL_METHODS.filter((m) => m !== method);
  const roomEliminated = shuffle(wrongMethods, rng).slice(0, 2);
  const lockedEliminated = wrongMethods.find((m) => !roomEliminated.includes(m))!;

  const predicates = masterPredicates(bands);
  const used = new Set<string>();
  const scenePredicate = pickPredicate(predicates, culprit, rng, used);
  const attributesByPlace: Record<string, MasterAttribute> = {
    [scene]: toAttribute(scenePredicate),
  };
  t.places.forEach((place) => {
    if (place.id === scene) return;
    attributesByPlace[place.id] = toAttribute(
      pickPredicate(predicates, occupantByPlace[place.id], rng, used),
    );
  });
  // 잠긴 단서 두 개는 현장과 다른 속성 조각을 준다.
  const tracePredicate = pickPredicate(predicates, culprit, rng, used);
  const notePredicate = pickPredicate(predicates, culprit, rng, used);

  return t.places.map((place) => {
    const isScene = place.id === scene;
    const occupied = occupantByPlace[place.id];
    const locked: LockedClue[] = [];
    const eliminatedMethods = place.id === elimPlace ? roomEliminated : [];

    if (isScene) {
      const { puzzle: tracePuzzle, riddle: traceRiddle } = buildPuzzle(
        games[0],
        rng,
        place.name,
        t.mood,
      );
      locked.push({
        kind: 'trace',
        game: games[0],
        suspect: culprit,
        puzzle: tracePuzzle,
        riddle: traceRiddle,
        master: {
          text: `단서 봉투 속 사진 — ${josa(tracePredicate.text, '이/가')} 또렷하게 찍혀 있다.`,
          members: tracePredicate.members,
        },
      });
      const { puzzle: methodPuzzle, riddle } = buildPuzzle(games[1], rng, place.name, t.mood);
      locked.push({
        kind: 'method',
        game: games[1],
        rewardMethod: method,
        puzzle: methodPuzzle,
        riddle,
        master: {
          text: `상자 안에서 ${methodOf(lockedEliminated).elimText}.`,
          eliminates: [lockedEliminated],
        },
      });
    }
    if (place.id === notePlace) {
      const { puzzle: notePuzzle, riddle: noteRiddle } = buildPuzzle(
        games[2],
        rng,
        place.name,
        t.mood,
      );
      locked.push({
        kind: 'note',
        game: games[2],
        lockedPlace: claimedPlace,
        puzzle: notePuzzle,
        riddle: noteRiddle,
        master: {
          text: `메모 한 장 — "사건 무렵 ${josa(notePredicate.text, '이/가')} 보였다."`,
          members: notePredicate.members,
        },
      });
    }

    return {
      placeId: place.id,
      isScene,
      occupantKnown: !isScene,
      occupant: occupied,
      observation: isScene
        ? observationForScene(themeId, place.id, stolen)
        : observationForClean(themeId, place.id, occupied, stolen),
      masterObservation: masterObservationFor(
        themeId,
        place.id,
        attributesByPlace[place.id],
        isScene,
        stolen,
      ),
      masterAttribute: attributesByPlace[place.id],
      locked,
      eliminatedMethods,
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
  const bands = buildBands(rng);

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

  const testimonies = buildTestimonies(culprit, claimedPlace, claimedOf, placement, rng);
  const rooms = buildRooms(
    themeId,
    scene,
    occupantByPlace,
    culprit,
    method,
    claimedPlace,
    stolen,
    bands,
    rng,
  );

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
    bands,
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
 * level 1: 증언 + 방 관찰(마스터: 속성 단서·수법 소거 / 주니어: 방 주인 발자국)
 * level 2: + 잠긴 단서(마스터: 이름 없는 조각 / 주니어: 정확한 흔적)
 */
export function matchesEvidence(
  mystery: Mystery,
  world: World,
  level: 0 | 1 | 2,
  difficulty: Difficulty = 'junior',
): boolean {
  if (level >= 1) {
    if (world.scene !== mystery.scene) return false;
    for (const room of mystery.rooms) {
      if (difficulty === 'master') {
        if (room.masterAttribute) {
          const inRoom = IDS.find((s) => world.placement[s] === room.placeId)!;
          if (!room.masterAttribute.members.includes(inRoom)) return false;
        }
      } else if (room.occupantKnown && world.placement[room.occupant] !== room.placeId) {
        return false;
      }
      if (room.eliminatedMethods.includes(world.method)) return false;
    }
  }
  if (level >= 2) {
    for (const room of mystery.rooms) {
      for (const clue of room.locked) {
        if (difficulty === 'master') {
          const m = clue.master;
          if (!m) continue;
          if (m.members && !m.members.includes(world.culprit)) return false;
          if (m.eliminates && m.eliminates.includes(world.method)) return false;
        } else {
          if (clue.kind === 'trace' && clue.suspect && world.placement[clue.suspect] !== room.placeId) {
            return false;
          }
          if (clue.kind === 'method' && clue.rewardMethod && world.method !== clue.rewardMethod) {
            return false;
          }
        }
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

function summarize(worlds: World[]): SolveResult {
  const triples = Array.from(new Set(worlds.map((w) => `${w.culprit}|${w.scene}|${w.method}`)));
  const culprits = Array.from(new Set(worlds.map((w) => w.culprit)));
  const methods = Array.from(new Set(worlds.map((w) => w.method)));
  return { worlds, triples, culprits, methods };
}

export function solve(
  mystery: Mystery,
  level: 0 | 1 | 2,
  difficulty: Difficulty = 'junior',
): SolveResult {
  const worlds = allWorlds(mystery.themeId).filter(
    (w) =>
      matchesTestimonies(mystery, w) && matchesEvidence(mystery, w, level, difficulty),
  );
  return summarize(worlds);
}

/** 마스터: 방 한 곳의 일반 단서만 조합했을 때(증언 + 그 방) 남는 후보. */
export function solveMasterSingle(mystery: Mystery, roomId: string): SolveResult {
  const room = mystery.rooms.find((r) => r.placeId === roomId)!;
  const worlds = allWorlds(mystery.themeId).filter((w) => {
    if (!matchesTestimonies(mystery, w)) return false;
    if (w.scene !== mystery.scene) return false;
    if (room.masterAttribute) {
      const inRoom = IDS.find((s) => w.placement[s] === room.placeId)!;
      if (!room.masterAttribute.members.includes(inRoom)) return false;
    }
    if (room.eliminatedMethods.includes(w.method)) return false;
    return true;
  });
  return summarize(worlds);
}

export interface CaseCheck {
  ok: boolean;
  reasons: string[];
}

/** 두 난이도 모두에서 유일해가 나오는지 검사한다. */
export function checkCase(mystery: Mystery): CaseCheck {
  const reasons: string[] = [];
  const truth = `${mystery.culprit}|${mystery.scene}|${mystery.method}`;

  /* 주니어: 방 주인 발자국이 그대로 보이므로 방 관찰만으로는 아직 유일해가 아니어야 한다. */
  const j0 = solve(mystery, 0, 'junior');
  const j1 = solve(mystery, 1, 'junior');
  const j2 = solve(mystery, 2, 'junior');
  if (j0.culprits.length < 2) reasons.push('증언만으로 진범이 특정됨');
  if (!j0.culprits.includes(mystery.culprit)) reasons.push('증언만으로 진범 후보에서 참 해답이 빠짐');
  if (j0.triples.length < 2) reasons.push('증언만으로 해가 유일해짐');
  if (j1.triples.length < 2) reasons.push('주니어: 방 관찰만으로 해가 유일해짐');
  if (j2.triples.length !== 1) reasons.push(`주니어: 잠긴 단서 포함 해 ${j2.triples.length}개 (1개여야 함)`);
  if (j2.triples[0] !== truth) reasons.push('주니어: 유일해가 실제 사건과 다름');

  /* 마스터: 방 일반 단서는 이름을 말하지 않으므로, 그것만으로는 후보가 2명 이상이어야 한다. */
  const m1 = solve(mystery, 1, 'master');
  const m2 = solve(mystery, 2, 'master');
  if (m1.culprits.length < 2) reasons.push('마스터: 방 일반 단서만으로 진범이 특정됨');
  if (m1.methods.length < 2) reasons.push('마스터: 방 일반 단서만으로 수법이 특정됨');
  if (m1.triples.length < 2) reasons.push('마스터: 방 일반 단서만으로 해가 유일해짐');
  if (m2.triples.length !== 1) reasons.push(`마스터: 잠긴 단서 포함 해 ${m2.triples.length}개 (1개여야 함)`);
  if (m2.triples[0] !== truth) reasons.push('마스터: 유일해가 실제 사건과 다름');

  /* 방 하나 + 증언만으로 진범이 특정되면 안 된다. */
  for (const room of mystery.rooms) {
    const single = solveMasterSingle(mystery, room.placeId);
    if (single.culprits.length < 2) {
      reasons.push(`마스터: ${room.placeId} 한 곳만으로 진범이 특정됨`);
      break;
    }
  }
  return { ok: reasons.length === 0, reasons };
}

export function makeCase(seed: number, themeId: ThemeId, maxTries = 160): Mystery {
  // 시드마다 진범이 골고루 나오도록, 가능하면 seed % 5에 해당하는 진범의 사건을 고른다.
  const preferred = IDS[seed % IDS.length];
  let firstOk: Mystery | null = null;
  for (let attempt = 0; attempt < maxTries; attempt += 1) {
    const candidate = buildWorld(hashSeed(seed, themeId, attempt), themeId);
    candidate.seed = seed;
    if (!checkCase(candidate).ok) continue;
    if (!firstOk) firstOk = candidate;
    if (candidate.culprit === preferred) return candidate;
  }
  if (firstOk) return firstOk;
  // 이론상 도달하지 않는다. 안전용으로 마지막 후보를 돌려준다.
  const fallback = buildWorld(hashSeed(seed, themeId, 0), themeId);
  fallback.seed = seed;
  return fallback;
}

/** 잠긴 단서로 확인한 수법(주니어 모드용). */
export function confirmedMethods(mystery: Mystery, unlocked: string[]): MethodId[] {
  const out: MethodId[] = [];
  for (const room of mystery.rooms) {
    room.locked.forEach((clue, idx) => {
      if (
        clue.kind === 'method' &&
        clue.rewardMethod &&
        unlocked.includes(`${room.placeId}#${idx}`) &&
        !out.includes(clue.rewardMethod)
      ) {
        out.push(clue.rewardMethod);
      }
    });
  }
  return out;
}

/** 조사·해금한 단서로 지울 수 있는 수법(중복 없이). */
export function eliminatedMethodsOf(
  mystery: Mystery,
  searched?: string[],
  unlocked: string[] = [],
): MethodId[] {
  const out: MethodId[] = [];
  for (const room of mystery.rooms) {
    if (searched && !searched.includes(room.placeId)) continue;
    for (const m of room.eliminatedMethods) {
      if (!out.includes(m)) out.push(m);
    }
    room.locked.forEach((clue, idx) => {
      if (!unlocked.includes(`${room.placeId}#${idx}`)) return;
      for (const m of clue.master?.eliminates ?? []) {
        if (!out.includes(m)) out.push(m);
      }
    });
  }
  return out;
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
  )} ${s.name + '의'} 흔적과 ${methodOf(mystery.method).traceText}${
    hasBatchim(methodOf(mystery.method).traceText) ? '이' : '가'
  } 발견됐다.`;
}
