import { useState } from 'react';
import { METHODS, THEMES } from '../data/content';
import { hasBatchim, placeOf, suspectOf, methodOf } from '../engine/mystery';
import { roomClueKey, type CaseState } from '../game';
import type { ClueKind, LockedClue, Mystery } from '../types';
import { MiniGame } from './Minigames';
import { Modal } from './Modal';

interface Props {
  state: CaseState;
  mystery: Mystery;
  placeId: string;
  onSearch: (placeId: string) => void;
  onUnlock: (placeId: string, index: number) => void;
  onClose: () => void;
}

function lockedTitle(kind: ClueKind) {
  if (kind === 'method') return '🔒 수법 단서';
  if (kind === 'trace') return '🐾 흔적 단서';
  return '📝 메모 단서';
}

function lockedHint(clue: LockedClue) {
  const game = clue.game;
  if (game === 'dial') return '숫자 다이얼이 걸려 있다. 방 안의 힌트로 세 자리를 맞춰야 한다.';
  if (game === 'cipher') return '그림 암호 자물쇠. 동물과 사물 아이콘의 숫자를 읽어 세 자리를 입력하자.';
  if (game === 'sequence') return '금고 버튼이 반짝인다. 빛난 순서를 기억해 그대로 눌러야 한다.';
  if (game === 'scale') return '보물 저울이 기울어져 있다. 무게추로 정확히 수평을 맞춰야 열린다.';
  if (game === 'trace') return '봉투 속 흔적이 흐릿하다. 보기와 대조해 누구의 것인지 가려내자.';
  return '찢어진 메모 조각. 돌려서 맞춰야 읽을 수 있다.';
}

export function RoomView({ state, mystery, placeId, onSearch, onUnlock, onClose }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const theme = THEMES[mystery.themeId];
  const place = placeOf(mystery.themeId, placeId);
  const room = mystery.rooms.find((r) => r.placeId === placeId)!;
  const searched = state.searched.includes(placeId);
  const master = state.difficulty === 'master';

  if (active !== null) {
    const clue = room.locked[active];
    return (
      <MiniGame
        clue={clue}
        placeName={place.name}
        salt={`${mystery.seed}-${placeId}-${active}`}
        onSolve={() => {
          onUnlock(placeId, active);
          setActive(null);
        }}
        onClose={() => setActive(null)}
      />
    );
  }

  const traceVariantText = (clue: LockedClue) => {
    if (!clue.suspect) return '';
    const s = suspectOf(clue.suspect);
    const variant = clue.puzzle.variant;
    if (variant === 'fur') return `${s.species}의 털 뭉치`;
    if (variant === 'prop') return `${s.trait}`;
    return s.foot;
  };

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
            {master
              ? '이곳을 조사하면 여러 용의자에게 해당될 수 있는 흔적과 잠긴 단서를 찾을 수 있어요.'
              : '이곳을 조사하면 흔적과 잠긴 단서를 찾을 수 있어요. 조사 횟수는 별점에 영향을 줍니다.'}
          </p>
          <div className="mg-actions">
            <button type="button" className="btn btn-primary" onClick={() => onSearch(placeId)}>
              🔍 조사하기
            </button>
          </div>
        </div>
      ) : (
        <div className="room-searched">
          <p
            className={`observation ${!master && room.isScene ? 'observation-scene' : ''} ${
              master ? 'observation-master' : ''
            }`}
          >
            {master ? room.masterObservation : room.observation}
          </p>

          {room.eliminatedMethods.length > 0 ? (
            <div className="elim-note">
              <strong>🔎 수법 소거 흔적</strong>
              {room.eliminatedMethods.map((id) => {
                const m = METHODS.find((x) => x.id === id)!;
                return (
                  <p key={id}>
                    {master ? (
                      m.elimText
                    ) : (
                      <>
                        {m.emoji} <b>{m.name}</b> — {m.elimText}
                      </>
                    )}
                  </p>
                );
              })}
              <small>
                {master
                  ? '이런 흔적이 없다는 것은 그 수법이 아니라는 뜻이에요. 수첩의 수법 설명과 맞춰 보세요.'
                  : '이 수법들은 이번 사건에서 지울 수 있어요. 수첩의 수법 정리에 자동 표시됩니다.'}
              </small>
            </div>
          ) : null}

          {room.locked.length > 0 ? (
            <div className="locked-list">
              <h3>잠긴 단서</h3>
              {room.locked.map((clue, idx) => {
                const key = roomClueKey(placeId, idx);
                const open = state.unlocked.includes(key);
                return (
                  <div key={key} className={`locked-card ${open ? 'open' : ''} clue-${clue.kind}`}>
                    <div className="locked-head">
                      <strong>{lockedTitle(clue.kind)}</strong>
                      {open ? <span className="badge-ok">해결</span> : <span className="badge-lock">잠김</span>}
                    </div>
                    {open ? (
                      <p className="locked-text">
                        {master && clue.master
                          ? clue.master.text
                          : clue.kind === 'trace' && clue.suspect
                            ? `봉투 속 흐릿한 흔적은 "${traceVariantText(clue)}"${
                                hasBatchim(traceVariantText(clue)) ? '과' : '와'
                              } 일치! 수첩의 용의자 흔적과 대조해 보세요.`
                            : clue.kind === 'note'
                              ? `"사건 시각, ${placeOf(mystery.themeId, clue.lockedPlace ?? placeId).name}의 문은 밖에서 잠겨 있었다."`
                              : clue.kind === 'method' && clue.rewardMethod
                                ? `상자 안에서 ${methodOf(clue.rewardMethod).traceText}${
                                    hasBatchim(methodOf(clue.rewardMethod).traceText) ? '이' : '가'
                                  } 나왔다. 어떤 수법인지 수법 목록과 맞춰 보세요.`
                                : ''}
                      </p>
                    ) : (
                      <div className="locked-body">
                        <p className="muted">{lockedHint(clue)}</p>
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
