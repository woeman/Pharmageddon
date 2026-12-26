// Draws the garden on a canvas as a woodblock print, and turns a point on the
// screen into a place in the bed. The paintings are in assets/garden.
import { ZOMBIES } from '../../shared/zombies.js';
import { feel, impact } from '../../shared/epic.js';
import { COLS, ROWS, RULES, HERBS } from './config.js';
import { cellAt, colsOf, flooded, whyNot, working } from './sim.js';

const INK = '#0b1a2b', PAPER = '#f3e8cd', TEAL = '#7ff0dc', RED = '#e2543a', GOLD = '#f2c14e';
const FONT = '"Potta One", "Bangers", sans-serif';
const WHO = { shuffler: 'bowls', jogger: 'gym', tradie: 'tradie', sunburnt: 'tourist', council: 'council', intern: 'sione', bodycorp: 'boss' };
const NAMES = [
  ...Object.keys(HERBS).map((h) => `herb-${h}`),
  ...Object.values(WHO).flatMap((w) => [`zombie-${w}`, `cured-${w}`]),
  'zombie-tradie-bare', 'sione', 'cone', 'petal', 'lemon', 'capsule', 'ibis', 'ibis-fly', 'sky', 'bed',
];
// How tall each herb stands, as a share of its cell.
const TALL = { feverphew: 1.12, grudgewort: 1.08, aloe: 0.98, chamomild: 0.9, teatree: 1.12, mint: 0.72, hurtle: 1.1, thyme: 1 };

/** `look` is which of the hero's four paintings to draw. Set view.look to change it. */
export function createView(canvas, { look = 1, curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  const art = {};
  let repaint = 0;
  function load(name) {
    const img = new Image();
    img.onload = () => { art[name] = img; if (/^(sky|bed|herb-)/.test(name)) { clearTimeout(repaint); repaint = setTimeout(resize, 30); } };
    img.src = new URL(`../../../assets/garden/${name}.webp`, import.meta.url);
  }
  for (const name of [...NAMES, `hero-${look}`]) load(name);
  let W = 0, H = 0, dpr = 1, clock = 0, flash = 0, flashColour = '', backdrop = null, scales = null, crest = null;
  let cell = { w: 0, h: 0 }, from = 0, left = 0, top = 0, trayTop = 0;
  let cursor = null; // where the finger, mouse or keyboard is
  const bits = [], floats = [], marks = [], hits = new Map(), swings = new Map();
  let quiet = false;                // the garden behind the menus makes no fuss
  let wave = 0;                     // Maximum Daily Dose rolling up the garden, from 1 to 0
  const washing = new Map();        // cured by it, but the wave hasn't reached them yet
  const PRINTS = prints();

  // ---- Where things are ---------------------------------------------------
  const at = (x, y) => ({ x: left + (x + 0.5) * cell.w, y: top + y * cell.h });
  const fenceY = () => top + ROWS * cell.h;
  const unit = () => Math.min(cell.w, cell.h * 1.5); // for round things, as sideways phones have wide cells

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const tray = document.getElementById('tray').getBoundingClientRect();
    const beside = W > H && (H < 520 || document.documentElement.dataset.watching); // a phone on its side, or a show on a wide screen: the herbs stand to the left
    from = beside ? tray.width : 0;
    const room = W - from;
    trayTop = beside ? H : H - (tray.height || H * 0.2);
    const stage = Math.min(room, beside ? H * 1.5 : H * 0.62);
    const yard = beside ? Math.max(56, H * 0.108) : Math.max(48, Math.min(104, H * 0.115));
    const sky = beside ? Math.max(62, H * 0.119) : Math.max(96, H * 0.165);
    cell = { w: (stage * 0.96) / COLS, h: Math.min((trayTop - sky - yard) / ROWS, stage * 0.24) };
    left = from + (room - cell.w * COLS) / 2;
    top = trayTop - yard - cell.h * ROWS;
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr);
    paintBackdrop(b);
    scales = seigaiha();
    crest = greatWave();
  }

  function paintBackdrop(b) {
    b.fillStyle = '#12304a'; b.fillRect(0, 0, W, H);
    b.imageSmoothingQuality = 'high';
    if (art.sky) {
      // The moon stays over the garden, the waves meet it, and wide screens get
      // more mangroves on either side.
      const mid = left + (cell.w * COLS) / 2, tall = Math.max(top + 12, 120), wide = (art.sky.width * tall) / art.sky.height;
      const y = top + 10 - tall, edge = 0.38, strip = wide * edge;
      b.drawImage(art.sky, mid - wide / 2, y, wide, tall);
      // Only the mangroves repeat: one moon is plenty.
      for (const side of [-1, 1]) for (let i = 0; i * strip < W; i++) {
        const sw = art.sky.width * edge, sx = side < 0 ? 0 : art.sky.width - sw;
        b.save(); b.translate(mid + side * (wide / 2 + (i + 0.5) * strip), y); if (i % 2 === 0) b.scale(-1, 1);
        b.drawImage(art.sky, sx, 0, sw, art.sky.height, -strip / 2 - 0.5, 0, strip + 1, tall); b.restore();
      }
    }
    // The bed
    const y0 = top - 4;
    b.save();
    b.beginPath(); b.rect(0, y0, W, H); b.clip();
    if (art.bed) { const k = Math.max(cell.w * COLS, 360); for (let x = (W - k) / 2 % k - k; x < W; x += k) for (let y = y0; y < H; y += k) b.drawImage(art.bed, x, y, k + 1, k + 1); }
    else { b.fillStyle = '#2a2740'; b.fillRect(0, y0, W, H); }
    b.fillStyle = 'rgba(8,24,40,.5)'; b.fillRect(0, y0, left - 5, H); b.fillRect(left + cell.w * COLS + 5, y0, W, H);
    // Each row is a raised ridge with a mound of soil at every spot.
    for (let col = 0; col < COLS; col++) {
      const x = left + col * cell.w, ridge = b.createLinearGradient(x, 0, x + cell.w, 0);
      for (const [at, light] of [[0, 0], [0.3, 0.17], [0.5, 0.21], [0.7, 0.17], [1, 0]]) ridge.addColorStop(at, `rgba(150,225,225,${light})`);
      b.fillStyle = ridge; b.fillRect(x, top, cell.w, cell.h * ROWS);
      for (let r = 0; r < ROWS; r++) {
        const cx = x + cell.w / 2, cy = top + (r + 0.8) * cell.h;
        b.fillStyle = 'rgba(16,14,34,.42)'; b.beginPath(); b.ellipse(cx, cy, cell.w * 0.4, cell.h * 0.16, 0, 0, Math.PI * 2); b.fill();
        b.strokeStyle = 'rgba(170,235,225,.3)'; b.lineWidth = 1.5;
        for (const k of [0, 1]) { b.beginPath(); b.ellipse(cx, cy + k * cell.h * 0.07, cell.w * (0.4 - k * 0.1), cell.h * 0.16, 0, Math.PI * 1.12, Math.PI * 1.88); b.stroke(); }
      }
    }
    b.strokeStyle = 'rgba(8,18,34,.75)'; b.lineWidth = 2.5; b.lineCap = 'round';
    for (let col = 0; col <= COLS; col++) wobble(b, left + col * cell.w, top, left + col * cell.w, fenceY());
    // The rest of the garden, on either side of the bed
    const rest = Object.keys(HERBS).filter((h) => h !== 'thyme' && art[`herb-${h}`]);
    b.globalAlpha = 0.34;
    if (rest.length) for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) for (let i = 1; i < W / cell.w; i++) {
      const x = (side < 0 ? left : left + cell.w * COLS) + side * (i - 0.35) * cell.w, img = art[`herb-${rest[(r * 3 + i * 5 + (side > 0 ? 2 : 0)) % rest.length]}`];
      if (x < -cell.w || x > W + cell.w) continue;
      const h = cell.h * 0.95, w = (h * img.width) / img.height;
      b.drawImage(img, x - w / 2, top + (r + 0.92) * cell.h - h, w, h);
    }
    b.globalAlpha = 1;
    b.restore();
    // The yard behind the fence
    const f = fenceY();
    const grass = b.createLinearGradient(0, f, 0, trayTop);
    grass.addColorStop(0, '#0d2b3c'); grass.addColorStop(1, '#154a55');
    b.fillStyle = grass; b.fillRect(0, f, W, H - f);
    b.strokeStyle = 'rgba(127,240,220,.25)'; b.lineWidth = 1.5;
    for (let i = 0; i < W / 9; i++) { const x = (i * 97) % W, y = f + 18 + ((i * 53) % Math.max(1, trayTop - f - 14)); b.beginPath(); b.moveTo(x, y); b.lineTo(x + 2, y - 7); b.moveTo(x + 3, y); b.lineTo(x + 7, y - 5); b.stroke(); }
  }
  function wobble(b, x0, y0, x1, y1) {
    b.beginPath(); b.moveTo(x0, y0);
    for (let i = 1; i <= 24; i++) b.lineTo(x0 + ((x1 - x0) * i) / 24 + Math.sin(i * 2.3 + x0) * 0.9, y0 + ((y1 - y0) * i) / 24);
    b.stroke();
  }
  /** The old overlapping-waves pattern, for the tide. */
  function seigaiha() {
    const r = Math.max(9, cell.w * 0.17), t = document.createElement('canvas');
    t.width = Math.round(r * 2 * dpr); t.height = Math.round(r * dpr);
    const k = t.getContext('2d'); k.scale(t.width / (r * 2), t.height / r);
    k.fillStyle = '#175a72'; k.fillRect(0, 0, r * 2, r);
    for (const [x, y] of [[0, 0], [r * 2, 0], [r, r * 0.5], [0, r], [r * 2, r], [r, r * 1.5], [0, r * 2], [r * 2, r * 2]]) {
      for (const [size, colour] of [[1, '#0e3b55'], [0.86, '#2d8f9a'], [0.6, '#175a72'], [0.34, '#8fe0d2']]) { k.beginPath(); k.arc(x, y, r * size, Math.PI, 0); k.fillStyle = colour; k.fill(); }
    }
    const p = c.createPattern(t, 'repeat');
    p.setTransform(new DOMMatrix().scale(1 / dpr));
    return p;
  }

  /** One curl of the great wave, foam and all. It repeats across the garden. */
  function greatWave() {
    const w = unit() * 1.7, h = cell.h * 1.7, t = document.createElement('canvas');
    t.width = Math.round(w * dpr); t.height = Math.round(h * dpr);
    const k = t.getContext('2d'); k.scale(t.width, t.height); k.lineJoin = k.lineCap = 'round';
    const line = 2.6 / w, back = (d) => { k.moveTo(0, 0.78 + d); k.bezierCurveTo(0.26, 0.74 + d, 0.34, 0.2 + d * 0.8, 0.66 - d * 0.3, 0.16 + d * 0.7); };
    k.beginPath(); back(0);
    k.bezierCurveTo(0.84, 0.13, 0.95, 0.26, 0.9, 0.48); k.bezierCurveTo(0.84, 0.36, 0.73, 0.38, 0.72, 0.52); k.bezierCurveTo(0.71, 0.68, 0.85, 0.78, 1, 0.78);
    k.lineTo(1, 1); k.lineTo(0, 1); k.closePath();
    k.fillStyle = '#175a72'; k.fill();
    k.save(); k.clip();
    for (const [d, colour, wide] of [[0.1, '#2fb7b0', 0.05], [0.2, '#8fe0d2', 0.03], [0.29, '#2d8f9a', 0.05], [0.4, '#2fb7b0', 0.03]]) { k.beginPath(); back(d); k.lineTo(0.73, 0.5 + d); k.lineWidth = wide; k.strokeStyle = colour; k.stroke(); }
    k.restore();
    k.lineWidth = line; k.strokeStyle = INK; k.stroke();
    // Foam along the lip, breaking into claws
    const foam = [[0.3, 0.42, 0.035], [0.37, 0.31, 0.045], [0.45, 0.23, 0.05], [0.54, 0.18, 0.055], [0.64, 0.15, 0.06], [0.74, 0.16, 0.065], [0.83, 0.21, 0.06], [0.89, 0.3, 0.055], [0.92, 0.4, 0.045], [0.9, 0.49, 0.032], [0.84, 0.38, 0.034], [0.8, 0.47, 0.026], [0.77, 0.33, 0.034], [0.72, 0.43, 0.024], [0.96, 0.52, 0.018], [0.86, 0.57, 0.018], [0.97, 0.26, 0.018], [0.56, 0.07, 0.016], [0.77, 0.05, 0.02], [0.4, 0.17, 0.016]];
    for (const [grow, colour] of [[line * 1.1, INK], [0, PAPER]]) for (const [x, y, r] of foam) { k.beginPath(); k.ellipse(x, y, r + grow, (r + grow) * w / h, 0, 0, 7); k.fillStyle = colour; k.fill(); }
    k.strokeStyle = '#8fc9c4'; k.lineWidth = line * 0.6;
    for (const [x, y, r] of foam.slice(2, 9)) { k.beginPath(); k.ellipse(x, y, r * 0.5, r * 0.5 * w / h, 0, 0.3, 2.6); k.stroke(); }
    return t;
  }

  /** The cell under a point, or null. */
  function pick(px, py) {
    const col = Math.floor((px - left) / cell.w), r = Math.floor((py - top) / cell.h);
    return col >= 0 && col < COLS && r >= 0 && r < ROWS ? { c: col, r } : null;
  }
  const near = (px, py, p, rx, ry) => Math.hypot((px - p.x) / rx, (py - p.y) / ry) < 1;
  const birdSpot = (b) => {
    const p = at(b.x, b.y + 0.45), ease = b.state === 'landing' ? 1 - Math.min(1, b.t / 1.2) : b.state === 'away' ? Math.min(1, b.t / 1.2) : 0;
    return { x: p.x + (b.state === 'away' ? 1 : -1) * ease * W * 0.6, y: p.y - ease * H * 0.45 };
  };
  const pickBird = (s, px, py) => s.birds.find((b) => b.state !== 'away' && near(px, py, birdSpot(b), cell.w * 0.6, cell.h * 0.75));
  const pickCustomer = (s, px, py) => s.folk.find((z) => { const p = at(z.x, z.y - 0.5); return z.kind === 'customer' && !z.tipped && near(px, py, p, cell.w * 0.6, cell.h * 0.85); });

  // ---- Reactions ------------------------------------------------------------
  function float(text, x, y, { colour = PAPER, size = 20, life = 1 } = {}) {
    c.font = `${size}px ${FONT}`;
    const half = Math.min((W - from) / 2, c.measureText(text).width / 2 + 8);
    floats.push({ text, x: Math.max(from + half, Math.min(W - half, x)), y, colour, size, life, age: 0 });
  }
  function burst(x, y, colours, n, power = 1, shape = '') {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 200 - bits.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (40 + Math.random() * 130) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a, r: 3 + Math.random() * 4, shape, colour: colours[i % colours.length], age: 0 });
    }
  }
  const hit = (weight, x, y, options) => { if (!quiet) impact.hit(weight, { at: { x, y }, ...options }); };
  function light(strength, colour) { if (quiet) return; const v = impact.flash(strength); if (v) { flash = v; flashColour = colour; } }
  const mark = (kind, life, more) => { if (marks.length < 40) marks.push({ kind, life, age: 0, ...more }); };
  /** A flower opens where someone was cured: bigger, then pink as the streak grows. */
  function cured(e) {
    const kind = ZOMBIES[e.z.type], p = at(e.z.x, e.z.y), hot = Math.min(1, e.streak / 40 || 0), y = p.y - cell.h * (kind.boss ? 1.1 : 0.7);
    const size = unit() * (kind.boss ? 1.9 : e.gilt ? 0.56 : 0.6 + hot * 0.26);
    if (marks.filter((m) => m.kind === 'bloom').length < 9) mark('bloom', kind.boss ? 0.95 : 0.4, { x: p.x, y, r: size, print: kind.boss || e.gilt ? 'gold' : hot >= 0.25 ? 'pink' : 'teal' });
    if (kind.boss) mark('bloom', 0.8, { x: p.x, y, r: size * 0.62, print: 'teal' });
    burst(p.x, y, [TEAL, PAPER, '#ffb3dc', GOLD], kind.boss ? 50 : 9 + Math.round(hot * 9), kind.boss ? 1.9 : 1 + hot * 0.4);
    if (kind.boss) {
      mark('seal', 1.5, { x: p.x, y: y - cell.h * 0.1, r: unit() * 0.95 });
      mark('enso', 0.7, { x: p.x, y, r: unit() * 2.4, inks: ['#2d8f9a', TEAL, PAPER] });
      hit(1, p.x, y); if (!quiet) impact.slow(0.9, 0.25);
    } else {
      if (floats.length < (e.gilt ? 3 : 5) && !e.tier) float(e.early ? 'Early cure!' : 'Cured!', p.x, p.y - cell.h * 1.35, { colour: e.early ? GOLD : TEAL, size: 18 + hot * 5 });
      hit(e.last ? 0.75 : e.tier ? 0.55 : 0.16 + hot * 0.13, p.x, y);
    }
    if (e.last) { shower(36); if (!quiet && !kind.boss) impact.slow(0.7, 0.35); }
    if (e.tier) { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].kind === 'title') marks.splice(i, 1); mark('title', H < 520 ? 1 : 1.35, { text: `${e.streak} in a row!`, tier: e.tier }); }
  }
  /** Blossom blown across the whole bed. */
  function shower(n) {
    n = Math.min(feel.calm ? n / 3 : n, 200 - bits.length);
    for (let i = 0; i < n; i++) bits.push({ x: left + Math.random() * cell.w * COLS, y: top - 20 + Math.random() * cell.h * ROWS * 0.6, vx: -50 + Math.random() * 100, vy: -70 * Math.random(), a: Math.random() * 6, r: 4 + Math.random() * 5, colour: i % 3 ? '#ffb3dc' : i % 2 ? PAPER : TEAL, age: -Math.random() * 0.4 });
  }
  function react(e, demo = false) {
    quiet = demo;
    const z = e.z && at(e.z.x, e.z.y), mid = e.herb?.id && at(e.herb.c, e.herb.r + 0.5);
    const head = z && z.y - cell.h * 1.35;
    switch (e.type) {
      case 'plant': burst(mid.x, mid.y + cell.h * 0.3, ['#4b3a52', '#7a5a4c', TEAL], 7, 0.6); break;
      case 'pull': burst(mid.x, mid.y, ['#7fc97a', '#4b3a52'], 8, 0.7); if (e.worth) float(`+${e.worth} spite`, mid.x, mid.y, { colour: '#d9a6ff', size: 17 }); break;
      case 'trample': burst(mid.x, mid.y, ['#7fc97a', '#4b3a52', PAPER], 12); if (e.worth) float(`He'll remember that. +${e.worth}`, mid.x, mid.y, { colour: '#d9a6ff', size: 16, life: 1.5 }); break;
      case 'throw': swings.set(e.herb.id, 1); break;
      case 'lash': swings.set(e.herb.id, 1.6); marks.push({ kind: 'lash', from: at(e.herb.c, e.herb.r + 0.3), to: { x: z.x, y: z.y - cell.h * 0.5 }, age: 0, life: 0.22 }); break;
      case 'breath': marks.push({ kind: 'ring', ...mid, r: cell.w * 1.5, colour: '#9be27e', age: 0, life: 0.5 }); break;
      case 'splat': { const p = at(e.x, e.y - 0.2); marks.push({ kind: 'ring', ...p, r: cell.w * HERBS.hurtle.splash, colour: '#ffe45c', age: 0, life: 0.45 }); burst(p.x, p.y, ['#ffe45c', '#fff8d8', TEAL], 14); hit(0.2, p.x, p.y); break; }
      case 'thyme': marks.push({ kind: 'ring', ...mid, r: cell.w * 1.8, colour: '#ffb3dc', age: 0, life: 0.8 }); burst(mid.x, mid.y, ['#ffb3dc', GOLD, PAPER], 20, 1.2); hit(0.5, mid.x, mid.y); mark('bloom', 0.7, { x: mid.x, y: mid.y, r: unit() * 1.9, print: 'pink' }); float('Thyme out!', mid.x, mid.y - cell.h * 0.5, { size: 26, colour: '#ffd0e8' }); break;
      case 'dose': hits.set(e.z.id, 1); break;
      case 'clonk': hits.set(e.z.id, 0.4); burst(z.x, head + 8, [GOLD], 2, 0.6); break;
      case 'hatOff': marks.push({ kind: 'hat', x: z.x, y: head, age: 0, life: 0.9 }); break;
      case 'cure':
        e.gilt = marks.some((m) => m.gilt && m.age < 0.1);
        if (wave > 0) washing.set(e.z.id, e); else cured(e);
        break;
      case 'sale':
        float(`+$${e.amount}`, z.x, fenceY() - 6, { colour: GOLD, size: 24 });
        if (Math.random() < 0.28 || ZOMBIES[e.z.type].boss) float(curedLine(e.z.type), z.x, fenceY() - cell.h * 0.55, { size: 15, life: 2.2 });
        break;
      case 'upsell': float(`Sunscreen too? +$${e.amount}`, z.x, head, { colour: GOLD, size: 16 }); break;
      case 'raid': {
        // Ink thrown across the print, and splintered palings
        const y = fenceY();
        hit(0.9, z.x, y);
        mark('slash', 0.75, { x: z.x, y });
        for (let i = 0; i < 5; i++) mark('blot', 0.9 + i * 0.08, { x: z.x + (i - 2) * cell.w * 0.42 + Math.random() * 14, y: y - cell.h * (0.1 + ((i * 3) % 4) * 0.22), r: unit() * (0.16 + ((i * 2) % 3) * 0.08), turn: i });
        burst(z.x, y, ['#8f8375', '#a59882', '#4b3b3f'], 20, 1.5, 'plank');
        float('Over the fence!', z.x, y - 20, { colour: '#ff9a82', size: 26, life: 1.4 });
        break;
      }
      case 'shoo': { const p = birdSpot(e.bird); burst(p.x, p.y, [PAPER, INK], 9); float('Shoo!', p.x, p.y - 30, { size: 19 }); break; }
      case 'stolen': { const p = birdSpot(e.bird); float(e.amount ? `Bin chicken took $${e.amount}` : 'Nothing to steal', p.x, p.y - 30, { colour: '#ff9a82', size: 18, life: 1.6 }); break; }
      case 'cone': { const p = at(e.c, e.r + 0.5); burst(p.x, p.y, ['#ff8a3c', PAPER], 6, 0.6); break; }
      case 'coneGone': { const p = at(e.c, e.r + 0.5); burst(p.x, p.y, ['#ff8a3c', PAPER], 10); break; }
      case 'golden': {
        // A gold brush circle, thrown over the bed in one stroke
        const x = left + (cell.w * COLS) / 2, y = top + cell.h * ROWS * 0.5;
        light(0.5, '255,232,160'); hit(0.8, x, y, { still: false });
        mark('enso', 0.95, { x, y, r: Math.min(cell.w * 2.9, cell.h * ROWS * 0.62), inks: ['#d99a2c', GOLD, '#ffe08a'], gilt: true });
        break;
      }
      case 'legend': wave = 1; light(0.5, '205,255,242'); break;
    }
  }

  // ---- Frame ------------------------------------------------------------------
  function sprite(name, x, y, tall, { flip = false, turn = 0, sx = 1, sy = 1, alpha = 1 } = {}) {
    const img = art[name];
    if (!img) return;
    const wide = (tall * img.width) / img.height;
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(flip ? -sx : sx, sy); c.globalAlpha = alpha;
    c.drawImage(img, -wide / 2, -tall, wide, tall);
    c.restore();
  }

  function draw(s, dt, { armed = null, demo = false } = {}) {
    if (!backdrop) return;
    clock += dt;
    flash = Math.max(0, flash - dt * 1.8);
    if (wave > 0) wave = Math.max(0, wave - dt / WAVE);
    // Whoever the wave has reached is better
    for (const [id, e] of washing) if (!wave || feel.calm || waveY() < at(0, e.z.y).y - cell.h * 0.2) { washing.delete(id); cured(e); }
    for (const map of [hits, swings]) for (const [id, v] of map) v - dt * 5 > 0 ? map.set(id, v - dt * 5) : map.delete(id);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    impact.camera(c, W, H);
    c.drawImage(backdrop, 0, 0, W, H);

    const open = colsOf(s);
    c.fillStyle = 'rgba(8,20,36,.62)';
    for (let col = 0; col < COLS; col++) if (!open.includes(col)) c.fillRect(left + col * cell.w, top, cell.w, cell.h * ROWS);
    if (armed && !demo) drawPlots(s, armed);
    if (s.water > 0.02) drawTide(s);
    if (s.sione?.left > 0) { c.fillStyle = `rgba(127,240,220,${0.14 + Math.sin(clock * 6) * 0.04})`; c.fillRect(left + s.sione.col * cell.w, top, cell.w, cell.h * ROWS); }

    drawFriends(s);
    // Back to front, a row at a time, so nobody walks through a bush.
    const things = [
      ...s.cells.filter(Boolean).map((h) => ({ y: h.r + 0.86, run: () => drawHerb(s, h) })),
      ...s.cones.map((k) => ({ y: k.r + 0.85, run: () => { const p = at(k.c, k.r + 0.85); shadow(p, 0.3); sprite('cone', p.x, p.y, cell.h * 0.72); } })),
      ...s.folk.map((z) => ({ y: z.y + 0.02, run: () => drawFolk(s, z) })),
    ].sort((a, b) => a.y - b.y);
    for (const t of things) t.run();
    if (s.sione?.left > 0) { const p = at(s.sione.col, ROWS - 0.05); shadow(p, 0.5); sprite('sione', p.x, p.y, cell.h * 1.35); }
    drawMist(s);
    drawShots(s);
    for (const b of s.birds) {
      const p = birdSpot(b);
      if (b.state === 'perched') sprite('ibis', p.x, p.y + cell.h * 0.3, cell.h * 0.95, { turn: Math.sin(clock * 5) * 0.04 });
      else sprite('ibis-fly', p.x, p.y + cell.h * 0.3, cell.h * 0.75, { sy: 1 + Math.sin(clock * 14) * 0.12 });
    }
    if (wave > 0) drawWave();
    drawFence(s);
    drawMarks(dt);
    drawBits(dt);
    c.restore();
    if (flash && !feel.calm) { c.fillStyle = `rgba(${flashColour},${flash * 0.7})`; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
  }

  function shadow(p, size) { c.fillStyle = 'rgba(4,10,22,.45)'; c.beginPath(); c.ellipse(p.x, p.y - 1, cell.w * size, cell.h * 0.09, 0, 0, 7); c.fill(); }

  function drawPlots(s, armed) {
    for (const col of colsOf(s)) for (let r = 0; r < ROWS; r++) {
      const x = left + col * cell.w, y = top + r * cell.h;
      const herb = cellAt(s, col, r);
      const ok = armed === 'pull' ? herb : armed === 'sione' ? true : !['taken', 'flooded'].includes(whyNot(s, armed, col, r)) || herb?.wild;
      if (!ok) continue;
      c.strokeStyle = 'rgba(127,240,220,.4)'; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.strokeRect(x + 4, y + 4, cell.w - 8, cell.h - 8); c.setLineDash([]);
      if (!HERBS[armed] || herb || armed === 'mint' || armed === 'thyme') continue;
      // A dot for every neighbour it would get along with here.
      const kinds = new Set([[0, -1], [1, 0], [0, 1], [-1, 0]].map(([a, b]) => cellAt(s, col + a, r + b)?.kind).filter((k) => k && k !== armed && k !== 'mint' && k !== 'thyme'));
      const n = Math.min(RULES.maxCompanions, kinds.size);
      for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x + cell.w / 2 + (i - (n - 1) / 2) * 13, y + cell.h / 2, 4.5, 0, 7); c.fillStyle = GOLD; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
    }
    if (cursor && colsOf(s).includes(cursor.c)) {
      c.fillStyle = armed === 'pull' ? 'rgba(226,84,58,.35)' : 'rgba(127,240,220,.28)';
      if (armed === 'sione') c.fillRect(left + cursor.c * cell.w, top, cell.w, cell.h * ROWS);
      else {
        c.fillRect(left + cursor.c * cell.w, top + cursor.r * cell.h, cell.w, cell.h);
        if (HERBS[armed] && !cellAt(s, cursor.c, cursor.r)) { const p = at(cursor.c, cursor.r + 0.86); sprite(`herb-${armed}`, p.x, p.y, cell.h * TALL[armed], { alpha: 0.55 }); }
      }
    }
  }

  function drawTide(s) {
    const y = top + s.water * cell.h + (feel.calm ? 0 : Math.sin(clock * 1.3) * 3);
    c.save();
    c.globalAlpha = 0.78;
    c.beginPath(); c.moveTo(0, top - 6);
    c.lineTo(0, y);
    const bump = cell.w * 0.34, n = Math.ceil(W / bump), off = feel.calm ? 0 : Math.sin(clock * 0.7) * 6;
    for (let i = 0; i < n + 1; i++) c.quadraticCurveTo(off + (i + 0.5) * bump, y + 13, off + (i + 1) * bump, y);
    c.lineTo(W + 40, top - 6); c.closePath();
    c.fillStyle = scales ?? '#1d5f78'; c.fill();
    c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = PAPER; c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
    c.restore();
  }

  /** A knotted cord between herbs that help each other. */
  function drawFriends(s) {
    for (const h of s.cells) {
      if (!h?.friends) continue;
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const o = cellAt(s, h.c + dc, h.r + dr);
        if (!o?.friends || o.kind === h.kind) continue;
        const a = at(h.c, h.r + 0.84), b = at(o.c, o.r + 0.84);
        c.lineCap = 'round';
        for (const [w, colour] of [[6, INK], [3, GOLD]]) { c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + (dc ? 7 : 0), b.x, b.y); c.lineWidth = w; c.strokeStyle = colour; c.stroke(); }
      }
    }
  }

  /** A wilted copy of a herb's painting. Made once each: filtering a painting
   *  afresh every frame is far too slow for a full bed on a phone. */
  function wilted(name, look, filter) {
    const key = `${name} ${look}`;
    if (!art[key] && art[name]) {
      const copy = document.createElement('canvas');
      copy.width = art[name].width; copy.height = art[name].height;
      const k = copy.getContext('2d');
      k.filter = filter; k.drawImage(art[name], 0, 0);
      art[key] = copy;
    }
    return key;
  }

  function drawHerb(s, h) {
    const kind = HERBS[h.kind], p = at(h.c, h.r + 0.86);
    const grown = Math.min(1, 0.45 + h.age * 1.4), swing = swings.get(h.id) ?? 0, off = !working(s, h);
    shadow(p, 0.34);
    c.save();
    let name = `herb-${h.kind}`;
    if (off) name = wilted(name, 'off', 'grayscale(.8) brightness(.75)'); else if (h.dry) name = wilted(name, 'dry', 'sepia(.7) brightness(.95)');
    const sway = feel.calm ? 0 : Math.sin(clock * 1.7 + h.id) * 0.025;
    sprite(name, p.x, p.y, cell.h * TALL[h.kind] * grown * (h.wild ? 0.88 : 1), {
      turn: sway + (h.kind === 'teatree' ? swing * 0.22 : 0) + (1 - h.health / kind.health) * 0.16,
      sx: 1 + swing * 0.05, sy: 1 - swing * 0.09 + (kind.fuse ? Math.sin(h.age * 30) * 0.05 : 0),
    });
    c.restore();
    if (h.health < kind.health * 0.97) meter(p.x, p.y + 1, cell.w * 0.52, h.health / kind.health, '#8fdc7a');
    if (off && s.motion?.state === 'carried' && s.motion.herb === h.kind) {
      c.save(); c.translate(p.x, p.y - cell.h * 0.42); c.rotate(-0.12);
      c.fillStyle = PAPER; c.strokeStyle = INK; c.lineWidth = 2; c.fillRect(-cell.w * 0.34, -10, cell.w * 0.68, 20); c.strokeRect(-cell.w * 0.34, -10, cell.w * 0.68, 20);
      c.fillStyle = '#b3321c'; c.font = `${Math.min(14, cell.w * 0.18)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BANNED', 0, 1); c.restore();
    }
  }
  function meter(x, y, w, share, colour) {
    c.fillStyle = INK; c.fillRect(x - w / 2 - 2, y - 2, w + 4, 8);
    c.fillStyle = colour; c.fillRect(x - w / 2, y, w * Math.max(0, share), 4);
  }

  function drawFolk(s, z) {
    const kind = ZOMBIES[z.type], cured = z.kind === 'customer' && !washing.has(z.id), p = at(z.x, z.y), who = WHO[z.type];
    const far = Math.max(0, Math.min(1, -z.y)); // smaller and fainter while still out on the mud
    const tall = cell.h * (1 - far * 0.35) * (kind.boss ? 2.3 : 1.36 * kind.size), hit = feel.calm ? 0 : hits.get(z.id) ?? 0;
    const still = !cured && (z.held > 0 || (s.sione?.left > 0 && s.sione.col === z.x && !kind.boss));
    const t = still ? 0 : clock * (cured ? 11 : 3.4 + kind.speed * 25) + z.phase;
    const wet = z.wading && !cured;
    if (!wet) shadow(p, kind.boss ? 1.1 : 0.3);
    c.save();
    if (wet) { c.beginPath(); c.rect(0, 0, W, p.y - cell.h * 0.12); c.clip(); }
    const name = cured ? `cured-${who}` : z.type === 'tradie' && z.hat <= 0 && art['zombie-tradie-bare'] ? 'zombie-tradie-bare' : `zombie-${who}`;
    const shift = z.eating ? Math.sin(clock * 12) * 2 : 0;
    sprite(name, p.x + shift + (z.row - 0.5) * cell.w * (kind.boss ? 0 : 0.14), p.y - Math.abs(Math.sin(t)) * (cured ? 6 : 3), tall, {
      turn: Math.sin(t) * (cured ? 0.04 : kind.boss ? 0.025 : 0.075), sx: 1 + hit * 0.09, sy: 1 - hit * 0.08, flip: z.row > 0.5 && !kind.boss, alpha: 1 - far * 0.55,
    });
    c.restore();
    if (wet) { c.strokeStyle = PAPER; c.lineWidth = 2.5; c.beginPath(); c.ellipse(p.x, p.y - cell.h * 0.12, cell.w * 0.3 + Math.sin(clock * 3 + z.phase) * 3, 4, 0, 0, 7); c.stroke(); }
    const head = p.y - tall - 7;
    if (cured) {
      if (!z.tipped && !kind.joins) coin(p.x, head - 2 + Math.sin(clock * 9) * 3, Math.max(8, cell.w * 0.13));
      return;
    }
    const w = cell.w * (kind.boss ? 1.6 : 0.54);
    if (washing.has(z.id)) return;
    if (z.doses < z.maxDoses || kind.boss) meter(p.x, head, w, z.doses / z.maxDoses, RED);
    if (z.hat > 0 && z.hat < z.maxHat) meter(p.x, head - 8, w, z.hat / z.maxHat, GOLD);
    if (still) { c.fillStyle = '#ffd0e8'; c.font = `${cell.w * 0.3}px ${FONT}`; c.textAlign = 'center'; c.fillText('…', p.x, head - 2); }
  }
  function coin(x, y, r) {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = GOLD; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6); // a square hole, like an old coin
  }

  function drawMist(s) {
    for (const h of s.cells) {
      if (h?.kind !== 'chamomild' || !working(s, h)) continue;
      const p = at(h.c, h.r + 0.25);
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const drift = feel.calm ? 0 : Math.sin(clock * 0.6 + i * 1.7 + h.id) * cell.w * 0.16;
        const y = p.y - cell.h * 0.95 + i * cell.h * 0.62;
        for (const [w, colour] of [[13, 'rgba(190,240,225,.17)'], [5, 'rgba(230,250,240,.24)']]) {
          c.beginPath(); c.moveTo(p.x - cell.w * 1.25 + drift, y);
          c.bezierCurveTo(p.x - cell.w * 0.5 + drift, y - 16, p.x + cell.w * 0.4 + drift, y + 18, p.x + cell.w * 1.25 + drift, y - 3);
          c.lineWidth = w; c.strokeStyle = colour; c.stroke();
        }
      }
      c.restore();
    }
  }
  function drawShots(s) {
    for (const p of s.petals) {
      const q = at(p.c, p.y);
      c.strokeStyle = 'rgba(127,240,220,.6)'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(q.x, q.y + 5); c.quadraticCurveTo(q.x + Math.sin(clock * 14 + p.id) * 7, q.y + 16, q.x, q.y + 27); c.stroke();
      c.save(); c.translate(q.x, q.y); c.rotate(Math.sin(clock * 9 + p.id) * 0.5);
      c.beginPath(); c.moveTo(0, -11); c.quadraticCurveTo(10, -1, 0, 9); c.quadraticCurveTo(-10, -1, 0, -11); c.fillStyle = '#fffaf0'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
      c.restore();
    }
    for (const l of s.lemons) {
      const t = Math.min(1, l.t / l.flight), a = at(l.fromC, l.fromY - 0.5), b = at(l.x, l.y - 0.2);
      sprite('lemon', a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * cell.h * 1.7 + 12, cell.h * 0.42, { turn: t * 7 });
    }
  }

  function drawFence(s) {
    const tall = Math.min(46, cell.h * 0.62), y = fenceY() + tall * 0.55, n = s.maxPalings * 3, wide = (cell.w * COLS) / n;
    // Every paling lost leaves a gap three boards wide.
    const lost = new Set();
    for (let i = 0; i < s.maxPalings - s.palings; i++) { const g = (i * 2 + 1) % s.maxPalings; for (let k = 0; k < 3; k++) lost.add(((lost.has(g * 3) ? g + 1 : g) % s.maxPalings) * 3 + k); }
    c.lineWidth = 2.5; c.strokeStyle = INK;
    c.fillStyle = '#4f4a52';
    for (const dy of [-tall * 0.55, -tall * 0.12]) { c.fillRect(left - 6, y + dy, cell.w * COLS + 12, 6); c.strokeRect(left - 6, y + dy, cell.w * COLS + 12, 6); }
    for (let i = 0; i < n; i++) {
      const x = left + i * wide + 1.5, w = wide - 3, up = tall * (0.92 + ((i * 37) % 10) * 0.013);
      if (lost.has(i)) { c.fillStyle = '#4b3b3f'; c.fillRect(x, y - tall * 0.1, w, tall * 0.24); c.strokeRect(x, y - tall * 0.1, w, tall * 0.24); continue; }
      c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x, y - up + 5); c.lineTo(x + w / 2, y - up - 3); c.lineTo(x + w, y - up + 5); c.lineTo(x + w, y + 6); c.closePath();
      c.fillStyle = i % 3 ? '#8f8375' : '#a59882'; c.fill(); c.stroke();
      c.strokeStyle = 'rgba(11,26,43,.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + w * 0.4, y - up + 8); c.quadraticCurveTo(x + w * 0.65, y - up * 0.5, x + w * 0.4, y + 3); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.5;
    }
    // He watches over the fence, from the hips up.
    const hero = `hero-${look}`;
    if (!art[hero]) return;
    const height = Math.min((trayTop - y) * 2.6, 300);
    c.save(); c.beginPath(); c.rect(0, 0, W, trayTop); c.clip();
    sprite(hero, left + cell.w * 1.02, trayTop + height * 0.5, height, { turn: feel.calm ? 0 : Math.sin(clock * 1.4) * 0.008 });
    c.restore();
  }

  // ---- Maximum Daily Dose: a great wave of medicine ---------------------------
  const waveY = () => { const from = fenceY() + cell.h * 0.8; return from + (top - cell.h * 1.6 - from) * (1 - wave); };
  function drawWave() {
    const y = waveY(), end = fenceY() + 14, h = cell.h * 1.7, w = unit() * 1.7;
    c.save();
    if (feel.calm) { // it only washes through
      c.globalAlpha = Math.sin(wave * Math.PI) * 0.6; c.fillStyle = scales; c.fillRect(from, top, W - from, end - top); c.restore(); return;
    }
    c.beginPath(); c.rect(from, 0, W - from, end); c.clip();
    c.globalAlpha = Math.min(1, wave * 4);
    // Behind it the water thins out into lines of foam
    const tail = y + cell.h * 3.1;
    c.beginPath(); c.moveTo(from, y);
    const bump = cell.w * 0.42, n = Math.ceil((W - from) / bump) + 1;
    c.lineTo(from, tail);
    for (let i = 0; i < n; i++) c.quadraticCurveTo(from + (i + 0.5) * bump, tail + 20, from + (i + 1) * bump, tail);
    c.lineTo(W, y); c.closePath(); c.fillStyle = scales; c.fill();
    c.lineWidth = 7; c.strokeStyle = PAPER; c.stroke(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    for (const [dy, dx, grow] of [[-0.35, 0.5, 1], [0.12, 0, 1.12]]) {
      const tw = w * grow, slide = (wave * cell.w * 1.4 * (dx ? -1 : 1)) % tw;
      for (let x = from - tw * (1 + dx) + slide; x < W; x += tw) c.drawImage(crest, x, y + dy * cell.h - h * grow * 0.75, tw + 0.7, h * grow);
    }
    c.restore();
    if (bits.length < 170) for (let i = 0; i < 3; i++) bits.push({ x: from + Math.random() * (W - from), y: y - h * 0.5, vx: -60 + Math.random() * 160, vy: -90 - Math.random() * 120, a: 0, r: 2.5 + Math.random() * 4, shape: 'drop', colour: i ? PAPER : TEAL, age: 0.1 });
  }

  function drawMarks(dt) {
    for (const m of marks) {
      m.age += dt;
      const t = m.age / m.life;
      if (t >= 1) continue;
      if (PRINTED[m.kind]) { c.save(); PRINTED[m.kind](m, t); c.restore(); continue; }
      c.save(); c.globalAlpha = 1 - t; c.lineCap = 'round';
      if (m.kind === 'ring') for (const [w, k] of [[6, 1], [3, 0.72]]) { c.beginPath(); c.ellipse(m.x, m.y, m.r * k * (0.35 + t * 0.65), m.r * k * (0.35 + t * 0.65) * (cell.h / cell.w), 0, 0, 7); c.lineWidth = w; c.strokeStyle = m.colour; c.stroke(); }
      if (m.kind === 'lash') for (const [w, colour] of [[9, INK], [5, '#a9d98a']]) { c.beginPath(); c.moveTo(m.from.x, m.from.y); c.quadraticCurveTo(m.from.x + cell.w * 0.7, (m.from.y + m.to.y) / 2, m.to.x, m.to.y); c.lineWidth = w; c.strokeStyle = colour; c.stroke(); }
      if (m.kind === 'hat') { c.translate(m.x + t * 40, m.y - Math.sin(t * 3) * 50); c.rotate(t * 8); c.beginPath(); c.arc(0, 0, cell.w * 0.2, Math.PI, 0); c.closePath(); c.fillStyle = GOLD; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillRect(-cell.w * 0.27, -2, cell.w * 0.54, 5); }
      c.restore();
    }
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].age >= marks[i].life) marks.splice(i, 1);
  }
  // Marks made with a carved block or a loaded brush. Each is one picture, placed.
  const opens = (t) => (feel.calm ? 1 : 1 - (1 - t) ** 3);
  const PRINTED = {
    bloom(m, t) {
      const r = m.r * (0.3 + opens(Math.min(1, t * 1.5)) * 0.75);
      c.globalAlpha = Math.min(1, (1 - t) * 2.4) * (feel.calm ? 0.6 : 0.95);
      c.drawImage(PRINTS[m.print], m.x - r, m.y - r, r * 2, r * 2);
    },
    enso(m, t) {
      const r = m.r * (0.5 + opens(Math.min(1, t * 1.6)) * 0.4), round = feel.calm ? 1 : opens(Math.min(1, t * 2.2));
      c.translate(m.x, m.y); c.rotate(-0.6 + (feel.calm ? 0 : opens(t) * 1.2)); c.globalAlpha = Math.min(1, (1 - t) * 2) * (feel.calm ? 0.5 : 0.95);
      // Bristles: each strand of the brush runs dry somewhere different
      for (let i = 0; i < 9; i++) {
        const edge = Math.abs(i - 4) / 4;
        c.beginPath(); c.arc(((i * 5) % 3) - 1, ((i * 7) % 4) - 2, r * (0.91 + i * 0.0225), 0.1 + ((i * 3) % 5) * 0.03, 0.2 + (5.1 + ((i * 7) % 5) * 0.14 - edge * 0.5) * round);
        c.lineWidth = r * (i % 4 === 1 ? 0.013 : 0.026); c.strokeStyle = m.inks[i % 3]; c.stroke();
      }
    },
    seal(m, t) {
      const r = m.r * (feel.calm ? 1 : 1 + Math.max(0, 1 - t * 9) * 1.6);
      c.translate(Math.max(from + r, Math.min(W - r, m.x)), m.y); c.rotate(-0.1); c.globalAlpha = Math.min(1, t * 14, (1 - t) * 3);
      c.drawImage(PRINTS.seal, -r, -r, r * 2, r * 2);
    },
    blot(m, t) {
      const r = m.r * (feel.calm ? 1 : 0.7 + Math.min(1, t * 6) * 0.5);
      c.translate(m.x, m.y + (feel.calm ? 0 : t * 10)); c.rotate(m.turn); c.globalAlpha = Math.min(1, (1 - t) * 2) * 0.85;
      c.drawImage(PRINTS.blot, -r, -r, r * 2, r * 2);
    },
    slash(m, t) {
      const wide = cell.w * COLS * 1.04, high = cell.h * 0.75, show = feel.calm ? 1 : Math.min(1, t * 6);
      c.translate(left + (cell.w * COLS) / 2, m.y); c.rotate(-0.035); c.globalAlpha = Math.min(1, (1 - t) * 2) * 0.85;
      c.drawImage(PRINTS.slash, 0, 0, 600 * show, 100, -wide / 2, -high / 2, wide * show, high);
    },
    /** A streak, written over the water where nobody is standing. */
    title(m, t) {
      const mid = left + (cell.w * COLS) / 2, wide = Math.min(W - from - 12, cell.w * COLS * (0.8 + Math.min(4, m.tier) * 0.05)), high = Math.min(62, wide * 0.15) + m.tier * 2;
      const show = feel.calm ? 1 : Math.min(1, m.age * 7);
      c.translate(mid, Math.max(top - high * 0.42, H < 520 ? 96 : 104)); c.globalAlpha = Math.min(1, (1 - t) * 4, feel.calm ? t * 6 : 1);
      c.drawImage(PRINTS.stroke, 0, 0, 600 * show, 100, -wide / 2, -high / 2, wide * show, high);
      if (show < 0.6) return;
      const pop = feel.calm ? 1 : 1 + Math.max(0, 0.34 - m.age) * 1.6;
      c.scale(pop, pop); c.rotate(-0.02); c.font = `${high * 0.6}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = GOLD; c.fillText(m.text, 0, 1);
      for (const side of [-1, 1]) c.drawImage(PRINTS.pink, side * wide * 0.37 - high * 0.42, -high * 0.42, high * 0.84, high * 0.84);
    },
  };

  function drawBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt;
      if (b.age < 0) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.vy += (b.shape ? 420 : 210) * dt;
      if (b.age > 0.8) { bits.splice(i, 1); continue; }
      c.globalAlpha = 1 - b.age / 0.8; c.fillStyle = b.colour;
      c.beginPath();
      if (b.shape === 'plank') { const a = b.a + b.age * 7, x = Math.cos(a) * b.r * 2.4, y = Math.sin(a) * b.r * 2.4; c.moveTo(b.x - x, b.y - y); c.lineTo(b.x + x, b.y + y); c.lineWidth = b.r * 1.1; c.strokeStyle = b.colour; c.stroke(); continue; }
      if (b.shape) c.arc(b.x, b.y, b.r, 0, 7); else c.ellipse(b.x, b.y, b.r, b.r * 0.55, b.a + b.age * 6, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  function drawFloats(dt) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.age += dt; f.y -= 26 * dt;
      if (f.age > f.life) { floats.splice(i, 1); continue; }
      c.globalAlpha = Math.min(1, (f.life - f.age) * 4);
      c.font = `${f.size}px ${FONT}`; c.lineWidth = 5; c.strokeStyle = INK; c.strokeText(f.text, f.x, f.y); c.fillStyle = f.colour; c.fillText(f.text, f.x, f.y);
    }
    c.globalAlpha = 1;
  }

  return {
    resize, draw, react, pick, pickBird, pickCustomer,
    get cursor() { return cursor; },
    set cursor(v) { cursor = v; },
    set look(n) { if (n !== look) { look = n; load(`hero-${n}`); } },
    clear() { bits.length = floats.length = marks.length = 0; hits.clear(); swings.clear(); washing.clear(); wave = flash = 0; },
    /** Where a cell is on the screen, for the browser test. */
    spot: (col, r) => at(col, r + 0.5),
    get board() { return { left, top, right: left + cell.w * COLS, bottom: fenceY(), yard: trayTop, cell }; },
  };
}

const WAVE = 1.05; // seconds for the great wave to cross the garden

/** The carved blocks: flowers, brush strokes, ink and the red
 *  seal. Cut once, so stamping one costs a single drawImage. */
function prints() {
  const cut = (w, h, make) => { const t = document.createElement('canvas'); t.width = w; t.height = h; make(t.getContext('2d')); return t; };
  // A steady stand-in for chance, so the brush looks the same every visit
  const rough = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
  const flower = (fill, vein) => cut(240, 240, (k) => {
    k.translate(120, 120); k.lineJoin = 'round';
    for (let i = 0; i < 5; i++) {
      k.beginPath(); k.moveTo(0, -30); k.bezierCurveTo(-52, -52, -58, -108, -16, -113); k.lineTo(0, -98); k.lineTo(16, -113); k.bezierCurveTo(58, -108, 52, -52, 0, -30);
      k.fillStyle = fill; k.fill(); k.lineWidth = 6; k.strokeStyle = INK; k.stroke();
      k.lineWidth = 3; k.strokeStyle = vein; for (const x of [-15, 0, 15]) { k.beginPath(); k.moveTo(x * 0.3, -46); k.lineTo(x, -80 + Math.abs(x) * 0.4); k.stroke(); }
      k.rotate((Math.PI * 2) / 5);
    }
  });
  const brush = (colours) => cut(600, 100, (k) => {
    k.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const y = 9 + i * 2.8, edge = Math.abs(i - 15) / 15;
      k.beginPath(); k.moveTo(12 + edge * 26 + rough(i) * 16, y + 3); k.quadraticCurveTo(300, y - 5, 588 - edge * 34 - rough(i + 5) * 54, y + rough(i + 8) * 5);
      k.lineWidth = 3 + rough(i + 20) * 2.4; k.strokeStyle = colours[i % colours.length]; k.stroke();
    }
  });
  let seal = null;
  return {
    teal: flower('#7ff0dc', '#1d8f92'), pink: flower('#ffb3dc', '#b8568c'), gold: flower(GOLD, '#a8641c'),
    stroke: brush([INK, INK, '#0f2438']), slash: brush(['#b3321c', '#8f2414', RED]),
    blot: cut(160, 160, (k) => {
      k.translate(80, 80); k.fillStyle = INK; k.beginPath();
      for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.283, r = 40 + rough(i) * 12 + (i % 7 === 3 ? 24 : 0); k.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      k.fill(); for (let i = 0; i < 6; i++) { k.beginPath(); k.arc(Math.cos(i * 2.4) * 68, Math.sin(i * 2.4) * 66, 3 + rough(i) * 6, 0, 7); k.fill(); }
    }),
    // Cut when it is first needed, as the lettering has to have loaded
    get seal() { return seal ??= cut(260, 260, (k) => {
      k.fillStyle = '#c23a22'; k.beginPath(); k.roundRect(8, 58, 244, 144, 20); k.fill();
      k.strokeStyle = PAPER; k.lineWidth = 5; k.beginPath(); k.roundRect(20, 70, 220, 120, 12); k.stroke();
      k.fillStyle = PAPER; k.font = `56px ${FONT}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('CURED', 130, 133, 196);
      // Worn patches, where the ink didn't take
      k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 46; i++) { k.beginPath(); k.arc(rough(i) * 260, 50 + rough(i + 60) * 160, 0.8 + rough(i + 30) * 2.2, 0, 7); k.fill(); }
    }); },
  };
}
