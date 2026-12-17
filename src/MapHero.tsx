import { useRef, type PointerEvent, type ReactNode } from 'react';
import { lightweight } from './lib/device';
import poster from './assets/orbit-poster.webp?url';
import Icon from './Icon';
export default function MapHero({
  children,
  secret,
}: {
  children: ReactNode;
  secret: boolean;
}) {
  const hero = useRef<HTMLElement>(null);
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
      className="hero hero-focused"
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
    </main>
  );
}
