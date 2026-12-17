import { Scene } from './base';
import { random, planet, halo, line, tau } from './art';
export class Rocks extends Scene {
  id = 'rocks';
  title = 'Астероидный поток';
  travel = 0;
  warp = 0;
  draw() {
    const { u, w, h, t, a } = this,
      { c, low, calm, sprites } = this.ctx;
    if (this.drop) this.warp = 1;
    this.warp *= Math.exp(-this.dt * 2);
    this.travel += this.dt * (0.09 + 0.18 * a.bass + this.warp * 0.65);
    const shake = calm ? 0 : a.bass * 2;
    c.translate(shake * Math.sin(t * 35), shake * Math.cos(t * 42));
    c.rotate(-0.16);
    halo(c, -w * 0.44, 0, u * 0.78, '#00a4cdb0');
    planet(c, sprites, 2, -w * 0.49, -u * 0.35, u * 0.39);
    halo(c, w * 0.27, -u * 0.08, u * 0.62, '#ff6300b0');
    halo(c, w * 0.27, -u * 0.08, u * 0.22, '#ffb045');
    halo(c, w * 0.27, -u * 0.08, u * 0.05, '#ffffff');
    line(c, -w * 0.4, -u * 0.08, w * 0.59, -u * 0.08, '#ffdb925e');
    for (let i = 0; i < (low ? 460 : 950); i++) {
      const p = random(i) * tau,
        z = 1 - ((random(i + 1900) + this.travel) % 1);
      const d = ((0.042 + random(i + 3000) ** 2 * 0.52) * Math.max(w, h)) / (0.045 + z);
      const x = d * Math.cos(p),
        y = d * Math.sin(p) * (i % 4 ? 0.39 : 1);
      const r = ((0.002 + random(i + 700) ** 5 * 0.02) * u) / (z + 0.035);
      if (Math.abs(x) > w * 0.66 + r || Math.abs(y) > h * 0.7 + r) continue;
      if (i % 3 === 0) {
        const k = 0.989 - 0.28 * this.warp;
        line(c, x, y, x * k, y * k, x < 0 ? '#99eeffad' : '#ffe6c6bd');
      } else {
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(y + u * 0.08, x - w * 0.27) + 0.14 * Math.sin(t + i));
        if (r > 10 && !low) halo(c, -r * 0.6, 0, r * 1.25, x < 0 ? '#62dffd66' : '#ff964966');
        c.scale(1, 0.65 + random(i + 5) * 0.49);
        c.drawImage(sprites[9], -r, -r, r * 2, r * 2);
        c.restore();
      }
    }
  }
}
