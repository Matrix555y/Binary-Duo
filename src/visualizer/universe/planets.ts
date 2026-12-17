import * as T from 'three';
import { Stage, vec, type Animate } from './stage';
import { random, tau } from '../scenes/art';

function sun(s: Stage, r: number) {
  const group = new T.Group();
  s.root.add(group);
  const ball = s.sphere(group, 8, r);
  const halo = s.glow(group, '#ff630d', r * 10, 1.42);
  const streak = s.glow(group, '#ffd678', r * 14, 0.56);
  streak.scale.y = r * 0.124;
  const corona = s.points(group, s.low ? 4200 : 11500, (i) => {
    const angle = random(i + 11) * tau,
      dist = r * (0.99 + random(i) ** 4 * 0.36 * (0.65 + 0.35 * Math.sin(13 * angle)));
    return [
      vec(Math.cos(angle) * dist, Math.sin(angle) * dist, (random(i + 91) - 0.5) * r * 0.9),
      i % 4 ? '#ff741e' : '#ffce58',
      r * (0.035 + 0.067 * random(i + 98)),
    ];
  });
  const arches = Array.from({ length: 34 }, (_, i) => {
    const p = random(i) * tau,
      q = p + 0.09 + 0.45 * random(i + 87),
      h = r * (1.15 + random(i + 64) ** 3 * 0.98);
    const arc = new T.QuadraticBezierCurve3(
      vec(r * 0.96 * Math.cos(p), r * 0.96 * Math.sin(p), 0),
      vec(h * Math.cos(p), h * Math.sin(p), 0.15),
      vec(r * Math.cos(q), r * Math.sin(q), 0)
    );
    return s.line(group, arc.getPoints(26), i % 2 ? '#ff6a17' : '#ffd13d', 0.5);
  });
  return () => {
    const { time, uniforms: u } = s;
    group.scale.setScalar(1 + 0.12 * u.bass.value + 0.09 * u.kick.value);
    group.quaternion.copy(s.camera.quaternion);
    ball.rotation.y = time * 0.09;
    corona.rotation.z = time * 0.1;
    halo.material.opacity = 1.36 + 0.56 * u.bass.value;
    arches.forEach((obj, i) => {
      obj.rotation.z = time * 0.035;
      obj.scale.setScalar(1 + Math.sin(i + time * 2) * 0.054);
    });
  };
}
export function fragments(parent: T.Object3D, count: number, detail = 1) {
  const geometry = new T.IcosahedronGeometry(1, detail);
  const pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const f = 0.84 + 0.18 * Math.sin(x * 75 + y * 56 + z * 38);
    pos.setXYZ(i, x * f, y * f, z * f);
  }
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    color: '#b8a595',
    roughness: 0.92,
    flatShading: true,
  });
  if (detail > 1)
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 rock;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n rock=position;'
        );
      shader.fragmentShader =
        'varying vec3 rock;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   float grain=fract(sin(dot(floor(rock*153.),vec3(127.1,311.7,69.5)))*43758.5453);
   diffuseColor.rgb*=.72+.35*sin(rock.x*28.+sin(rock.y*24.))+.57*grain;
   `
        );
    };
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
export function solar(s: Stage, equalizer = false): Animate {
  const disk = new T.Group();
  s.root.add(disk);
  disk.rotation.order = 'ZXY';
  disk.rotation.x = equalizer ? 0.57 : 0.27;
  disk.rotation.z = s.camera.aspect < 1 ? 0.85 : 0.19;
  const blaze = sun(s, equalizer ? 0.61 : 1.26);
  const planets = Array.from({ length: 8 }, (_, i) => {
    const r = equalizer ? 1.38 + i * 0.93 : [2.13, 2.88, 3.8, 4.52, 6, 7.19, 8.35, 9.42][i];
    const size = equalizer ? 0.27 : [0.14, 0.28, 0.4, 0.21, 0.94, 0.64, 0.41, 0.38][i];
    const obj = s.sphere(disk, i, size);
    const hue = equalizer ? ['#73e8ff', '#ffbf72', s.accent, '#ff957c'][i % 4] : '#ffac68';
    const path = s.orbit(disk, r, hue, 0.36);
    const glow = s.glow(obj, hue, 4, 0.34);
    const moon = i === 2 || equalizer ? s.sphere(obj, 0, 0.24) : null;
    if (i === 5)
      for (let k = 0; k < 33; k++) {
        if (k === 14 || k === 15) continue;
        const ring = s.orbit(obj, 1.28 + 0.027 * k, '#ffd594', 0.36);
        ring.rotation.x = 0.19;
      }
    const trail = equalizer
      ? s.points(disk, 300, (k) => {
          const angle = k * 0.002;
          return [
            vec(r * Math.cos(angle), (random(k) - 0.5) * 0.084, r * Math.sin(angle)),
            hue,
            0.074 * (1 - k / 300),
          ];
        })
      : null;
    return { r, obj, path, size, glow, moon, trail };
  });
  const belt = fragments(disk, equalizer ? 0 : s.low ? 420 : 1050);
  const temp = new T.Object3D();
  for (let i = 0; i < belt.count; i++) {
    const angle = random(i) * tau,
      d = 5.1 + random(i + 319) * 0.41;
    temp.position.set(Math.cos(angle) * d, (random(i + 56) - 0.5) * 0.21, Math.sin(angle) * d);
    temp.rotation.set(i, i * 0.68, i * 2.7);
    const r = 0.009 + 0.061 * random(i + 813) ** 4;
    temp.scale.set(r * 1.35, r, r * 0.79);
    temp.updateMatrix();
    belt.setMatrixAt(i, temp.matrix);
  }
  const comet = s.points(s.root, 540, (i) => [
    vec(i * 0.006, (random(i + 81) - 0.5) * i * 0.00032, 0),
    '#ffd8bb',
    0.105 * (1 - i / 540),
  ]);
  let travel = -1;
  return (a, dt) => {
    blaze();
    const t = s.time;
    if (travel < 0 && a.beat > 0.73 && t > 1) travel = 0;
    comet.visible = travel >= 0 && travel < 1;
    if (travel >= 0) {
      travel += dt * 0.74;
      comet.position.set(12 - travel * 24, 4 - travel * 6, -1);
      comet.rotation.z = 0.24;
      if (travel > 4) travel = -1;
    }
    belt.rotation.y = -t * 0.09;
    belt.scale.setScalar(1 + a.beat * 0.033);
    disk.rotation.x = (equalizer ? 0.56 : 0.288) + 0.052 * Math.sin(t * 0.23);
    planets.forEach(({ r, obj, path, size, glow, moon, trail }, i) => {
      const phase =
        (equalizer ? i * 2.4 : [2.7, 4.35, 1.81, 3.28, 0.49, 5.76, 2.7, 3.73][i]) +
        (t * (equalizer ? 0.58 : 0.38)) / (1 + i * 0.7);
      const v = a.spectrum[4 + i * 8];
      obj.position.set(r * Math.cos(phase), 0, r * Math.sin(phase));
      obj.rotation.y = t * 0.15;
      obj.rotation.z = i === 5 ? -0.32 : 0.18;
      obj.material.uniforms.sun.value
        .copy(obj.position)
        .applyQuaternion(disk.quaternion)
        .negate()
        .normalize()
        .add(vec(0, 0.27, 0.12));
      obj.scale.setScalar(size * (equalizer ? 0.56 + v * 1.34 : 1 + 0.018 * a.beat));
      path.material.opacity = 0.16 + (equalizer ? v * 0.58 : a.mid * 0.35);
      glow.material.opacity = 0.19 + (equalizer ? v : 0.42 * a.mid);
      if (moon)
        moon.position.set(1.7 * Math.cos(t + i), 0.34 * Math.sin(t + i), 1.7 * Math.sin(t + i));
      if (trail) trail.rotation.y = -phase + 0.6;
    });
  };
}
export function saturn(s: Stage): Animate {
  const disk = new T.Group();
  s.root.add(disk);
  disk.rotation.order = 'ZXY';
  disk.rotation.z = 0.36;
  disk.rotation.x = 0.32;
  const body = s.sphere(disk, 5, 2.91);
  s.glow(disk, '#f8af6a', 18, 0.45);
  const rings = Array.from({ length: 64 }, (_, i) => {
    const r = 3.6 + i * 0.078 + (i > 37 ? 0.32 : 0);
    const ring = s.orbit(disk, r, i % 6 ? s.accent : '#ffc689', 0.22);
    const dust = s.points(disk, s.low ? 150 : 420, (j) => {
      const p = random(j + i * 618) * tau,
        d = r + random(j + 78) * 0.078;
      return [
        vec(d * Math.cos(p), 0.044 * Math.sin(p * 8 + i), d * Math.sin(p)),
        i % 7 ? '#ffcfa1' : s.accent,
        0.03 + random(j + 100) * 0.042,
      ];
    });
    return { dust, ring };
  });
  return (a) => {
    body.rotation.y = s.time * 0.17;
    disk.rotation.x = 0.32 + 0.09 * Math.sin(s.time * 0.32);
    rings.forEach(({ dust, ring }, i) => {
      ring.material.opacity = 0.07 + 0.32 * a.spectrum[i];
      dust.rotation.y = -s.time * (0.41 - i * 0.004);
      dust.scale.y = 1 + 3 * a.spectrum[i] + 2 * a.beat;
      dust.position.y = 0.12 * Math.sin(i * 0.27 + s.time * 2) * a.spectrum[i];
    });
  };
}
