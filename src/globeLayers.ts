import type { Map as LibreMap, SymbolLayerSpecification } from 'maplibre-gl';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { earthLayer } from './earthLayer';
import { unwrapRing } from './lib/antimeridian';
import countries from 'i18n-iso-countries';
import ru from 'i18n-iso-countries/langs/ru.json';
import regionText from './geo/russia-regions.geojson?raw';

countries.registerLocale(ru);
const land = feature(
  world as never,
  world.objects.countries as never
) as unknown as GeoJSON.FeatureCollection;
for (const f of land.features) {
  const g = f.geometry;
  if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map((p) => p.map(unwrapRing));
  if (g.type === 'Polygon') g.coordinates = g.coordinates.map(unwrapRing);
}
export const regions: GeoJSON.FeatureCollection = JSON.parse(regionText);
import { collection, point } from './mapFeatures';
const major: Record<string, [string, number, number]> = {
  '643': ['Россия', 94, 65],
  '840': ['США', -99, 39],
  '076': ['Бразилия', -53, -12],
  '124': ['Канада', -105, 58],
  '036': ['Австралия', 134, -25],
  '156': ['Китай', 102, 36],
  '356': ['Индия', 79, 23],
};
function countryLabels() {
  const labels: GeoJSON.Feature[] = [];
  for (const f of land.features) {
    const id = String(f.id).padStart(3, '0');
    if (major[id]) {
      const [name, lon, lat] = major[id];
      labels.push(point([lon, lat], { name, major: true }));
      continue;
    }
    const name = countries.getName(id, 'ru', { select: 'alias' });
    const g = f.geometry;
    const rings =
      g.type === 'Polygon'
        ? [g.coordinates[0]]
        : g.type === 'MultiPolygon'
          ? g.coordinates.map((p) => p[0])
          : [];
    const ring = rings.sort((a, b) => b.length - a.length)[0];
    if (!name || !ring) continue;
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]);
    labels.push(
      point([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], {
        name,
        major: false,
      })
    );
  }
  return collection(labels);
}
function labelLayer(
  id: string,
  source: string,
  minzoom: number,
  city = false
): SymbolLayerSpecification {
  return {
    id,
    type: 'symbol',
    source,
    minzoom,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Arial'],
      'text-size': city ? ['interpolate', ['linear'], ['zoom'], 0, 11.5, 3, 13, 6, 16] : 12,
      ...(city && { 'symbol-sort-key': ['-', 0, ['get', 'n']] as ['-', number, ['get', string]] }),
      'text-anchor': city ? 'top' : 'center',
      'text-offset': city ? [0, 1.1] : [0, 0],
      'text-padding': 4,
    },
    paint: {
      'text-color': city ? '#ffffff' : '#e0d8f8',
      'text-halo-color': '#172739',
      'text-halo-width': city ? 2 : 1,
    },
  };
}
export function addLayers(m: LibreMap) {
  m.addSource('land', { type: 'geojson', data: land });
  m.addLayer({ id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#104449' } });
  m.addLayer(earthLayer(m));
  m.addLayer({
    id: 'borders',
    type: 'line',
    source: 'land',
    paint: { 'line-color': '#41b8e3', 'line-opacity': 0.48, 'line-width': 0.6 },
  });
  m.addSource('regions', { type: 'geojson', data: regions, promoteId: 'name' });
  m.addLayer({
    id: 'regions',
    type: 'fill',
    source: 'regions',
    paint: {
      'fill-color': [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        '#55ddc5',
        [
          'interpolate',
          ['linear'],
          ['coalesce', ['feature-state', 'count'], 0],
          0,
          '#175754',
          1,
          '#207e71',
          8,
          '#49cda2',
        ],
      ],
      'fill-opacity': [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        0.56,
        [
          'interpolate',
          ['linear'],
          ['coalesce', ['feature-state', 'count'], 0],
          0,
          0.04,
          1,
          0.16,
          15,
          0.31,
        ],
      ],
    },
  });
  m.addLayer({
    id: 'region-lines',
    type: 'line',
    source: 'regions',
    paint: {
      'line-color': '#48ffcc',
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.44, 4, 0.83],
      'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 4, 1.1],
    },
  });
  m.addLayer({
    id: 'selection',
    type: 'line',
    source: 'regions',
    filter: ['==', 'name', ''],
    paint: { 'line-color': '#d9ff45', 'line-width': 2 },
  });
  for (const id of ['cities', 'route', 'on-air'])
    m.addSource(id, { type: 'geojson', data: collection([]) });
  m.addSource('concerts', {
    type: 'geojson',
    data: collection([]),
    cluster: true,
    clusterRadius: 61,
    clusterMaxZoom: 8,
    clusterProperties: { total: ['+', ['get', 'count']] },
  });
  m.addSource('radio', {
    type: 'geojson',
    data: collection([]),
    cluster: true,
    clusterRadius: 41,
    clusterMaxZoom: 7,
  });
  m.addLayer({
    id: 'route-shine',
    type: 'line',
    source: 'route',
    paint: { 'line-color': '#bdff64', 'line-width': 10, 'line-blur': 8, 'line-opacity': 0.64 },
  });
  m.addLayer({
    id: 'route',
    type: 'line',
    source: 'route',
    paint: { 'line-color': '#d9ff45', 'line-width': 2.5, 'line-opacity': 0.95 },
  });
  m.addLayer({
    id: 'radio',
    type: 'circle',
    source: 'radio',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': '#d9ff45',
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 2, 6, 5],
      'circle-opacity': 0.9,
    },
  });
  m.addLayer({
    id: 'radio-clusters',
    type: 'circle',
    source: 'radio',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#b3cd23',
      'circle-radius': ['step', ['get', 'point_count'], 4, 15, 6, 50, 8],
      'circle-opacity': 0.28,
      'circle-stroke-width': 1,
      'circle-stroke-color': '#b3f8f97a',
    },
  });
  m.addLayer({
    id: 'radio-cluster-count',
    type: 'symbol',
    minzoom: 2.6,
    source: 'radio',
    filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-font': ['Arial'],
      'text-size': 9,
      'text-allow-overlap': false,
      'text-ignore-placement': true,
    },
    paint: { 'text-color': '#f0ff9a' },
  });
  m.addLayer({
    id: 'on-air',
    type: 'circle',
    source: 'on-air',
    paint: {
      'circle-radius': 8,
      'circle-color': '#d9ff45',
      'circle-stroke-color': '#fff',
      'circle-stroke-width': 2,
      'circle-opacity': 0.95,
    },
  });
  m.addLayer({
    id: 'glow',
    type: 'circle',
    source: 'cities',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': ['min', 24, ['*', 6, ['sqrt', ['get', 'size']]]],
      'circle-blur': 1,
      'circle-opacity': 0.6,
    },
  });
  m.addLayer({
    id: 'cities',
    type: 'circle',
    source: 'cities',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        1,
        ['min', 8, ['*', 2.45, ['sqrt', ['get', 'size']]]],
        4,
        ['min', 13, ['*', 3.3, ['sqrt', ['get', 'size']]]],
      ],
      'circle-stroke-color': '#f2f7f5',
      'circle-stroke-width': 1.2,
    },
  });
  m.addSource('lights', { type: 'geojson', data: collection([]) });
  m.addLayer(
    {
      id: 'night-lights',
      type: 'circle',
      source: 'lights',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 3, 1.1, 6, 2.1],
        'circle-color': '#ffd593',
        'circle-blur': 0.56,
        'circle-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.86, 4, 0.63, 7, 0],
      },
    },
    'selection'
  );
  m.addSource('names', { type: 'geojson', data: countryLabels() });
  for (const [id, min, large] of [
    ['major', 0, true],
    ['minor', 2.6, false],
  ] as const) {
    m.addLayer({ ...labelLayer(id, 'names', min), filter: ['==', 'major', large] });
  }
  m.addLayer(labelLayer('city-names', 'cities', 0, true));
  m.addLayer({
    id: 'concert-halo',
    type: 'circle',
    source: 'concerts',
    layout: { visibility: 'none' },
    paint: {
      'circle-radius': ['+', 7, ['coalesce', ['get', 'radius'], 17]],
      'circle-color': '#ffad85',
      'circle-blur': 1,
      'circle-opacity': 0.6,
    },
  });
  m.addLayer({
    id: 'concerts',
    type: 'circle',
    source: 'concerts',
    layout: { visibility: 'none' },
    paint: {
      'circle-radius': ['coalesce', ['get', 'radius'], 17],
      'circle-color': ['case', ['has', 'cluster_id'], '#dcff52', '#ffad85'],
      'circle-stroke-width': 1.3,
      'circle-stroke-color': '#fff2e6',
    },
  });
  m.addLayer({
    id: 'concert-count',
    type: 'symbol',
    source: 'concerts',
    layout: {
      visibility: 'none',
      'text-field': ['to-string', ['coalesce', ['get', 'total'], ['get', 'count']]],
      'text-font': ['Arial'],
      'text-size': 11,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: { 'text-color': '#261123' },
  });
}
