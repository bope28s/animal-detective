export type ThemeId = 'festival' | 'train';
export type Difficulty = 'junior' | 'master';
export type SuspectId = 'leo' | 'bruno' | 'ruby' | 'ollie' | 'mimi';
export type MethodId = 'magnet' | 'cloak' | 'key' | 'smoke';
export type BandId = 'red' | 'blue' | 'yellow' | 'green' | 'purple';

/** 잠긴 단서를 여는 미니게임 6종. */
export type MiniKind = 'dial' | 'note' | 'trace' | 'cipher' | 'sequence' | 'scale';

/** 잠긴 단서가 담고 있는 정보의 종류. */
export type ClueKind = 'trace' | 'note' | 'method';

/** 흔적 대조 변형: 발자국 / 털 뭉치 / 소품 실루엣. */
export type TraceVariant = 'foot' | 'fur' | 'prop';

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
  /** 발가락 수(속성 추리용). */
  toes: number;
  /** 꼬리 설명(속성 추리용). */
  tail: string;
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
  /** 그 수법을 쓰지 않았다는 것을 보여 주는 소거 단서 문장(수법 이름 없이 물리적 흔적만). */
  elimText: string;
}

export interface Testimony {
  suspectId: SuspectId;
  /** "나는 사건 시간에 {place}에 있었다." */
  place: string;
  /** "그런데 그곳에서 {absent}은(는) 보지 못했다." */
  absent: SuspectId;
}

export interface MiniPuzzle {
  /** 다이얼·암호의 정답 숫자 3자리. */
  digits?: [number, number, number];
  /** 그림 암호 치환표 아이콘 4개. */
  icons?: string[];
  /** 아이콘 → 숫자 치환표. */
  iconDigits?: Record<string, number>;
  /** 암호를 이루는 아이콘 3개. */
  codeIcons?: string[];
  /** 금고 버튼 4단계 순서(0~3). */
  sequence?: number[];
  /** 저울 왼쪽 접시의 무게(g). */
  weight?: number;
  /** 흔적 대조 변형. */
  variant?: TraceVariant;
  /** 찢어진 메모 종이 종류(0~2). */
  noteStyle?: number;
}

/** 마스터 모드 방 단서: 여러 용의자 중 2~3명이 해당되는 속성. */
export interface MasterAttribute {
  key: string;
  text: string;
  members: SuspectId[];
}

/** 마스터 모드 잠긴 단서: 정답을 이름으로 말하지 않는 조각. */
export interface MasterClue {
  text: string;
  /** 이 조각에 해당하는 용의자들(진범이 포함된다). */
  members?: SuspectId[];
  /** 이 조각으로 지울 수 있는 수법. */
  eliminates?: MethodId[];
}

export interface LockedClue {
  kind: ClueKind;
  game: MiniKind;
  puzzle: MiniPuzzle;
  /** kind === 'trace' (주니어: 정확한 용의자) */
  suspect?: SuspectId;
  /** kind === 'note' */
  lockedPlace?: string;
  /** kind === 'method' (주니어: 정확한 수법) */
  rewardMethod?: MethodId;
  /** 자물쇠 다이얼 힌트 문장. */
  riddle?: string[];
  /** 마스터 모드에서 보여 줄 조각. */
  master?: MasterClue;
}

export interface RoomClue {
  placeId: string;
  isScene: boolean;
  /** 주니어: 방 주인의 발자국이 그대로 보인다. */
  observation: string;
  /** 마스터: 이름 없이 속성·소거 단서만 보인다. */
  masterObservation: string;
  /** 마스터: 이 방에서 성립하는 속성 단서. */
  masterAttribute: MasterAttribute | null;
  occupantKnown: boolean;
  occupant: SuspectId;
  locked: LockedClue[];
  /** 이 방에서 찾은 수법 소거 단서(진범 수법은 포함되지 않는다). */
  eliminatedMethods: MethodId[];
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
  /** 이번 사건에서 각 용의자가 두른 겉옷 색(마스터 속성 추리용). */
  bands: Record<SuspectId, BandId>;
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
