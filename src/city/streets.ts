import type { StyleSpecification } from 'maplibre-gl';
export const schematic: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'night', type: 'background', paint: { 'background-color': '#101c32' } }],
};
export async function streetStyle(signal: AbortSignal) {
  const response = await fetch('https://tiles.openfreemap.org/styles/liberty', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw Error('Style unavailable');
  const style: StyleSpecification = await response.json();
  style.light = { anchor: 'viewport', position: [1.2, 215, 42], color: '#c6ecff', intensity: 0.48 };
  for (const layer of style.layers) {
    const id = layer.id;
    if (layer.type === 'background') layer.paint = { 'background-color': '#101c32' };
    if (layer.type === 'fill') {
      const color =
        id === 'water'
          ? '#084678'
          : /park|wood|grass|cemetery/.test(id)
            ? '#105144'
            : id === 'building'
              ? '#304968'
              : '#122943';
      layer.paint = {
        'fill-color': color,
        ...(id === 'building' ? { 'fill-outline-color': '#0b2138' } : {}),
      };
    }
    if (layer.type === 'fill-extrusion') {
      layer.paint = {
        ...layer.paint,
        'fill-extrusion-color': [
          'interpolate',
          ['linear'],
          ['coalesce', ['get', 'render_height'], 0],
          0,
          '#314760',
          22,
          '#476887',
          80,
          '#6491ae',
        ],
        'fill-extrusion-vertical-gradient': true,
        'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 0.88, 17, 0.98],
      };
    }
    if (layer.type === 'line') {
      const color = /water/.test(id)
        ? '#174c78'
        : /casing|outline/.test(id)
          ? '#162339'
          : /primary|motorway|trunk/.test(id)
            ? '#8ab3ca'
            : /rail|path|track/.test(id)
              ? '#455a75'
              : /secondary|tertiary/.test(id)
                ? '#6388a8'
                : '#42627f';
      layer.paint = { ...layer.paint, 'line-color': color };
    }
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      if (id.startsWith('poi_')) {
        delete layer.layout['icon-image'];
        layer.layout['text-padding'] = 5;
      }
      if (id.startsWith('highway-name-')) {
        layer.layout['text-size'] = ['interpolate', ['linear'], ['zoom'], 13, 12, 16, 14, 18, 16];
        layer.layout['text-padding'] = 4;
      }
      if (!id.includes('shield'))
        layer.layout['text-field'] = [
          'coalesce',
          ['get', 'name:ru'],
          ['get', 'name_ru'],
          ['get', 'name'],
        ];
      layer.paint = {
        ...layer.paint,
        'text-color': id.startsWith('poi_') ? '#b9dfec' : /water/.test(id) ? '#99dbff' : '#f4f7ff',
        'text-halo-color': '#0a1a31',
        'text-halo-width': 1.7,
        'text-halo-blur': 0.35,
      };
    }
  }
  return style;
}
