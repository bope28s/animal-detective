import { useEffect, useState } from 'react';
import { isMuted, setMuted } from '../audio/sound';
import { BANDS, SUSPECTS, THEMES } from '../data/content';
import { HOW } from '../data/help';
import { roomClueKey, type CaseState } from '../game';
import type { Accusation, Difficulty, MethodId, Mystery, SuspectId } from '../types';
import { Accuse } from './Accuse';
import { Interrogation } from './Interrogation';
import { Notebook } from './Notebook';
import { RoomView } from './RoomView';

interface Opponent {
  name: string;
  difficulty: Difficulty;
  progress: number;
  eliminated: boolean;
  solved: boolean;
  me?: boolean;
}

interface Props {
  mystery: Mystery;
  difficulty: Difficulty;
  state: CaseState;
  mode: 'solo' | 'online';
  opponents: Opponent[];
  chancesLeft: number;
  penaltyUntil: number;
  onSearch: (placeId: string) => void;
  onUnlock: (placeId: string, index: number) => void;
  onInterview: (id: SuspectId) => void;
  onMark: (key: string) => void;
  onAccuse: (answer: Accusation) => void;
  onExit: () => void;
  roomCode?: string;
}

export function Play({
  mystery,
  difficulty,
  state,
  mode,
  opponents,
  chancesLeft,
  penaltyUntil,
  onSearch,
  onUnlock,
  onInterview,
  onMark,
  onAccuse,
  onExit,
  roomCode,
}: Props) {
  const theme = THEMES[mystery.themeId];
  const [room, setRoom] = useState<string | null>(null);
  const [talk, setTalk] = useState<SuspectId | null>(null);
  const [notebook, setNotebook] = useState(false);
  const [accuse, setAccuse] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [muted, setMutedState] = useState(isMuted());

  useEffect(() => {
    window.scrollTo(0, 0);
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const penaltyLeft = Math.max(0, Math.ceil((penaltyUntil - now) / 1000));
  const juniorMethod = difficulty === 'junior' ? mystery.method : null;

  const openTalk = (id: SuspectId) => {
    onInterview(id);
    setTalk(id);
  };

  return (
    <div className={`play ${theme.mood === 'night' ? 'theme-night' : ''}`}>
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="나가기" onClick={onExit}>
          ←
        </button>
        <div className="topbar-mid">
          <span className="topbar-title">{theme.short}</span>
          <span className={`chip chip-${difficulty}`}>{difficulty === 'junior' ? '주니어' : '마스터'}</span>
          {mode === 'online' ? <span className="chip chip-room">방 {roomCode}</span> : null}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label={muted ? '소리 켜기' : '음소거'}
          onClick={() => {
            const next = !muted;
            setMuted(next);
            setMutedState(next);
          }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
        <button type="button" className="icon-btn" aria-label="수첩" onClick={() => setNotebook(true)}>
          📓<b>{state.clues.length}</b>
        </button>
      </header>

      <div className="hero" style={{ backgroundImage: `url(${theme.bg})` }}>
        <div className="hero-shade" />
        <div className="hero-in">
          <p className="hero-tag">{theme.name}</p>
          <h1>
            사라진 <span>{mystery.stolen}</span>
          </h1>
          <p className="hero-sub">
            다섯 용의자 중 진범 1명만 거짓말을 하고 있어요.
            {juniorMethod
              ? ' 수법은 이미 밝혀졌습니다.'
              : ' 수법은 각 방의 잠긴 단서에서, 특히 사건 현장에서 확인합니다.'}
          </p>
        </div>
      </div>

      {mode === 'online' ? (
        <div className="opponents">
          {opponents.map((o) => (
            <span
              key={o.name}
              className={`opp ${o.me ? 'me' : ''} ${o.solved ? 'solved' : ''} ${o.eliminated ? 'out' : ''}`}
            >
              {o.name} · {o.solved ? '정답!' : o.eliminated ? '탈락' : `${o.progress}개`}
            </span>
          ))}
        </div>
      ) : null}

      <main className="play-main">
        {difficulty === 'master' ? (
          <div className="master-guide">
            <b>🕵️ 마스터 수사</b>
            <p>
              방 흔적은 <b>그 방에 있던 사람의 것</b>이지만 <b>2~3명에게 동시에 해당</b>되어 이름을 바로 알 수
              없습니다. 수첩의 용의자 속성표와 증언을 교차하세요. 사건 현장의 <b>🔒 잠긴 단서</b>는 범인을
              이름으로 알려 주지 않고 결정적 조각만 줍니다.
            </p>
          </div>
        ) : null}

        <div className="sec-head">
          <h2>장소 조사</h2>
          <span className="sec-hint">
            조사 {state.searched.length}/5
          </span>
        </div>
        <div className="place-grid">
          {theme.places.map((p) => {
            const searched = state.searched.includes(p.id);
            const roomData = mystery.rooms.find((r) => r.placeId === p.id)!;
            const openCount = roomData.locked.filter((_, i) =>
              state.unlocked.includes(roomClueKey(p.id, i)),
            ).length;
            const lockedLeft = roomData.locked.length - openCount;
            const sceneMark = difficulty === 'junior' && searched && roomData.isScene;
            return (
              <button
                type="button"
                key={p.id}
                className={`place-card ${searched ? 'searched' : ''} ${sceneMark ? 'scene' : ''}`}
                onClick={() => setRoom(p.id)}
              >
                <span className="place-emoji">{p.emoji}</span>
                <span className="place-name">{p.name}</span>
                <span className="place-state">
                  {!searched
                    ? '미조사'
                    : lockedLeft > 0
                      ? `잠긴 단서 ${lockedLeft}`
                      : difficulty === 'master'
                        ? roomData.isScene
                          ? '현장 조사 완료'
                          : '조사 완료'
                        : roomData.isScene
                          ? '현장 확인'
                          : '조사 완료'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="sec-head">
          <h2>용의자 심문</h2>
          <span className="sec-hint">심문 {state.interviewed.length}/5</span>
        </div>
        <div className="suspect-grid">
          {SUSPECTS.map((s) => {
            const done = state.interviewed.includes(s.id);
            return (
              <button
                type="button"
                key={s.id}
                className={`suspect-card ${done ? 'done' : ''}`}
                style={{ ['--c' as string]: s.color }}
                onClick={() => openTalk(s.id)}
              >
                <img src={s.img} alt={s.name} />
                <span className="suspect-name">
                  {s.name}
                  {difficulty === 'master' ? (
                    <span
                      className="band-dot"
                      title={`겉옷 ${BANDS[mystery.bands[s.id]].name}`}
                      style={{ background: BANDS[mystery.bands[s.id]].hex }}
                    />
                  ) : null}
                </span>
                <span className="suspect-role">
                  {s.species} · {s.role}
                </span>
                {difficulty === 'master' ? (
                  <span className="suspect-attr">
                    발가락 {s.toes}개 · {s.tail}
                  </span>
                ) : null}
                <span className={`suspect-state ${done ? 'on' : ''}`}>
                  {done ? '증언 확보' : '심문하기'}
                </span>
              </button>
            );
          })}
        </div>

        <details className="how-details">
          <summary>수사 요령 보기</summary>
          <ul>
            {HOW.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </details>
      </main>

      <div className="bottom-bar">
        <button type="button" className="btn btn-ghost" onClick={() => setNotebook(true)}>
          📓 수첩
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAccuse(true)}
          disabled={penaltyLeft > 0 || chancesLeft <= 0}
        >
          정답 지목 <span className="chance">{chancesLeft}</span>
        </button>
      </div>

      {penaltyLeft > 0 ? (
        <div className="penalty">
          <div className="penalty-card">
            <p className="penalty-title">🚨 오답 페널티</p>
            <p className="penalty-num">{penaltyLeft}</p>
            <p className="penalty-sub">초 동안 수사를 멈춥니다. 남은 기회 {chancesLeft}회.</p>
          </div>
        </div>
      ) : null}

      {room ? (
        <RoomView
          state={state}
          mystery={mystery}
          placeId={room}
          onSearch={(id) => onSearch(id)}
          onUnlock={(id, i) => onUnlock(id, i)}
          onClose={() => setRoom(null)}
        />
      ) : null}

      {talk ? (
        <Interrogation mystery={mystery} suspectId={talk} onClose={() => setTalk(null)} />
      ) : null}

      {notebook ? (
        <Notebook state={state} mystery={mystery} onCycle={onMark} onClose={() => setNotebook(false)} />
      ) : null}

      {accuse ? (
        <Accuse
          mystery={mystery}
          difficulty={difficulty}
          chancesLeft={chancesLeft}
          penalty={penaltyLeft > 0}
          onAccuse={(a) => {
            setAccuse(false);
            onAccuse(a);
          }}
          onClose={() => setAccuse(false)}
        />
      ) : null}
    </div>
  );
}

export type { Opponent };
export type { Accusation, MethodId };
