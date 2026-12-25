// Paints the hero's walking pictures for the town, in whichever art style is on.
// Each pixel of the body picture says which piece of clothing it is, where on him it is
// in metres, and how much light falls on it. So any cloth can be painted on, and it
// stays put as he moves. How the pictures are made: assets/looks/README.md.
import { mix, rgb } from './pen.js';
import { sample, tile } from './patterns.js';
import { FACE } from './options.js';

const CW = 144, CH = 192, COLS = 8, ROWS = 10, W = CW * COLS, H = CH * ROWS;
const HAIR = 1, SKIN = 2, COAT = 3, SHIRT = 4, COLLAR = 5, CUFF = 6, LINING = 7, TROU = 8, SHOE = 9, SOLE = 10, VENT = 19, BUCKLE = 20, EDGE = 21, BAND = 22;
const COVERS = ['cap', 'beanie', 'bucket', 'akubra', 'hardhat', 'gat'], GOLD = '#e6b65a';

const kept = new Map();
const path = (p) => new URL(`../../../assets/${p}`, import.meta.url).href;
function pixels(p) {
  if (!kept.has(p)) kept.set(p, (async () => {
    const i = new Image(); i.src = path(p); await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
    return g.getImageData(0, 0, c.width, c.height);
  })().catch((e) => { kept.delete(p); throw e; }));
  return kept.get(p);
}
const list = () => { if (!kept.has('list')) kept.set('list', fetch(path('looks/heads.json')).then((r) => r.json()).catch((e) => { kept.delete('list'); throw e; })); return kept.get('list'); };

/** Which of the four walks a painted outfit was made on. */
export const rigOf = (id) => ({ stage1: 1, stage4: 4 })[id] ?? (['stage3', 'brunch', 'hivis', 'tartan', 'storm', 'curtain', 'opal', 'gold'].includes(id) ? 3 : 2);

const blank = () => ({ rgb: new Uint8ClampedArray(W * H * 3), light: new Uint8Array(W * H), a: new Uint8Array(W * H) });

/** Dress the body: a flat colour for every pixel. */
function clothe(out, place, part, w, skin) {
  const P = place.data, Q = part.data, c3 = [0, 0, 0], PX = 1 / 0.00236; // prints are twice the size here, to be seen at all
  const cloth = (k) => { const t = k.print === 'plain' ? null : tile(k.print, k.c, 1), f = rgb(k.c[0]); return (u, v) => { if (!t) return f; sample(t, u * PX + 500, 500 - v * PX, c3); return c3; }; };
  const C = Object.fromEntries(Object.entries({ skin, coat: '#fdf9ff', trim: w.trim, topTrim: w.topTrim, overTrim: w.overTrim, neck: w.neckCloth.c[0], neckTrim: w.neckTrim, legTrim: w.legTrim, sock: w.sockColour, sockTrim: w.sockTrim, foot: w.footColour, sole: ['sneakers', 'thongs'].includes(w.feet) ? w.soleColour : mix(w.footColour, '#17101a', 0.55), belt: w.belt, buckle: w.buckle, pocket: w.pocketColour, pocketTrim: w.pocketTrim, white: '#fbf9ff', ink: '#1c1822', gold: GOLD, lash: mix(w.topCloth.c[0], '#1c1822', 0.4) }).map(([k, v]) => [k, rgb(v)]));
  if (w.feet === 'thongs') C.sole = C.foot;
  const hand = w.gloves === 'none' ? C.skin : rgb(w.gloves), lining = cloth(w.lining), top = cloth(w.topCloth), over = cloth(w.overCloth), leg = cloth(w.legCloth), neckCloth = cloth(w.neckCloth);
  const loose = ['tunic', 'rollneck', 'hoodie', 'track', 'jeogori'].includes(w.top), hem = loose ? 0.955 : 1.045, vest = !['none', 'braces'].includes(w.over), low = { shorts: 0.5, kilt: 0.47, cropped: 0.24 }[w.legs] ?? 0, boot = { boots: 0.24, tall: 0.43 }[w.feet] ?? 0, over_ = ['wide', 'flares'].includes(w.legs) ? 0.1 : 9;
  const neckline = { open: [1.27, 0.5], camp: [1.24, 0.55], tee: [1.415, 1.2], polo: [1.36, 0.45], jeogori: [1.38, 0.5] }[w.top], vee = { waistcoat: 1.24, double: 1.27, jumper_vest: 1.28, tuxedo: 1.12, work_vest: 1.2 }[w.over] ?? 1.24;
  const chest = (x, y) => {
    const ax = Math.abs(x);
    // round his neck first, as it lies on top
    if (w.neck === 'tie' && y > 1.08 && y < 1.45 && ax < (y > 1.415 ? 0.02 : 0.012 + (1.42 - y) * 0.045)) return Math.abs(y - 1.2) < 0.007 ? C.neckTrim : neckCloth(x, y);
    if (w.neck === 'bow' && Math.abs(y - 1.42) < 0.008 + ax * 0.42 && ax < 0.058) return C.neck;
    if (w.neck === 'cravat' && y > 1.3 && y < 1.47 && ax < 0.045 + (y - 1.3) * 0.1) return ax < 0.01 && Math.abs(y - 1.4) < 0.012 ? C.neckTrim : C.neck;
    if (w.neck === 'scarf' && (y > 1.4 || (Math.abs(ax - 0.055) < 0.026 && y > 1.06))) return neckCloth(x, y);
    const v = Math.abs(ax - (y - 1.23) * 0.42);
    if (w.neck === 'chain' && ((v < 0.011 && y > 1.24) || Math.hypot(x, y - 1.225) < 0.022)) return C.neckTrim;
    if (w.neck === 'lanyard') { if (ax < 0.036 && y > 1.09 && y < 1.19) return Math.abs(y - 1.17) < 0.012 ? C.neckTrim : C.white; if (Math.abs(ax - (y - 1.18) * 0.35) < 0.011 && y > 1.18) return C.neck; }
    if (w.neck === 'stethoscope') { if (Math.hypot(x - 0.07, y - 1.13) < 0.021) return C.neckTrim; if (y > 1.15 && Math.abs(ax - 0.07 - (y - 1.3) * 0.12) < 0.013) return C.neck; }
    if (neckline && y > neckline[0] && ax < (y - neckline[0]) * neckline[1] + (w.top === 'tee' ? 0.02 : 0)) return C.skin;
    if (['open', 'camp', 'shirt'].includes(w.top) && y > 1.37 && !vest) return w.top === 'shirt' && ax < 0.012 ? C.lash : top(x + 0.07, y + 0.05);
    if (w.top === 'polo' && y > 1.37) return C.topTrim;
    if (w.over === 'braces' && Math.abs(ax - 0.068) < 0.012) return rgb(w.overCloth.c[0]);
    if (vest && y < 1.4 && ax > (y - vee) * 0.42) {
      if (ax < (y - vee) * 0.42 + 0.014 || (w.over === 'tuxedo' && y > vee && ax < (y - vee) * 0.42 + 0.045)) return C.overTrim;
      if (w.over === 'work_vest' && (Math.abs(y - 1.1) < 0.022 || Math.abs(ax - 0.085) < 0.014)) return C.overTrim;
      if (w.over === 'double' ? Math.abs(ax - 0.045) < 0.009 && (y * 14) % 1 < 0.4 : w.over !== 'jumper_vest' && ax < 0.009 && (y * 14) % 1 < 0.42) return w.over === 'work_vest' ? C.ink : C.gold;
      return over(x, y);
    }
    if (w.top === 'jeogori') { const a = (y - 1.235) - (x + 0.07) * 1.72, b = (y - 1.235) + (x - 0.07) * 1.72; if (a > 0 && b > 0) return C.skin; if ((a < 0 && a > -0.045) || (a > 0 && b > -0.045)) return C.white; if ((a < 0 && a > -0.11) || (Math.abs(x - 0.02) < 0.014 && y < 1.24)) return C.topTrim; }
    if (w.top === 'track') { if (ax < 0.006) return C.white; if (y > 1.27 + ax * 0.5) return C.topTrim; }
    if (w.top === 'hoodie' && ((Math.abs(ax - 0.035) < 0.008 && y > 1.27) || Math.abs(y - 1.12) < 0.006)) return y > 1.2 ? C.topTrim : C.lash;
    if (w.top === 'tunic') { if (Math.abs(x + 0.07) < 0.012 && (y * 12) % 1 < 0.3) return C.topTrim; if (Math.abs(x + 0.055) < 0.005) return C.lash; }
    if (['shirt', 'open', 'camp', 'polo'].includes(w.top) && ax < 0.005) return C.lash;
    if (w.top === 'rollneck' && y > 1.43) return C.lash;
    return top(x, y);
  };
  const limb = (x, y, z, l) => {
    const s = x > 0 ? 1 : -1, u = w.legs === 'kilt' ? x : Math.atan2((x - s * (0.21 - 0.14 * y)) * s, z - 0.05) * 0.075 * s;
    if (y > hem) return loose ? top(x, y) : y > 1.02 ? (Math.abs(x) < 0.028 && z > 0 ? C.buckle : C.belt) : leg(u, y);
    if (loose && y > hem - 0.012) return C.topTrim;
    if (y < boot && y < over_) return w.feet === 'tall' && y > boot - 0.03 ? C.sole : C.foot;
    if (y < low) { if (w.legs !== 'cropped' && y > low - 0.02) return C.lash; if (w.socks === 'long' && y < 0.4 && w.feet !== 'thongs') return y > 0.35 ? C.sockTrim : C.sock; if (w.socks === 'ankle' && y < 0.17) return C.sock; return C.skin; }
    if (l === BUCKLE && !loose) return C.buckle;
    if (w.legs === 'joggers' && y < 0.19) return C.legTrim;
    return leg(u, y);
  };
  for (let i = 0, j = 0; j < W * H; i += 4, j++) {
    const l = Q[i]; if (!l || !Q[i + 2]) continue;
    const x = (P[i] / 255 - 0.5) * 1.3, y = (P[i + 1] / 255) * 1.6, z = (P[i + 2] / 255 - 0.5) * 1.3; let c = C.coat;
    if (l === COAT || l === HAIR) c = z > 0 && Math.abs(x - 0.157) < 0.032 && w.pocket !== 'none' && y > 1.3 && y < 1.36 ? (x > 0.157 ? C.pocketTrim : C.pocket) : C.coat;
    else if (l === EDGE || l === CUFF || l === BAND) c = l === BAND && w.coat === 'classic' ? C.coat : C.trim;
    else if (l === COLLAR) c = w.coat === 'classic' ? C.coat : lining(x, y);
    else if (l === LINING || l === VENT) c = lining(x, y);
    else if (l === SKIN) c = Math.abs(x) > 0.24 || y < 1.1 ? hand : chest(x, y);
    else if (l === SHIRT) c = chest(x, y);
    else if (l === TROU || l === BUCKLE) c = limb(x, y, z, l);
    else if (l === SHOE) c = w.feet === 'thongs' ? (y > 0.05 && z > 0.07 && Math.abs((z * 20) % 1 - 0.5) < 0.2 ? C.foot : C.skin) : w.feet === 'sneakers' && z > 0.13 ? C.sole : ['boots', 'tall'].includes(w.feet) && z > 0.16 ? C.sole : C.foot;
    else if (l === SOLE) c = C.sole;
    const k = j * 3; out.rgb[k] = c[0]; out.rgb[k + 1] = c[1]; out.rgb[k + 2] = c[2]; out.light[j] = Q[i + 1]; out.a[j] = Q[i + 2];
  }
}

/** Put his head on, in all eighty pictures: hair, eyes, hat and all. `old`: on a painting that had a head already. */
function crown(out, atlas, at, spots, rig, f, old = false) {
  const hat = f.hat, layers = [['head:neck', f.skin], ['head:skull', f.skin], ['head:brows', mix(f.hairColour, '#0a0710', 0.5)], ['head:eyes', mix(f.eyeColour, '#17101a', 0.62)]];
  if (f.beard === 'stubble') layers[1] = ['head:skull', f.skin]; else if (f.beard !== 'none') layers.push([`face:${f.beard}`, f.hairColour]);
  if (f.hair !== 'bald') layers.push([`hair:${f.hair}`, f.hairColour, f.hairColour]);
  if (f.earrings !== 'none') layers.push([`ears:${f.earrings === 'studs' ? 'studs' : 'hoops'}`, f.metal, f.metal]);
  if (f.eyewear !== 'none') layers.push([`eyewear:${f.eyewear}`, f.eyewearColour, ['round', 'square'].includes(f.eyewear) ? '#cfe6f2' : f.eyewear === 'patch' ? f.eyewearColour : f.lens]);
  if (hat !== 'none') layers.push([`hats:${hat}`, f.hatColour, f.bandColour]);
  const A = atlas.data, [cw, ch] = at.cell, aw = atlas.width, parts = layers.map(([id, a, b]) => ({ id, n: at.at[id], c: [null, rgb(a), rgb(b ?? a), rgb(b ?? a)] })).filter((l) => l.n !== undefined), near = new Uint8Array(cw * ch), brim = new Int16Array(cw);
  for (let n = 0; n < COLS * ROWS; n++) {
    const row = Math.floor(n / COLS), d = row % 5, cx = (n % COLS) * CW, cy = row * CH, ox = Math.round(spots[n][0]) - cw / 2, oy = Math.round(spots[n][1]) - ch / 2;
    const start = (p) => (Math.floor(p.n / at.cols) * ch * aw + ((p.n % at.cols) * 5 + d) * cw) * 4;
    near.fill(0); brim.fill(-1);
    if (COVERS.includes(hat)) { const s = start(parts.at(-1)); for (let x = 0; x < cw; x++) for (let y = ch - 1; y >= 0; y--) if ((A[s + (y * aw + x) * 4] & 63) > 30) { brim[x] = y; break; } }
    for (const p of parts) {
      const s = start(p), under = p.id.startsWith('hair:'), throat = p.id === 'head:neck';
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = s + (y * aw + x) * 4, v = A[i]; if (!v) continue;
        const X = x + ox, Y = y + oy; if (X < 0 || Y < 0 || X >= CW || Y >= CH) continue;
        if (under && y < brim[x]) continue;
        const j = (cy + Y) * W + cx + X, z = A[i + 1], e = y * cw + x, body = rig ? rig.data[j * 4] : 0;
        if (z + 2 < near[e] || (body && z < body - 5) || (throat && (old ? body && rig.data[j * 4 + 1] < 128 : out.a[j] > 127))) continue;
        const k = (v & 63) / 63, c = p.c[v >> 6] ?? p.c[1], o = j * 3, was = out.a[j] / 255, t = k + was * (1 - k); if (k < 0.04) continue;
        for (let q = 0; q < 3; q++) out.rgb[o + q] = (c[q] * k + out.rgb[o + q] * was * (1 - k)) / t;
        out.light[j] = (A[i + 2] * k + out.light[j] * was * (1 - k)) / t; out.a[j] = t * 255; if (k > 0.5) near[e] = z;
      }
    }
  }
}

/** How far each clear pixel is from him, or each of his pixels from the edge, up to `far`. */
function distance(a, inside, far = 6) {
  const d = new Float32Array(W * H).fill(far), on = (i) => (a[i] > 127) !== inside;
  for (let i = 0; i < W * H; i++) { if (on(i)) { d[i] = 0; continue; } const x = i % W; let v = far; if (x) v = Math.min(v, d[i - 1] + 1); if (i >= W) { v = Math.min(v, d[i - W] + 1); if (x) v = Math.min(v, d[i - W - 1] + 1.41); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 1.41); } d[i] = v; }
  for (let i = W * H - 1; i >= 0; i--) { const x = i % W; let v = d[i]; if (!v) continue; if (x < W - 1) v = Math.min(v, d[i + 1] + 1); if (i < W * (H - 1)) { v = Math.min(v, d[i + W] + 1); if (x) v = Math.min(v, d[i + W - 1] + 1.41); if (x < W - 1) v = Math.min(v, d[i + W + 1] + 1.41); } d[i] = v; }
  return d;
}
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const luma = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

// How each art style treats one pixel: r, g, b in, light from 0 to 1, into c.
const STYLES = {
  pixel(r, g, b, l, c) { const t = step(0.2, 0.82, l), y = luma(r, g, b), k = 0.4 + 0.6 * t; c[0] = (y + (r - y) * 1.12) * k * (0.94 + 0.06 * t) + 3; c[1] = (y + (g - y) * 1.12) * k * (0.86 + 0.09 * t); c[2] = (y + (b - y) * 1.12) * k * (1.12 - 0.12 * t) + 8 * (1 - t); },
  watercolour(r, g, b, l, c) { const t = 0.8 + 0.2 * step(0.2, 0.7, l), y = luma(r, g, b), f = (v) => 74 + (y + (v - y) * 0.66) * 0.7; c[0] = f(r) * t; c[1] = f(g) * t; c[2] = f(b) * (t * 0.7 + 0.3); },
  woodblock(r, g, b, l, c) { const t = step(0.36, 0.52, l), y = luma(r, g, b), k = 0.62 + 0.38 * t, f = (v) => 12 + (y + (v - y) * 0.82) * 0.86; c[0] = f(r) * k; c[1] = f(g) * k * (0.97 + 0.03 * t); c[2] = f(b) * (k * 0.7 + 0.24) * 0.97; },
  paper(r, g, b, l, c) { const t = 0.86 + 0.14 * step(0.25, 0.5, l), y = luma(r, g, b), f = (v) => 48 + (y + (v - y) * 0.74) * 0.8; c[0] = f(r) * t; c[1] = f(g) * t; c[2] = f(b) * (t * 0.6 + 0.4); },
  neon(r, g, b, l, c) { const t = step(0.25, 0.62, l), y = luma(r, g, b), f = (v) => y + (v - y) * 1.35; c[0] = Math.max(14, f(r) * (0.72 + 0.3 * t)) + 10; c[1] = f(g) * (0.6 + 0.4 * t); c[2] = Math.max(28, f(b) * (0.9 + 0.12 * t)) + 22 * (1 - t); },
};
const DARK = [42, 20, 52];
/** From flat colours to the style's own hand. `quiet` is where no outline may fall: on clothes already painted. */
function finish(o, style, accent, quiet) {
  const paint = STYLES[style] ?? STYLES.pixel, c = [0, 0, 0];
  if (style === 'pixel') {
    const w = W / 3, h = H / 3, pic = new ImageData(w, h), d = pic.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, l = 0, a = 0;
      for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++) { const j = (y * 3 + v) * W + x * 3 + u, k = o.a[j]; if (!k) continue; a += k; l += o.light[j] * k; r += o.rgb[j * 3] * k; g += o.rgb[j * 3 + 1] * k; b += o.rgb[j * 3 + 2] * k; }
      if (a < 1100) continue;
      paint(r / a, g / a, b / a, l / a / 235, c); const i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] === 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i + 3] || !(solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) continue; if (quiet && quiet[(y * 3 + 1) * W + x * 3 + 1]) continue; d[i] = DARK[0]; d[i + 1] = DARK[1]; d[i + 2] = DARK[2]; d[i + 3] = 254; }
    return pic;
  }
  const pic = new ImageData(W, H), d = pic.data, out = distance(o.a, false), into = style === 'woodblock' || style === 'watercolour' ? distance(o.a, true, 3) : null, glow = rgb(accent);
  for (let j = 0, i = 0; j < W * H; j++, i += 4) {
    const a = o.a[j], e = out[j];
    if (!a && e >= 6) continue;
    let r = 0, g = 0, b = 0, z = a / 255;
    if (a) {
      paint(o.rgb[j * 3], o.rgb[j * 3 + 1], o.rgb[j * 3 + 2], o.light[j] / 235, c); [r, g, b] = c;
      if (into && !quiet?.[j]) { const [ir, ig, ib, much] = style === 'woodblock' ? [24, 24, 40, 1 - step(0.9, 1.9, into[j])] : [150, 112, 108, 0.55 * (1 - step(0.8, 1.7, into[j]))]; r += (ir - r) * much; g += (ig - g) * much; b += (ib - b) * much; }
    }
    if (z < 1 && !quiet?.[j]) {
      let q = 0, s = null;
      if (style === 'woodblock') { q = 1 - step(1.6, 2.7, e); s = [240, 232, 206]; }
      if (style === 'neon') { q = e < 1.3 ? 1 : 0.62 * (1 - step(1.2, 6, e)); s = glow; }
      if (style === 'paper') { const u = out[Math.max(0, j - W * 2 - 1)]; q = 0.4 * (1 - step(0, 3, u)); s = [63, 60, 82]; }
      if (s && q) { const t = z + q * (1 - z); r = (r * z + s[0] * q * (1 - z)) / t; g = (g * z + s[1] * q * (1 - z)) / t; b = (b * z + s[2] * q * (1 - z)) / t; z = t; }
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = z * 255;
  }
  return pic;
}
/** The colour he glows in: his trim, as bright as a sign. */
function sign(colour) { const c = rgb(colour), top = Math.max(...c), low = Math.min(...c); if (top - low < 40) return '#5aaaff'; return `#${c.map((v) => Math.round(((v - low) / (top - low)) * 200 + 55).toString(16).padStart(2, '0')).join('')}`; }
function canvas(pic) { const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.getContext('2d').putImageData(pic, 0, 0); return c; }

/** A walking sheet of him in his own clothes. */
export async function walks(style, face, w) {
  const kit = ['wide', 'flares', 'kilt'].includes(w.legs) ? 'wide' : 'two';
  const [place, part, atlas, at, rig] = await Promise.all([pixels(`looks/body-${kit}-place.webp`), pixels(`looks/body-${kit}-part.webp`), pixels('looks/heads.webp'), list(), pixels('looks/rig-2.webp')]);
  const o = blank(); clothe(o, place, part, w, face.skin); crown(o, atlas, at, at.rigs[2], rig, face);
  return canvas(finish(o, style, sign(w.trim)));
}

/** One of the painted outfits, with his own hair, face and skin. `file` is its sheet in this style. */
export async function headed(style, face, id, file) {
  const r = rigOf(id), [base, rig, atlas, at] = await Promise.all([pixels(file), pixels(`looks/rig-${r}.webp`), pixels('looks/heads.webp'), list()]);
  const o = blank(), k = W / base.width, M = rig.data; crown(o, atlas, at, at.rigs[r], rig, face, true);
  const head = new Uint8Array(W * H), body = new Uint8Array(W * H); for (let j = 0; j < W * H; j++) { head[j] = M[j * 4 + 1]; body[j] = M[j * 4] > 0 ? 1 : 0; }
  const off = distance(head, false, 7), d = new Uint8ClampedArray(base.data), to = rgb(face.skin), was = rgb(FACE.skin), ratio = to.map((v, i) => v / was[i]);
  for (let y = 0; y < base.height; y++) for (let x = 0; x < base.width; x++) {
    const j = Math.floor((y + 0.5) * k) * W + Math.floor((x + 0.5) * k), i = (y * base.width + x) * 4, s = M[j * 4 + 2] / 255;
    if (head[j] > 127 || (off[j] < 7 && !body[j])) d[i + 3] = 0;
    else if (s) for (let q = 0; q < 3; q++) d[i + q] *= 1 + (ratio[q] - 1) * s;
  }
  const c = canvas(new ImageData(d, base.width, base.height));
  c.getContext('2d').drawImage(canvas(finish(o, style, NEON[id] ?? '#5aaaff', body)), 0, 0, c.width, c.height);
  return c;
}
const NEON = { stage1: '#b464ff', stage2: '#3c96ff', stage3: '#ff3ccd', stage4: '#ffd046', siege: '#3c96ff', office: '#78aaff', tower: '#ffaa28', fling: '#ff6e5a', chase: '#ff781e', runner: '#be5aff', autochess: '#aaff28', pyjamas: '#4696ff', hivis: '#dcff28', brunch: '#96ff3c', reef: '#ff645a', jacaranda: '#b464ff', guernsey: '#ff3264', tartan: '#be6eff', storm: '#5abeff', curtain: '#ff3c78', opal: '#28e6dc', hanbok: '#ff3c82', gold: '#ffd046' };
