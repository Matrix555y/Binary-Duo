import * as T from 'three';
import { Stage, type Animate } from './stage';
import { solar, saturn } from './planets';
import { earth, rocks, meteors } from './flight';
import { galaxy, nebula, pulsar } from './deep';
import { Quality } from '../quality';
import type { AudioFeatures } from '../audio';

const builders = [
  solar,
  earth,
  rocks,
  (s: Stage) => galaxy(s, true),
  (s: Stage) => solar(s, true),
  galaxy,
  nebula,
  saturn,
  pulsar,
  meteors,
];
const vertexShader = `
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragmentShader = `
varying vec2 v;
uniform sampler2D previous,frame;
uniform float transition,aspect,kick,hole,strength;
void main(){
 vec2 p=v-.5;
 float radius=length(p*vec2(aspect,1.));
 float t=smoothstep(0.,1.,transition);
 float warp=sin(t*3.14159265)*strength;
 float lens=hole*smoothstep(.15,.26,radius)*.008/(.026+radius*radius);
 vec2 uv=.5+p*(1.-lens-.23*warp);
 vec2 ray=p*(warp*.036+kick*.002);
 vec3 col=texture2D(frame,uv).rgb;
 if(t<1.){
   vec3 past=vec3(0.),next=vec3(0.);
   for(int i=0;i<6;i++){
    float s=float(i)/6.;
    past+=texture2D(previous,.5+p*(1.-.39*warp)-ray*s*4.).rgb;
    next+=texture2D(frame,uv+ray*s*4.).rgb;
   }
   col=mix(past,next,t)/6.;
 }
 float edge=smoothstep(.24,.76,length(p));
 col*=1.-edge*.41;
 gl_FragColor=vec4(col,1.);
}
`;
export function render3D(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  accent: string,
  calm: boolean
) {
  const quality = new Quality();
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: false });
  const s = new Stage(accent, quality.low);
  const camera = new T.Camera();
  let current = new T.WebGLRenderTarget(1, 1),
    previous = new T.WebGLRenderTarget(1, 1);
  const uniforms = {
    strength: { value: calm ? 0 : 1 },
    previous: { value: previous.texture },
    frame: { value: current.texture },
    transition: { value: 1 },
    aspect: { value: 1 },
    kick: { value: 0 },
    hole: { value: 0 },
  };
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    })
  );
  screen.frustumCulled = false;
  let animate: Animate | undefined;
  function size() {
    const w = innerWidth,
      h = innerHeight;
    const scale = Math.min(quality.ratio, Math.sqrt((quality.low ? 990000 : 3600000) / (w * h)));
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    current.setSize(canvas.width, canvas.height);
    previous.setSize(canvas.width, canvas.height);
    s.uniforms.resolution.value = canvas.height * 1.22;
    s.camera.aspect = uniforms.aspect.value = w / h;
    s.camera.updateProjectionMatrix();
    uniforms.transition.value = 1;
    s.low = quality.low;
  }
  return {
    size,
    choose(index: number) {
      if (animate) {
        const swap = previous;
        previous = current;
        current = swap;
        uniforms.previous.value = previous.texture;
        uniforms.frame.value = current.texture;
        uniforms.transition.value = 0;
      }
      s.begin(index);
      animate = builders[index](s);
      uniforms.hole.value = index === 3 ? 1 : 0;
    },
    draw(dt: number, a: AudioFeatures, x: number, y: number, elapsed: number) {
      if (quality.measure(elapsed)) size();
      uniforms.transition.value = Math.min(1, uniforms.transition.value + elapsed / 1.26);
      const warp = calm ? 0 : Math.sin(uniforms.transition.value * Math.PI);
      s.move(dt, a, x, y, 1 + 0.18 * warp);
      animate?.(a, dt);
      uniforms.kick.value = a.beat;
      renderer.setRenderTarget(current);
      renderer.render(s.scene, s.camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, camera);
    },
    dispose() {
      s.dispose();
      current.dispose();
      previous.dispose();
      screen.material.dispose();
      screen.geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
