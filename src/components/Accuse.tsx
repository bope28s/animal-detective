import { useState } from 'react';
import { METHODS, SUSPECTS, THEMES } from '../data/content';
import { placeOf, suspectOf } from '../engine/mystery';
import type { Accusation, Difficulty, MethodId, Mystery, SuspectId } from '../types';
import { Modal } from './Modal';

interface Props {
  mystery: Mystery;
  difficulty: Difficulty;
  chancesLeft: number;
  onAccuse: (answer: Accusation) => void;
  onClose: () => void;
  penalty?: boolean;
}

export function Accuse({ mystery, difficulty, chancesLeft, onAccuse, onClose, penalty }: Props) {
  const theme = THEMES[mystery.themeId];
  const [culprit, setCulprit] = useState<SuspectId | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [method, setMethod] = useState<MethodId | null>(null);
  const [confirm, setConfirm] = useState(false);

  const ready = Boolean(culprit && place && (difficulty === 'junior' || method));

  const submit = () => {
    if (!culprit || !place) return;
    onAccuse({ culprit, place, method: (method ?? mystery.method) as MethodId });
  };

  return (
    <Modal
      title="🔎 정답 지목"
      subtitle={`남은 기회 ${chancesLeft}회 · 틀리면 큰 페널티가 있어요`}
      onClose={onClose}
      wide
      footer={
        <div className="accuse-foot">
          {!confirm ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!ready}
              onClick={() => setConfirm(true)}
            >
              지목하기
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)}>
                다시 고르기
              </button>
              <button type="button" className="btn btn-danger" onClick={submit} disabled={penalty}>
                정말 지목합니다
              </button>
            </>
          )}
        </div>
      }
    >
      {confirm ? (
        <div className="confirm-box">
          <p className="confirm-lead">이대로 지목할까요?</p>
          <ul className="confirm-list">
            <li>범인: <b>{suspectOf(culprit!).name}</b></li>
            <li>사건 장소: <b>{placeOf(mystery.themeId, place!).name}</b></li>
            {difficulty === 'master' ? (
              <li>
                수법:{' '}
                <b>{METHODS.find((m) => m.id === method)?.name ?? '-'}</b>
              </li>
            ) : null}
          </ul>
          {chancesLeft === 1 ? (
            <p className="confirm-warn">이번이 마지막 기회예요. 틀리면 이번 판에서 탈락합니다.</p>
          ) : null}
        </div>
      ) : (
        <>
          <section className="pick">
            <h3>1. 범인은 누구?</h3>
            <div className="pick-grid">
              {SUSPECTS.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={`pick-card ${culprit === s.id ? 'on' : ''}`}
                  onClick={() => setCulprit(s.id)}
                >
                  <img src={s.img} alt="" />
                  <span>{s.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="pick">
            <h3>2. 사건 장소는?</h3>
            <div className="pick-grid place-pick">
              {theme.places.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className={`pick-card ${place === p.id ? 'on' : ''}`}
                  onClick={() => setPlace(p.id)}
                >
                  <span className="pick-emoji">{p.emoji}</span>
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </section>

          {difficulty === 'master' ? (
            <section className="pick">
              <h3>3. 수법은?</h3>
              <div className="pick-grid method-pick">
                {METHODS.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className={`pick-card ${method === m.id ? 'on' : ''}`}
                    onClick={() => setMethod(m.id)}
                  >
                    <span className="pick-emoji">{m.emoji}</span>
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <p className="muted small">주니어 모드에서는 수법이 이미 공개되어 있어요.</p>
          )}
        </>
      )}
    </Modal>
  );
}
