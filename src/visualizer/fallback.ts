import type { AudioFeatures } from './audio';
import { sky, marble } from './scenes/art';
import { Solar } from './scenes/solar';
import type { Scene, SceneContext } from './scenes/base';

import { Earth } from './scenes/earth';
import { Rocks } from './scenes/rocks';
import { Equalizer } from './scenes/equalizer';
import { Hole } from './scenes/hole';
import { Galaxy } from './scenes/galaxy';
import { Nebula } from './scenes/nebula';
import { Saturn } from './scenes/saturn';
import { Pulsar } from './scenes/pulsar';
import { Meteors } from './scenes/meteors';
export const scenes = [
  Solar,
  Earth,
  Rocks,
  Hole,
  Equalizer,
  Galaxy,
  Nebula,
  Saturn,
  Pulsar,
  Meteors,
];
let assets: Pick<SceneContext, 'sky' | 'sprites'> | undefined;
export function fallback(canvas: HTMLCanvasElement, accent: string, calm: boolean) {
  const c = canvas.getContext('2d')!;
  assets ??= { sky: sky(), sprites: Array.from({ length: 10 }, (_, i) => marble(i)) };
  const ctx = { ...assets, accent, c, calm, low: true };
  let scene: Scene;
  return {
    choose(i: number) {
      scene?.dispose();
      scene = new scenes[i]();
      scene.init(ctx);
      scene.resize(innerWidth, innerHeight);
    },
    size() {
      canvas.width = innerWidth;
      canvas.height = innerHeight;
      scene?.resize(innerWidth, innerHeight);
    },
    draw(dt: number, a: AudioFeatures, x: number, y: number) {
      scene.update((dt * (a.bpm ?? 100)) / 110, a);
      c.save();
      c.translate(innerWidth * (-0.04 + x * 0.035), innerHeight * (-0.04 + y * 0.035));
      c.scale(1.08, 1.08);
      scene.render();
      c.restore();
    },
    dispose() {
      scene.dispose();
      canvas.width = 0;
    },
  };
}
