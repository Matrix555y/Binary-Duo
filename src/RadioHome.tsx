import { swipe } from './touch';
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { ArtistShelf } from './ArtistShelf';
import SearchBox from './SearchBox';
import { bands, byCity, GENRES, type Band, cities } from './lib/data';
import { stationCountry, type Station } from './lib/radio';
import type { useRadio } from './useRadio';
import { palettes, type useStudioPreferences } from './useStudioPreferences';
import type { ConcertCity } from './lib/concerts';
import Icon from './Icon';
import Favorites, { Like } from './Favorites';
import cover from './assets/cover.jpg';
import { sky } from './visualizer/scenes/art';

const NightPlanet = lazy(() => import('./NightPlanet'));
export type Page =
  'home' | 'streets' | 'radio' | 'map' | 'music' | 'concerts' | 'favorites' | 'profile';
export function currentPage(): Page {
  const id = location.hash.slice(1);
  if (id.startsWith('orbit=')) return 'favorites';
  if (['radio', 'home', 'map', 'music', 'concerts', 'favorites', 'profile'].includes(id))
    return id as Page;
  return !id || id === 'intro' ? 'home' : 'map';
}

type Radio = ReturnType<typeof useRadio>;
type Props = {
  page: Page;
  go: (page: Page) => void;
  radio: Radio;
  studio: ReturnType<typeof useStudioPreferences>;
  listing: ConcertCity[];
  openBand: (band: Band) => void;
  find: (q: string, g: string) => void;
  openCity: (id: string) => void;
  openStations: () => void;
  openSpace: () => void;
  openHelp: () => void;
  openNavigator: () => void;
  show?: () => void;
  paused: boolean;
  toggleSpace: () => void;
  disabled: boolean;
};
function place(station?: Station) {
  if (!station) return '';
  const city = cities.find(
    (c) =>
      Math.hypot(
        (c.lon - station.geo_long) * Math.cos((c.lat * Math.PI) / 180),
        c.lat - station.geo_lat
      ) < 0.26
  );
  return city?.name || stationCountry(station.countrycode);
}
export function TuneLogo() {
  return (
    <span className="tune-logo">
      <Icon name="wave" />
    </span>
  );
}
const sections = [
  ['music', 'compass', 'Карта'],
  ['radio', 'radio', 'Радио'],
  ['concerts', 'ticket', 'Афиша'],
  ['streets', 'route', 'Навигатор'],
] as const;
export function dockSwipe(page: Page, go: (page: Page) => void) {
  const tabs: Page[] = ['music', 'radio', 'concerts', 'streets', 'profile'];
  const current = tabs.indexOf(page === 'map' ? 'music' : page);
  return swipe({
    left: () => go(tabs[(current + 1) % tabs.length]),
    right: () => go(tabs[(current + tabs.length - 1) % tabs.length]),
  });
}
export function Sections({ page, go }: Pick<Props, 'page' | 'go'>) {
  return (
    <div className="tune-tabs" role="navigation" aria-label="Разделы">
      {sections.map(([key, icon, title]) => (
        <button
          key={key}
          aria-current={page === key || (page === 'map' && key === 'music') ? 'page' : undefined}
          onClick={() => go(key)}
        >
          <Icon name={icon} />
          {title}
        </button>
      ))}
    </div>
  );
}
export function Spectrum({ radio, paused }: { radio: Radio; paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!radio.playing || paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bars = Array.from(ref.current!.children) as HTMLElement[];
    const idle = bars.map((b) => b.style.transform);
    let frame = 0,
      last = 0;
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (now - last < 36) return;
      last = now;
      const a = radio.rhythm.current;
      bars.forEach((b, i) => {
        const v = a?.live ? a.spectrum[Math.floor(4 + i * 1.25)] : 0;
        b.style.transform = a?.live ? 'scaleY(' + (0.09 + 0.82 * v * v) + ')' : idle[i];
      });
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      bars.forEach((b, i) => (b.style.transform = idle[i]));
    };
  }, [radio.playing, paused, radio.rhythm]);
  return (
    <div className="tune-wave" ref={ref} aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <i
          key={i}
          style={{
            transform:
              'scaleY(' +
              Math.round(
                8 +
                  Math.sin(((i + 1) * Math.PI) / 45) ** 0.65 *
                    (0.35 + 0.65 * Math.sin(i * 0.343 - 1) ** 2) *
                    (0.55 + 0.45 * Math.sin(i * 1.03) ** 2) *
                    95
              ) /
                100 +
              ')',
          }}
        />
      ))}
    </div>
  );
}
function SignalStatus({ radio }: { radio: Radio }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    function update() {
      if (ref.current)
        ref.current.textContent = radio.rhythm.current?.live ? 'Спектр эфира' : 'Атмосферный режим';
    }
    update();
    const id = setInterval(update, 650);
    return () => clearInterval(id);
  }, [radio.rhythm]);
  return <span className="analysis-status" ref={ref} />;
}
function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const b = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width - 0.5,
    y = (e.clientY - b.top) / b.height - 0.5;
  e.currentTarget.style.transform =
    'perspective(1100px) rotateY(' + x * 6 + 'deg) rotateX(' + -y * 6 + 'deg)';
}
const motion = {
  onPointerMove: tilt,
  onPointerLeave: (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.transform = '';
  },
};
const featured = byCity(bands, '')
  .map((r) => r.bands.find((b) => b.verified) ?? r.bands[0])
  .slice(0, 6);
let stars = '';
function backdrop() {
  if (!stars) stars = sky().toDataURL('image/jpeg', 0.92);
  return stars;
}
export default function RadioHome(p: Props) {
  const { radio: r, studio, page, go } = p;
  const [compact, setCompact] = useState(false);
  const station =
    r.station ??
    r.stations.find((s) => s.stationuuid === 'b9f1682b-2d8a-414f-93b0-ef6e58e78ae3') ??
    r.preferred ??
    r.stations[0];
  const where = place(station);
  const name = station?.name ?? 'Мировое радио';
  const jazz = name === 'Relax FM Smooth Jazz';
  function step(dir: number) {
    const list = r.stations;
    if (!list.length) return;
    const i = list.findIndex((s) => s.stationuuid === station?.stationuuid);
    r.play(list[(i + dir + list.length) % list.length]);
  }
  function toggle() {
    if (r.active) r.stop();
    else if (station) r.play(station);
  }
  useEffect(() => {
    if (page !== 'radio' || p.paused) return;
    function keys(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof Element &&
          e.target.closest('input,textarea,button,select,[contenteditable]'))
      )
        return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggle();
      }
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        step(e.code === 'ArrowRight' ? 1 : -1);
      }
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  const shows = p.listing
    .flatMap(({ city, events }) => events.slice(0, 1).map((event) => ({ city, event })))
    .sort((a, b) => a.event.startsAt.localeCompare(b.event.startsAt));
  return (
    <div
      className="tune"
      data-section={page}
      style={{ '--stars': 'url(' + backdrop() + ')' } as CSSProperties}
    >
      <div className="tune-shell">
        <div className="tune-head">
          <button className="tune-brand" onClick={() => go('home')} aria-label="Звукорбита">
            <TuneLogo />
            <strong>Звукорбита</strong>
          </button>
          <Sections page={page} go={go} />
          <div className="tune-tools">
            <button aria-label="ИИ-помощник" title="ИИ-помощник" onClick={p.openNavigator}>
              <b aria-hidden="true">✦</b>
              <span>ИИ-помощник</span>
            </button>
            <button
              className="space-launch"
              aria-label="Космос"
              title="Космос (V)"
              onClick={p.openSpace}
            >
              <Icon name="orbit" />
            </button>
            <button
              aria-label="Поиск радиостанций"
              title="Поиск радиостанций"
              onClick={p.openStations}
            >
              <Icon name="search" />
            </button>
            <button aria-label="Избранное" onClick={() => go('favorites')}>
              <Icon name="heart" />
            </button>
            <button aria-label="Профиль" className="profile-open" onClick={() => go('profile')}>
              <Icon name="user" />
            </button>
          </div>
        </div>
        {page === 'home' ? (
          <main className="atlas-home">
            <div className="tune-earth">
              <Suspense fallback={<div className="earth-loader" />}>
                <NightPlanet discovery radio={r} paused={p.paused} open={() => go('music')} />
              </Suspense>
              <button className="planet-shortcut" onClick={() => go('music')}>
                <Icon name="pin" />
                Карта артистов <Icon name="arrow" />
              </button>
            </div>
            <section className="home-search">
              <h1>
                Музыкальная <br />
                карта <span>России</span>
              </h1>
              <p>Открывайте группы по городам, слушайте радио со всего мира и планируйте туры.</p>
              <SearchBox active="" submit={(q) => p.find(q, '')} />
              <div className="quick-styles">
                {Object.entries(GENRES)
                  .slice(0, 5)
                  .map(([g, [label]]) => (
                    <button key={g} onClick={() => p.find('', g)}>
                      {label}
                    </button>
                  ))}
              </div>
              <button className="primary explore" onClick={() => go('music')}>
                Исследовать музыку России <Icon name="arrow" />
              </button>
            </section>
            <ArtistShelf items={featured} open={p.openBand} />
            <section className="home-shows">
              <button onClick={() => go('concerts')}>
                Ближайшие концерты <Icon name="arrow" />
              </button>
              {shows.slice(0, 3).map(({ city, event }) => (
                <button key={event.id} onClick={() => p.openCity(city.id)}>
                  <time>
                    {event.date.slice(-2)}{' '}
                    {new Date(event.date).toLocaleDateString('ru', {
                      month: 'short',
                      timeZone: 'UTC',
                    })}
                  </time>
                  <span>
                    {event.title}
                    <small>{city.name}</small>
                  </span>
                  <Icon name="ticket" />
                </button>
              ))}
              {!shows.length && <p>На ближайшие две недели в подборке нет концертов.</p>}
            </section>
          </main>
        ) : page === 'radio' ? (
          <div className={'tune-radio' + (compact ? ' compact-player' : '')}>
            <div className="tune-main">
              <div className="tune-earth">
                <Suspense fallback={<div className="earth-loader" />}>
                  <NightPlanet
                    radio={r}
                    station={station}
                    paused={p.paused}
                    open={p.openStations}
                  />
                </Suspense>
                <button className="explore" onClick={() => go('music')}>
                  Исследовать музыку России <span aria-hidden="true">↗</span>
                </button>
                <button className="tune-location" onClick={p.openStations}>
                  <Icon name="wave" />
                  <span>
                    {r.playing ? 'Сейчас в эфире' : 'Радиостанции'}
                    <small>
                      {r.playing ? where : r.stations.length + ' в каталоге'} <Icon name="pin" />
                    </small>
                  </span>
                </button>
              </div>
              <section
                className="tune-card"
                aria-label="Радиоплеер"
                {...motion}
                onTouchStart={swipe({
                  left: () => step(1),
                  right: () => step(-1),
                  up: compact ? () => setCompact(false) : p.openStations,
                  down: compact ? undefined : () => setCompact(true),
                })}
              >
                <button
                  className="player-grip"
                  aria-expanded={!compact}
                  aria-label={compact ? 'Развернуть плеер' : 'Свернуть плеер'}
                  onClick={() => setCompact(!compact)}
                >
                  <i />
                </button>
                <div className="tune-info">
                  <button
                    className="tune-cover"
                    onClick={p.openSpace}
                    title="Космос"
                    aria-label="Включить визуализатор"
                  >
                    <img src={cover} alt="" />
                    <Icon name="wave" />
                  </button>
                  <div className="tune-meta">
                    <button className="tune-title" title={name} onClick={p.openStations}>
                      <h1>{jazz ? 'Relax FM' : name}</h1>
                    </button>
                    <div className="tune-place">
                      <Icon name="pin" />
                      {where || 'Весь мир'}
                      <i className={r.playing ? 'on' : ''} />
                    </div>
                    <p role="status" title={r.track || r.status}>
                      {r.track || r.status || (jazz ? 'Smooth Jazz' : 'Прямой эфир')}
                    </p>
                    <Spectrum radio={r} paused={p.paused} />
                    {r.playing && <SignalStatus radio={r} />}
                  </div>
                </div>
                <div className="tune-volume">
                  <button
                    onClick={() => r.changeVolume(r.volume ? 0 : 0.72)}
                    aria-label={r.volume ? 'Выключить звук радио' : 'Включить звук радио'}
                  >
                    <Icon name={r.volume ? 'sound' : 'mute'} />
                  </button>
                  <input
                    aria-label="Громкость радио"
                    type="range"
                    min="0"
                    max="1"
                    step=".01"
                    value={r.volume}
                    style={{ '--level': r.volume * 100 + '%' } as CSSProperties}
                    onChange={(e) => r.changeVolume(+e.target.value)}
                  />
                  <span>{Math.round(r.volume * 100)}%</span>
                </div>
                <div className="tune-player">
                  <button aria-label="Случайная станция" onClick={() => r.mix('random')}>
                    <Icon name="shuffle" />
                  </button>
                  <button aria-label="Предыдущая станция" onClick={() => step(-1)}>
                    <Icon name="next" style={{ transform: 'rotate(180deg)' }} fill="currentColor" />
                  </button>
                  <button
                    className="tune-play"
                    aria-label={r.active ? 'Остановить радио' : 'Слушать радио'}
                    onClick={toggle}
                    disabled={!station}
                  >
                    <Icon name={r.active ? 'pause' : 'play'} fill="currentColor" />
                  </button>
                  <button aria-label="Следующая станция" onClick={() => step(1)}>
                    <Icon name="next" fill="currentColor" />
                  </button>
                  {station && (
                    <Like item={{ kind: 'station', id: 'station:' + station.stationuuid, name }} />
                  )}
                </div>
              </section>
            </div>
            <div className="tune-gigs">
              <div>
                <h2>
                  <Icon name="calendar" /> Ближайшие концерты
                </h2>
                <button onClick={() => go('concerts')}>
                  Все <Icon name="arrow" />
                </button>
              </div>
              <div className="tune-posters">
                {shows.map(({ city, event }, i) => (
                  <button
                    key={city.id}
                    title={event.title}
                    {...motion}
                    onClick={() => p.openCity(city.id)}
                    style={{ '--hue': (i % 4) * 43 - 22 + 'deg' } as CSSProperties}
                  >
                    <time dateTime={event.startsAt}>
                      {event.date.slice(-2)}
                      <small>
                        {new Date(event.date)
                          .toLocaleDateString('ru', { month: 'short', timeZone: 'UTC' })
                          .replace('.', '')}
                      </small>
                    </time>
                    <strong>{city.name}</strong>
                    <span>{event.venue}</span>
                    <Icon name="arrow" />
                  </button>
                ))}
                {!shows.length && <p>В ближайшие две недели в подборке нет концертов.</p>}
              </div>
            </div>
          </div>
        ) : (
          <div className="tune-personal" key={page}>
            {page === 'favorites' ? (
              <Favorites
                page
                play={(id) => {
                  const target = r.stations.find((s) => s.stationuuid === id);
                  if (target) {
                    r.play(target);
                    go('radio');
                  } else p.openStations();
                }}
              />
            ) : (
              <section className="saved-page">
                <h2>Профиль</h2>
                <p>Настройки этого устройства</p>
                <label className="camera-choice">
                  Камера в презентации
                  <select
                    value={studio.camera}
                    onChange={(e) => studio.changeCamera(e.target.value)}
                  >
                    <option value="system">Как в системе</option>
                    <option value="flight">Плавные перелёты</option>
                    <option value="still">Смена кадров</option>
                  </select>
                </label>
                <button onClick={p.show} disabled={!p.show}>
                  <Icon name="play" />
                  {p.show ? 'Презентация' : 'Презентация · ожидание карты'}
                </button>
                <label className="camera-choice">
                  Оформление
                  <select
                    value={studio.palette}
                    onChange={(e) => studio.choosePalette(e.target.value)}
                  >
                    {Object.keys(palettes).map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
                <button onClick={studio.toggleTheme}>
                  <Icon name={studio.light ? 'moon' : 'sun'} />
                  {studio.light ? 'Тёмная тема' : 'Светлая тема'}
                </button>
                <button onClick={studio.toggleSound}>
                  <Icon name={studio.sound ? 'sound' : 'mute'} />
                  Звуки интерфейса · {studio.sound ? 'вкл' : 'выкл'}
                </button>
                <button onClick={p.toggleSpace}>
                  <Icon name="orbit" />
                  Автозапуск заставки · {p.disabled ? 'выкл' : 'вкл'}
                </button>
                <button onClick={p.openSpace}>
                  <Icon name="wave" />
                  Космос
                </button>
                <button onClick={p.openNavigator}>
                  <Icon name="compass" />
                  ИИ-помощник
                </button>
                <button onClick={p.openHelp}>
                  <Icon name="record" />
                  Справка
                </button>
              </section>
            )}
          </div>
        )}
        <div
          onTouchStart={dockSwipe(page, go)}
          className="tune-dock"
          role="navigation"
          aria-label="Основное меню"
        >
          <Sections page={page} go={go} />
          <button onClick={() => go('profile')} aria-label="Профиль">
            <Icon name="user" />
            Профиль
          </button>
        </div>
      </div>
    </div>
  );
}
