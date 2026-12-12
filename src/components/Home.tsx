import { useState } from 'react';
import { SUSPECTS, THEMES, themeList } from '../data/content';
import type { Difficulty, ThemeId } from '../types';
import { loadBest } from '../game';

interface Props {
  onSolo: (theme: ThemeId, difficulty: Difficulty) => void;
  onOnline: () => void;
}

export function Home({ onSolo, onOnline }: Props) {
  const [theme, setTheme] = useState<ThemeId>('festival');
  const [difficulty, setDifficulty] = useState<Difficulty>('junior');
  const best = loadBest();
  const t = THEMES[theme];

  return (
    <div className="home">
      <div className="home-hero" style={{ backgroundImage: `url(${t.bg})` }}>
        <div className="home-hero-shade" />
        <div className="home-hero-text">
          <span className="logo-badge">추리 보드게임</span>
          <h1>
            동물 탐정단
            <em>사라진 보물</em>
          </h1>
          <p>{t.tagline}</p>
        </div>
        <div className="home-faces">
          {SUSPECTS.map((s, i) => (
            <img
              key={s.id}
              src={s.img}
              alt={s.name}
              className="home-face"
              style={{ animationDelay: `${i * 0.12}s` }}
            />
          ))}
        </div>
      </div>

      <main className="home-main">
        <section className="home-block">
          <h2>사건을 고르세요</h2>
          <div className="theme-row">
            {themeList.map((th) => (
              <button
                type="button"
                key={th.id}
                className={`theme-card ${theme === th.id ? 'on' : ''}`}
                onClick={() => setTheme(th.id)}
              >
                <span className="theme-thumb" style={{ backgroundImage: `url(${th.bg})` }} />
                <span className="theme-info">
                  <strong>{th.name}</strong>
                  <small>{th.short}</small>
                  <small className="theme-items">도난품: {th.stolen.join(' · ')}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="home-block">
          <h2>난이도</h2>
          <div className="diff-row">
            <button
              type="button"
              className={`diff-card ${difficulty === 'junior' ? 'on' : ''}`}
              onClick={() => setDifficulty('junior')}
            >
              <strong>🐣 주니어</strong>
              <span>수법이 처음부터 공개</span>
              <span>범인 + 장소만 맞히면 승리</span>
              <em>초등학생 추천</em>
            </button>
            <button
              type="button"
              className={`diff-card ${difficulty === 'master' ? 'on' : ''}`}
              onClick={() => setDifficulty('master')}
            >
              <strong>🕵️ 마스터</strong>
              <span>수법은 잠긴 단서로 확인</span>
              <span>범인 + 장소 + 수법 모두 맞혀야 승리</span>
              <em>어른 추천</em>
            </button>
          </div>
          <p className="best-note">
            내 최고 기록 · {t.short}: 주니어 {best[`${theme}.junior`] ?? '-'}회 / 마스터{' '}
            {best[`${theme}.master`] ?? '-'}회
          </p>
        </section>

        <div className="home-actions">
          <button type="button" className="btn btn-primary btn-big" onClick={() => onSolo(theme, difficulty)}>
            혼자 수사 시작
          </button>
          <button type="button" className="btn btn-ghost btn-big" onClick={onOnline}>
            친구와 온라인 대전
          </button>
        </div>

        <section className="home-block how">
          <h2>수사 방법</h2>
          <ol>
            <li>장소 5곳을 조사해 흔적과 잠긴 단서를 찾는다.</li>
            <li>용의자 5명을 심문해 알리바이를 모은다.</li>
            <li>증언과 물증을 수첩에서 대조해 거짓말을 찾아낸다.</li>
            <li>범인·장소·수법을 지목한다. 단, 지목 기회는 2회!</li>
          </ol>
        </section>
      </main>
    </div>
  );
}
