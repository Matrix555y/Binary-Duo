import type { SceneContext } from './base';
// Both effects sample the same generated star field. The canvas remains a fallback on devices without WebGL.
export function effect(ctx: SceneContext, nebula: boolean) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return;
  const program = gl.createProgram()!;
  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program, shader);
    gl!.deleteShader(shader);
  }
  compile(
    gl.VERTEX_SHADER,
    'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}'
  );
  compile(
    gl.FRAGMENT_SHADER,
    `
 precision highp float;
 uniform sampler2D stars;
 varying vec2 uv;
 uniform vec4 data;
 uniform vec2 dims;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
 float v=0.,b=.53;
 for(int i=0;i<6;i++){v+=b*noise(p);p=mat2(1.7,-1.15,1.15,1.7)*p+3.;b*=.51;}
 return v;
 }
 void main(){
 vec2 p=(uv-.5)*dims;
 float r=length(p);
 ` +
      (nebula
        ? `
 vec2 q=3.*p+vec2(data.x*.032,0.);
 float a=fbm(q+fbm(q*.64-data.x*.018)*2.5);
 float b=fbm(q*1.6+vec2(a*3.,data.x*.05));
 vec3 dust=mix(vec3(.05,.46,.88),vec3(.98,.19,.53),smoothstep(.25,.68,a+data.z*.12));
 vec3 col=dust*pow(b,3.)*(2.9+data.y)+vec3(1.,.65,.27)*pow(a*b*2.,6.)*(.44+data.w);
 col=col/(.95+col*.92);
 gl_FragColor=vec4(col+texture2D(stars,uv).rgb*.72,1.);
 `
        : `
 vec2 bend=p*(1.-.033/(r*r+.003));
 vec3 col=texture2D(stars,bend/dims+.5).rgb;
 col+=vec3(1.,.54,.21)*.002/(.007+abs(r-.18+data.y*.012));
 gl_FragColor=vec4(col,1.);
 `) +
      `}`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const pos = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.sky);
  const data = gl.getUniformLocation(program, 'data'),
    dims = gl.getUniformLocation(program, 'dims');
  return {
    paint(w: number, h: number, t: number, b: number, m: number, f: number) {
      const u = Math.min(w, h),
        scale = Math.min(1, (ctx.low ? 480 : 900) / Math.max(w, h));
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.uniform4f(data, t, b, m, f);
      gl.uniform2f(dims, w / u, h / u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.c.drawImage(canvas, -w / 2, -h / 2, w, h);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
