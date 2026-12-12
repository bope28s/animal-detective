import { THEMES } from '../data/content';
import { placeOf, suspectOf, hasBatchim } from '../engine/mystery';
import type { Mystery, SuspectId } from '../types';
import { Footprint } from './Footprint';
import { Modal } from './Modal';

interface Props {
  mystery: Mystery;
  suspectId: SuspectId;
  onClose: () => void;
}

export function Interrogation({ mystery, suspectId, onClose }: Props) {
  const theme = THEMES[mystery.themeId];
  const s = suspectOf(suspectId);
  const talk = mystery.testimonies.find((t) => t.suspectId === suspectId)!;
  const place = placeOf(mystery.themeId, talk.place);
  const absent = suspectOf(talk.absent);

  return (
    <Modal title={`${s.name} 심문`} subtitle={`${s.species} · ${s.role}`} onClose={onClose}>
      <div className="talk-head">
        <img src={s.img} alt={s.name} className="talk-portrait" />
        <div className="talk-meta">
          <p className="talk-trait">특징: {s.trait}</p>
          <div className="talk-foot">
            <Footprint id={s.id} size={34} color={s.color} />
            <span>{s.foot}</span>
          </div>
        </div>
      </div>

      <blockquote className="speech">
        <p>
          “사건이 일어난 그때, 나는 <b>{place.name}</b>에 있었어. 그런데 거기서{' '}
          <b>{absent.name}</b>{hasBatchim(absent.name) ? '은' : '는'} 보지 못했어.”
        </p>
      </blockquote>

      <ul className="talk-facts">
        <li>
          주장한 장소: <b>{place.name}</b> ({theme.name})
        </li>
        <li>
          보지 못했다고 한 사람: <b>{absent.name}</b>
        </li>
      </ul>
      <p className="muted small">이 증언은 수첩에 자동 기록됩니다.</p>
    </Modal>
  );
}
