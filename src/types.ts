export type ThemeId = 'festival' | 'train';
export type Difficulty = 'junior' | 'master';
export type SuspectId = 'leo' | 'bruno' | 'ruby' | 'ollie' | 'mimi';
export type MethodId = 'magnet' | 'cloak' | 'key' | 'smoke';

export interface Suspect {
  id: SuspectId;
  name: string;
  species: string;
  role: string;
  color: string;
  color2: string;
  foot: string;
  footNote: string;
  trait: string;
  img: string;
}

export interface Place {
  id: string;
  name: string;
  emoji: string;
  blurb: string;
}

export interface Method {
  id: MethodId;
  name: string;
  emoji: string;
  desc: string;
  traceText: string;
}

export interface Testimony {
  suspectId: SuspectId;
  /** "나는 사건 시간에 {place}에 있었다." */
  place: string;
  /** "그런데 그곳에서 {absent}은(는) 보지 못했다." */
  absent: SuspectId;
}

export interface DialClue {
  kind: 'dial';
  digits: [number, number, number];
  riddle: string[];
  rewardMethod: MethodId;
}

export interface TraceClue {
  kind: 'trace';
  suspect: SuspectId;
}

export interface NoteClue {
  kind: 'note';
  lockedPlace: string;
}

export type LockedClue = DialClue | TraceClue | NoteClue;

export interface RoomClue {
  placeId: string;
  isScene: boolean;
  observation: string;
  occupantKnown: boolean;
  occupant: SuspectId;
  locked: LockedClue[];
}

export interface Mystery {
  seed: number;
  themeId: ThemeId;
  culprit: SuspectId;
  scene: string;
  method: MethodId;
  stolen: string;
  placement: Record<SuspectId, string>;
  testimonies: Testimony[];
  rooms: RoomClue[];
}

export interface World {
  culprit: SuspectId;
  scene: string;
  method: MethodId;
  placement: Record<SuspectId, string>;
}

export interface Accusation {
  culprit: SuspectId;
  place: string;
  method: MethodId;
}
