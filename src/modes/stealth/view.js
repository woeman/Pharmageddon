// Draws Exact Change: a black and white plaza where light is the danger, teal
// is what he came for, gold is money, and people get their colour back when cured.
import { feel, impact } from '../../shared/epic.js';
import { FOLK, money } from './config.js';
import { ray, lightOf, listDone, turnTo, behind } from './sim.js';

const K = 0.72, U = Math.sqrt(1 - K * K), DRAWN = 150; // the angle the pictures were drawn from, and pixels to a tile
const TALL = 2.3, LOW = 0.95, KERB = 0.22; // walls are cut down wherever they would hide somebody
const TEAL = '#16d6c4', GOLD = '#ffc83c', INK = '#07080d', PAPER = '#f4f5f0';
const BASE = 'assets/stealth/';
const SHOPS = ['Mostly Towels', 'Candle Emergency', 'Trousers, Probably', 'Lamps, Mate', 'Sock Parliament', 'Vaguely Boats', 'Hats and Hinges', 'Rugs. Just Rugs.', 'A Shop', 'Beige World', 'Formerly Pies', 'Keys While You Weep'];
const PROPS = { P: ['palm', 3], R: ['fern', 3], S: ['shelf', 4], '=': ['counter', 1], T: ['table', 2], V: ['vending', 1], X: ['change', 1], M: ['mannequin', 2], O: ['plinth', 1], Q: ['desk', 1], U: ['trolley', 1], '[': ['car', 6] };
const COIN = { 5: ['#c9ced2', 0.62], 10: ['#d3d8dc', 0.76], 20: ['#dde2e5', 0.9], 50: ['#eceff1', 1.02], 100: [GOLD, 0.82], 200: ['#ffb02e', 0.68] };
/** The one colour each person brings back into the picture. */
const SPOT = { guard: '#3f7fe0', browser: '#f58a24', influencer: '#f7789a', cleaner: '#57a356', intern: TEAL, manager: '#e2482e' };
const COUNT = { 5: 'Five', 10: 'Ten', 20: 'Twenty', 35: 'Thirty-five', 50: 'Fifty', 75: 'Seventy-five', 100: 'One hundred' };
const DIRS = ['e', 'se', 's', 'se', 'e', 'ne', 'n', 'ne'];

const images = {};
function picture(name) {
  return (images[name] ??= new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error(`Could not load ${name}`)); i.src = `${BASE}${name}.webp`; }));
}
let places = null;
const sheets = {};
async function load(names) {
  places ??= fetch(`${BASE}sheets.json`).then((r) => { if (!r.ok) throw new Error('Could not load sheets.json'); return r.json(); });
  const at = await places;
  await Promise.all(names.map(async (n) => { if (!sheets[n]) sheets[n] = { img: await picture(n), at: at[n] }; }));
}
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** A steady random number for a tile, so the floor looks the same every time. */
const grain = (x, y, n = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Ink thrown at paper, one tile across, drawn once and scaled. */
const SPLATS = [1, 2, 3].map((seed) => {
  const p = new Path2D(), n = 17, at = (i, r) => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r];
  const far = (i) => 0.62 + grain(i % n, seed) * 0.16 + (grain(i % n, seed, 1) > 0.62 ? 0.26 : 0);
  for (let i = 0; i < n; i++) { const [x, y] = at(i, far(i)), [cx, cy] = at(i + 0.5, 0.56); if (i === 0) p.moveTo(x, y); const [nx, ny] = at(i + 1, far(i + 1)); p.quadraticCurveTo(cx, cy, nx, ny); }
  p.closePath();
  for (let i = 0; i < 7; i++) { const a = grain(i, seed, 2) * 6.283, d = 0.92 + grain(i, seed, 3) * 0.3, r = 0.025 + grain(i, seed, 4) * 0.05, x = Math.cos(a) * d, y = Math.sin(a) * d; p.moveTo(x + r, y); p.ellipse(x, y, r * 1.5, r, a, 0, 7); }
  return p;
});
const out = (t) => 1 - (1 - Math.min(1, t)) ** 3;

/** One coin, as wide as the real thing would be beside the others. */
export function drawCoin(c, d, x, y, r, tilt = K) {
  const [tone, size] = COIN[d]; r *= size;
  c.save(); c.translate(x, y); c.scale(1, tilt);
  const shape = (k, dy) => { c.beginPath(); if (d === 50) for (let i = 0; i < 12; i++) c.lineTo(Math.cos((i / 12) * 6.283) * k, Math.sin((i / 12) * 6.283) * k + dy); else c.arc(0, dy, k, 0, 7); c.closePath(); };
  shape(r * 1.14, r * 0.16); c.fillStyle = INK; c.fill();
  shape(r, 0); c.fillStyle = tone; c.fill(); shape(r * 0.8, 0); c.lineWidth = r * 0.08; c.strokeStyle = '#0008'; c.stroke();
  c.fillStyle = INK; c.font = `800 ${r * 0.98}px Barlow, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d >= 100 ? `$${d / 100}` : d, 0, r * 0.06);
  c.restore();
}

export function createView(canvas, { look = 1, curedLine = () => '', groan = () => '' } = {}) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, T = 43, dpr = 1, B = 90, game = null, cam = { x: 0, y: 0 }, baked = null, dim = null, props = [];
  let fx = [], says = [], clock = 0, flash = 0, flood = null, card = null, missed = -9;
  const view = { stick: null, aim: null, insets: { top: 60, bottom: 150 }, ready: false, resize, reset, draw, setLook: (n) => { look = n; }, spot, hear, loadFor };

  function resize() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const show = document.documentElement.dataset.watching && W > H; // closer in for a show, which has a wide screen to fill
    T = Math.max(36, Math.min(show ? 118 : 76, W / 9, H / (show ? 9.1 : 12.2)));
    const b = Math.round(Math.min(show ? 128 : 96, T * dpr));
    if (b !== B || !baked) { B = b; if (game) bake(); }
  }
  /** Fetch only the people this night needs. */
  async function loadFor(plan) {
    const cast = new Set(plan.folk.map((z) => z.type).filter((t) => t !== 'camera'));
    if (plan.map.some((r) => r.includes('*'))) cast.add('ibis');
    for (const n of Object.keys(sheets)) if (n !== 'props' && n !== `hero-${look}` && !cast.has(n)) { delete sheets[n]; delete images[n]; }
    await load(['props', `hero-${look}`, ...cast]);
    dim ??= darker(sheets.props.img);
  }
  function darker(img) {
    const c = canvasOf(img.width, img.height), g = c.getContext('2d');
    g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#070911b8'; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function reset(next) { game = next; fx = []; says = []; flash = 0; flood = card = null; view.stick = null; view.aim = null; bake(); aimCamera(1); view.ready = true; }

  // ---- The building, drawn once a night --------------------------------------------
  function bake() {
    const f = game.floor, w = f.w * B, h = f.h * B * K, park = f.tiles.includes('[');
    const dark = canvasOf(w, h), lit = canvasOf(w, h), d = dark.getContext('2d'), l = lit.getContext('2d');
    d.fillStyle = '#0c0e15'; d.fillRect(0, 0, w, h); l.fillStyle = PAPER; l.fillRect(0, 0, w, h);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const X = x * B, Y = y * B * K, hh = B * K, r = grain(x, y);
      if (park) { for (let i = 0; i < 5; i++) { const gx = X + grain(x, y, i) * B, gy = Y + grain(y, x, i) * hh; l.fillStyle = '#0003'; l.fillRect(gx, gy, B * 0.05, B * 0.02); d.fillStyle = '#ffffff0a'; d.fillRect(gx, gy, B * 0.05, B * 0.02); } } else {
        d.strokeStyle = '#ffffff12'; d.lineWidth = B * 0.012; d.strokeRect(X, Y, B, hh); l.strokeStyle = '#15161c'; l.lineWidth = B * 0.018; l.strokeRect(X, Y, B, hh);
        if (r > 0.7) { d.fillStyle = '#ffffff08'; d.fillRect(X, Y, B, hh); }
        // Pen strokes in the odd corner, and polish running down the floor.
        l.strokeStyle = '#1a1b22'; l.lineWidth = B * 0.014; l.beginPath();
        if (r > 0.45) for (let i = 1; i < 5 + r * 4; i++) { const s = i * B * 0.055; l.moveTo(X, Y + s); l.lineTo(X + s * 1.2, Y); }
        if (r < 0.25) for (let i = 1; i < 6; i++) { const s = i * B * 0.05; l.moveTo(X + B, Y + hh - s); l.lineTo(X + B - s * 1.2, Y + hh); }
        l.stroke();
      }
      if (!park && grain(x, y, 5) > 0.55) { const gx = X + grain(x, y, 6) * B * 0.8, g = d.createLinearGradient(0, Y, 0, Y + hh * 2.2); g.addColorStop(0, '#dfe6ff1c'); g.addColorStop(1, '#dfe6ff00'); d.fillStyle = g; d.fillRect(gx, Y, B * (0.05 + r * 0.16), hh * 2.2); }
    }
    if (park) { // parking bays
      for (const [g, tone] of [[d, '#ffffff26'], [l, '#15161c']]) {
        g.fillStyle = tone;
        for (let i = 0; i < f.tiles.length; i++) if (f.tiles[i] === '[') { const x = (i % f.w) * B, y = Math.floor(i / f.w) * B * K; g.fillRect(x - B * 0.08, y - B * 0.1, B * 0.05, B * K * 1.15); g.fillRect(x + B * 2.03, y - B * 0.1, B * 0.05, B * K * 1.15); }
      }
    } else { // moonlight through the glass roof
      d.save(); d.globalCompositeOperation = 'lighter'; d.strokeStyle = '#16d6c414'; d.lineWidth = B * 0.42;
      for (let i = -2; i < 9; i++) { d.beginPath(); d.moveTo(i * B * 2.6, 0); d.lineTo(i * B * 2.6 + h * 0.75, h); d.stroke(); }
      d.fillStyle = '#0c0e15'; d.globalCompositeOperation = 'source-over'; for (let i = 1; i < 6; i++) d.fillRect(0, (i * h) / 6, w, B * 0.09);
      d.restore();
    }
    // Shadows where the floor meets something standing on it.
    for (let i = 0; i < f.tiles.length; i++) {
      if (!f.solid[i] || i + f.w >= f.tiles.length || f.solid[i + f.w]) continue;
      const x = (i % f.w) * B, y = (Math.floor(i / f.w) + 1) * B * K, g = d.createLinearGradient(0, y, 0, y + B * 0.4); g.addColorStop(0, '#000b'); g.addColorStop(1, '#0000'); d.fillStyle = g; d.fillRect(x, y, B, B * 0.4);
      l.strokeStyle = '#15161c'; l.lineWidth = B * 0.022; l.beginPath(); for (let k = 0; k < 7; k++) { l.moveTo(x + (k * B) / 7, y); l.lineTo(x + (k * B) / 7 + B * 0.1, y + B * 0.17); } l.stroke();
    }
    baked = { dark, lit, rows: [] };
    for (let y = 0; y < f.h; y++) baked.rows.push(wallRow(f, y, park));
    props = [];
    for (let i = 0; i < f.tiles.length; i++) {
      const c = f.tiles[i], x = i % f.w, y = Math.floor(i / f.w), kind = PROPS[c];
      if (kind) props.push({ x: x + (c === '[' ? 1 : 0.5), y: y + 0.5, name: `${kind[0]}-${Math.floor(grain(x, y, 3) * kind[1])}`, cell: i });
    }
  }
  function wallRow(f, y, park) {
    const wall = (x, yy) => yy < 0 || x < 0 || x >= f.w || (yy < f.h && f.tiles[yy * f.w + x] === '#');
    if (![...Array(f.w).keys()].some((x) => wall(x, y))) return null;
    const front = (x) => y + 1 < f.h && !wall(x, y + 1), high = (x) => (wall(x, y - 1) && wall(x, y - 2) ? TALL : !front(x) && !wall(x, y - 1) ? KERB : LOW);
    const most = Math.max(...[...Array(f.w).keys()].map((x) => (wall(x, y) ? high(x) : 0))); // no taller than it needs, as every row is drawn every frame
    const c = canvasOf(f.w * B, (K + most * U) * B), g = c.getContext('2d'), foot = c.height;
    for (let x = 0; x < f.w; x++) {
      if (!wall(x, y)) continue;
      const up = high(x) * U * B, X = x * B;
      g.fillStyle = '#05060a'; g.fillRect(X - 0.5, foot - up - K * B, B + 1, K * B + up + 1);
      g.strokeStyle = '#ffffff0f'; g.lineWidth = B * 0.014; g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(X + (k * B) / 6, foot - up); g.lineTo(X + ((k + 1.6) * B) / 6, foot - up - K * B); } g.stroke();
      g.fillStyle = '#e8ebe6'; const e = B * 0.035;
      if (!wall(x - 1, y) && x > 0) g.fillRect(X, foot - up - K * B, e, K * B + up); if (!wall(x + 1, y) && x < f.w - 1) g.fillRect(X + B - e, foot - up - K * B, e, K * B + up);
      if (!wall(x, y - 1)) g.fillRect(X, foot - up - K * B, B, e);
    }
    // Shopfronts, three to five tiles each.
    for (let x = 0; x < f.w;) {
      if (!wall(x, y) || !front(x)) { x++; continue; }
      let n = 1; const tall = high(x) === TALL;
      while (x + n < f.w && wall(x + n, y) && front(x + n) && (high(x + n) === TALL) === tall) n++;
      for (let at = 0; at < n;) { const left = n - at, size = left <= 5 ? left : 4; if (tall) shopfront(g, (x + at) * B, foot, size * B, TALL * U * B, x + at, y, park); else dado(g, (x + at) * B, foot, size * B, LOW * U * B, park); at += size; }
      x += n;
    }
    return c;
  }
  function dado(g, x, foot, w, h, park) {
    g.fillStyle = '#6d7078'; g.fillRect(x, foot - h, w, h); g.fillStyle = '#e8ebe6'; g.fillRect(x, foot - h, w, B * 0.06); g.fillStyle = '#17181e'; g.fillRect(x, foot - B * 0.12, w, B * 0.12);
    g.strokeStyle = '#17181e'; g.lineWidth = B * 0.018; g.beginPath(); for (let k = 0; k < w / B * 9; k++) { const X = x + (k * B) / 9; g.moveTo(X, foot - B * 0.12); g.lineTo(X + B * 0.12, foot - h * (0.35 + 0.3 * grain(k, foot))); } g.stroke();
    if (park) { g.save(); g.beginPath(); g.rect(x, foot - h * 0.62, w, B * 0.16); g.clip(); g.fillStyle = '#f4f5f0'; g.fillRect(x, foot - h * 0.62, w, B * 0.16); g.fillStyle = '#111'; for (let k = -1; k < (w / B) * 4; k++) { g.beginPath(); const X = x + (k * B) / 4; g.moveTo(X, foot); g.lineTo(X + B * 0.12, foot); g.lineTo(X + B * 0.12 + h, foot - h); g.lineTo(X + h, foot - h); g.fill(); } g.restore(); }
  }
  function shopfront(g, x, foot, w, h, gx, gy, park) {
    g.fillStyle = '#23252d'; g.fillRect(x, foot - h, w, h); g.fillStyle = '#e8ebe6'; g.fillRect(x, foot - h, w, B * 0.05);
    if (park) { dado(g, x, foot, w, h * 0.5, true); g.fillStyle = '#8f929a'; g.font = `400 ${h * 0.34}px Limelight, serif`; g.textAlign = 'center'; if (w > B * 1.5) g.fillText(gx < 8 ? 'LEVEL 3' : 'OR 4', x + w / 2, foot - h * 0.62); return; }
    if (w < B * 1.6) { g.strokeStyle = '#4d505a'; g.lineWidth = B * 0.02; g.strokeRect(x + B * 0.08, foot - h * 0.9, w - B * 0.16, h * 0.86); return; }
    const kind = Math.floor(grain(gx, gy, 1) * 3), top = foot - h * 0.62, base = foot - B * 0.12, pad = B * 0.12;
    g.fillStyle = '#07080d'; g.fillRect(x + pad, top, w - pad * 2, base - top);
    if (kind === 0) { g.fillStyle = '#9a9da5'; for (let k = 0; k < 9; k++) g.fillRect(x + pad, top + ((base - top) * k) / 9, w - pad * 2, (base - top) / 15); } else {
      g.save(); g.beginPath(); g.rect(x + pad, top, w - pad * 2, base - top); g.clip();
      g.fillStyle = '#3a3d47'; for (let k = 0; k < w / B * 2.4; k++) { const X = x + pad + k * B * 0.42, t = grain(k, gx, 2); g.beginPath(); g.ellipse(X + B * 0.2, base - t * B * 0.3, B * 0.11, B * (0.12 + t * 0.25), 0, 0, 7); g.fill(); }
      g.fillStyle = '#ffffff30'; for (const s of [0.15, 0.62]) { g.beginPath(); g.moveTo(x + w * s, base); g.lineTo(x + w * s + B * 0.35, base); g.lineTo(x + w * s + B * 1.05, top); g.lineTo(x + w * s + B * 0.7, top); g.fill(); }
      g.restore(); g.strokeStyle = '#e8ebe6'; g.lineWidth = B * 0.03; g.strokeRect(x + pad, top, w - pad * 2, base - top);
    }
    if (kind === 1) { const n = Math.round(w / B * 3); for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? '#e8ebe6' : '#15161c'; g.beginPath(); g.rect(x + (k * w) / n, top - B * 0.05, w / n, B * 0.17); g.arc(x + ((k + 0.5) * w) / n, top + B * 0.12, w / n / 2, 0, 3.15); g.fill(); } }
    const name = SHOPS[Math.floor(grain(gx, gy, 9) * SHOPS.length + game.plan.title.length) % SHOPS.length]; let size = h * 0.24;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${size}px Limelight, serif`; size *= Math.min(1, (w - B * 0.3) / g.measureText(name).width); g.font = `400 ${size}px Limelight, serif`;
    g.fillStyle = '#f4f5f0'; g.fillText(name, x + w / 2, foot - h * 0.8);
  }

  // ---- Every frame ------------------------------------------------------------------
  const px = (x) => x * T - cam.x, py = (y, z = 0) => y * T * K - z * T * U - cam.y;
  /** The floor under a point on the screen. */
  function spot(sx, sy) { return { x: (sx + cam.x) / T, y: (sy + cam.y) / (T * K) }; }
  function aimCamera(ease) {
    const f = game.floor, h = game.hero, room = H - view.insets.top - view.insets.bottom, full = f.w * T, deep = f.h * T * K, over = TALL * U * T;
    let x = h.x * T - W / 2 + Math.cos(h.face) * (h.moving ? T * 0.5 : 0), y = h.y * T * K - (view.insets.top + room * 0.52) + Math.sin(h.face) * (h.moving ? T * 0.6 : 0);
    x = full <= W ? (full - W) / 2 : Math.max(0, Math.min(full - W, x));
    y = Math.max(-over * 0.55 - view.insets.top, Math.min(Math.max(-over * 0.55 - view.insets.top, deep - H + view.insets.bottom + T * 0.2), y));
    cam.x += (x - cam.x) * ease; cam.y += (y - cam.y) * ease;
    canvas.camera = cam; // for an art style, so its marks travel with the picture
  }
  function put(sheet, name, x, y, z = 0, { flip = false, size = 1, img = null } = {}) {
    const s = sheets[sheet], p = s?.at[name];
    if (!p) return;
    const k = (T / DRAWN) * size, X = px(x), Y = py(y, z);
    if (X < -T * 3 || X > W + T * 3 || Y < -T * 2 || Y > H + T * 3) return;
    if (flip) { ctx.save(); ctx.translate(X, Y); ctx.scale(-1, 1); ctx.drawImage(img ?? s.img, p[0], p[1], p[2], p[3], p[4] * k, p[5] * k, p[2] * k, p[3] * k); ctx.restore(); } else ctx.drawImage(img ?? s.img, p[0], p[1], p[2], p[3], X + p[4] * k, Y + p[5] * k, p[2] * k, p[3] * k);
  }
  const way = (face) => { const i = ((Math.round(face / (Math.PI / 4)) % 8) + 8) % 8; return [DIRS[i], i >= 3 && i <= 5]; };
  const frame = (walked, n, stride) => Math.floor(((walked / stride) % 1) * n);

  function beams() {
    const list = [];
    for (const z of game.folk) {
      const far = lightOf(game, z);
      if (!far) continue;
      const kind = FOLK[z.type], all = kind.wide > 3, wide = z.stoop ? 1.4 : kind.wide, n = all ? 90 : 34, pts = all ? [] : [[z.x, z.y]];
      for (let i = 0; i <= n; i++) { const a = z.face - wide + (2 * wide * i) / n, r = ray(game.floor, z.x, z.y, a, far); pts.push([z.x + Math.cos(a) * r, z.y + Math.sin(a) * r]); }
      list.push({ z, far, pts, all });
    }
    return list;
  }
  function drawBeams(list) {
    const f = game.floor;
    for (const b of list) {
      const X = px(b.z.x), Y = py(b.z.y);
      if (X < -b.far * T || X > W + b.far * T || Y < -b.far * T || Y > H + b.far * T) continue;
      const path = () => { ctx.beginPath(); b.pts.forEach(([x, y]) => ctx.lineTo(px(x), py(y))); ctx.closePath(); };
      ctx.save(); path(); ctx.clip();
      const hot = b.z.state === 'chase', flick = hot && !feel.calm ? 0.85 + 0.15 * Math.sin(clock * 40) : 1;
      ctx.globalAlpha = (0.72 + 0.28 * b.z.see) * flick;
      ctx.drawImage(baked.lit, -cam.x, -cam.y, f.w * T, f.h * T * K);
      ctx.globalAlpha = 1; ctx.translate(X, Y); ctx.scale(1, K);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, b.far * T); g.addColorStop(0, '#07080d00'); g.addColorStop(0.55, '#07080d1c'); g.addColorStop(1, hot ? '#07080d55' : '#07080da8');
      ctx.fillStyle = g; ctx.fillRect(-b.far * T, -b.far * T, b.far * T * 2, b.far * T * 2);
      ctx.restore();
      path(); ctx.strokeStyle = b.z.see > 0.02 ? '#fff' : '#ffffffa0'; ctx.lineWidth = T * (b.z.see > 0.02 ? 0.05 : 0.028); ctx.lineJoin = 'round'; ctx.stroke();
    }
  }
  const litBy = (list, x, y) => list.some((b) => { const d = Math.hypot(x - b.z.x, y - b.z.y); return d < b.far + 0.5 && (b.all || d < 0.8 || Math.abs(turnTo(b.z.face, Math.atan2(y - b.z.y, x - b.z.x))) < FOLK[b.z.type].wide + 0.12) && ray(game.floor, b.z.x, b.z.y, Math.atan2(y - b.z.y, x - b.z.x), d) > d - 0.95; });

  function ring(x, y, r, tone, width, alpha = 1, dash = null) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = tone; ctx.lineWidth = width; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.ellipse(px(x), py(y), r * T, r * T * K, 0, 0, 7); ctx.stroke(); ctx.restore();
  }
  function shadow(x, y, r) { ctx.fillStyle = '#0009'; ctx.beginPath(); ctx.ellipse(px(x), py(y), r * T, r * T * K, 0, 0, 7); ctx.fill(); }

  function draw(dt) {
    if (!view.ready || !game) return;
    clock += dt;
    const h = game.hero, f = game.floor;
    aimCamera(1 - Math.exp(-dt * 6));
    flash = Math.max(0, flash - dt * 1.7);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, W, H);
    ctx.save(); impact.camera(ctx, W, H);
    ctx.drawImage(baked.dark, -cam.x, -cam.y, f.w * T, f.h * T * K);
    wetness();
    const lights = beams();
    drawBeams(lights);
    if (flood) drawFlood(dt);
    exits();
    floorMarks();

    // Everything that stands up, from the back of the room to the front.
    const list = [];
    for (let y = 0; y < f.h; y++) {
      const c = baked.rows[y], foot = py(y + 1), up = c && (c.height / B) * T;
      if (c && foot > 0 && foot - up < H) list.push([y + 0.999, () => ctx.drawImage(c, -cam.x, foot - up, f.w * T, up)]);
    }
    for (const p of props) list.push([p.y, () => {
      put('props', p.name, p.x, p.y, 0, { img: dim });
      const lit = litBy(lights, p.x, p.y); p.glow = (p.glow ?? 0) + ((lit ? 1 : 0) - (p.glow ?? 0)) * Math.min(1, dt * 9);
      if (p.glow > 0.03) { ctx.globalAlpha = p.glow; put('props', p.name, p.x, p.y); ctx.globalAlpha = 1; }
      if (game.cars.some((c) => c.cell === p.cell || c.cell === p.cell + 1) && Math.sin(clock * 16) > 0) { ctx.globalAlpha = 0.9; put('props', p.name, p.x, p.y); ctx.globalAlpha = 1; for (const s of [-0.95, 0.95]) glow(p.x + s, p.y + 0.3, 0.4, 0.8, '#ffffffcc'); }
    }]);
    for (const s of game.supplies) list.push([s.y, () => supply(s)]);
    if (game.refill) list.push([game.refill.y - 0.3, () => { const o = game.refill; glow(o.x, o.y, 0.2, 0.9, '#16d6c480'); put('props', 'goods-1', o.x, o.y, 0, { size: 0.9 }); }]);
    for (const c of game.coins) list.push([c.y - 0.2, () => coin(c)]);
    for (const z of game.folk) list.push([z.y, () => person(z)]);
    for (const b of game.birds) list.push([b.y, () => bird(b)]);
    list.push([h.y + (h.posing ? 0.1 : 0), hero]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, go] of list) go();
    // He shows faintly through whatever he is behind.
    ctx.globalAlpha = 0.3; hero(true); ctx.globalAlpha = 1;
    for (const z of game.folk) signs(z);
    effects(dt);
    aiming();
    ctx.restore();
    if (view.stick) stick();
    vignette();
    edges();
    speech(dt);
    if (card) drawCard(dt);
    if (flash > 0 && !feel.calm) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.55})`; ctx.fillRect(0, 0, W, H); }
  }

  function wetness() {
    const puddle = (cell, k) => {
      const x = (cell % game.floor.w) + 0.5, y = Math.floor(cell / game.floor.w) + 0.5;
      ctx.globalAlpha = Math.min(1, k / 3); ctx.fillStyle = '#aebbd12e'; ctx.fillRect(px(x - 0.5), py(y - 0.5), T, T * K);
      ctx.fillStyle = '#f4f8ff55'; for (let i = 0; i < 3; i++) { const a = grain(x, y, i) - 0.5, b = grain(y, x, i + 4) - 0.5; ctx.beginPath(); ctx.ellipse(px(x + a * 0.7), py(y + b * 0.8), T * (0.08 + 0.12 * grain(x, y, i + 8)), T * 0.022, 0, 0, 7); ctx.fill(); }
    };
    for (const [cell, left] of game.wet) puddle(cell, left);
    ctx.globalAlpha = 1;
  }
  function glow(x, y, z, r, tone) { const X = px(x), Y = py(y, z), g = ctx.createRadialGradient(X, Y, 0, X, Y, r * T); g.addColorStop(0, tone); g.addColorStop(1, '#0000'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(X - r * T, Y - r * T, r * T * 2, r * T * 2); ctx.restore(); }
  function exits() {
    const done = listDone(game), e = game.floor.exit; if (!e.length) return;
    const x0 = px(e[0].x - 0.5), w = e.length * T, y0 = py(e[0].y - 0.5), g = ctx.createLinearGradient(0, y0 - T * 1.2, 0, y0 + T * K);
    g.addColorStop(0, '#16d6c400'); g.addColorStop(1, done ? `rgba(22,214,196,${0.75 + 0.2 * Math.sin(clock * 5)})` : '#16d6c42e'); ctx.fillStyle = g; ctx.fillRect(x0, y0 - T * 1.2, w, T * (1.2 + K));
    ctx.fillStyle = done ? '#04201d' : '#7f8a90'; ctx.font = `400 ${T * 0.42}px Limelight, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('WAY OUT', x0 + w / 2, y0 + T * K * 0.55);
  }
  function floorMarks() {
    for (const p of game.floor.plinths) if (Math.hypot(p.x - game.hero.x, p.y - game.hero.y) < 3 && !game.hero.posing) ring(p.x, p.y, 0.6, PAPER, 2, 0.5 + 0.3 * Math.sin(clock * 5), [5, 5]);
    for (const n of fx) if (n.kind === 'bloom') bloom(n); else if (n.kind === 'noise') { const k = n.t / n.life; ring(n.x, n.y, n.r * Math.min(1, k * 1.7), n.tone, (1 - k) * T * n.w, (1 - k) * n.a); }
  }
  function supply(s) {
    put('props', 'stand-0', s.x, s.y, 0);
    const near = !s.paid;
    if (near) { glow(s.x, s.y, 0.8, 1.15 + (feel.calm ? 0 : 0.12 * Math.sin(clock * 3 + s.n)), '#16d6c46e'); put('props', `goods-${s.n % 5}`, s.x, s.y, 0.65); } else if (s.iou) { ctx.save(); ctx.translate(px(s.x), py(s.y, 0.72)); ctx.rotate(-0.12); ctx.fillStyle = PAPER; ctx.fillRect(-T * 0.26, -T * 0.15, T * 0.52, T * 0.3); ctx.fillStyle = INK; ctx.font = `700 ${T * 0.2}px Barlow, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('IOU', 0, 0); ctx.restore(); } else for (let i = 0; i < 3; i++) for (let k = 0; k <= i; k++) drawCoin(ctx, [100, 50, 20][i], px(s.x + (i - 1) * 0.24), py(s.y, 0.68 + k * 0.06), T * 0.14);
    if (near && Math.hypot(s.x - game.hero.x, s.y - game.hero.y) < 4.5) tag(px(s.x), py(s.y, 1.55), money(s.price), GOLD);
  }
  function tag(x, y, text, tone) { ctx.font = `800 ${Math.max(13, T * 0.32)}px Barlow, sans-serif`; const w = ctx.measureText(text).width + T * 0.24, h = Math.max(19, T * 0.44); ctx.fillStyle = INK; ctx.fillRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4); ctx.fillStyle = tone; ctx.fillRect(x - w / 2, y - h / 2, w, h); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 1); }
  function coin(c) {
    const k = c.air > 0 ? 1 - c.air / c.total : 1, x = c.air > 0 ? c.from.x + (c.x - c.from.x) * k : c.x, y = c.air > 0 ? c.from.y + (c.y - c.from.y) * k : c.y, z = c.air > 0 ? Math.sin(k * Math.PI) * 1.4 + 0.6 * (1 - k) : 0;
    if (c.air > 0) shadow(x, y, 0.1); else glow(c.x, c.y, 0, 0.5, '#ffc83c50');
    const spin = c.air > 0 ? Math.abs(Math.cos(clock * 22)) * 0.9 + 0.1 : c.thrown && game.time - c.landed < 0.6 ? 0.3 + 0.42 * Math.abs(Math.cos(clock * 26)) : K;
    drawCoin(ctx, c.d, px(x), py(y, z), T * 0.24, spin);
  }
  function person(z) {
    if (z.type === 'camera') { put('props', 'camera-0', z.x, z.y); if (z.jam > 0) tag(px(z.x), py(z.y, 2.2), 'Jammed', PAPER); return; }
    const [d, flip] = way(z.face), t = z.type;
    shadow(z.x, z.y, FOLK[t].rides && z.state !== 'cured' ? 0.5 : 0.3);
    let name;
    if (z.state === 'cured') name = `cured-${d}-${z.still || z.timer > 0 ? 0 : frame(z.walked, 6, 1.1)}`;
    else if (FOLK[t].rides) name = `walk-${d}-${Math.floor(clock * 7) % 2}`;
    else if (z.state === 'asleep') name = `sleep-${d}`;
    else if (z.state === 'stun') name = `stun-${d}-${Math.floor(clock * 6) % 2}`;
    else if (z.stoop) name = `search-${d}`;
    else if (z.state === 'chase' || z.state === 'retreat') name = `chase-${d}-${frame(z.walked, 4, 1)}`;
    else name = `walk-${d}-${z.still ? 1 : frame(z.walked, 6, 0.85)}`;
    if (z.state === 'cured' && game.time - z.cured < 3) glow(z.x, z.y, 0.8, 1.7, '#ffb36a66');
    if (z.state === 'cured' && FOLK[t].rides) put(t, `empty-${d}`, z.x - 0.7, z.y - 0.1);
    put(t, name, z.x, z.y, 0, { flip });
  }
  function signs(z) {
    if (z.state === 'cured') return;
    nearly(z);
    const top = z.type === 'camera' ? 2.35 : z.state === 'asleep' ? 1.7 : 2.25, X = px(z.x), Y = py(z.y, top);
    if (z.see > 0.02 || z.state === 'chase') { // how sure they are
      const r = T * 0.2, k = z.state === 'chase' ? 1 : z.see; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X, Y, r * 1.35, 0, 7); ctx.fill(); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(X, Y); ctx.arc(X, Y, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.fill(); ctx.strokeStyle = PAPER; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.stroke();
      if (z.state === 'chase') { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(X, Y, r * 0.62, r * 0.36, 0, 0, 7); ctx.fill(); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(X, Y, r * 0.17, 0, 7); ctx.fill(); }
    } else if (z.state === 'asleep') { for (let i = 0; i < 3; i++) { const k = (clock * 0.45 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.fillStyle = PAPER; ctx.font = `400 ${T * (0.16 + k * 0.22)}px Limelight, serif`; ctx.textAlign = 'center'; ctx.fillText('z', X + T * (0.15 + k * 0.4), Y + T * (0.35 - k * 0.7)); } ctx.globalAlpha = 1; } else if (z.state === 'curious' && !z.stoop) { ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.font = `400 ${T * 0.5}px Limelight, serif`; ctx.textAlign = 'center'; ctx.strokeText('?', X, Y + T * 0.2); ctx.fillText('?', X, Y + T * 0.2); }
    if (z.type !== 'camera' && game.doses > 0 && !['cured', 'retreat'].includes(z.state) && Math.hypot(z.x - game.hero.x, z.y - game.hero.y) < 2.4 && behind(game, z)) ring(z.x, z.y, 0.52, TEAL, 3, 0.65 + 0.3 * Math.sin(clock * 8));
    if (z.doses > 1) for (let i = 0; i < z.doses; i++) { ctx.fillStyle = TEAL; ctx.fillRect(X - (z.doses * T * 0.14) / 2 + i * T * 0.14, Y + T * 0.3, T * 0.1, T * 0.1); }
  }
  function bird(b) {
    const [d, flip] = way(b.face); shadow(b.x, b.y, 0.2);
    put('ibis', `${b.fly ? 'fly' : 'walk'}-${d}-${b.fly ? Math.floor(clock * 11) % 4 : 0}`, b.x, b.y, b.fly ? 0.35 : 0, { flip, size: 1.15 });
    if (b.has.length) { glow(b.x, b.y, 0.7, 0.6, '#ffc83c70'); drawCoin(ctx, b.has.at(-1), px(b.x) + (flip ? -1 : 1) * T * 0.25, py(b.y, 1.15), T * 0.2, 1); }
  }
  function hero(ghost) {
    const h = game.hero, sheet = `hero-${look}`;
    if (h.posing) { if (ghost !== true) glow(h.x, h.y, 1, 1.5, '#ffffff30'); put(sheet, `pose${h.posing.which}`, h.x, h.y + 0.02, 0.23, { size: 1.05 }); return; }
    const [d, flip] = way(h.face);
    if (ghost !== true) { shadow(h.x, h.y, 0.32); if (look === 4) glow(h.x, h.y, 0.7, 1.5, '#16d6c44a'); if (h.safe > 0) ring(h.x, h.y, 0.5 + 0.1 * Math.sin(clock * 12), PAPER, 2, 0.6); }
    const name = h.act ? `${h.act.pose}-${d}` : !h.moving ? `idle-${d}` : h.sneaking ? `sneak-${d}-${frame(h.walked, 6, 1.15)}` : `walk-${d}-${frame(h.walked, 8, 1.75)}`;
    put(sheet, name, h.x, h.y, 0, { flip, size: 1.05 });
  }
  function effects(dt) {
    for (const e of fx) {
      e.t += dt; const k = e.t / e.life;
      if (e.kind === 'text') { ctx.globalAlpha = Math.min(1, (1 - k) * 2.5); ctx.font = `400 ${T * 0.52}px Limelight, serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(e.text, px(e.x), py(e.y, 1.9 + k * 0.9)); ctx.fillStyle = e.tone; ctx.fillText(e.text, px(e.x), py(e.y, 1.9 + k * 0.9)); ctx.globalAlpha = 1; }
      if (e.kind === 'drops') drops(e, k);
      if (e.kind === 'lines') { ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = PAPER; ctx.lineWidth = T * 0.06; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, r = 0.6 + k * 0.9; ctx.moveTo(px(e.x) + Math.cos(a) * r * T, py(e.y, 0.9) + Math.sin(a) * r * T); ctx.lineTo(px(e.x) + Math.cos(a) * (r + 0.5) * T, py(e.y, 0.9) + Math.sin(a) * (r + 0.5) * T); } ctx.stroke(); ctx.restore(); }
    }
    fx = fx.filter((e) => e.t < e.life);
  }
  // ---- Ink ----------------------------------------------------------------------------
  function splat(x, y, r, tone, which, turn = 0, flat = K, rim = 0) { ctx.save(); ctx.translate(x, y); ctx.scale(r, r * flat); ctx.rotate(turn); ctx.fillStyle = tone; ctx.fill(SPLATS[which % 3]); if (rim) { ctx.lineWidth = rim; ctx.strokeStyle = PAPER; ctx.stroke(SPLATS[which % 3]); } ctx.restore(); }
  /** Somebody's shadow, hard-edged, thrown across the floor away from a light. */
  function cast(x, y, angle, long) {
    const c = Math.cos(angle), s = Math.sin(angle), at = (d, side) => [px(x + c * d - s * side), py(y + s * d + c * side)];
    ctx.fillStyle = INK; ctx.beginPath();
    for (const [d, side] of [[0, -0.12], [0.45, -0.2], [0.72, -0.4], [0.8, -0.13], [0.8, 0.13], [0.72, 0.4], [0.45, 0.2], [0, 0.12]]) ctx.lineTo(...at(d * long, side * (1 + d * long * 0.25)));
    ctx.closePath(); ctx.fill();
    const [hx, hy] = at(long * 0.9, 0); ctx.beginPath(); ctx.ellipse(hx, hy, T * 0.2 * (1 + long * 0.12), T * 0.2 * K * (1 + long * 0.12), angle, 0, 7); ctx.fill();
  }
  /** Paper-white ink bursts under them, then their colour soaks back in. */
  function bloom(e) {
    const k = e.t / e.life, x = px(e.x), y = py(e.y), grow = feel.calm ? 1 : out(k * 7), soak = feel.calm ? 1 : out(k * 3.2 - 0.12);
    ctx.globalAlpha = Math.min(1, (1 - k) * 2.6) * (feel.calm ? 0.5 * Math.min(1, k * 6) : 1);
    if (!e.soft) splat(x, y, e.r * T * grow * 1.18, PAPER, e.which, e.turn);
    if (soak > 0) splat(x, y, e.r * T * soak * 0.95, e.tone, e.which + 1, e.turn + 1);
    if (e.away !== undefined) cast(e.x, e.y, e.away, (0.9 + e.r * 0.75) * grow);
    ctx.globalAlpha = 1;
  }
  /** Drops off the pen: up, out and down. */
  function drops(e, k) {
    ctx.globalAlpha = Math.min(1, (1 - k) * 2);
    for (let i = 0; i < e.n; i++) {
      const a = grain(i, e.x, 1) * 6.283, d = (feel.calm ? 0.5 : out(k)) * (0.6 + grain(i, e.y) * 1.1) * e.r, z = feel.calm ? 0.5 : 0.8 + Math.sin(k * 3.1) * (0.5 + grain(i, e.x, 2) * 0.9) - k * 0.7, r = T * (0.045 + grain(i, e.y, 3) * 0.075) * (1 - k * 0.4);
      ctx.fillStyle = e.tones[i % e.tones.length]; ctx.beginPath(); ctx.ellipse(px(e.x + Math.cos(a) * d), py(e.y + Math.sin(a) * d, z), r * (1 + (1 - k) * 0.9), r, a, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  /** Blinds: bars of light slide across the whole room. */
  function blinds(k, alpha) {
    if (feel.calm) return;
    ctx.save(); ctx.globalAlpha = Math.sin(k * Math.PI) * alpha; ctx.fillStyle = PAPER; ctx.beginPath();
    for (let i = -1; i < 9; i++) { const y = ((i + k * 1.4) / 7) * H, h = H * 0.05; ctx.moveTo(0, y); ctx.lineTo(W, y - W * 0.3); ctx.lineTo(W, y - W * 0.3 + h); ctx.lineTo(0, y + h); }
    ctx.fill(); ctx.restore();
  }
  /** What happens at the edges of the picture, where it can't hide anybody. */
  function edges() {
    for (const e of fx) {
      const k = e.t / e.life;
      if (e.kind === 'blinds') blinds(k, e.a);
      if (e.kind === 'wedge') { // spotted: hard shadows shut in from both sides
        const far = Math.min(W * 0.2, 170) * (feel.calm ? 0.6 : Math.min(1, k * 9)) * (1 - Math.max(0, k - 0.45) / 0.55);
        ctx.globalAlpha = feel.calm ? Math.sin(k * Math.PI) * 0.7 : 1;
        for (const s of [0, 1]) {
          const x = (v) => (s ? W - v : v);
          ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(x(0), 0); ctx.lineTo(x(far * 0.45 + 4), 0); ctx.lineTo(x(far + 7), H * (s ? 0.62 : 0.4)); ctx.lineTo(x(far * 0.2 + 3), H); ctx.lineTo(x(0), H); ctx.fill();
          ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x(0), 0); ctx.lineTo(x(far * 0.45), 0); ctx.lineTo(x(far), H * (s ? 0.62 : 0.4)); ctx.lineTo(x(far * 0.2), H); ctx.lineTo(x(0), H); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (e.kind === 'blots') { // grabbed: black ink all over the frame, running down it
        const size = Math.min(W, H) * 0.25;
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.2) * (feel.calm ? 0.55 * Math.min(1, k * 5) : 1);
        for (let i = 0; i < 7; i++) {
          const x = [0.02, 0.98, 0.04, 0.97, 0.3, 0.74, 0.5][i] * W, y = [0.24, 0.32, 0.66, 0.74, 0.12, 0.1, 0.97][i] * H, r = size * (0.62 + grain(i, e.x) * 0.5) * (feel.calm ? 1 : out(k * 9 - i * 0.12));
          if (r <= 0) continue;
          splat(x, y, r + 5, PAPER, i, i * 1.3, 1); splat(x, y, r, '#000', i, i * 1.3, 1);
          if (!feel.calm) { ctx.fillStyle = '#000'; ctx.fillRect(x - r * 0.05, y, r * 0.1, r * (0.6 + k * 1.2)); }
        }
        ctx.globalAlpha = 1;
      }
    }
  }
  /** Seen, very nearly. */
  function nearly(z) {
    z.peak = z.state === 'chase' ? 0 : Math.max(z.peak ?? 0, z.see);
    if (z.see > 0.04 || !z.peak) return;
    if (z.peak > 0.5 && clock - missed > 4 && z.state !== 'stun' && game.phase === 'sneaking') { missed = clock; relief(z, 'Close'); }
    z.peak = 0;
  }
  function relief(z, text) {
    impact.hit(0.22, { at: { x: px(z.x), y: py(z.y, 1) }, still: false });
    fx.push({ kind: 'blinds', t: 0, life: 0.8, a: 0.16 }, { kind: 'text', t: 0, text, x: game.hero.x, y: game.hero.y, tone: PAPER, life: 1.3 });
  }
  /** Maximum Daily Dose: the lights go, and teal floods out from his feet, with
   *  everybody it reaches throwing one long shadow. */
  function drawFlood(dt) {
    flood.t += dt;
    const k = flood.t / 1.5;
    if (k >= 1) { flood = null; return; }
    const grow = feel.calm ? 1 : out(k * 2.6), fade = Math.min(1, (1 - k) * 2.4) * (feel.calm ? 0.6 * Math.min(1, k * 5) : 1), X = px(flood.x), Y = py(flood.y);
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.6) * (feel.calm ? 0.5 : 0.86); ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = fade;
    splat(X, Y, 7.25 * T * grow, TEAL, 0, 0, K, 0.05); splat(X, Y, 4.4 * T * out(Math.max(0, k * 2 - 0.1)), '#8ffcf0', 1, 2);
    for (const z of game.folk) { const d = Math.hypot(z.x - flood.x, z.y - flood.y); if (z.type !== 'camera' && d < 7 * grow) cast(z.x, z.y, Math.atan2(z.y - flood.y, z.x - flood.x), 3.4 * Math.min(1, grow)); }
    ctx.globalAlpha = 1;
  }
  /** A title card for a long row of cures. */
  function drawCard(dt) {
    card.t += dt;
    const k = card.t / 1.5;
    if (k >= 1) { card = null; return; }
    const size = Math.min(58, W * 0.105 * card.big, H * 0.09), h = size * 1.5, open = feel.calm ? 1 : out(k * 6), shut = feel.calm ? 0 : Math.max(0, (k - 0.86) / 0.14), lean = h * 0.55, y = Math.max(view.insets.top + h / 2 + 8, H * 0.2);
    const slab = (a, b, tone, pad) => { ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(a + lean, y - h / 2 - pad); ctx.lineTo(b + lean, y - h / 2 - pad); ctx.lineTo(b - lean, y + h / 2 + pad); ctx.lineTo(a - lean, y + h / 2 + pad); ctx.fill(); };
    ctx.save(); ctx.globalAlpha = feel.calm ? Math.min(1, k * 5, (1 - k) * 5) : 1;
    const from = -lean * 2 + (W + lean * 4) * shut, to = -lean * 2 + (W + lean * 4) * open;
    slab(from, to, PAPER, 4); slab(from, to, INK, 0);
    ctx.beginPath(); ctx.rect(from, y - h, Math.max(0, to - from), h * 2); ctx.clip();
    ctx.font = `400 ${size}px Limelight, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = card.tone; ctx.fillText(card.text, W / 2 + 3, y + 5); ctx.fillStyle = PAPER; ctx.fillText(card.text, W / 2, y + 2);
    if (!feel.calm && open < 0.98) slab(to - W * 0.22, to, PAPER, 0);
    ctx.restore();
  }
  /** Cured. It lands harder as the row grows, and hardest for the manager. */
  function cured(e, add) {
    const { x, y, type } = e.z, boss = type === 'manager', last = game.cures >= game.total, hot = Math.min(1, e.row / 12), tone = SPOT[type] ?? TEAL, wet = Boolean(flood);
    const r = boss ? 4.2 : 1.2 + hot * 0.45 + (last ? 0.5 : 0);
    add({ kind: 'bloom', x, y, r: wet ? r * 0.75 : r, tone, which: e.row, turn: e.row, soft: wet, away: wet ? undefined : x < game.hero.x - 0.1 ? 2.75 : 0.4, life: boss ? 2.4 : 1.5 });
    if (boss) for (const [i, t] of [GOLD, '#3f7fe0', '#f7789a'].entries()) { const a = i * 2.1 + 0.6; add({ kind: 'bloom', x: x + Math.cos(a) * 1.9, y: y + Math.sin(a) * 1.9, r: 1.5, tone: t, which: i, turn: i, life: 2.2 }); }
    const n = boss ? 44 : 10 + Math.round(hot * 10);
    add({ kind: 'drops', x, y, r: boss ? 3 : 1 + hot * 0.6, n: feel.calm ? Math.ceil(n / 3) : n, tones: boss ? [tone, GOLD, PAPER, '#3f7fe0', '#f7789a'] : [tone, tone, PAPER], life: boss ? 1.4 : 0.9 });
    impact.hit(boss ? 1 : last ? 0.7 : e.tier ? 0.55 : 0.2 + hot * 0.12, { at: { x: px(x), y: py(y, 1) }, quiet: wet });
    if (boss) { impact.slow(0.9, 0.25); add({ kind: 'blinds', life: 1, a: 0.3 }); } else if (last && !wet) impact.slow(0.5, 0.4);
    if (e.tier) card = { t: 0, text: `${COUNT[e.row] ?? e.row} in a row`, tone, big: Math.min(1.2, 0.95 + e.tier * 0.05) };
  }

  function aiming() {
    const a = view.aim; if (!a) return;
    const h = game.hero; ring(h.x, h.y, a.range, GOLD, 2, 0.55, [8, 8]);
    if (!a.to) return;
    ring(a.to.x, a.to.y, a.loud, GOLD, 2.5, 0.8); ctx.save(); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.setLineDash([4, 7]); ctx.beginPath(); ctx.moveTo(px(h.x), py(h.y, 1.2)); ctx.quadraticCurveTo((px(h.x) + px(a.to.x)) / 2, Math.min(py(h.y, 1.2), py(a.to.y)) - T * 1.4, px(a.to.x), py(a.to.y)); ctx.stroke(); ctx.restore();
    drawCoin(ctx, a.d, px(a.to.x), py(a.to.y), T * 0.24);
  }
  function stick() {
    const s = view.stick, r = s.r; ctx.save(); ctx.globalAlpha = 0.75; ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.stroke(); ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.6, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    const m = Math.min(1, Math.hypot(s.dx, s.dy)), a = Math.atan2(s.dy, s.dx); ctx.fillStyle = m < 0.6 ? '#8d929c' : PAPER; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * m * r, s.y + Math.sin(a) * m * r, r * 0.3, 0, 7); ctx.fill(); ctx.restore();
  }
  function vignette() {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000c'); ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  function speech(dt) {
    for (const s of says) s.t += dt;
    says = says.filter((s) => s.t < s.life && !s.z.gone);
    for (const s of says) {
      const size = Math.max(13, T * 0.3); ctx.font = `700 ${size}px Barlow, sans-serif`;
      const words = s.text.split(' '), lines = ['']; for (const w of words) { const next = `${lines.at(-1)} ${w}`.trim(); if (ctx.measureText(next).width > Math.max(150, T * 4) && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = next; }
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18, h = lines.length * size * 1.15 + 12, x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, px(s.z.x))), y = Math.max(view.insets.top + h, py(s.z.y, 2.75) - 8);
      if (px(s.z.x) < -T || px(s.z.x) > W + T || py(s.z.y) < 0 || py(s.z.y) > H + T) continue;
      ctx.fillStyle = INK; ctx.fillRect(x - w / 2 - 2.5, y - h - 2.5, w + 5, h + 5); ctx.fillStyle = PAPER; ctx.fillRect(x - w / 2, y - h, w, h); ctx.beginPath(); ctx.moveTo(x - 7, y - 0.5); ctx.lineTo(x + 7, y - 0.5); ctx.lineTo(x, y + 9); ctx.fill();
      ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach((l, i) => ctx.fillText(l, x, y - h + 6 + size * 1.15 * (i + 0.5)));
    }
  }
  const says_ = (z, text, life = 2.6) => { if (!text) return; says = says.filter((s) => s.z !== z); says.push({ z, text, life, t: 0 }); if (says.length > 3) says.shift(); };

  /** Show what just happened. */
  function hear(e) {
    const add = (o) => fx.push({ t: 0, life: 1, ...o }), h = game.hero;
    if (e.type === 'noise') { const step = e.kind === 'step' || e.kind === 'squeak'; add({ kind: 'noise', x: e.x, y: e.y, r: e.loud, tone: e.kind === 'coin' ? GOLD : PAPER, life: step ? 0.6 : 1, w: step ? 0.05 : 0.11, a: step ? 0.6 : 1 }); }
    if (e.type === 'cured') { cured(e, add); if (e.worth) add({ kind: 'text', text: `$${e.worth}`, x: e.z.x, y: e.z.y, tone: GOLD, life: 1.6 }); says_(e.z, curedLine(e.z.type), 3.4); }
    if (e.type === 'spotted') { add({ kind: 'lines', x: e.z.x, y: e.z.y, life: 0.6 }); says_(e.z, groan(), 1.8); add({ kind: 'wedge', life: 0.75 }); impact.hit(0.5, { at: { x: px(e.z.x), y: py(e.z.y, 1) } }); }
    if (e.type === 'lost') relief(e.z, 'Lost him');
    if (e.type === 'legend') { flood = { x: e.x, y: e.y, t: 0 }; }
    if (e.type === 'camera') { flash = impact.flash(0.7); impact.hit(0.5, { at: { x: px(e.z.x), y: py(e.z.y, 1) } }); add({ kind: 'wedge', life: 0.75 }); add({ kind: 'lines', x: e.z.x, y: e.z.y, life: 0.6 }); }
    if (e.type === 'grabbed' || e.type === 'braced') { impact.hit(0.9, { at: { x: px(h.x), y: py(h.y, 1) } }); add({ kind: 'blots', x: h.x, life: 1.05 }); add({ kind: 'lines', x: h.x, y: h.y, life: 0.7 }); add({ kind: 'text', text: e.type === 'braced' ? 'Braced' : 'Unhand me', x: h.x, y: h.y, tone: PAPER, life: 1.4 }); }
    if (e.type === 'spat') add({ kind: 'text', text: 'Bleh', x: e.z.x, y: e.z.y, tone: PAPER, life: 1.2 });
    if (e.type === 'halfway') { impact.hit(0.65, { at: { x: px(e.z.x), y: py(e.z.y, 1) }, quiet: Boolean(flood) }); add({ kind: 'bloom', x: e.z.x, y: e.z.y, r: 1.7, tone: SPOT.manager, which: e.left, turn: e.left, away: e.z.x < h.x - 0.1 ? 2.75 : 0.4, life: 1.3 }); add({ kind: 'drops', x: e.z.x, y: e.z.y, r: 1.6, n: feel.calm ? 5 : 16, tones: [SPOT.manager, PAPER], life: 1 }); add({ kind: 'lines', x: e.z.x, y: e.z.y, life: 0.7 }); says_(e.z, e.left === 2 ? 'This will be going in the newsletter.' : 'I know the owner. I am the owner.', 2.6); }
    if (e.type === 'bagged') { if (!e.iou) { impact.hit(e.last ? 0.4 : 0.2, { at: { x: px(e.s.x), y: py(e.s.y, 1) } }); add({ kind: 'drops', x: e.s.x, y: e.s.y, r: 0.9, n: feel.calm ? 4 : 12, tones: [GOLD, GOLD, PAPER], life: 0.8 }); } add({ kind: 'text', text: e.iou ? 'IOU' : 'Exact', x: e.s.x, y: e.s.y, tone: e.iou ? PAPER : GOLD, life: 1.6 }); }
    if (e.type === 'picked') add({ kind: 'text', text: money(e.c.d), x: h.x, y: h.y, tone: GOLD, life: 0.8 });
  }
  return view;
}
