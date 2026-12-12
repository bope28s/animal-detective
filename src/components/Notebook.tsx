import { SUSPECTS, THEMES, METHODS, BANDS } from '../data/content';
import { eliminatedMethodsOf, placeOf, suspectOf } from '../engine/mystery';
import { markKey, type CaseState } from '../game';
import type { Mystery } from '../types';
import { Modal } from './Modal';

interface Props {
  state: CaseState;
  mystery: Mystery;
  onCycle: (key: string) => void;
  onClose: () => void;
}

const MARK_LABEL = ['-', '❌', '⭕'];

export function Notebook({ state, mystery, onCycle, onClose }: Props) {
  const theme = THEMES[mystery.themeId];
  const interviewed = new Set(state.interviewed);
  const master = state.difficulty === 'master';
  const eliminated = new Set(
    master ? eliminatedMethodsOf(mystery, state.searched, state.unlocked) : [],
  );

  return (
    <Modal
      title="📓 탐정 수첩"
      subtitle="칸을 누르면 빈칸 → ❌ → ⭕ → 빈칸 순서로 바뀝니다"
      onClose={onClose}
      wide
    >
      <section className="nb-section">
        <h3>수집 단서 {state.clues.length}개</h3>
        {state.clues.length === 0 ? (
          <p className="muted">아직 모은 단서가 없어요. 장소를 조사하고 용의자를 심문해 보세요.</p>
        ) : (
          <ul className="clue-list">
            {state.clues.map((c) => (
              <li key={c.id} className={`clue-item clue-${c.kind}`}>
                <span className="clue-icon">{c.icon}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {master ? (
        <section className="nb-section">
          <h3>용의자 속성표</h3>
          <p className="muted small">
            방에서 나온 흔적은 2~3명에게 동시에 해당됩니다. 이 표와 맞춰 후보를 좁히세요.
          </p>
          <div className="nb-scroll">
            <table className="attr-table">
              <thead>
                <tr>
                  <th>용의자</th>
                  <th>발가락</th>
                  <th>꼬리</th>
                  <th>장신구</th>
                  <th>겉옷</th>
                </tr>
              </thead>
              <tbody>
                {SUSPECTS.map((s) => {
                  const band = BANDS[mystery.bands[s.id]];
                  return (
                    <tr key={s.id}>
                      <th>
                        <img src={s.img} alt="" className="nb-face" />
                        <span>{s.name}</span>
                        <small>{s.species}</small>
                      </th>
                      <td>{s.toes}개</td>
                      <td>{s.tail}</td>
                      <td>{s.trait}</td>
                      <td>
                        <span className="band-dot" style={{ background: band.hex }} />
                        {band.name}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="nb-section">
        <h3>용의자 × 장소 정리</h3>
        <div className="nb-scroll">
          <table className="nb-table">
            <thead>
              <tr>
                <th className="nb-name">용의자</th>
                {theme.places.map((p) => (
                  <th key={p.id}>
                    <span className="nb-place-emoji">{p.emoji}</span>
                    <span className="nb-place-name">{p.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SUSPECTS.map((s) => {
                const talk = mystery.testimonies.find((t) => t.suspectId === s.id)!;
                return (
                  <tr key={s.id}>
                    <th className="nb-name">
                      <img src={s.img} alt="" className="nb-face" />
                      <span>{s.name}</span>
                      {interviewed.has(s.id) ? <em className="nb-done">증언</em> : null}
                    </th>
                    {theme.places.map((p) => {
                      const key = markKey(s.id, p.id);
                      const mark = state.marks[key] ?? 0;
                      const claimed = interviewed.has(s.id) && talk.place === p.id;
                      const room = mystery.rooms.find((r) => r.placeId === p.id)!;
                      const foundFoot =
                        !master &&
                        state.searched.includes(p.id) &&
                        room.occupantKnown &&
                        room.occupant === s.id;
                      return (
                        <td key={p.id}>
                          <button
                            type="button"
                            className={`nb-cell mark-${mark}`}
                            onClick={() => onCycle(key)}
                            aria-label={`${s.name} ${p.name} 표시`}
                          >
                            <span className="nb-mark">{MARK_LABEL[mark]}</span>
                            {claimed ? <span className="nb-claim" title="이곳에 있었다고 주장">💬</span> : null}
                            {foundFoot ? (
                              <span className="nb-print" title="흔적 확인">🐾</span>
                            ) : null}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="muted small">
          💬 = 그 용의자가 주장한 장소{master ? '' : ' · 🐾 = 현장에서 확인된 흔적'}
        </p>
      </section>

      {master ? (
        <section className="nb-section">
          <h3>수법 정리</h3>
          <p className="muted small">
            방에서 찾은 소거 흔적과 잠긴 단서가 자동으로 ❌ 표시됩니다. 지워지지 않고 남는 하나가 진범의
            수법이에요. 직접 칸을 눌러 ❌ → ⭕로 정리할 수도 있습니다.
          </p>
          <ul className="method-list">
            {METHODS.map((m) => {
              const isEliminated = eliminated.has(m.id);
              const key = `method|${m.id}`;
              const mark = isEliminated ? 1 : state.marks[key] ?? 0;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    className={`method-row mark-${mark} ${isEliminated ? 'locked' : ''}`}
                    onClick={() => {
                      if (!isEliminated) onCycle(key);
                    }}
                    disabled={isEliminated}
                    aria-label={`${m.name} 수법 표시`}
                  >
                    <span className="method-row-emoji">{m.emoji}</span>
                    <span className="method-row-body">
                      <b>{m.name}</b>
                      <small>{m.desc}</small>
                      {isEliminated ? <em className="method-tag no">소거 흔적으로 제외</em> : null}
                    </span>
                    <span className="method-mark">{MARK_LABEL[mark]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <>
          <section className="nb-section">
            <h3>이번 사건의 수법</h3>
            <p className="junior-method">
              {(() => {
                const m = METHODS.find((x) => x.id === mystery.method)!;
                return `${m.emoji} ${m.name} — ${m.desc}`;
              })()}
            </p>
          </section>

          <section className="nb-section">
            <h3>가능한 수법</h3>
            <div className="method-mini">
              {METHODS.map((m) => (
                <span key={m.id} className={`method-chip ${mystery.method === m.id ? 'on' : ''}`}>
                  {m.emoji} {m.name}
                </span>
              ))}
            </div>
          </section>
        </>
      )}
    </Modal>
  );
}

export function placeLabel(mystery: Mystery, placeId: string) {
  const p = placeOf(mystery.themeId, placeId);
  return `${p.emoji} ${p.name}`;
}

export function suspectLabel(id: string) {
  const s = suspectOf(id as never);
  return `${s.name}(${s.species})`;
}
