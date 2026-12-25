// A tiny 3D renderer in the manner of a 1990s console: few pixels, few
// triangles, light worked out at the corners, colours dithered down, and
// corners that snap to the grid. No libraries.

// ---- Matrices, sixteen numbers, columns first ---------------------------------
export const mat = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
    return o;
  },
  /** Move, then turn about x, y and z, then scale. */
  place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    return [
      (c * e + d * b * f) * sx, a * f * sx, (-d * e + c * b * f) * sx, 0,
      (-c * f + d * b * e) * sy, a * e * sy, (d * f + c * b * e) * sy, 0,
      d * a * sz, -b * sz, c * a * sz, 0,
      x, y, z, 1];
  },
  /** A camera at `eye` looking at `at`, with x to the right and z going in. */
  camera(eye, at, fov, aspect, roll = 0, near = 0.3, far = 160) {
    const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]), r = norm(cross([Math.sin(roll), Math.cos(roll), 0], f)), u = cross(f, r);
    const view = [r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -dot(r, eye), -dot(u, eye), -dot(f, eye), 1];
    const k = 1 / Math.tan(fov / 2);
    return mat.mul([k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (far + near) / (far - near), 1, 0, 0, (-2 * far * near) / (far - near), 0], view);
  },
};

// ---- Building shapes -------------------------------------------------------------
export const rgb = (hex) => { const n = parseInt(hex.length < 7 ? [...hex.slice(1)].map((d) => d + d).join('') : hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const STRIDE = 14; // position 3, normal 3, colour 3, glow, picture 2, bone, flap

/** Collects flat faces. Set `bone` or `glow` before adding to change what follows.
 *  Faces near level are lit from above. The rest look away from `mid` (the middle
 *  of the shape, unless set), or towards it if `inward`, as the walls of a road do. */
export class Shape {
  constructor(white) { this.data = []; this.white = white; this.bone = 0; this.glow = 0; this.mid = null; this.inward = false; }
  /** Four corners in order. `tile` is a picture's place on the sheet, or a place for each corner; `flap` can be one number for each corner. */
  quad(a, b, c, d, colour = '#ffffff', tile = this.white, flap = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1, m = this.mid ?? [0, null, 0];
    const out = m[1] === null && Math.abs(n[1]) > 0.5 * l ? n[1] : (n[0] * (a[0] + c[0] - 2 * m[0]) + n[2] * (a[2] + c[2] - 2 * m[2]) + (m[1] === null ? 0 : n[1] * (a[1] + c[1] - 2 * m[1]))) * (this.inward ? -1 : 1);
    n = n.map((k) => (out < 0 ? -k : k) / l);
    const col = Array.isArray(colour) ? colour : rgb(colour), f = Array.isArray(flap) ? flap : [flap, flap, flap, flap];
    const uv = Array.isArray(tile[0]) ? tile : [[tile[0], tile[3]], [tile[2], tile[3]], [tile[2], tile[1]], [tile[0], tile[1]]], p = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) this.data.push(...p[i], ...n, ...col, this.glow, ...uv[i], this.bone, f[i]);
    return this;
  }
  /** A box that can taper. (x, y, z) is the middle of its base; `top` is [width, depth] up there.
   *  `faces` gives some sides their own picture: front (towards +z), back, left, right, top, base. */
  box(x, y, z, w, h, d, colour = '#ffffff', { top = [w, d], faces = {}, lean = 0, tint = {}, skip = '' } = {}) {
    const [tw, td] = top, a = w / 2, b = d / 2, c = tw / 2, e = td / 2, Y = y + h, Z = z + lean;
    const p = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b], [x - c, Y, Z + e], [x + c, Y, Z + e], [x + c, Y, Z - e], [x - c, Y, Z - e]];
    const sides = { front: [1, 0, 4, 5], back: [3, 2, 6, 7], left: [0, 3, 7, 4], right: [2, 1, 5, 6], top: [7, 6, 5, 4], base: [0, 1, 2, 3] };
    for (const [side, ids] of Object.entries(sides)) {
      if (skip.includes(side)) continue;
      const q = ids.map((i) => p[i]), t = faces[side];
      // Work out which way is out, whatever order the corners came in
      this.quad(q[0], q[1], q[2], q[3], tint[side] ?? (t ? '#ffffff' : colour), t ?? this.white);
      const at = this.data.length - STRIDE * 6, n = this.data.slice(at + 3, at + 6), mid = [0, 1, 2].map((k) => q.reduce((s, v) => s + v[k], 0) / 4), from = [x, y + h / 2, z + lean / 2];
      if (n[0] * (mid[0] - from[0]) + n[1] * (mid[1] - from[1]) + n[2] * (mid[2] - from[2]) < 0) for (let i = 0; i < 6; i++) for (let k = 3; k < 6; k++) this.data[at + i * STRIDE + k] *= -1;
    }
    return this;
  }
  /** An upright tube with `n` sides, from radius r0 at the base to r1. */
  tube(x, y, z, r0, r1, h, n, colour, { squash = 1, lean = 0, leanX = 0, cap = true, turn = 0 } = {}) {
    const ring = (r, yy, lz, lx) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * Math.PI * 2; return [x + lx + Math.cos(a) * r, yy, z + lz + Math.sin(a) * r * squash]; });
    const lo = ring(r0, y, 0, 0), hi = ring(r1, y + h, lean, leanX);
    this.mid = [x, y + h / 2, z];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(lo[j], lo[i], hi[i], hi[j], colour); }
    if (cap && r1 > 0.01) for (let i = 1; i < n - 1; i += 2) this.quad(hi[0], hi[(i + 2) % n], hi[i + 1], hi[i], colour);
    this.mid = null;
    return this;
  }
  /** A lump: squashed rings, for treetops and heads. */
  blob(x, y, z, r, h, n, colour, wobble = () => 1) {
    const rows = [0, 0.34, 0.74, 1], wide = [0.45, 1, 0.8, 0.12];
    const at = (i, k) => { const a = ((i + k * 0.5) / n) * Math.PI * 2, q = wide[k] * r * wobble(i % n, k); return [x + Math.cos(a) * q, y + rows[k] * h, z + Math.sin(a) * q]; };
    this.mid = [x, y + h / 2, z];
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) this.quad(at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1), typeof colour === 'function' ? colour(k, i) : colour);
    this.mid = null;
    return this;
  }
}

/** One big picture that every shape shares. Tiles are packed in rows. */
export function createSheet(w = 1024, h = 1024) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
  let x = 0, y = 0, row = 0;
  return {
    canvas,
    tile(tw, th, draw) {
      if (x + tw > w) { x = 0; y += row; row = 0; }
      const at = [(x + 0.5) / w, (y + 0.5) / h, (x + tw - 0.5) / w, (y + th - 0.5) / h];
      c.save(); c.beginPath(); c.rect(x, y, tw, th); c.clip(); c.translate(x, y); draw(c, tw, th); c.restore();
      at.redraw = ((px, py) => (again) => { c.save(); c.beginPath(); c.rect(px, py, tw, th); c.clip(); c.translate(px, py); again(c, tw, th); c.restore(); })(x, y);
      x += tw; row = Math.max(row, th);
      return at;
    },
  };
}

// ---- Drawing ------------------------------------------------------------------------
export const BONES = 12;
const VERT = `
attribute vec3 aPos, aNorm; attribute vec4 aCol; attribute vec2 aUv; attribute vec2 aRig;
uniform mat4 uCam, uModel, uBones[${BONES}]; uniform vec3 uSun, uSunCol, uSky, uGround, uTint; uniform vec4 uBend, uFlap, uFog; uniform vec2 uGrid; uniform float uRigged, uSpin;
varying vec3 vCol; varying vec2 vUv; varying float vFog;
void main() {
  vec4 p = vec4(aPos, 1.0); vec3 n = aNorm;
  float f = aRig.y;
  // Cloth and hair stream out behind, more towards the hem
  p.xyz += vec3(sin(uFlap.w * 1.3 + aPos.y * 4.0 + aPos.x * 3.0) * 0.10 * f + uFlap.x * f, (uFlap.y + sin(uFlap.w * 2.1 + aPos.x * 5.0 + f * 2.5) * 0.12) * f, -uFlap.z * f);
  if (uRigged > 0.5) { mat4 b = uBones[int(aRig.x + 0.5)]; p = b * p; n = mat3(b[0].xyz, b[1].xyz, b[2].xyz) * n; }
  p = uModel * p; n = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * n);
  float far = p.z - uBend.z, k = max(far, 0.0); p.x += uBend.x * k * k; p.y += uBend.y * k * k;
  float sun = max(dot(n, uSun), 0.0);
  vec3 light = mix(uGround, uSky, n.y * 0.5 + 0.5) + uSunCol * sun;
  vCol = aCol.rgb * mix(light, vec3(1.0), aCol.a) * uTint;
  vUv = aUv + vec2(0.0, uSpin);
  gl_Position = uCam * p;
  if (gl_Position.w > 0.0) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uGrid + 0.5) / uGrid * gl_Position.w;
  vFog = clamp((far - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0) * uFog.z;
}`;
const FRAG = `
precision mediump float;
uniform sampler2D uPic; uniform vec3 uFogCol; uniform float uFade, uAlpha, uMix; uniform vec3 uFlash;
varying vec3 vCol; varying vec2 vUv; varying float vFog;
float bayer(vec2 p) { vec2 a = mod(floor(p), 4.0); vec2 h = floor(a / 2.0), l = mod(a, 2.0);
  float q = mod(l.x * 2.0 + l.y * 3.0, 4.0); float r = mod(h.x * 2.0 + h.y * 3.0, 4.0); return (q * 4.0 + r + 0.5) / 16.0; }
void main() {
  vec4 t = texture2D(uPic, vUv); if (t.a < 0.5) discard;
  float d = bayer(gl_FragCoord.xy); if (uFade < d) discard;
  vec3 c = t.rgb * vCol; c = mix(c, uFlash, uMix); c = mix(c, uFogCol, vFog);
  c = floor(c * 31.0 + d) / 31.0;
  gl_FragColor = vec4(c, uAlpha);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog, at, u;
  const sheets = new Map(), meshes = new Set();
  function setUp() {
    prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
    at = Object.fromEntries(['aPos', 'aNorm', 'aCol', 'aUv', 'aRig'].map((n) => [n, gl.getAttribLocation(prog, n)]));
    u = Object.fromEntries(['uCam', 'uModel', 'uBones', 'uSun', 'uSunCol', 'uSky', 'uGround', 'uTint', 'uBend', 'uFlap', 'uFog', 'uGrid', 'uRigged', 'uSpin', 'uPic', 'uFogCol', 'uFade', 'uAlpha', 'uMix', 'uFlash'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    for (const n of Object.values(at)) gl.enableVertexAttribArray(n);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  setUp();
  const upload = (tex, source, repeat) => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  let bound = null, drawn = null, lost = false;
  // A phone can take the graphics away while the game is in the background
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => {
    setUp(); bound = drawn = null;
    for (const s of sheets.values()) { s.tex = gl.createTexture(); upload(s.tex, s.source, s.repeat); }
    for (const m of meshes) { m.buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); gl.bufferData(gl.ARRAY_BUFFER, m.floats, gl.STATIC_DRAW); }
    lost = false;
  });
  return {
    get lost() { return lost; },
    sheet(source, repeat = false) { const s = { source, repeat, tex: gl.createTexture() }; upload(s.tex, source, repeat); bound = null; sheets.set(s, s); return s; },
    refresh(s) { upload(s.tex, s.source, s.repeat); bound = null; },
    mesh(shape, pic) {
      const floats = new Float32Array(shape.data), m = { floats, count: floats.length / STRIDE, buffer: gl.createBuffer(), pic };
      gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); gl.bufferData(gl.ARRAY_BUFFER, floats, gl.STATIC_DRAW); drawn = null;
      meshes.add(m);
      return m;
    },
    size(w, h) { canvas.width = w; canvas.height = h; },
    /** Start a frame: the camera, and the light and air of the place. */
    begin(cam, air) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...air.fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.look(cam, air);
    },
    /** Change the camera part way through a frame. */
    look(cam, air) {
      gl.uniformMatrix4fv(u.uCam, false, cam);
      gl.uniform3fv(u.uSun, air.sun); gl.uniform3fv(u.uSunCol, air.sunCol); gl.uniform3fv(u.uSky, air.sky); gl.uniform3fv(u.uGround, air.ground);
      gl.uniform3fv(u.uFogCol, air.fog); gl.uniform4f(u.uFog, air.near, air.far, 1, 0); gl.uniform4fv(u.uBend, air.bend);
      gl.uniform2f(u.uGrid, canvas.width / 2, canvas.height / 2);
    },
    draw(m, model, { bones = null, flap = null, tint = null, fade = 1, alpha = 1, mix = 0, flash = null, spin = 0, fog = 1, air = null, flat = false } = {}) {
      if (drawn !== m) {
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); drawn = m;
        const b = 4 * STRIDE;
        gl.vertexAttribPointer(at.aPos, 3, gl.FLOAT, false, b, 0); gl.vertexAttribPointer(at.aNorm, 3, gl.FLOAT, false, b, 12); gl.vertexAttribPointer(at.aCol, 4, gl.FLOAT, false, b, 24);
        gl.vertexAttribPointer(at.aUv, 2, gl.FLOAT, false, b, 40); gl.vertexAttribPointer(at.aRig, 2, gl.FLOAT, false, b, 48);
      }
      if (bound !== m.pic) { gl.bindTexture(gl.TEXTURE_2D, m.pic.tex); bound = m.pic; }
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform1f(u.uRigged, bones ? 1 : 0); if (bones) gl.uniformMatrix4fv(u.uBones, false, bones);
      gl.uniform4fv(u.uFlap, flap ?? [0, 0, 0, 0]); gl.uniform3fv(u.uTint, tint ?? [1, 1, 1]);
      gl.uniform1f(u.uFade, fade); gl.uniform1f(u.uAlpha, alpha); gl.uniform1f(u.uMix, mix); gl.uniform3fv(u.uFlash, flash ?? [1, 1, 1]); gl.uniform1f(u.uSpin, spin);
      if (air) gl.uniform4f(u.uFog, air.near, air.far, fog, 0);
      if (alpha < 1) { gl.enable(gl.BLEND); gl.depthMask(false); }
      if (flat) gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
      if (flat) gl.enable(gl.DEPTH_TEST);
      if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
      if (air) gl.uniform4f(u.uFog, air.near, air.far, 1, 0);
    },
  };
}
