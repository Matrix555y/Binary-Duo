import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as LibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { cities, byCity, mainGenre, GENRES, type Band } from './lib/data';
import type { Station } from './lib/radio';
import Icon from './Icon';
import { collection, point } from './mapFeatures';

import type { Tour } from './lib/tour';

interface Props {
  route: Tour;
  onInteract(): void;
  planning: boolean;
  bands: Band[];
  genre: string;
  stations: Station[];
  focus: string;
  region: string;
  onRegion(name: string): void;
  onCity(id: string): void;
  onStation(s: Station): void;
}
const home: [number, number] = [77, 53];
const homeZoom = (el: HTMLElement) =>
  Math.log2(Math.max(160, Math.min(el.clientWidth, el.clientHeight) * 0.92) / 210);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export default function Globe(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const previousSelection = useRef(false);
  const map = useRef<LibreMap>();
  const regionIds = useRef<string[]>([]);
  const callbacks = useRef(p);
  callbacks.current = p;
  const [ready, setReady] = useState(false);
  const [painted, setPainted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [spin, setSpin] = useState(() => !reduced());
  const pulse = useRef<maplibregl.Marker>();
  useEffect(() => {
    const container = el.current!;
    let m: LibreMap;
    try {
      const coarse = matchMedia('(pointer: coarse)').matches;
      m = new maplibregl.Map({
        container,
        center: home,
        zoom: homeZoom(container),
        maxZoom: 8,
        pixelRatio: Math.min(devicePixelRatio, coarse ? 1.25 : 1.75),
        attributionControl: false,
        canvasContextAttributes: { antialias: !coarse },
        style: {
          version: 8,
          projection: { type: 'globe' },
          sky: {
            'sky-color': '#211643',
            'horizon-color': '#9476ef',
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 4, 0],
          },
          sources: {},
          layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#181633' } }],
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    map.current = m;
    const stop = () => {
      setSpin(false);
      callbacks.current.onInteract();
    };
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const motionChanged = () => {
      if (media.matches) {
        stop();
        m.stop();
      }
    };
    media.addEventListener('change', motionChanged);
    const events = ['pointerdown', 'wheel', 'keydown'];
    events.forEach((e) => container.addEventListener(e, stop, { passive: true }));
    let disposed = false;
    const layers = import('./globeLayers').catch(() => null);
    m.on('load', async () => {
      const module = await layers;
      if (disposed) return;
      if (!module) {
        setFailed(true);
        return;
      }
      module.addLayers(m);
      regionIds.current = module.regions.features.map((f) => f.properties!.name);
      const hitLayers = () =>
        callbacks.current.planning ? ['cities', 'radio'] : ['cities', 'radio', 'regions'];
      m.on('click', (e) => {
        const hit = m.queryRenderedFeatures(e.point, { layers: hitLayers() })[0];
        if (!hit) return;
        if (hit.layer.id === 'cities') callbacks.current.onCity(hit.properties.id);
        else if (hit.layer.id === 'regions') callbacks.current.onRegion(hit.properties.name);
        else {
          const s = callbacks.current.stations.find((s) => s.stationuuid === hit.properties.uuid);
          if (s) callbacks.current.onStation(s);
        }
      });
      let hover = '';
      function highlight(name: string) {
        if (hover === name) return;
        if (hover) m.setFeatureState({ source: 'regions', id: hover }, { hover: false });
        hover = name;
        if (hover) m.setFeatureState({ source: 'regions', id: hover }, { hover: true });
      }
      function hideTip() {
        if (tooltip.current) tooltip.current.hidden = true;
        m.getCanvas().style.cursor = '';
        highlight('');
      }
      m.on('mouseout', hideTip);
      m.on('movestart', hideTip);
      m.on('mousemove', (e) => {
        if (e.originalEvent.buttons || !matchMedia('(hover: hover)').matches) return;
        const hit = m.queryRenderedFeatures(e.point, { layers: hitLayers() })[0];
        if (!hit) {
          hideTip();
          return;
        }
        const region = hit.layer.id === 'regions';
        highlight(region ? hit.properties.name : '');
        m.getCanvas().style.cursor = 'pointer';
        const tip = tooltip.current;
        if (!tip) return;
        const count = region
          ? m.getFeatureState({ source: 'regions', id: hit.id }).count || 0
          : hit.properties.n;
        tip.textContent =
          callbacks.current.planning && hit.layer.id === 'cities'
            ? hit.properties.name +
              (callbacks.current.route.stops.some((city) => city.id === hit.properties.id)
                ? ' · убрать из маршрута'
                : ' · добавить в маршрут')
            : hit.layer.id === 'radio'
              ? hit.properties.name
              : hit.properties.name + ' · групп: ' + count;
        tip.hidden = false;
        tip.style.left =
          Math.max(
            4,
            Math.min(
              e.point.x + container.offsetLeft + 12,
              container.offsetLeft + container.clientWidth - tip.offsetWidth - 5
            )
          ) + 'px';
        tip.style.top = Math.max(4, e.point.y + container.offsetTop - tip.offsetHeight - 9) + 'px';
      });
      function showMap() {
        if (!['land', 'regions', 'cities'].every((id) => m.isSourceLoaded(id))) return;
        m.off('render', showMap);
        setPainted(true);
      }
      m.on('render', showMap);
      setReady(true);
    });
    const resize = new ResizeObserver(() => m.resize());
    resize.observe(container);
    return () => {
      disposed = true;
      events.forEach((e) => container.removeEventListener(e, stop));
      media.removeEventListener('change', motionChanged);
      resize.disconnect();
      pulse.current?.remove();
      m.remove();
      map.current = undefined;
    };
  }, []);
  useEffect(() => {
    if (!painted || !spin) return;
    const m = map.current!;
    let frame = 0,
      last = 0,
      nextDraw = 0;
    const interval = 1000 / 60;
    const tick = (t: number) => {
      if (t >= nextDraw - 0.4) {
        if (last) {
          const c = m.getCenter();
          m.setCenter([c.lng + Math.min(t - last, 70) * 0.0015, c.lat]);
        }
        nextDraw = Math.max(nextDraw + interval, t - interval / 2);
        last = t;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      nextDraw = 0;
      if (!document.hidden) frame = requestAnimationFrame(tick);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [painted, spin]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!,
      top = byCity(p.bands, p.genre);
    const counts = new Map<string, number>();
    for (const x of top)
      counts.set(x.city.region, (counts.get(x.city.region) || 0) + x.bands.length);
    for (const id of regionIds.current) {
      m.setFeatureState({ source: 'regions', id }, { count: counts.get(id) || 0 });
    }
    const matching = new Map(top.map(({ city, bands }) => [city.id, bands]));
    const locations = p.planning ? cities : top.map((x) => x.city);
    const stops = new Set(p.route.stops.map((city) => city.id));
    (m.getSource('cities') as GeoJSONSource).setData(
      collection(
        locations.map((city) => {
          const matches = matching.get(city.id) || [];
          return point([city.lon, city.lat], {
            id: city.id,
            name: city.name,
            n: matches.length,
            size: Math.max(1, matches.length),
            color: stops.has(city.id)
              ? '#ffad89'
              : matches.length
                ? GENRES[mainGenre(matches)][1]
                : '#cabbea',
          });
        })
      )
    );
  }, [ready, p.bands, p.genre, p.planning, p.route]);
  useEffect(() => {
    if (ready)
      (map.current!.getSource('radio') as GeoJSONSource).setData(
        collection(
          p.stations.map((s) =>
            point([s.geo_long, s.geo_lat], { uuid: s.stationuuid, name: s.name.trim() })
          )
        )
      );
  }, [ready, p.stations]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!;
    m.setFilter('selection', ['==', 'name', p.region]);
    pulse.current?.remove();
    const c = cities.find((c) => c.id === p.focus);
    if (!p.region && !c && previousSelection.current)
      m.flyTo({ center: home, zoom: homeZoom(el.current!), duration: reduced() ? 0 : 850 });
    previousSelection.current = Boolean(p.region || c);
    if (p.region || c) setSpin(false);
    if (c) {
      const node = document.createElement('div');
      node.className = 'selected-dot';
      pulse.current = new maplibregl.Marker({ element: node, opacityWhenCovered: '0' })
        .setLngLat([c.lon, c.lat])
        .addTo(m);
      m.flyTo({ center: [c.lon, c.lat], zoom: 4.7, duration: reduced() ? 0 : 1200 });
    }
  }, [ready, p.focus, p.region]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!;
    const lines = p.route.legs.map((leg) => ({
      type: 'Feature' as const,
      properties: {},
      geometry: { type: 'LineString' as const, coordinates: leg.coordinates },
    }));
    (m.getSource('route') as GeoJSONSource).setData(collection(lines));
    if (!p.route.stops.length) return;
    setSpin(false);
    const first = p.route.stops[0];
    if (!lines.length) {
      m.flyTo({ center: [first.lon, first.lat], zoom: 3.3, duration: reduced() ? 0 : 850 });
      return;
    }
    const bounds = new maplibregl.LngLatBounds();
    for (const leg of p.route.legs)
      for (const [lon, lat] of leg.coordinates) bounds.extend([lon, lat]);
    m.fitBounds(bounds, {
      padding: Math.max(12, Math.min(50, m.getContainer().clientHeight / 5)),
      maxZoom: 5,
      duration: reduced() ? 0 : 950,
    });
  }, [ready, p.route]);
  function reset() {
    setSpin(false);
    p.onCity('');
    map.current?.flyTo({
      center: home,
      zoom: homeZoom(el.current!),
      bearing: 0,
      pitch: 0,
      duration: reduced() ? 0 : 850,
    });
  }
  return (
    <section
      className={painted ? 'map-stage visible-map' : 'map-stage'}
      aria-label="Музыкальный глобус"
    >
      <div ref={el} className="globe" />
      <div ref={tooltip} className="map-tooltip" hidden />
      {!painted && !failed && (
        <div className="map-notice loading" role="status">
          Загружаем географию…
        </div>
      )}
      {failed ? (
        <>
          <p className="map-notice">
            3D-карта недоступна на этом устройстве. Группу можно выбрать в списке городов.
          </p>
        </>
      ) : (
        <>
          <div className="legend">
            <span>Группы</span>
            <span>Радио</span>
          </div>
          <div className="map-controls">
            <button onClick={reset} title="Обзор России" aria-label="Обзор России">
              <Icon name="home" />
            </button>
            <button
              onClick={() => {
                p.onInteract();
                setSpin(false);
                map.current?.zoomIn({ duration: reduced() ? 0 : 250 });
              }}
              aria-label="Приблизить"
            >
              <Icon name="plus" />
            </button>
            <button
              onClick={() => {
                p.onInteract();
                setSpin(false);
                map.current?.zoomOut({ duration: reduced() ? 0 : 250 });
              }}
              aria-label="Отдалить"
            >
              <Icon name="minus" />
            </button>
            <button
              onClick={() => {
                p.onInteract();
                setSpin((v) => !v);
              }}
              aria-label={spin ? 'Остановить вращение' : 'Вращать глобус'}
              title={spin ? 'Остановить вращение' : 'Вращать глобус'}
            >
              <Icon name={spin ? 'pause' : 'spin'} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
