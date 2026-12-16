import night from './assets/night-earth.jpg?inline';
import day from './assets/relief.jpg?url';
import { lightweight } from './lib/device';

// Both NASA maps are equirectangular. Share the palette and the same UVs between
// the radio sphere and the geographic layer. Keep texture uploads below 4096.
export const earthMaps = [day, night];
export async function decodeMap(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const width = Math.min(lightweight ? 2048 : 4096, image.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width / 2;
  canvas.getContext('2d')!.drawImage(image, 0, 0, width, width / 2);
  return canvas;
}
export const surfaceGLSL = `
uniform sampler2D relief;
uniform sampler2D lights;
vec3 earthColor(vec2 uv, float facing, float north, float bass) {
 vec3 d=texture(relief,uv).rgb;
 vec3 n=texture(lights,uv).rgb;
 float land=smoothstep(-.095,.025,d.g-d.b);
 float level=dot(d,vec3(.27,.58,.15));
 float glow=max(0.,n.r-n.b*.58);
 float rim=1.-clamp(facing,0.,1.);
 float sun=clamp(.52+.65*north, .06,1.);
 vec3 sea=mix(vec3(.002,.026,.13),vec3(.015,.32,.82),d.b);
 vec3 ground=mix(vec3(.002,.055,.092),vec3(.045,.76,.53),smoothstep(.06,.68,level));
 ground+=vec3(.03,.24,.13)*clamp((d.g-d.r)*5.,0.,1.);
 vec3 col=mix(sea,ground,land)*(.58+sun*.76);
 col=mix(col,vec3(.37,.68,.85),smoothstep(.55,.95,d.b)*land);
 col+=vec3(2.15,1.56,.86)*pow(glow,1.13);
 col+=mix(vec3(.05,.29,.88),vec3(.09,.8,1.),sun)*(.35*pow(rim,2.)+.82*pow(rim,7.))*(1.+.22*bass);
 return col+vec3(.55,.8,1.)*pow(rim,24.);
}`;
