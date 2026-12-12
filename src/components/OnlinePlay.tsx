import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { THEMES, themeList } from '../data/content';
import { josa, makeCase } from '../engine/mystery';
import {
  bestKey,
  isCorrect,
  investigations,
  loadBest,
  lockedClueEntry,
  roomClueEntry,
  saveBest,
  starsFor,
  type CaseState,
  type ClueEntry,
} from '../game';
import {
  closeRoom,
  createRoom,
  fetchRoom,
  joinRoom,
  newPlayer,
  savePlayerId,
  savedPlayerId,
  subscribeRoom,
  updateRoom,
  type RoomData,
  type RoomPlayer,
} from '../net/room';
import { randomSeed } from '../engine/rng';
import { clearRoomSession, loadRoomSession, saveRoomSession } from '../persist';
import type { Accusation, Difficulty, ThemeId } from '../types';
import { Play, type Opponent } from './Play';
import { Result } from './Result';

interface Props {
  onHome: () => void;
}

export function OnlinePlay({ onHome }: Props) {
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('ad.name') ?? '';
    } catch {
      return '';
    }
  });
  const [difficulty, setDifficulty] = useState<Difficulty>('junior');
  const [theme, setTheme] = useState<ThemeId>('festival');
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<RoomData | null>(null);
  const [meId, setMeId] = useState<string>(() => savedPlayerId() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [restoring, setRestoring] = useState(() => Boolean(loadRoomSession()));
  const busyRef = useRef(false);
  const lastJsonRef = useRef('');

  // 새로고침해도 마지막으로 들어가 있던 방에 자동으로 다시 입장한다.
  useEffect(() => {
    if (!restoring) return undefined;
    const saved = loadRoomSession();
    if (!saved) {
      setRestoring(false);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const fresh = await fetchRoom(saved.code);
        if (cancelled) return;
        const player = fresh?.players[saved.meId];
        if (fresh && player) {
          savePlayerId(saved.meId);
          setMeId(saved.meId);
          setName(player.name);
          setRoom(fresh);
        } else {
          clearRoomSession();
        }
      } catch {
        /* 네트워크 오류면 세션을 남겨 두고 설정 화면으로 돌아간다 */
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [restoring]);

  // 방에 들어가 있는 동안 세션을 저장한다.
  useEffect(() => {
    if (room && meId) saveRoomSession({ code: room.code, meId });
  }, [room?.code, meId]);

  // 실시간 이벤트가 늦거나 끊겨도 상태가 어긋나지 않도록 3.5초마다 한 번 확인한다.
  useEffect(() => {
    if (!room) return undefined;
    const code = room.code;
    const timer = setInterval(async () => {
      if (busyRef.current) return;
      try {
        const fresh = await fetchRoom(code);
        if (!fresh) return;
        const json = JSON.stringify(fresh);
        if (json !== lastJsonRef.current) {
          lastJsonRef.current = json;
          setRoom(fresh);
        }
      } catch {
        /* 폴링 실패는 조용히 넘긴다 */
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [room?.code]);

  const rememberName = (value: string) => {
    setName(value);
    try {
      localStorage.setItem('ad.name', value);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!room) return undefined;
    const ch = subscribeRoom(room.code, (next) => setRoom(next));
    setChannel(ch);
    return () => {
      void ch.unsubscribe();
      setChannel(null);
    };
  }, [room?.code]);

  const mystery = useMemo(
    () => (room && room.seed ? makeCase(room.seed, room.themeId) : null),
    [room?.seed, room?.themeId],
  );

  const me = room ? room.players[meId] : undefined;
  const myDifficulty: Difficulty = me?.difficulty ?? difficulty;

  const myState: CaseState | null = mystery && me
    ? {
        mystery,
        difficulty: myDifficulty,
        searched: me.searched ?? [],
        unlocked: me.unlocked ?? [],
        interviewed: me.interviewed ?? [],
        clues: me.clues ?? [],
        marks: me.marks ?? {},
        accusations: me.accusations ?? 0,
      }
    : null;

  const opponents: Opponent[] = room
    ? Object.values(room.players).map((p) => ({
        name: p.name,
        difficulty: p.difficulty,
        progress: (p.clues ?? []).length,
        eliminated: p.eliminated,
        solved: Boolean(p.solvedAt),
        me: p.id === meId,
      }))
    : [];

  const mutate = useCallback(
    async (fn: (draft: RoomData) => void) => {
      if (!room) return;
      const previous = room;
      // 내 화면에는 먼저 반영하고(낙관적), 서버 응답으로 확정한다.
      const optimistic = JSON.parse(JSON.stringify(room)) as RoomData;
      fn(optimistic);
      setRoom(optimistic);
      busyRef.current = true;
      setBusy(true);
      try {
        const next = await updateRoom(room.code, (draft) => {
          fn(draft);
          return draft;
        });
        setRoom(next);
      } catch (e) {
        setRoom(previous);
        setError(e instanceof Error ? e.message : '방 상태를 저장하지 못했어요.');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [room],
  );

  const patchMe = (fn: (p: RoomPlayer) => void) =>
    mutate((draft) => {
      const p = draft.players[meId];
      if (p) fn(p);
    });

  const doCreate = async () => {
    setError(null);
    setBusy(true);
    try {
      const player = newPlayer(name || '탐정', difficulty);
      const created = await createRoom(theme, player);
      savePlayerId(player.id);
      setMeId(player.id);
      setRoom(created);
    } catch (e) {
      setError(e instanceof Error ? e.message : '방을 만들지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const doJoin = async () => {
    setError(null);
    if (!/^\d{4}$/.test(code)) {
      setError('4자리 숫자 방 코드를 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const player = newPlayer(name || '탐정', difficulty);
      const joined = await joinRoom(code, player);
      const mine = Object.values(joined.players).find((p) => p.name === player.name)!;
      savePlayerId(mine.id);
      setMeId(mine.id);
      setRoom(joined);
    } catch (e) {
      setError(e instanceof Error ? e.message : '방에 들어가지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  const startRound = () =>
    mutate((draft) => {
      if (draft.hostId !== meId) return;
      draft.status = 'playing';
      draft.seed = randomSeed();
      draft.startedAt = Date.now();
      draft.winnerId = null;
      Object.values(draft.players).forEach((p) => {
        p.searched = [];
        p.unlocked = [];
        p.interviewed = [];
        p.clues = [];
        p.marks = {};
        p.accusations = 0;
        p.penaltyUntil = 0;
        p.eliminated = false;
        p.solvedAt = null;
      });
    });

  const backToLobby = () =>
    mutate((draft) => {
      draft.status = 'lobby';
      draft.seed = 0;
      draft.winnerId = null;
      Object.values(draft.players).forEach((p) => {
        p.searched = [];
        p.unlocked = [];
        p.interviewed = [];
        p.clues = [];
        p.marks = {};
        p.accusations = 0;
        p.penaltyUntil = 0;
        p.eliminated = false;
        p.solvedAt = null;
      });
    });

  const leave = async () => {
    if (room) {
      try {
        await mutate((draft) => {
          const p = draft.players[meId];
          if (p) p.eliminated = true;
        });
      } catch {
        /* ignore */
      }
      if (channel) void channel.unsubscribe();
    }
    clearRoomSession();
    setRoom(null);
    onHome();
  };

  const onAccuse = async (answer: Accusation) => {
    if (!mystery) return;
    const ok = isCorrect(mystery, myDifficulty, answer);
    await mutate((draft) => {
      const p = draft.players[meId];
      if (!p) return;
      p.accusations = (p.accusations ?? 0) + 1;
      if (ok) {
        p.solvedAt = Date.now();
        draft.status = 'finished';
        draft.winnerId = meId;
      } else if (p.accusations >= 2) {
        p.eliminated = true;
      } else {
        p.penaltyUntil = Date.now() + 15000;
      }
    });
  };

  /* ------------------------------- 화면 ------------------------------- */

  if (restoring) {
    return (
      <div className="lobby">
        <main className="lobby-main">
          <p className="restoring">🔄 이전 수사에 다시 연결하는 중…</p>
          <p className="muted small center">방 코드와 내 진행도를 불러오고 있어요.</p>
        </main>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="online-setup">
        <header className="topbar">
          <button type="button" className="icon-btn" aria-label="뒤로" onClick={onHome}>
            ←
          </button>
          <div className="topbar-mid">
            <span className="topbar-title">온라인 대전</span>
          </div>
          <span className="icon-btn ghost" />
        </header>
        <main className="setup-main">
          <h1>2~4인 동시 수사</h1>
          <p className="muted">같은 사건을 동시에 조사하고, 먼저 정답을 지목하는 사람이 승리!</p>

          <label className="field">
            <span>탐정 이름</span>
            <input
              value={name}
              maxLength={12}
              placeholder="예: 제이크 탐정"
              onChange={(e) => rememberName(e.target.value)}
            />
          </label>

          <div className="field">
            <span>내 난이도 (로비에서도 바꿀 수 있어요)</span>
            <div className="seg">
              <button
                type="button"
                className={difficulty === 'junior' ? 'on' : ''}
                onClick={() => setDifficulty('junior')}
              >
                🐣 주니어
              </button>
              <button
                type="button"
                className={difficulty === 'master' ? 'on' : ''}
                onClick={() => setDifficulty('master')}
              >
                🕵️ 마스터
              </button>
            </div>
          </div>

          <div className="field">
            <span>방 만들기 (사건 테마)</span>
            <div className="theme-row small">
              {themeList.map((th) => (
                <button
                  type="button"
                  key={th.id}
                  className={`theme-card mini ${theme === th.id ? 'on' : ''}`}
                  onClick={() => setTheme(th.id)}
                >
                  <span className="theme-thumb" style={{ backgroundImage: `url(${th.bg})` }} />
                  <strong>{th.name}</strong>
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={doCreate}>
              4자리 코드로 방 만들기
            </button>
          </div>

          <div className="or">또는</div>

          <div className="field">
            <span>방 코드로 입장</span>
            <div className="join-row">
              <input
                className="code-input"
                value={code}
                inputMode="numeric"
                maxLength={4}
                placeholder="0000"
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={doJoin}>
                입장
              </button>
            </div>
          </div>

          {error ? <p className="error">{error}</p> : null}
        </main>
      </div>
    );
  }

  if (room.status === 'lobby') {
    const players = Object.values(room.players);
    const isHost = room.hostId === meId;
    return (
      <div className="lobby">
        <header className="topbar">
          <button type="button" className="icon-btn" aria-label="나가기" onClick={leave}>
            ←
          </button>
          <div className="topbar-mid">
            <span className="topbar-title">로비</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="새로고침"
            onClick={() => fetchRoom(room.code).then((r) => r && setRoom(r))}
          >
            ↻
          </button>
        </header>
        <main className="lobby-main">
          <p className="lobby-label">방 코드</p>
          <p className="lobby-code">{room.code}</p>
          <p className="muted">친구에게 이 4자리 숫자를 알려 주세요.</p>

          <div className="lobby-theme">
            사건: <b>{THEMES[room.themeId].name}</b>
          </div>

          <h2>탐정 {players.length}명</h2>
          <ul className="lobby-players">
            {players.map((p) => (
              <li key={p.id} className={p.id === meId ? 'me' : ''}>
                <span className="lobby-name">
                  {p.name}
                  {p.id === room.hostId ? <em>방장</em> : null}
                </span>
                <span className="lobby-diff">{p.difficulty === 'junior' ? '🐣 주니어' : '🕵️ 마스터'}</span>
              </li>
            ))}
          </ul>

          <div className="field">
            <span>내 난이도</span>
            <div className="seg">
              <button
                type="button"
                className={myDifficulty === 'junior' ? 'on' : ''}
                onClick={() =>
                  mutate((d) => {
                    const p = d.players[meId];
                    if (p) p.difficulty = 'junior';
                  })
                }
              >
                🐣 주니어
              </button>
              <button
                type="button"
                className={myDifficulty === 'master' ? 'on' : ''}
                onClick={() =>
                  mutate((d) => {
                    const p = d.players[meId];
                    if (p) p.difficulty = 'master';
                  })
                }
              >
                🕵️ 마스터
              </button>
            </div>
          </div>

          {isHost ? (
            <button type="button" className="btn btn-primary btn-big" disabled={busy} onClick={startRound}>
              수사 시작
            </button>
          ) : (
            <p className="muted center">방장이 시작하기를 기다리는 중…</p>
          )}
          {error ? <p className="error">{error}</p> : null}
        </main>
      </div>
    );
  }

  if (room.status === 'finished') {
    const winner = room.winnerId ? room.players[room.winnerId] : null;
    const won = room.winnerId === meId && Boolean(me?.solvedAt) && Boolean(mystery) &&
      myState !== null && isCorrect(mystery!, myDifficulty, { culprit: mystery!.culprit, place: mystery!.scene, method: mystery!.method });
    if (!mystery) return null;
    return (
      <Result
        mystery={mystery}
        difficulty={myDifficulty}
        won={Boolean(won)}
        investigations={myState ? investigations(myState) : 0}
        stars={0}
        best={null}
        online={{
          winnerName: winner?.name ?? null,
          players: Object.values(room.players).map((p) => ({
            name: p.name,
            progress: (p.clues ?? []).length,
            solved: Boolean(p.solvedAt),
            eliminated: p.eliminated,
          })),
        }}
        onRestart={backToLobby}
        onHome={async () => {
          await closeRoom(room.code);
          await leave();
        }}
        reason="온라인 대전 결과"
      />
    );
  }

  if (me && me.eliminated && !me.solvedAt) {
    return (
      <div className="lobby">
        <header className="topbar">
          <button type="button" className="icon-btn" aria-label="나가기" onClick={leave}>
            ←
          </button>
          <div className="topbar-mid">
            <span className="topbar-title">방 {room.code}</span>
          </div>
          <span className="icon-btn ghost" />
        </header>
        <main className="lobby-main">
          <h1 className="out-title">😵 이번 판에서 탈락했어요</h1>
          <p className="muted">2차 오답으로 지목 기회를 모두 잃었습니다. 다른 탐정들이 수사를 이어갑니다.</p>
          <h2>수사 현황</h2>
          <ul className="lobby-players">
            {Object.values(room.players).map((p) => (
              <li key={p.id} className={p.id === meId ? 'me' : ''}>
                <span className="lobby-name">
                  {p.name}
                  {p.id === room.hostId ? <em>방장</em> : null}
                </span>
                <span className="lobby-diff">
                  {p.solvedAt ? '정답' : p.eliminated ? '탈락' : `단서 ${(p.clues ?? []).length}개`}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-ghost btn-big" onClick={backToLobby}>
            로비로 돌아가기
          </button>
        </main>
      </div>
    );
  }

  if (!mystery || !me || !myState) {
    return (
      <div className="lobby">
        <main className="lobby-main">
          <p>사건을 준비하고 있어요…</p>
          <button type="button" className="btn btn-ghost" onClick={() => fetchRoom(room.code).then((r) => r && setRoom(r))}>
            새로고침
          </button>
        </main>
      </div>
    );
  }

  return (
    <Play
      mystery={mystery}
      difficulty={myDifficulty}
      state={myState}
      mode="online"
      opponents={opponents}
      chancesLeft={Math.max(0, 2 - (me.accusations ?? 0))}
      penaltyUntil={me.penaltyUntil ?? 0}
      roomCode={room.code}
      onSearch={(placeId) => {
        if (me.searched.includes(placeId)) return;
        patchMe((p) => {
          p.searched = [...p.searched, placeId];
          const entry = roomClueEntry(mystery, placeId, myDifficulty);
          if (!(p.clues ?? []).some((c) => c.id === entry.id)) p.clues = [...(p.clues ?? []), entry];
        });
      }}
      onUnlock={(placeId, index) =>
        patchMe((p) => {
          const key = `${placeId}#${index}`;
          if (p.unlocked.includes(key)) return;
          p.unlocked = [...p.unlocked, key];
          const entry = lockedClueEntry(mystery, placeId, index, myDifficulty);
          if (!(p.clues ?? []).some((c) => c.id === entry.id)) p.clues = [...(p.clues ?? []), entry];
        })
      }
      onInterview={(id) =>
        patchMe((p) => {
          if (p.interviewed.includes(id)) return;
          p.interviewed = [...p.interviewed, id];
        })
      }
      onMark={(key) =>
        patchMe((p) => {
          p.marks = { ...p.marks, [key]: ((p.marks[key] ?? 0) + 1) % 3 };
        })
      }
      onAccuse={onAccuse}
      onExit={leave}
    />
  );
}
