import { useRef, type PointerEvent, type ReactNode } from 'react';
import poster from './assets/orbit-poster.webp?url';
import Icon from './Icon';
export default function MapHero({
  children,
  focused,
  onGuide,
  guiding,
  canGuide,
  guideProgress,
  secret,
}: {
  children: ReactNode;
  focused: boolean;
  onGuide(): void;
  guiding: boolean;
  canGuide: boolean;
  guideProgress?: { current: number; total: number };
  secret: boolean;
}) {
  const magnet = useRef<HTMLButtonElement>(null);
  const hub = useRef<HTMLElement>(null);
  const dust = useRef<HTMLDivElement>(null);
  function parallax(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches)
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
      className={focused ? 'hero hero-focused' : 'hero'}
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
          aria-pressed={guiding}
          onClick={onGuide}
        >
          <Icon name={guiding ? 'stop' : 'play'} />
          {guiding ? 'Остановить' : 'Экскурсия'}
        </button>
        {guideProgress && (
          <div className="guide-progress" role="status" key={guideProgress.current}>
            <span>
              Остановка {guideProgress.current} / {guideProgress.total}
            </span>
            <b />
          </div>
        )}
      </div>
    </main>
  );
}
