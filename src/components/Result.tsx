import { METHODS, THEMES } from '../data/content';
import { contradictionOf, methodOf, placeOf, suspectOf } from '../engine/mystery';
import type { Difficulty, Mystery } from '../types';

interface Opponent {
  name: string;
  progress: number;
  solved: boolean;
  eliminated: boolean;
}

interface Props {
  mystery: Mystery;
  difficulty: Difficulty;
  won: boolean;
  reason?: string;
  investigations: number;
  stars: number;
  best: number | null;
  online?: { winnerName: string | null; players: Opponent[] };
  onRestart: () => void;
  onHome: () => void;
}

export function Result({
  mystery,
  difficulty,
  won,
  reason,
  investigations,
  stars,
  best,
  online,
  onRestart,
  onHome,
}: Props) {
  const theme = THEMES[mystery.themeId];
  const culprit = suspectOf(mystery.culprit);
  const scene = placeOf(mystery.themeId, mystery.scene);
  const method = methodOf(mystery.method);

  return (
    <div className={`result ${won ? 'result-win' : 'result-lose'}`}>
      <div className="result-bg" style={{ backgroundImage: `url(${theme.bg})` }} />
      <div className="result-inner">
        <p className="result-kicker">{won ? '사건 해결!' : online ? '사건 종료' : '사건 미궁 속으로…'}</p>
        <h1>{won ? '진범을 잡았다!' : online ? '다른 탐정이 먼저 맞혔어요' : '범인을 놓쳤다'}</h1>

        {online ? (
          <p className="result-sub">
            {online.winnerName ? `${online.winnerName} 탐정이 먼저 정답을 맞혔습니다.` : '아직 아무도 맞히지 못했어요.'}
          </p>
        ) : (
          <p className="result-sub">
            {reason ?? (won ? '완벽한 추리였어요.' : '두 번의 지목 기회를 모두 놓쳤습니다.')}
          </p>
        )}

        <div className="culprit-card">
          <img src={culprit.img} alt={culprit.name} />
          <div>
            <p className="culprit-name">
              범인은 <b>{culprit.name}</b> ({culprit.species})
            </p>
            <p className="culprit-line">
              장소 <b>{scene.name}</b> · 수법 <b>{method.emoji} {method.name}</b>
            </p>
            <p className="culprit-why">{contradictionOf(mystery)}</p>
          </div>
        </div>

        {!online && won ? (
          <div className="stars-row" aria-label={`별 ${stars}개`}>
            {[1, 2, 3].map((i) => (
              <span key={i} className={i <= stars ? 'star on' : 'star'}>
                ★
              </span>
            ))}
            <span className="star-note">조사·심문 {investigations}회</span>
          </div>
        ) : null}

        {!online && best !== null ? (
          <p className="best-line">최고 기록: {best}회</p>
        ) : null}

        {online ? (
          <ul className="online-list">
            {online.players.map((p) => (
              <li key={p.name} className={p.solved ? 'win' : p.eliminated ? 'out' : ''}>
                <span>{p.name}</span>
                <span>{p.solved ? '정답' : p.eliminated ? '탈락' : `단서 ${p.progress}개`}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="result-actions">
          <button type="button" className="btn btn-primary" onClick={onRestart}>
            다시 수사하기
          </button>
          <button type="button" className="btn btn-ghost" onClick={onHome}>
            처음으로
          </button>
        </div>
      </div>
    </div>
  );
}
