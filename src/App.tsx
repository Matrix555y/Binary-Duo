import { useShows } from './useShows';
import { swipe } from './touch';
import { Tools, useDrawer } from './Drawers';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import { watchIdle } from './visualizer/idle';
import type { Profile } from './city/routing.mjs';
import { ArtistShelf } from './ArtistShelf';
import { SceneFilters, initialFilters, matches } from './SceneFilters';
import { byCity, type Band } from './lib/data';
import { venues, venueOf, type Destination } from './city/venues';
import Opening from './show/Opening';
import Defense from './show/Defense';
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
import RadioHome, { dockSwipe, Sections, TuneLogo, currentPage, type Page } from './RadioHome';
import TourPanel from './TourPanel';
import { readTourLink } from './lib/tourLink';
import { ConcertPanel, ConcertPopup } from './Concerts';
import { upcomingConcerts, type ConcertCity, type ConcertPeriod } from './lib/concerts';

type Mode = 'catalog' | 'tour' | 'concerts';

const CityMap = lazy(() =>
  import('./city/CityMap').catch(() => ({
    default: ({ close }: { close: () => void }) => (
      <dialog className="dialog" open>
        Не удалось загрузить карту города.{' '}
        <button className="action" onClick={close}>
          Назад
        </button>
      </dialog>
    ),
  }))
);
const Space = lazy(() => import('./visualizer/Overlay'));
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
  const lastRoute = useRef<Destination>();
  const travelMode = useRef<Profile>('foot-walking');
  const [destination, setDestination] = useState<Destination>();
  const [page, setPage] = useState(currentPage);
  const home = ['home', 'radio', 'favorites', 'profile'].includes(page);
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
  const [mode, setMode] = useState<Mode>(
    linked.ids.length ? 'tour' : page === 'concerts' ? 'concerts' : 'catalog'
  );
  const tourMode = mode === 'tour';
  const concertMode = mode === 'concerts';
  const [longRange, setLongRange] = useState(true);
  const [eventFilter, setFilterText] = useState('');
  const [exactArtist, setExactArtist] = useState(false);
  function setEventFilter(value: string, exact = false) {
    setFilterText(value);
    setExactArtist(exact && !!value);
  }
  const [concertPeriod, setConcertPeriod] = useState<ConcertPeriod>(14);
  const [concertNow, setConcertNow] = useState(() => Date.now());
  const [concertCity, setConcertCity] = useState<string | ConcertCity>('');
  const [autoDays, setAutoDays] = useState<ConcertPeriod | undefined>(() => {
    const days = Number(new URLSearchParams(location.hash.slice(1)).get('window'));
    if (linked.ids.length >= 3 && [7, 14, 30].includes(days)) return days as ConcertPeriod;
  });
  const [cityIds, setCityIds] = useState(linked.ids);
  const [globe, setGlobe] = useState<LibreMap>();
  const [score, setScore] = useState<Score>();
  const [defense, setDefense] = useState(false);
  const [invite, setInvite] = useState(false);
  const showing = !!score || defense;
  const [opening, setOpening] = useState(!location.hash || location.hash === '#intro');
  const [cinema, setCinema] = useState(false);
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [stationGroup, setStationGroup] = useState<Set<string>>();
  const [revealStation, setRevealStation] = useState<Station>();
  const [secret, setSecret] = useState(false);

  const studio = useStudioPreferences();
  const [sheet, setSheet] = useState<'small' | 'middle' | 'expanded'>(
    linked.ids.length || initial.city ? 'expanded' : 'middle'
  );
  const drawer = useDrawer('каталог');
  const dragSheet = swipe({
    down: () => setSheet('small'),
    up: sheet === 'expanded' ? undefined : () => setSheet('expanded'),
  });
  const [artistId, setArtistId] = useState(initial.band?.id ?? '');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
  }, [cityId, region, mode, artistId]);
  useEffect(() => {
    if (!concertMode && !tourMode && page !== 'radio' && page !== 'home') return;
    const update = () => setConcertNow(Date.now());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [concertMode, tourMode, page]);
  const shows = useShows(concertMode || tourMode || page === 'radio' || page === 'home');
  const concertListing = useMemo(
    () =>
      concertMode || tourMode || page === 'radio' || page === 'home'
        ? upcomingConcerts(
            concertNow,
            concertMode && longRange ? 'all' : page === 'radio' ? 14 : concertPeriod,
            concertMode ? eventFilter : '',
            shows.source,
            concertMode && exactArtist
          )
        : [],
    [
      concertMode,
      tourMode,
      concertNow,
      concertPeriod,
      page,
      eventFilter,
      shows.source,
      longRange,
      exactArtist,
    ]
  );
  const concertPopup =
    typeof concertCity === 'string'
      ? concertListing.find(({ city }) => city.id === concertCity)
      : concertCity;
  const concertLinks = { source: shows.source, openConcert: setConcertCity };

  function openConcertCity(id: string) {
    studio.tone();
    setConcertCity(id);
  }
  const radio = useRadio(showing, studio.audioContext),
    search = useSearch(initial.band);
  const route = useMemo(
    () => (tourMode && autoDays ? orderedTour(cityIds) : planTour(tourMode ? cityIds : [])),
    [tourMode, cityIds, autoDays]
  );
  const [filters, setFilters] = useState(initialFilters);
  const catalog = useMemo(
    () => (tourMode ? bands : search.results.filter((b) => matches(b, filters))),
    [tourMode, search.results, filters]
  );
  const ranked = byCity(catalog, genre);
  const artists =
    cityId || region
      ? ranked
          .filter((x) => (cityId ? x.city.id === cityId : x.city.region === region))
          .flatMap((x) => x.bands)
      : ranked.map((x) => x.bands[0]);
  const selected = artists.find((b) => b.id === artistId);
  function openBand(b: Band) {
    if (home) {
      search.restore('', bands);
      setFilters(initialFilters);
      setGenre('');
    }
    selectCity(b.cityId);
    setArtistId(b.id);
  }

  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [space, setSpace] = useState<false | 'manual' | 'idle'>(false);
  const [disabled, disable] = useState(() => {
    try {
      return localStorage.getItem('orbit-space') === 'off';
    } catch {
      return false;
    }
  });
  function toggleSpace() {
    try {
      localStorage.setItem('orbit-space', disabled ? 'on' : 'off');
    } catch {
      /* optional */
    }
    disable(!disabled);
  }
  function navigate(next: Page) {
    if (next !== currentPage()) history.pushState({ page: next }, '', '#' + next);
    setPage(next);
  }
  function visit(next: Page) {
    drawer.pin();
    if (next === 'streets') {
      const city =
        cities.find((c) => c.id === cityId) ||
        cities.find((c) => c.id === 'kaliningrad' && venues.some((v) => v.cityId === c.id)) ||
        cities.find((c) => venues.some((v) => v.cityId === c.id));
      if (city) setDestination({ city });
      return;
    }
    setArtistId('');
    navigate(next);
    setConcertCity('');
    setSheet('middle');
    setMode(next === 'concerts' ? 'concerts' : 'catalog');
    setCity('');
    setRegion('');
    setConcertNow(Date.now());
  }
  useEffect(() => {
    function back() {
      if (
        !location.hash ||
        /^#(home|map|music|radio|concerts|profile|favorites)$/.test(location.hash)
      ) {
        setOpening(false);
        visit(currentPage());
      }
    }
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  const blocked = !!(
    destination ||
    page === 'profile' ||
    page === 'favorites' ||
    showing ||
    opening ||
    concertPopup ||
    navigatorOpen ||
    dialog
  );
  useEffect(() => {
    if (space || blocked || disabled) return;
    return watchIdle(
      () => setSpace('idle'),
      () => matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }, [space, blocked, disabled]);
  function saveMap() {
    return () => {
      navigate(page);
      setMode(mode);
      setCity(cityId);
      setRegion(region);
      setGenre(genre);
      setCityIds(cityIds);
      setAutoDays(autoDays);
      setConcertCity('');
      setConcertPeriod(concertPeriod);
      setSheet(sheet);
      search.restore(search.query, search.results);
      if (radio.active && radio.station) radio.play(radio.station);
      else radio.stop();
    };
  }
  function applyAction(action: Action) {
    drawer.pin();
    if (['show_bands', 'open_band'].includes(action.type)) {
      setArtistId('');
      setFilters(initialFilters);
    }
    if (action.type === 'set_travel_mode') {
      travelMode.current = action.profile;
      if (lastRoute.current) setDestination(lastRoute.current);
      return;
    }
    if (action.type === 'route_to') {
      const city = cities.find((c) => c.id === action.cityId);
      if (!city) return;
      const venue = action.venue ? venueOf(city, action.venue) : undefined;
      if (action.venue && !venue) return;
      if (action.profile) travelMode.current = action.profile;
      lastRoute.current = { city, venue };
      setDestination(lastRoute.current);
      return;
    }
    if (action.type === 'radio') {
      if (action.command === 'stop') radio.stop();
      else if (action.command === 'resume' && radio.station) radio.play(radio.station);
      else radio.mix(action.command === 'resume' ? 'top' : action.command);
      return;
    }

    if (action.type !== 'play_radio_near' || !home)
      navigate(
        action.type === 'show_concerts'
          ? 'concerts'
          : action.type === 'show_bands' || action.type === 'open_band'
            ? 'music'
            : 'map'
      );
    setConcertCity('');
    if (action.type === 'show_bands' || action.type === 'open_band') {
      const ids = action.type === 'show_bands' ? action.bandIds : [action.bandId];
      const list = bands.filter((b) => ids.includes(b.id));
      setMode('catalog');
      setRegion('');
      setGenre('');
      setCity(list.length === 1 ? list[0].cityId : '');
      if (list.length && list.every((b) => b.genre === list[0].genre)) setGenre(list[0].genre);
      search.restore('Подборка ИИ-помощника', list);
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
      setSheet('expanded');
      return;
    }
    if (action.type === 'show_concerts') {
      setMode('concerts');
      setCity('');
      setRegion('');
      setConcertNow(Date.now());
      setLongRange(false);
      setEventFilter('');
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
  useEffect(() => {
    if (
      !home &&
      radio.playing &&
      radio.station &&
      !concertMode &&
      !tourMode &&
      !cityId &&
      !region
    ) {
      setRevealStation(radio.station);
    }
  }, [radio.station, radio.playing, home]);
  function openStations(ids?: string[]) {
    setStationGroup(ids ? new Set(ids) : undefined);
    setDialog('stations');
  }
  function playFromList(station: Station) {
    radio.play(station);
    if (mode === 'catalog' && !home) setRevealStation({ ...station });
  }
  function toggleTourCity(id: string) {
    setAutoDays(undefined);
    setCityIds((ids) => (ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id]));
  }
  function selectCity(id: string) {
    drawer.pin();
    setArtistId('');
    if (home) navigate('map');
    if (initial.band && search.query === initial.band.name) {
      search.restore('', bands);
      setGenre('');
    }
    if (id) {
      studio.tone();
      search.cancelRefinement();
    }

    setSheet(id ? 'expanded' : 'middle');
    setCity(id);
    setRegion('');
    setMode('catalog');
  }
  const [regionPoint, setRegionPoint] = useState<{ lat: number; lon: number }>();
  function selectRegion(name: string, point?: { lat: number; lon: number }) {
    drawer.pin();
    setArtistId('');
    setRegionPoint(point);
    studio.tone();
    search.cancelRefinement();

    setSheet('expanded');
    setRegion(name);
    setCity('');
    setMode('catalog');
  }
  function chooseGenre(id: string) {
    drawer.pin();
    setArtistId('');
    studio.tone();

    setSheet((current) => (current === 'small' ? 'middle' : current));
    setGenre(id);
  }
  function changeMode(next: Mode) {
    drawer.pin();
    setArtistId('');
    navigate(next === 'concerts' ? 'concerts' : next === 'catalog' ? 'music' : 'map');
    setSheet('expanded');
    if (next === mode) return;

    setCity('');
    setRegion('');
    setConcertCity('');
    if (next === 'concerts') setConcertNow(Date.now());
    setMode(next);
  }
  function explain() {
    if (score) return;
    radio.stop();
    setInvite(false);
    setDialog(null);
    setNavigatorOpen(false);
    setDefense(true);
  }
  function present(silent = false) {
    if (score) return;
    setDefense(false);
    setInvite(false);
    search.cancelRefinement();
    radio.stop();
    setNavigatorOpen(false);
    setConcertCity('');
    setDialog(null);
    setScore(soundtrack(studio.audioContext, silent));
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (destination || concertPopup || showing || opening || space) return;
      if (
        !blocked &&
        event.code === 'KeyV' &&
        !event.repeat &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !document.querySelector(
          'dialog[open],input:focus,textarea:focus,select:focus,[contenteditable]:focus'
        )
      ) {
        event.preventDefault();
        setSpace('manual');
        return;
      }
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
    { label: 'Космос', hint: 'V', action: () => setSpace('manual') },
    { label: 'Спросить ИИ-помощника…', action: () => setNavigatorOpen(true) },
    ...cities.map((city) => ({
      label: city.name,
      hint: 'Город',
      action: () => {
        setGenre('');
        search.submit('');
        selectCity(city.id);
      },
    })),
    { label: 'Смотреть презентацию', action: () => present() },
    { label: 'Презентация без звука', action: () => present(true) },
    { label: 'Как это реализовано', action: explain },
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
      {space && (
        <Suspense fallback={null}>
          <Space
            radio={radio}
            context={studio.audioContext}
            accent={genre ? GENRES[genre as keyof typeof GENRES][1] : '#b89aff'}
            close={() => setSpace(false)}
          />
        </Suspense>
      )}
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
          done={(next, silent) => {
            setOpening(false);
            if (next === 'defense') explain();
            if (next === 'film') {
              setCinema(true);
              present(silent);
            }
          }}
        />
      )}
      {!opening && (
        <div key={showing ? 'flight' : 'atlas'} className="orbit-curtain" aria-hidden="true" />
      )}
      {home && !opening && !showing && (
        <RadioHome
          page={page}
          find={(q, g) => {
            visit('music');
            setFilters(initialFilters);
            chooseGenre(g);
            search.submit(q);
          }}
          openBand={openBand}
          go={visit}
          radio={radio}
          studio={studio}
          listing={concertListing}
          openCity={openConcertCity}
          openStations={() => openStations()}
          openSpace={() => setSpace('manual')}
          openHelp={() => setDialog('help')}
          openNavigator={() => setNavigatorOpen(true)}
          show={() => present()}
          explain={explain}
          paused={!!space || !!dialog || !!concertPopup}
          toggleSpace={toggleSpace}
          disabled={disabled}
        />
      )}
      <MapHero secret={secret}>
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
            showing={showing}
            paused={!!space || !!destination || (home && !showing)}
            rhythm={radio.rhythm}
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
        {!home && !showing && !opening && (
          <>
            {mode === 'catalog' && artists.length > 0 && (
              <ArtistShelf
                items={artists}
                open={openBand}
                title={cityId || region ? 'Группы на карте' : 'Сцены городов'}
              />
            )}
            {(tourMode || concertMode) && concertListing.length > 0 && (
              <div className="event-strip">
                {[...concertListing]
                  .sort((a, b) => a.events[0].startsAt.localeCompare(b.events[0].startsAt))
                  .slice(0, 4)
                  .map(({ city, events }) => (
                    <button
                      key={city.id}
                      onClick={() => openConcertCity(city.id)}
                      aria-label={'Концерты · ' + city.name}
                    >
                      <time>
                        {events[0].date.slice(-2)}{' '}
                        {new Date(events[0].date).toLocaleDateString('ru', {
                          month: 'short',
                          timeZone: 'UTC',
                        })}
                      </time>
                      <b>{city.name}</b>
                      <small>{events[0].title}</small>
                    </button>
                  ))}
              </div>
            )}
          </>
        )}
        {score && (
          <Presentation
            map={globe}
            score={score}
            cameraMode={studio.camera}
            cinema={cinema}
            done={(completed) => {
              setInvite(completed);
              setScore(undefined);
              setCinema(false);
            }}
          />
        )}
        {defense && (
          <Defense
            map={globe}
            close={() => setDefense(false)}
            replay={() => {
              setCinema(true);
              present();
            }}
            openMap={() => {
              setDefense(false);
              visit('music');
            }}
          />
        )}
      </MapHero>
      {invite && !blocked && (
        <div className="film-invite">
          <button onClick={explain}>
            Как это реализовано <Icon name="arrow" />
          </button>
          <button aria-label="Скрыть предложение" onClick={() => setInvite(false)}>
            <Icon name="close" />
          </button>
        </div>
      )}
      <header data-page={page}>
        <div className="masthead">
          <a
            className="brand"
            href="#"
            onClick={(event) => {
              event.preventDefault();
              visit('home');
            }}
            aria-label="Звукорбита — обзор"
          >
            <TuneLogo />
            <strong>
              Звукорбита<span>.</span>
            </strong>
          </a>
          <Sections page={tourMode ? 'concerts' : page} go={visit} />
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
              aria-label="ИИ-помощник"
              aria-expanded={navigatorOpen}
              onClick={() => setNavigatorOpen(!navigatorOpen)}
            >
              <b aria-hidden="true">✦</b>
              <span>ИИ-помощник</span>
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
            <Tools>
              <button onClick={() => setSpace('manual')}>
                <Icon name="orbit" /> Космос
              </button>
              <button className="tools-profile" onClick={() => visit('profile')}>
                <Icon name="user" /> Профиль
              </button>
              <button onClick={studio.toggleTheme}>
                <Icon name={studio.light ? 'moon' : 'sun'} />
                {studio.light ? 'Тёмная тема' : 'Светлая тема'}
              </button>
              <button aria-pressed={studio.sound} onClick={studio.toggleSound}>
                <Icon name={studio.sound ? 'sound' : 'mute'} />
                Звуки интерфейса
              </button>
              <button onClick={() => setDialog('help')}>
                <b aria-hidden="true">?</b>Помощь
              </button>
            </Tools>
          </div>
        </div>
        {!concertMode && (
          <div className="genre-bar">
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
            {!tourMode && (
              <SceneFilters
                value={filters}
                count={ranked.reduce((n, x) => n + x.bands.length, 0)}
                change={(f) => {
                  setArtistId('');
                  setFilters(f);
                  selectCity('');
                }}
              />
            )}
          </div>
        )}
      </header>
      {!home && !opening && !showing && drawer.grip}
      <aside
        {...drawer.hold}
        aria-label="Каталог, афиша и план тура"
        ref={panel}
        onTouchStart={dragSheet}
        className={sheet + drawer.state}
      >
        <button
          className="sheet-toggle"
          aria-label={sheet === 'expanded' ? 'Свернуть панель' : 'Развернуть панель'}
          aria-expanded={sheet === 'expanded'}
          onClick={() =>
            setSheet(sheet === 'expanded' ? 'small' : sheet === 'small' ? 'middle' : 'expanded')
          }
        >
          <i />
        </button>
        <div className="modes" role="group" aria-label="Режим карты">
          <button aria-pressed={mode === 'catalog'} onClick={() => changeMode('catalog')}>
            <Icon name="record" /> Каталог
          </button>
          {mode !== 'catalog' && (
            <button aria-pressed={concertMode} onClick={() => changeMode('concerts')}>
              <Icon name="calendar" /> События
            </button>
          )}
          <button aria-pressed={tourMode} onClick={() => changeMode('tour')}>
            <Icon name="route" /> План тура
          </button>
        </div>
        {concertMode ? (
          <ConcertPanel
            longRange={longRange}
            showAll={() => setLongRange(true)}
            feeds={shows.feeds}
            filter={eventFilter}
            setFilter={setEventFilter}
            listing={concertListing}
            period={concertPeriod}
            changePeriod={(d) => {
              setLongRange(false);
              setConcertPeriod(d);
            }}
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
              setSheet('expanded');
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
            {!cityId && !region && !search.query && artists.length > 0 && (
              <div className="mobile-picks">
                <ArtistShelf items={artists} open={openBand} title="Сцены городов" />
              </div>
            )}
            <Catalog
              concertLinks={concertLinks}
              selected={selected}
              openBand={openBand}
              backToList={() => {
                if (initial.band && search.query === initial.band.name) search.restore('', bands);
                setArtistId('');
              }}
              filtered={Object.values(filters).some(Boolean)}
              resetFilters={() => setFilters(initialFilters)}
              openMap={setDestination}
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
      {!home && !opening && !showing && (
        <div className="atlas-dock" onTouchStart={dockSwipe(tourMode ? 'concerts' : page, visit)}>
          <Sections page={tourMode ? 'concerts' : page} go={visit} />
          <button onClick={() => visit('profile')} aria-label="Профиль">
            <Icon name="user" />
            Профиль
          </button>
        </div>
      )}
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
      <RadioBar
        radio={radio}
        openSpace={() => setSpace('manual')}
        openStations={() => openStations()}
      />
      {concertPopup && (
        <ConcertPopup
          concertLinks={concertLinks}
          openMap={setDestination}
          listing={concertPopup}
          close={() => setConcertCity('')}
        />
      )}
      {destination && (
        <Suspense
          fallback={
            <p className="map-notice" role="status">
              Открываем город…
            </p>
          }
        >
          <CityMap
            {...destination}
            initialMode={travelMode.current}
            close={() => setDestination(undefined)}
          />
        </Suspense>
      )}
      {dialog && (
        <ControlsDialog
          disabledSpace={disabled}
          toggleSpace={toggleSpace}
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
