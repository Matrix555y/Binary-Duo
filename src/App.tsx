import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Catalog from './Catalog';
import { bands, byCity, GENRES } from './lib/data';
import { planTour } from './lib/tour';
import { useRadio } from './useRadio';
import SearchBox from './SearchBox';
import { useSearch } from './useSearch';
import RadioBar from './RadioBar';
import Icon from './Icon';
import MapHero from './MapHero';
import logo from './assets/favicon.svg?inline';
import TourPanel from './TourPanel';

const Globe = lazy(() =>
  import('./Globe').catch(() => ({
    default: () => (
      <div className="map-stage">
        <p className="map-notice">
          Карта не загрузилась. Выберите город в каталоге.{' '}
          <button className="action" onClick={() => location.reload()}>
            Повторить
          </button>
        </p>
      </div>
    ),
  }))
);
export default function App() {
  const [genre, setGenre] = useState('');
  const [cityId, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [tourMode, setTourMode] = useState(false);
  const [cityIds, setCityIds] = useState<string[]>([]);
  const [guide, setGuide] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [cityId, region, tourMode]);
  const radio = useRadio(),
    search = useSearch();
  const route = useMemo(() => planTour(tourMode ? cityIds : []), [tourMode, cityIds]);
  const catalog = tourMode ? bands : search.results;

  function selectCity(id: string) {
    setGuide([]);
    setCity(id);
    setRegion('');
    setTourMode(false);
  }
  function selectRegion(name: string) {
    setGuide([]);
    setRegion(name);
    setCity('');
    setTourMode(false);
  }
  function chooseGenre(id: string) {
    setGuide([]);
    setGenre(id);
  }
  function changeMode(tour: boolean) {
    setGuide([]);
    setCity('');
    setRegion('');
    setTourMode(tour);
  }
  function excursion() {
    if (guide.length) {
      setGuide([]);
      return;
    }
    const stops = byCity(search.results, genre).map((x) => x.city.id);
    // Две опорные точки демо открывают экскурсию, если подходят под фильтр.
    const order = [...new Set(['kaliningrad', 'yakutsk', ...stops])].filter((id) =>
      stops.includes(id)
    );
    if (!order.length) return;
    setTourMode(false);
    setRegion('');
    setCity(order[0]);
    setGuide(order);
  }
  useEffect(() => {
    if (!guide.length) return;
    const timer = setTimeout(() => {
      const rest = guide.slice(1);
      if (rest.length) setCity(rest[0]);
      setGuide(rest);
    }, 5000);
    return () => clearTimeout(timer);
  }, [guide]);
  return (
    <>
      <MapHero focused={!!(cityId || region || route.stops.length)} onGuide={excursion} guiding={!!guide.length} canGuide={!!guide.length || !!byCity(search.results, genre).length}>
      <Suspense
        fallback={
          <div className="map-stage">
            <p className="map-notice">Загружаем глобус…</p>
          </div>
        }
      >
        <Globe
          bands={catalog}
          genre={genre}
          stations={radio.stations}
          focus={cityId}
          region={region}
          route={route}
          onInteract={() => {
            if (guide.length) setGuide([]);
          }}
          onRegion={selectRegion}
          onCity={selectCity}
          onStation={radio.play}
        />
      </Suspense>
      </MapHero>
      <header>
        <div className="masthead">
          <a className="brand" href="#" onClick={(event) => {
            event.preventDefault();
            chooseGenre('');
            selectCity('');
            search.submit('');
          }} aria-label="Звукорбита — обзор">
            <img src={logo} width="36" height="36" alt="" />
            <strong>Звукорбита<span>.</span></strong>
          </a>
          <div className="toolbar">
            <button type="button" className="action" onClick={()=>{changeMode(false);requestAnimationFrame(()=>panel.current?.querySelector('input')?.focus());}}>
              <Icon name="search"/><span>Поиск</span>
            </button>
          </div>
        </div>
        <nav aria-label="Фильтр по жанру">
          <button aria-pressed={!genre} onClick={() => chooseGenre('')}>
            Все жанры
          </button>
          {Object.entries(GENRES).map(([id, [name, color]]) => (
            <button
              key={id}
              aria-pressed={genre === id}
              style={{ '--c': color } as React.CSSProperties}
              onClick={() => chooseGenre(id)}
            >
              {name}
            </button>
          ))}
        </nav>
      </header>
      <aside aria-label="Каталог и план тура" ref={panel} className={expanded ? 'expanded' : ''}>
        <button
          className="sheet-toggle"
          aria-label={expanded ? 'Свернуть панель' : 'Развернуть панель'}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <i />
        </button>
        <div className="modes" aria-label="Режим каталога">
          <button aria-pressed={!tourMode} onClick={() => changeMode(false)}>
            <Icon name="record"/> Каталог
          </button>
          <button aria-pressed={tourMode} onClick={() => changeMode(true)}>
            <Icon name="route"/> План тура
          </button>
        </div>
        {tourMode ? (
          <TourPanel
            ids={cityIds}
            genre={genre}
            route={route}
            toggle={(id) =>
              setCityIds((ids) => (ids.includes(id) ? ids.filter((k) => k !== id) : [...ids, id]))
            }
          />
        ) : (
          <>
            {!cityId && !region && (
              <SearchBox
                active={search.query}
                status={search.status}
                submit={(q) => {
                  selectCity('');
                  search.submit(q);
                }}
              />
            )}
            <Catalog
              catalog={catalog}
              genre={genre}
              cityId={cityId}
              region={region}
              selectCity={selectCity}
              selectRegion={selectRegion}
              clear={() => selectCity('')}
            />
          </>
        )}
      </aside>
      <RadioBar radio={radio} />
    </>
  );
}
