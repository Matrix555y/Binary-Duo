import { lightweight } from '../lib/device';
export class Quality {
  low = lightweight;
  private total = 0;
  private frames = 0;
  get ratio() {
    return this.low ? 1 : Math.min(devicePixelRatio, 2);
  }
  measure(dt: number) {
    if (this.low) return false;
    this.total += dt;
    if (++this.frames < 60) return false;
    this.low = this.total / this.frames > 0.024;
    this.frames = this.total = 0;
    return this.low;
  }
}
