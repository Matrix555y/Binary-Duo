import { useRef, type PointerEvent, type ReactNode } from 'react';
import { lightweight } from './lib/device';
import poster from './assets/orbit-poster.webp?url';
import Icon from './Icon';
export default function MapHero({
  children,
  showIntro,
  onGuide,
  onSkip,
  onAdvance,
  onExit,
  canGuide,
  guideProgress,
  secret,
}: {
  children: ReactNode;
  showIntro: boolean;
  onGuide(): void;
  onSkip(): void;
  onAdvance(): void;
  onExit(): void;
  canGuide: boolean;
  guideProgress?: { current: number; total: number };
  secret: boolean;
}) {
  const hero = useRef<HTMLElement>(null);
  function returnToMap(action: () => void) {
    action();
    hero.current?.focus({ preventScroll: true });
  }
  const magnet = useRef<HTMLButtonElement>(null);
  const hub = useRef<HTMLElement>(null);
  const dust = useRef<HTMLDivElement>(null);
  function parallax(event: PointerEvent<HTMLElement>) {
    if (
      lightweight ||
      event.pointerType !== 'mouse' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) * 0.035;
    const y = (event.clientY - rect.top - rect.height / 2) * 0.045;
    if (hub.current) {
      hub.current.style.opacity = '1';
      hub.current.style.transform = `translate3d(${event.clientX - rect.left + 12}px,${event.clientY - rect.top + 10}px,0)`;
    }
    if (dust.current) dust.current.style.transform = `translate3d(${x}px,${y}px,0)`;
  }
  return (
    <main
      ref={hero}
      tabIndex={-1}
      aria-label="Музыкальный глобус"
      className={showIntro ? 'hero' : 'hero hero-focused'}
      onPointerMove={parallax}
      onPointerLeave={() => {
        if (dust.current) dust.current.style.transform = '';
        if (hub.current) hub.current.style.opacity = '';
      }}
    >
      <div className="hero-dust" ref={dust} aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <img className="hero-poster" src={poster} alt="" aria-hidden="true" />
      {children}
      <span ref={hub} aria-hidden="true" className="orbital-crosshair">
        +
      </span>
      {secret && (
        <div className="secret-overlay" role="status">
          <Icon name="record" /> Скрытая дорожка найдена
        </div>
      )}
      {showIntro && (
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="status-light" /> Музыкальный атлас
          </p>
          <h1>
            <span>Поймай</span>{' '}
            <em>
              волну<span className="hero-period">.</span>
            </em>
          </h1>
          <p className="hero-description">Группы из городов России. Живой эфир со всего мира.</p>
          <div className="hero-actions">
            <button
              ref={magnet}
              onPointerMove={(event) => {
                if (
                  event.pointerType !== 'mouse' ||
                  matchMedia('(prefers-reduced-motion: reduce)').matches
                )
                  return;
                const box = event.currentTarget.getBoundingClientRect();
                if (magnet.current)
                  magnet.current.style.transform = `translate(${(event.clientX - box.x - box.width / 2) * 0.13}px, ${(event.clientY - box.y - box.height / 2) * 0.18}px)`;
              }}
              onPointerLeave={() => {
                if (magnet.current) magnet.current.style.transform = '';
              }}
              className="primary guide magnetic"
              disabled={!canGuide}
              onClick={onGuide}
            >
              <Icon name="play" /> Экскурсия
            </button>
            <button className="action guide-skip" onClick={() => returnToMap(onSkip)}>
              Пропустить
            </button>
          </div>
        </div>
      )}
      {guideProgress && (
        <div className="guide-panel" aria-label="Управление экскурсией">
          <div className="guide-progress" role="status" key={guideProgress.current}>
            <span>
              Остановка {guideProgress.current} / {guideProgress.total}
            </span>
            <b aria-hidden="true" />
          </div>
          {guideProgress.current < guideProgress.total && (
            <button className="action" onClick={onAdvance}>
              Далее <Icon name="next" />
            </button>
          )}
          <button className="action" onClick={() => returnToMap(onExit)}>
            Выйти
          </button>
        </div>
      )}
    </main>
  );
}
