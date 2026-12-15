import { useRef, type PointerEvent, type ReactNode } from 'react';
import { lightweight } from './lib/device';
import poster from './assets/orbit-poster.webp?url';
import Icon from './Icon';
export default function MapHero({
  children,
  showIntro,
  present,
  onSkip,
  secret,
}: {
  children: ReactNode;
  showIntro: boolean;
  present?: (silent?: boolean) => void;
  onSkip(): void;
  secret: boolean;
}) {
  const hero = useRef<HTMLElement>(null);
  function returnToMap(action: () => void) {
    action();
    hero.current?.focus({ preventScroll: true });
  }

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
            {present && (
              <>
                <button
                  className="primary guide"
                  aria-label="Смотреть презентацию"
                  onClick={() => present()}
                >
                  <Icon name="play" />
                  Смотреть презентацию <small>47 с</small>
                </button>
                <button
                  className="action show-muted"
                  aria-label="Без звука"
                  title="Без звука"
                  onClick={() => present(true)}
                >
                  <Icon name="mute" />
                </button>
              </>
            )}
            <button className="action guide-skip" onClick={() => returnToMap(onSkip)}>
              Пропустить
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
