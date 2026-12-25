// Draws the garden on a canvas as a woodblock print, and turns a point on the
// screen into a place in the bed. The paintings are in assets/garden.
import { ZOMBIES } from '../../shared/zombies.js';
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
export function createView(canvas, { calm = false, look = 1, curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  const art = {};
  let repaint = 0;
  function load(name) {
    const img = new Image();
    img.onload = () => { art[name] = img; if (/^(sky|bed|herb-)/.test(name)) { clearTimeout(repaint); repaint = setTimeout(resize, 30); } };
    img.src = new URL(`../../../assets/garden/${name}.webp`, import.meta.url);
  }
  for (const name of [...NAMES, `hero-${look}`]) load(name);
  let W = 0, H = 0, dpr = 1, clock = 0, shake = 0, flash = 0, backdrop = null, scales = null;
  let cell = { w: 0, h: 0 }, from = 0, left = 0, top = 0, trayTop = 0;
  let cursor = null; // where the finger, mouse or keyboard is
  const bits = [], floats = [], marks = [], hits = new Map(), swings = new Map();

  // ---- Where things are ---------------------------------------------------
  const at = (x, y) => ({ x: left + (x + 0.5) * cell.w, y: top + y * cell.h });
  const fenceY = () => top + ROWS * cell.h;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const tray = document.getElementById('tray').getBoundingClientRect();
    const beside = W > H && H < 520; // a phone on its side: the herbs stand to the left
    from = beside ? tray.width : 0;
    const room = W - from;
    trayTop = beside ? H : H - (tray.height || H * 0.2);
    const stage = Math.min(room, beside ? H * 1.5 : H * 0.62);
    const yard = beside ? 56 : Math.max(48, Math.min(104, H * 0.115));
    const sky = beside ? 62 : Math.max(96, H * 0.165);
    cell = { w: (stage * 0.96) / COLS, h: Math.min((trayTop - sky - yard) / ROWS, stage * 0.24) };
    left = from + (room - cell.w * COLS) / 2;
    top = trayTop - yard - cell.h * ROWS;
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr);
    paintBackdrop(b);
    scales = seigaiha();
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
  function burst(x, y, colours, n, power = 1) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (40 + Math.random() * 130) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a, r: 3 + Math.random() * 4, colour: colours[i % colours.length], age: 0 });
    }
  }
  function react(e) {
    const z = e.z && at(e.z.x, e.z.y), mid = e.herb?.id && at(e.herb.c, e.herb.r + 0.5);
    const head = z && z.y - cell.h * 1.35;
    switch (e.type) {
      case 'plant': burst(mid.x, mid.y + cell.h * 0.3, ['#4b3a52', '#7a5a4c', TEAL], 7, 0.6); break;
      case 'pull': burst(mid.x, mid.y, ['#7fc97a', '#4b3a52'], 8, 0.7); if (e.worth) float(`+${e.worth} spite`, mid.x, mid.y, { colour: '#d9a6ff', size: 17 }); break;
      case 'trample': burst(mid.x, mid.y, ['#7fc97a', '#4b3a52', PAPER], 12); if (e.worth) float(`He'll remember that. +${e.worth}`, mid.x, mid.y, { colour: '#d9a6ff', size: 16, life: 1.5 }); break;
      case 'throw': swings.set(e.herb.id, 1); break;
      case 'lash': swings.set(e.herb.id, 1.6); marks.push({ kind: 'lash', from: at(e.herb.c, e.herb.r + 0.3), to: { x: z.x, y: z.y - cell.h * 0.5 }, age: 0, life: 0.22 }); break;
      case 'breath': marks.push({ kind: 'ring', ...mid, r: cell.w * 1.5, colour: '#9be27e', age: 0, life: 0.5 }); break;
      case 'splat': { const p = at(e.x, e.y - 0.2); marks.push({ kind: 'ring', ...p, r: cell.w * HERBS.hurtle.splash, colour: '#ffe45c', age: 0, life: 0.45 }); burst(p.x, p.y, ['#ffe45c', '#fff8d8', TEAL], 14); break; }
      case 'thyme': marks.push({ kind: 'ring', ...mid, r: cell.w * 1.8, colour: '#ffb3dc', age: 0, life: 0.8 }); burst(mid.x, mid.y, ['#ffb3dc', GOLD, PAPER], 20, 1.2); float('Thyme out!', mid.x, mid.y - cell.h * 0.5, { size: 26, colour: '#ffd0e8' }); break;
      case 'dose': hits.set(e.z.id, 1); break;
      case 'clonk': hits.set(e.z.id, 0.4); burst(z.x, head + 8, [GOLD], 2, 0.6); break;
      case 'hatOff': marks.push({ kind: 'hat', x: z.x, y: head, age: 0, life: 0.9 }); break;
      case 'cure':
        burst(z.x, z.y - cell.h * 0.6, [TEAL, PAPER, '#ffb3dc', GOLD], 14);
        float(e.early ? 'Early cure!' : 'Cured!', z.x, head, { colour: e.early ? GOLD : TEAL, size: 18 });
        break;
      case 'sale':
        float(`+$${e.amount}`, z.x, fenceY() - 6, { colour: GOLD, size: 24 });
        if (Math.random() < 0.28 || ZOMBIES[e.z.type].boss) float(curedLine(e.z.type), z.x, fenceY() - cell.h * 0.55, { size: 15, life: 2.2 });
        break;
      case 'upsell': float(`Sunscreen too? +$${e.amount}`, z.x, head, { colour: GOLD, size: 16 }); break;
      case 'raid': shake = 1; float('Over the fence!', z.x, fenceY() - 20, { colour: '#ff9a82', size: 24, life: 1.4 }); burst(z.x, fenceY(), ['#8a6a4c', '#c9a26e', RED], 18, 1.2); break;
      case 'shoo': { const p = birdSpot(e.bird); burst(p.x, p.y, [PAPER, INK], 9); float('Shoo!', p.x, p.y - 30, { size: 19 }); break; }
      case 'stolen': { const p = birdSpot(e.bird); float(e.amount ? `Bin chicken took $${e.amount}` : 'Nothing to steal', p.x, p.y - 30, { colour: '#ff9a82', size: 18, life: 1.6 }); break; }
      case 'cone': { const p = at(e.c, e.r + 0.5); burst(p.x, p.y, ['#ff8a3c', PAPER], 6, 0.6); break; }
      case 'coneGone': { const p = at(e.c, e.r + 0.5); burst(p.x, p.y, ['#ff8a3c', PAPER], 10); break; }
      case 'golden': flash = 1; shake = 1; break;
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
    shake = Math.max(0, shake - dt * 2.6); flash = Math.max(0, flash - dt * 1.6);
    for (const map of [hits, swings]) for (const [id, v] of map) v - dt * 5 > 0 ? map.set(id, v - dt * 5) : map.delete(id);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.drawImage(backdrop, 0, 0, W, H);
    c.save();
    if (shake && !calm) c.translate(Math.sin(clock * 71) * shake * 5, Math.cos(clock * 57) * shake * 4);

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
    drawFence(s);
    drawMarks(dt);
    drawBits(dt);
    c.restore();
    if (flash && !calm) { c.fillStyle = `rgba(255,232,160,${flash * 0.55})`; c.fillRect(0, 0, W, H); }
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
    const y = top + s.water * cell.h + (calm ? 0 : Math.sin(clock * 1.3) * 3);
    c.save();
    c.globalAlpha = 0.78;
    c.beginPath(); c.moveTo(0, top - 6);
    c.lineTo(0, y);
    const bump = cell.w * 0.34, n = Math.ceil(W / bump), off = calm ? 0 : Math.sin(clock * 0.7) * 6;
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
    const sway = calm ? 0 : Math.sin(clock * 1.7 + h.id) * 0.025;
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
    const kind = ZOMBIES[z.type], cured = z.kind === 'customer', p = at(z.x, z.y), who = WHO[z.type];
    const far = Math.max(0, Math.min(1, -z.y)); // smaller and fainter while still out on the mud
    const tall = cell.h * (1 - far * 0.35) * (kind.boss ? 2.3 : 1.36 * kind.size), hit = calm ? 0 : hits.get(z.id) ?? 0;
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
        const drift = calm ? 0 : Math.sin(clock * 0.6 + i * 1.7 + h.id) * cell.w * 0.16;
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
    sprite(hero, left + cell.w * 1.02, trayTop + height * 0.5, height, { turn: calm ? 0 : Math.sin(clock * 1.4) * 0.008 });
    c.restore();
  }

  function drawMarks(dt) {
    for (const m of marks) {
      m.age += dt;
      const t = m.age / m.life;
      if (t >= 1) continue;
      c.save(); c.globalAlpha = 1 - t; c.lineCap = 'round';
      if (m.kind === 'ring') for (const [w, k] of [[6, 1], [3, 0.72]]) { c.beginPath(); c.ellipse(m.x, m.y, m.r * k * (0.35 + t * 0.65), m.r * k * (0.35 + t * 0.65) * (cell.h / cell.w), 0, 0, 7); c.lineWidth = w; c.strokeStyle = m.colour; c.stroke(); }
      if (m.kind === 'lash') for (const [w, colour] of [[9, INK], [5, '#a9d98a']]) { c.beginPath(); c.moveTo(m.from.x, m.from.y); c.quadraticCurveTo(m.from.x + cell.w * 0.7, (m.from.y + m.to.y) / 2, m.to.x, m.to.y); c.lineWidth = w; c.strokeStyle = colour; c.stroke(); }
      if (m.kind === 'hat') { c.translate(m.x + t * 40, m.y - Math.sin(t * 3) * 50); c.rotate(t * 8); c.beginPath(); c.arc(0, 0, cell.w * 0.2, Math.PI, 0); c.closePath(); c.fillStyle = GOLD; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillRect(-cell.w * 0.27, -2, cell.w * 0.54, 5); }
      c.restore();
    }
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].age >= marks[i].life) marks.splice(i, 1);
  }
  function drawBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt;
      if (b.age > 0.8) { bits.splice(i, 1); continue; }
      c.globalAlpha = 1 - b.age / 0.8; c.fillStyle = b.colour;
      c.beginPath(); c.ellipse(b.x, b.y, b.r, b.r * 0.55, b.a + b.age * 6, 0, 7); c.fill();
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
    clear() { bits.length = floats.length = marks.length = 0; hits.clear(); swings.clear(); shake = flash = 0; },
    /** Where a cell is on the screen, for the browser test. */
    spot: (col, r) => at(col, r + 0.5),
    get board() { return { left, top, right: left + cell.w * COLS, bottom: fenceY(), yard: trayTop, cell }; },
  };
}
