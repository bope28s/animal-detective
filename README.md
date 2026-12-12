# 🔎 동물 탐정단: 사라진 보물

**라이브:** https://animal-detective-nine.vercel.app


가족이 함께하는 2~4인 추리 보드게임. 숲속 동물 마을 축제(낮)와 동물 특급 야간열차(밤) 두 사건 중 하나를 골라,
다섯 용의자의 증언과 방 조사 물증을 대조해 진범·장소·수법을 지목합니다.

- **주니어(초등)**: 수법이 처음부터 공개, `범인 + 장소` 2요소를 맞히면 승리
- **마스터(어른)**: `범인 + 장소 + 수법` 3요소를 모두 맞혀야 승리
- **1인 수사**: 조사·심문 횟수로 별 1~3개, 최고 기록은 localStorage에 저장
- **온라인 대전(2~4인)**: 4자리 방 코드, 같은 `seed`로 모두 동일한 사건, 먼저 정답 지목 시 즉시 승리
  (지목 기회 2회 · 1차 오답은 15초 수사 정지, 2차 오답은 해당 판 탈락)

## 게임 구성

- 장소 5곳 · 도난품 3종(테마별 랜덤) · 수법 4종 · 용의자 5명
- 용의자: 레오(여우 탐정)·브루노(곰 셰프)·루비(토끼 정원사)·올리(부엉이 학자)·미미(고양이 마술사)
  각자 고유 3D 일러스트와 발자국 모양을 가집니다.
- 방탈출 미니게임 3종(현장 1~2곳의 잠긴 단서): 자물쇠 다이얼 · 찢어진 메모 · 흔적 대조
- 탐정 수첩: 수집 단서 자동 기록 + 용의자×장소 표(빈칸 → ❌ → ⭕ 토글)
- Web Audio API 합성 효과음(외부 음원 0KB) + 음소거 버튼

## 화면

- 홈(테마·난이도 선택) → 사건 진행(장소 5 · 용의자 5 · 수첩 · 지목) → 결과(별점·진범 공개)
- 낮 테마는 크림/오렌지, 밤 테마는 네이비/골드로 화면 팔레트가 바뀝니다.
- 3D 일러스트는 `public/images/*.webp` 7장(합계 약 742KB)으로 WebP 압축해 내장했습니다.

## 추리 엔진 (시드 기반 결정론)

`src/engine/mystery.ts`는 `seed`와 테마만으로 사건 전체(진범·장소·수법·배치·증언·물증)를 만듭니다.
같은 seed면 어떤 기기에서도 완전히 동일한 사건이 재현되므로, 온라인 대전은 `seed`만 공유합니다.

- 규칙: **진범 1명만 거짓말, 나머지 4명은 100% 진실**
- 증언: "나는 ○○에 있었다 + 그곳에서 △△는 보지 못했다" (복합문)
- 잠긴 단서가 없으면(증언만, 또는 증언+방 관찰) 해가 2개 이상 남아 거짓말을 가릴 수 없고,
  자물쇠(수법)·흔적 대조(발자국)까지 확인해야 `진범 + 장소 + 수법`이 **유일해**가 됩니다.

```bash
npm run verify:seeds   # 테마 2종 × 시드 150개 = 300건 유일해 검증
```

검증 항목: 증언만으로 진범 후보 ≥2 / 방 관찰만으로 해 ≥2(잠긴 단서 필요) / 잠긴 단서 포함 해 = 1(실제 사건과 일치).

## 개발

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build
npm run preview
```

### 환경 변수

Vercel 프로젝트 환경 변수(또는 `.env.local`):

```
VITE_SUPABASE_URL=https://ushboobehhbdkxbqhygx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

값이 없으면 `src/net/room.ts`의 기본값(공개 가능한 publishable 키)을 사용합니다.

## Supabase

`mystery_rooms` 테이블 하나로 방 상태를 동기화합니다(`supabase/migrations/001_mystery_rooms.sql`).
RLS는 익명 방 생성/조회/업데이트를 허용하고, Realtime publication에 테이블을 추가합니다.

## PWA

`vite-plugin-pwa`로 앱 셸·3D 이미지(webp)를 프리캐시합니다. 새 배포 시 `/sw.js`, `/manifest.webmanifest`는
`Cache-Control: no-cache`로 내려가고, 앱은 `updateViaCache: 'none'` + `visibilitychange`/`pageshow` 갱신 확인 +
`controllerchange` 1회 자동 새로고침으로 이전 캐시에 갇히지 않습니다.
