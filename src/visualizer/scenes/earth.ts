import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { bands, byCity, GENRES, mainGenre } from '../../lib/data';
import { Scene } from './base';
import { dot, halo, random, tau } from './art';

const cities = byCity(bands, '').map(({ city, bands }) => ({
  ...city,
  count: bands.length,
  color: GENRES[mainGenre(bands)][1],
}));
const rad = tau / 360;
const land = feature(
  world as never,
  world.objects.countries as never
) as unknown as GeoJSON.FeatureCollection;
const rings = land.features
  .flatMap(({ geometry: g }) =>
    g.type === 'Polygon'
      ? [g.coordinates[0]]
      : g.type === 'MultiPolygon'
        ? g.coordinates.map((p) => p[0])
        : []
  )
  .filter((r) => r.length > 8)
  .map((r) =>
    r.map(([x, y]) => [
      Math.cos(y * rad) * Math.sin(x * rad),
      Math.sin(y * rad),
      Math.cos(y * rad) * Math.cos(x * rad),
    ])
  );
export class Earth extends Scene {
  id = 'earth';
  title = 'Земля и огни городов';
  focus = 0;
  age = 0;
  draw() {
    const { c, accent, low } = this.ctx,
      { t, a, w, h } = this;
    const r = Math.min(w * 0.8, h * 0.84),
      lon = (73 + 36 * Math.sin(t * 0.12)) * rad,
      lat = 32 * rad;
    const sl = Math.sin(lon),
      cl = Math.cos(lon),
      sa = Math.sin(lat),
      ca = Math.cos(lat);
    c.translate(0, r * 0.58);
    const glow = c.createRadialGradient(0, 0, r * 0.87, 0, 0, r * 1.14);
    glow.addColorStop(0, '#1c5ada00');
    glow.addColorStop(0.4, '#4087ff');
    glow.addColorStop(0.46, '#affaff');
    glow.addColorStop(0.53, '#3984ff63');
    glow.addColorStop(1, '#143ed100');
    c.fillStyle = glow;
    c.fillRect(-r * 1.14, -r * 1.14, r * 2.28, r * 2.28);
    for (let i = 0; i < 320; i++) {
      const p = (i / 320 - 0.5) * 1.78,
        bend = Math.sin(p * 15 + t) * 0.032;
      const x = r * Math.sin(p),
        y = -r * Math.cos(p);
      const length =
        r * (0.08 + 0.18 * a.mid) * (0.7 + 0.24 * Math.cos(p * 21 + t) + 0.22 * random(i));
      const g = c.createLinearGradient(x, y, x, y - length);
      const col = p < -0.28 ? '#13ffc0' : p < 0.22 ? accent : '#ff53a9';
      g.addColorStop(0, col + '12');
      g.addColorStop(0.2, col + '77');
      g.addColorStop(1, col + '00');
      c.fillStyle = g;
      c.fillRect(x, y - length + r * bend, r * 0.008, length - r * bend);
    }
    dot(c, 0, 0, r, '#030d25');
    c.save();
    c.clip();
    c.fillStyle = '#192e50';
    c.strokeStyle = '#4574a0';
    c.lineWidth = 0.55;
    c.beginPath();
    for (const ring of rings) {
      let pen = false;
      for (let i = 0; i < ring.length; i += low ? 2 : 1) {
        const [x, y, z] = ring[i],
          depth = sl * x + cl * z;
        if (ca * depth + sa * y < 0) {
          pen = false;
          continue;
        }
        const X = r * (cl * x - sl * z),
          Y = r * (sa * depth - ca * y);
        if (pen) c.lineTo(X, Y);
        else c.moveTo(X, Y);
        pen = true;
      }
    }
    c.fill();
    c.stroke();
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, r);
    shade.addColorStop(0, '#000414ca');
    shade.addColorStop(0.83, '#09173444');
    shade.addColorStop(0.97, '#518bed66');
    shade.addColorStop(1, '#ceffffdf');
    c.fillStyle = shade;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
    const points = cities
      .map((city) => {
        const p = city.lon * rad - lon,
          b = city.lat * rad,
          z = Math.cos(p) * Math.cos(b);
        return {
          ...city,
          x: r * Math.sin(p) * Math.cos(b),
          y: r * (sa * z - ca * Math.sin(b)),
          depth: ca * z + sa * Math.sin(b),
        };
      })
      .filter((p) => p.depth > 0);
    this.age += this.dt;
    if (this.hit || this.age > 2) {
      const visible = points
        .map((p, i) => (Math.abs(p.x) < w * 0.36 && p.y + r * 0.58 < h * 0.22 ? i : -1))
        .filter((i) => i >= 0);
      this.focus = visible[Math.floor(Math.random() * visible.length)] ?? 0;
      this.age = 0;
    }
    const main = points[this.focus] ?? points[0];
    for (const p of points) {
      if (p !== main) {
        c.beginPath();
        c.moveTo(main.x, main.y);
        c.quadraticCurveTo(
          (main.x + p.x) / 2,
          Math.min(main.y, p.y) - Math.abs(p.x - main.x) * 0.18,
          p.x,
          p.y
        );
        c.strokeStyle = p.color + '74';
        c.lineWidth = 0.55 + a.beat;
        c.stroke();
      }
      const size = 2 + Math.sqrt(p.count);
      halo(c, p.x, p.y, size * 3, p.color + 'ad');
      dot(c, p.x, p.y, size * 0.6, p.color);
      dot(c, p.x, p.y, 1, '#fff6dc');
    }
    halo(c, main.x, main.y, 20 + 22 * a.beat, main.color + 'bb');
  }
}
