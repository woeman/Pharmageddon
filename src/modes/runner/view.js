// Draws Replacement Bus Service: the road, the people and the camera. The rules
// are in sim.js; this only looks at them.
import { feel, impact } from '../../shared/epic.js';
import { RULES } from './config.js';
import { along, nextStop } from './sim.js';
import { mat, createRenderer, createSheet, Shape, rgb } from './gl.js';
import { paintSheet, buildAll, pose, POSES } from './models.js';

// Light, air and what stands beside the road. Sky colours run from the top down.
const AIR = {
  busway: { sky: ['#3a1a7a', '#a0309a', '#ff5a6a', '#ffb04a'], fog: '#f58a6a', near: 34, far: 100, up: '#a888d8', down: '#7a4a6a', sun: [0.45, 0.62, -0.64], light: '#ffb878', town: 'low', disc: 0.3 },
  hills: { sky: ['#2a5ad0', '#6aa8f0', '#ffd0b0', '#ffe8b0'], fog: '#ffd8b4', near: 36, far: 105, up: '#a8b8e8', down: '#8a7a8a', sun: [-0.5, 0.7, -0.5], light: '#ffdca0', town: 'hills', disc: 0.72 },
  river: { sky: ['#4a1a8a', '#e0408a', '#ff8a4a', '#ffe07a'], fog: '#ff9a72', near: 36, far: 105, up: '#b088d0', down: '#8a4a6a', sun: [0.6, 0.6, -0.5], light: '#ffb070', town: 'high', disc: 0.66 },
  tunnel: { sky: ['#1a1030', '#1a1030', '#2a1a48', '#3a2458'], fog: '#2c1c4a', near: 22, far: 78, up: '#9a88c8', down: '#5a4a80', sun: [0, 0.9, -0.4], light: '#ffc27a', town: '', disc: 0 },
  storm: { sky: ['#0c0a26', '#1c1a48', '#3a2a70', '#5a3a8a'], fog: '#33265e', near: 26, far: 88, up: '#8a90d8', down: '#4a3f78', sun: [-0.4, 0.75, -0.5], light: '#8a9af0', town: 'high', disc: 0 },
  bridge: { sky: ['#1a1458', '#6a2aa0', '#ff4a8a', '#ffa05a'], fog: '#d85a8e', near: 36, far: 110, up: '#a088e0', down: '#6a4a90', sun: [0.4, 0.62, -0.66], light: '#ffa884', town: 'high', disc: 0.5 },
};
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, k) => a + (b - a) * k;
const TEAL = rgb('#5affea'), WHITE = [1, 1, 1];

function paintSky(c, a, w, h) {
  // Bands of colour, broken up the way old consoles did it
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) {
    const k = Math.min(2.999, Math.max(0, (y / h) * 3 + ((x / 2 + y) % 2) * 0.12)), i = Math.floor(k), p = rgb(a.sky[i]), q = rgb(a.sky[i + 1]), f = Math.floor((k - i) * 8) / 8;
    c.fillStyle = `rgb(${[0, 1, 2].map((n) => Math.round(lerp(p[n], q[n], f) * 255)).join()})`; c.fillRect(x, y, 2, 1);
  }
  if (a.disc) { const X = Math.round(w * a.disc), Y = h - 34; for (let y = -26; y < 26; y += 2) { const r = Math.sqrt(26 * 26 - y * y); if (y > 4 && (y >> 1) % 3 === 0) continue; c.fillStyle = y < -8 ? '#fff6b0' : '#ffe27a'; c.fillRect(X - r, Y + y, r * 2, 2); } }
  if (a.sky[0] !== '#1a1030') for (let i = 0; i < 26; i++) { const x = hash(i) * w, y = h * (0.1 + hash(i + 50) * 0.62), l = 14 + hash(i + 99) * 44; for (const [dy, k, col] of [[0, 1, a.sky[2]], [2, 0.7, a.sky[3]], [-2, 0.6, a.sky[1]]]) { c.globalAlpha = 0.75; c.fillStyle = col; c.fillRect(Math.round(x - (l * k) / 2), Math.round(y + dy), Math.round(l * k), 2); } c.globalAlpha = 1; }
  if (a.town === 'hills') { c.fillStyle = '#8a9ad0'; for (let x = 0; x < w; x++) { const y = 16 + Math.sin(x / 23) * 6 + Math.sin(x / 61) * 9; c.fillRect(x, h - y, 1, y); } c.fillStyle = '#7ab07a'; for (let x = 0; x < w; x++) { const y = 7 + Math.sin(x / 17 + 2) * 3 + Math.sin(x / 41) * 4; c.fillRect(x, h - y, 1, y); } } else if (a.town) {
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 34; i++) {
      const x = Math.floor(hash(i + pass * 40) * w), bw = 8 + Math.floor(hash(i + 7) * 12), bh = (a.town === 'high' ? 24 : 12) * (0.5 + hash(i + 21 + pass)) * (pass ? 0.8 : 1.4), mid = rgb(a.sky[1]), dark = rgb(a.sky[0]), k = pass ? 0.35 : 0.75;
      c.fillStyle = `rgb(${[0, 1, 2].map((n) => Math.round(lerp(dark[n], mid[n], k) * 235)).join()})`; c.fillRect(x, h - bh, bw, bh);
      c.fillStyle = '#ffd98a'; for (let y = h - bh + 3; y < h - 3; y += 4) for (let q = x + 2; q < x + bw - 2; q += 3) if (hash(q * 3 + y * 7) > 0.62) c.fillRect(q, y, 1, 2);
    }
  }
}

/** `over` is a second canvas on top, for words. Returns null if there is no 3D here. */
export async function createView(canvas, over, { look = 1 } = {}) {
  const gfx = createRenderer(canvas);
  if (!gfx) return null;
  const c = over.getContext('2d');
  const image = (n) => new Promise((done) => { const img = new Image(); img.onload = () => done(img); img.onerror = () => done(null); img.src = new URL(`../../../assets/runner/face-${n}.webp`, import.meta.url); });
  const [faces] = await Promise.all([Promise.all([1, 2, 3, 4].map(image)), document.fonts.load('20px Bungee').catch(() => {})]);
  const sheet = createSheet(), tiles = paintSheet(sheet, faces), pic = gfx.sheet(sheet.canvas), m = buildAll(gfx, tiles, pic);

  // The road has its own picture, so it can repeat
  const roadCanvas = document.createElement('canvas'); roadCanvas.width = 128; roadCanvas.height = 128;
  { const r = roadCanvas.getContext('2d'); r.fillStyle = '#7a6c86'; r.fillRect(0, 0, 128, 128); for (let i = 0; i < 1500; i++) { r.fillStyle = ['#85778f', '#6f627c', '#7e7089', '#746680'][i % 4]; r.fillRect(Math.floor(hash(i) * 128), Math.floor(hash(i + 5000) * 128), 2, 2); } r.fillStyle = '#6a5c78'; r.fillRect(20, 80, 26, 12); r.fillRect(88, 20, 18, 9); r.fillStyle = '#ece4ee'; for (const x of [43, 83]) r.fillRect(x, 0, 2, 58); r.fillStyle = '#ffd23c'; r.fillRect(2, 0, 2, 128); r.fillRect(124, 0, 2, 128); }
  const roadPic = gfx.sheet(roadCanvas, true), roadShape = new Shape([0, 0, 1, 1]);
  for (let i = 0; i < 4; i++) roadShape.quad([-3.75, 0, i * 2.5], [3.75, 0, i * 2.5], [3.75, 0, i * 2.5 + 2.5], [-3.75, 0, i * 2.5 + 2.5], '#ffffff', [0, 0.75 - i * 0.25, 1, 1 - i * 0.25]);
  const road = gfx.mesh(roadShape, roadPic);
  // Words painted on the road
  const paintCanvas = document.createElement('canvas'); paintCanvas.width = 128; paintCanvas.height = 256;
  const PAINT = ['BUS', 'ONLY', 'HIM', 'SLOW'];
  { const p = paintCanvas.getContext('2d'); p.font = '56px Bungee, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#fff'; PAINT.forEach((w, i) => { p.save(); p.translate(64, i * 64 + 36); p.scale(Math.min(1, 118 / p.measureText(w).width), 1); p.fillText(w, 0, 0); p.restore(); }); }
  const paintPic = gfx.sheet(paintCanvas), decals = PAINT.map((_, i) => { const s = new Shape([0, 0, 1, 1]); s.quad([-0.95, 0.025, 0], [0.95, 0.025, 0], [0.95, 0.025, 2.6], [-0.95, 0.025, 2.6], '#f4ecf4', [0.01, i / 4 + 0.01, 0.99, (i + 1) / 4 - 0.01]); return gfx.mesh(s, paintPic); });
  // The name on the next stop, repainted as it comes up
  const nameCanvas = document.createElement('canvas'); nameCanvas.width = 256; nameCanvas.height = 64;
  const n2 = nameCanvas.getContext('2d'), namePic = gfx.sheet(nameCanvas), ns = new Shape([0, 0, 1, 1]);
  ns.glow = 1; ns.quad([-1.9, 0, 0], [1.9, 0, 0], [1.9, 0.95, 0], [-1.9, 0.95, 0], '#ffffff', [0, 0, 1, 1]);
  const nameSign = gfx.mesh(ns, namePic);
  let named = '';
  function paintName(text, final) {
    if (named === text) return; named = text;
    n2.fillStyle = final ? '#3a1d66' : '#1a0f30'; n2.fillRect(0, 0, 256, 64); n2.strokeStyle = '#ffcf2a'; n2.lineWidth = 4; n2.strokeRect(3, 3, 250, 58);
    n2.fillStyle = '#fff'; n2.textAlign = 'center'; n2.textBaseline = 'middle';
    const words = text.toUpperCase().split(' '), rows = ['', '']; for (const w of words) rows[rows[0].length + w.length > text.length / 2 + 3 && rows[0] ? 1 : 0] += `${w} `;
    const list = rows.filter((r) => r.trim()).map((r) => r.trim());
    list.forEach((r, i) => { n2.font = `${list.length > 1 ? 21 : 30}px Bungee, sans-serif`; n2.fillText(r, 128, list.length > 1 ? 21 + i * 25 : 34, 236); });
    gfx.refresh(namePic);
  }
  const skies = {};
  const skyShape = new Shape([0, 0, 1, 1]); skyShape.glow = 1; skyShape.quad([-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0], '#ffffff', [0, 0, 1, 0.985]);
  function sky(place) {
    if (!skies[place]) { const k = document.createElement('canvas'); k.width = 256; k.height = 128; paintSky(k.getContext('2d'), AIR[place], 256, 128); skies[place] = gfx.mesh(skyShape, gfx.sheet(k)); }
    return skies[place];
  }

  let posing = false, W = 1, H = 1, scale = 1, light = 1, t = 0, style = look;
  let place = 'busway', from = null, fading = 0, startsAt = {};
  let people = new Map(), bits = [], words = [], fallen = [], flung = [], glass = 0, lightning = 0, bend = [0, 0], cam = null, camAt = null, steps = 0, whoosh = 0, lean = 0, lastX = 0, boxOn = 0, insideFade = 0, roofs = new Map(), smashed = new Set();
  let rings = [], crosses = [], sign = null, wave = null, lit = 0, glow = WHITE, hurt = 0, cheer = 0;

  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    const small = 330 * light, k = small / Math.min(W, H, 620);
    gfx.size(Math.round(W * k), Math.round(H * k));
    scale = Math.min(2, devicePixelRatio || 1); over.width = W * scale; over.height = H * scale;
  }
  resize();

  function reset(s) {
    people = new Map(); bits = []; words = []; fallen = []; flung = []; glass = lightning = boxOn = insideFade = lit = hurt = cheer = 0; rings = []; crosses = []; sign = wave = null; roofs = new Map(); smashed = new Set(); steps = 0; cam = camAt = null; lastX = s.x; named = '';
    place = s.route.place ?? 'busway'; from = null; fading = 0; startsAt = { [place]: -100 };
  }

  // ---- Bits ------------------------------------------------------------------------
  function burst(mesh, x, y, z, many, { colours = null, up = 4, wide = 3, life = 0.8, big = 1, on = 0 } = {}) {
    if (posing) return; // nothing flies between him and the camera on the title screen
    if (feel.calm) many = Math.ceil(many / 3);
    for (let i = 0; i < many && bits.length < 200; i++) bits.push({ mesh, x, y, z, vx: (Math.random() - 0.5) * wide * 2, vy: up * (0.4 + Math.random() * 0.8), vz: on + (Math.random() - 0.5) * wide * 2, r: Math.random() * 6, q: big * (0.7 + Math.random() * 0.7), life, age: 0, tint: colours ? rgb(colours[i % colours.length]) : null });
  }
  const pop = (text, x, y, z, { colour = '#fff', size = 20, life = 1.1, rise = 1.1 } = {}) => { if (words.length > 14) words.shift(); words.push({ text, x, y, z, colour, size, life, age: 0, rise }); };

  /** A hoop that opens out: flat on the road, or upright around somebody. */
  const ring = (x, y, z, size, colour, { life = 0.4, up = false, on = 0, wait = 0 } = {}) => { if (!posing && rings.length < 16) rings.push({ x, y, z, size, tint: rgb(colour), life, up, on, age: -wait }); };
  /** A chunky pharmacy cross that spins up out of somebody. */
  const cross = (x, z, size, wait = 0) => { if (!posing && crosses.length < 18 && (wait || size > 4 || !crosses.some((q) => q.age < 0.09))) crosses.push({ x, z, size, age: -wait }); };
  const thump = (weight, how) => { if (!posing) impact.hit(weight, how); };
  /** The whole place lights up in a colour for a moment. */
  function gleam(colour, strength) { const k = posing ? 0 : impact.flash(strength); if (k) { lit = k; glow = rgb(colour); } }
  /** Big words in thick letters, painted once and then moved about as a picture. */
  function shout(text, face, side, size = 1, life = 1) {
    if (posing || (sign && sign.size > size && sign.age < 0.5)) return;
    const k = document.createElement('canvas'), p = k.getContext('2d'), px = 44;
    p.font = `${px}px Bungee, sans-serif`;
    k.width = Math.ceil(p.measureText(text).width) + 16; k.height = px + 20;
    p.font = `${px}px Bungee, sans-serif`; p.textBaseline = 'middle'; p.lineJoin = 'round'; p.lineWidth = 7; p.strokeStyle = '#1d0f33';
    const y = px / 2 + 5;
    for (let i = 7; i >= 0; i--) p.strokeText(text, 7, y + i);
    p.fillStyle = side; for (let i = 7; i > 0; i--) p.fillText(text, 7, y + i);
    p.fillStyle = face; p.fillText(text, 7, y);
    // A lit top half, dithered into the face
    p.globalCompositeOperation = 'source-atop'; p.fillStyle = '#ffffffb0';
    p.save(); p.beginPath(); p.rect(0, 0, k.width, y + 2); p.clip(); p.fillText(text, 7, y - 1); p.restore();
    p.fillStyle = face; for (let i = 0; i < k.width; i += 4) { p.fillRect(i, y - 6, 2, 2); p.fillRect(i + 2, y - 3, 2, 2); p.fillRect(i, y, 4, 2); }
    sign = { k, size, life, age: 0 };
  }

  /** A cure pops a cross out of them. It grows with the line. */
  function cured(e, s, x) {
    const f = e.one, hot = Math.min(1, e.aboard / 30), struck = wave?.fresh, wait = struck ? Math.max(0, (f.z - s.z) / wave.speed) : 0;
    if (f.needs) {
      cross(x + (x > s.x ? 1.2 : -1.2), f.z, 3.8); ring(x, 0.1, f.z, 6, '#ffe45c', { life: 0.6, on: s.speed * 0.6 }); ring(x, 1.4, f.z, 3, '#5affea', { up: true, on: s.speed * 0.8 });
      burst(m.cross, x, 1.6, f.z, 22, { up: 8, wide: 4.5, on: s.speed * 0.8, big: 1.6 }); burst(m.chip, x, 0.2, f.z, 12, { colours: ['#a89ab0', '#d8ccd8'], up: 3, wide: 5, on: s.speed * 0.7 });
      gleam('#5affea', 0.6); thump(1, { quiet: true, still: false }); impact.slow(0.4, 0.45);
      shout('All aboard!', '#5affea', '#0e7a80', 1.1);
      return;
    }
    if (struck) { wave.n++; cross(x, f.z, 3, wait); return; }
    cross(x + (x > s.x ? 1 : -1) * 0.9, f.z, 1.7 + hot * 1.3);
    burst(m.cross, x, 1.2, f.z, 4 + Math.round(hot * 4), { up: 5 + hot * 2, wide: 2.4 + hot, on: s.speed * 0.7, life: 0.6, big: 1 + hot * 0.4 });
    ring(x, 0.08, f.z, 1.7 + hot * 1.2, hot > 0.6 ? '#ffe45c' : '#5affea', { life: 0.32, on: s.speed * 0.75 });
    thump(e.tier ? 0.55 : 0.16 + hot * 0.12, { still: false });
    if (e.tier) {
      shout(`${e.aboard} aboard!`, e.tier > 3 ? '#ff7ac0' : '#ffcf2a', e.tier > 3 ? '#a01a6a' : '#d0601a', 0.8 + e.tier * 0.07, 0.85);
      ring(s.x, 0.1, s.z + 1, 5 + e.tier, '#ffe45c', { life: 0.55, on: s.speed });
      cheer = 1;
    }
  }

  function react(e, s) {
    switch (e.type) {
      case 'cure': {
        const f = e.one, x = f.x, side = f.seat ? 0 : f.x > 0.5 ? 1 : f.x < -0.5 ? -1 : (f.id % 2 ? 1 : -1);
        people.set(f.id, { id: f.id, who: f.who, x, y: 0, z: f.z, to: x + side * 0.7, how: 'wait', age: 0, wide: f.seat, v: f.bus ? -f.walk : 0 });
        cured(e, s, x);
        break;
      }
      case 'shaken': people.set(e.id, { id: e.id, who: 'evader', x: s.x, y: 1.6, z: s.z - 3, to: s.x, how: 'wait', age: 0 }); pop(`+$${e.amount}`, s.x, 2.4, s.z, { colour: '#ffe45c', size: 32 }); cross(s.x, s.z - 1, 2.4); ring(s.x, 0.1, s.z, 4, '#ffe45c', { on: s.speed }); burst(m.chip, s.x, 1.6, s.z, 12, { colours: ['#ffe45c', '#ffb52a'], up: 6, on: s.speed * 0.8 }); thump(0.45, { still: false }); break;
      case 'stop': {
        e.off.forEach((p, i) => { const q = people.get(p.id); if (!q) return; q.how = 'leave'; q.wait = e.stop.z - RULES.platform + 1.5 + (i % 9) * 1.15; q.spot = -6 - (i % 3) * 0.8; q.side = e.stop.final && i % 2 ? 1 : -1; });
        const many = e.off.length, full = Math.min(1, many / 25);
        if (many > 9) shout(`$${e.amount}`, '#ffe45c', '#c8701a', 1 + full * 0.35, 1.3); else if (e.amount) pop(`$${e.amount}`, s.x, 3.1, s.z + 2, { colour: '#ffe45c', size: 38, life: 1.7 });
        burst(m.chip, s.x, 1.4, s.z + 2, Math.min(60, many * 3), { colours: ['#ffe45c', '#ffb52a', '#fff6b0'], up: 6 + full * 3, wide: 3 + full * 2, on: s.speed * 0.8, life: 0.8 + full * 0.5, big: 1 + full * 0.5 });
        if (many) { ring(s.x, 0.1, s.z + 1, 3 + full * 5, '#ffe45c', { life: 0.5, on: s.speed * 0.8 }); thump(0.25 + full * 0.5, { still: false }); }
        break;
      }
      case 'knelt': pop(`Kneeling tip $${e.amount}`, s.x, 2.2, s.z + 1, { colour: '#7affea', size: 20, life: 1.5 }); break;
      case 'crash':
        if (!posing) { hurt = impact.flash(1); lit = 0; thump(0.95); }
        for (const p of e.gone) { const q = people.get(p.id); if (!q) continue; q.how = 'fall'; q.vx = (Math.random() - 0.5) * 7 + (q.x >= 0 ? 2 : -2); q.vy = 3 + Math.random() * 3; q.vz = 2 + Math.random() * 3; q.age = 0; }
        if (e.gone.length) pop(`-${e.gone.length}`, s.x, 3.4, s.z, { colour: '#ff5a6a', size: 52, life: 1.2, rise: -1.6 }); // good news goes up, and this doesn't
        burst(m.chip, s.x, 0.4, s.z + 0.6, 14, { colours: ['#241a30', '#4a3f58', '#8a1f3a'], up: 5, wide: 5, on: 2, big: 1.7 });
        if (e.thing && ['cones', 'barrier', 'scooter', 'boom'].includes(e.thing.kind)) toss(e.thing, s);
        else burst(m.chip, s.x, 1, s.z + 0.8, 12, { colours: ['#ffc21a', '#fff', '#241a30'], on: 3 });
        break;
      case 'smash': {
        const bus = e.thing.kind === 'bus';
        toss(e.thing, s); thump(bus ? 0.8 : 0.4, { still: bus });
        ring(s.x, 1.3, s.z + 1.5, bus ? 4.5 : 2.4, '#ffcf2a', { up: true, life: 0.35, on: s.speed });
        burst(m.chip, s.x, 1.2, s.z + 1.5, bus ? 26 : 9, { colours: ['#ffcf2a', '#fff', '#c98f54', '#5affea'], up: 7, wide: 5, on: s.speed * 1.2, big: bus ? 2 : 1.2 });
        break;
      }
      case 'burst': glass = 1; burst(m.chip, s.x, 1.7, s.z + 0.4, 34, { colours: ['#d8f6ff', '#8ad8f0', '#ffffff'], up: 5, wide: 4.5, on: s.speed * 1.1, life: 1.1, big: 1.3 });
        ring(s.x, 1.5, s.z + 1, 3.2, '#d8f6ff', { up: true, life: 0.35, on: s.speed * 1.2 });
        if (posing) break;
        if (e.thing.three) { gleam('#ffe0a0', 0.6); thump(1); impact.slow(0.5, 0.4); shout('Straight through!', '#ffcf2a', '#d0601a', 1.1); ring(s.x, 0.1, s.z + 1, 9, '#ffcf2a', { life: 0.6, on: s.speed }); } else thump(0.6, { still: false });
        break;
      case 'express':
        boxOn = 1; burst(m.chip, s.x, 1.2, s.z, 40, { colours: ['#c98f54', '#e0a868', '#e8cf9a', '#ffcf2a'], up: 7, wide: 4.5, on: s.speed * 1.2, big: 1.5 });
        for (let i = 0; i < 3; i++) ring(s.x, 1.2, s.z + 1 + i * 2, 3.6 - i * 0.7, i % 2 ? '#ffffff' : '#ffcf2a', { up: true, life: 0.5, on: s.speed * 1.6, wait: i * 0.08 });
        gleam('#ffcf2a', 0.7); thump(0.85, { still: false }); shout('Express!', '#ffcf2a', '#a05a1a', 1.25, 1);
        break;
      case 'legend':
        wave = { from: s.z, age: 0, speed: 46, fresh: true, n: 0 }; cheer = 1;
        gleam('#5affea', 0.75); ring(s.x, 0.1, s.z, 12, '#5affea', { life: 0.8, on: s.speed }); ring(s.x, 0.12, s.z, 7, '#ffffff', { life: 0.6, on: s.speed });
        burst(m.cross, s.x, 1, s.z + 1, 34, { up: 9, wide: 11, on: s.speed * 1.3, life: 1.1, big: 1.5 });
        break;
      case 'won':
        if (posing) break;
        gleam('#ffe0a0', 0.6); thump(0.8, { still: false }); impact.slow(0.8, 0.4); cheer = 1;
        for (let i = 0; i < 3; i++) ring(s.x, 0.1, s.z + 2, 6 + i * 4, i % 2 ? '#5affea' : '#ffe45c', { life: 0.9, on: s.speed * 0.6, wait: i * 0.15 });
        burst(m.cross, s.x, 1.4, s.z + 2, 26, { up: 9, wide: 6, on: 4, life: 1.6, big: 1.8 });
        break;
      case 'land': burst(m.chip, s.x, 0.1, s.z, 4, { colours: ['#a89ab0'], up: 1.6, wide: 1.6, life: 0.35, big: 0.6, on: s.speed * 0.6 }); break;
      case 'expressEnds': burst(m.chip, s.x, 1.2, s.z, 26, { colours: ['#c98f54', '#e0a868', '#a87440'], up: 5, on: s.speed * 0.7, life: 1 }); break;
    }
  }
  function toss(thing, s) {
    smashed.add(thing.id);
    if (thing.kind === 'bus') { flung.push({ mesh: thing.open ? m.openBus : m.bus[thing.id % 4], x: thing.lanes[0] * RULES.lane, y: 0, z: thing.z, vx: (thing.lanes[0] || (thing.id % 2 ? 1 : -1)) * 9, vy: 9, vz: s.speed * 0.9, r: [0, 0, 0], w: [0.6, 1.4, -(thing.lanes[0] || 1) * 2.4], age: 0 }); return; }
    const mesh = m[thing.kind]; if (!mesh) return;
    for (const l of thing.lanes) flung.push({ mesh, x: l * RULES.lane, y: 0.1, z: thing.z, vx: (l - s.x / RULES.lane) * 4 + (Math.random() - 0.5) * 6, vy: 6 + Math.random() * 3, vz: s.speed + 5, r: [0, 0, 0], w: [5 + Math.random() * 6, 3, 4], age: 0 });
  }

  // ---- Scenery: what stands beside each ten metres, always the same for the same spot -----
  function beside(i, where) {
    const z = i * 10, r = (k) => hash(i * 9.7 + k * 3.1), at = (mesh, x, dz = 0, ry = 0, q = 1, more) => gfx.draw(mesh, mat.place(x, 0, z + dz, 0, ry, 0, q), more), side = i % 2 ? 1 : -1;
    const clear = stops.every((p) => z + 10 < p - 20 || z > p + 8); // leave room for the platform
    if (where === 'busway') {
      gfx.draw(m.trench, mat.place(0, 0, z));
      at(i % 3 ? m.jaca : m.fig, side * (9.5 + r(1) * 3), r(2) * 6, r(3) * 6, 0.85 + r(4) * 0.4); at(m.palm, -side * (8.6 + r(5) * 2), 5, side > 0 ? 0 : 3, 0.9);
      if (r(6) > 0.5) at(m.house[i % 3 < 0 ? 0 : i % 3], -side * 16, 3, 0, 1); if (i % 2 === 0) { at(m.lamp, -4.5, 0); at(m.lamp, 4.5, 5, Math.PI); }
      if (r(7) > 0.7 && clear) at(m.bin, side * 5.6, 3, r(8) * 3); if (r(9) > 0.75 && clear) at(m.ibis, -side * 5.4, 7, r(8) * 6);
    } else if (where === 'hills') {
      gfx.draw(m.verge, mat.place(0, 0, z));
      if (i % 2 === 0) { at(m.house[Math.floor(r(1) * 3)], -13, 2); at(m.house[Math.floor(r(2) * 3)], 13, 6); } else { at(r(3) > 0.4 ? m.jaca : m.flame, -9.5, 4, r(4) * 6, 0.9); at(r(5) > 0.5 ? m.fig : m.jaca, 9.5, 2, r(6) * 6, 0.9); }
      if (i % 3 === 0) at(m.pole, 5.2, 0); if (r(7) > 0.45) at(m.bin, side * 5, 5, r(8)); if (r(9) > 0.6) at(m.bush, -side * 7.6, 8, r(1) * 6);
    } else if (where === 'river') {
      gfx.draw(m.river, mat.place(0, 0, z));
      at(i % 2 ? m.jaca : m.palm, -8.5 - r(1) * 2, r(2) * 5, 3, 0.95); if (i % 2 === 0) at(m.house[Math.floor(r(3) * 3)], -16, 4); if (i % 2 === 0) at(m.lamp, 5.6, 0, Math.PI); at(m.bush, -6.8, 7, r(5) * 6, 0.8);
      for (let k = 0; k < 4; k++) gfx.draw(m.glint, mat.place(9 + r(k) * 24, -1.35, z + r(k + 9) * 10 + Math.sin(t + k) * 0.6, 0, 0, 0, 0.7 + r(k + 4) * 1.6, 1, 1), { tint: k % 2 ? [1, 0.75, 0.5] : [1, 0.95, 0.7] });
      if (r(6) > 0.7) at(m.ibis, 5.5, 4, 2);
    } else if (where === 'tunnel') {
      gfx.draw(m.tube, mat.place(0, 0, z)); gfx.draw(m.rib, mat.place(0, 0, z));
    } else if (where === 'storm') {
      gfx.draw(m.street, mat.place(0, 0, z));
      at(m.shop[Math.floor(r(1) * 3)], -10.4, 5); at(m.shop[Math.floor(r(2) * 3)], 10.4, 5); if (i % 3 === 0) at(m.tower[Math.floor(r(3) * 3)], side * 20, 4); if (i % 2 === 0) at(m.lamp, -4.5, 0); else at(m.lamp, 4.5, 0, Math.PI);
      if (r(4) > 0.6 && clear) at(m.bin, side * 6, 3, r(5) * 3);
    } else {
      gfx.draw(m.deck, mat.place(0, 0, z)); if (i % 3 === 0) gfx.draw(m.girder, mat.place(0, 0, z));
      for (let k = 0; k < 5; k++) gfx.draw(m.glint, mat.place((r(k) - 0.5) * 60, -8.9, z + r(k + 9) * 10, 0, 0, 0, 2 + r(k) * 2, 1, 2), { tint: [1, 0.7, 0.6] });
      if (i % 2 === 0) at(m.lamp, -5, 5);
    }
  }
  let stops = [];

  // ---- People ------------------------------------------------------------------------------
  const wellOf = (p) => { const list = m.people[p.who]; return list[p.id % list.length][1]; };
  const illOf = (f) => { const list = m.people[f.who]; return list[f.id % list.length][0]; };
  const shadow = (x, y, z, r = 0.5) => { if (y < 3) gfx.draw(m.shadow, mat.place(x, 0.035, z, 0, 0, 0, r * (1 - y * 0.12), 1, r * (1 - y * 0.12)), { alpha: 0.4 }); };
  const DROP = 0.44; // how far kneeling lowers the hips

  function sick(f, s) {
    const far = f.z - s.z; if (far > 88 || far < -9) return;
    const T = t * (f.who === 'jogger' ? 13 : 5) + f.id * 2, mesh = illOf(f);
    let p, y = 0, ry = Math.PI, x = f.x, size = 1.06;
    if (f.seat) { p = POSES.sit(T); y = -0.22; x += f.seat; ry = f.seat > 0 ? -1.3 : 1.3; } else if (f.who === 'jogger') { p = POSES.run(T); ry = 0; } else if (f.who === 'poser') { p = POSES.film(T); ry = 2.2; } else if (f.who === 'worker') { p = POSES.sign(T); size = 1.08; } else if (f.who === 'forward') { p = f.state === 'sick' ? POSES.charge(T * 1.6) : POSES.cheer(T); size = 1.22; } else p = POSES.lurch(T);
    if (f.who === 'driver') { x = f.x; ry = 0; p = POSES.lurch(T); y = 0.1; }
    if (!f.seat) shadow(x, 0, f.z, f.who === 'forward' ? 0.85 : 0.5);
    gfx.draw(mesh, mat.place(x, y, f.z, 0, ry, 0, size), { bones: pose(p, 0, f.who === 'forward' ? 1.55 : 1) });
  }

  function crew(s, dt, menu) {
    // Everyone aboard follows exactly where he went
    s.line.forEach((q, i) => {
      const p = people.get(q.id); if (!p) return;
      const at = along(s, RULES.gap * (i + 1) + RULES.first);
      if (menu && p.how === 'wait') { p.how = 'line'; p.x = at.x; } // nobody gets between him and the camera
      if (p.how === 'wait') { p.z += (p.v ?? 0) * dt; p.x += (p.to - p.x) * Math.min(1, dt * 6); p.y = Math.max(0, p.y - dt * 5); if (at.z >= p.z - 0.3 || p.z < s.z - 16) p.how = 'line'; }
      if (p.how === 'line') { p.z = at.z; p.x += (at.x - p.x) * Math.min(1, dt * 16); p.y = at.y; p.k = at.k; p.i = i; }
    });
    for (const [id, p] of people) {
      p.age += dt;
      const back = s.z - p.z;
      if (back > 26) { if (p.how !== 'line') people.delete(id); continue; }
      let act = POSES.conga(steps + (p.i ?? 0) * 0.9), drop = 0, ry = 0, rx = 0;
      if (p.how === 'wait') { act = POSES.cheer(t * 14 + id); ry = Math.PI * 0.8; p.y = Math.max(0, p.y); }
      if (p.how === 'line') { if (p.k) { act = POSES.knee(); drop = DROP; } else if (p.y > 0.05) act = POSES.air(); }
      if (p.how === 'leave') { // off the line and onto the platform
        const X = p.spot * p.side; if (p.z < p.wait) { p.z = Math.min(p.wait, p.z + s.speed * dt * (s.speed < 6 ? 2 : 1)); p.x += (Math.sign(X) * 2.3 - p.x) * Math.min(1, dt * 5); act = POSES.run(steps + id); } else { const d = X - p.x; p.x += Math.sign(d) * Math.min(Math.abs(d), dt * 7); p.y += ((Math.abs(p.x) > 3.8 ? 0.2 : 0) - p.y) * Math.min(1, dt * 12); if (Math.abs(d) > 0.1) { act = POSES.run(t * 12 + id); ry = Math.sign(d) * 1.4; } else { act = POSES.cheer(t * 10 + id); ry = -Math.sign(X) * 1.2 ; } }
      }
      if (p.how === 'fall') { p.vy -= 16 * dt; p.x += p.vx * dt; p.y = Math.max(0, p.y + p.vy * dt); p.z += p.vz * dt; if (p.y === 0) { p.vx *= 0.8; p.vz *= 0.85; } act = p.y > 0 ? POSES.air() : POSES.sit(t * 6); if (p.y === 0) p.sit = 1; rx = p.y > 0 ? -p.age * 7 : 0; ry = Math.PI; }
      // At a milestone everybody jumps, one after the other from the front
      if (cheer && p.how === 'line') { const k = (1 - cheer) * 2.6 - (p.i ?? 0) * 0.12; if (k > 0 && k < 1) { p.y += Math.sin(k * Math.PI) * 0.8; act = POSES.cheer(t * 14 + id); } }
      if (back < 13 || p.how !== 'line') { shadow(p.x, p.y, p.z); gfx.draw(wellOf(p), mat.place(p.x, p.y - (p.sit ? 0.72 : 0), p.z, rx, ry, 0, 1), { bones: pose(act, drop, p.who === 'forward' ? 1.55 : 1), fade: back > 9 ? Math.max(0, 1 - (back - 9) / 4) : 1 }); }
    }
    if (s.evader) { const a = along(s, RULES.gap * (s.evader.i + 0.4) + RULES.first); gfx.draw(m.people.evader[0][0], mat.place(a.x, a.y + 0.62, a.z, 0, 0, Math.sin(t * 9) * 0.12, 1.05), { bones: pose(POSES.crawl(t * 11), 0), mix: Math.sin(t * 18) > 0.4 ? 0.35 : 0, flash: [1, 0.25, 0.3] }); }
  }

  function him(s, dt, pose_, extra = {}) {
    const rise = s.y, k = s.kneel > 0, lost = s.phase === 'lost';
    lean += ((s.x - lastX) / Math.max(dt, 0.001) * 0.022 - lean) * Math.min(1, dt * 12); lastX = s.x;
    const p = pose_ ?? (lost ? POSES.sit(t) : k && rise < 0.3 ? POSES.knee() : rise > 0.02 ? { ...POSES.air(), 5: [-0.75, 0, 0.42], 6: [-2, 0, -0.35], 11: [0.5, 0, 0.5] } : POSES.hero(steps, Math.min(1.1, 0.5 + s.speed / 22)));
    const speed = Math.min(1.25, s.speed / 14), blink = s.mercy > 0 && !s.express && !s.inside && Math.sin(t * 34) > 0.2;
    if (style === 4 && !feel.calm && Math.random() < dt * 26) burst(m.cross, s.x + (Math.random() - 0.5) * 0.8, 0.5 + Math.random(), s.z - 0.5, 1, { up: 2.4, wide: 0.6, life: 0.6, big: 0.6, on: s.speed * 0.4 });
    shadow(s.x, rise, s.z, 0.75);
    gfx.draw(m.hero[style - 1], mat.place(s.x, rise - (lost ? 0.72 : 0), s.z, 0, lean, -lean * 0.8, 1.16), {
      bones: pose(p, k && rise < 0.3 && !pose_ ? DROP : Math.abs(Math.sin(steps)) * -0.05), mix: blink ? 0.45 : 0, flash: [1, 0.4, 0.45],
      flap: extra.flap ?? [-lean * 0.9, 0.28 + speed * 0.42 + (rise > 0 ? 0.3 : 0) + (k ? 0.15 : 0), 0.35 + speed * 0.6, t * 9], ...extra.draw,
    });
  }

  // ---- Things -----------------------------------------------------------------------------------
  function furniture(s, dt) {
    for (const o of s.things) {
      const far = o.z - s.z;
      if (far > 95 || o.z + o.long < s.z - 14 || o.kind === 'evader' || smashed.has(o.id)) continue;
      if (o.kind === 'bus') {
        const x = o.lanes[0] * RULES.lane, M = mat.place(x, o.oncoming && o.v ? Math.abs(Math.sin(t * 15)) * 0.05 : 0, o.z), body = o.open ? m.openBus : m.bus[o.id % 4];
        gfx.draw(m.slab, mat.place(x, 0.02, o.z - 0.2, 0, 0, 0, 1.25, 1, 11.4), { alpha: 0.4 });
        // Coming the other way, so its front is at the near end
        const face = o.oncoming ? mat.mul(M, mat.place(0, 0, 11, 0, Math.PI, 0)) : M;
        gfx.draw(body, face);
        if (o.oncoming && !o.open) gfx.draw(m.lights, face);
        // The roof melts away while he, or anyone still aboard, is under it
        const under = o.open && s.z > o.z - 5 && s.z < o.z + o.long + 9, f = roofs.get(o.id) ?? 1, to = under ? 0.12 : 1, now = f + (to - f) * Math.min(1, dt * 12);
        roofs.set(o.id, now);
        gfx.draw(o.open ? m.openRoof : m.roof, M, { fade: now });
      } else {
        const list = o.kind === 'boom' ? [-1, 0, 1] : o.lanes;
        for (const l of list) {
          if (o.kind === 'boom' && !o.lanes.includes(l)) continue;
          const wob = o.kind === 'scooter' ? Math.sin(t * 9 + o.id) * 0.12 : 0;
          if (o.kind !== 'hole') shadow(l * RULES.lane, 0, o.z, 0.9);
          gfx.draw(m[o.kind], mat.place(l * RULES.lane + wob, 0, o.z, 0, o.kind === 'scooter' ? Math.PI + wob : 0, wob), o.kind === 'scooter' ? { } : undefined);
        }
        if (o.kind === 'boom') { const a = Math.min(...o.lanes) * RULES.lane - 1.3, b = Math.max(...o.lanes) * RULES.lane + 1.3; for (const x of [a, b]) gfx.draw(m.boomPost, mat.place(x, 0, o.z)); }
      }
    }
    for (const f of flung) { f.age += dt; f.vy -= 18 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.r = f.r.map((r, i) => r + f.w[i] * dt); gfx.draw(f.mesh, mat.place(f.x, f.y, f.z, ...f.r)); }
    flung = flung.filter((f) => f.age < 2.2 && f.y > -6);
  }

  function platform(p, s) {
    const far = p.z - s.z; if (far > 105 || far < -24) return;
    if (p === nextStop(s) || far > -8) paintName(p.name, p.final);
    if (p.final) { gfx.draw(m.gantry, mat.place(0, 0, p.z - RULES.platform + 1)); gfx.draw(nameSign, mat.place(0, 5.3, p.z - RULES.platform + 0.72, 0, 0, 0, 2.2, 1.6, 1)); for (const x of [-1, 1]) gfx.draw(m.shelter, mat.place(x * 5.9, 0, p.z - 2, 0, x > 0 ? Math.PI : 0)); return; }
    gfx.draw(m.shelter, mat.place(-5.9, 0, p.z - RULES.platform / 2));
    gfx.draw(nameSign, mat.place(-4.7, 3.5, p.z - RULES.platform + 1.6, 0, -0.25, 0, 1, 1.15, 1));
    // The bay is painted on the road
    for (let i = 0; i < 2; i++) gfx.draw(decals[i ? 0 : 1], mat.place(-RULES.lane, 0, p.z - RULES.platform + 6.4 - i * 4), { tint: [1, 0.85, 0.3] });
  }

  // ---- The frame -------------------------------------------------------------------------------
  const mixAir = (a, b, k) => { const g = (key) => { const p = rgb(a[key]), q = rgb(b[key]); return p.map((v, i) => lerp(v, q[i], k)); }; return { fog: g('fog'), sky: g('up'), ground: g('down'), sunCol: g('light'), near: lerp(a.near, b.near, k), far: lerp(a.far, b.far, k), sun: a.sun.map((v, i) => lerp(v, b.sun[i], k)) }; };
  function project(x, y, z) { const q = cam, k = Math.max(0, z - eyeZ); x += bend[0] * k * k; y += bend[1] * k * k; const w = q[3] * x + q[7] * y + q[11] * z + q[15]; return w > 0.1 ? [((q[0] * x + q[4] * y + q[8] * z + q[12]) / w * 0.5 + 0.5) * W, (0.5 - (q[1] * x + q[5] * y + q[9] * z + q[13]) / w * 0.5) * H, w] : null; }
  let eyeZ = 0;

  function draw(s, dt, { menu = false } = {}) {
    if (gfx.lost) return;
    posing = menu;
    t += dt; steps += dt * (3 + s.speed * 0.72) * (s.phase === 'lost' ? 0 : 1);
    const tall = H > W, aspect = W / H;
    // Where are we? The last bus changes scenery at every second stop.
    if (s.route.endless && !menu) { const want = ['busway', 'river', 'hills', 'tunnel', 'storm', 'bridge'][Math.floor(s.passed / 2) % 6]; if (want !== place) { from = place; place = want; fading = 1; } }
    fading = Math.max(0, fading - dt * 0.8);
    const A = mixAir(AIR[place], AIR[from ?? place], fading);
    // Medicine lights the place up, and a crash turns it dark red
    if (lit > 0) { lit = Math.max(0, lit - dt * 1.6); const k = lit * lit; for (const key of ['sunCol', 'sky', 'ground']) A[key] = A[key].map((v, i) => v + glow[i] * k * 0.7); A.fog = A.fog.map((v, i) => lerp(v, glow[i], k * 0.5)); }
    if (hurt > 0) { hurt = Math.max(0, hurt - dt * 1.7); const k = Math.min(1, hurt * 1.3); for (const [key, to] of [['sunCol', [0.35, 0, 0.05]], ['sky', [0.42, 0.06, 0.14]], ['ground', [0.2, 0, 0.08]], ['fog', [0.3, 0.02, 0.1]]]) A[key] = A[key].map((v, i) => lerp(v, to[i], k * 0.75)); }
    if (place === 'storm' && !feel.calm) { if (lightning <= 0 && Math.random() < dt * 0.12) lightning = 0.35; lightning -= dt; if (lightning > 0) A.sunCol = A.sunCol.map((v) => v + (Math.sin(lightning * 60) > 0 ? 0.5 : 0.1)); }
    // The road wanders a little, and drops away over the horizon
    const wander = feel.calm || menu ? 0 : place === 'bridge' ? 0 : 1;
    bend = [Math.sin(s.z * 0.0052) * 0.0011 * wander, menu ? -0.0002 : -0.0007 + Math.sin(s.z * 0.0031) * 0.0004 * wander];

    let eye, at, fov;
    if (menu) { // in front of him, low, as he deserves
      const a = -0.42 + Math.sin(t * 0.25) * 0.16;
      eye = [s.x + Math.sin(a) * 3.6, 0.75, s.z + Math.cos(a) * (tall ? 4.6 : 4)]; at = [s.x + (tall ? 0.1 : -1.5), tall ? 0.72 : 1.35, s.z - 0.4]; fov = tall ? 0.86 : 0.72;
    } else if (s.phase !== 'run') { eye = [s.x * 0.5 + 2.6, 2.6, s.z + 6.5]; at = [s.x, 1.1, s.z - 1]; fov = tall ? 1.05 : 0.8; } else {
      const inn = insideFade += ((s.inside ? 1 : 0) - insideFade) * Math.min(1, dt * 5), fast = s.express ? 1 : 0; whoosh += (fast - whoosh) * Math.min(1, dt * 4);
      const back = tall ? 8.2 : 7, high = tall ? 7.4 : 5.7;
      eye = [s.x * 0.62, high - inn * 1.3, s.z - back + inn * 1.2]; at = [s.x * 0.66, 0.5, s.z + (tall ? 5.2 : 6)]; fov = (tall ? 1.02 : 0.78) + whoosh * 0.13;
    }
    const soft = Math.min(1, dt * (s.phase === 'run' ? 14 : 3));
    camAt = camAt && !menu ? camAt.map((v, i) => v + ([...eye, ...at][i] - v) * (i === 2 || i === 5 ? (s.phase === 'run' ? 1 : soft) : soft)) : [...eye, ...at];
    eye = camAt.slice(0, 3); at = camAt.slice(3); eyeZ = eye[2];
    if (!menu) { const { x, y, zoom } = impact.kick; eye[0] += x * 0.32; eye[1] += y * 0.24; at[0] += x * 0.12; fov /= zoom ** 1.6; }
    cam = mat.camera(eye, at, fov, aspect, feel.calm ? 0 : lean * -0.05);
    const backwards = eye[2] > at[2];
    if (backwards) A.sun = [A.sun[0], A.sun[1], -A.sun[2]]; // the sun is always on his good side
    const air = { ...A, bend: [bend[0], bend[1], eye[2], 0] };

    // Sky first, sitting on the horizon
    gfx.begin([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], { ...air, bend: [0, 0, 0, 0] });
    const far = backwards ? null : project(0, 0, eye[2] + 98), pitch = Math.atan2(at[1] - eye[1], Math.hypot(at[2] - eye[2], at[0] - eye[0]));
    const line = far ? 1 - (far[1] / H) * 2 : -Math.tan(pitch) / Math.tan(fov / 2), tallSky = 0.62 / Math.tan(fov / 2) * 1.0;
    const wideSky = Math.max(1, tallSky * 2 / aspect * 0.5), slide = -(backwards ? Math.atan2(at[0] - eye[0], -(at[2] - eye[2])) : 0) * 0.6 - bend[0] * 220;
    const skyDraw = (which, alpha) => gfx.draw(sky(which), mat.place(Math.max(1 - wideSky, Math.min(wideSky - 1, slide)), line - 0.035, 0.99, 0, 0, 0, wideSky, tallSky * 1.25, 1), { flat: true, fog: 0, air, alpha });
    skyDraw(place, 1); if (fading > 0 && from) skyDraw(from, Math.min(0.99, fading));
    gfx.look(cam, air);

    // The road and what is beside it
    stops = s.stops.filter((p) => !p.final).map((p) => p.z);
    const first = Math.floor((backwards ? s.z - 90 : eye[2] - 6) / 10), last = Math.floor((backwards ? eye[2] + 6 : s.z + 100) / 10);
    if (place === 'river') gfx.draw(m.water, mat.place(0, 0, first * 10), { tint: rgb('#8a5ad0').map((v, i) => v * 0.7 + A.fog[i] * 0.4) });
    if (place === 'bridge') gfx.draw(m.sea, mat.place(0, 0, first * 10), { tint: rgb('#5a4ac8').map((v, i) => v * 0.7 + A.fog[i] * 0.35) });
    for (let i = last; i >= first; i--) { gfx.draw(road, mat.place(0, 0, i * 10), wave ? under(i * 10) : undefined); beside(i, place); }
    for (let i = Math.floor(first / 6); i <= last / 6; i++) { const w = hash(i + 3), l = Math.floor(hash(i + 8) * 3) - 1, a = w < 0.4 ? [0, 1] : w < 0.75 ? [2, 1] : [3]; a.forEach((q, k) => gfx.draw(decals[q], mat.place(l * RULES.lane, 0, i * 60 + 30 + (a.length - 1 - k) * -3.2 + 3.2))); }
    for (const p of s.stops) platform(p, s);
    if (!menu) for (const f of s.folk) sick(f, s);
    furniture(s, dt);
    crew(s, dt, menu);

    // He has put on a cardboard bus, and so has everyone else
    if (s.express > 0) {
      const many = Math.max(2, Math.min(5, Math.ceil(s.line.length / 2)));
      for (let i = 0; i < many; i++) { const a = along(s, 1.45 + i * 1.9), b = along(s, 2.4 + i * 1.9); gfx.draw(m.boxBody, mat.place(a.x, a.y + Math.sin(steps * 2 + i) * 0.06, a.z, 0, Math.atan2(a.x - b.x, 0.95) * 0.8, Math.sin(steps + i) * 0.03)); }
      gfx.draw(m.boxNose, mat.place(s.x, s.y + Math.sin(steps * 2) * 0.05, s.z + 0.2, 0, lean, 0));
    }
    if (s.phase === 'won') him(s, dt, POSES.proud(t), { flap: [0.2, 0.5 + Math.sin(t) * 0.1, 0.5, t * 5] }); else him(s, dt);

    // Bits in the air
    if ((place === 'busway' || place === 'hills' || place === 'river') && bits.length < 70 && Math.random() < dt * (feel.calm ? 2 : 9)) bits.push({ mesh: m.petal, x: (Math.random() - 0.5) * 12, y: 3 + Math.random() * 3, z: s.z + (menu ? -6 + Math.random() * 8 : 8 + Math.random() * 20), vx: (Math.random() - 0.5) * 2, vy: 0, vz: menu ? s.speed - 4 : 0, r: Math.random() * 6, q: 1.3, life: 4, age: 0, soft: true });
    big(s, dt);
    for (const b of bits) { b.age += dt; b.vy -= (b.soft ? 0.5 : 13) * dt; if (b.soft) b.vy = Math.max(-0.9, b.vy); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.05 && !b.soft) { b.y = 0.05; b.vy *= -0.4; } b.r += dt * 6; const q = b.q * Math.min(1, (b.life - b.age) * 4); gfx.draw(b.mesh, mat.place(b.x, b.y, b.z, b.r, b.r * 0.7, 0, q), { tint: b.tint }); }
    bits = bits.filter((b) => b.age < b.life);
    if (place === 'storm') for (let i = 0; i < (feel.calm ? 18 : 60); i++) { const z = eye[2] + 2 + hash(i) * 22; gfx.draw(m.rain, mat.place((hash(i + 40) - 0.5) * 16 + s.x * 0.5, ((hash(i + 80) * 9 - t * 19) % 9 + 9) % 9, z)); }
    if (!menu) overlay(s, dt); else c.clearRect(0, 0, over.width, over.height);
  }

  /** The road under the strike turns the colour of medicine as it goes by. */
  const front = () => wave.from + wave.age * wave.speed;
  const TINT = { tint: [1, 1, 1] };
  function under(z) { const k = Math.max(0, Math.min(1, 1 - (front() - z) / 34)) * (z < front() + 5 ? 1 : 0) * (feel.calm ? 0.5 : 1); TINT.tint[0] = 1 - k * 0.65; TINT.tint[1] = 1 + k * 0.5; TINT.tint[2] = 1 + k * 0.4; return TINT; }

  /** Hoops, crosses and the strike. */
  function big(s, dt) {
    const soft = feel.calm;
    cheer = soft ? 0 : Math.max(0, cheer - dt * 0.55);
    if (wave) {
      if (wave.fresh && wave.n > 1) shout(`${wave.n} at once!`, '#5affea', '#0e7a80', 1.4, 1.5);
      wave.fresh = false; wave.age += dt; wave.from += s.speed * dt * 0.4;
      for (let i = 0; i < (soft ? 1 : 4); i++) {
        const z = front() - i * 7; if (z < s.z + 1 || z > s.z + 95) continue;
        const r = 5 + Math.min(4, (z - s.z) * 0.12) - i * 0.4;
        gfx.draw(m.gate, mat.place(0, 1.6, z, 0, 0, soft ? 0 : wave.age * (i % 2 ? 1.6 : -1.6), r), { tint: i % 2 ? WHITE : TEAL, fade: Math.min(1, (1.9 - wave.age) * 1.4) * (i ? 0.75 : 1) * (soft ? 0.5 : 1) });
      }
      if (wave.age > 1.9) wave = null;
    }
    for (const r of rings) {
      r.age += dt; if (r.age < 0) { r.z += r.on * dt; continue; }
      const k = Math.min(1, r.age / r.life), size = r.size * (soft ? 0.7 : 0.25 + 0.75 * Math.sqrt(k)); r.z += r.on * dt;
      gfx.draw(m.ring, mat.place(r.x, r.y, r.z, r.up ? 0 : Math.PI / 2, 0, soft ? 0 : k * 0.7, size), { tint: r.tint, fade: (1 - k) * (soft ? 0.6 : 1.2) });
    }
    rings = rings.filter((r) => r.age < r.life);
    for (const q of crosses) {
      q.age += dt; if (q.age < 0) continue;
      const k = q.age / 0.6, size = q.size * (soft ? 0.8 : Math.min(1, k * 5) * (1 + 0.35 * Math.max(0, 1 - k * 3)));
      gfx.draw(m.cross, mat.place(q.x, 2 + k * 1.5, q.z, 0, soft ? 0 : q.age * 9, 0, size, size, size * 1.5), { fade: Math.min(1, (1 - k) * 2.4) });
    }
    crosses = crosses.filter((q) => q.age < 0.6);
  }

  function overlay(s, dt) {
    c.setTransform(scale, 0, 0, scale, 0, 0); c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const label = (text, x, y, size, colour) => { c.font = `${size}px Bungee, sans-serif`; const half = c.measureText(text).width / 2; x = Math.max(half + 8, Math.min(W - half - 8, x)); c.lineWidth = Math.max(4, size * 0.22); c.strokeStyle = '#1d0f33'; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y); };
    if (whoosh > 0.05 && !feel.calm) { c.strokeStyle = `rgba(255,250,220,${whoosh * 0.5})`; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 22; i++) { const a = hash(i + Math.floor(t * 20)) * 6.28, r0 = Math.min(W, H) * 0.62, r1 = r0 + 60 + hash(i) * 160; c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.45 + Math.sin(a) * r0 * 1.5); c.lineTo(W / 2 + Math.cos(a) * r1, H * 0.45 + Math.sin(a) * r1 * 1.5); } c.stroke(); }
    // How many the big fella needs
    for (const f of s.folk) if (f.needs && f.state === 'sick' && f.z > s.z && f.z - s.z < 60) { const q = project(f.x, 2.75, f.z); if (q) { const ok = s.line.length >= f.needs || s.express; label(ok ? 'All aboard!' : `Needs ${f.needs}, you have ${s.line.length}`, q[0], q[1], ok ? 18 : 16, ok ? '#7affea' : '#ff8a8a'); } }
    // The sum changes as he goes, so words are placed from where they started, moving with him
    for (const w of words) { w.age += dt; w.z += s.speed * dt * 0.96; const q = project(w.x, w.y + w.age * w.rise, w.z); if (!q) continue; c.globalAlpha = Math.min(1, (w.life - w.age) * 4); label(w.text, q[0], q[1], w.size * Math.min(1, 0.6 + w.age * 5), w.colour); c.globalAlpha = 1; }
    words = words.filter((w) => w.age < w.life);
    if (sign) {
      // It drops in, holds, then rushes past overhead. Off to one side if there is room, clear of the road
      sign.age += dt;
      const a = sign.age, soft = feel.calm, tall = H > W, go = Math.max(0, 1 - (sign.life - a) / 0.22), k = Math.min(W * (tall ? 0.92 : 0.38) / sign.k.width, Math.min(W, H) * 0.0036 * sign.size) * (soft ? 0.85 : 1 + Math.max(0, 1 - a / 0.13) * 1.4 + go * go * 0.7);
      const w = sign.k.width * k, h = sign.k.height * k;
      c.globalAlpha = soft ? Math.max(0, Math.min(1, a * 5, (sign.life - a) * 4)) : Math.max(0, 1 - go); c.imageSmoothingEnabled = false;
      c.drawImage(sign.k, (tall ? W / 2 : W * 0.78) - w / 2, H * 0.3 - h / 2 - go * go * H * 0.1, w, h); c.globalAlpha = 1;
      if (a >= sign.life) sign = null;
    }
  }

  return {
    draw, react, reset, resize, say: pop,
    get lost() { return gfx.lost; },
    /** Which side of him a spot on the screen is: left, right, up or down. */
    side(s, px, py) { const p = project(s.x, 1.1, s.z) ?? [W / 2, H / 2], dx = px - p[0], dy = py - p[1]; return Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'; },
    setLook(n) { style = n; },
    /** Draw fewer pixels, for a phone that is struggling. */
    lighten() { if (light > 0.6) { light *= 0.8; resize(); } },
    /** Him alone, standing proudly, copied to another canvas. */
    portrait(to) {
      const w = canvas.width, h = canvas.height; gfx.size(to.width, to.height);
      const A = mixAir(AIR.busway, AIR.busway, 0); const eye = [0.9, 0.9, 4.1], C = mat.camera(eye, [0, 1.08, 0], 0.62, to.width / to.height);
      gfx.begin(C, { ...A, fog: rgb('#6a2fd0'), near: 50, far: 90, bend: [0, 0, 99, 0] });
      gfx.draw(m.hero[style - 1], mat.place(0, 0, 0, 0, 0.1, 0, 1.1), { bones: pose(POSES.proud(t)), flap: [0.25, 0.45, 0.35, t * 5] });
      const k = to.getContext('2d'); k.imageSmoothingEnabled = false; k.drawImage(canvas, 0, 0); gfx.size(w, h);
    },
  };
}
