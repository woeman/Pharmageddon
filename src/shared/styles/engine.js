// Redraws whatever a game paints on its canvas in another art style, live, on the
// graphics chip. How to write a style: README.md in this folder.
// A style is { id, name, base, css, textures: { name: () => canvas }, passes: [{ name, scale, frag }] }.
const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uFrame, uSmooth, uFlow, uMask; uniform vec2 uRes, uSize; uniform float uTime, uPx, uPic; uniform vec2 uScroll;
#define TAU 6.2831853
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p+17.17)); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 hsv(vec3 c){ vec4 K=vec4(0,-1./3.,2./3.,-1); vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)); vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r)); float d=q.x-min(q.w,q.y); return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-6)), d/(q.x+1e-6), q.x); }
vec3 rgb(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(1,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1),clamp(p-1.,0.,1.),c.y); }
// 1 where the picture is medicine teal, 0 elsewhere.
float teal(vec3 c){ vec3 h=hsv(c); return smoothstep(.40,.44,h.x)*(1.-smoothstep(.525,.55,h.x))*smoothstep(.45,.62,h.y)*smoothstep(.3,.45,h.z); }
`;
// Flattens grain, dither and leaves into clean areas while keeping edges.
const SMOOTH = (src) => `uniform sampler2D ${src}_; void main(){ vec2 t=1./uSize; const int R=3; vec3 best=vec3(0); float low=1e9;
for(int k=0;k<4;k++){ vec2 d=vec2(k%2==0?-1.:1., k<2?-1.:1.); vec3 m=vec3(0), s=vec3(0); for(int y=0;y<=R;y++) for(int x=0;x<=R;x++){ vec3 c=texture(${src}_,uv+d*vec2(x,y)*t).rgb; m+=c; s+=c*c; } m/=16.; s=abs(s/16.-m*m); float v=s.r+s.g+s.b; if(v<low){ low=v; best=m; } } o=vec4(best,1); }`;
const TENSOR = `void main(){ vec2 t=1./uSize; vec3 a=texture(uSmooth,uv+vec2(-t.x,-t.y)).rgb,b=texture(uSmooth,uv+vec2(0,-t.y)).rgb,c=texture(uSmooth,uv+vec2(t.x,-t.y)).rgb,d=texture(uSmooth,uv+vec2(-t.x,0)).rgb,e=texture(uSmooth,uv+vec2(t.x,0)).rgb,f=texture(uSmooth,uv+vec2(-t.x,t.y)).rgb,g=texture(uSmooth,uv+vec2(0,t.y)).rgb,h=texture(uSmooth,uv+t).rgb;
vec3 x=(c+2.*e+h-a-2.*d-f)/4., y=(f+2.*g+h-a-2.*b-c)/4.; o=vec4(dot(x,x),dot(x,y),dot(y,y),sqrt(dot(x,x)+dot(y,y))); }`;
const BLUR = (src, d) => `uniform sampler2D ${src}_; void main(){ vec2 t=${d}/uSize; vec4 s=vec4(0); float w=0.; for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)/12.); s+=g*texture(${src}_,uv+t*float(i)); w+=g; } s/=w; s.a=texture(${src}_,uv).a; o=s; }`;
const FLOW = `uniform sampler2D tensor2_; void main(){ vec4 t=texture(tensor2_,uv); float d=sqrt(max(0.,(t.x-t.z)*(t.x-t.z)+4.*t.y*t.y)); float l=.5*(t.x+t.z+d); vec2 v=vec2(l-t.x,-t.y); v=length(v)>1e-6?normalize(v):(t.x>t.z?vec2(0,1):vec2(1,0)); o=vec4(v, (t.x+t.z)>1e-7? d/(t.x+t.z):0., t.a); }`;
const PRE = [
  { name: 'smooth0', scale: .5, frag: SMOOTH('uFrame').replace('uniform sampler2D uFrame_;', '').replaceAll('uFrame_', 'uFrame') },
  { name: 'smooth', scale: .5, frag: SMOOTH('smooth0') },
  { name: 'tensor', scale: .5, frag: TENSOR, half: true }, { name: 'tensor1', scale: .5, frag: BLUR('tensor', 'vec2(1,0)'), half: true }, { name: 'tensor2', scale: .5, frag: BLUR('tensor1', 'vec2(0,1)'), half: true },
  { name: 'flow', scale: .5, frag: FLOW, half: true },
];
// A see-through source is laid on the style's ground colour first, then cut out again.
const CUT = `
void main(){ cutLook(); float a=texture(uMask,uv).a; o=vec4(o.rgb*a,a); }`;
/** Makes a function that draws onto `out`. With `clear`, see-through parts stay
 *  see-through. With `still`, it is one picture and not a whole screen. */
export function createStyler(out, style, { clear = false, still = false } = {}) {
  const gl = out.getContext('webgl2', { alpha: clear, antialias: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('This device has no WebGL 2');
  const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).slice(18).join('\n')); return s; };
  const tex = (wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const frame = tex(), mask = clear ? tex() : null, stills = {}, all = [...PRE, ...style.passes];
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [n, make] of Object.entries(style.textures ?? {})) { stills[n] = tex(gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, make()); }
  const passes = all.map((p, i) => {
    const pr = gl.createProgram(), head = HEAD + (i < PRE.length ? '' : [...style.passes.slice(0, i - PRE.length).map((q) => q.name), ...Object.keys(stills)].map((n) => `uniform sampler2D ${n};\n`).join(''));
    gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, head + (clear && i === all.length - 1 ? p.frag.replace(/void main\(\s*\)/, 'void cutLook()') + CUT : p.frag))); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const last = i === all.length - 1; return { ...p, pr, last, t: last ? null : tex(), f: last ? null : gl.createFramebuffer(), w: 0, h: 0 };
  });
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const stack = document.createElement('canvas');
  const load = (t, from) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); };
  /** camera: how far the game has scrolled, in CSS pixels. Sources: canvases or pictures, stacked bottom to top. px: screen pixels to a CSS pixel. */
  function draw(sources, W, H, px, time, camera) {
    if (out.width !== W || out.height !== H) { out.width = W; out.height = H; }
    let src = sources[0];
    if (sources.length > 1 || clear) {
      if (stack.width !== W || stack.height !== H) { stack.width = W; stack.height = H; }
      const c = stack.getContext('2d');
      c.clearRect(0, 0, W, H);
      for (const s of sources) c.drawImage(s, 0, 0, W, H);
      if (clear) { load(mask, stack); c.globalCompositeOperation = 'destination-over'; c.fillStyle = style.ground ?? '#cfc6b4'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
      src = stack;
    }
    load(frame, src);
    for (const p of passes) {
      const w = p.last ? W : Math.round(W * (p.scale ?? 1)), h = p.last ? H : Math.round(H * (p.scale ?? 1));
      if (!p.last && (p.w !== w || p.h !== h)) { p.w = w; p.h = h; gl.bindTexture(gl.TEXTURE_2D, p.t); if (p.half && float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, p.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.t, 0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.last ? null : p.f); gl.viewport(0, 0, w, h); gl.useProgram(p.pr);
      let unit = 0; const bind = (n, t) => { const l = gl.getUniformLocation(p.pr, n); if (!l) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(l, unit++); };
      bind('uFrame', frame); if (mask) bind('uMask', mask); for (const q of passes) { if (q === p) break; bind(q.name === 'smooth' ? 'uSmooth' : q.name === 'flow' ? 'uFlow' : q.name, q.t); bind(`${q.name}_`, q.t); } for (const n in stills) bind(n, stills[n]);
      const u = (n) => gl.getUniformLocation(p.pr, n); gl.uniform2f(u('uRes'), W, H); gl.uniform2f(u('uSize'), w, h); gl.uniform1f(u('uTime'), time); gl.uniform1f(u('uPx'), px); gl.uniform1f(u('uPic'), still ? 1 : 0); gl.uniform2f(u('uScroll'), camera?.x ?? 0, camera?.y ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    }
  }
  /** Hand the memory back. */
  draw.free = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  return draw;
}
