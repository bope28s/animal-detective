import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClueKind, LockedClue, MiniKind, MiniPuzzle, SuspectId, TraceVariant } from '../types';
import { SUSPECTS } from '../data/content';
import { suspectOf } from '../engine/mystery';
import { sfx } from '../audio/sound';
import { Footprint } from './Footprint';
import { Modal } from './Modal';

/* ------------------------------ 공통 ------------------------------ */

const ROLE_LABEL: Record<ClueKind, string> = {
  trace: '🐾 흔적 단서',
  note: '📝 비밀 메모',
  method: '🔒 수법 단서',
};

const GAME_HINT: Record<MiniKind, string> = {
  dial: '힌트를 읽고 세 자리 숫자를 맞춰 잠금장치를 여세요',
  note: '조각을 눌러 돌려서 글자가 바로 서게 맞춰 보세요',
  trace: '보기 중에서 똑같은 흔적을 골라 보세요',
  cipher: '아이콘 치환표를 보고 세 자리 암호를 입력하세요',
  sequence: '반짝이는 순서를 기억해 그대로 눌러 보세요',
  scale: '무게추를 올려 저울을 정확히 수평으로 맞추세요',
};

function useSolved(onSolve: () => void) {
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const finish = useCallback(() => {
    setDone(true);
    sfx.clue();
    timer.current = window.setTimeout(onSolve, 780);
  }, [onSolve]);
  return { done, finish };
}

export function MiniGame({
  clue,
  placeName,
  salt,
  onSolve,
  onClose,
}: {
  clue: LockedClue;
  placeName: string;
  salt: string;
  onSolve: () => void;
  onClose: () => void;
}) {
  const title = `${ROLE_LABEL[clue.kind]} · ${placeName}`;
  const subtitle = GAME_HINT[clue.game];
  const shared = { title, subtitle, placeName, onSolve, onClose };
  switch (clue.game) {
    case 'dial':
      return <DialLock {...shared} puzzle={clue.puzzle} riddle={clue.riddle ?? []} />;
    case 'note':
      return <TornNote {...shared} salt={salt} style={clue.puzzle.noteStyle ?? 0} />;
    case 'trace':
      return <TraceMatch {...shared} puzzle={clue.puzzle} suspect={clue.suspect ?? 'leo'} />;
    case 'cipher':
      return <CipherLock {...shared} puzzle={clue.puzzle} />;
    case 'sequence':
      return <SequenceSafe {...shared} puzzle={clue.puzzle} />;
    default:
      return <BalanceScale {...shared} puzzle={clue.puzzle} />;
  }
}

interface BaseProps {
  title: string;
  subtitle: string;
  placeName: string;
  onSolve: () => void;
  onClose: () => void;
}

/* ------------------------------ 1. 자물쇠 다이얼 ------------------------------ */

function DialLock({
  title,
  subtitle,
  puzzle,
  riddle,
  onSolve,
  onClose,
}: BaseProps & { puzzle: MiniPuzzle; riddle: string[] }) {
  const answer = puzzle.digits ?? [0, 0, 0];
  const [digits, setDigits] = useState<[number, number, number]>([0, 0, 0]);
  const [shake, setShake] = useState(false);
  const { done, finish } = useSolved(onSolve);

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
    if (digits.every((d, i) => d === answer[i])) {
      finish();
    } else {
      sfx.wrong();
      setShake(true);
      window.setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <ul className="riddle">
        {riddle.map((line, i) => (
          <li key={`${i}-${line}`}>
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

/* ------------------------------ 2. 찢어진 메모 ------------------------------ */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const NOTE_PAPER = [
  { paper: '#f6e7c8', line: '#c9ab77', ink: '#5b4a33', seal: '#b3402f' },
  { paper: '#eef0da', line: '#b9bd92', ink: '#3f4a32', seal: '#4c6b6f' },
  { paper: '#f3e2ef', line: '#c9a4c2', ink: '#54324a', seal: '#8a4a7a' },
];

function NoteArt({
  offsetX = 0,
  offsetY = 0,
  style = 0,
}: {
  offsetX?: number;
  offsetY?: number;
  style?: number;
}) {
  const c = NOTE_PAPER[style % NOTE_PAPER.length];
  return (
    <g transform={`translate(${offsetX} ${offsetY})`}>
      <rect width="200" height="200" fill={c.paper} />
      <rect x="6" y="6" width="188" height="188" fill="none" stroke={c.line} strokeWidth="2" />
      {[46, 66, 86, 106, 126, 146].map((y) => (
        <line key={y} x1="22" y1={y} x2="178" y2={y} stroke={c.line} strokeWidth="1.4" />
      ))}
      <path
        d="M26 44c12-8 22 6 34-1s20-6 30 1 22 4 32-2 20-2 28 3"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M26 64c14-6 25 5 36-1s18-5 27 2 22 3 31-3 19-1 26 4"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M26 96c16-4 22 4 34 0s18-6 26 1 20 5 30 0 20-3 28 2"
        fill="none"
        stroke={c.ink}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="152" cy="152" r="24" fill={c.seal} opacity=".85" />
      <path d="M142 152l7 8 14-17" fill="none" stroke="#f7e7cf" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function TornNote({
  title,
  subtitle,
  salt,
  style,
  onSolve,
  onClose,
}: BaseProps & { salt: string; style: number }) {
  const initial = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const h = hash(`${salt}-${i}`);
      out.push(1 + (h % 3));
    }
    return out;
  }, [salt]);
  const [rot, setRot] = useState<number[]>(initial);
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);
  const solvedRef = useRef(false);
  const onSolveRef = useRef(onSolve);
  onSolveRef.current = onSolve;

  useEffect(() => {
    if (!solvedRef.current && rot.every((r) => r % 4 === 0)) {
      solvedRef.current = true;
      setDone(true);
      sfx.clue();
      timer.current = window.setTimeout(() => onSolveRef.current(), 760);
    }
  }, [rot]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const spin = (i: number) => {
    if (done) return;
    sfx.tap();
    setRot((prev) => prev.map((r, idx) => (idx === i ? (r + 1) % 4 : r)));
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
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
                  <NoteArt offsetX={-col * 100} offsetY={-row * 100} style={style} />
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

/* ------------------------------ 3. 흔적 대조 ------------------------------ */

const TRAIT_EMOJI: Record<SuspectId, string> = {
  leo: '🧣',
  bruno: '🥘',
  ruby: '🥕',
  ollie: '👓',
  mimi: '🧙',
};

const VARIANT_LABEL: Record<TraceVariant, string> = {
  foot: '발자국',
  fur: '털 뭉치',
  prop: '소품',
};

function FurPatch({
  id,
  color,
  size,
  blur,
}: {
  id: SuspectId;
  color: string;
  size: number;
  blur?: boolean;
}) {
  const idx = Math.max(0, SUSPECTS.findIndex((s) => s.id === id));
  const light = 'rgba(255,255,255,0.55)';
  return (
    <svg
      viewBox="0 0 120 120"
      style={{ width: size, height: size, filter: blur ? 'blur(3px)' : undefined, opacity: blur ? 0.72 : 1 }}
      aria-hidden="true"
    >
      <path d="M18 66c0-25 19-44 42-44s42 19 42 44c0 23-19 36-42 36S18 89 18 66z" fill={color} />
      {idx === 0 && (
        <>
          <path d="M38 46l18 32M56 40l16 30M74 44l14 26" stroke={light} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {idx === 1 && (
        <>
          <circle cx="46" cy="58" r="9" fill={light} />
          <circle cx="76" cy="76" r="11" fill={light} />
        </>
      )}
      {idx === 2 && (
        <>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx={60 + 20 * Math.cos((deg * Math.PI) / 180)}
              cy={64 + 20 * Math.sin((deg * Math.PI) / 180)}
              r="4"
              fill={light}
            />
          ))}
        </>
      )}
      {idx === 3 && (
        <>
          <path d="M34 58q10-10 20 0t20 0 20 0" fill="none" stroke={light} strokeWidth="4" strokeLinecap="round" />
          <path d="M34 74q10-10 20 0t20 0 20 0" fill="none" stroke={light} strokeWidth="4" strokeLinecap="round" />
        </>
      )}
      {idx === 4 && (
        <path
          d="M60 44l6 12 13 2-9 9 2 13-12-6-12 6 2-13-9-9 13-2z"
          fill={light}
        />
      )}
    </svg>
  );
}

function EvidenceShape({
  id,
  variant,
  size,
  blur,
  color,
}: {
  id: SuspectId;
  variant: TraceVariant;
  size: number;
  blur?: boolean;
  color: string;
}) {
  if (variant === 'fur') return <FurPatch id={id} color={color} size={size} blur={blur} />;
  if (variant === 'prop') {
    return (
      <span
        className="prop-ghost"
        style={{
          fontSize: size * 0.72,
          lineHeight: 1,
          filter: blur ? 'blur(3px) grayscale(1) brightness(0.3)' : 'grayscale(1) brightness(0.3)',
          opacity: blur ? 0.72 : 1,
        }}
        aria-hidden="true"
      >
        {TRAIT_EMOJI[id]}
      </span>
    );
  }
  return <Footprint id={id} size={size} blur={blur} color={color} />;
}

function TraceMatch({
  title,
  subtitle,
  puzzle,
  suspect,
  onSolve,
  onClose,
}: BaseProps & { puzzle: MiniPuzzle; suspect: SuspectId }) {
  const variant: TraceVariant = puzzle.variant ?? 'foot';
  const [wrong, setWrong] = useState<string | null>(null);
  const { done, finish } = useSolved(onSolve);
  const correct = suspectOf(suspect);

  const choose = (id: string) => {
    if (done) return;
    if (id === suspect) {
      finish();
    } else {
      sfx.wrong();
      setWrong(id);
      window.setTimeout(() => setWrong(null), 450);
    }
  };

  const optionNote = (s: (typeof SUSPECTS)[number]) => {
    if (variant === 'fur') return `${s.species}의 털`;
    if (variant === 'prop') return s.trait;
    return s.foot;
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose} wide>
      <div className="trace-stage">
        <EvidenceShape id={suspect} variant={variant} size={130} blur={!done} color="#4b3b2a" />
        <span className="trace-label">
          {done ? `${correct.name}의 ${VARIANT_LABEL[variant]}!` : `현장에 남은 ${VARIANT_LABEL[variant]}`}
        </span>
      </div>
      <div className="trace-options">
        {SUSPECTS.map((s) => (
          <button
            type="button"
            key={s.id}
            className={`trace-opt ${wrong === s.id ? 'shake' : ''} ${done && s.id === suspect ? 'trace-ok' : ''}`}
            onClick={() => choose(s.id)}
            style={{ ['--c' as string]: s.color }}
          >
            <EvidenceShape id={s.id} variant={variant} size={46} color={s.color} />
            <span>{s.name}</span>
            <small>{optionNote(s)}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ------------------------------ 4. 그림 암호 해독 ------------------------------ */

function CipherLock({
  title,
  subtitle,
  puzzle,
  onSolve,
  onClose,
}: BaseProps & { puzzle: MiniPuzzle }) {
  const icons = puzzle.icons ?? [];
  const codeIcons = puzzle.codeIcons ?? [];
  const map = puzzle.iconDigits ?? {};
  const answer = useMemo(() => codeIcons.map((icon) => map[icon] ?? 0), [codeIcons, map]);
  const [entry, setEntry] = useState<number[]>([]);
  const [shake, setShake] = useState(false);
  const { done, finish } = useSolved(onSolve);

  const push = (n: number) => {
    if (done) return;
    sfx.click();
    const next = [...entry, n].slice(0, 3);
    setEntry(next);
    if (next.length < 3) return;
    if (next.every((d, i) => d === answer[i])) {
      finish();
    } else {
      sfx.wrong();
      setShake(true);
      window.setTimeout(() => {
        setShake(false);
        setEntry([]);
      }, 620);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <div className="cipher-table">
        {icons.map((icon) => (
          <div className="cipher-key" key={icon}>
            <span className="cipher-icon">{icon}</span>
            <span className="cipher-num">{map[icon]}</span>
          </div>
        ))}
      </div>

      <div className={`cipher-code ${shake ? 'shake' : ''}`}>
        <p className="cipher-label">비밀 상자의 암호</p>
        <div className="cipher-slots">
          {[0, 1, 2].map((i) => (
            <span className="cipher-slot" key={i}>
              <span className="cipher-slot-icon">{codeIcons[i]}</span>
              <b>{entry[i] ?? '·'}</b>
            </span>
          ))}
        </div>
      </div>

      <div className="keypad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button type="button" key={n} className="keypad-key" onClick={() => push(n)} disabled={done}>
            {n}
          </button>
        ))}
        <button
          type="button"
          className="keypad-key keypad-del"
          onClick={() => {
            if (done) return;
            sfx.tap();
            setEntry((prev) => prev.slice(0, -1));
          }}
          disabled={done}
          aria-label="지우기"
        >
          ⌫
        </button>
        <button type="button" className="keypad-key" onClick={() => push(0)} disabled={done}>
          0
        </button>
        <span className="keypad-blank" />
      </div>
      <p className="mg-hint">{done ? '암호가 맞았다! 상자가 열린다.' : '아이콘마다 정해진 숫자가 있어요.'}</p>
    </Modal>
  );
}

/* ------------------------------ 5. 반짝이는 금고 버튼 ------------------------------ */

const SEQ_COLORS = [
  { color: '#c9422f', soft: 'rgba(201,66,47,0.24)', ink: '#ffffff', symbol: '🍎', label: '빨강' },
  { color: '#3567b8', soft: 'rgba(53,103,184,0.24)', ink: '#ffffff', symbol: '🌙', label: '파랑' },
  { color: '#327f50', soft: 'rgba(50,127,80,0.24)', ink: '#ffffff', symbol: '🍀', label: '초록' },
  { color: '#e0a52f', soft: 'rgba(224,165,47,0.26)', ink: '#241a06', symbol: '⭐', label: '노랑' },
];

function SequenceSafe({
  title,
  subtitle,
  puzzle,
  onSolve,
  onClose,
}: BaseProps & { puzzle: MiniPuzzle }) {
  const seq = puzzle.sequence ?? [0, 1, 2, 3];
  const [flash, setFlash] = useState<number | null>(null);
  const [phase, setPhase] = useState<'watch' | 'play' | 'done'>('watch');
  const [step, setStep] = useState(0);
  const [replay, setReplay] = useState(0);
  const timers = useRef<number[]>([]);
  const { done, finish } = useSolved(onSolve);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.current.push(window.setTimeout(resolve, ms));
      });
    (async () => {
      setPhase('watch');
      setStep(0);
      setFlash(null);
      await wait(420);
      for (const idx of seq) {
        if (cancelled) return;
        setFlash(idx);
        sfx.tap();
        await wait(520);
        if (cancelled) return;
        setFlash(null);
        await wait(230);
      }
      if (!cancelled) setPhase('play');
    })();
    return () => {
      cancelled = true;
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, [replay, seq]);

  const press = (i: number) => {
    if (phase !== 'play' || done) return;
    if (seq[step] === i) {
      sfx.click();
      if (step === seq.length - 1) {
        setPhase('done');
        finish();
      } else {
        setStep(step + 1);
      }
    } else {
      sfx.wrong();
      setPhase('watch');
      setStep(0);
      window.setTimeout(() => setReplay((r) => r + 1), 620);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <div className="seq-board">
        {SEQ_COLORS.map((c, i) => (
          <button
            type="button"
            key={c.label}
            className={`seq-btn ${flash === i ? 'flash' : ''} ${done ? 'seq-done' : ''}`}
            style={{ ['--c' as string]: c.color, ['--soft' as string]: c.soft, ['--ink-on' as string]: c.ink }}
            onClick={() => press(i)}
            aria-label={`${c.label} 버튼`}
          >
            <span>{c.symbol}</span>
            <small>{c.label}</small>
          </button>
        ))}
      </div>
      <div className="seq-status">
        <span className={`seq-dot ${phase === 'watch' ? 'on' : ''}`} />
        {phase === 'watch' ? '순서를 잘 보세요…' : phase === 'play' ? `따라 누르기 ${step}/4` : '금고가 열렸다!'}
      </div>
      <div className="mg-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setReplay((r) => r + 1)}
          disabled={phase === 'watch' || done}
        >
          ↻ 다시 보기
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ 6. 보물 저울 ------------------------------ */

const WEIGHTS = [1, 2, 3, 5];

function BalanceScale({
  title,
  subtitle,
  puzzle,
  onSolve,
  onClose,
}: BaseProps & { puzzle: MiniPuzzle }) {
  const target = puzzle.weight ?? 8;
  const [chosen, setChosen] = useState<number[]>([]);
  const total = chosen.reduce((a, b) => a + b, 0);
  const solved = total === target;
  const solvedRef = useRef(false);
  const onSolveRef = useRef(onSolve);
  onSolveRef.current = onSolve;

  useEffect(() => {
    if (solved && !solvedRef.current) {
      solvedRef.current = true;
      sfx.clue();
      const t = window.setTimeout(() => onSolveRef.current(), 900);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [solved]);

  const toggle = (w: number) => {
    if (solved) return;
    sfx.tap();
    setChosen((prev) => (prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]));
  };

  const tilt = Math.max(-11, Math.min(11, (target - total) * 4));

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <div className={`scale-stage ${solved ? 'scale-level' : ''}`}>
        <div className="scale-beam" style={{ transform: `rotate(${tilt}deg)` }}>
          <div className="scale-pan left">
            <span className="scale-pan-emoji">💎</span>
            <b>{target}g</b>
            <small>보물 상자</small>
          </div>
          <div className="scale-pan right">
            <span className="scale-pan-emoji">{total > 0 ? '⚖️' : '＋'}</span>
            <b>{total}g</b>
            <small>올린 무게추</small>
          </div>
        </div>
        <div className="scale-post" />
      </div>

      <div className="weight-row">
        {WEIGHTS.map((w) => (
          <button
            type="button"
            key={w}
            className={`weight-btn ${chosen.includes(w) ? 'on' : ''}`}
            onClick={() => toggle(w)}
            disabled={solved}
          >
            <span className="weight-shape">{w}</span>
            <small>{w}g</small>
          </button>
        ))}
      </div>
      <p className="mg-hint">
        {solved ? '딱 맞았어요! 저울이 수평이 되었다.' : total < target ? '오른쪽이 가벼워요. 무게추를 더 올려 보세요.' : '오른쪽이 무거워요. 무게추를 내려 보세요.'}
      </p>
    </Modal>
  );
}
