import * as T from 'three';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { random, surface } from '../scenes/art';

export function field() {
  const data = Uint8Array.from({ length: 64 ** 3 }, (_, i) => random(i) * 256);
  const map = new T.Data3DTexture(data, 64, 64, 64);
  map.format = T.RedFormat;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
export function atlas() {
  const c = surface(2048, 1024);
  const land = feature(
    world as never,
    world.objects.countries as never
  ) as unknown as GeoJSON.FeatureCollection;
  c.fillStyle = 'black';
  c.fillRect(0, 0, 2048, 1024);
  c.fillStyle = 'white';
  for (const { geometry: g } of land.features) {
    const parts =
      g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const rings of parts) {
      c.beginPath();
      for (const ring of rings)
        ring.forEach(([lon, lat], i) => {
          const x = ((lon + 180) / 360) * 2048,
            y = ((90 - lat) / 180) * 1024;
          if (!i) c.moveTo(x, y);
          else c.lineTo(x, y);
        });
      c.fill('evenodd');
    }
  }
  return new T.CanvasTexture(c.canvas);
}

export const shared = `
 uniform highp sampler3D field;
 uniform float clock, kick, bass, high, mid;
 float n(vec3 p){return texture(field,p/64.).r;}
 float turbulent(vec3 p){
   return .5*n(p)+.255*n(p*2.08)+.14*n(p*4.25)+.07*n(p*8.6)+.035*n(p*17.4);
 }
`;
export const globeVertex = `
 varying vec3 localPos,worldNormal,eye;
 varying vec2 coord;
 void main(){
   localPos=position;coord=uv;
   vec4 wp=modelMatrix*vec4(position,1.);
   eye=cameraPosition-wp.xyz;
   worldNormal=normalize(mat3(modelMatrix)*normal);
   gl_Position=projectionMatrix*viewMatrix*wp;
 }
`;
export const globeFragment =
  shared +
  `
 varying vec3 localPos,worldNormal,eye;
 varying vec2 coord;
 uniform vec3 tint,sun;
 uniform float kind;
 uniform sampler2D continents;
 void main(){
   vec3 p=normalize(localPos),N=normalize(worldNormal);
   float rim=1.-max(0.,dot(N,normalize(eye)));
   vec3 rgb;
   if(kind==8.){
     float f=turbulent(p*7.+clock*.17);
     float fire=turbulent(p*24.+f*4.-clock*.35);
     float filaments=abs(sin(21.*f+fire*4.));
     rgb=mix(vec3(.77,.105,.014),vec3(1.,.79,.16),smoothstep(.24,.78,fire+.17*filaments));
     rgb+=vec3(.27,.29,.12)*(pow(rim,2.)+pow(filaments,9.)*.65+.26*bass);
   }else if(kind==10.){
     rgb=vec3(.002,.003,.01)+pow(rim,4.)*vec3(.35,.07,.02);
   }else{
     float f=turbulent(p*7.+kind*9.);
     float d=turbulent(p*39.+f*3.);
     float diffuse=max(0.,dot(N,normalize(sun)));
     rgb=tint*(.48+.65*f+.32*d);
     if(kind==4.||kind==5.||kind==6.){
       float longitude=p.y*48.+f*1.6+d*.42;
       float band=n(vec3(longitude,kind,0.))+.16*sin(longitude*6.);
       rgb=mix(tint*vec3(.6,.4,.32),vec3(1.,.93,.84),clamp(band,0.,1.));
       rgb*=.86+.25*d;
     }
     if(kind==2.){
       float land=texture2D(continents,coord).r;
       rgb=mix(vec3(.018,.11,.26),vec3(.12,.25,.28)+.12*f,land);
       rgb+=vec3(.38,.47,.54)*smoothstep(.55,.78,turbulent(p*11.+d*1.4+clock*.01));
       rgb+=vec3(.46,.79,1.)*pow(rim,3.);
     }
     rgb*=.105+1.12*sqrt(diffuse);
     rgb+=vec3(.034,.024,.068)+tint*pow(rim,3.)*(.23+diffuse*.7+.15*mid);
   }
   gl_FragColor=vec4(rgb,1.);
 }
`;
export const background =
  shared +
  `
 varying vec3 localPos;
 uniform vec3 cold,warm;
 uniform float strength,seed;
 void main(){
  vec3 ray=normalize(localPos);
  vec3 p=ray*(3.25+mod(seed,3.))+vec3(clock*.016,2.+seed*8.,seed*13.);
  float a=turbulent(p);
  float b=turbulent(p*2.4+a*2.5);
  float dust=turbulent(p*7.+b*4.);
  float belt=exp(-abs(ray.y+ray.x*cos(seed*1.7)*.53+(a-.5)*.8)*3.);
  vec3 neb=mix(cold,warm,smoothstep(.35,.71,a));
  float cloud=pow(max(0.,b*.84+dust*.49-.38),3.)*5.5;
  vec3 col=vec3(.009,.013,.042)+neb*(cloud+.012)*(.14+belt*1.43)*strength*(.86+.24*mid);
  col+=vec3(.79,.66,.97)*pow(cloud,2.)*belt*.21;
  gl_FragColor=vec4(col/(1.+col*.58),1.);
 }
`;
export const starVertex = `
 attribute float radius;
 attribute vec3 pigment;
 varying vec3 color;
 uniform float clock, high, kick, resolution, speed;
 void main(){
   vec3 p=position;
   if(speed>0.)p.z=mod(p.z+speed,45.)-32.;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float flicker=.8+.2*sin(clock*1.5+position.y*20.);
   color=pigment*(.85+high*.72+kick*.15)*flicker;
   gl_PointSize=clamp(radius*resolution/max(1.,-mv.z),1.,48.);
   gl_Position=projectionMatrix*mv;
 }
`;
export const starFragment = `
 varying vec3 color;
 void main(){
   vec2 offset=gl_PointCoord*2.-1.;
   float r=length(offset);
   float energy=exp(-r*r*5.)+.52*exp(-r*r*60.);
   gl_FragColor=vec4(color,energy);
 }
`;
