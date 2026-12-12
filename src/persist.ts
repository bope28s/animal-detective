import type { CaseState } from './game';

/* ------------------------------------------------------------------ */
/* 1인 수사 자동 저장 · 새로고침 이어하기                              */
/* ------------------------------------------------------------------ */

export interface SoloSave {
  state: CaseState;
  over: { won: boolean; reason?: string } | null;
  penaltyUntil: number;
  best: number | null;
}

const SOLO_KEY = 'ad.solo.v1';
/** 저장 형식이 바뀌면 올린다. 예전 저장은 조용히 버린다. */
const SAVE_VERSION = 3;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSolo(): SoloSave | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(SOLO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SoloSave & { v?: number };
    const st = parsed?.state;
    if (
      parsed.v !== SAVE_VERSION ||
      !st?.mystery ||
      typeof st.mystery.seed !== 'number' ||
      !Array.isArray(st.mystery.rooms) ||
      st.mystery.rooms.length === 0
    ) {
      s.removeItem(SOLO_KEY);
      return null;
    }
    return {
      state: {
        ...st,
        searched: st.searched ?? [],
        unlocked: st.unlocked ?? [],
        interviewed: st.interviewed ?? [],
        clues: st.clues ?? [],
        marks: st.marks ?? {},
        accusations: st.accusations ?? 0,
      },
      over: parsed.over ?? null,
      penaltyUntil: typeof parsed.penaltyUntil === 'number' ? parsed.penaltyUntil : 0,
      best: typeof parsed.best === 'number' ? parsed.best : null,
    };
  } catch {
    s.removeItem(SOLO_KEY);
    return null;
  }
}

export function saveSolo(save: SoloSave) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(SOLO_KEY, JSON.stringify({ ...save, v: SAVE_VERSION }));
  } catch {
    /* 저장 공간이 없으면 조용히 넘어간다 */
  }
}

export function clearSolo() {
  storage()?.removeItem(SOLO_KEY);
}

/* ------------------------------------------------------------------ */
/* 온라인 대전 방 세션 (방 코드 · 내 참가자 ID)                        */
/* ------------------------------------------------------------------ */

export interface RoomSession {
  code: string;
  meId: string;
}

const ROOM_KEY = 'ad.room.v1';

export function loadRoomSession(): RoomSession | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoomSession;
    if (!/^\d{4}$/.test(parsed?.code ?? '') || !parsed?.meId) {
      s.removeItem(ROOM_KEY);
      return null;
    }
    return { code: parsed.code, meId: parsed.meId };
  } catch {
    s.removeItem(ROOM_KEY);
    return null;
  }
}

export function saveRoomSession(session: RoomSession) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(ROOM_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function clearRoomSession() {
  storage()?.removeItem(ROOM_KEY);
}
