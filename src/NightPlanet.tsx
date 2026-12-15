import { useEffect, useRef } from 'react';
import * as T from 'three';
import { disposeTree, vec } from './visualizer/universe/stage';
import { surface, tau } from './visualizer/scenes/art';
import { lightweight } from './lib/device';
import type { Station } from './lib/radio';
import type { useRadio } from './useRadio';
import night from './assets/night-earth.jpg?inline';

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
    const atlas = new T.TextureLoader().load(night);
    atlas.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const globe = new T.Group();
    scene.add(globe);
    const uniforms = { mapTex: { value: atlas }, bass: { value: 0 } };
    const sphere = new T.Mesh(
      new T.SphereGeometry(1, 128, 80),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 coord;varying vec3 norm,eye;
 void main(){coord=uv;norm=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
        fragmentShader: `uniform sampler2D mapTex;uniform float bass;varying vec2 coord;varying vec3 norm,eye;
 void main(){
 vec3 N=normalize(norm);
 float f=1.-max(0.,dot(N,normalize(eye)));
 vec3 tex=texture2D(mapTex,coord).rgb;
 float land=smoothstep(.04,.31,tex.b);
 float lights=max(0.,tex.r-tex.b*.45);
 vec3 col=vec3(.008,.015,.072)+vec3(.115,.054,.225)*land;
 col+=vec3(2.35,1.51,.73)*pow(lights,1.06);
 col+=mix(vec3(.12,.32,1.),vec3(.45,.16,1.),.5+.5*N.x)*(pow(f,2.4)+.27*max(0.,N.y)*pow(f,.68))*(1.+.26*bass);
 col+=vec3(.56,.74,1.)*pow(f,10.);
 gl_FragColor=vec4(col,1.);}`,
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
      const hue = ['#e5ff55', '#a568ff', '#7764ea'][i],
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
    const marker = new T.Group();
    globe.add(marker);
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
    const halo = new T.Mesh(
      new T.SphereGeometry(1.19, 96, 64),
      new T.ShaderMaterial({
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms,
        vertexShader: `varying vec3 p; void main(){p=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec3 p;uniform float bass;void main(){float d=length(cross(normalize(p),vec3(0.,0.,length(cameraPosition))));float k=max(0.,d-1.);gl_FragColor=vec4(mix(vec3(.16,.36,1.),vec3(.5,.11,1.),smoothstep(-1.,1.,p.x)),(.57*exp(-k*33.)+.23*exp(-k*15.))*(1.+.34*bass));}`,
      })
    );
    scene.add(halo);
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.position.z = Math.max(3.43, 3.8 / camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, lightweight ? 1.5 : 2));
      renderer.setSize(w, h, false);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    let lon = 38,
      lat = 27,
      fromLon = 38,
      fromLat = 27,
      toLon = 38,
      toLat = 27,
      travel = 1,
      selected = '',
      time = 0,
      last = 0,
      frame = 0;
    let mx = 0,
      my = 0,
      px = 0,
      py = 0,
      drag: number | undefined,
      moved = false,
      offset = 0,
      tilt = 0,
      rest = 0;
    function move(e: PointerEvent) {
      const b = el.getBoundingClientRect();
      mx = (e.clientX - b.left) / b.width - 0.5;
      my = (e.clientY - b.top) / b.height - 0.5;
      if (drag !== undefined) {
        const shift = e.clientX - drag;
        if (Math.abs(shift) > 2) moved = true;
        offset -= shift * 0.36;
        drag = e.clientX;
        rest = 3;
      }
    }
    function down(e: PointerEvent) {
      drag = e.clientX;
      moved = false;
      el.setPointerCapture(e.pointerId);
    }
    function up() {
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
      if (station && selected !== station.stationuuid) {
        fromLon = lon + offset;
        fromLat = lat;
        offset = 0;
        const delta = ((((station.geo_long - fromLon + 540) % 360) + 360) % 360) - 180;
        toLon = fromLon + delta;
        toLat = Math.min(60, Math.max(-60, station.geo_lat - 21));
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
      lon = fromLon + (toLon - fromLon) * f + 360 * f * (travel < 1 ? 1 : 0);
      lat = fromLat + (toLat - fromLat) * f;
      if (!reduced) {
        px += (mx - px) * (1 - Math.exp(-dt * 5));
        py += (my - py) * (1 - Math.exp(-dt * 5));
      }
      if (rest > 0) rest -= dt;
      else if (drag === undefined) offset *= Math.exp(-dt * 2.7);
      tilt = lat + py * 12;
      globe.rotation.set(
        tilt * rad,
        -Math.PI / 2 - (lon + offset + px * 17 + Math.sin(time * 0.23) * 9) * rad,
        0,
        'XYZ'
      );
      globe.scale.setScalar(1 - 0.08 * Math.sin(travel * Math.PI));
      halo.scale.copy(globe.scale);
      const beat = reduced ? 0 : (a?.beat ?? 0);
      uniforms.bass.value = a?.bass ?? 0;
      glow.scale.setScalar(0.41 + beat * 0.18);
      ripple.forEach((circle, i) => {
        const phase = (time * 0.46 + i / 3) % 1;
        circle.scale.setScalar(0.44 + phase * 1.12 + beat * 0.16);
        circle.material.opacity = 1 - phase * 0.93;
      });
      orbits.forEach(({ dot, pin, r }, i) => {
        const angle = time * (0.34 + i * 0.09) + i * 2.4 + 0.88;
        dot.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
        dot.scale.setScalar(0.16 + 0.04 * beat);
        pin.position.copy(dot.position);
      });
      renderer.render(scene, camera);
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
      atlas.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);
  return (
    <canvas
      ref={canvas}
      className="night-planet"
      aria-label="Ночная Земля. Выбрать радиостанцию"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') props.open();
      }}
    />
  );
}
