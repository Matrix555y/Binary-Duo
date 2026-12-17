import type { Map as LibreMap } from 'maplibre-gl';
import { pose, smooth } from './camera';
import { BAR } from './show.config';
import type { Genre } from '../lib/data';
import { GENRES, byCity } from '../lib/data';
import { cast } from './camera';

export function projection(root: HTMLElement, map: LibreMap) {
  map.stop();
  const maxPitch = map.getMaxPitch();
  const sky = map.getSky();
  map.setSky({ ...sky, 'atmosphere-blend': 0 });
  const snapshot = {
    center: map.getCenter(),
    zoom: map.getZoom(),
    pitch: map.getPitch(),
    bearing: map.getBearing(),
    padding: map.getPadding(),
  };
  const controls = [
    map.dragPan,
    map.scrollZoom,
    map.touchZoomRotate,
    map.keyboard,
    map.doubleClickZoom,
    map.boxZoom,
  ].filter((c) => c.isEnabled());
  controls.forEach((c) => c.disable());
  map.setMaxPitch(Math.max(maxPitch, 40));
  map.resize();
  const globe = map.getContainer();
  const oldOpacity = globe.style.opacity;
  globe.dataset.film = '';
  const layers = [
    'major',
    'minor',
    'cities',
    'glow',
    'city-names',
    'radio',
    'radio-clusters',
    'radio-cluster-count',
    'route',
    'selection',
    'concerts',
    'concert-count',
    'concert-halo',
    'on-air',
    'regions',
  ]
    .filter((id) => map.getLayer(id))
    .map((id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible'] as const);
  layers.forEach(([id]) =>
    map.setLayoutProperty(id, 'visibility', id === 'regions' ? 'visible' : 'none')
  );
  const paints = [
    ['regions', 'fill-opacity'],
    ['regions', 'fill-color'],
    ['region-lines', 'line-color'],
    ['region-lines', 'line-opacity'],
    ['borders', 'line-opacity'],
  ].map(([id, key]) => ({ id, key, value: map.getPaintProperty(id, key) }));
  map.setPaintProperty('borders', 'line-opacity', 0.16);
  map.setPaintProperty('region-lines', 'line-color', '#6fffc1');
  map.setPaintProperty('region-lines', 'line-opacity', 0.45);
  let filter: string | undefined;
  let previousBar = -1,
    previousWidth = 0,
    previousHeight = 0;
  function set(bar: number, alpha: number, genre?: Genre) {
    const w = root.clientWidth,
      h = root.clientHeight;
    if (filter !== (genre || '')) {
      filter = genre || '';
      const color = genre ? GENRES[genre][1] : '#24f4a6';
      map.setPaintProperty(
        'regions',
        'fill-color',
        genre
          ? [
              'case',
              ['in', ['get', 'name'], ['literal', byCity(cast, genre).map((c) => c.city.region)]],
              color,
              '#102748',
            ]
          : color
      );
      map.setPaintProperty('regions', 'fill-opacity', genre ? 0.41 : 0.095);
    }
    globe.style.opacity = String(alpha);
    const vertical = w <= h;
    const c = pose(bar * BAR);
    const outro = smooth((bar - 12.72) / 0.83);
    const x = vertical ? 0.5 : 0.716 - 0.216 * outro;
    const y = vertical ? 0.326 + 0.54 * outro : 0.5 + 0.49 * outro;
    const frame = vertical ? Math.min(w * 0.443, h * 0.246) : Math.min(w * 0.248, h * 0.41);
    // Invert the perspective silhouette of MapLibre's unit globe. Compensate
    // for the local Mercator scale so northern latitudes don't pump the zoom.
    const r = frame * 2 ** (c.zoom - 1.79) * (1 + outro * (vertical ? 0.08 : 0.15));
    const d = h * 1.5;
    const radius = r * (Math.sqrt(1 + (r / d) ** 2) + r / d);
    c.zoom = Math.min(
      3.92,
      Math.log2((radius * 2 * Math.PI * Math.cos((c.center[1] * Math.PI) / 180)) / 512)
    );
    if (previousBar !== bar || previousWidth !== w || previousHeight !== h) {
      if (previousWidth !== w || previousHeight !== h) map.resize();
      previousBar = bar;
      previousWidth = w;
      previousHeight = h;
      map.jumpTo({
        ...c,
        padding: {
          left: w * Math.max(0, 2 * x - 1),
          right: 0,
          bottom: h * Math.max(0, 1 - 2 * y),
          top: h * Math.max(0, 2 * y - 1),
        },
      });
    }
    return { x: x * w, y: y * h, r };
  }
  return {
    set,
    close() {
      globe.removeAttribute('data-film');
      globe.style.opacity = oldOpacity;
      if (!map.getCanvas()?.isConnected) return;
      map.stop();
      map.jumpTo(snapshot);
      map.setMaxPitch(maxPitch);
      map.setSky(sky);
      controls.forEach((c) => c.enable());
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      for (const { id, key, value } of paints) map.setPaintProperty(id, key, value);
      layers.forEach(([id, value]) => map.setLayoutProperty(id, 'visibility', value));
    },
  };
}

export function focusStage(root: HTMLElement, onKey: (e: KeyboardEvent) => void) {
  const previous = document.activeElement;
  const siblings = [...document.querySelectorAll<HTMLElement>('#root > *')].filter(
    (el) => !el.contains(root) && !el.inert
  );
  siblings.forEach((el) => {
    el.inert = true;
  });
  root.focus({ preventScroll: true });
  function key(e: KeyboardEvent) {
    if (e.key === 'Tab') {
      const items = [
        ...root.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],summary,input'),
      ].filter((el) => el.getClientRects().length);
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (i < 0 || (!e.shiftKey && i === items.length - 1) || (e.shiftKey && i === 0)) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0].focus();
      }
    } else onKey(e);
  }
  window.addEventListener('keydown', key);
  return () => {
    siblings.forEach((el) => {
      el.inert = false;
    });
    window.removeEventListener('keydown', key);
    if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body)
      previous.focus({ preventScroll: true });
    else
      document
        .querySelector<HTMLElement>('.tune .brand,header .brand')
        ?.focus({ preventScroll: true });
  };
}
