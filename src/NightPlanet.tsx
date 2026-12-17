import { renderRatio } from './lib/resolution';
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { disposeTree, vec } from './visualizer/universe/stage';
import { surface, tau } from './visualizer/scenes/art';
import { cities } from './lib/data';
import { lightweight } from './lib/device';
import type { Station } from './lib/radio';
import type { useRadio } from './useRadio';
import { decodeMap, earthMaps, surfaceGLSL } from './earthSurface';

const rad = tau / 360;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function coordinates(lon: number, lat: number) {
  return vec(
    Math.cos(lat * rad) * Math.cos(lon * rad),
    Math.sin(lat * rad),
    -Math.cos(lat * rad) * Math.sin(lon * rad)
  );
}

type Props = {
  discovery?: boolean;
  radio: ReturnType<typeof useRadio>;
  station?: Station;
  paused: boolean;
  open: () => void;
};
export default function NightPlanet(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(props);
  current.current = props;
  useEffect(() => {
    const el = canvas.current!;
    const context = el.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) {
      el.classList.add('no-planet');
      return;
    }
    const renderer = new T.WebGLRenderer({ canvas: el, context, alpha: true, antialias: true });
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(40, 1, 0.05, 30);
    let disposed = false;
    let loaded = 0;
    const [day, atlas] = earthMaps.map((url) => {
      const tex = new T.Texture();
      tex.wrapS = T.RepeatWrapping;
      tex.flipY = false;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      decodeMap(url, renderer.capabilities.maxTextureSize)
        .then((img) => {
          if (!disposed) {
            tex.image = img;
            tex.needsUpdate = true;
            loaded++;
          }
        })
        .catch(() => {
          if (!disposed) el.classList.add('no-planet');
        });
      return tex;
    });
    const globe = new T.Group();
    scene.add(globe);
    const uniforms = { relief: { value: day }, lights: { value: atlas }, bass: { value: 0 } };
    const sphere = new T.Mesh(
      new T.SphereGeometry(1, lightweight ? 128 : 192, lightweight ? 80 : 112),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 coord;varying vec3 norm,eye;
 void main(){coord=uv;norm=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
        fragmentShader: `uniform float bass;varying vec2 coord;varying vec3 norm,eye;
 ${surfaceGLSL}
 void main(){
 vec3 N=normalize(norm);
 gl_FragColor=vec4(earthColor(vec2(coord.x,1.-coord.y),dot(N,normalize(eye)),N.xy,bass),1.);}`,
      })
    );
    globe.add(sphere);
    const c = surface(128),
      g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, a] of [
      [0, 1],
      [0.12, 0.8],
      [0.32, 0.32],
      [0.56, 0.09],
      [1, 0],
    ])
      g.addColorStop(k, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    const texture = new T.CanvasTexture(c.canvas);
    function shine(parent: T.Object3D, hue: string, size: number) {
      const obj = new T.Sprite(
        new T.SpriteMaterial({
          map: texture,
          color: hue,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
        })
      );
      obj.scale.setScalar(size);
      parent.add(obj);
      return obj;
    }
    const orbits = Array.from({ length: 3 }, (_, i) => {
      const ring = new T.Group();
      scene.add(ring);
      ring.rotation.order = 'ZXY';
      ring.rotation.x = [0.19, 0.31, 0.39][i];
      ring.rotation.z = [0.28, -0.38, 0.62][i];
      const hue = ['#d9ff45', '#42e8c4', '#487bff'][i],
        r = [1.29, 1.26, 1.18][i];
      const path = Array.from({ length: 241 }, (_, j) =>
        vec(r * Math.cos((tau * j) / 240), 0, r * Math.sin((tau * j) / 240))
      );
      ring.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(path),
          new T.LineBasicMaterial({
            color: hue,
            transparent: true,
            opacity: i === 0 ? 0.68 : 0.41,
            depthWrite: false,
          })
        )
      );
      const dot = shine(ring, hue, 0.16);
      const pin = new T.Mesh(
        new T.SphereGeometry(0.012, 12, 8),
        new T.MeshBasicMaterial({ color: 0xffffff })
      );
      ring.add(pin);
      return { dot, pin, r };
    });
    // A single draw call for the frequency strip on the front arc of the orbit.
    const bins = lightweight ? 48 : 96;
    const strip = new T.BufferGeometry();
    const vertices = new T.BufferAttribute(new Float32Array(bins * 6), 3);
    const colors = new T.BufferAttribute(new Float32Array(bins * 6), 3);
    const gradient = new T.Color();
    for (let i = 0; i < bins; i++) {
      gradient.setHSL(0.19 + (0.58 * i) / bins, 0.94, 0.66);
      gradient.toArray(colors.array, i * 6);
      gradient.toArray(colors.array, i * 6 + 3);
    }
    strip.setAttribute('position', vertices);
    strip.setAttribute('color', colors);
    const eq = new T.LineSegments(
      strip,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      })
    );
    eq.frustumCulled = false;
    eq.visible = false;
    eq.material.opacity = 0;
    orbits[0].pin.parent!.add(eq);
    const marker = new T.Group();
    globe.add(marker);
    marker.visible = false;
    const glow = shine(marker, '#d7ff32', 0.44);
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.004, 0.008, 0.38, 16),
      new T.MeshBasicMaterial({ color: '#f5ff9b' })
    );
    beam.position.y = 0.19;
    marker.add(beam);
    for (let i = 1; i <= 5; i++) {
      const light = new T.Mesh(
        new T.CylinderGeometry(i * 0.006, i * 0.013, 0.39, 12),
        new T.MeshBasicMaterial({
          transparent: true,
          blending: T.AdditiveBlending,
          color: '#cfff28',
          opacity: 0.25 / i,
          depthWrite: false,
        })
      );
      light.position.y = 0.19;
      marker.add(light);
    }
    const ripple = [0, 1, 2].map(() => {
      const circle = new T.Mesh(
        new T.RingGeometry(0.094, 0.1, 80),
        new T.MeshBasicMaterial({
          color: '#e4ff5d',
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
        })
      );
      circle.rotation.x = -Math.PI / 2;
      marker.add(circle);
      return circle;
    });
    const pinLights = new T.Group();
    globe.add(pinLights);
    const dots = Array.from({ length: 36 }, (_, i) =>
      shine(pinLights, ['#ffc166', '#8a99ff', '#ff79dc'][i % 3], 0.066)
    );
    if (current.current.discovery) {
      cities.forEach(({ lon, lat }, i) => {
        const p = coordinates(lon, lat);
        const hue = ['#d9ff45', '#3affdf', '#c286ff'][i % 3];
        const node = shine(globe, hue, i < 8 ? 0.17 : 0.06);
        node.position.copy(p).multiplyScalar(1.01);
        const disk = new T.Mesh(
          new T.RingGeometry(0.019, 0.024, 36),
          new T.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0.8 })
        );
        disk.position.copy(node.position);
        disk.quaternion.setFromUnitVectors(vec(0, 0, 1), p);
        if (i >= 8) disk.scale.setScalar(0.52);
        globe.add(disk);
        if (i < 8) {
          const beacon = new T.Mesh(
            new T.CylinderGeometry(0.002, 0.007, 0.13, 8),
            new T.MeshBasicMaterial({ color: hue })
          );
          beacon.position.copy(p).multiplyScalar(1.07);
          beacon.quaternion.setFromUnitVectors(vec(0, 1, 0), p);
          globe.add(beacon);
        }
      });
      void import('./globeLayers')
        .then(({ regions }) => {
          if (disposed) return;
          const pairs: T.Vector3[] = [];
          for (const f of regions.features) {
            const geo = f.geometry;
            const polys =
              geo.type === 'Polygon'
                ? [geo.coordinates]
                : geo.type === 'MultiPolygon'
                  ? geo.coordinates
                  : [];
            for (const [ring] of polys)
              for (let i = 1; i < ring.length; i++) {
                pairs.push(
                  coordinates(ring[i - 1][0], ring[i - 1][1]).multiplyScalar(1.002),
                  coordinates(ring[i][0], ring[i][1]).multiplyScalar(1.002)
                );
              }
          }
          globe.add(
            new T.LineSegments(
              new T.BufferGeometry().setFromPoints(pairs),
              new T.LineBasicMaterial({ color: '#3affe3', transparent: true, opacity: 0.55 })
            )
          );
        })
        .catch(() => {});
    }
    const halo = new T.Mesh(
      new T.SphereGeometry(1.19, 96, 64),
      new T.ShaderMaterial({
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms,
        vertexShader: `varying vec3 p; void main(){p=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec3 p;uniform float bass;void main(){float d=length(cross(normalize(p),vec3(0.,0.,length(cameraPosition))));float k=max(0.,d-1.);gl_FragColor=vec4(mix(vec3(.16,.36,1.),vec3(.06,.89,.92),smoothstep(-1.,1.,p.x)),(.57*exp(-k*33.)+.23*exp(-k*15.))*(1.+.34*bass));}`,
      })
    );
    scene.add(halo);
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.position.z = Math.max(current.current.discovery ? 3.11 : 3.34, 3.55 / camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(renderRatio(w, h, devicePixelRatio, lightweight));
      renderer.setSize(w, h, false);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    let lon = 82,
      lat = 51,
      fromLon = 82,
      fromLat = 51,
      toLon = 82,
      toLat = 51,
      travel = 1,
      selected = '',
      time = 0,
      last = 0,
      frame = 0;
    let mx = 0,
      my = 0,
      px = 0,
      py = 0,
      drag: { x: number; y: number; id: number } | undefined,
      vertical = 0,
      moved = false,
      offset = 0,
      tilt = 0,
      rest = 0;
    function move(e: PointerEvent) {
      const b = el.getBoundingClientRect();
      mx = (e.clientX - b.left) / b.width - 0.5;
      my = (e.clientY - b.top) / b.height - 0.5;
      if (drag?.id === e.pointerId) {
        const shift = e.clientX - drag.x,
          rise = e.clientY - drag.y;
        if (!moved && Math.hypot(shift, rise) < 5) return;
        moved = true;
        offset -= shift * 0.36;
        vertical = T.MathUtils.clamp(vertical + rise * 0.32, -82 - lat, 82 - lat);
        drag.x = e.clientX;
        drag.y = e.clientY;
        rest = 4;
      }
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      moved = false;
      el.setPointerCapture(e.pointerId);
    }
    function up(e: PointerEvent) {
      if (e.pointerId !== drag?.id) return;
      drag = undefined;
    }
    function leave() {
      mx = my = 0;
    }
    function open() {
      if (!moved) current.current.open();
    }
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', open);
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (current.current.paused || document.hidden) {
        last = 0;
        return;
      }
      if (last && now - last < (lightweight ? 32 : 15)) return;
      const dt = last ? Math.min(0.075, (now - last) / 1000) : 0.016;
      last = now;
      const { station, radio } = current.current,
        a = radio.rhythm.current;
      const reduced = calm();
      time += reduced ? 0 : dt * (0.7 + (a?.energy ?? 0));
      marker.visible = !!station;
      pinLights.visible = !!station;
      if (station && selected !== station.stationuuid) {
        fromLon = lon + offset;
        fromLat = lat;
        offset = 0;
        vertical = 0;
        const delta = ((((station.geo_long - fromLon + 540) % 360) + 360) % 360) - 180;
        toLon = fromLon + delta;
        toLat = Math.min(60, Math.max(-60, station.geo_lat - 7));
        travel = selected && !reduced ? 0 : 1;
        selected = station.stationuuid;
        const p = coordinates(station.geo_long, station.geo_lat);
        marker.position.copy(p).multiplyScalar(1.006);
        marker.quaternion.setFromUnitVectors(vec(0, 1, 0), p);
        dots.forEach((dot, i) => {
          const item = radio.stations[(i * 47) % radio.stations.length];
          if (item)
            dot.position.copy(coordinates(item.geo_long, item.geo_lat)).multiplyScalar(1.003);
        });
      }
      travel = Math.min(1, travel + dt / 1.36);
      const f = 1 - (1 - travel) ** 3;
      lon = fromLon + (toLon - fromLon) * f;
      lat = fromLat + (toLat - fromLat) * f;
      if (!reduced) {
        px += (mx - px) * (1 - Math.exp(-dt * 5));
        py += (my - py) * (1 - Math.exp(-dt * 5));
      }
      if (rest > 0) rest -= dt;
      else if (drag === undefined) {
        offset *= Math.exp(-dt * 2.7);
        vertical *= Math.exp(-dt * 2.7);
      }
      tilt = T.MathUtils.clamp(lat + vertical + py * 12, -85, 85);
      globe.rotation.set(
        tilt * rad,
        -Math.PI / 2 - (lon + offset + px * 17 + Math.sin(time * 0.23) * 9) * rad,
        0,
        'XYZ'
      );
      globe.scale.setScalar(1 - 0.08 * Math.sin(travel * Math.PI));
      halo.scale.copy(globe.scale);
      const beat = reduced ? 0 : (a?.beat ?? 0);
      const live = !reduced && a?.live && radio.playing;
      const smooth = 1 - Math.exp(-dt * 9);
      uniforms.bass.value += ((live ? a.bass : 0) - uniforms.bass.value) * smooth;
      eq.material.opacity += ((live ? 0.98 : 0) - eq.material.opacity) * smooth;
      eq.visible = !!live || (eq.visible && eq.material.opacity > 0.025);
      if (live) {
        for (let i = 0; i < bins; i++) {
          const theta = (0.06 + (0.88 * i) / bins) * Math.PI;
          const power = a.spectrum[Math.floor((62 * i) / bins)];
          const x = Math.cos(theta) * orbits[0].r,
            z = Math.sin(theta) * orbits[0].r;
          vertices.setXYZ(i * 2, x, 0, z);
          vertices.setXYZ(i * 2 + 1, x, 0.013 + 0.19 * power * power, z);
        }
        vertices.needsUpdate = true;
      }
      el.parentElement?.style.setProperty('--mid', String(live ? a.mid : 0));
      pinLights.scale.setScalar(1 + (live ? a.treble * 0.018 : 0));
      glow.scale.setScalar(0.41 + beat * 0.18);
      ripple.forEach((circle, i) => {
        const phase = (time * 0.46 + i / 3) % 1;
        circle.scale.setScalar(0.44 + phase * 1.12 + beat * 0.16);
        circle.material.opacity = 1 - phase * 0.93;
      });
      orbits.forEach(({ dot, pin, r }, i) => {
        const angle = time * (0.34 + i * 0.09) + i * 2.4 + 0.88;
        dot.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        dot.scale.setScalar(0.16 + (live ? 0.13 * a.treble : 0));
        pin.position.copy(dot.position);
      });
      renderer.render(scene, camera);
      if (loaded === earthMaps.length && !el.dataset.ready) el.dataset.ready = 'true';
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', open);
      disposeTree(scene);
      texture.dispose();
      disposed = true;
      day.dispose();
      atlas.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);
  return (
    <canvas
      ref={canvas}
      className="night-planet"
      aria-label={
        !props.discovery ? 'Ночная Земля. Выбрать радиостанцию' : 'Открыть карту артистов'
      }
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') props.open();
      }}
    />
  );
}
