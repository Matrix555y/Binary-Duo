import type { Map as LibreMap } from 'maplibre-gl';
import { GENRES, mainGenre } from '../lib/data';
import { lightweight } from '../lib/device';
import { story, smooth } from './camera';
import { BAR } from './show.config';
import { ranking, cameraBar, cue } from './timeline';
import { projection } from './stage';
import { stars } from './sky';
import type { Score } from './player';

const TAU = Math.PI * 2;
const points = ranking.map((entry) => ({ ...entry, tone: GENRES[mainGenre(entry.bands)][1] }));
export function scenes(root: HTMLElement, map: LibreMap | undefined, reduced: boolean) {
  const stage = map && projection(root, map);
  const container = root.parentElement!;
  const sky = document.createElement('canvas'),
    halo = document.createElement('div');
  sky.className = 'film-sky';
  halo.className = 'film-aura';
  container.prepend(sky, halo);
  const canvas = root.querySelector('canvas')!,
    g = canvas.getContext('2d')!;
  const caption = root.querySelector<HTMLElement>('.show-caption')!;
  const progress = root.querySelector<HTMLElement>('.show-progress i')!;
  const dpr = Math.min(devicePixelRatio, lightweight ? 1 : 1.55);
  let w = 0,
    h = 0;
  function resize() {
    w = root.clientWidth;
    h = root.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars(sky);
  }
  resize();
  const observer = new ResizeObserver(() => {
    if (w !== root.clientWidth || h !== root.clientHeight) resize();
  });
  observer.observe(root);
  function dot(x: number, y: number, r: number, color: string, alpha: number, ring = false) {
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    if (ring) {
      g.lineWidth = 1.2;
      g.strokeStyle = color;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  function beacon(x: number, y: number, r: number, tone: string, a: number) {
    const light = g.createRadialGradient(x, y, 0, x, y, 5 * r);
    light.addColorStop(0, tone);
    light.addColorStop(0.21, tone + '77');
    light.addColorStop(1, tone + '00');
    g.globalAlpha = a;
    g.fillStyle = light;
    g.fillRect(x - 5 * r, y - 5 * r, r * 10, r * 10);
    dot(x, y, r, tone, a);
    dot(x, y, r * 0.54, '#ffffff', a);
  }
  function orbit(x: number, y: number, r: number, t: number, alpha: number, bass: number) {
    if (alpha <= 0) return;
    g.save();
    g.translate(x, y);
    g.rotate(-0.29);
    const rx = r * 1.21,
      ry = r * 0.32;
    const color = g.createLinearGradient(-rx, 0, rx, 0);
    color.addColorStop(0, '#52baff');
    color.addColorStop(0.46, '#39fff0');
    color.addColorStop(0.82, '#e3ff52');
    color.addColorStop(1, '#70bcff');
    g.globalAlpha = alpha;
    g.lineWidth = 1.35;
    g.strokeStyle = color;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, -0.7, Math.PI + 0.7);
    g.stroke();
    g.beginPath();
    for (let i = 0; i < 165; i++) {
      const u = (i / 165) * Math.PI;
      const px = rx * Math.cos(u),
        py = ry * Math.sin(u);
      const v =
        (0.45 + 0.32 * Math.sin(i * 12.7 + t * 4) + 0.19 * Math.sin(i * 4.87 - t * 5)) *
        (0.2 + 0.8 * Math.cos(u * 4 - t) ** 12);
      const len = r * (0.008 + v * (0.105 + bass * 0.14));
      g.moveTo(px, py - len);
      g.lineTo(px, py + len * 0.5);
    }
    g.lineWidth = Math.max(1, r * 0.005);
    g.stroke();
    const a = 2.76 - 0.86 * t;
    if (a > 0 && a < Math.PI)
      beacon(rx * Math.cos(a), ry * Math.sin(a), Math.max(3, r * 0.012), '#dbff58', alpha);
    g.restore();
  }
  function drawRoute(t: number, a: number) {
    const line = story.route.legs[0]?.coordinates;
    if (!map || !line || a <= 0) return;
    const end = (line.length - 1) * t;
    g.save();
    g.globalAlpha = a;
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#dcff54';
    g.shadowBlur = 10;
    g.shadowColor = '#bcff60';
    g.beginPath();
    let head;
    for (let i = 0; i <= Math.ceil(end); i++) {
      const n = Math.min(i, end),
        j = Math.floor(n),
        p = line[j],
        q = line[j + 1] || p;
      head = map.project([p[0] + (q[0] - p[0]) * (n - j), p[1] + (q[1] - p[1]) * (n - j)]);
      if (i) g.lineTo(head.x, head.y);
      else g.moveTo(head.x, head.y);
    }
    g.stroke();
    g.restore();
    if (head) beacon(head.x, head.y, 5, '#dcff54', a);
  }
  function frame(bar: number, levels?: ReturnType<Score['levels']>) {
    const { scene, start, end, genre } = cue(bar);
    const studio = scene === 'studio',
      final = scene === 'final',
      title = scene === 'title';
    const age = (bar - start) * BAR,
      remain = (end - bar) * BAR;
    const fade = smooth(age / 0.56) * smooth(remain / 0.43);
    const elapsed = bar * BAR;
    const motion = reduced ? 0 : 1;
    const reveal = studio ? smooth((elapsed - 3.68) / 1.32) : final ? smooth(remain / 0.5) : 1;
    const opacity = reveal * (reduced ? smooth(age / 0.28) * smooth(remain / 0.28) : 1);
    const pulse = motion * Math.exp(-((bar * 4) % 1) * 5);
    const bass = motion * (levels?.bass ?? 0);
    const tone = genre ? GENRES[genre.genre][1] : '#d9ff45';
    progress.style.transform = 'scaleX(' + bar / story.bars + ')';
    caption.style.opacity = String(
      studio ? smooth(elapsed / 0.24) * smooth((4.58 - elapsed) / 1.46) : fade
    );
    caption.style.setProperty('--tone', tone);
    caption.style.transform = studio
      ? 'scale(' + (1 + 0.06 * motion * smooth((elapsed - 3) / 1.5)) + ')'
      : 'translate3d(0,' + motion * (1 - fade) * 14 + 'px,0)';
    if (studio) {
      caption.style.setProperty('--split', String(motion * (1 - smooth((elapsed - 0.45) / 1.03))));
      caption.style.setProperty('--mark', String(smooth((elapsed - 0.45) / 1.03)));
      caption.style.setProperty('--name', String(smooth((elapsed - 1.09) / 0.64)));
      caption.style.setProperty(
        '--draw',
        String(reduced ? 1 : smooth(elapsed / 1.2) - smooth((elapsed - 3) / 1.14))
      );
      caption.style.setProperty('--soften', motion * 5 * smooth((elapsed - 3) / 1.5) + 'px');
    }
    sky.style.opacity = String(
      (studio ? 0.68 + 0.32 * reveal : 0.88) + motion * (levels?.mid ?? 0) * 0.35
    );
    const poseBar = cameraBar(bar, scene, reduced);
    const pos = stage?.set(poseBar, opacity, genre?.genre);
    const x = pos?.x ?? w * 0.5,
      y = pos?.y ?? h * 0.5,
      r = pos?.r ?? 0;
    const scale = (r / 100) * (1 + bass * 0.03);
    halo.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
    halo.style.opacity = String(opacity * smooth(1 - (map?.getPitch() ?? 0) / 2));
    g.clearRect(0, 0, w, h);
    if (!map) return scene;
    if (title || studio)
      orbit(
        x,
        y,
        r,
        reduced ? 1.5 : elapsed - 5,
        opacity * smooth((3.22 - bar) * 2.1) * smooth((bar - 1.38) * 3),
        bass
      );
    const mid = map.getCenter(),
      rad = Math.PI / 180,
      clat = Math.cos(mid.lat * rad),
      slat = Math.sin(mid.lat * rad);
    const alpha = opacity * smooth((bar - 1.36) * 3) * smooth((story.bars - 1 - bar) * 3);
    const selected = scene === 'west' ? story.west : scene === 'east' ? story.east : null;
    if (alpha > 0)
      for (const { city, bands, tone: primary } of points) {
        const lat = city.lat * rad;
        const cos =
          Math.cos(lat) * clat * Math.cos((city.lon - mid.lng) * rad) + Math.sin(lat) * slat;
        if (cos < 0.23) continue;
        const p = map.project([city.lon, city.lat]);
        if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) continue;
        const highlight = selected?.city.id === city.id;
        const size = highlight
          ? 8
          : Math.min(w < 600 ? 4.2 : 7, 1.85 + Math.sqrt(bands.length) * 0.85) *
            (title && w < 600 ? 0.66 : 1);
        const active = !genre || bands.some((b) => b.genre === genre.genre);
        const color = genre || title || highlight ? tone : primary;
        const a = alpha * smooth((cos - 0.23) * 4) * (active ? 1 : 0.08);
        beacon(p.x, p.y, size * (1 + 0.11 * pulse), color, a);
        if (highlight) {
          const phase = reduced ? 0.55 : (bar * 2) % 1;
          dot(p.x, p.y, 19, color, a, true);
          dot(p.x, p.y, 21 + phase * 46, color, a * (1 - phase), true);
          const ray = g.createLinearGradient(0, p.y, 0, p.y - 104);
          ray.addColorStop(0, color);
          ray.addColorStop(1, color + '00');
          g.fillStyle = ray;
          g.globalAlpha = a;
          g.fillRect(p.x - 1, p.y - 104, 2, 104);
        }
      }
    if (scene === 'tour' || scene === 'region')
      drawRoute(reduced ? 1 : smooth(((bar - start) / (end - start)) * 1.3), fade);
    if (!reduced && levels?.high)
      for (let i = 0; i < (lightweight ? 40 : 126); i++) {
        dot(
          ((i * 0.618 + bar * 0.003) % 1) * w,
          ((i * 0.413) % 1) * h,
          1,
          '#affaff',
          Math.min(0.9, levels.high * 5)
        );
      }
    return scene;
  }
  return {
    frame,
    close() {
      observer.disconnect();
      sky.remove();
      halo.remove();
      stage?.close();
    },
  };
}
