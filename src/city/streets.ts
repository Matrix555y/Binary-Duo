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
  for (const layer of style.layers) {
    const id = layer.id;
    if (layer.type === 'background') layer.paint = { 'background-color': '#101c32' };
    if (layer.type === 'fill') {
      const color =
        id === 'water'
          ? '#063766'
          : /park|wood|grass|cemetery/.test(id)
            ? '#0f493d'
            : id === 'building'
              ? '#405873'
              : '#122943';
      layer.paint = { 'fill-color': color };
    }
    if (layer.type === 'fill-extrusion') {
      layer.paint = {
        ...layer.paint,
        'fill-extrusion-color': '#496582',
        'fill-extrusion-opacity': 0.82,
      };
    }
    if (layer.type === 'line') {
      const color = /water/.test(id)
        ? '#174c78'
        : /casing|outline/.test(id)
          ? '#162339'
          : /primary|motorway|trunk/.test(id)
            ? '#648cac'
            : /rail|path|track/.test(id)
              ? '#45617c'
              : '#446a8b';
      layer.paint = { ...layer.paint, 'line-color': color };
    }
    if (layer.type === 'symbol' && layer.layout?.['text-field']) {
      if (id.startsWith('poi_')) delete layer.layout['icon-image'];
      if (!id.includes('shield'))
        layer.layout['text-field'] = [
          'coalesce',
          ['get', 'name:ru'],
          ['get', 'name_ru'],
          ['get', 'name'],
        ];
      layer.paint = {
        ...layer.paint,
        'text-color': '#f4f7ff',
        'text-halo-color': '#0a1a31',
        'text-halo-width': 1.4,
      };
    }
  }
  return style;
}
