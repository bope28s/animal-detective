import { useState } from 'react';
import { THEMES } from '../data/content';
import { placeOf, suspectOf, methodOf } from '../engine/mystery';
import { roomClueKey, type CaseState } from '../game';
import type { DialClue, Mystery, NoteClue, TraceClue } from '../types';
import { Modal } from './Modal';
import { DialLock, TornNote, TraceMatch } from './Minigames';

interface Props {
  state: CaseState;
  mystery: Mystery;
  placeId: string;
  onSearch: (placeId: string) => void;
  onUnlock: (placeId: string, index: number) => void;
  onClose: () => void;
}

function lockedTitle(kind: string) {
  if (kind === 'dial') return '🔒 잠긴 상자';
  if (kind === 'trace') return '🐾 흐릿한 발자국';
  return '📝 찢어진 메모';
}

export function RoomView({ state, mystery, placeId, onSearch, onUnlock, onClose }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const theme = THEMES[mystery.themeId];
  const place = placeOf(mystery.themeId, placeId);
  const room = mystery.rooms.find((r) => r.placeId === placeId)!;
  const searched = state.searched.includes(placeId);

  if (active !== null) {
    const clue = room.locked[active];
    const solve = () => {
      onUnlock(placeId, active);
      setActive(null);
    };
    if (clue.kind === 'dial') {
      return (
        <DialLock
          clue={clue as DialClue}
          placeName={place.name}
          onSolve={solve}
          onClose={() => setActive(null)}
        />
      );
    }
    if (clue.kind === 'trace') {
      return (
        <TraceMatch
          clue={clue as TraceClue}
          themePlace={place.name}
          onSolve={solve}
          onClose={() => setActive(null)}
        />
      );
    }
    return (
      <TornNote
        salt={`${mystery.seed}-${placeId}`}
        placeName={place.name}
        onSolve={solve}
        onClose={() => setActive(null)}
      />
    );
  }

  return (
    <Modal
      title={`${place.emoji} ${place.name}`}
      subtitle={theme.name}
      onClose={onClose}
    >
      {!searched ? (
        <div className="room-intro">
          <p className="room-blurb">{place.blurb}</p>
          <p className="muted">
            이곳을 조사하면 흔적과 잠긴 단서를 찾을 수 있어요. 조사 횟수는 별점에 영향을 줍니다.
          </p>
          <div className="mg-actions">
            <button type="button" className="btn btn-primary" onClick={() => onSearch(placeId)}>
              🔍 조사하기
            </button>
          </div>
        </div>
      ) : (
        <div className="room-searched">
          <p className={`observation ${room.isScene ? 'observation-scene' : ''}`}>{room.observation}</p>

          {room.locked.length > 0 ? (
            <div className="locked-list">
              <h3>잠긴 단서</h3>
              {room.locked.map((clue, idx) => {
                const key = roomClueKey(placeId, idx);
                const open = state.unlocked.includes(key);
                return (
                  <div key={key} className={`locked-card ${open ? 'open' : ''}`}>
                    <div className="locked-head">
                      <strong>{lockedTitle(clue.kind)}</strong>
                      {open ? <span className="badge-ok">해결</span> : <span className="badge-lock">잠김</span>}
                    </div>
                    {open ? (
                      <p className="locked-text">
                        {clue.kind === 'trace' &&
                          `흐릿한 발자국은 ${suspectOf((clue as TraceClue).suspect).name}의 것과 똑같다!`}
                        {clue.kind === 'note' &&
                          `"사건 시각, ${placeOf(mystery.themeId, (clue as NoteClue).lockedPlace).name}의 문은 밖에서 잠겨 있었다."`}
                        {clue.kind === 'dial' &&
                          `상자 안에서 ${methodOf((clue as DialClue).rewardMethod).emoji} ${
                            methodOf((clue as DialClue).rewardMethod).name
                          } 흔적이 나왔다.`}
                      </p>
                    ) : (
                      <div className="locked-body">
                        <p className="muted">
                          {clue.kind === 'dial' && '숫자 다이얼이 걸려 있다. 방 안의 힌트로 세 자리를 맞춰야 한다.'}
                          {clue.kind === 'trace' && '발자국이 흐려서 누구인지 알 수 없다. 보기와 대조해 보자.'}
                          {clue.kind === 'note' && '찢어진 메모 조각. 돌려서 맞춰야 읽을 수 있다.'}
                        </p>
                        <button type="button" className="btn btn-ghost" onClick={() => setActive(idx)}>
                          열기 →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">더 살펴볼 잠긴 단서는 없다.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
