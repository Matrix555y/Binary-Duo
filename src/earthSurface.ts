import night from './assets/night-earth.jpg?inline';
import day from './assets/relief.jpg?url';
import { lightweight } from './lib/device';

// Both NASA maps use equirectangular coordinates. A native upload avoids
// an extra full-size canvas. Only downsample if the GPU budget requires it.
export const earthMaps = [day, night];
export async function decodeMap(url: string, limit: number) {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  const width = Math.min(
    lightweight ? 2560 : matchMedia('(pointer:coarse)').matches ? 4096 : 5400,
    limit,
    image.naturalWidth
  );
  if (width === image.naturalWidth) return image;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width / 2;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, width / 2);
  return canvas;
}
export const surfaceGLSL = `
uniform sampler2D relief;
uniform sampler2D lights;
vec3 earthColor(vec2 uv, float facing, vec2 screen, float bass) {
 vec3 d=texture(relief,uv).rgb;
 vec3 n=texture(lights,uv).rgb;
 float land=smoothstep(-.095,.025,d.g-d.b);
 float level=dot(d,vec3(.27,.58,.15));
 float glow=max(0.,n.r-n.b*.58);
 float rim=1.-clamp(facing,0.,1.);
 float sun=smoothstep(-.86,.94,dot(vec3(screen,1.-rim),vec3(-.44,.78,.28)));
 float shelf=smoothstep(.15,.55,d.b);
 float coast=smoothstep(.04,.31,d.g)*shelf*(1.-land);
 vec3 sea=mix(vec3(.003,.031,.138),vec3(.014,.22,.59),shelf);
 sea+=vec3(.012,.17,.18)*coast;
 vec3 ground=mix(vec3(.002,.055,.092),vec3(.055,.69,.50),smoothstep(.06,.68,level));
 ground+=vec3(.03,.24,.13)*clamp((d.g-d.r)*5.,0.,1.);
 ground+=vec3(.16,.095,.028)*smoothstep(.07,.22,d.r-d.g);
 vec3 col=mix(sea,ground,land)*(.59+sun*.74);
 col=mix(col,vec3(.37,.68,.85),smoothstep(.55,.95,d.b)*land);
 col+=vec3(2.35,1.74,1.05)*pow(glow,1.1)*(1.12-.34*sun);
 col+=vec3(.04,.16,.22)*(1.-land)*pow(clamp(dot(vec3(screen,1.-rim),vec3(-.34,.49,.8)),0.,1.),18.)*.22;
 col+=mix(vec3(.05,.29,.88),vec3(.09,.8,1.),sun)*(.35*pow(rim,2.)+.82*pow(rim,7.))*(1.+.22*bass);
 return col+vec3(.55,.8,1.)*pow(rim,24.);
}`;
