import type { Map as LibreMap } from 'maplibre-gl';
import { bands, byCity, GENRES, mainGenre, type Genre } from '../lib/data';
import { localNavigator } from '../lib/localNavigator';
import { story, smooth } from './camera';
import { BAR } from './show.config';

const cities = byCity(bands, '');
const palette = (Object.keys(GENRES) as Genre[])
  .filter((g) => bands.some((b) => b.genre === g))
  .slice(0, 8);
const request = story.west.city.name + '   →   ' + story.east.city.name;
const query = story.hub.city.name + ' · ' + GENRES[mainGenre(story.hub.bands)][0];
const result = localNavigator(query, {
  genre: '',
  cityId: '',
  regionId: '',
  tourCityIds: [],
  concertDays: 14,
});
const count = result.actions.flatMap((a) => (a.type === 'show_bands' ? a.bandIds : [])).length;
const label = (n: number) =>
  n +
  ' ' +
  ({ one: 'группа', few: 'группы', many: 'групп' }[
    new Intl.PluralRules('ru').select(n) as 'one' | 'few' | 'many'
  ] || 'групп');
function set(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
const fmt = new Intl.NumberFormat('ru');
const stars = Array.from({ length: 320 }, (_, i) => ({
  x: Math.sin(i * 12.7),
  y: Math.cos(i * 21.35),
  z: (i * 0.618034) % 1,
}));
export function scenes(root: HTMLElement, map: LibreMap, reduced: boolean) {
  const cinema = root.classList.contains('cinema');
  const canvas = root.querySelector('canvas')!,
    g = canvas.getContext('2d')!;
  const caption = root.querySelector<HTMLElement>('.show-caption')!,
    heading = caption.querySelector('h2')!,
    note = caption.querySelector('p')!,
    tag = caption.querySelector('small')!;
  const globe = map.getContainer();
  const oldVisibility = map.getLayoutProperty('regions', 'visibility') || 'visible';
  map.setLayoutProperty('regions', 'visibility', 'visible');
  const oldOpacity = map.getPaintProperty('regions', 'fill-opacity');
  const oldColor = map.getPaintProperty('regions', 'fill-color');
  let phase = -1,
    brightness = -1;
  const delta = Math.min(devicePixelRatio, 1.35);
  let w = 0,
    h = 0;
  function resize() {
    w = root.clientWidth;
    h = root.clientHeight;
    canvas.width = w * delta;
    canvas.height = h * delta;
    g.setTransform(delta, 0, 0, delta, 0, 0);
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  function dot(x: number, y: number, r: number, color: string, opacity = 1, stroke = false) {
    g.globalAlpha = opacity;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (stroke) {
      g.strokeStyle = color;
      g.lineWidth = 1.3;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  function frame(bar: number) {
    const light = Math.round(smooth((bar - 1.6) / 1.8) * 20);
    if (light !== brightness) {
      map.setPaintProperty('regions', 'fill-opacity', 0.24 + light * 0.035);
      brightness = light;
    }
    const beat = bar * 4;
    const intro = bar < 3.35,
      end = bar >= 13;
    const west = bar >= 3.65 && bar < 5.55,
      east = bar >= 7.65 && bar < 9.65;
    const city = west ? story.west : east ? story.east : undefined;
    const genres = bar >= 10 && bar < 12,
      tour = bar >= 12 && !end;
    const genreIndex = genres ? Math.floor(beat - 40) % palette.length : -1;
    const genre = palette[genreIndex];
    const color = genre ? GENRES[genre][1] : '#e5ff65';
    if (phase !== genreIndex) {
      map.setPaintProperty(
        'regions',
        'fill-color',
        genre
          ? [
              'case',
              ['in', ['get', 'name'], ['literal', byCity(bands, genre).map((c) => c.city.region)]],
              color,
              '#40355f',
            ]
          : oldColor
      );
      phase = genreIndex;
    }
    const bars = smooth(bar) * smooth(14 - bar);
    const gate = Math.max(0, Math.min(h * 0.18, (h - w / 2.39) / 2));
    root.style.setProperty('--lid', bars * (w < h ? h * 0.085 : gate) + 'px');
    root.style.setProperty(
      '--fade',
      String(1 - smooth(bar / (cinema ? 0.42 : 1.1)) + (cinema ? smooth((bar - 13.8) * 5) : 0))
    );
    const cut = reduced ? Math.min(...[4, 8, 12].map((b) => smooth(Math.abs(bar - b) * 4))) : 1;
    globe.style.opacity = String(smooth(cinema ? bar / 0.65 : (bar - 0.15) / 1.25) * cut);
    g.clearRect(0, 0, w, h);
    if (bar < 3.5 || end) {
      const alpha = intro ? smooth(3.5 - bar) : smooth(bar - 13);
      for (const star of stars) {
        const z = star.z * (reduced ? 1 : 1 + bar * 0.035);
        const dx = star.x * w * z,
          dy = star.y * h * z;
        if (Math.hypot(dx, dy) < Math.min(w, h) * 0.44 && bar > 1) continue;
        dot(
          w / 2 + dx,
          h / 2 + dy,
          0.25 + star.z * 0.82,
          '#d7dcff',
          alpha * (0.22 + 0.56 * star.z) * smooth(bar * 3)
        );
      }
    }
    const showPoints = smooth(bar - 1.6) * smooth((14 - bar) * 2);
    const mid = map.getCenter();
    for (const entry of cities) {
      const { lon, lat } = entry.city;
      const angle = ((lon - mid.lng) * Math.PI) / 180;
      const cos =
        Math.cos((lat * Math.PI) / 180) * Math.cos((mid.lat * Math.PI) / 180) * Math.cos(angle) +
        Math.sin((lat * Math.PI) / 180) * Math.sin((mid.lat * Math.PI) / 180);
      if (cos < 0.18) continue;
      const { x, y } = map.project([lon, lat]);
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const active = !genre || entry.bands.some((b) => b.genre === genre);
      const r = 2 + Math.sqrt(entry.bands.length) * 1.3;
      const pulse = reduced ? 0 : Math.exp(-(beat % 1) * 4) * smooth((cos - 0.84) * 7);
      const tone = genre ? color : GENRES[mainGenre(entry.bands)][1];
      const intensity = showPoints * cut * (active ? 1 : 0.17) * smooth((cos - 0.18) * 4);
      dot(x, y, r * (2.5 + pulse), tone, 0.13 * intensity);
      dot(x, y, r, tone, intensity);
      dot(x, y, r, '#fff', 0.8 * intensity, true);
      if (!reduced && bar >= 5 && bar < 8) dot(x, y, r + 20 * (1 - pulse), tone, pulse * 0.8, true);
    }
    let anchor = 0;
    if (city) {
      const age = bar - (west ? 4 : 8),
        lock = smooth(1 + (age * BAR) / 0.6);
      const { x, y } = map.project([city.city.lon, city.city.lat]);
      const r = reduced ? 24 : 22 + (1 - lock) * 54;
      const alpha = smooth((age + 0.35) * 5) * smooth((1.55 - age) * 4) * cut;
      anchor = w < 710 ? 0 : Math.max(-55, Math.min(55, x - w / 2));
      dot(x, y, r, '#f8f6ff', alpha, true);
      if (age >= 0 && !reduced)
        dot(x, y, 22 + age * 100, '#e5ff65', alpha * (1 - smooth(age)), true);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        dot(x + (r + 6) * Math.cos(a), y + (r + 6) * Math.sin(a), 2, color, alpha);
      }
      if (east && age > 0 && !reduced)
        dot(x, y, age * Math.min(w, h) * 0.38, '#bdaeef', 0.22 * (1 - smooth(age)), false);
    }
    const travel = reduced ? 1 : smooth((bar - 12) / 0.84);
    if (tour && story.route.legs.length) {
      const line = story.route.legs[0].coordinates;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.lineWidth = 2.8;
      g.strokeStyle = color;
      g.shadowBlur = 14;
      g.shadowColor = color;
      g.globalAlpha = cut;
      g.beginPath();
      const edge = (line.length - 1) * (reduced ? 1 : travel);
      let head;
      for (let i = 0; i <= Math.ceil(edge); i++) {
        const f = Math.min(i, edge),
          j = Math.floor(f),
          p = line[j],
          next = line[j + 1] || p;
        head = map.project([p[0] + (next[0] - p[0]) * (f - j), p[1] + (next[1] - p[1]) * (f - j)]);
        if (i) g.lineTo(head.x, head.y);
        else g.moveTo(head.x, head.y);
      }
      g.stroke();
      g.shadowBlur = 0;
      if (head) dot(head.x, head.y, 5, '#fff', cut);
    }
    let title = '',
      sub = '',
      kicker = '',
      opacity = 1;
    if (intro || end) {
      title = 'ЗВУКОРБИТА';
      kicker = end
        ? cities.length + ' городов   /   ' + label(bands.length)
        : '01   /   МУЗЫКАЛЬНЫЙ АТЛАС';
      sub = end ? 'Нажмите, чтобы исследовать' : 'Музыкальная карта России';
      opacity = end ? smooth((bar - 13) * 4) : smooth((bar - 1) * 1.8) * smooth((3.35 - bar) * 2);
    } else if (city) {
      const style = mainGenre(city.bands);
      title = city.city.name;
      sub = city.bands.find((b) => b.genre === style)!.name;
      kicker =
        (west ? 'ЗАПАД' : 'ВОСТОК') +
        '   /   ' +
        label(city.bands.length) +
        '   /   ' +
        GENRES[style][0];
      opacity = smooth((bar - (west ? 3.77 : 7.77)) * 4) * smooth(((west ? 5.55 : 9.65) - bar) * 3);
    } else if (genres) {
      kicker = bar < 11 ? 'ПОИСК ПО ЖАНРАМ' : 'НАВИГАТОР';
      title = bar < 11 ? GENRES[genre][0] : story.hub.city.name;
      sub =
        bar < 11
          ? ''
          : bar < 11.62 && !reduced
            ? query.slice(0, Math.ceil(((bar - 11) * query.length) / 0.62)) + '▏'
            : GENRES[mainGenre(story.hub.bands)][0] + ' · ' + label(count);
      opacity = reduced ? 1 : 0.65 + 0.35 * smooth((beat % 1) * 3);
    } else if (tour) {
      title = fmt.format(Math.round(story.route.km * travel)) + ' км';
      kicker = story.west.city.name + '   →   ' + story.east.city.name;
      sub = 'Планируйте туры и находите группы для разогрева';
      opacity = smooth((bar - 12) * 6) * smooth((13 - bar) * 6);
    } else if (bar > 5.55 && bar < 7.65) {
      kicker = 'НА ВОСТОК';
      title = '';
      sub = request;
      opacity = smooth((bar - 5.55) * 2) * smooth((7.65 - bar) * 2);
    }
    caption.dataset.scene = city ? 'city' : intro || end ? 'brand' : genres ? 'genre' : 'tour';
    caption.style.opacity = String(opacity * cut);
    caption.style.transform =
      'translate3d(' + anchor + 'px,' + (reduced ? 0 : 12 * (1 - opacity)) + 'px,0)';
    caption.style.setProperty('--tone', color);
    set(heading, title);
    set(tag, kicker);
    set(note, sub);
  }
  return {
    frame,
    close() {
      observer.disconnect();
      globe.style.removeProperty('opacity');
      if (map.getCanvas()?.isConnected) {
        map.setPaintProperty('regions', 'fill-color', oldColor);
        map.setPaintProperty('regions', 'fill-opacity', oldOpacity);
        map.setLayoutProperty('regions', 'visibility', oldVisibility);
      }
    },
  };
}
