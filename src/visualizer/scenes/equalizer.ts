import { Scene } from './base';
import { planet, orbit, dot, halo } from './art';
export class Equalizer extends Scene {
  id = 'equalizer';
  title = 'Орбитальный эквалайзер';
  draw() {
    const { c, sprites, accent } = this.ctx,
      { a, u, motion } = this;
    const tilt = this.w > this.h ? 0.62 : 1;
    const unit = Math.min(this.w * 0.46, (this.h * 0.42) / tilt);
    halo(c, 0, 0, u * 0.35, accent + '66');
    planet(c, sprites, 8, 0, 0, unit * 0.053);
    for (let i = 0; i < 8; i++) {
      const d = unit * (0.14 + i * 0.119),
        p = motion * (0.33 - 0.03 * i) + i * 2.4;
      const x = d * Math.cos(p),
        y = tilt * d * Math.sin(p);
      const v = a.spectrum[i * 8 + 4],
        size = unit * (0.02 + 0.039 * v);
      orbit(c, d, tilt, accent + '77');
      for (let j = 0; j < 20; j++) {
        c.globalAlpha = (1 - j / 20) * 0.77;
        orbit(
          c,
          d,
          tilt,
          i % 2 ? accent : '#72eaff',
          size * 0.46,
          p - (j + 1) * 0.031,
          p - j * 0.031
        );
      }
      c.globalAlpha = 1;
      halo(c, x, y, size * 2.7, i % 2 ? accent + 'dd' : '#42dfffcc');
      planet(c, sprites, i, x, y, size, v);
      dot(
        c,
        x + size * 1.9 * Math.sin(p * 11),
        y + size * 1.1 * Math.cos(p * 11),
        size * 0.2,
        '#fff'
      );
    }
  }
}
