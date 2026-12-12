import type { BandId, Method, Place, Suspect, ThemeId } from '../types';

export const SUSPECTS: Suspect[] = [
  {
    id: 'leo',
    name: '레오',
    species: '여우',
    role: '탐정 신사',
    color: '#E07B3B',
    color2: '#FFD9AE',
    foot: '길쭉한 네 갈래 발자국',
    footNote: '발끝이 뾰족하고 보폭이 넓다',
    trait: '붉은 목도리',
    img: '/images/leo.webp',
    toes: 4,
    tail: '길고 복슬한 꼬리',
  },
  {
    id: 'bruno',
    name: '브루노',
    species: '곰',
    role: '마을 셰프',
    color: '#9A6234',
    color2: '#F0D9BE',
    foot: '넓적한 다섯 갈래 발자국',
    footNote: '발바닥 전체가 또렷하게 찍힌다',
    trait: '밀가루 묻은 앞치마',
    img: '/images/bruno.webp',
    toes: 5,
    tail: '짧고 뭉툭한 꼬리',
  },
  {
    id: 'ruby',
    name: '루비',
    species: '토끼',
    role: '정원사',
    color: '#D97B9B',
    color2: '#FBE0E8',
    foot: '길고 좁은 두 갈래 발자국',
    footNote: '두 줄로 나란히 찍히고 간격이 넓다',
    trait: '당근 주머니',
    img: '/images/ruby.webp',
    toes: 2,
    tail: '동글고 짧은 꼬리',
  },
  {
    id: 'ollie',
    name: '올리',
    species: '부엉이',
    role: '마을 학자',
    color: '#7C6AAE',
    color2: '#E4DDF5',
    foot: '세 갈래 깃털 자국',
    footNote: '발가락 사이에 깃털 결이 남는다',
    trait: '동그란 안경',
    img: '/images/ollie.webp',
    toes: 3,
    tail: '짧고 뭉툭한 꼬리',
  },
  {
    id: 'mimi',
    name: '미미',
    species: '고양이',
    role: '마술사',
    color: '#5B4BC4',
    color2: '#DED9FF',
    foot: '동글동글 네 갈래 발자국',
    footNote: '발가락이 동그랗고 젤리처럼 찍힌다',
    trait: '보라색 망토',
    img: '/images/mimi.webp',
    toes: 4,
    tail: '길고 가는 꼬리',
  },
];

export const BANDS: Record<BandId, { name: string; hex: string }> = {
  red: { name: '빨강', hex: '#d94a3d' },
  blue: { name: '파랑', hex: '#3f6fd6' },
  yellow: { name: '노랑', hex: '#d99a1f' },
  green: { name: '초록', hex: '#3f9b63' },
  purple: { name: '보라', hex: '#8a5bc4' },
};

export const METHODS: Method[] = [
  {
    id: 'magnet',
    name: '자석 낚싯대',
    emoji: '🎣',
    desc: '멀리서도 쇠로 된 물건을 끌어당길 수 있다',
    traceText: '쇠로 된 작은 갈고리 조각과 낚싯줄 자국',
    elimText: '창틀에도 선반에도 쇠 갈고리 조각이나 낚싯줄이 스친 자국은 없다',
  },
  {
    id: 'cloak',
    name: '투명 망토',
    emoji: '🧥',
    desc: '몸을 감추고 소리 없이 지나갈 수 있다',
    traceText: '바닥에 떨어진 반짝이는 망토 실밥',
    elimText: '바닥에 반짝이는 실밥도, 망토가 쓸고 간 자국도 없다',
  },
  {
    id: 'key',
    name: '만능 열쇠',
    emoji: '🗝️',
    desc: '어떤 자물쇠든 열 수 있는 열쇠 꾸러미',
    traceText: '자물쇠 구멍에 남은 금속 긁힌 자국',
    elimText: '문고리와 자물쇠 구멍 어디에도 열쇠로 긁힌 자국은 없다',
  },
  {
    id: 'smoke',
    name: '연기 구슬',
    emoji: '💨',
    desc: '터뜨리면 짙은 연기로 시야를 가린다',
    traceText: '구석에 남은 보랏빛 연기 가루와 탄 냄새',
    elimText: '구석구석 맡아 보아도 보랏빛 연기 가루나 탄 냄새는 없다',
  },
];

export interface ThemeDef {
  id: ThemeId;
  name: string;
  short: string;
  tagline: string;
  mood: 'day' | 'night';
  bg: string;
  stolen: string[];
  places: Place[];
  wherePrompt: string;
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  festival: {
    id: 'festival',
    name: '숲속 동물 마을 축제',
    short: '낮 · 축제 마을',
    tagline: '따뜻한 햇살 아래, 축제의 보물이 사라졌다',
    mood: 'day',
    bg: '/images/bg-day.webp',
    stolen: ['황금 도토리 왕관', '비밀 레시피북', '무지개 꿀단지'],
    wherePrompt: '사건 시간, 나는 이곳에 있었다',
    places: [
      { id: 'bakery', name: '빵집', emoji: '🥐', blurb: '갓 구운 빵 냄새가 가득한 곳' },
      { id: 'flower', name: '꽃집', emoji: '🌷', blurb: '꽃과 화분이 빼곡한 작은 가게' },
      { id: 'clock', name: '시계탑', emoji: '🕰️', blurb: '마을 한가운데 우뚝 선 종탑' },
      { id: 'post', name: '우체국', emoji: '📮', blurb: '편지와 소포가 쌓인 빨간 지붕' },
      { id: 'tree', name: '나무집', emoji: '🌳', blurb: '큰 나무 위에 지은 아늑한 집' },
    ],
  },
  train: {
    id: 'train',
    name: '동물 특급 야간열차',
    short: '밤 · 특급열차',
    tagline: '별빛 아래 달리는 열차, 밀실의 보물이 사라졌다',
    mood: 'night',
    bg: '/images/bg-night.webp',
    stolen: ['별빛 다이아', '황금 회중시계', '특급 승차권'],
    wherePrompt: '사건 시간, 나는 이 칸에 있었다',
    places: [
      { id: 'engine', name: '기관실', emoji: '🚂', blurb: '증기와 톱니가 돌아가는 앞칸' },
      { id: 'dining', name: '식당칸', emoji: '🍽️', blurb: '하얀 식탁보와 촛불이 놓인 칸' },
      { id: 'sleeper', name: '침대칸', emoji: '🛏️', blurb: '커튼이 드리운 2층 침대 칸' },
      { id: 'vista', name: '전망칸', emoji: '🌌', blurb: '유리벽 너머로 별이 보이는 칸' },
      { id: 'cargo', name: '화물칸', emoji: '📦', blurb: '나무 상자가 쌓인 어두운 칸' },
    ],
  },
};

export const themeList = Object.values(THEMES);
