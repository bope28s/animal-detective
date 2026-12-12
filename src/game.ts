import type { Difficulty, Mystery, SuspectId, ThemeId } from './types';
import { josa, methodOf, placeOf, suspectOf } from './engine/mystery';

export interface ClueEntry {
  id: string;
  icon: string;
  text: string;
  kind: 'room' | 'trace' | 'dial' | 'note' | 'talk';
}

export interface CaseState {
  mystery: Mystery;
  difficulty: Difficulty;
  searched: string[];
  unlocked: string[];
  interviewed: string[];
  clues: ClueEntry[];
  marks: Record<string, number>;
  accusations: number;
}

export function emptyCase(mystery: Mystery, difficulty: Difficulty): CaseState {
  return {
    mystery,
    difficulty,
    searched: [],
    unlocked: [],
    interviewed: [],
    clues: [],
    marks: {},
    accusations: 0,
  };
}

export function roomClueKey(placeId: string, index: number) {
  return `${placeId}#${index}`;
}

export function addClue(clues: ClueEntry[], entry: ClueEntry): ClueEntry[] {
  if (clues.some((c) => c.id === entry.id)) return clues;
  return [...clues, entry];
}

export function roomClueEntry(mystery: Mystery, placeId: string): ClueEntry {
  const room = mystery.rooms.find((r) => r.placeId === placeId)!;
  const place = placeOf(mystery.themeId, placeId);
  if (room.isScene) {
    return {
      id: `room:${placeId}`,
      icon: '❗',
      kind: 'room',
      text: `${place.name} — ${josa(mystery.stolen, '이/가')} 사라졌다. 발자국이 흐릿하다.`,
    };
  }
  const occ = suspectOf(room.occupant);
  return {
    id: `room:${placeId}`,
    icon: '🐾',
    kind: 'room',
    text: `${place.name} — ${occ.name + '의'} ${occ.foot} 확인. 이상 없음.`,
  };
}

export function talkClueEntry(mystery: Mystery, suspectId: SuspectId): ClueEntry {
  const t = mystery.testimonies.find((x) => x.suspectId === suspectId)!;
  const s = suspectOf(suspectId);
  const place = placeOf(mystery.themeId, t.place);
  const absent = suspectOf(t.absent);
  return {
    id: `talk:${suspectId}`,
    icon: '💬',
    kind: 'talk',
    text: `${s.name} — "${place.name}에 있었다. ${josa(absent.name, '은/는')} 못 봤다."`,
  };
}

export function lockedClueEntry(mystery: Mystery, placeId: string, clueIndex: number): ClueEntry {
  const room = mystery.rooms.find((r) => r.placeId === placeId)!;
  const clue = room.locked[clueIndex];
  const place = placeOf(mystery.themeId, placeId);
  if (clue.kind === 'trace') {
    const s = suspectOf(clue.suspect);
    return {
      id: `lock:${placeholder(placeId, clueIndex)}`,
      icon: '🐾',
      kind: 'trace',
      text: `${place.name}의 흐릿한 발자국은 ${s.name + '의'} ${s.foot}와 일치!`,
    };
  }
  if (clue.kind === 'dial') {
    const m = methodOf(clue.rewardMethod);
    return {
      id: `lock:${placeholder(placeId, clueIndex)}`,
      icon: '🔓',
      kind: 'dial',
      text: `자물쇠 상자 안에서 ${m.emoji} ${m.name} 흔적 발견 — ${m.traceText}`,
    };
  }
  const locked = placeOf(mystery.themeId, clue.lockedPlace);
  return {
    id: `lock:${placeholder(placeId, clueIndex)}`,
    icon: '📝',
    kind: 'note',
    text: `찢어진 메모 — "사건 시각, ${locked.name + '의'} 문은 밖에서 잠겨 있었다."`,
  };
}

function placeholder(placeId: string, idx: number) {
  return `${placeId}#${idx}`;
}

export function markKey(suspectId: SuspectId, placeId: string) {
  return `${suspectId}|${placeId}`;
}

export function nextMark(current = 0): number {
  return (current + 1) % 3;
}

export function investigations(state: CaseState): number {
  return state.searched.length + state.interviewed.length;
}

export function starsFor(count: number): number {
  if (count <= 8) return 3;
  if (count <= 11) return 2;
  return 1;
}

const BEST_KEY = 'ad.best.v1';

export function loadBest(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export function saveBest(key: string, count: number) {
  const best = loadBest();
  if (best[key] === undefined || count < best[key]) {
    best[key] = count;
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(best));
    } catch {
      /* ignore */
    }
  }
}

export function bestKey(themeId: ThemeId, difficulty: Difficulty) {
  return `${themeId}.${difficulty}`;
}

export function isCorrect(
  mystery: Mystery,
  difficulty: Difficulty,
  answer: { culprit: SuspectId; place: string; method: string },
): boolean {
  if (mystery.culprit !== answer.culprit) return false;
  if (mystery.scene !== answer.place) return false;
  if (difficulty === 'master' && mystery.method !== answer.method) return false;
  return true;
}
