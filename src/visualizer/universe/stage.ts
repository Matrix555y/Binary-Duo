import * as T from 'three';
import { random, surface, tau } from '../scenes/art';
import {
  atlas,
  field,
  globeVertex,
  globeFragment,
  background,
  starVertex,
  starFragment,
} from './materials';
import type { AudioFeatures } from '../audio';

export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const color = (s: string) => new T.Color(s).convertLinearToSRGB();
const palette = [
  '#d2b8a2',
  '#ffc682',
  '#4296ff',
  '#f66537',
  '#ffb573',
  '#efd2a6',
  '#58d6cb',
  '#4b6aff',
  '#ff8410',
  '#aaa8bc',
  '#fff0ad',
];
export const names = [
  'solar',
  'earth',
  'rocks',
  'hole',
  'equalizer',
  'galaxy',
  'nebula',
  'saturn',
  'pulsar',
  'meteors',
];
const skies = [
  ['#7351d4', '#d44967'],
  ['#126cb4', '#175967'],
  ['#0caabb', '#e45c27'],
  ['#51339c', '#197ecb'],
  ['#2555b4', '#198686'],
  ['#6b398e', '#84384e'],
  ['#16a6cf', '#da357c'],
  ['#246c98', '#724187'],
  ['#3765ad', '#902494'],
  ['#3c458f', '#914969'],
];
export function disposeTree(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  root.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Points)
      geometries.add(obj.geometry);
    if ('material' in obj && obj.material instanceof T.Material) materials.add(obj.material);
    if (obj instanceof T.InstancedMesh) obj.dispose();
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  root.clear();
}
function glowMap() {
  const c = surface(256),
    g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [x, a] of [
    [0, 1],
    [0.09, 0.86],
    [0.23, 0.41],
    [0.45, 0.14],
    [0.72, 0.035],
    [1, 0],
  ])
    g.addColorStop(x, 'rgba(255,255,255,' + a + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c.canvas);
}

export class Stage {
  scene = new T.Scene();
  root = new T.Group();
  camera = new T.PerspectiveCamera(42, 1, 0.08, 150);
  maps = { noise: field(), land: atlas(), glow: glowMap() };
  uniforms = {
    field: { value: this.maps.noise },
    continents: { value: this.maps.land },
    clock: { value: 0 },
    bass: { value: 0 },
    kick: { value: 0 },
    mid: { value: 0 },
    high: { value: 0 },
    resolution: { value: 1 },
  };
  private skyMaterial = new T.ShaderMaterial({
    uniforms: {
      ...this.uniforms,
      cold: { value: color('#422c70') },
      warm: { value: color('#652243') },
      strength: { value: 1 },
      seed: { value: 0 },
    },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: globeVertex,
    fragmentShader: background,
  });
  time = 0;
  distance = 16;
  index = 0;
  low = false;
  accent: string;
  stars: T.Points;
  cameraY = 0;
  constructor(accent: string, low: boolean) {
    this.low = low;
    this.accent = accent;
    const sky = new T.Mesh(new T.SphereGeometry(110, 40, 28), this.skyMaterial);
    sky.renderOrder = -100;
    this.scene.add(sky, this.root, new T.HemisphereLight(0xb9dbff, 0x391528, 0.55));
    const key = new T.DirectionalLight('#ffbb7b', 3.3),
      edge = new T.DirectionalLight('#75c8ff', 2.45);
    key.position.set(6, 5, -4);
    edge.position.set(-5, 1, -1);
    this.scene.add(key, edge);
    this.stars = this.points(this.scene, low ? 3000 : 7800, (i) => {
      const d = 19 + random(i + 7) * 52;
      return [
        vec((random(i) - 0.5) * d * 2.7, (random(i + 430) - 0.5) * d * 2.1, 14 - d),
        i % 7 === 0 ? '#ffd3ab' : i % 3 === 0 ? '#97c3fc' : '#ede7ff',
        0.042 + random(i + 624) ** 8 * 0.28,
      ];
    });
  }
  begin(index: number) {
    disposeTree(this.root);
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.index = index;
    this.time = 0;
    this.distance = 16;
    this.cameraY = 0;
    const u = this.skyMaterial.uniforms;
    u.cold.value = color(skies[index][0]).lerp(color(this.accent), 0.13);
    u.warm.value = color(skies[index][1]);
    u.seed.value = index;
    u.strength.value = index === 6 ? 4.6 : index === 5 ? 0.36 : 0.85;
  }
  move(dt: number, a: AudioFeatures, x: number, y: number, zoom: number) {
    const u = this.uniforms;
    u.clock.value += dt;
    this.time += dt;
    u.kick.value = a.beat;
    u.bass.value = a.bass;
    u.mid.value = a.mid;
    u.high.value = a.treble;
    const portrait = Math.min(1, this.camera.aspect);
    const d =
      this.distance *
      (1 + 0.58 * (1 / portrait - 1)) *
      zoom *
      (1 - 0.025 * a.beat - 0.035 * a.bass);
    const yaw = x * 0.29 + 0.075 * Math.sin(this.time * 0.18);
    const angle = this.cameraY + y * 0.17 + 0.03 * Math.sin(this.time * 0.36);
    this.camera.position.set(
      d * Math.sin(yaw) * Math.cos(angle),
      d * Math.sin(angle),
      d * Math.cos(yaw) * Math.cos(angle)
    );
    this.camera.lookAt(0, 0, 0);
    this.stars.rotation.z = u.clock.value * 0.002;
  }
  sphere(parent: T.Object3D, kind: number, r: number) {
    const sun = vec(-1, 0.52, 0.28);
    const m = new T.ShaderMaterial({
      uniforms: {
        ...this.uniforms,
        kind: { value: kind },
        sun: { value: sun },
        tint: { value: color(palette[kind]) },
      },
      vertexShader: globeVertex,
      fragmentShader: globeFragment,
    });
    const obj = new T.Mesh(new T.SphereGeometry(1, this.low ? 48 : 96, this.low ? 32 : 64), m);
    obj.scale.setScalar(r);
    parent.add(obj);
    return obj;
  }
  glow(parent: T.Object3D, hue: string, size: number, intensity = 1) {
    const obj = new T.Sprite(
      new T.SpriteMaterial({
        map: this.maps.glow,
        color: color(hue),
        opacity: intensity,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    obj.scale.setScalar(size);
    parent.add(obj);
    return obj;
  }
  line(parent: T.Object3D, positions: T.Vector3[], hue: string, opacity: number) {
    const obj = new T.Line(
      new T.BufferGeometry().setFromPoints(positions),
      new T.LineBasicMaterial({
        color: color(hue),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    parent.add(obj);
    return obj;
  }
  orbit(parent: T.Object3D, r: number, hue: string, opacity: number) {
    return this.line(
      parent,
      Array.from({ length: 257 }, (_, i) =>
        vec(r * Math.cos((i * tau) / 256), 0, r * Math.sin((i * tau) / 256))
      ),
      hue,
      opacity
    );
  }
  points(parent: T.Object3D, count: number, make: (i: number) => [T.Vector3, string, number]) {
    const g = new T.BufferGeometry(),
      positions = [],
      colors = [],
      radii = [];
    const cache = new Map<string, T.Color>();
    for (let i = 0; i < count; i++) {
      const [p, col, r] = make(i);
      let rgb = cache.get(col);
      if (!rgb) {
        rgb = color(col);
        cache.set(col, rgb);
      }
      positions.push(p.x, p.y, p.z);
      colors.push(rgb.r, rgb.g, rgb.b);
      radii.push(r);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('pigment', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('radius', new T.Float32BufferAttribute(radii, 1));
    const material = new T.ShaderMaterial({
      uniforms: { ...this.uniforms, speed: { value: 0 } },
      vertexShader: starVertex,
      fragmentShader: starFragment,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const obj = new T.Points(g, material);
    obj.frustumCulled = false;
    parent.add(obj);
    return obj;
  }
  dispose() {
    disposeTree(this.scene);
    Object.values(this.maps).forEach((t) => t.dispose());
  }
}
export type Animate = (a: AudioFeatures, dt: number) => void;
