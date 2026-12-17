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
uniform float opacity;
out vec4 color;
${surfaceGLSL}
void main(){
 if(light.x<0.) discard;
 color=vec4(earthColor(uv,light.x,clamp(light.yz,-1.,1.),0.)*opacity,opacity);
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
