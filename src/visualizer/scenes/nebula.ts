import { Scene } from './base';
import { effect } from './shader';
import { random, halo } from './art';
export class Nebula extends Scene {
  id = 'nebula';
  title = 'Туманность-спектр';
  attempted = false;
  fx?: ReturnType<typeof effect>;
  dispose() {
    this.fx?.dispose();
  }
  draw() {
    const { c, accent } = this.ctx,
      { w, h, a, t, u } = this;
    if (!this.attempted) {
      this.attempted = true;
      this.fx = effect(this.ctx, true);
    }
    this.fx?.paint(w, h, t, a.bass, a.mid, a.treble);
    halo(c, 0, 0, u * 0.54, accent + '33');
    for (let i = 0; i < 200; i++) {
      const x = (random(i) - 0.5) * w,
        y = (random(i + 481) - 0.5) * h;
      const s = 1 + Math.sin(i + t * 2) * a.treble;
      if (i % 8 === 0) halo(c, x, y, 9 * s, '#fff5ff8a');
      c.fillStyle = '#fffbec';
      c.fillRect(x, y, s, s);
    }
  }
}
