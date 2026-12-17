import type { CustomLayerInterface, Map as LibreMap } from 'maplibre-gl';
import { earthMaps, decodeMap, surfaceGLSL } from './earthSurface';

// MapLibre's globe matrix projects a unit sphere, +Y north and +Z Greenwich.
// Draw in the existing WebGL context, below the interactive vector features.
const vertex = `#version 300 es
uniform mat4 matrix;
uniform vec4 horizon;
out vec2 uv;
out vec3 light;
void main(){
 int row=gl_VertexID/514;
 int i=gl_VertexID%514;
 uv=vec2(float(i/2)/256.,float(row+i%2)/128.);
 vec2 r=(uv-.5)*vec2(6.28318530718,-3.14159265359);
 vec3 p=vec3(sin(r.x)*cos(r.y),sin(r.y),cos(r.x)*cos(r.y));
 light.x=(dot(p,horizon.xyz)+horizon.w)/max(.001,length(horizon.xyz)+horizon.w);
 gl_Position=matrix*vec4(p,1.);
 light.yz=gl_Position.xy/gl_Position.w;
 gl_Position.z=0.;
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 light;
uniform float opacity, theatrical;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 a=floor(p), b=fract(p); b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
}
out vec4 color;
${surfaceGLSL}
void main(){
 if(light.x<0.) discard;
 vec3 c=earthColor(uv,light.x,clamp(light.yz,-1.,1.),0.);
 if(theatrical>.5){
   vec2 p=uv*vec2(70.,48.);
   p.y+=1.2*sin(p.x*1.35)+noise2(p*2.);
   float cloud=.56*noise2(p)+.25*noise2(p*3.1)+.13*noise2(p*7.7)+.06*noise2(p*23.);
   float sun=clamp(.65+.7*light.z-.22*light.y,.2,1.);
   c*=vec3(.83,.93,1.)*(.52+.5*sun);
   c=mix(c,vec3(.31,.66,.82),.82*(1.-smoothstep(.0,.066,uv.y)));
   c+=vec3(.05,.13,.29)*pow(1.-clamp(light.x,0.,1.),3.);
   c=mix(c,vec3(.82,.94,1.),smoothstep(.59,.93,cloud)*sun*.53);
   c+=vec3(.33,.56,.67)*pow(1.-clamp(light.x,0.,1.),14.)*sun;
 }
 color=vec4(c*opacity,opacity);
}`;

export function earthLayer(map: LibreMap): CustomLayerInterface {
  let shader: WebGLProgram | null = null;
  let textures: WebGLTexture[] = [];
  let disposed = false;
  return {
    id: 'earth-surface',
    type: 'custom',
    renderingMode: '2d',
    onAdd(_, gl) {
      if (!(gl instanceof WebGL2RenderingContext)) return;
      const program = gl.createProgram();
      for (const [kind, text] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
        const stage = gl.createShader(kind)!;
        gl.shaderSource(stage, text);
        gl.compileShader(stage);
        gl.attachShader(program, stage);
        gl.deleteShader(stage);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return;
      }
      shader = program;
      const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const ext = gl.getExtension('EXT_texture_filter_anisotropic');
      const anisotropy = ext ? Math.min(4, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
      Promise.all(earthMaps.map((url) => decodeMap(url, maxTexture)))
        .then((images) => {
          if (disposed || gl.isContextLost()) return;
          const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
          textures = images.map((img) => {
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, anisotropy);
            gl.generateMipmap(gl.TEXTURE_2D);
            return tex;
          });
          gl.bindTexture(gl.TEXTURE_2D, prev);
          map.triggerRepaint();
        })
        .catch(() => {
          /* The offline vector land layer stays visible. */
        });
    },
    render(gl, { defaultProjectionData: p }) {
      if (!shader || !textures.length || p.projectionTransition < 1) return;
      const opacity = Math.min(1, (5.35 - map.getZoom()) / 1.7);
      if (opacity <= 0) return;
      gl.useProgram(shader);
      gl.uniformMatrix4fv(gl.getUniformLocation(shader, 'matrix'), false, p.mainMatrix);
      gl.uniform4fv(gl.getUniformLocation(shader, 'horizon'), p.clippingPlane);
      gl.uniform1f(gl.getUniformLocation(shader, 'opacity'), opacity);
      gl.uniform1f(
        gl.getUniformLocation(shader, 'theatrical'),
        map.getContainer().hasAttribute('data-film') ? 1 : 0
      );
      const previous = gl.getParameter(gl.ACTIVE_TEXTURE);
      textures.forEach((tex, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(gl.getUniformLocation(shader!, i ? 'lights' : 'relief'), i);
      });
      gl.disable(gl.CULL_FACE);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 514 * 128);
      gl.activeTexture(previous);
    },
    onRemove(_, gl) {
      disposed = true;
      for (const texture of textures) gl.deleteTexture(texture);
      gl.deleteProgram(shader);
      textures = [];
    },
  };
}
