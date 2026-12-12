import { useEffect, useMemo, useState } from 'react';
import type { DialClue, TraceClue } from '../types';
import { SUSPECTS } from '../data/content';
import { suspectOf } from '../engine/mystery';
import { sfx } from '../audio/sound';
import { Footprint } from './Footprint';
import { Modal } from './Modal';

/* ------------------------------ 자물쇠 다이얼 ------------------------------ */

export function DialLock({
  clue,
  placeName,
  onSolve,
  onClose,
}: {
  clue: DialClue;
  placeName: string;
  onSolve: () => void;
  onClose: () => void;
}) {
  const [digits, setDigits] = useState<[number, number, number]>([0, 0, 0]);
  const [shake, setShake] = useState(false);
  const [done, setDone] = useState(false);

  const move = (i: number, delta: number) => {
    if (done) return;
    sfx.click();
    setDigits((prev) => {
      const next = [...prev] as [number, number, number];
      next[i] = (next[i] + delta + 10) % 10;
      return next;
    });
  };

  const open = () => {
    const ok = digits.every((d, i) => d === clue.digits[i]);
    if (ok) {
      setDone(true);
      sfx.clue();
      setTimeout(onSolve, 700);
    } else {
      sfx.wrong();
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <Modal
      title={`🔒 ${placeName}의 자물쇠 상자`}
      subtitle="힌트를 읽고 세 자리 숫자를 맞춰 보세요"
      onClose={onClose}
    >
      <ul className="riddle">
        {clue.riddle.map((line, i) => (
          <li key={line}>
            <span className="riddle-num">{i + 1}</span>
            {line}
          </li>
        ))}
      </ul>
      <div className={`dial ${shake ? 'shake' : ''} ${done ? 'dial-open' : ''}`}>
        {digits.map((d, i) => (
          <div className="dial-col" key={i}>
            <button type="button" className="dial-arrow" aria-label="올리기" onClick={() => move(i, 1)}>
              ▲
            </button>
            <div className="dial-digit">{d}</div>
            <button type="button" className="dial-arrow" aria-label="내리기" onClick={() => move(i, -1)}>
              ▼
            </button>
          </div>
        ))}
      </div>
      <div className="mg-actions">
        <button type="button" className="btn btn-primary" onClick={open} disabled={done}>
          {done ? '열렸다!' : '자물쇠 열기'}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ 찢어진 메모 ------------------------------ */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function NoteArt({ offsetX = 0, offsetY = 0 }: { offsetX?: number; offsetY?: number }) {
  return (
    <g transform={`translate(${offsetX} ${offsetY})`}>
      <rect width="200" height="200" fill="#f6e7c8" />
      <rect x="6" y="6" width="188" height="188" fill="none" stroke="#d8bd8c" strokeWidth="2" />
      {[46, 66, 86, 106, 126, 146].map((y) => (
        <line key={y} x1="22" y1={y} x2="178" y2={y} stroke="#c9ab77" strokeWidth="1.4" />
      ))}
      <path
        d="M26 44c12-8 22 6 34-1s20-6 30 1 22 4 32-2 20-2 28 3"
        fill="none"
        stroke="#5b4a33"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M26 64c14-6 25 5 36-1s18-5 27 2 22 3 31-3 19-1 26 4"
        fill="none"
        stroke="#5b4a33"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M26 96c16-4 22 4 34 0s18-6 26 1 20 5 30 0 20-3 28 2"
        fill="none"
        stroke="#5b4a33"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="152" cy="152" r="24" fill="#b3402f" opacity=".85" />
      <path d="M142 152l7 8 14-17" fill="none" stroke="#f7e7cf" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

export function TornNote({
  salt,
  onSolve,
  onClose,
  placeName,
}: {
  salt: string;
  onSolve: () => void;
  onClose: () => void;
  placeName: string;
}) {
  const initial = useMemo(() => {
    const out: number[] = [];
    let h = hash(salt);
    for (let i = 0; i < 4; i += 1) {
      h = hash(`${salt}-${i}`);
      out.push(1 + (h % 3));
    }
    return out;
  }, [salt]);
  const [rot, setRot] = useState<number[]>(initial);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done && rot.every((r) => r % 4 === 0)) {
      setDone(true);
      sfx.clue();
      const t = setTimeout(onSolve, 750);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [rot, done, onSolve]);

  const spin = (i: number) => {
    if (done) return;
    sfx.tap();
    setRot((prev) => prev.map((r, idx) => (idx === i ? (r + 1) % 4 : r)));
  };

  return (
    <Modal
      title={`📝 ${placeName}에서 발견된 찢어진 메모`}
      subtitle="조각을 눌러 돌려서 글자가 바로 서게 맞춰 보세요"
      onClose={onClose}
    >
      <div className={`torn ${done ? 'torn-done' : ''}`}>
        {[0, 1, 2, 3].map((i) => {
          const row = Math.floor(i / 2);
          const col = i % 2;
          return (
            <button
              type="button"
              key={i}
              className="torn-piece"
              onClick={() => spin(i)}
              aria-label={`메모 조각 ${i + 1} 돌리기`}
            >
              <span style={{ transform: `rotate(${rot[i] * 90}deg)` }}>
                <svg viewBox="0 0 100 100" className="note-piece-art">
                  <NoteArt offsetX={-col * 100} offsetY={-row * 100} />
                </svg>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mg-hint">{done ? '메모가 맞춰졌다!' : '네 조각을 모두 똑바로 세우면 비밀 단서가 보여요.'}</p>
    </Modal>
  );
}

/* ------------------------------ 흔적 대조 ------------------------------ */

export function TraceMatch({
  clue,
  themePlace,
  onSolve,
  onClose,
}: {
  clue: TraceClue;
  themePlace: string;
  onSolve: () => void;
  onClose: () => void;
}) {
  const [wrong, setWrong] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const correct = suspectOf(clue.suspect);

  const choose = (id: string) => {
    if (done) return;
    if (id === clue.suspect) {
      setDone(true);
      sfx.clue();
      setTimeout(onSolve, 750);
    } else {
      sfx.wrong();
      setWrong(id);
      setTimeout(() => setWrong(null), 450);
    }
  };

  return (
    <Modal
      title={`🐾 ${themePlace}의 흐릿한 발자국`}
      subtitle="보기 중에서 똑같은 발자국을 골라 보세요"
      onClose={onClose}
      wide
    >
      <div className="trace-stage">
        <Footprint id={clue.suspect} size={130} blur={!done} color="#4b3b2a" />
        <span className="trace-label">{done ? `${correct.name}의 발자국!` : '현장에 남은 발자국'}</span>
      </div>
      <div className="trace-options">
        {SUSPECTS.map((s) => (
          <button
            type="button"
            key={s.id}
            className={`trace-opt ${wrong === s.id ? 'shake' : ''} ${
              done && s.id === clue.suspect ? 'trace-ok' : ''
            }`}
            onClick={() => choose(s.id)}
            style={{ ['--c' as string]: s.color }}
          >
            <Footprint id={s.id} size={46} color={s.color} />
            <span>{s.name}</span>
            <small>{s.foot}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}
