import * as T from 'three';
import { Stage, vec, type Animate, color } from './stage';
import { random, tau } from '../scenes/art';
import { bands, byCity, GENRES, mainGenre } from '../../lib/data';
import { fragments } from './planets';

export function earth(s: Stage): Animate {
  const earth = new T.Group();
  s.root.add(earth);
  const r = 7.7;
  earth.position.y = -4.85;
  earth.rotation.order = 'XYZ';
  earth.rotation.x = 0.38;
  const globe = s.sphere(earth, 2, r);
  globe.material.uniforms.sun.value.set(-1, 0.72, -0.58);
  s.glow(earth, '#3b93ff', 30, 0.76);
  const cities = byCity(bands, '').map(({ city, bands }) => {
    const lat = (city.lat * tau) / 360,
      lon = (city.lon * tau) / 360;
    const pos = vec(
      Math.cos(lat) * Math.cos(lon),
      Math.sin(lat),
      -Math.cos(lat) * Math.sin(lon)
    ).multiplyScalar(r + 0.04);
    const light = s.glow(earth, GENRES[mainGenre(bands)][1], 0.36, 1.9);
    light.position.copy(pos);
    s.glow(earth, '#fff6b8', 0.091, 1.7).position.copy(pos);
    return { pos, light };
  });
  const paths = cities.slice(1).map(({ pos }, i) => {
    const start = cities[i % 3 === 0 ? 0 : Math.floor(i * 0.5)].pos;
    const points = Array.from({ length: 64 }, (_, k) => {
      const u = k / 63;
      return start
        .clone()
        .lerp(pos, u)
        .normalize()
        .multiplyScalar(r + 0.052 + start.distanceTo(pos) * 0.16 * Math.sin(u * Math.PI));
    });
    const path = s.line(earth, points, i % 3 ? '#ffc483' : s.accent, 0.35);
    const spark = s.glow(earth, '#fff1c8', 0.096);
    return { path, points, spark };
  });
  const ribbon = new T.PlaneGeometry(1, 1, 640, 8);
  const pos = ribbon.getAttribute('position'),
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const p = (pos.getX(i) + 0.5) * tau,
      t = pos.getY(i) + 0.5;
    const lat = 1.28 + 0.046 * Math.sin(p * 8) + 0.02 * Math.sin(p * 19) + 0.05 * t;
    const d = r + 0.015 + t * (0.85 + 0.36 * Math.sin(p * 6) + random(i % 641) * 0.19);
    pos.setXYZ(
      i,
      Math.cos(lat) * Math.cos(p) * d,
      Math.sin(lat) * d,
      -Math.cos(lat) * Math.sin(p) * d
    );
    const tint = color('#30ffbf')
      .lerp(color('#d934ff'), 0.5 + 0.5 * Math.sin(p * 4))
      .multiplyScalar((1 - t) ** 1.5 * (0.34 + random(i % 641) * 0.77));
    colors.push(tint.r, tint.g, tint.b);
  }
  ribbon.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const aurora = new T.Mesh(
    ribbon,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  );
  earth.add(aurora);
  return (a) => {
    earth.rotation.y = -tau / 4 - 1.28 + 0.47 * Math.sin(s.time * 0.21);
    aurora.rotation.y = s.time * 0.088;
    aurora.material.opacity = 0.52 + 0.43 * a.mid;
    paths.forEach(({ path, spark, points }, i) => {
      path.material.opacity = 0.19 + a.beat * 0.52;
      spark.position.copy(points[Math.floor(((s.time * 0.48 + i * 0.137) % 1) * 63)]);
    });
    cities.forEach(({ light }, i) =>
      light.scale.setScalar(
        0.23 + 0.23 * a.bass + 0.72 * a.beat * (i % 4 === Math.floor(s.time * 2) % 4 ? 1 : 0)
      )
    );
  };
}
export function rocks(s: Stage): Animate {
  const field = fragments(s.root, s.low ? 320 : 760, s.low ? 2 : 4);
  const planet = s.sphere(s.root, 2, 7);
  planet.position.set(-12, 3, -7);
  planet.material.uniforms.sun.value.set(1, 0.24, 0.15);
  const star = s.glow(s.root, '#ff9944', 25, 1.45);
  star.position.set(6, 1, -9);
  s.glow(s.root, '#ffecb3', 3, 2).position.copy(star.position);
  const flare = s.glow(s.root, '#ff9b55', 32, 1.2);
  flare.scale.y = 0.39;
  flare.position.copy(star.position);
  const temp = new T.Object3D();
  const particles = s.points(s.root, 2300, (i) => [
    vec((random(i) - 0.5) * 31, (random(i + 400) - 0.5) * 18, random(i + 93) * 45),
    i % 3 ? '#aafcff' : '#ffb869',
    0.018 + random(i + 800) * 0.045,
  ]);
  let travel = 0;
  return (a, dt) => {
    travel += dt * (2.45 + 5 * a.bass + 6 * a.beat);
    particles.material.uniforms.speed.value = travel + 0.01;
    planet.rotation.y = s.time * 0.07;
    star.material.opacity = 1.23 + a.bass * 0.4;
    for (let i = 0; i < field.count; i++) {
      const angle = random(i + 10) * tau,
        r = 1.75 + random(i + 322) ** 1.4 * 16;
      const z = ((random(i + 900) * 46 + travel) % 46) - 30;
      temp.position.set(r * Math.cos(angle), r * Math.sin(angle) * (i % 4 ? 0.53 : 1), z);
      temp.rotation.set(i + s.time * 0.13, s.time * 0.27 + i * 2, i * 0.79);
      const size = (0.055 + random(i + 97) ** 4 * 0.92) * Math.min(1, (z + 30) * 0.22);
      temp.scale.set(size, size * 0.77, size * 1.35);
      temp.updateMatrix();
      field.setMatrixAt(i, temp.matrix);
    }
    field.instanceMatrix.needsUpdate = true;
    field.rotation.z = 0.21 + s.time * 0.045;
  };
}
export function meteors(s: Stage): Animate {
  const moon = s.sphere(s.root, 0, 1.5);
  moon.position.set(4, 3, -5);
  s.glow(s.root, '#ad9bd6', 10, 0.42).position.copy(moon.position);
  const streaks = Array.from({ length: 65 }, (_, i) => {
    const line = s.line(s.root, [vec(), vec(1.7, 1.5, -1)], i % 3 ? '#73daff' : '#ffb380', 0.65);
    const glow = s.glow(s.root, '#ceebff', 0.26);
    return { line, glow };
  });
  for (let j = 0; j < 3; j++) {
    const geo = new T.PlaneGeometry(80, 10, 380, 3);
    const p = geo.getAttribute('position');
    for (let k = 0; k < p.count; k++)
      p.setY(
        k,
        p.getY(k) +
          random(k + j) * 0.85 +
          1.1 * Math.sin(p.getX(k) * 0.82 + j) +
          Math.sin(k * 0.068)
      );
    geo.computeVertexNormals();
    const ridge = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color: ['#563766', '#302241', '#0d0e25'][j], flatShading: true })
    );
    ridge.position.set(0, -12.5 + j * 0.75, -10 + j * 5);
    s.root.add(ridge);
  }
  return (a) => {
    streaks.forEach(({ line, glow }, i) => {
      const u = (random(i + 40) + s.time * (0.14 + random(i + 28) * 0.21)) % 1;
      line.position.set(
        (random(i + 100) - 0.35) * 30 - 15 * u,
        10 - 17 * u,
        -13 + random(i) * 18 + 3 * u
      );
      glow.position.copy(line.position);
      line.scale.setScalar(0.34 + a.treble * 1.42);
      line.material.opacity = glow.material.opacity =
        Math.sin(u * Math.PI) * (0.26 + a.treble * 0.92);
    });
  };
}
