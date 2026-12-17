import { renderRatio } from './lib/resolution';
import { WorldSearch, PlaceInfo, type Place } from './World';
import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map as LibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { bands, cities, byCity, mainGenre, GENRES, type Band } from './lib/data';
import type { Station } from './lib/radio';
import { lightweight } from './lib/device';
import Icon from './Icon';
import nightImage from './assets/night-earth.jpg?inline';
import { collection, point } from './mapFeatures';

import type { Tour } from './lib/tour';
import { concertCount, type ConcertCity } from './lib/concerts';

interface Props {
  route: Tour;
  showing: boolean;
  paused: boolean;
  rhythm: React.MutableRefObject<import('./visualizer/audio').Analysis | undefined>;
  onReady(map: LibreMap): void;
  planning: boolean;
  concertMode: boolean;
  concertCities: ConcertCity[];
  onConcertCity(id: string): void;
  bands: Band[];
  genre: string;
  stations: Station[];
  focus: string;
  region: string;
  onRegion(name: string, point: { lat: number; lon: number }): void;
  onCity(id: string): void;
  onStation(s: Station): void;
  onStationGroup(ids: string[]): void;
  onOpenStations(): void;
  playingStation?: Station;
  revealStation?: Station;
}
const home: [number, number] = [84, 55];
const northUp = { bearing: 0, pitch: 0, roll: 0 };
const homeZoom = (el: HTMLElement) =>
  Math.log2(Math.max(160, Math.min(el.clientWidth, el.clientHeight) * 1.035) / 210);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export default function Globe(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const previousSelection = useRef(false);
  const map = useRef<LibreMap>();
  const regionIds = useRef<string[]>([]);
  const callbacks = useRef(p);
  callbacks.current = p;
  const [world, setWorld] = useState(false);
  const [place, setPlace] = useState<Place>();
  const [ready, setReady] = useState(false);
  const [painted, setPainted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [spin, setSpin] = useState(() => !reduced() && !lightweight);
  const pulse = useRef<maplibregl.Marker>();
  useEffect(() => {
    const container = el.current!;
    let m: LibreMap;
    let overviewZoom = homeZoom(container);
    const ratio = () =>
      renderRatio(container.clientWidth, container.clientHeight, devicePixelRatio, lightweight);
    try {
      m = new maplibregl.Map({
        container,
        center: home,
        zoom: overviewZoom,
        maxZoom: 9,
        ...northUp,
        maxPitch: 0,
        dragRotate: false,
        touchPitch: false,
        pixelRatio: ratio(),
        attributionControl: false,
        canvasContextAttributes: { antialias: !lightweight && ratio() < 2 },
        style: {
          version: 8,
          projection: { type: 'globe' },
          sky: {
            'sky-color': '#071732',
            'horizon-color': '#56e2eb',
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.98, 4, 0],
          },
          sources: {},
          layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#092860' } }],
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    map.current = m;
    const stop = () => {
      setSpin(false);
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
      const night = new Image();
      night.onload = () => {
        if (disposed) return;
        // Project samples of the equirectangular light map as geographic points.
        const layer = document.createElement('canvas');
        layer.width = lightweight ? 1200 : 1800;
        layer.height = layer.width / 2;
        const ctx = layer.getContext('2d')!;
        ctx.drawImage(night, 0, 0, layer.width, layer.height);
        const data = ctx.getImageData(0, 0, layer.width, layer.height).data;
        const lights = [];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] - data[i + 2] < 51 || data[i] < 146) continue;
          const k = i / 4;
          lights.push(
            point(
              [
                (((k % layer.width) + 0.5) / layer.width) * 360 - 180,
                90 - ((Math.floor(k / layer.width) + 0.5) / layer.height) * 180,
              ],
              {}
            )
          );
        }
        (m.getSource('lights') as GeoJSONSource).setData(collection(lights));
      };
      night.src = nightImage;
      regionIds.current = module.regions.features.map((f) => f.properties!.name);
      const hitLayers = () =>
        callbacks.current.concertMode
          ? ['concerts']
          : callbacks.current.planning
            ? ['cities', 'radio', 'radio-clusters']
            : ['cities', 'radio', 'radio-clusters', 'regions'];
      m.on('click', async (e) => {
        let hit = m.queryRenderedFeatures(e.point, { layers: hitLayers() })[0];
        // Preserve exact map hits, but make small markers easier to touch in empty space.
        if (!hit && matchMedia('(pointer:coarse)').matches) {
          const { x, y } = e.point;
          const nearby = m.queryRenderedFeatures(
            [
              [x - 8, y - 8],
              [x + 8, y + 8],
            ],
            { layers: hitLayers().filter((l) => l !== 'regions') }
          );
          hit = nearby[0];
        }
        if (!hit) return;
        setPlace(undefined);
        hideTip();
        if (hit.layer.id === 'concerts') {
          if (!hit.properties.cluster) {
            callbacks.current.onConcertCity(hit.properties.id);
            return;
          }
          if (hit.geometry.type !== 'Point') return;
          const [lon, lat] = hit.geometry.coordinates;
          const source = m.getSource('concerts') as GeoJSONSource;
          const previous = callbacks.current.concertCities;
          let zoom = m.getZoom() + 1.8;
          try {
            zoom = Math.max(zoom, await source.getClusterExpansionZoom(hit.properties.cluster_id));
          } catch {
            // A station or schedule refresh can invalidate the cluster index.
          }
          if (
            !disposed &&
            callbacks.current.concertMode &&
            previous === callbacks.current.concertCities
          )
            m.easeTo({
              center: [lon, lat],
              zoom: Math.min(zoom, 9),
              duration: reduced() ? 0 : 580,
              ...northUp,
            });
        } else if (hit.layer.id === 'cities') callbacks.current.onCity(hit.properties.id);
        else if (hit.layer.id === 'regions')
          callbacks.current.onRegion(hit.properties.name, { lat: e.lngLat.lat, lon: e.lngLat.lng });
        else if (hit.layer.id === 'radio-clusters') {
          const source = m.getSource('radio') as GeoJSONSource;
          try {
            const leaves = await source.getClusterLeaves(
              hit.properties.cluster_id,
              hit.properties.point_count,
              0
            );
            if (!disposed && leaves.length)
              callbacks.current.onStationGroup(
                leaves.map((f) => f.properties?.uuid).filter(Boolean)
              );
          } catch {
            // The catalog may refresh while a cluster is being opened.
            if (!disposed) callbacks.current.onOpenStations();
          }
        } else {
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
          hit.layer.id === 'concerts'
            ? hit.properties.cluster
              ? concertCount(hit.properties.total) + ' · приблизить'
              : hit.properties.name + ' · ' + concertCount(hit.properties.count)
            : callbacks.current.planning && hit.layer.id === 'cities'
              ? hit.properties.name +
                (callbacks.current.route.stops.some((city) => city.id === hit.properties.id)
                  ? ' · убрать из маршрута'
                  : ' · добавить в маршрут')
              : hit.layer.id === 'radio'
                ? hit.properties.name
                : hit.layer.id === 'radio-clusters'
                  ? 'Станций: ' + hit.properties.point_count + ' · открыть список'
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
        callbacks.current.onReady(m);
      }
      m.on('render', showMap);
      setReady(true);
    });
    const updateSky = () => {
      const fade = Math.max(0, Math.min(1, (m.getZoom() - 2) / 2));
      container.closest<HTMLElement>('.hero')?.style.setProperty('--sky', String(1 - fade));
    };
    m.on('zoom', updateSky);
    const resize = new ResizeObserver(() => {
      const wasOverview = !m.isZooming() && Math.abs(m.getZoom() - overviewZoom) < 0.02;
      if (container.clientWidth && container.clientHeight && m.getPixelRatio() !== ratio())
        m.setPixelRatio(ratio());
      else m.resize();
      const fitted = homeZoom(container);
      if (!callbacks.current.showing && wasOverview && Math.abs(fitted - overviewZoom) >= 0.02)
        m.setZoom(fitted);
      overviewZoom = fitted;
    });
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
    if (p.paused && !p.showing) {
      map.current?.stop();
      return;
    }
    if (!painted || !spin || p.showing) return;
    const m = map.current!;
    let frame = 0,
      last = 0,
      nextDraw = 0;
    const interval = 1000 / (lightweight ? 30 : 60);
    const tick = (t: number) => {
      if (t >= nextDraw - 0.4) {
        if (last) {
          const c = m.getCenter();
          const lng = c.lng + Math.min(t - last, 70) * 0.001;
          m.setCenter([new maplibregl.LngLat(lng, c.lat).wrap().lng, c.lat]);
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
  }, [painted, spin, p.showing, p.paused]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!,
      top = byCity(p.showing ? bands : p.bands, p.showing ? '' : p.genre);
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
  }, [ready, p.bands, p.genre, p.planning, p.route, p.showing]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!;
    const concertLayers = ['concert-halo', 'concerts', 'concert-count'];
    const catalogLayers = [
      'regions',
      'glow',
      'cities',
      'city-names',
      'radio',
      'radio-clusters',
      'radio-cluster-count',
      'on-air',
    ];
    for (const id of concertLayers)
      m.setLayoutProperty(id, 'visibility', p.concertMode ? 'visible' : 'none');
    for (const id of catalogLayers)
      m.setLayoutProperty(
        id,
        'visibility',
        p.concertMode || (lightweight && id === 'glow') ? 'none' : 'visible'
      );
    if (tooltip.current) tooltip.current.hidden = true;
    m.getCanvas().style.cursor = '';
    if (p.concertMode) {
      setSpin(false);
      m.flyTo({
        center: home,
        zoom: homeZoom(el.current!),
        ...northUp,
        duration: reduced() ? 0 : 850,
      });
    }
  }, [ready, p.concertMode]);
  useEffect(() => {
    if (!ready) return;
    (map.current!.getSource('concerts') as GeoJSONSource).setData(
      collection(
        p.concertCities.map(({ city, events }) =>
          point([city.lon, city.lat], {
            id: city.id,
            name: city.name,
            count: events.length,
            radius: Math.min(7 + Math.sqrt(events.length) * 2, 19),
          })
        )
      )
    );
    if (tooltip.current) tooltip.current.hidden = true;
  }, [ready, p.concertCities]);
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
    const current = p.playingStation;
    (map.current!.getSource('on-air') as GeoJSONSource).setData(
      collection(
        current ? [point([current.geo_long, current.geo_lat], { name: current.name })] : []
      )
    );
  }, [ready, p.playingStation]);
  useEffect(() => {
    if (!ready || !p.revealStation || p.paused || p.showing) return;
    const m = map.current!;
    const s = p.revealStation;
    setSpin(false);
    m.flyTo({
      center: [s.geo_long, s.geo_lat],
      zoom: Math.min(4, Math.max(2.2, m.getZoom())),
      ...northUp,
      duration: reduced() ? 0 : 1360,
      easing: (t) => 1 - (1 - t) ** 3,
    });
  }, [ready, p.revealStation]);
  useEffect(() => {
    if (!ready) return;
    const m = map.current!;
    m.setFilter('selection', ['==', 'name', p.region]);
    pulse.current?.remove();
    const c = cities.find((c) => c.id === p.focus);
    if (!p.region && !c && previousSelection.current)
      m.flyTo({
        center: home,
        zoom: homeZoom(el.current!),
        ...northUp,
        duration: reduced() ? 0 : 850,
      });
    previousSelection.current = Boolean(p.region || c);
    if (p.region || c) setSpin(false);
    if (c) {
      const node = document.createElement('div');
      node.className = 'selected-dot';
      pulse.current = new maplibregl.Marker({ element: node, opacityWhenCovered: '0' })
        .setLngLat([c.lon, c.lat])
        .addTo(m);
      m.flyTo({ center: [c.lon, c.lat], zoom: 4.7, ...northUp, duration: reduced() ? 0 : 1200 });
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
      m.flyTo({
        center: [first.lon, first.lat],
        zoom: 3.3,
        ...northUp,
        duration: reduced() ? 0 : 850,
      });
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
  useEffect(() => {
    if (!painted || p.paused || p.showing || p.concertMode) return;
    const m = map.current!;
    const markers: maplibregl.Marker[] = [];
    const current = p.playingStation;
    const nodes = byCity(p.bands, p.genre).slice(0, 10);
    for (const { city, bands: local } of nodes) {
      const node = document.createElement('span');
      node.className = 'city-signal';
      node.style.setProperty('--beam', GENRES[mainGenre(local)][1]);
      markers.push(
        new maplibregl.Marker({ element: node, opacityWhenCovered: '0' })
          .setLngLat([city.lon, city.lat])
          .addTo(m)
      );
    }
    let frame = 0;
    if (current) {
      const live = document.createElement('span');
      live.className = 'city-signal is-live';
      markers.push(
        new maplibregl.Marker({ element: live, opacityWhenCovered: '0' })
          .setLngLat([current.geo_long, current.geo_lat])
          .addTo(m)
      );
      if (!reduced()) {
        const pulse = () => {
          const a = p.rhythm.current;
          live.style.setProperty('--strength', String(a?.live ? a.beat : 0));
          frame = requestAnimationFrame(pulse);
        };
        pulse();
      }
    }
    return () => {
      cancelAnimationFrame(frame);
      markers.forEach((marker) => marker.remove());
    };
  }, [painted, p.paused, p.showing, p.playingStation, p.bands, p.genre, p.concertMode, p.rhythm]);
  useEffect(
    () => setPlace(undefined),
    [p.focus, p.region, p.concertMode, p.planning, p.paused, p.revealStation]
  );
  useEffect(() => {
    if (!place || !ready) return;
    const node = document.createElement('div');
    node.className = 'selected-dot';
    const marker = new maplibregl.Marker({ element: node, opacityWhenCovered: '0' })
      .setLngLat([place.lon, place.lat])
      .addTo(map.current!);
    return () => {
      marker.remove();
    };
  }, [place, ready]);
  function reset() {
    setPlace(undefined);
    setSpin(false);
    if (!p.concertMode) p.onCity('');
    map.current?.flyTo({
      center: home,
      zoom: homeZoom(el.current!),
      ...northUp,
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
            3D-карта недоступна на этом устройстве. Выберите город в списке.
          </p>
        </>
      ) : (
        <>
          {p.concertMode ? (
            <div className="legend concert-legend">
              <span>Концерты</span>
            </div>
          ) : (
            <div className="legend">
              <span>Группы</span>
              <button
                type="button"
                className="map-radio"
                onClick={p.onOpenStations}
                aria-label="Открыть радио на карте"
                aria-haspopup="dialog"
              >
                <i />
                Радио <b>{p.stations.length}</b>
              </button>
            </div>
          )}
          {import.meta.env.MODE !== 'single' && !p.showing && !p.planning && !p.concertMode && (
            <>
              <button className="world-open" aria-haspopup="dialog" onClick={() => setWorld(true)}>
                <Icon name="orbit" />
                Города мира
              </button>
              {world && (
                <WorldSearch
                  close={() => setWorld(false)}
                  select={(choice, localId) => {
                    setWorld(false);
                    setSpin(false);
                    if (localId) {
                      setPlace(undefined);
                      p.onCity(localId);
                      return;
                    }
                    p.onCity('');
                    requestAnimationFrame(() => {
                      setPlace(choice);
                      map.current?.flyTo({
                        center: [choice.lon, choice.lat],
                        zoom: 5,
                        ...northUp,
                        duration: reduced() ? 0 : 1300,
                      });
                    });
                  }}
                />
              )}
              {place && (
                <PlaceInfo
                  place={place}
                  stations={p.stations}
                  listen={p.onStation}
                  close={() => setPlace(undefined)}
                />
              )}
            </>
          )}
          <div className="map-controls">
            <button onClick={reset} title="Обзор России" aria-label="Обзор России">
              <Icon name="home" />
            </button>
            <button
              onClick={() => {
                setSpin(false);
                map.current?.zoomIn({ duration: reduced() ? 0 : 250 });
              }}
              aria-label="Приблизить"
            >
              <Icon name="plus" />
            </button>
            <button
              onClick={() => {
                setSpin(false);
                map.current?.zoomOut({ duration: reduced() ? 0 : 250 });
              }}
              aria-label="Отдалить"
            >
              <Icon name="minus" />
            </button>
            <button
              onClick={() => {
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
