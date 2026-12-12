import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { Difficulty, ThemeId } from '../types';
import type { ClueEntry } from '../game';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ??
  'https://ushboobehhbdkxbqhygx.supabase.co';
const SUPABASE_KEY =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ??
  'sb_publishable_dkjZaM0hOELQhgvkndECBQ_1G3uuNYF';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  realtime: { params: { eventsPerSecond: 10 } },
});

export interface RoomPlayer {
  id: string;
  name: string;
  difficulty: Difficulty;
  searched: string[];
  unlocked: string[];
  interviewed: string[];
  clues: ClueEntry[];
  marks: Record<string, number>;
  accusations: number;
  penaltyUntil: number;
  eliminated: boolean;
  solvedAt: number | null;
  joinedAt: number;
}

export interface RoomData {
  code: string;
  status: 'lobby' | 'playing' | 'finished';
  themeId: ThemeId;
  seed: number;
  hostId: string;
  players: Record<string, RoomPlayer>;
  winnerId: string | null;
  startedAt: number;
}

interface RoomRow {
  code: string;
  status: RoomData['status'];
  state: RoomData;
  version: number;
  closed: boolean;
}

const CODE_DIGITS = '0123456789';

function randomCode(): string {
  let out = '';
  for (let i = 0; i < 4; i += 1) out += CODE_DIGITS[Math.floor(Math.random() * 10)];
  return out;
}

export function newPlayer(name: string, difficulty: Difficulty): RoomPlayer {
  return {
    id: `p-${Math.random().toString(36).slice(2, 9)}`,
    name: name.trim().slice(0, 12) || '탐정',
    difficulty,
    searched: [],
    unlocked: [],
    interviewed: [],
    clues: [],
    marks: {},
    accusations: 0,
    penaltyUntil: 0,
    eliminated: false,
    solvedAt: null,
    joinedAt: Date.now(),
  };
}

export function savedPlayerId(): string | null {
  try {
    return localStorage.getItem('ad.pid');
  } catch {
    return null;
  }
}

export function savePlayerId(id: string) {
  try {
    localStorage.setItem('ad.pid', id);
  } catch {
    /* ignore */
  }
}

export async function fetchRoom(code: string): Promise<RoomData | null> {
  const { data, error } = await supabase
    .from('mystery_rooms')
    .select('*')
    .eq('code', code)
    .maybeSingle<RoomRow>();
  if (error) throw error;
  if (!data || data.closed) return null;
  return data.state;
}

export async function createRoom(themeId: ThemeId, host: RoomPlayer): Promise<RoomData> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = randomCode();
    const state: RoomData = {
      code,
      status: 'lobby',
      themeId,
      seed: 0,
      hostId: host.id,
      players: { [host.id]: host },
      winnerId: null,
      startedAt: 0,
    };
    const { data, error } = await supabase
      .from('mystery_rooms')
      .insert({
        code,
        status: 'lobby',
        state,
        version: 1,
        closed: false,
      })
      .select()
      .maybeSingle<RoomRow>();
    if (!error && data) return data.state;
    // 코드 중복(primary key)이면 다시 시도한다.
    if (error && !/duplicate key|23505/i.test(error.message)) throw error;
  }
  throw new Error('방 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}

export async function joinRoom(code: string, player: RoomPlayer): Promise<RoomData> {
  const next = await updateRoom(code, (room) => {
    if (room.status === 'finished') return room;
    const existing = Object.values(room.players).find(
      (p) => p.id === player.id || p.name === player.name,
    );
    if (existing) {
      room.players[existing.id] = { ...existing, name: player.name, difficulty: player.difficulty };
      return room;
    }
    if (Object.keys(room.players).length >= 4) throw new Error('방이 가득 찼어요(최대 4명).');
    room.players[player.id] = player;
    return room;
  });
  return next;
}

/**
 * 낙관적 잠금으로 방 상태를 안전하게 갱신한다.
 * 여러 명이 동시에 써도 version이 다르면 다시 읽고 재시도한다.
 */
export async function updateRoom(
  code: string,
  mutator: (room: RoomData) => RoomData,
): Promise<RoomData> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const { data: row, error } = await supabase
      .from('mystery_rooms')
      .select('*')
      .eq('code', code)
      .maybeSingle<RoomRow>();
    if (error) throw error;
    if (!row) throw new Error('방을 찾을 수 없어요. 코드를 확인해 주세요.');

    const draft: RoomData = JSON.parse(JSON.stringify(row.state));
    const next = mutator(draft);
    const { data: updated, error: updateError } = await supabase
      .from('mystery_rooms')
      .update({ state: next, status: next.status, version: row.version + 1 })
      .eq('code', code)
      .eq('version', row.version)
      .select()
      .maybeSingle<RoomRow>();
    if (updateError) {
      lastError = updateError;
      if (!/violat|conflict|row-level/i.test(updateError.message)) throw updateError;
    } else if (updated) {
      return updated.state;
    }
    await new Promise((r) => setTimeout(r, 120 + attempt * 90));
  }
  throw lastError instanceof Error ? lastError : new Error('방 상태를 저장하지 못했어요.');
}

export function subscribeRoom(code: string, onChange: (room: RoomData) => void): RealtimeChannel {
  const channel = supabase
    .channel(`mystery-room-${code}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'mystery_rooms', filter: `code=eq.${code}` },
      (payload) => {
        const row = payload.new as RoomRow;
        if (row?.state) onChange(row.state);
      },
    )
    .subscribe();
  return channel;
}

export async function closeRoom(code: string): Promise<void> {
  await supabase.from('mystery_rooms').update({ closed: true }).eq('code', code);
}

export async function leaveRoom(code: string, playerId: string): Promise<void> {
  try {
    await updateRoom(code, (room) => {
      const p = room.players[playerId];
      if (p) {
        p.eliminated = true;
        p.name = `${p.name}`;
      }
      return room;
    });
  } catch {
    /* 나가기는 실패해도 조용히 넘어간다 */
  }
}
