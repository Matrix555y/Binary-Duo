import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import Opening from './show/Opening';
import Presentation from './show/Presentation';
import { soundtrack, type Score } from './show/player';
import Favorites from './Favorites';
import Navigator from './Navigator';
import { nearestStation, type Action } from './lib/navigator';
import Catalog from './Catalog';
import { bands, cities, GENRES } from './lib/data';
import { planTour, orderedTour } from './lib/tour';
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
import { ConcertPanel, ConcertPopup } from './Concerts';
import { upcomingConcerts, type ConcertPeriod } from './lib/concerts';

type Mode = 'catalog' | 'tour' | 'concerts';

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
  const [initial] = useState(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    const band = bands.find((b) => b.id === params.get('band'));
    const city = cities.find((c) => c.id === params.get('city'));
    return linked.ids.length
      ? { city: '', band: undefined }
      : { city: band?.cityId || city?.id || '', band };
  });
  const [genre, setGenre] = useState(initial.band?.genre || linked.genre);
  const [cityId, setCity] = useState(initial.city);
  const [region, setRegion] = useState('');
  const [mode, setMode] = useState<Mode>(linked.ids.length ? 'tour' : 'catalog');
  const tourMode = mode === 'tour';
  const concertMode = mode === 'concerts';
  const [concertPeriod, setConcertPeriod] = useState<ConcertPeriod>(14);
  const [concertNow, setConcertNow] = useState(() => Date.now());
  const [concertCity, setConcertCity] = useState('');
  const [autoDays, setAutoDays] = useState<ConcertPeriod | undefined>(() => {
    const days = Number(new URLSearchParams(location.hash.slice(1)).get('window'));
    if (linked.ids.length >= 3 && [7, 14, 30].includes(days)) return days as ConcertPeriod;
  });
  const [cityIds, setCityIds] = useState(linked.ids);
  const [globe, setGlobe] = useState<LibreMap>();
  const [score, setScore] = useState<Score>();
  const [opening, setOpening] = useState(() => {
    if (location.hash) return location.hash === '#intro';
    try {
      return sessionStorage.getItem('orbit-galaxy') !== 'seen';
    } catch {
      return true;
    }
  });
  const [cinema, setCinema] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(() => {
    if (opening) return true;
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

  const studio = useStudioPreferences();
  const [expanded, setExpanded] = useState(linked.ids.length > 0);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [cityId, region, mode]);
  useEffect(() => {
    if (!concertMode) return;
    const update = () => setConcertNow(Date.now());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [concertMode]);
  const concertListing = useMemo(
    () => (concertMode ? upcomingConcerts(concertNow, concertPeriod) : []),
    [concertMode, concertNow, concertPeriod]
  );
  const concertPopup = concertListing.find(({ city }) => city.id === concertCity);

  function openConcertCity(id: string) {
    studio.tone();
    setConcertCity(id);
  }
  const radio = useRadio(!!score),
    search = useSearch(initial.band);
  const route = useMemo(
    () => (tourMode && autoDays ? orderedTour(cityIds) : planTour(tourMode ? cityIds : [])),
    [tourMode, cityIds, autoDays]
  );
  const catalog = tourMode ? bands : search.results;

  const [navigatorOpen, setNavigatorOpen] = useState(false);
  function saveMap() {
    return () => {
      setMode(mode);
      setCity(cityId);
      setRegion(region);
      setGenre(genre);
      setCityIds(cityIds);
      setAutoDays(autoDays);
      setConcertCity('');
      setConcertPeriod(concertPeriod);
      setExpanded(expanded);
      search.restore(search.query, search.results);
      if (radio.active && radio.station) radio.play(radio.station);
      else radio.stop();
    };
  }
  function applyAction(action: Action) {
    if (action.type === 'radio') {
      if (action.command === 'stop') radio.stop();
      else if (action.command === 'resume' && radio.station) radio.play(radio.station);
      else radio.mix(action.command === 'resume' ? 'top' : action.command);
      return;
    }

    setConcertCity('');
    if (action.type === 'show_bands' || action.type === 'open_band') {
      const ids = action.type === 'show_bands' ? action.bandIds : [action.bandId];
      const list = bands.filter((b) => ids.includes(b.id));
      setMode('catalog');
      setRegion('');
      setGenre('');
      setCity(list.length === 1 ? list[0].cityId : '');
      if (list.length && list.every((b) => b.genre === list[0].genre)) setGenre(list[0].genre);
      search.restore('Подборка навигатора', list);
      return;
    }
    search.restore('', bands);
    if (action.type === 'set_genre') {
      setMode('catalog');
      setGenre(action.genre);
      setCity('');
      setRegion('');
      return;
    }
    const target = cities.find((c) => c.id === action.cityIds[0]);
    if (action.type === 'plan_tour') {
      setMode('tour');
      setCity('');
      setRegion('');
      setCityIds(action.cityIds);
      setAutoDays(concertPeriod);
      setExpanded(true);
      return;
    }
    if (action.type === 'show_concerts') {
      setMode('concerts');
      setCity('');
      setRegion('');
      setConcertNow(Date.now());
      setConcertPeriod(action.days);
      setConcertCity(target?.id || '');
      return;
    }
    if (!target) return;
    if (action.type === 'fly_to_city') selectCity(target.id);
    if (action.type === 'open_region') selectRegion(target.region);
    if (action.type === 'play_radio_near') {
      const station = nearestStation(target.id, radio.stations);
      if (station) {
        setMode('catalog');
        setCity('');
        setRegion('');
        radio.play(station);
        setRevealStation({ ...station });
      }
    }
  }
  function openStations(ids?: string[]) {
    setStationGroup(ids ? new Set(ids) : undefined);
    setDialog('stations');
  }
  function playFromList(station: Station) {
    radio.play(station);
    if (mode === 'catalog') setRevealStation({ ...station });
  }
  function toggleTourCity(id: string) {
    setAutoDays(undefined);
    setCityIds((ids) => (ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id]));
  }
  function selectCity(id: string) {
    if (initial.band && search.query === initial.band.name) {
      search.restore('', bands);
      setGenre('');
    }
    if (id) {
      studio.tone();
      search.cancelRefinement();
    }

    setCity(id);
    setRegion('');
    setMode('catalog');
  }
  const [regionPoint, setRegionPoint] = useState<{ lat: number; lon: number }>();
  function selectRegion(name: string, point?: { lat: number; lon: number }) {
    setRegionPoint(point);
    studio.tone();
    search.cancelRefinement();

    setRegion(name);
    setCity('');
    setMode('catalog');
  }
  function chooseGenre(id: string) {
    studio.tone();

    setGenre(id);
  }
  function changeMode(next: Mode) {
    if (next === mode) return;

    setCity('');
    setRegion('');
    setConcertCity('');
    if (next === 'concerts') setConcertNow(Date.now());
    setMode(next);
  }
  function dismissIntro() {
    setIntroDismissed(true);
    try {
      sessionStorage.setItem('orbit-intro-dismissed', 'true');
    } catch {
      /* The preference still applies while the page is open. */
    }
  }
  function present(silent = false) {
    if (!globe || score) return;
    search.cancelRefinement();
    radio.stop();
    setNavigatorOpen(false);
    setConcertCity('');
    setDialog(null);
    dismissIntro();
    setScore(soundtrack(studio.audioContext, silent));
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (concertPopup || score || opening) return;
      if (
        event.code === 'KeyP' &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !dialog &&
        event.target instanceof Element &&
        !event.target.closest('input,textarea,select,[contenteditable],dialog')
      ) {
        event.preventDefault();
        present();
        return;
      }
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
  });
  useEffect(() => {
    if (!secret) return;
    const timer = setTimeout(() => setSecret(false), 3500);
    return () => clearTimeout(timer);
  }, [secret]);
  const commands = [
    { label: 'Спросить навигатора…', action: () => setNavigatorOpen(true) },
    ...cities.map((city) => ({
      label: city.name,
      hint: 'Город',
      action: () => {
        setGenre('');
        search.submit('');
        selectCity(city.id);
      },
    })),
    ...(globe
      ? [
          { label: 'Смотреть презентацию', action: () => present() },
          { label: 'Презентация без звука', action: () => present(true) },
        ]
      : []),
    { label: 'Открыть план тура', action: () => changeMode('tour') },
    { label: 'Открыть афишу концертов', action: () => changeMode('concerts') },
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
      {opening && (
        <Opening
          ready={!!globe}
          unlock={() => {
            try {
              void studio
                .audioContext()
                .resume()
                .catch(() => {});
            } catch {
              /* Silent fallback */
            }
          }}
          done={(play) => {
            setOpening(false);
            try {
              sessionStorage.setItem('orbit-galaxy', 'seen');
            } catch {
              /* Storage is optional */
            }
            dismissIntro();
            if (play) {
              setCinema(true);
              present();
            }
          }}
        />
      )}
      {!opening && (
        <div key={score ? 'flight' : 'atlas'} className="orbit-curtain" aria-hidden="true" />
      )}
      <MapHero
        showIntro={!introDismissed && !cityId && !region && mode === 'catalog'}
        present={globe ? present : undefined}
        onSkip={dismissIntro}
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
            onReady={setGlobe}
            showing={!!score}
            onRegion={selectRegion}
            onCity={(id) => (tourMode && id ? toggleTourCity(id) : selectCity(id))}
            planning={tourMode}
            concertMode={concertMode}
            concertCities={concertListing}
            onConcertCity={openConcertCity}
            onStation={radio.play}
            onStationGroup={openStations}
            onOpenStations={() => openStations()}
            playingStation={radio.playing ? radio.station : undefined}
            revealStation={revealStation}
          />
        </Suspense>
        {score && globe && (
          <Presentation
            map={globe}
            score={score}
            cinema={cinema}
            done={() => {
              setScore(undefined);
              setCinema(false);
            }}
          />
        )}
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
            {globe && (
              <button
                className="action icon-button"
                title="Презентация (P)"
                aria-label="Презентация"
                onClick={() => present()}
              >
                <Icon name="play" />
              </button>
            )}
            <Favorites />
            <button
              className="action nav-launch"
              aria-label="Навигатор"
              aria-expanded={navigatorOpen}
              onClick={() => setNavigatorOpen(!navigatorOpen)}
            >
              <Icon name="orbit" />
              <span>Навигатор</span>
            </button>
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
        {!concertMode && (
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
        )}
      </header>
      <aside
        aria-label="Каталог, афиша и план тура"
        ref={panel}
        className={expanded ? 'expanded' : ''}
      >
        <button
          className="sheet-toggle"
          aria-label={expanded ? 'Свернуть панель' : 'Развернуть панель'}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <i />
        </button>
        <div className="modes" role="group" aria-label="Режим карты">
          <button aria-pressed={mode === 'catalog'} onClick={() => changeMode('catalog')}>
            <Icon name="record" /> Каталог
          </button>
          <button aria-pressed={concertMode} onClick={() => changeMode('concerts')}>
            <Icon name="calendar" /> Афиша
          </button>
          <button aria-pressed={tourMode} onClick={() => changeMode('tour')}>
            <Icon name="route" /> План тура
          </button>
        </div>
        {concertMode ? (
          <ConcertPanel
            listing={concertListing}
            period={concertPeriod}
            changePeriod={setConcertPeriod}
            openCity={openConcertCity}
          />
        ) : tourMode ? (
          <TourPanel
            ids={cityIds}
            genre={genre}
            route={route}
            toggle={toggleTourCity}
            autoDays={autoDays}
            choose={(ids, style, days) => {
              setCityIds(ids);
              setGenre(style);
              setAutoDays(days);
              setExpanded(true);
            }}
            clear={() => {
              setCityIds([]);
              setAutoDays(undefined);
            }}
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
              regionPoint={regionPoint}
              canPlay={radio.stations.length > 0}
              playNearby={(id) => {
                const station = nearestStation(id, radio.stations);
                if (station) radio.play(station);
              }}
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
      {navigatorOpen && (
        <Navigator
          context={{
            cityId,
            regionId: region,
            genre,
            tourCityIds: cityIds,
            concertDays: concertPeriod,
          }}
          radio={radio}
          apply={applyAction}
          snapshot={saveMap}
          close={() => setNavigatorOpen(false)}
        />
      )}
      <RadioBar radio={radio} openStations={() => openStations()} />
      {concertPopup && <ConcertPopup listing={concertPopup} close={() => setConcertCity('')} />}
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
