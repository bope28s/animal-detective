import { SUSPECTS, THEMES, METHODS } from '../data/content';
import { placeOf, suspectOf } from '../engine/mystery';
import { markKey, roomClueKey, type CaseState } from '../game';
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
  const unlocked = new Set(state.unlocked);

  return (
    <Modal
      title="📓 탐정 수첩"
      subtitle="칸을 누르면 ❌ → ⭕ → 빈칸 순서로 바뀝니다"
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
                      const print =
                        unlocked.has(roomClueKey(p.id, 0)) &&
                        room.locked.some((c, i) => c.kind === 'trace' && unlocked.has(roomClueKey(p.id, i)) && c.suspect === s.id);
                      const foundFoot =
                        state.searched.includes(p.id) && room.occupantKnown && room.occupant === s.id;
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
                            {print || foundFoot ? (
                              <span className="nb-print" title="발자국 확인">🐾</span>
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
          💬 = 그 용의자가 주장한 장소 · 🐾 = 현장에서 확인된 발자국
        </p>
      </section>

      {state.difficulty === 'master' ? null : (
        <section className="nb-section">
          <h3>이번 사건의 수법</h3>
          <p className="junior-method">
            {(() => {
              const m = METHODS.find((x) => x.id === mystery.method)!;
              return `${m.emoji} ${m.name} — ${m.desc}`;
            })()}
          </p>
        </section>
      )}

      <section className="nb-section">
        <h3>가능한 수법</h3>
        <div className="method-mini">
          {METHODS.map((m) => (
            <span key={m.id} className={`method-chip ${mystery.method === m.id && state.difficulty === 'junior' ? 'on' : ''}`}>
              {m.emoji} {m.name}
            </span>
          ))}
        </div>
      </section>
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
