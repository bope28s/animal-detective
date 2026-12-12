import { useEffect, useMemo, useState } from 'react';
import { Home } from './components/Home';
import { OnlinePlay } from './components/OnlinePlay';
import { Play } from './components/Play';
import { Result } from './components/Result';
import { sfx } from './audio/sound';
import { makeCase } from './engine/mystery';
import { randomSeed } from './engine/rng';
import {
  addClue,
  bestKey,
  emptyCase,
  investigations,
  isCorrect,
  loadBest,
  lockedClueEntry,
  nextMark,
  roomClueEntry,
  saveBest,
  starsFor,
  talkClueEntry,
  type CaseState,
} from './game';
import type { Accusation, Difficulty, SuspectId, ThemeId } from './types';

type Screen = 'home' | 'solo' | 'online';

interface Over {
  won: boolean;
  reason?: string;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [state, setState] = useState<CaseState | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [penaltyUntil, setPenaltyUntil] = useState(0);
  const [best, setBest] = useState<number | null>(null);

  const chancesLeft = state ? Math.max(0, 2 - state.accusations) : 2;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const startSolo = (theme: ThemeId, difficulty: Difficulty) => {
    const seed = randomSeed();
    const mystery = makeCase(seed, theme);
    setState(emptyCase(mystery, difficulty));
    setBest(loadBest()[bestKey(theme, difficulty)] ?? null);
    setOver(null);
    setPenaltyUntil(0);
    setScreen('solo');
  };

  const finish = (won: boolean, reason?: string) => {
    if (!state) return;
    const count = investigations(state);
    const key = bestKey(state.mystery.themeId, state.difficulty);
    if (won) {
      saveBest(key, count);
      setBest(loadBest()[key] ?? null);
      sfx.win();
    }
    setOver({ won, reason });
  };

  const onAccuse = (answer: Accusation) => {
    if (!state) return;
    const ok = isCorrect(state.mystery, state.difficulty, answer);
    if (ok) {
      setState({ ...state, accusations: state.accusations + 1 });
      setPenaltyUntil(0);
      finish(true);
      return;
    }
    const nextAccusations = state.accusations + 1;
    setState({ ...state, accusations: nextAccusations });
    sfx.penalty();
    if (nextAccusations >= 2) {
      finish(false, '두 번의 지목 기회를 모두 놓쳤습니다.');
    } else {
      setPenaltyUntil(Date.now() + 15000);
    }
  };

  const opponents = useMemo(() => [], []);

  if (screen === 'online') {
    return <OnlinePlay onHome={() => setScreen('home')} />;
  }

  if (screen === 'solo' && state) {
    if (over) {
      return (
        <Result
          mystery={state.mystery}
          difficulty={state.difficulty}
          won={over.won}
          reason={over.reason}
          investigations={investigations(state)}
          stars={starsFor(investigations(state))}
          best={best}
          onRestart={() => {
            startSolo(state.mystery.themeId, state.difficulty);
          }}
          onHome={() => {
            setScreen('home');
            setState(null);
            setOver(null);
          }}
        />
      );
    }
    return (
      <Play
        mystery={state.mystery}
        difficulty={state.difficulty}
        state={state}
        mode="solo"
        opponents={opponents}
        chancesLeft={chancesLeft}
        penaltyUntil={penaltyUntil}
        onSearch={(placeId) => {
          if (state.searched.includes(placeId)) return;
          sfx.magnify();
          setState({
            ...state,
            searched: [...state.searched, placeId],
            clues: addClue(state.clues, roomClueEntry(state.mystery, placeId)),
          });
        }}
        onUnlock={(placeId, index) => {
          const key = `${placeId}#${index}`;
          if (state.unlocked.includes(key)) return;
          setState({
            ...state,
            unlocked: [...state.unlocked, key],
            clues: addClue(state.clues, lockedClueEntry(state.mystery, placeId, index)),
          });
        }}
        onInterview={(id: SuspectId) => {
          if (state.interviewed.includes(id)) return;
          setState({
            ...state,
            interviewed: [...state.interviewed, id],
            clues: addClue(state.clues, talkClueEntry(state.mystery, id)),
          });
        }}
        onMark={(key) =>
          setState((prev) =>
            prev
              ? { ...prev, marks: { ...prev.marks, [key]: nextMark(prev.marks[key] ?? 0) } }
              : prev,
          )
        }
        onAccuse={onAccuse}
        onExit={() => {
          setScreen('home');
          setState(null);
        }}
      />
    );
  }

  return <Home onSolo={startSolo} onOnline={() => setScreen('online')} />;
}
