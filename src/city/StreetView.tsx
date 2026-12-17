import { renderRatio } from '../lib/resolution';
import { lightweight } from '../lib/device';
import { useEffect, useRef, useState } from 'react';
import { Map as StreetMap, Marker, LngLatBounds } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Areas } from './WalkZones';
import { flight } from './camera';
import { schematic, streetStyle } from './streets';
import type { Point, Route } from './routing.mjs';
import type { Venue } from './venues';
import type { Journey } from './useNavigation';
import { useTrackingCamera } from './useTrackingCamera';

type Props = {
  start: Point;
  venues: Venue[];
  selectVenue: (v: Venue) => void;
  end?: Point;
  route?: Route;
  journey?: Journey;
  areas?: Areas;
  reduced: boolean;
  picking: boolean;
  flying: boolean;
  choose: (p: Point) => void;
  stop: () => void;
  ready: (ok: boolean) => void;
};

export default function StreetView({
  start,
  venues,
  selectVenue,
  end,
  route,
  journey,
  areas,
  reduced,
  picking,
  flying,
  choose,
  stop,
  ready,
}: Props) {
  const node = useRef<HTMLDivElement>(null);
  const [initial] = useState(start);
  const [map, setMap] = useState<StreetMap>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);
  const live = useRef<StreetMap>();
  const overview = useRef(() => {});
  const manualView = useRef(false);
  const setOverview = () => {
    manualView.current = false;
    overview.current();
  };
  const navigating = !!journey;
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let m: StreetMap | undefined;
    let watchdog = 0;
    let observer: ResizeObserver | undefined;
    manualView.current = false;
    function ratio() {
      const container = node.current!;
      return renderRatio(
        container.clientWidth,
        container.clientHeight,
        devicePixelRatio,
        lightweight
      );
    }
    setError('');
    setFailed(false);
    async function setup() {
      let style = schematic;
      if (navigator.onLine) {
        try {
          style = await streetStyle(signal);
        } catch {
          /* Keep the local line and markers. */
        }
      }
      if (signal.aborted) return;
      if (style === schematic) setError('Без подложки · схема маршрута');
      try {
        m = new StreetMap({
          container: node.current!,
          style,
          center: initial,
          zoom: 15.5,
          pitch: 49,
          pixelRatio: ratio(),
          canvasContextAttributes: { antialias: !lightweight && ratio() < 2 },
          attributionControl: false,
          renderWorldCopies: true,
          fadeDuration: 0,
        });
      } catch {
        setFailed(true);
        setError('WebGL недоступен. Используйте список шагов.');
        return;
      }
      const active = m;
      live.current = active;
      active.on('movestart', (e) => {
        if (e.originalEvent) manualView.current = true;
      });
      let loaded = false;
      function show() {
        if (loaded || signal.aborted) return;
        loaded = true;
        clearTimeout(watchdog);
        setMap(active);
        ready(true);
      }
      active.on('error', () => {
        if (!signal.aborted) setError('Часть карты недоступна');
      });
      active.once('style.load', show);
      watchdog = window.setTimeout(() => {
        if (loaded) return;
        setError('Без подложки · схема маршрута');
        active.setStyle(schematic, { diff: false });
      }, 8500);
      observer = new ResizeObserver(() => {
        if (signal.aborted) return;
        const next = ratio();
        if (active.getPixelRatio() !== next) active.setPixelRatio(next);
        else active.resize();
        if (loaded && !manualView.current && !node.current?.closest('.in-flight, .navigating'))
          overview.current();
      });
      observer.observe(node.current!);
    }
    void setup();
    return () => {
      controller.abort();
      clearTimeout(watchdog);
      observer?.disconnect();
      live.current = undefined;
      overview.current = () => {};
      m?.remove();
      setMap(undefined);
      ready(false);
    };
  }, [initial, retry, ready]);
  useEffect(() => {
    if (!map || !picking) return;
    const pick = (event: { lngLat: { lng: number; lat: number } }) =>
      choose([event.lngLat.lng, event.lngLat.lat]);
    map.on('click', pick);
    return () => {
      map.off('click', pick);
    };
  }, [map, picking, choose]);
  useEffect(() => {
    if (!map) return;
    let frame = 0;
    const markers: Marker[] = [];
    function pin(point: Point, label: string) {
      const el = document.createElement('span');
      el.className = 'city-pin';
      el.textContent = label;
      markers.push(new Marker({ element: el }).setLngLat(point).addTo(map!));
    }
    if (!navigating && !end) {
      for (const venue of venues) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'venue-pin';
        el.setAttribute('aria-label', 'Выбрать площадку · ' + venue.name);
        el.title = venue.name;
        el.textContent = '♫';
        el.onclick = (e) => {
          e.stopPropagation();
          selectVenue(venue);
        };
        markers.push(new Marker({ element: el }).setLngLat(venue.coordinates).addTo(map));
      }
    }
    if (!navigating) pin(start, 'А');
    if (end) pin(end, 'Б');
    if (route) {
      const air = route.source === 'air';
      const line = route.geometry.coordinates.map(
        ([lon, lat]) => [lon + 360 * Math.round((start[0] - lon) / 360), lat] as Point
      );
      const bounds = line.reduce((box, p) => box.extend(p), new LngLatBounds(line[0], line[0]));
      if (end) bounds.extend([end[0] + 360 * Math.round((start[0] - end[0]) / 360), end[1]]);
      const draw = () => {
        map.stop();
        map.resize();
        map.jumpTo({ bearing: 0, pitch: 0 });
        map.fitBounds(bounds, {
          padding: {
            top: Math.min(68, node.current!.clientHeight * 0.15),
            bottom: Math.min(72, node.current!.clientHeight * 0.24),
            left: 40,
            right: 70,
          },
          maxZoom: 16,
          duration: 0,
        });
      };
      overview.current = draw;
      if (!navigating) {
        manualView.current = false;
        draw();
      }
      map.addSource('journey', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: line },
        },
        lineMetrics: true,
      });
      if (!air)
        map.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'journey',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': '#06152a',
            'line-width': ['interpolate', ['linear'], ['zoom'], 8, 7, 15, 11, 18, 14],
            'line-opacity': 0.82,
          },
        });
      map.addLayer({
        id: 'journey',
        source: 'journey',
        type: 'line',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': air ? 3 : ['interpolate', ['linear'], ['zoom'], 8, 4, 15, 6, 18, 9],
          'line-color': air ? '#ffad85' : '#d9ff45',
          ...(air ? { 'line-dasharray': [2, 2] } : {}),
        },
      });
      if (!reduced && !air && !navigating) {
        const t0 = performance.now();
        const advance = (t: number) => {
          const fraction = Math.min(1, Math.max(0, (t - t0) / 1250));
          map.setPaintProperty('journey', 'line-gradient', [
            'step',
            ['line-progress'],
            '#d9ff45',
            fraction,
            'rgba(217,255,69,0.12)',
          ]);
          if (fraction < 1) frame = requestAnimationFrame(advance);
        };
        advance(t0);
      }
    } else {
      overview.current = () => {
        if (!end && venues.length) {
          const bounds = new LngLatBounds(start, start);
          for (const venue of venues) bounds.extend(venue.coordinates);
          map.fitBounds(bounds, {
            maxZoom: 15.5,
            padding: Math.min(72, node.current!.clientHeight * 0.21),
            duration: 0,
          });
        } else map.jumpTo({ center: end || start, zoom: 15.5, pitch: 49, bearing: 0 });
      };
      overview.current();
    }
    return () => {
      cancelAnimationFrame(frame);
      markers.forEach((m) => m.remove());
      if (map !== live.current) return;
      if (map.getLayer('journey')) map.removeLayer('journey');
      if (map.getLayer('route-casing')) map.removeLayer('route-casing');
      if (map.getSource('journey')) map.removeSource('journey');
    };
  }, [map, route, start, end, reduced, navigating, venues, selectVenue]);
  const { following, follow } = useTrackingCamera(map, journey, reduced);
  useEffect(() => {
    if (!map || !areas || flying) return;
    const bounds = new LngLatBounds();
    for (const f of areas.features)
      for (const p of f.geometry.coordinates[0]) bounds.extend([p[0], p[1]]);
    const before = map.getLayer('journey') ? 'journey' : undefined;
    map.addSource('walk', { type: 'geojson', data: areas });
    map.addLayer(
      {
        id: 'walk',
        type: 'fill',
        source: 'walk',
        paint: {
          'fill-color': ['match', ['get', 'minutes'], 10, '#d9ff45', 20, '#42e8c4', '#487bff'],
          'fill-opacity': 0.35,
        },
      },
      before
    );
    map.addLayer(
      {
        id: 'walk-edge',
        type: 'line',
        source: 'walk',
        paint: {
          'line-color': ['match', ['get', 'minutes'], 10, '#d9ff45', 20, '#42e8c4', '#487bff'],
          'line-width': 2,
        },
      },
      before
    );
    const previous = overview.current;
    overview.current = () => {
      map.resize();
      map.fitBounds(bounds, { padding: 50, duration: 0 });
    };
    overview.current();
    return () => {
      if (live.current !== map) return;
      overview.current = previous;
      map.removeLayer('walk-edge');
      map.removeLayer('walk');
      map.removeSource('walk');
      if (!node.current?.closest('.in-flight')) overview.current();
    };
  }, [map, areas, flying, route]);
  useEffect(() => {
    if (!map || !route || !flying || reduced) return;
    const track = flight(route.geometry.coordinates);
    const t0 = performance.now();
    let frame = 0;
    function render(t: number) {
      map!.jumpTo(track.pose(t - t0));
      if (t - t0 < track.duration) frame = requestAnimationFrame(render);
      else stop();
    }
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      if (node.current && map === live.current) overview.current();
    };
  }, [map, route, flying, reduced, stop]);
  return (
    <div className={'street-view' + (picking ? ' picking' : '')}>
      <div ref={node} className="street-canvas" aria-label="Карта улиц" />
      {!map && !failed && (
        <div className="street-status" role="status">
          Загружаем улицы…
        </div>
      )}
      {error && !flying && (
        <div className="street-status">
          {error} <button onClick={() => setRetry((n) => n + 1)}>Повторить</button>
        </div>
      )}
      {map && navigating && journey.fix && (
        <div className="street-tools gps-tools">
          <button
            aria-label="Следить за мной"
            aria-pressed={following}
            onClick={() => follow(true)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="7" />
              <path d="M12 1v5m0 12v5M1 12h5m12 0h5" />
              <circle cx="12" cy="12" r="2" fill="currentColor" />
            </svg>
          </button>
          {route && (
            <button
              aria-label="Обзор маршрута"
              onClick={() => {
                follow(false);
                overview.current();
              }}
            >
              ◎
            </button>
          )}
        </div>
      )}
      {map && !flying && !navigating && (
        <div className="street-tools">
          <button
            aria-label="Ближе к улице"
            onClick={() => {
              manualView.current = true;
              map.zoomIn({ duration: reduced ? 0 : 260 });
            }}
          >
            +
          </button>
          <button
            aria-label="Дальше от улицы"
            onClick={() => {
              manualView.current = true;
              map.zoomOut({ duration: reduced ? 0 : 260 });
            }}
          >
            −
          </button>
          <button aria-label="Обзор маршрута" onClick={setOverview}>
            ◎
          </button>
          <button
            aria-label="Наклонить карту"
            onClick={() => {
              manualView.current = true;
              map.easeTo({
                pitch: map.getPitch() > 15 ? 0 : 55,
                zoom: Math.max(15, map.getZoom()),
                duration: reduced ? 0 : 450,
              });
            }}
          >
            3D
          </button>
        </div>
      )}
      {flying && (
        <button className="street-skip" onClick={stop} aria-label="Пропустить полёт">
          <span>Пропустить полёт ×</span>
        </button>
      )}
      <div className="street-credit">
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap contributors
        </a>{' '}
        ·{' '}
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{' '}
        ·{' '}
        <a href="https://openrouteservice.org/" target="_blank" rel="noreferrer">
          openrouteservice.org
        </a>
        {route?.provider === 'OSRM' && (
          <>
            {' '}
            ·{' '}
            <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">
              OSRM / FOSSGIS
            </a>{' '}
            ·{' '}
            <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">
              Исправить карту
            </a>
          </>
        )}
      </div>
    </div>
  );
}
