import { lightweight } from '../lib/device';

// Polar coordinates keep orbital motion on the GPU. Negative radii are distant stars.
const vertex = `
attribute vec4 orbit;
attribute vec4 tint;
uniform vec2 size, pointer;
uniform float time, density, motion;
varying vec4 light;
void main(){
  vec2 shift=pointer*motion;
  float r=orbit.x;
  vec2 p;
  float zoom=1.;
  if(r<0.){
    p=orbit.yz + shift * (-r) * .065;
  }else{
    float angle=orbit.y+time*(.06+.055/(.4+r))+shift.x*.28;
    float tilt=1.02-shift.y*.46;
    float y=r*sin(angle);
    float z=y*sin(tilt)+orbit.z*cos(tilt);
    zoom=3./(3.-z);
    vec2 d=vec2(r*cos(angle),y*cos(tilt)-orbit.z*sin(tilt));
    float roll=.39+shift.x*.24;
    d=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*d;
    bool portrait = size.x < size.y;
    p=d*zoom*min(size.x*(portrait?1.39:.8),size.y*1.48)/size+shift*.055;
    p+=portrait?vec2(0.,.31):vec2(.41,.02);
  }
  gl_Position=vec4(p,0.,1.);
  gl_PointSize=max(1.,orbit.w*density*zoom);
  light=tint;
}`;
const fragment = `
precision mediump float;
varying vec4 light;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  float glow=max(0.,1.-r);
  gl_FragColor=vec4(light.rgb,light.a*glow*glow);
}`;

export function galaxy(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!context) return;
  const gl = context;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const count = lightweight ? 30000 : 78000;
  const cloud = new Float32Array(count * 8);
  let seed = 721;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const scatter = () => rand() + rand() + rand() - 1.5;
  for (let i = 0; i < count; i++) {
    if (i < 60) {
      cloud.set(
        [
          rand() * 0.07,
          rand() * 6.28,
          scatter() * 0.024,
          25 + rand() * 105,
          0.48,
          0.94,
          0.72,
          0.036,
        ],
        i * 8
      );
      continue;
    }
    if (i < 1700) {
      cloud.set(
        [
          -rand(),
          rand() * 2.2 - 1.1,
          rand() * 2.2 - 1.1,
          1 + rand() ** 5 * 3,
          0.74,
          0.82,
          1,
          rand() * 0.92,
        ],
        i * 8
      );
      continue;
    }
    const r = rand() ** 1.22;
    const arm = ((i % 3) * Math.PI * 2) / 3;
    const angle =
      arm +
      5.9 * Math.log(1 + r * 2) +
      scatter() * (i % 4 ? 0.35 : 3.8) +
      0.09 * Math.sin(r * 36 + arm);
    const z = scatter() * (0.022 + 0.086 * (1 - r) ** 5 + 0.03 * r);
    const fog = i % 12 === 0;
    const radius = fog ? rand() * 14 + 6 : 1 + rand() ** 6 * 3.3;
    const warm = Math.exp(-r * 4.8);
    const blue = Math.sin(angle * 3 - r * 7) * 0.17;
    const alpha = (fog ? 0.043 : 0.48) * (0.3 + rand()) * (1 - r ** 3) * (78000 / count) ** 0.68;
    cloud.set(
      [r, angle, z, radius, 0.14 + warm + blue, 0.6 + warm * 0.31 - blue, 1.0 - warm * 0.26, alpha],
      i * 8
    );
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, cloud, gl.STATIC_DRAW);
  for (const [offset, name] of ['orbit', 'tint'].entries()) {
    const attr = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 4, gl.FLOAT, false, 32, offset * 16);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const size = uniform('size'),
    pointer = uniform('pointer'),
    time = uniform('time');
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  gl.uniform1f(uniform('motion'), reduced ? 0 : 1);
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    frame = 0,
    last = 0;
  function draw(now: number) {
    frame = 0;
    const blend = reduced ? 1 : 1 - Math.exp(-Math.min(64, now - last) / 135);
    last = now;
    x += (tx - x) * blend;
    y += (ty - y) * blend;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(pointer, x, y);
    gl.uniform1f(time, reduced ? 0 : now / 1000);
    gl.drawArrays(gl.POINTS, 0, count);
    if (!reduced) frame = requestAnimationFrame(draw);
  }
  function move(e: PointerEvent) {
    const strength = reduced ? 0.3 : 1;
    tx = ((e.clientX / innerWidth) * 2 - 1) * strength;
    ty = (1 - (e.clientY / innerHeight) * 2) * strength;
    // Keep the galaxy still between gestures when motion is reduced.
    if (reduced && !frame) frame = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio, lightweight ? 1.25 : 1.75);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform1f(
      uniform('density'),
      dpr * Math.min(1.65, Math.max(0.65, Math.min(canvas.clientWidth, canvas.clientHeight) / 770))
    );
    cancelAnimationFrame(frame);
    draw(performance.now());
  });
  resize.observe(canvas);
  canvas.parentElement!.addEventListener('pointermove', move);
  return () => {
    resize.disconnect();
    cancelAnimationFrame(frame);
    canvas.parentElement?.removeEventListener('pointermove', move);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
