import { Scene } from './base';
import { random, orbit, halo, planet, tau, line } from './art';
export class Solar extends Scene {
  id = 'solar';
  title = 'Солнечная система';
  comet = -10;
  draw() {
    const { w, h, a, t, motion } = this,
      { c, low, sprites, accent, calm } = this.ctx;
    const portrait = h > w,
      u = Math.min(w * (portrait ? 0.57 : 0.45), h * 0.88),
      tilt = portrait ? 0.58 : 0.32;
    c.translate(-w * 0.03 + w * 0.038 * Math.sin(t * 0.09), -h * 0.032);
    c.rotate((portrait ? -0.85 : -0.17) + 0.045 * Math.sin(t * 0.15));
    const beat = calm ? 0 : a.beat;
    const r = u * 0.116 * (1 + 0.33 * a.bass + 0.09 * beat);
    halo(c, 0, 0, r * 4.8, '#ff440084');
    halo(c, 0, 0, r * 2.35, '#ff8900d5');
    for (let i = 0; i < 8; i++) {
      const d = u * (0.237 + i * 0.108);
      orbit(c, d, tilt, '#ffc58666', 0.55 + a.mid);
      if (!low) orbit(c, d, tilt, accent + '17', 4);
    }
    for (let i = 0; i < (low ? 500 : 1350); i++) {
      const p = random(i) * tau + motion * 0.046,
        d = u * (0.618 + random(i + 200) * 0.06 + beat * 0.037 * random(i + 888));
      const x = Math.cos(p) * d,
        y = Math.sin(p) * d * tilt + (random(i + 500) - 0.5) * u * 0.046;
      const s = 0.6 + random(i + 300) ** 6 * u * 0.008;
      c.drawImage(sprites[9], x, y, s * 2, s * 2);
    }
    const bodies = [2.5, 4.35, 1.3, 3.54, 0.59, 5.84, 2.38, 3.05]
      .map((start, i) => {
        const p = start + (motion * 0.28) / (1 + i * 0.7),
          d = u * (0.237 + i * 0.108),
          z = Math.sin(p);
        return {
          i,
          x: d * Math.cos(p),
          y: d * tilt * z,
          z,
          size: u * [0.016, 0.03, 0.044, 0.026, 0.088, 0.061, 0.039, 0.037][i] * (1 + 0.25 * z),
        };
      })
      .sort((l, r) => l.z - r.z);
    const drawBody = ({ i, x, y, size }: (typeof bodies)[number]) => {
      planet(c, sprites, i, x, y, size, 0.26 + a.mid * 0.72);
      if (i === 2)
        planet(
          c,
          sprites,
          0,
          x + size * 1.65 * Math.cos(t),
          y + size * 0.87 * Math.sin(t),
          size * 0.24
        );
    };
    bodies.filter((b) => b.z < 0).forEach(drawBody);
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (low ? 100 : 230); i++) {
      const p = i * 2.4,
        q = p + 0.05 + 0.32 * random(i);
      const d = r * (1.07 + random(i + 1) ** 3 * (0.5 + 0.25 * Math.sin(t * 1.7 + i)));
      c.beginPath();
      c.moveTo(r * 0.96 * Math.cos(p), r * 0.96 * Math.sin(p));
      c.quadraticCurveTo(
        d * Math.cos(p),
        d * Math.sin(p),
        r * 0.97 * Math.cos(q),
        r * 0.97 * Math.sin(q)
      );
      c.strokeStyle = i % 3 ? '#ff590074' : '#ffb43066';
      c.lineWidth = 0.6 + random(i) * 1.3;
      c.stroke();
    }
    halo(c, 0, 0, r * 1.36, '#ffcd53');
    c.restore();
    c.save();
    c.rotate(t * 0.06);
    planet(c, sprites, 8, 0, 0, r, 0);
    c.restore();
    bodies.filter((b) => b.z >= 0).forEach(drawBody);
    if (this.hit && t - this.comet > 6 && a.bass > 0.31) this.comet = t;
    const f = t - this.comet;
    if (f < 2) {
      const x = w * (f - 0.85),
        y = h * (0.25 * f - 0.43);
      for (let i = 1; i < 40; i++) {
        c.globalAlpha = (1 - i / 40) * 0.45;
        line(c, x, y, x - i * u * 0.009, y - i * u * 0.002, '#ffdeb9', 1);
      }
      c.globalAlpha = 1;
      halo(c, x, y, 10, '#fffada');
    }
  }
}
