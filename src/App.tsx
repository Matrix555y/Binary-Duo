import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Catalog from './Catalog';
import { bands, byCity, cities, GENRES } from './lib/data';
import { planTour } from './lib/tour';
import { useRadio } from './useRadio';
import SearchBox from './SearchBox';
import { useSearch } from './useSearch';
import RadioBar from './RadioBar';
import { stationCountry, type Station } from './lib/radio';
import Icon from './Icon';
import ControlsDialog, { type DialogMode } from './ControlsDialog';
import { useStudioPreferences } from './useStudioPreferences';
import MapHero from './MapHero';
import logo from './assets/favicon.svg?inline';
import TourPanel from './TourPanel';
import { readTourLink } from './lib/tourLink';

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
  const [linked] = useState(() => readTourLink(location.hash));
  const [genre, setGenre] = useState(linked.genre);
  const [cityId, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [tourMode, setTourMode] = useState(linked.ids.length > 0);
  const [cityIds, setCityIds] = useState(linked.ids);
  const [guide, setGuide] = useState<string[]>([]);
  const [introDismissed, setIntroDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('orbit-intro-dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [stationGroup, setStationGroup] = useState<Set<string>>();
  const [revealStation, setRevealStation] = useState<Station>();
  const [secret, setSecret] = useState(false);
  const [guideTotal, setGuideTotal] = useState(0);
  const studio = useStudioPreferences();
  const [expanded, setExpanded] = useState(linked.ids.length > 0);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [cityId, region, tourMode]);
  const radio = useRadio(),
    search = useSearch();
  const route = useMemo(() => planTour(tourMode ? cityIds : []), [tourMode, cityIds]);
  const catalog = tourMode ? bands : search.results;

  function openStations(ids?: string[]) {
    setStationGroup(ids ? new Set(ids) : undefined);
    setDialog('stations');
  }
  function playFromList(station: Station) {
    setGuide([]);
    radio.play(station);
    if (!tourMode) setRevealStation({ ...station });
  }
  function toggleTourCity(id: string) {
    setCityIds((ids) => (ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id]));
  }
  function selectCity(id: string) {
    if (id) {
      studio.tone();
      search.cancelRefinement();
    }
    setGuide([]);
    setCity(id);
    setRegion('');
    setTourMode(false);
  }
  function selectRegion(name: string) {
    studio.tone();
    search.cancelRefinement();
    setGuide([]);
    setRegion(name);
    setCity('');
    setTourMode(false);
  }
  function chooseGenre(id: string) {
    studio.tone();
    setGuide([]);
    setGenre(id);
  }
  function changeMode(tour: boolean) {
    setGuide([]);
    setCity('');
    setRegion('');
    setTourMode(tour);
  }
  function dismissIntro() {
    setIntroDismissed(true);
    try {
      sessionStorage.setItem('orbit-intro-dismissed', 'true');
    } catch {
      /* The preference still applies while the page is open. */
    }
  }
  function startExcursion() {
    const stops = byCity(search.results, genre).map((x) => x.city.id);
    // Две опорные точки демо открывают экскурсию, если подходят под фильтр.
    const order = [...new Set(['kaliningrad', 'yakutsk', ...stops])].filter((id) =>
      stops.includes(id)
    );
    if (!order.length) return;
    dismissIntro();
    setTourMode(false);
    setRegion('');
    setCity(order[0]);
    setGuideTotal(order.length);
    setGuide(order);
  }
  const advanceExcursion = useCallback(() => {
    const rest = guide.slice(1);
    if (rest.length) setCity(rest[0]);
    setGuide(rest);
  }, [guide]);

  useEffect(() => {
    if (!guide.length) return;
    const timer = setTimeout(advanceExcursion, 5000);
    return () => clearTimeout(timer);
  }, [guide.length, advanceExcursion]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key === 'Escape' && !dialog && guide.length) setGuide([]);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!event.repeat) setDialog((current) => (current === 'commands' ? null : 'commands'));
      }
      if (
        event.key === '?' &&
        !event.metaKey &&
        !event.ctrlKey &&
        event.target instanceof Element &&
        !event.target.closest('input, textarea, select, [contenteditable], dialog')
      )
        setDialog('help');
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [dialog, guide.length]);
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(false), 3500);
    return () => clearTimeout(timer);
  }, [secret]);
  const commands = [
    ...cities.map((city) => ({
      label: city.name,
      hint: 'Город',
      action: () => {
        setGenre('');
        search.submit('');
        selectCity(city.id);
      },
    })),
    { label: 'Запустить экскурсию', action: startExcursion },
    { label: 'Открыть план тура', action: () => changeMode(true) },
    { label: 'Выбрать радиостанцию', action: () => openStations() },
    {
      label: radio.active ? 'Остановить радио' : 'Включить радио',
      action: radio.active ? radio.stop : radio.next,
    },
    {
      label: studio.light ? 'Включить тёмную тему' : 'Включить светлую тему',
      action: studio.toggleTheme,
    },
    { label: 'Помощь по карте', action: () => setDialog('help') },
  ];
  return (
    <>
      <MapHero
        showIntro={!introDismissed && !cityId && !region && !tourMode}
        onGuide={startExcursion}
        onSkip={dismissIntro}
        onAdvance={advanceExcursion}
        onExit={() => setGuide([])}
        canGuide={!!byCity(search.results, genre).length}
        guideProgress={
          guide.length ? { current: guideTotal - guide.length + 1, total: guideTotal } : undefined
        }
        secret={secret}
      >
        <Suspense
          fallback={
            <div className="map-stage">
              <p className="map-notice loading" role="status">
                Загружаем глобус…
              </p>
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
            onCity={(id) => (tourMode && id ? toggleTourCity(id) : selectCity(id))}
            planning={tourMode}
            onStation={radio.play}
            onStationGroup={openStations}
            onOpenStations={() => openStations()}
            playingStation={radio.playing ? radio.station : undefined}
            revealStation={revealStation}
          />
        </Suspense>
      </MapHero>
      <header>
        <div className="masthead">
          <a
            className="brand"
            href="#"
            onClick={(event) => {
              event.preventDefault();
              chooseGenre('');
              selectCity('');
              search.submit('');
            }}
            aria-label="Звукорбита — обзор"
          >
            <img src={logo} width="36" height="36" alt="" />
            <strong>
              Звукорбита<span>.</span>
            </strong>
          </a>
          <div className="toolbar">
            <button
              className="action"
              onClick={() => setDialog('commands')}
              aria-label="Быстрые команды"
              title="Быстрые команды (Ctrl или Cmd + K)"
            >
              <Icon name="search" />
              <span>Команды</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              className="action icon-button"
              aria-label={studio.light ? 'Тёмная тема' : 'Светлая тема'}
              title="Цветовая тема"
              onClick={studio.toggleTheme}
            >
              <Icon name={studio.light ? 'moon' : 'sun'} />
            </button>
            <button
              className="action icon-button"
              aria-label="Звуки интерфейса"
              title="Звуки интерфейса"
              aria-pressed={studio.sound}
              onClick={studio.toggleSound}
            >
              <Icon name={studio.sound ? 'sound' : 'mute'} />
            </button>
            <button
              className="action icon-button help-button"
              aria-label="Помощь"
              title="Помощь (?)"
              onClick={() => setDialog('help')}
            >
              ?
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
            <Icon name="record" /> Каталог
          </button>
          <button aria-pressed={tourMode} onClick={() => changeMode(true)}>
            <Icon name="route" /> План тура
          </button>
        </div>
        {tourMode ? (
          <TourPanel
            ids={cityIds}
            genre={genre}
            route={route}
            toggle={toggleTourCity}
            clear={() => setCityIds([])}
          />
        ) : (
          <>
            {!cityId && !region && (
              <SearchBox
                active={search.query}
                submit={(q) => {
                  selectCity('');
                  search.submit(q);
                }}
              />
            )}
            <Catalog
              catalog={catalog}
              query={search.query}
              clearGenre={() => chooseGenre('')}
              clearQuery={() => search.submit('')}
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
      <RadioBar radio={radio} openStations={() => openStations()} />
      {dialog && (
        <ControlsDialog
          key={dialog}
          mode={dialog}
          stationCatalog={
            dialog === 'stations'
              ? {
                  grouped: !!stationGroup,
                  showAll: () => setStationGroup(undefined),
                  count: radio.stations.length,
                  countries: radio.countryCount,
                  source: radio.catalog,
                  updated: radio.updated,
                  refresh: radio.refresh,
                }
              : undefined
          }
          close={() => setDialog(null)}
          commands={
            dialog === 'stations'
              ? radio.stations
                  .filter((s) => !stationGroup || stationGroup.has(s.stationuuid))
                  .map((s) => ({
                    key: s.stationuuid,
                    label: s.name.trim(),
                    hint: stationCountry(s.countrycode),
                    action: () => playFromList(s),
                  }))
              : commands
          }
          egg={() => {
            setSecret(true);
            studio.tone(studio.sound, true);
          }}
        />
      )}
    </>
  );
}
