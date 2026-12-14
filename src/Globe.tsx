import { useEffect, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import countries from 'i18n-iso-countries';
import ru from 'i18n-iso-countries/langs/ru.json';
import { cities, byCity, GENRES, type Band, type Genre } from './lib/data';
import type { Station } from './lib/radio';

countries.registerLocale(ru);
const geo = feature(world as never, (world as any).objects.countries) as unknown as GeoJSON.FeatureCollection;
const MAJOR = ['643', '840', '124', '076', '036', '156', '356'];
const collection = (f: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: 'FeatureCollection', features: f });
const point = (lon: number, lat: number, properties: object): GeoJSON.Feature => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } });

// Подпись ставим в центр самого крупного куска страны
function anchor(g: GeoJSON.Geometry): [number, number] {
  const rings = g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]) : [];
  const r = rings.sort((a, b) => b.length - a.length)[0] ?? [[0, 0]];
  const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

interface Props { bands: Band[]; genre: string; stations: Station[]; focus: string; onCity(id: string): void; onStation(s: Station): void }

export default function Globe(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Map>();
  const cb = useRef(p); cb.current = p;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const m = new maplibregl.Map({
      container: el.current!, center: [75, 58], zoom: Math.log2(Math.max(200, Math.min(el.current!.clientWidth, el.current!.clientHeight) * 0.88) / 210), attributionControl: false,
      style: {
        version: 8, projection: { type: 'globe' }, sources: {},
        layers: [{ id: 'sea', type: 'background', paint: { 'background-color': '#10233f' } }],
      },
    });
    map.current = m;
    const labels: { node: HTMLElement; min: number }[] = [];
    const label = (text: string, at: [number, number], min: number, cls: string) => {
      const node = document.createElement('div');
      const inner = node.appendChild(document.createElement('span'));
      inner.className = 'label ' + cls; inner.textContent = text;
      labels.push({ node: inner, min });
      new maplibregl.Marker({ element: node, opacityWhenCovered: '0' }).setLngLat(at).addTo(m);
    };
    const zoomLabels = () => labels.forEach((l) => l.node.classList.toggle('off', m.getZoom() < l.min));

    m.on('load', () => {
      m.addSource('land', { type: 'geojson', data: geo });
      m.addLayer({ id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': ['case', ['==', ['id'], '643'], '#3b4f86', '#253a5e'] } });
      m.addLayer({ id: 'borders', type: 'line', source: 'land', paint: { 'line-color': '#6f8fc4', 'line-opacity': 0.45, 'line-width': 0.7 } });
      for (const id of ['radio', 'cities']) m.addSource(id, { type: 'geojson', data: collection([]) });
      m.addLayer({ id: 'radio', type: 'circle', source: 'radio', paint: { 'circle-color': '#8dffb0', 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.6, 6, 6], 'circle-opacity': 0.85 } });
      m.addLayer({ id: 'glow', type: 'circle', source: 'cities', paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['*', 18, ['sqrt', ['get', 'n']]], 'circle-blur': 1, 'circle-opacity': 0.75 } });
      m.addLayer({ id: 'cities', type: 'circle', source: 'cities', paint: { 'circle-color': ['get', 'color'], 'circle-radius': ['*', 6, ['sqrt', ['get', 'n']]], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
      for (const f of geo.features) {
        const id = String(f.id);
        const name = countries.getName(id, 'ru');
        if (name) label(name, anchor(f.geometry), MAJOR.includes(id) ? 0 : 2.6, 'country');
      }
      cities.forEach((c) => label(c.name, [c.lon, c.lat], 3.2, 'city'));
      zoomLabels();
      m.on('click', 'cities', (e) => cb.current.onCity(e.features![0].properties.id));
      m.on('click', 'radio', (e) => cb.current.onStation(cb.current.stations[e.features![0].properties.i]));
      for (const l of ['cities', 'radio']) {
        m.on('mouseenter', l, () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', l, () => (m.getCanvas().style.cursor = ''));
      }
      setReady(true);
    });
    m.on('zoom', zoomLabels);

    // Глобус крутится, пока его не тронули
    let last = 0, frame = 0, touched = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const spin = (t: number) => {
      if (touched) return;
      const c = m.getCenter();
      if (cb.current.focus) return;
      if (last) m.jumpTo({ center: [c.lng + Math.min(t - last, 60) * 0.002, c.lat] });
      last = t; frame = requestAnimationFrame(spin);
    };
    frame = requestAnimationFrame(spin);
    const stop = () => { touched = true; };
    ['pointerdown', 'wheel', 'keydown'].forEach((e) => el.current!.addEventListener(e, stop, { passive: true }));
    return () => { stop(); cancelAnimationFrame(frame); m.remove(); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const set = (id: string, f: GeoJSON.Feature[]) => (map.current!.getSource(id) as GeoJSONSource).setData(collection(f));
    set('cities', byCity(p.bands, p.genre).map((x) => point(x.city.lon, x.city.lat, { id: x.city.id, n: x.bands.length, color: GENRES[x.bands[0].genre as Genre][1] })));
    set('radio', p.stations.map((s, i) => point(s.geo_long, s.geo_lat, { i })));
  }, [ready, p.bands, p.genre, p.stations]);

  useEffect(() => {
    const c = cities.find((x) => x.id === p.focus);
    if (c) map.current?.flyTo({ center: [c.lon, c.lat], zoom: 4.5, duration: 1800 });
  }, [p.focus]);

  return <div ref={el} className="globe" />;
}
