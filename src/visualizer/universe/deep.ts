import * as T from 'three';
import { Stage, vec, type Animate, color } from './stage';
import { random, tau } from '../scenes/art';

export function galaxy(s: Stage, hole = false): Animate {
  const system = new T.Group();
  s.root.add(system);
  system.rotation.order = 'ZXY';
  system.rotation.z = hole ? -0.24 : 0.43;
  const core = s.sphere(system, 10, hole ? 1.86 : 0.24);
  const halo = s.glow(system, hole ? '#ff6022' : '#ffb46c', hole ? 14 : 7, 1.52);
  const cloud = s.points(system, s.low ? 16000 : 46000, (i) => {
    const k = random(i),
      d = hole ? 2.1 + k ** 1.5 * 6.6 : 0.31 + Math.pow(k, 1.6) * 8.35;
    const p = hole
      ? random(i + 123) * tau
      : k * 9 + ((i % 3) * tau) / 3 + random(i + 81) ** 2 * 1.6;
    const spread = (random(i + 64) - 0.5) * (hole ? 0.062 + k * 0.34 : 0.28 + 0.84 * k);
    const hue = hole
      ? k < 0.42
        ? '#ffd391'
        : i % 3
          ? '#fe713c'
          : '#a35aff'
      : k < 0.32 || i % 4 === 0
        ? '#ffd7a3'
        : i % 3
          ? '#ac80ff'
          : '#559aff';
    return [
      vec(Math.cos(p) * d, spread, Math.sin(p) * d),
      hue,
      (0.012 + random(i + 755) ** 3 * 0.086) * (s.low ? 1.4 : 1),
    ];
  });
  const tracks = Array.from({ length: 42 }, (_, i) =>
    s.orbit(system, hole ? 2.03 + i * 0.105 : 0.48 + i * 0.157, hole ? '#ff7839' : s.accent, 0.16)
  );
  const arcs = hole
    ? Array.from({ length: 12 }, (_, i) => {
        const ring = s.orbit(s.root, 1.855 + i * 0.017, '#ffc079', 0.68);
        return ring;
      })
    : [];
  const jets = hole
    ? s.points(system, 2600, (i) => {
        const z = random(i) * 7;
        return [
          vec((random(i + 223) - 0.5) * z * 0.18, i % 2 ? z : -z, (random(i + 6) - 0.5) * z * 0.18),
          '#6bafff',
          0.026,
        ];
      })
    : null;
  return (a) => {
    system.rotation.x = (hole ? 0.26 : 0.54) + Math.sin(s.time * 0.25) * 0.056;
    core.scale.setScalar(hole ? 1.86 - 0.12 * a.bass : 0.24);
    cloud.rotation.y = -s.time * (hole ? 0.24 : 0.13);
    halo.material.opacity = 1.2 + 0.49 * a.bass;
    halo.scale.setScalar((hole ? 14 : 7) * (1 + 0.08 * a.bass));
    cloud.scale.setScalar(1 + 0.024 * a.beat);
    if (jets) jets.scale.y = 0.25 + 0.64 * a.beat;
    tracks.forEach((path, i) => {
      path.material.opacity = 0.044 + 0.22 * a.spectrum[i + 8];
      path.scale.setScalar(1 + 0.041 * a.waveform[i * 5]);
    });
    arcs.forEach((obj) => {
      obj.quaternion.copy(s.camera.quaternion);
      obj.rotateX(Math.PI / 2);
      obj.scale.setScalar(1 - 0.062 * a.bass);
    });
  };
}

export function nebula(s: Stage): Animate {
  const clouds = Array.from({ length: s.low ? 42 : 88 }, (_, i) => {
    const glow = s.glow(
      s.root,
      ['#2d87ce', '#e94ac1', '#ee874b', '#5753cf'][i % 4],
      3 + random(i) * 7,
      0.17
    );
    glow.position.set(
      (random(i + 7) - 0.5) * 26,
      (random(i + 445) - 0.5) * 15,
      -15 + random(i + 47) * 24
    );
    return glow;
  });
  const dust = s.points(s.root, s.low ? 4500 : 14500, (i) => {
    const d = random(i) * 12,
      p = random(i + 53) * tau;
    return [
      vec(
        Math.sin(p) * d,
        Math.cos(p) * d * 0.55 + Math.sin(d * 0.79) * 1.6,
        random(i + 250) * 25 - 16
      ),
      i % 2 ? '#ee73ed' : '#5ac3ff',
      random(i + 71) ** 5 * 0.05 + 0.011,
    ];
  });
  return (a, dt) => {
    dust.rotation.z = s.time * 0.044;
    dust.material.uniforms.speed.value = s.time * 1.24;
    clouds.forEach((g, i) => {
      g.material.opacity = 0.035 + 0.17 * a.spectrum[i % 64];
      g.position.y += Math.sin(i + s.time) * dt * 0.21;
    });
  };
}
export function pulsar(s: Stage): Animate {
  const star = s.sphere(s.root, 8, 0.75);
  const glow = s.glow(s.root, '#62baff', 11, 1.87);
  const beams = new T.Group();
  s.root.add(beams);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const beam = new T.Mesh(
        new T.ConeGeometry(0.19 + i * 0.34, 14, 40, 1, true),
        new T.MeshBasicMaterial({
          color: color(i === 0 ? '#affcff' : s.accent),
          transparent: true,
          opacity: i === 0 ? 0.73 : 0.115,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        })
      );
      beam.rotation.z = dir === 1 ? Math.PI : 0;
      beam.position.y = dir * 7;
      beams.add(beam);
    }
  }
  const waves = Array.from({ length: 7 }, () => s.orbit(s.root, 1, '#80eaff', 0.5));
  const field = s.points(s.root, s.low ? 4000 : 11000, (i) => {
    const angle = random(i) * tau,
      r = 0.8 + random(i + 425) ** 1.5 * 5.7;
    return [
      vec(Math.cos(angle) * r, (random(i + 36) - 0.5) * 0.24, Math.sin(angle) * r),
      i % 2 ? '#82dfff' : s.accent,
      0.013 + random(i + 83) * 0.056,
    ];
  });
  field.rotation.x = 0.32;
  let cycles = 0;
  return (a, dt) => {
    cycles += dt * 2;
    star.scale.setScalar(0.68 + 0.18 * a.bass);
    glow.material.opacity = 1.74 + 0.34 * a.beat;
    beams.rotation.z = (cycles * tau) / 12;
    beams.rotation.x = 0.42 * Math.sin(s.time * 0.67);
    waves.forEach((wave, i) => {
      const phase = ((cycles + i) % 7) / 7;
      wave.rotation.x = 0.7 + 0.41 * Math.sin(i + cycles * 0.14);
      wave.scale.setScalar(0.83 + phase * 7.8);
      wave.material.opacity = (1 - phase) * 0.54;
    });
  };
}
