// Draws Coat Tails: layers of paper hills, the people on them, and the weather.
import { height, slope, speed, reach, suburbName } from './sim.js';
import { FOLK, RULES } from './config.js';
import { paperGrain, chance, shade, cutter, stamp } from './paper.js';
import { drawHero } from './hero.js';

const TAU = Math.PI * 2;
// The paper each round is cut from. Quiet colours on purpose: the sky is bands
// from top to bottom, `far` the distant hills, `earth` the ground in layers.
const SKIES = {
  morning: { sky: ['#bfd9d6', '#d3e4d9', '#e9ecd9', '#f7ecd2'], sun: '#fff4d0', far: ['#bcd3c6', '#a3c3b1', '#87b09a'], earth: ['#8fb87f', '#78a470', '#628f66', '#4e795b', '#3f6651'], leaf: '#86a96f', leaf2: '#74995f', leaf3: '#9cbb80', wall: '#e8b9a0', roof: '#b8604e', jaca: '#a18bc8', jaca2: '#b7a3d8', jaca3: '#cbbbe4', cloud: 0.85 },
  noon: { sky: ['#a9d0dc', '#bfdde0', '#d8e8e0', '#f1efdc'], sun: '#fff3c0', far: ['#b7d2cf', '#9cc3b6', '#81b09a'], earth: ['#a3bd77', '#88a968', '#6d925e', '#557a55', '#44674e'], leaf: '#7fa668', leaf2: '#6b9259', leaf3: '#98b877', wall: '#f2d79c', roof: '#7f94a4', jaca: '#a18bc8', jaca2: '#b7a3d8', jaca3: '#cbbbe4', cloud: 0.95 },
  lilac: { sky: ['#c3bfdf', '#d5cce4', '#ead9e2', '#f8e6d8'], sun: '#fff2d8', far: ['#c8bedb', '#b1a8cd', '#9698bd'], earth: ['#a59bc9', '#8a85b8', '#7170a3', '#5a5b8b', '#494b75'], leaf: '#86a08c', leaf2: '#718d7c', leaf3: '#9eb49c', wall: '#f3e0c0', roof: '#c17a78', jaca: '#9379c4', jaca2: '#ab92d6', jaca3: '#c9b6e6', cloud: 0.9 },
  spring: { sky: ['#b8dcd2', '#cfe6d2', '#e8edd0', '#faeecb'], sun: '#fff0b8', far: ['#c2d9ae', '#a5c79b', '#88b28c'], earth: ['#b9bf6a', '#97ac62', '#75935a', '#597a54', '#46654d'], leaf: '#8fae62', leaf2: '#779a57', leaf3: '#aac277', wall: '#c4d8d4', roof: '#cf8258', jaca: '#e0a24c', jaca2: '#ecb965', jaca3: '#f6d68e', cloud: 0.9 },
  haze: { sky: ['#a8c6d4', '#c0d3d6', '#dcddd2', '#f2dfc6'], sun: '#ffe9bd', far: ['#b9c8c9', '#9fb7b9', '#83a4a6'], earth: ['#7fae9f', '#69998f', '#55847f', '#456e6e', '#385a5e'], leaf: '#7da387', leaf2: '#688f78', leaf3: '#96b699', wall: '#efc5a8', roof: '#6f7fa0', jaca: '#a18bc8', jaca2: '#b7a3d8', jaca3: '#cbbbe4', cloud: 0.9 },
  golden: { sky: ['#dfc2a8', '#ecd0a6', '#f5deae', '#fbeac2'], sun: '#fffbe2', far: ['#dcbf96', '#c9a985', '#ae9379'], earth: ['#d0a860', '#b48f57', '#957650', '#775f4b', '#5f4d44'], leaf: '#a9a263', leaf2: '#938c56', leaf3: '#c0b678', wall: '#f7ebd2', roof: '#a9604f', jaca: '#b07fa6', jaca2: '#c396b8', jaca3: '#dab6cc', cloud: 0.85 },
  storm: { sky: ['#8fa4ac', '#a9b9b6', '#c8ccb9', '#e6dfb8'], sun: '#f8efc0', far: ['#9fb0ae', '#879d9d', '#70898d'], earth: ['#7c9a83', '#678573', '#547165', '#445e59', '#384e4d'], leaf: '#6f8f73', leaf2: '#5e7d66', leaf3: '#87a386', wall: '#dcd3bf', roof: '#8a6a72', jaca: '#8f7eb4', jaca2: '#a593c6', jaca3: '#c0b1da', cloud: 0.75 },
  dusk: { sky: ['#6f7fa8', '#9a93b6', '#cda9b4', '#f0c6a8'], sun: '#ffe2b0', far: ['#9d8fb0', '#83799f', '#6b688c'], earth: ['#6b7ba0', '#59688d', '#4a5678', '#3d4766', '#333b55'], leaf: '#5f7f86', leaf2: '#516e78', leaf3: '#78969a', wall: '#f0d3b0', roof: '#a5667a', jaca: '#a184c0', jaca2: '#b69ad0', jaca3: '#d0bae2', cloud: 0.8 },
};
for (const [id, sky] of Object.entries(SKIES)) sky.id = id;
const TREES = ['gum', 'gum', 'jaca', 'palm', 'shrub', 'shrub', 'house', 'jaca'];

export function createView(canvas, { calm = false, look = 1 } = {}) {
  const g = canvas.getContext('2d');
  let W = 0, H = 0, dots = 1, scale = 1, wide = 40, camX = 0, camY = 0, floorY = 0, shake = 0, tilt = 0, open = 1, foldness = 0, stride = 0, clock = 0, flash = 0, boltAt = 0;
  let cuts = null, tooth = null, bits = [], words = [], rings = [], fallen = [], sky = SKIES.morning, quality = 1, unit = 0;

  function resize() {
    dots = Math.min(devicePixelRatio || 1, 2) * quality;
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dots); canvas.height = Math.round(H * dots);
    // Pieces are cut a little finer than the closest the camera gets
    const want = Math.min(52, Math.ceil((W / closest()) * dots * 1.05));
    if (!cuts || Math.abs(want - unit) > 3) { unit = want; cuts = cutter(unit); }
    tooth = g.createPattern(paperGrain(), 'repeat');
  }
  const closest = () => (W < H ? 25 : Math.min(50, 23 * (W / H)));
  resize();

  const level = () => (W < H ? 0.71 : 0.67); // how far down the screen the valleys sit
  const px = (x) => (x - camX) * scale;
  const py = (y) => H * level() - (y - camY) * scale;
  const seen = (x, margin = 6) => { const v = px(x); return v > -margin * scale && v < W + margin * scale; };

  /** Fill the path with a sheet of paper: a shadow above its edge, its colour, its tooth, its cut edge. */
  function sheet(path, line, colour, ox, oy, drop) {
    g.save();
    g.strokeStyle = 'rgba(46,30,52,.07)';
    for (const w of [drop * 2.6, drop * 1.7, drop * 0.9]) { g.lineWidth = w; g.stroke(line); }
    g.fillStyle = colour; g.fill(path);
    g.fillStyle = tooth; g.save(); g.translate(ox % 256, oy % 256); path2(path, -(ox % 256), -(oy % 256)); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = Math.max(1, drop * 0.22); g.stroke(line);
    g.restore();
  }
  // The pattern moves with the hill, the shape does not
  function path2(path, x, y) { const p = new Path2D(); p.addPath(path, new DOMMatrix([1, 0, 0, 1, x, y])); g.fill(p); }
  function ridge(top, gap = 10) {
    const line = new Path2D(); let started = false;
    for (let x = -gap; x <= W + gap; x += gap) { const y = top(x); if (started) line.lineTo(x, y); else { line.moveTo(x, y); started = true; } }
    const path = new Path2D(line); path.lineTo(W + gap, H + 20); path.lineTo(-gap, H + 20); path.closePath();
    return [path, line];
  }

  // ---- The backdrop ----------------------------------------------------------------
  function backdrop(s) {
    const n = sky.sky.length, base = H * level() + camY * scale * 0.12;
    g.fillStyle = sky.sky[0]; g.fillRect(0, 0, W, H);
    // The sun and its rings of paper, very faint
    const sx = W * 0.72, sy = base - H * 0.36;
    for (const [r, a] of [[3.6, 0.13], [2.6, 0.16], [1.75, 0.22]]) { g.globalAlpha = a; g.fillStyle = sky.sun; g.beginPath(); g.arc(sx, sy, Math.min(W, H) * 0.11 * r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    for (let i = 1; i < n; i++) {
      const y0 = base - H * (0.62 - i * 0.145);
      const [p, l] = ridge((x) => y0 + Math.sin((x + camX * scale * 0.012 * i) * 0.006 + i * 2.2) * H * 0.018 + Math.sin(x * 0.013 + i) * H * 0.008, 22);
      if (i === 2) { g.fillStyle = sky.sun; g.save(); g.shadowColor = 'rgba(80,50,60,.25)'; g.shadowBlur = 8 * dots; g.shadowOffsetY = 3 * dots; g.beginPath(); g.arc(sx, sy, Math.min(W, H) * 0.095, 0, TAU); g.fill(); g.restore(); }
      sheet(p, l, sky.sky[i], -camX * scale * 0.012 * i, 0, 4);
    }
    // Clouds
    g.globalAlpha = sky.cloud;
    for (let i = 0; i < 5; i++) {
      const size = scale * (0.42 + chance(i + 3) * 0.45), span = W + 16 * size, x = ((chance(i) * span * 1.7 - camX * scale * (0.03 + i * 0.012) - (calm ? 0 : clock * (2 + i))) % span + span) % span - 8 * size;
      stamp(g, cuts.thing('cloud'), x, base - H * (0.3 + chance(i + 9) * 0.33) , size);
    }
    g.globalAlpha = 1;
    // Far hills, with the city standing behind the nearest of them
    sky.far.forEach((colour, i) => {
      const k = [0.05, 0.11, 0.22][i], shift = camX * scale * k, y0 = base - H * [0.1, 0.045, -0.015][i];
      if (i === 1) city(shift * 0.8, y0 - H * 0.004);
      const rise = Math.min(H * 0.075, 60);
      const [p, l] = ridge((x) => { const u = (x + shift) / 130; return y0 + (Math.sin(u * 0.9 + i * 2) + Math.sin(u * 0.43 + i * 5) * 0.8) * rise * 0.42; }, 14);
      sheet(p, l, colour, -shift, 0, 5 + i * 1.5);
    });
  }
  function city(shift, y0) {
    const u = Math.min(W, H * 0.8) / 40, span = Math.max(W * 2.2, 110 * u), x0 = W * 1.05 - (((shift + W * 0.4) % span) + span) % span, col = sky.far[0], dark = shade(sky.far[1], 0.12);
    for (const at of [x0, x0 + span]) {
      if (at > W || at + 44 * u < 0) continue;
      const rects = [];
      for (let i = 0; i < 15; i++) { const h = (3 + chance(i + 60) * 8 + (i > 4 && i < 9 ? 4 : 0)) * u, w = (1.5 + chance(i + 80) * 1.3) * u; rects.push([at + i * 1.75 * u, y0 - h, w, h + H * 0.1, i]); }
      for (const [x, y, w, h, i] of rects) {
        g.fillStyle = 'rgba(46,30,52,.09)'; g.fillRect(x + 1.5, y - 1.5, w + 1.5, h);
        g.fillStyle = i % 3 ? shade(sky.far[0], 0.28) : shade(col, 0.1); g.fillRect(x, y, w, h);
        if (i % 4 === 1) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.5, y - u * 1.4); g.lineTo(x + w, y); g.fill(); }
        g.fillStyle = 'rgba(255,250,225,.5)'; for (let r = 0; r < h / u / 1.6 && r < 6; r++) g.fillRect(x + w * 0.2, y + (0.5 + r * 1.5) * u, w * 0.6, u * 0.38);
      }
      // The big bridge
      const b = at + 28 * u, by = y0 + u * 0.2; g.strokeStyle = dark; g.lineWidth = u * 0.32; g.beginPath(); g.moveTo(b, by);
      for (const [dx, dy] of [[4, -3.6], [8, -1.2], [12, -3.6], [16, 0]]) g.lineTo(b + dx * u, by + dy * u);
      g.moveTo(b, by); g.lineTo(b + 16 * u, by); for (let i = 1; i < 16; i++) { const t = i, top = t < 4 ? -0.9 * t : t < 8 ? -3.6 + (t - 4) * 0.6 : t < 12 ? -1.2 - (t - 8) * 0.6 : -3.6 + (t - 12) * 0.9; g.moveTo(b + t * u, by); g.lineTo(b + t * u, by + top * u); } g.stroke();
    }
  }

  // ---- The ground -----------------------------------------------------------------------
  function scenery(s) {
    // Trees and houses stand just behind the ridge, at places fixed by number
    const from = Math.floor((camX - 8) / 5.2), to = Math.ceil((camX + W / scale + 8) / 5.2);
    for (let i = from; i <= to; i++) {
      const r = chance(i * 3.7 + 11); if (r < 0.36) continue;
      const x = i * 5.2 + chance(i + 0.5) * 3, kind = TREES[Math.floor(chance(i * 1.9) * TREES.length)], size = scale * (kind === 'house' ? 0.82 : 0.62 + chance(i * 5.1) * 0.35);
      if (s.barbies.some((b) => Math.abs(b.x - x) < 5) || s.maggies.some((m) => Math.abs(m.tree - x) < 4)) continue;
      const lean = calm ? 0 : Math.sin(clock * 1.1 + i) * 0.012;
      stamp(g, cuts.plant(kind, sky), px(x), py(height(s, x) - 0.35), size, lean, chance(i * 7) > 0.5 ? 1 : -1);
    }
    for (const m of s.maggies) if (seen(m.tree)) stamp(g, cuts.plant('gum', sky), px(m.tree), py(height(s, m.tree) - 0.3), scale * 1.02);
    const every = s.legs;
    for (let k = Math.max(1, Math.floor((camX - 5) / every)); k * every < camX + W / scale + 5; k++) {
      const x = k * every; if (x > s.route.long - 5) continue;
      const y = py(height(s, x) - 0.2); stamp(g, cuts.thing('sign'), px(x), y, scale * 1.15);
      g.fillStyle = '#fbf3e2'; const name = suburbName(s, k); let f = 1.05; g.font = `900 ${f * scale}px "Londrina Solid"`; const w = g.measureText(name).width / scale; if (w > 5) f *= 5 / w; g.font = `900 ${f * scale}px "Londrina Solid"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, px(x), y - 2.52 * scale);
    }
    if (s.route.long !== Infinity && seen(s.route.long, 12)) stamp(g, cuts.thing('shop'), px(s.route.long + 7), py(height(s, s.route.long + 7) - 0.4), scale * 1.25);
  }
  function ground(s) {
    const e = sky.earth, step = Math.max(6, scale * 0.55);
    // Each sheet down is a softer copy of the one above
    const deep = [0, 1.5, 4, 7.4, 12];
    for (let i = 0; i < e.length; i++) {
      const soft = 1 - i * 0.17, slip = i * 2.1;
      const top = i === 0 ? (x) => py(height(s, camX + x / scale)) : (x) => { const wx = camX + x / scale + slip, h = (height(s, wx) + height(s, wx - i * 1.4) + height(s, wx + i * 1.4)) / 3; return py((h - 3.2) * soft + 3.2 - deep[i]) + camY * 0; };
      const [p, l] = ridge(top, step);
      sheet(p, l, e[i], -camX * scale, camY * scale, scale * (0.2 + i * 0.05));
      if (i === 0 || i > 3) continue;
      // Leaves punched out of the sheet, showing the one below
      const gap = 6.4, from = Math.floor((camX - 2) / gap), to = Math.ceil((camX + W / scale + 2) / gap);
      for (let k = from; k <= to; k++) {
        const c = chance(k * 2.3 + i * 17); if (c < 0.35) continue;
        const wx = k * gap + c * 4, x = px(wx), y = top(x) + (0.9 + chance(k + i * 5) * 0.6) * scale, r = scale * 0.52, a = c * TAU;
        g.fillStyle = e[i + 1]; g.beginPath();
        if (k % 3) for (const d of [-0.75, 0, 0.75]) { const t = a + d; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(t - 0.4) * r * 0.8, y + Math.sin(t - 0.4) * r * 0.8, x + Math.cos(t) * r * 1.5, y + Math.sin(t) * r * 1.5); g.quadraticCurveTo(x + Math.cos(t + 0.4) * r * 0.8, y + Math.sin(t + 0.4) * r * 0.8, x, y); }
        else for (let q = 0; q < 5; q++) { const t = a + q * 1.257; g.moveTo(x, y); g.ellipse(x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6, r * 0.42, r * 0.3, t, 0, TAU); }
        g.fill();
      }
    }
  }
  function tufts(s) {
    // Grass and flowers along the very edge
    const from = Math.floor(camX / 1.7) - 1, to = Math.ceil((camX + W / scale) / 1.7) + 1;
    for (let k = from; k <= to; k++) {
      const c = chance(k * 4.1); if (c < 0.45) continue;
      const wx = k * 1.7 + c, x = px(wx), y = py(height(s, wx)) + 1, r = scale * (0.25 + chance(k) * 0.3), sway = calm ? 0 : Math.sin(clock * 2 + k) * 0.08;
      g.fillStyle = c > 0.8 ? sky.leaf3 : sky.earth[0]; g.beginPath();
      for (const d of [-0.5, 0, 0.5]) { g.moveTo(x - r * 0.2 + d * r * 0.5, y); g.lineTo(x + (d + sway) * r * 1.3, y - r * (1.35 - Math.abs(d))); g.lineTo(x + r * 0.2 + d * r * 0.5, y); }
      g.fill();
      if (c > 0.88) { g.fillStyle = ['#fff6e2', '#f2a58f', '#f5d27c'][k % 3 < 0 ? 0 : k % 3]; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * r * 0.32, y - r * 1.3 + Math.sin(q * 1.257) * r * 0.32, r * 0.24, 0, TAU); g.fill(); } }
    }
  }

  // ---- Who and what is about --------------------------------------------------------------
  function folk(s) {
    for (const b of s.barbies) {
      if (!seen(b.x, 9)) continue;
      const x = px(b.x), y = py(b.y);
      // Warm air as ribbons of paper
      for (let i = 0; i < 4; i++) {
        const r = scale * 0.34, off = (i - 1.5) * RULES.barbieWide * 0.5 * scale; g.beginPath();
        for (let k = 0; k <= 16; k++) { const t = k / 16, yy = y - 3.5 * scale - t * (RULES.barbieHigh - 4) * scale, xx = x + off + Math.sin(t * 9 - (calm ? 0 : clock * 3.4) + i * 1.7) * r * (1 + t); if (k) g.lineTo(xx, yy); else g.moveTo(xx, yy); }
        g.strokeStyle = 'rgba(255,250,236,.5)'; g.lineWidth = scale * 0.32; g.setLineDash([scale * 2.2, scale * 1.1]); g.lineDashOffset = calm ? 0 : clock * scale * 5; g.stroke(); g.setLineDash([]);
      }
      stamp(g, cuts.thing('barbie'), x, y + scale * 0.1, scale * 1.1);
    }
    for (const t of s.tablets) if (!t.got && seen(t.x)) stamp(g, cuts.thing('tablet'), px(t.x), py(t.y) + (calm ? 0 : Math.sin(clock * 3 + t.x) * 2), scale, calm ? 0 : Math.sin(clock * 2 + t.x) * 0.4);
    for (const f of s.folk) {
      if (f.state !== 'sick' || !seen(f.x)) continue;
      const x = px(f.x), y = py(f.y);
      if (f.pose === 'hang') {
        const sway = Math.sin(clock * 1.3 + f.seed * 9) * 0.1, up = f.who === 'juno' ? cuts.thing('weather') : cuts.thing('kite');
        g.strokeStyle = 'rgba(90,70,80,.6)'; g.lineWidth = Math.max(1, scale * 0.06); g.beginPath(); g.moveTo(x - 0.18 * scale, y - 2.2 * scale); g.lineTo(x + sway * scale * 2, y - 3.7 * scale); g.lineTo(x + 0.18 * scale, y - 2.2 * scale); g.stroke();
        stamp(g, up, x + sway * scale * 2, y - 3.5 * scale, scale, sway);
        stamp(g, cuts.person(f.type, 'hang', f.seed, true), x, y, scale, -sway);
        continue;
      }
      const a = -Math.atan(slope(s, f.x)) * (f.pose === 'stand' ? 0.25 : f.pose === 'sit' ? 0.7 : 1), bob = f.pose === 'run' && !calm ? Math.abs(Math.sin(clock * 9 + f.seed * 9)) * 0.25 : 0;
      const breathe = calm ? 1 : 1 + Math.sin(clock * 2.2 + f.seed * 20) * 0.02;
      stamp(g, cuts.person(f.type, f.pose, f.seed, true), x, y + scale * 0.12 - bob * scale, scale, a, 1, breathe);
    }
  }
  function chain(s) {
    const c = s.chain;
    for (let i = c.length - 1; i >= 0; i--) {
      const d = c[i], a = i ? c[i - 1] : { x: s.x - 0.6, y: s.y + 0.9 };
      const near = Math.max(-1.15, Math.min(1.15, Math.atan2(-(a.y - d.y), Math.max(0.2, a.x - d.x)))), flap = calm ? 0 : Math.sin(clock * 9 - i * 0.8) * 0.07;
      if (!seen(d.x)) continue;
      const pop = d.joined < 0.3 ? 1 + Math.sin((d.joined / 0.3) * Math.PI) * 0.35 : 1;
      stamp(g, cuts.person(d.type, 'chain', d.seed, false), px(d.x), py(d.y) + 1.32 * scale, scale * pop * (d.heft > 3 ? 1 : 0.98), near * 0.7 + flap);
    }
  }
  function hero(s) {
    const slow = speed(s) < 10.5 && s.ground && s.phase === 'run';
    const x = px(s.x), y = py(s.y + (slow ? 1.6 : 0.85));
    // The draught that does the curing: arcs of teal paper round him
    if (speed(s) > 12) {
      const r = reach(s) * scale;
      g.save(); g.translate(x, y); g.rotate(tilt); g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const q = r * (0.72 + i * 0.13), a0 = Math.PI * (0.72 + i * 0.05) + (calm ? 0 : Math.sin(clock * 7 + i * 2) * 0.12); g.strokeStyle = `rgba(61,188,174,${0.34 - i * 0.08})`; g.lineWidth = scale * (0.24 - i * 0.05); g.beginPath(); g.arc(0, 0, q, a0, a0 + 0.95); g.stroke(); g.beginPath(); g.arc(0, 0, q, a0 + 1.35, a0 + 1.8); g.stroke(); }
      g.restore();
    }
    g.save(); g.translate(x, y); g.rotate(slow ? 0 : tilt); const k = scale * 1.42; g.scale(k, k);
    drawHero(g, look, { open, run: slow ? stride : null, fold: foldness, time: calm ? 0 : clock, wet: s.wet });
    g.restore();
  }
  function birds(s) {
    for (const m of s.maggies) {
      if (!seen(m.x, 10)) continue;
      const x = px(m.x), y = py(m.y), beat = m.state === 'perched' ? 0.15 : 0.55 + Math.sin(clock * 24) * 0.5, a = m.state === 'coming' ? 0.5 * (1 - m.t) : m.state === 'gone' ? -0.4 : 0, z = scale * 1.15;
      if (m.state !== 'perched') stamp(g, cuts.thing('wing'), x, y, z, a - 0.4, 1, beat * 1.6 - 0.4);
      stamp(g, cuts.thing('maggie'), x, y, z, a);
      if (m.state !== 'perched') stamp(g, cuts.thing('wing'), x - 0.2 * z, y, z, a, 1, beat * 1.6 - 0.4);
      if (m.state === 'coming') {
        const u = 1 - m.t / RULES.maggieWarns, hx = px(s.x), hy = py(s.y + 0.8), r = (5.2 - u * 3) * scale;
        g.strokeStyle = '#d8543c'; g.lineWidth = scale * 0.22; g.setLineDash([scale * 0.9, scale * 0.5]); g.beginPath(); g.arc(hx, hy, r, 0, TAU); g.stroke(); g.setLineDash([]);
      }
    }
  }
  function balloon(s) {
    const r = s.retreat; if (!r) return;
    const x = px(r.x), y = py(r.y), z = scale * 1.05;
    if (x > W + 6 * scale || x < -7 * scale) {
      if (!r.left) return;
      const side = x < 0 ? 26 : W - 26; g.fillStyle = '#7f9a72'; g.beginPath(); g.arc(side, Math.max(150, Math.min(H * 0.6, y)), 15, 0, TAU); g.fill(); g.fillStyle = '#fbf3e2'; g.font = '900 20px "Londrina Solid"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(x < 0 ? '‹' : '›', side, Math.max(150, Math.min(H * 0.6, y)) - 2); return;
    }
    const sway = calm ? 0 : Math.sin(r.t * 0.9) * 0.04, squash = 0.7 + r.left * 0.1;
    for (let i = 0; i < r.left; i++) stamp(g, cuts.person('retreat', 'stand', i / 3 + 0.05, true), x + (i - (r.left - 1) / 2) * 0.95 * z, y - 0.55 * z, z * 0.95, sway);
    stamp(g, cuts.thing('retreat'), x, y, z, sway, 1, squash);
  }

  // ---- Weather --------------------------------------------------------------------------------
  function weather(s, dt) {
    const front = px(s.storm), gap = s.x - s.storm, reachIn = Math.min(1, Math.max(0, 1 - (gap - 5) / 85));
    if (reachIn > 0) {
      // The light goes first
      const shadeTo = Math.max(W * (0.25 + reachIn * 0.55), front + W * 0.35), grad = g.createLinearGradient(0, 0, shadeTo, 0);
      grad.addColorStop(0, `rgba(62,72,96,${0.5 * reachIn})`); grad.addColorStop(Math.max(0.01, Math.min(0.98, front / shadeTo || 0)), `rgba(62,72,96,${0.36 * reachIn})`); grad.addColorStop(1, 'rgba(62,72,96,0)');
      g.fillStyle = grad; g.fillRect(0, 0, shadeTo, H);
    }
    if (front > 0) {
      // Rain, cut into strips
      g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(front + 40, 0); g.lineTo(front - 60, H); g.lineTo(0, H); g.clip();
      g.strokeStyle = 'rgba(206,222,232,.62)'; g.lineWidth = Math.max(1.6, scale * 0.13); g.lineCap = 'butt'; g.beginPath();
      const n = Math.round(Math.min(190, front / 2.6 + 24)), t = calm ? 0 : clock;
      for (let i = 0; i < n; i++) { const span = front + 90, sp = 1.1 + chance(i) * 0.7, y = ((chance(i + 200) + t * sp) % 1) * (H + 60) - 30, x = ((chance(i + 99) * span * 3 - camX * scale * 0.6 - y * 0.16) % span + span) % span - 30, l = 16 + chance(i + 7) * 22; g.moveTo(x, y); g.lineTo(x - l * 0.16, y + l); }
      g.stroke(); g.restore();
    }
    // The front itself: a bank of cloud across the top
    // It comes in ahead of the rain, so he can see it gaining on him.
    const size = scale * 0.95, bank = px(s.x) + 2 * scale - (gap > 0 ? gap * scale * 0.2 : gap * scale);
    for (let i = 7; i >= 0; i--) {
      const x = bank - (i * 6.6 + 3) * size + (calm ? 0 : Math.sin(clock * 0.7 + i) * 6), y = Math.max(96, H * 0.17) + chance(i + 30) * H * 0.07;
      if (x < -10 * size || x > W + 10 * size) continue;
      stamp(g, cuts.thing('gloom'), x, y, size * (0.95 + chance(i) * 0.35), 0, i % 2 ? 1 : -1);
    }
    if (front > 30 && !calm) {
      if ((boltAt -= dt) < 0) { boltAt = 2.6 + Math.random() * 3.4; flash = 0.32; }
      if (flash > 0) { flash -= dt; g.globalAlpha = Math.min(1, flash * 6); stamp(g, cuts.thing('bolt'), Math.max(20, front * 0.55), H * 0.17 + 9 * size, size * 1.15); g.globalAlpha = 1; }
    }
  }

  // ---- Scraps, rings and words ------------------------------------------------------------------
  const scrap = (x, y, colour, more = {}) => { if (bits.length < 240) bits.push({ x, y, vx: (Math.random() - 0.5) * 9, vy: Math.random() * 8, a: Math.random() * 6, spin: (Math.random() - 0.5) * 9, life: 1.1, r: 0.16 + Math.random() * 0.2, colour, ...more }); };
  function say(text, x, y, { colour = '#fff8e8', size = 17, life = 1.1 } = {}) { words.push({ text, x, y, colour, size, life, full: life }); if (words.length > 14) words.shift(); }
  function effects(s, dt) {
    for (const b of bits) { b.life -= dt; b.vy -= 13 * dt; b.vx *= 1 - 1.6 * dt; b.vy *= 1 - 1.4 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; }
    bits = bits.filter((b) => b.life > 0);
    for (const b of bits) { g.save(); g.translate(px(b.x), py(b.y)); g.rotate(b.a); g.globalAlpha = Math.min(1, b.life * 2.5); g.fillStyle = b.colour; const r = b.r * scale; g.scale(1, Math.abs(Math.cos(b.a * 1.3)) * 0.8 + 0.2); g.beginPath(); if (b.petal) g.ellipse(0, 0, r, r * 0.6, 0, 0, TAU); else g.rect(-r, -r * 0.6, r * 2, r * 1.2); g.fill(); g.restore(); }
    for (const r of rings) { r.t += dt; const k = r.t / 0.5; if (k >= 1) continue; g.strokeStyle = r.colour; g.globalAlpha = 1 - k; g.lineWidth = scale * 0.4 * (1 - k); g.beginPath(); g.ellipse(px(r.x), py(r.y), scale * (1 + k * 5), scale * (0.5 + k * 1.8), r.a, 0, TAU); g.stroke(); }
    rings = rings.filter((r) => r.t < 0.5); g.globalAlpha = 1;
    // Those who let go drift down waving, and walk home
    for (const f of fallen) {
      f.t += dt; f.x += f.vx * dt; f.vx *= 1 - 0.8 * dt; const floor = height(s, f.x); f.y = Math.max(floor, f.y - (2.4 + Math.min(4, f.t * 3)) * dt);
      const down = f.y <= floor + 0.01; if (down) f.x -= 2 * dt;
      if (f.t > 6 || !seen(f.x)) continue;
      stamp(g, cuts.person(f.type, down ? 'stand' : 'chain', f.seed, false), px(f.x), py(f.y), scale, down ? 0 : Math.sin(clock * 5 + f.seed * 9) * 0.4);
    }
    fallen = fallen.filter((f) => f.t < 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const w of words) { w.life -= dt; w.y += 2.2 * dt; g.globalAlpha = Math.max(0, Math.min(1, w.life * 3)); g.font = `900 ${w.size}px "Londrina Solid", sans-serif`; const x = Math.max(50, Math.min(W - 50, px(w.x))), y = Math.max(120, py(w.y)); g.strokeStyle = 'rgba(58,40,62,.85)'; g.lineWidth = w.size * 0.24; g.strokeText(w.text, x, y); g.fillStyle = w.colour; g.fillText(w.text, x, y); }
    words = words.filter((w) => w.life > 0); g.globalAlpha = 1;
  }

  // A bunch cured together is one price, not a pile of them
  let tipped = null;
  function tip({ one, pay }) {
    if (tipped?.life > 0.45) { tipped.sum += pay; tipped.text = `$${tipped.sum}`; tipped.life = 0.8; tipped.x = one.x; tipped.y = Math.max(tipped.y, one.y + 2.6); return; }
    say(`$${pay}`, one.x, one.y + 2.6, { colour: '#ffe39a', size: 17, life: 0.8 }); tipped = words.at(-1); tipped.sum = pay;
  }
  function react(e, s) {
    switch (e.type) {
      case 'cure': for (let i = 0; i < 5; i++) scrap(e.one.x, e.one.y + 1, ['#3dbcae', '#fff8e8', '#7fd6c9'][i % 3], { petal: true, vx: s.vx * 0.5 + (Math.random() - 0.5) * 9 }); tip(e); break;
      case 'tablet': scrap(e.x, e.y, '#3dbcae', { petal: true, vx: s.vx * 0.5 }); break;
      case 'crisp': rings.push({ x: e.x, y: e.y + 0.3, t: 0, a: -Math.atan(slope(s, e.x)), colour: '#fff8e8' }); for (let i = 0; i < 10; i++) scrap(e.x, e.y, i % 2 ? '#fff8e8' : sky.leaf3, { vx: -Math.random() * 10 + s.vx * 0.3, vy: 3 + Math.random() * 7 }); break;
      case 'crumple': shake = calm ? 0 : 0.35; for (let i = 0; i < 18; i++) scrap(e.x, e.y + 0.3, i % 3 ? '#fdfcf8' : sky.earth[0]); break;
      case 'torn': for (const d of e.lost) fallen.push({ x: d.x, y: d.y, vx: s.vx * 0.4, type: d.type, seed: d.seed, t: 0 }); say(`${e.lost.length} let go`, s.x - 2, s.y + 4, { colour: '#ffc9b8', size: 19, life: 1.4 }); break;
      case 'fold': case 'unfold': for (let i = 0; i < 16; i++) scrap(s.x, s.y + 0.8, i % 2 ? '#fdfcf8' : '#3dbcae', { vx: s.vx * 0.6 + (Math.random() - 0.5) * 16, vy: (Math.random() - 0.2) * 12 }); break;
      case 'lift': for (let i = 0; i < 4; i++) scrap(s.x - 1, s.y, sky.leaf3, { petal: true, vx: s.vx * 0.3 }); break;
      case 'swooped': shake = calm ? 0 : 0.25; for (let i = 0; i < 10; i++) scrap(s.x, s.y + 1, i % 2 ? '#2f2b38' : '#fbf6ea', { petal: true }); break;
      case 'suburb': for (let i = 0; i < Math.min(60, 12 + e.chain * 2); i++) scrap(s.x + (Math.random() - 0.3) * 14, s.y + 6 + Math.random() * 8, ['#ef8d7e', '#f5d27c', '#3dbcae', '#a18bc8', '#fff8e8'][i % 5], { vx: s.vx * 0.8 + Math.random() * 6, life: 1.8 }); break;
      case 'guru': shake = calm ? 0 : 0.2; for (let i = 0; i < 24; i++) scrap(s.retreat.x, s.retreat.y + 5, i % 2 ? '#c9d4b4' : '#9fb78f', { petal: true, vx: (Math.random() - 0.5) * 22 }); break;
    }
  }

  function draw(s, dt, { menu = false } = {}) {
    clock += dt;
    sky = SKIES[s.route.sky];
    const v = speed(s), high = s.y - height(s, s.x), tall = W < H;
    const want = tall ? 24 + Math.min(9, v * 0.22) + Math.min(9, high * 0.42) + Math.min(4, s.chain.length * 0.16) : closest() + Math.min(20, v * 0.35) + Math.min(34, Math.max(0, high - 6) * 1.5);
    wide += (want - wide) * Math.min(1, dt * 1.7);
    scale = W / wide;
    const k = calm ? 0.5 : 1; shake = Math.max(0, shake - dt);
    camX = s.x - wide * (menu ? 0.5 : tall ? 0.34 : 0.3) + (shake ? Math.sin(clock * 70) * shake * 0.6 * k : 0);
    // Keep the ground in place unless he would go off the top
    floorY += (Math.max(-1, height(s, s.x + 6) * 0.28) - floorY) * Math.min(1, dt * 1.4);
    const over = (s.y + 4 - floorY) * scale - H * (tall ? 0.48 : 0.42);
    const target = floorY + Math.max(0, over / scale) + (menu ? (tall ? 5 : 2) : 0) * -1;
    camY += (target - camY) * Math.min(1, dt * 7);
    const a = -Math.atan2(s.vy, s.vx) * 0.85; tilt += (a - tilt) * Math.min(1, dt * 12);
    open += ((s.tuck ? 0 : 1) - open) * Math.min(1, dt * 16); foldness += ((s.fold > 0 ? 1 : 0) - foldness) * Math.min(1, dt * 14); stride += v * dt * 1.5;

    g.setTransform(dots, 0, 0, dots, 0, 0);
    backdrop(s); scenery(s); folk(s); balloon(s);
    chain(s); ground(s); tufts(s); hero(s); birds(s); effects(s, dt); weather(s, dt);
    if (s.wet > 0.02 && !menu) { const e = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72); e.addColorStop(0, 'rgba(70,96,128,0)'); e.addColorStop(1, `rgba(70,96,128,${0.75 * s.wet})`); g.fillStyle = e; g.fillRect(0, 0, W, H); }
  }

  /** Cut what a round needs before it starts, so nothing stutters when it first appears. */
  function warm(route) {
    sky = SKIES[route.sky];
    for (const kind of new Set(TREES)) cuts.plant(kind, sky);
    for (const kind of ['barbie', 'tablet', 'sign', 'shop', 'cloud', 'gloom', 'kite', 'maggie', 'wing']) cuts.thing(kind);
    for (const f of Object.values(FOLK)) for (const v of [0, 0.34, 0.67]) { cuts.person(f.type, f.pose, v, true); cuts.person(f.type, 'chain', v, false); }
  }
  return {
    draw, react, resize, say, warm,
    setLook(n) { look = n; },
    lighten() { if (quality > 0.55) { quality -= 0.2; resize(); } },
    reset(s) { bits = []; words = []; rings = []; fallen = []; wide = closest(); camY = floorY = 0; tilt = 0; open = 1; foldness = 0; camX = s.x; },
    get zoom() { return scale; },
  };
}
