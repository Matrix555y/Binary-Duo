import { swipe } from '../touch';
import { useDrawer } from '../Drawers';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cities } from '../lib/data';
import Icon from '../Icon';
import { getRoute } from './client';
import { validPoint, distance, type Route, type Point, type Profile } from './routing.mjs';
import { venues, type Destination } from './venues';
import { WalkZones, type Areas } from './WalkZones';
import StreetView from './StreetView';
import { useNavigation } from './useNavigation';
import { Guidance } from './Guidance';
import { lengthLabel, timeLabel } from './labels';
import './city.css';

const modes: [Profile, string, string][] = [
  [
    'foot-walking',
    'Пешком',
    'M14 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M5 13l2-4 5-2 4 5h4M12 7l-2 7 5 3 2 5M10 14l-2 5-4 3',
  ],
  [
    'cycling-regular',
    'Велосипед',
    'M9 16a4 4 0 1 1-8 0 4 4 0 0 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 16l4-8h8l-5 8H5m7 0L7 6H5m14 10L16 4h-3',
  ],
  ['driving-car', 'Авто', 'M3 11l3-7h12l3 7v8H3zM3 11h18M6 15h2m8 0h2M5 19v2m14-2v2'],
  ['air', 'По воздуху', 'M10 10l-8 5v2l8-2v4l-2 2h8l-2-2v-4l8 2v-2l-8-5V4Q12 0 10 4Z'],
];
type CityProps = Destination & { initialMode: Profile; close: () => void };
export default function CityMap(props: CityProps) {
  const [destination, setDestination] = useState<Destination>(props);
  return (
    <RouteView
      key={destination.city.id}
      {...destination}
      initialMode={props.initialMode}
      close={props.close}
      changeCity={(city) => setDestination({ city })}
    />
  );
}
function RouteView({
  city,
  venue,
  initialMode,
  close,
  changeCity,
}: CityProps & { changeCity: (city: Destination['city']) => void }) {
  const options = useMemo(() => venues.filter((v) => v.cityId === city.id), [city.id]);
  const [target, setTarget] = useState(venue);
  const [center] = useState<Point>([city.lon, city.lat]);
  const [start, setStart] = useState(center);
  const [geo, setGeo] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState('');
  const [picking, setPicking] = useState(false);
  const [mode, setMode] = useState<Profile>(initialMode);
  const nav = useNavigation(target?.coordinates, mode);
  const [ready, setReady] = useState(false);
  const [flying, setFlying] = useState(false);
  const [areas, setAreas] = useState<Areas>();
  const [route, setRoute] = useState<Route>();
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const ref = useRef<HTMLDialogElement>(null);
  const [compact, setCompact] = useState(false);
  const drawer = useDrawer('навигатор');
  const dragRoute = swipe({
    down: () => setCompact(true),
    up: compact ? () => setCompact(false) : undefined,
  });
  const selectVenue = useCallback(
    (v: typeof venue) => {
      drawer.pin();
      setCompact(false);
      setTarget(v);
    },
    [drawer.pin]
  );
  const stop = useCallback(() => setFlying(false), []);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const pref = matchMedia('(prefers-reduced-motion: reduce)');
    function change() {
      setReduced(pref.matches);
      stop();
    }
    pref.addEventListener('change', change);
    return () => {
      pref.removeEventListener('change', change);
      dialog.close();
    };
  }, [stop]);
  useEffect(() => {
    if (!flying && !picking) return;
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      stop();
      setPicking(false);
    }
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [flying, picking, stop]);
  const same = target && distance(start, target.coordinates) <= 1;
  useEffect(() => {
    setRoute(undefined);

    if (!target || same) return;
    const ctrl = new AbortController();
    void getRoute([start, target.coordinates], mode, geo, ctrl.signal).then((result) => {
      if (!ctrl.signal.aborted) setRoute(result);
    });
    return () => ctrl.abort();
  }, [target, mode, start, geo, same]);
  function choose(point: Point, isGeo = false) {
    setPicking(false);
    setWaiting(false);
    if (!validPoint(point)) {
      setMessage('Выберите точку в России или соседних регионах.');
      return;
    }
    setGeo(isGeo);
    setStart(point);
    setMessage('');
  }
  function locate() {
    if (!navigator.geolocation) {
      setMessage('Геолокация недоступна. Выберите точку на карте.');
      return;
    }
    setWaiting(true);
    setPicking(false);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => choose([coords.longitude, coords.latitude], true),
      () => {
        setWaiting(false);
        setMessage('Не удалось определить место. Выберите точку на карте.');
      },
      { timeout: 12000, maximumAge: 0, enableHighAccuracy: true }
    );
  }
  const air = route?.source === 'air';
  return (
    <dialog
      ref={ref}
      className={'city-window' + (flying ? ' in-flight' : nav.journey ? ' navigating' : '')}
      aria-label="Город на карте"
      onCancel={(e) => {
        e.preventDefault();
        if (nav.journey) nav.stop();
        else if (flying) stop();
        else if (picking) setPicking(false);
        else close();
      }}
    >
      <div className={'city-layout' + drawer.state}>
        {!nav.journey && !flying && drawer.grip}
        {!nav.journey && (
          <header {...drawer.hold} className="city-heading" onTouchStart={swipe({ right: close })}>
            <button className="action" onClick={close}>
              ← Назад
            </button>
            <div>
              <small>
                <Icon name="route" /> Навигатор
              </small>
              <select
                aria-label="Город маршрута"
                value={city.id}
                onChange={(e) => {
                  const next = cities.find((c) => c.id === e.target.value);
                  if (next) changeCity(next);
                }}
              >
                {cities
                  .filter((c) => city.id === c.id || venues.some((v) => v.cityId === c.id))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </header>
        )}
        <StreetView
          start={start}
          venues={options}
          selectVenue={selectVenue}
          end={target?.coordinates}
          journey={nav.journey}
          route={nav.journey ? nav.journey.route : route}
          areas={nav.journey ? undefined : areas}
          reduced={reduced}
          picking={picking}
          flying={flying}
          stop={stop}
          ready={setReady}
          choose={choose}
        />
        {nav.journey && target ? (
          <Guidance
            journey={nav.journey}
            destination={target.name}
            retry={nav.begin}
            stop={nav.stop}
          />
        ) : (
          <section
            {...drawer.hold}
            className={'city-sheet' + (compact ? ' compact' : '')}
            onTouchStart={dragRoute}
            aria-label="План поездки"
          >
            <button
              className="city-fold"
              aria-expanded={!compact}
              onClick={() => setCompact(!compact)}
            >
              {compact ? 'Открыть маршрут ↑' : 'Свернуть ↓'}
            </button>
            <div className="city-endpoints">
              <div>
                <b>А</b>
                <span>
                  {geo
                    ? 'Моё местоположение'
                    : start === center
                      ? 'Центр города'
                      : 'Точка на карте'}
                </span>
                {start !== center && (
                  <button disabled={waiting} onClick={() => choose(center)}>
                    Сбросить
                  </button>
                )}
              </div>
              {options.length > 0 ? (
                <label>
                  <b>Б</b>
                  <select
                    aria-label="Площадка"
                    value={target?.name || ''}
                    onChange={(e) => setTarget(options.find((v) => v.name === e.target.value))}
                  >
                    <option value="">Выберите площадку</option>
                    {options.map((v) => (
                      <option key={v.name}>{v.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>В этом городе пока нет площадок с точными координатами.</p>
              )}
            </div>
            {options.length > 0 && (
              <>
                <div className="city-start">
                  <button
                    className="action"
                    disabled={waiting || !ready}
                    aria-pressed={picking}
                    onClick={() => {
                      setPicking(!picking);
                      setMessage('');
                    }}
                  >
                    {picking ? 'Отмена' : 'Точка на карте'}
                  </button>
                  <button
                    className="action"
                    disabled={waiting}
                    aria-describedby="city-privacy"
                    onClick={locate}
                  >
                    {waiting ? 'Ищем…' : 'Моё местоположение'}
                  </button>
                </div>
                {target && mode !== 'air' && (
                  <button
                    className="primary city-go"
                    disabled={waiting}
                    aria-describedby="city-privacy"
                    onClick={() => {
                      setPicking(false);
                      setMessage('');
                      nav.begin();
                    }}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="currentColor" d="M12 2 21 22 12 17 3 22Z" />
                    </svg>
                    В путь с GPS
                  </button>
                )}
                <p id="city-privacy">
                  С GPS стартуем от вас. Координаты получит openrouteservice при расчёте и
                  перестроении пути. Историю не сохраняем.
                </p>
                {(picking || message) && (
                  <p role="status">{picking ? 'Нажмите на карту в точке старта.' : message}</p>
                )}
              </>
            )}
            {!target && options.length > 0 && (
              <div className="venue-list">
                <h3>Музыкальные площадки</h3>
                {options.map((v) => (
                  <button
                    key={v.name}
                    onClick={() => {
                      setPicking(false);
                      setTarget(v);
                    }}
                  >
                    <Icon name="ticket" />
                    <span>{v.name}</span>
                    <Icon name="arrow" />
                  </button>
                ))}
              </div>
            )}
            {target && (
              <>
                <div className="city-modes" role="group" aria-label="Способ передвижения">
                  {modes.map(([id, label, path]) => (
                    <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d={path} />
                      </svg>
                      {label}
                    </button>
                  ))}
                </div>
                <div role="status" className="city-summary">
                  {!route ? (
                    <p>{same ? 'Вы уже у площадки' : 'Строим маршрут…'}</p>
                  ) : (
                    <>
                      <strong>
                        {lengthLabel(route.distanceM)} <span>·</span> {timeLabel(route.durationS)}
                      </strong>
                      {air ? (
                        <p>
                          {mode !== 'air' ? 'Дорожный маршрут недоступен. ' : ''}По воздуху · оценка
                          по прямой при 800 км/ч. Это не время в пути по дороге.
                        </p>
                      ) : (
                        <p>
                          {route.source === 'prebaked'
                            ? 'Сохранённый маршрут · ' + route.provider
                            : 'По дорогам · openrouteservice.org'}
                        </p>
                      )}
                    </>
                  )}
                </div>
                {route && !air && (
                  <>
                    {!reduced && (
                      <button
                        className="action city-fly"
                        disabled={!ready || waiting}
                        onClick={() => {
                          setPicking(false);
                          setFlying(true);
                        }}
                      >
                        ▷ Полёт по маршруту
                      </button>
                    )}
                    <details
                      open={matchMedia('(min-width: 800px)').matches}
                      className="city-steps"
                      onToggle={(e) => {
                        if (e.currentTarget.open && matchMedia('(max-width:799px)').matches)
                          e.currentTarget.scrollIntoView({ block: 'nearest' });
                      }}
                    >
                      <summary>Шаги маршрута · {route.steps.length}</summary>
                      <ol>
                        {route.steps.map((s, i) => (
                          <li key={i}>
                            <span>{s.text}</span>
                            <small>{lengthLabel(s.distanceM)}</small>
                          </li>
                        ))}
                      </ol>
                    </details>
                  </>
                )}
                {ready && <WalkZones key={target.name} venue={target} show={setAreas} />}
              </>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}
