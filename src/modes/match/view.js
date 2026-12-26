// Draws Bitter Pill as stained glass, and acts out the beats sim.js returns.
// The paintings are in assets/match.
import { feel, impact } from '../../shared/epic.js';
import { FOLK, MEDS, RULES, SHIFTS } from './config.js';
import { WAYS } from './sim.js';

const LEAD = '#150a26', GOLD = '#ffc933', TEAL = '#35e0d2', PAPER = '#fdf3dc';
const SHOUT = '"Grenze Gotisch", "Bangers", serif';
const GLOW = { nozombitol: '#35e6f0', calmadownadol: '#a154ff', factor5000: '#ffc62e', grrrglex: '#6fe81f', rigormortisnt: '#ff3f62' };
const WHO = { shuffler: 'bowls', jogger: 'gym', tradie: 'tradie', sunburnt: 'tourist', council: 'council', influencer: 'influencer', intern: 'fergus', founder: 'founder' };
/** The picture of someone, for the screens. */
export const portrait = (type, state = 'zombie') => `assets/match/${state}-${WHO[type]}.webp`;
const NAMES = [...MEDS, 'shufflease', 'undeadine', 'placebolol', 'bottle', 'cone', 'pestle', 'scene', ...Object.values(WHO).flatMap((w) => [`zombie-${w}`, `cured-${w}`])];
const POWER = { fizz: 'shufflease', splash: 'undeadine', sugar: 'placebolol' };
const CHAIN = ['', '', 'Fast acting!', 'Side effects!', 'Extra strength!', 'Consult a doctor!', 'Do not exceed the stated dose!'];
const HERO_BODY = { 1: 1, 2: 1, 3: 1, 4: 1.18 }; // look 4 has a halo above his head
// Where the steps are in the scene painting, as shares of its size.
const STAIR = { from: 0.235, to: 0.755, y0: 0.955, slope: -0.655, porch: 0.6, door: 0.935, hero: 0.862 };

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const out = (t) => 1 - (1 - t) ** 3;
const bounce = (t) => (t < 0.72 ? (t / 0.72) ** 2 : 1 - 0.07 * Math.sin(((t - 0.72) / 0.28) * Math.PI));

export function createView(canvas, { look = 1, curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  const art = {};
  let repaint = 0, heroLook = 0;
  const load = (name) => {
    const img = new Image();
    img.onload = () => { art[name] = /^(zombie|cured|hero)-/.test(name) ? backlit(img) : img; if (/^(scene|placebolol)$/.test(name)) { clearTimeout(repaint); repaint = setTimeout(resize, 30); } };
    img.src = new URL(`../../../assets/match/${name}.webp`, import.meta.url);
  };
  NAMES.forEach(load);
  setLook(look);
  function setLook(n) { if (n !== heroLook) { heroLook = n; load(`hero-${n}`); } }

  /** People get a rim of light, so they stand out from the painting. */
  function backlit(image) {
    const m = 9, o = document.createElement('canvas'), k = o.getContext('2d');
    o.width = image.width + m * 2; o.height = image.height + m; // feet stay on the bottom edge
    for (let i = 0; i < 20; i++) k.drawImage(image, m + Math.cos(i * 0.314) * 7, m + Math.sin(i * 0.314) * 7);
    k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff4c9'; k.fillRect(0, 0, o.width, o.height);
    k.globalCompositeOperation = 'source-over'; k.drawImage(image, m, m);
    return o;
  }

  let W = 0, H = 0, dpr = 1, clock = 0, tray = 86;
  let scene = { x: 0, y: 0, w: 1, h: 1 }, img = { x: 0, y: 0, w: 1, h: 1 }, wide = false;
  let cell = 50, left = 0, top = 0, cols = 7, rows = 7, open = [];
  let backdrop = null, shelf = null, lit = null;
  let flash = 0, flashColour = '#fff', strike = null, dawn = null, hurt = 0, glow = 0, links = 0, heroKick = 0, sugarGlow = 0;
  const lean = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  let way = 'down', anyBottle = false;
  const pills = new Map(), people = new Map();
  const shards = [], orbs = [], floats = [], beams = [], speech = [], halos = [], cracks = [];
  const ROSE = rose();
  let chatty = true, focus = null, shoved = '';
  let cursor = null, held = null, drag = null, hint = null, idle = 0;

  // ---- Layout ----------------------------------------------------------------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    wide = W > H * 1.05;
    if (wide) {
      tray = H < 520 ? 62 : 84;
      cell = Math.min((H - tray - 26) / rows, (W * 0.5) / cols, document.documentElement.dataset.watching ? 132 : 92);
      const bw = cell * cols;
      left = W - bw - Math.max(14, Math.min(60, (W - bw) * 0.06)); top = Math.max(10, (H - tray - cell * rows) / 2);
      scene = { x: 0, y: 0, w: left - Math.max(12, cell * 0.3), h: H };
    } else {
      tray = H < 720 ? 66 : 84;
      cell = Math.min((W - 14) / cols, (H * (H < 720 ? 0.49 : 0.54)) / rows);
      left = (W - cell * cols) / 2; top = H - tray - cell * rows - 6;
      scene = { x: 0, y: 0, w: W, h: top - 9 };
    }
    if (art.scene) {
      // Always show the steps, the porch and the hero. Whatever is spare is sky.
      const k = Math.max(scene.w / (0.9 * art.scene.width), Math.min(scene.h / art.scene.height, scene.w / (0.8 * art.scene.width)));
      img.w = art.scene.width * k; img.h = art.scene.height * k;
      img.x = scene.x + scene.w - img.w * 0.995; img.y = scene.y + scene.h - img.h;
      if (img.x > scene.x) img.x = scene.x;
    }
    paintBackdrop(); paintShelf(); lightShelf();
  }

  function paintBackdrop() {
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr); b.imageSmoothingQuality = 'high';
    b.fillStyle = '#1c0f33'; b.fillRect(0, 0, W, H);
    if (art.scene) {
      // The room behind the shelf: the same window, dark and out of focus.
      const small = document.createElement('canvas'); small.width = 28; small.height = 21;
      small.getContext('2d').drawImage(art.scene, 0, 0, 28, 21);
      b.globalAlpha = 0.42; b.drawImage(small, -W * 0.1, -H * 0.1, W * 1.2, H * 1.2); b.globalAlpha = 1;
      b.save(); b.beginPath(); b.rect(scene.x, scene.y, scene.w, scene.h); b.clip();
      b.drawImage(art.scene, img.x, img.y, img.w, img.h);
      // Dusk settles over it, so the people on the steps are the brightest thing
      const dusk = b.createLinearGradient(0, img.y, 0, img.y + img.h);
      dusk.addColorStop(0, 'rgba(28,10,60,.28)'); dusk.addColorStop(0.5, 'rgba(28,10,60,.42)'); dusk.addColorStop(1, 'rgba(28,10,60,.34)');
      b.fillStyle = dusk; b.fillRect(scene.x, img.y, scene.w, img.h);
      if (img.y > scene.y + 2) fanlight(b, scene.w / 2, img.y, Math.hypot(scene.w / 2, img.y - scene.y));
      b.restore();
    }
    b.fillStyle = LEAD;
    if (wide) b.fillRect(scene.w, 0, 9, H); else b.fillRect(0, scene.h, W, 8);
    b.fillStyle = 'rgba(255,201,51,.55)';
    if (wide) b.fillRect(scene.w + 3.5, 0, 2, H); else b.fillRect(0, scene.h + 3, W, 2);
  }

  /** A half-round window over the painting, for screens with height to spare. */
  function fanlight(b, x, y, r) {
    const rings = [0, 0.16, 0.34, 0.56, 0.8, 1.02], colours = ['#ffc62e', '#ff8a3c', '#e8447e', '#9a3fd0', '#3f4fd0'];
    b.save(); b.beginPath(); b.rect(scene.x, scene.y, scene.w, y - scene.y); b.clip();
    b.strokeStyle = LEAD; b.lineJoin = 'round';
    for (let k = rings.length - 2; k >= 0; k--) {
      const n = 8 + k * 4;
      for (let i = 0; i < n; i++) {
        const a = Math.PI + (Math.PI * i) / n, z = Math.PI + (Math.PI * (i + 1)) / n, r0 = r * rings[k], r1 = r * rings[k + 1];
        b.beginPath(); b.arc(x, y, r1, a, z); b.arc(x, y, r0, z, a, true); b.closePath();
        const g = b.createRadialGradient(x, y, r0, x, y, r1);
        g.addColorStop(0, colours[k]); g.addColorStop(1, colours[Math.min(k + 1, colours.length - 1)]);
        b.fillStyle = g; b.fill();
        b.fillStyle = `rgba(${(i * 7 + k * 3) % 3 ? '28,10,60' : '255,240,200'},${0.08 + ((i * 5 + k * 11) % 7) * 0.035})`; b.fill();
        b.lineWidth = 3; b.stroke();
      }
    }
    b.fillStyle = 'rgba(28,10,60,.3)'; b.fillRect(scene.x, scene.y, scene.w, y - scene.y);
    b.fillStyle = LEAD; b.fillRect(scene.x, y - 9, scene.w, 9); b.fillStyle = 'rgba(255,201,51,.55)'; b.fillRect(scene.x, y - 5.5, scene.w, 2);
    b.restore();
  }

  /** The shelf: one pane of dark glass for each pill, in a lead frame. */
  function paintShelf() {
    const m = 14, w = cell * cols + m * 2, h = cell * rows + m * 2;
    shelf = document.createElement('canvas');
    shelf.width = w * dpr; shelf.height = h * dpr;
    const b = shelf.getContext('2d');
    b.scale(dpr, dpr); b.translate(m, m);
    const isOpen = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && open[y * cols + x];
    const each = (f) => { for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (isOpen(x, y)) f(x, y); };
    b.fillStyle = LEAD; each((x, y) => b.fillRect(x * cell - 7, y * cell - 7, cell + 14, cell + 14));
    b.fillStyle = '#c98a1e'; each((x, y) => b.fillRect(x * cell - 4.5, y * cell - 4.5, cell + 9, cell + 9));
    b.fillStyle = LEAD; each((x, y) => b.fillRect(x * cell - 2, y * cell - 2, cell + 4, cell + 4));
    const tint = ['#3a2566', '#432a72', '#33306e', '#3d2260', '#2f2a63'];
    each((x, y) => {
      const n = (x * 7 + y * 13 + ((x * y) % 5)) % tint.length, X = x * cell, Y = y * cell;
      const g = b.createLinearGradient(X, Y, X + cell, Y + cell);
      g.addColorStop(0, tint[n]); g.addColorStop(1, tint[(n + 2) % tint.length]);
      b.fillStyle = g; b.fillRect(X + 1.5, Y + 1.5, cell - 3, cell - 3);
      // A glint and a crooked seam, so no two panes match
      b.strokeStyle = 'rgba(21,10,38,.5)'; b.lineWidth = 1.5; b.beginPath();
      const s = 0.2 + ((x * 31 + y * 17) % 10) / 16;
      if ((x + y) % 2) { b.moveTo(X + 2, Y + cell * s); b.lineTo(X + cell - 2, Y + cell * (1 - s * 0.7)); } else { b.moveTo(X + cell * s, Y + 2); b.lineTo(X + cell * (1 - s * 0.8), Y + cell - 2); }
      b.stroke();
      b.fillStyle = 'rgba(200,170,255,.07)'; b.beginPath(); b.moveTo(X + 3, Y + 3); b.lineTo(X + cell * 0.55, Y + 3); b.lineTo(X + 3, Y + cell * 0.55); b.fill();
    });
  }

  /** The window behind the pills, cut to the panes. Each link in a chain lights
   *  another ring. Done once a link, so drawing it is only one picture. */
  function lightShelf() {
    lit ??= document.createElement('canvas');
    const b = lit.getContext('2d'), k = shelf.width / (cell * cols + 28);
    lit.width = shelf.width; lit.height = shelf.height;
    if (!links) return;
    const r = cell * Math.min(5.2, 0.9 + links * 0.75);
    b.scale(k, k); b.translate(14, 14);
    b.beginPath();
    for (let i = 0; i < open.length; i++) if (open[i]) { const { x, y } = spot(i); b.rect(x * cell + 1, y * cell + 1, cell - 2, cell - 2); }
    b.clip(); b.drawImage(ROSE, (cols * cell) / 2 - r, (rows * cell) / 2 - r, r * 2, r * 2);
  }

  const slotX = (pos) => STAIR.from + ((STAIR.to - STAIR.from) * pos) / (RULES.steps - 1);
  /** Where someone on step `pos` puts their feet. Below 0 is down the hill, steps and up is indoors. */
  function stair(pos) {
    const v = pos <= RULES.steps - 1 ? slotX(pos) : STAIR.to + (STAIR.door - STAIR.to) * Math.min(1, pos - RULES.steps + 1);
    // On a phone the left of the painting is cut off, so squeeze the steps in.
    const seen = clamp((scene.x - img.x) / img.w), first = Math.max(STAIR.from, seen + 0.115);
    const u = pos <= RULES.steps - 1 ? first + ((v - STAIR.from) * (STAIR.to - first)) / (STAIR.to - STAIR.from) : v;
    return { x: img.x + u * img.w, y: img.y + Math.max(STAIR.porch, STAIR.y0 + (u - STAIR.from) * STAIR.slope) * img.h };
  }
  const tall = () => Math.min(img.h * 0.3, scene.h * 0.36);

  const spot = (i) => ({ x: i % cols, y: Math.floor(i / cols) });
  const turn = () => (lean.x * 2.6 * Math.PI) / 180;
  /** From shelf cells to the screen, lean and all. */
  function toScreen(x, y) {
    const cx = left + (cols * cell) / 2, cy = top + (rows * cell) / 2, a = turn();
    const dx = left + (x + 0.5) * cell - cx, dy = top + (y + 0.5) * cell - cy;
    return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) + lean.y * 7 };
  }
  function pick(px, py) {
    const cx = left + (cols * cell) / 2, cy = top + (rows * cell) / 2, a = -turn(), dx = px - cx, dy = py - cy - lean.y * 7;
    const x = Math.floor((cx + dx * Math.cos(a) - dy * Math.sin(a) - left) / cell), y = Math.floor((cy + dx * Math.sin(a) + dy * Math.cos(a) - top) / cell);
    return x >= 0 && y >= 0 && x < cols && y < rows && open[y * cols + x] ? y * cols + x : -1;
  }

  // ---- Acting out the beats -----------------------------------------------------
  function addPill(p, x, y) {
    const s = { ...p, x, y, fx: x, fy: y, tx: x, ty: y, t: 1, dur: 1, wait: 0, spin: 0, size: 1, ease: out };
    pills.set(p.id, s);
    return s;
  }
  function send(s, x, y, dur, ease = out, wait = 0, spin = 0) { Object.assign(s, { fx: s.x, fy: s.y, tx: x, ty: y, t: 0, dur, ease, wait, spin }); }

  /** Start again with a new shop. */
  function reset(g) {
    for (const list of [shards, orbs, floats, beams, speech, halos, cracks, timers]) list.length = 0;
    dawn = null; hurt = glow = flash = 0;
    pills.clear(); people.clear();
    ({ cols, rows, open } = g);
    way = 'down'; lean.tx = 0; lean.ty = 0; held = null; hint = null; idle = 0; drag = null;
    resize();
    g.cells.forEach((p, i) => {
      if (!p) return;
      const { x, y } = spot(i), s = addPill(p, x, feel.calm ? y : y - rows - 1);
      send(s, x, y, 0.45, bounce, (rows - y) * 0.05 + x * 0.025);
    });
    anyBottle = g.cells.some((p) => p?.kind === 'bottle');
    crowd(g.folk.map((z) => ({ ...z, soon: false })));
    for (const p of people.values()) p.pos = -1.4;
  }

  /** Make the people on the steps match the rules. */
  function crowd(folk) {
    for (const z of folk) {
      const p = people.get(z.id);
      if (p) { p.to = z.pos; p.z = z; } else people.set(z.id, { id: z.id, z, type: z.type, pos: z.pos - 1.4, to: z.pos, state: 'zombie', t: 0, hit: 0, sway: Math.random() * 6 });
    }
  }

  // The shop behind the menus makes no fuss.
  const hit = (weight, at) => { if (!chatty) return; if (weight >= 0.2) focus = at; impact.hit(weight); };
  function light(strength, colour) { const v = chatty ? impact.flash(strength) : 0; if (v) { flash = v; flashColour = colour; } }
  const doorway = () => { const s = stair(RULES.steps - 1); return { x: s.x, y: s.y - tall() * 0.5 }; };
  const hero = () => ({ x: img.x + STAIR.hero * img.w, y: img.y + STAIR.porch * img.h - tall() * 0.95 });

  // Long chain reactions gather pace, so nobody waits for one to finish.
  let chain = 1;
  const speedy = () => 1 / (1 + 0.42 * (chain - 1));
  /** Play one beat. Returns how long to wait before the next. */
  function act(e) {
    idle = 0; hint = null;
    chain = e.type === 'clear' ? e.chain : e.type === 'roll' ? chain : 1;
    if (e.type !== 'clear' && e.type !== 'legend') crowd(e.now.folk); // doses land with the pills, not before
    switch (e.type) {
      case 'no': {
        const s = [...pills.values()].find((p) => at(p, e.a));
        if (s) { const [dx, dy] = WAYS[e.way]; s.x += dx * 0.3; s.y += dy * 0.3; send(s, Math.round(s.tx), Math.round(s.ty), 0.18); }
        return 0.16;
      }
      case 'swap': {
        setLean(e.lean);
        const a = [...pills.values()].find((p) => at(p, e.a)), b = [...pills.values()].find((p) => at(p, e.b));
        const A = spot(e.a), B = spot(e.b);
        if (a) send(a, B.x, B.y, 0.16); if (b) send(b, A.x, A.y, 0.16);
        return 0.17;
      }
      case 'whack': strike = { t: 0, ...toScreen(spot(e.i).x, spot(e.i).y) }; heroKick = 1; return 0.34;
      case 'clear': return clear(e);
      case 'legend': {
        // Light comes in through the whole window, and down the steps from the top
        dawn = { t: 0 }; glow = 1; links = 7; lightShelf(); heroKick = 1;
        light(0.5, '#d6fff6');
        const from = hero();
        for (const s of pills.values()) { const p = toScreen(s.tx, s.ty); later(0.12 + Math.hypot(p.x - from.x, p.y - from.y) / Math.hypot(W, H) * 0.7, () => { if (!feel.calm) s.size = 1.28; }); }
        e.cured.forEach((q) => later(0.14 + (RULES.steps - q.pos) * 0.05, () => better(q)));
        later(0.5, () => { crowd(e.now.folk); for (const d of e.given) { const p = people.get(d.id); if (p?.state === 'zombie') p.hit = 1; } });
        for (let i = 0; i < 6; i++) burst({ x: scene.x + scene.w * (0.1 + i * 0.16), y: scene.y + scene.h * 0.2 }, i % 2 ? TEAL : GOLD, 9, 1.3);
        return 1.15;
      }
      case 'roll': {
        setLean(e.lean);
        let longest = 0;
        const [dx, dy] = WAYS[e.lean];
        const roll = (s, x, y) => {
          const far = Math.abs(x - s.x) + Math.abs(y - s.y), dur = (feel.calm ? 0.12 : 0.13 + 0.055 * far) * speedy();
          // Round things roll. Everything here is round enough.
          send(s, x, y, dur, bounce, 0, dx && s.kind !== 'cone' ? dx * Math.PI * 2 * Math.max(1, Math.round(far / 3)) : 0);
          longest = Math.max(longest, dur);
        };
        for (const m of e.moves) { const s = pills.get(m.id), p = spot(m.to); if (s) roll(s, p.x, p.y); }
        for (const f of e.fresh) { const p = spot(f.to), s = addPill(f, p.x - dx * f.back, p.y - dy * f.back); roll(s, p.x, p.y); }
        return longest + 0.03;
      }
      case 'out': {
        for (const b of e.bottles) {
          const s = pills.get(b.id);
          if (!s) continue;
          const from = toScreen(s.x, s.y);
          pills.delete(b.id);
          orbs.push({ kind: 'bottle', t: 0, dur: 0.95, from, spin: 0 });
        }
        anyBottle = [...pills.values()].some((p) => p.kind === 'bottle');
        hit(e.bottles.length > 1 ? 0.6 : 0.34, doorway());
        for (const p of people.values()) if (p.state === 'zombie') p.hit = 1;
        return 0.55;
      }
      case 'climb': {
        for (const i of e.inside) {
          const p = people.get(i.id);
          if (p) { p.state = 'inside'; p.to = RULES.steps; p.t = 0; }
          if (i.braced) hit(0.4, doorway()); else { hit(0.9, doorway()); light(0.45, '#e8364f'); hurt = 1; crack(doorway(), tall() * 1.5, '#ff5a6e'); burst(doorway(), '#e8364f', 14, 1.3); }
        }
        for (const p of [...e.cones, ...e.thrown]) {
          const { x, y } = spot(p.i);
          for (const [id, s] of pills) if (at(s, p.i)) { burst(toScreen(x, y), GLOW[s.med] ?? '#fff', 5); pills.delete(id); }
          const s = addPill(p, x, y - 1.2); s.size = 1.7;
          send(s, x, y, 0.3, bounce);
          if (p.kind === 'bottle') anyBottle = true;
        }
        return e.inside.length ? 0.5 : e.cones.length || e.thrown.length ? 0.3 : 0.06;
      }
      case 'jumble': {
        const byId = new Map(e.cells.flatMap((p, i) => (p ? [[p.id, { p, i }]] : [])));
        for (const id of [...pills.keys()]) if (!byId.has(id)) pills.delete(id);
        for (const [id, { p, i }] of byId) { const { x, y } = spot(i), s = pills.get(id) ?? addPill(p, x, -1); send(s, x, y, 0.45, out, 0, Math.PI * 2); }
        return 0.6;
      }
      default: return 0.1;
    }
  }
  const at = (s, i) => Math.round(s.tx) === i % cols && Math.round(s.ty) === Math.floor(i / cols);

  function setLean(w) { way = w; [lean.tx, lean.ty] = WAYS[w]; if (!feel.calm) { lean.vx += lean.tx * 9; lean.vy += lean.ty * 9; } }

  function clear(e) {
    const by = {};
    let mid = { x: 0, y: 0 };
    for (const p of e.gone) {
      pills.delete(p.id);
      const q = spot(p.i), s = toScreen(q.x, q.y), colour = p.kind === 'cone' ? '#ff8a2b' : p.power === 'sugar' ? '#ffd9f4' : GLOW[p.med];
      mid.x += s.x / e.gone.length; mid.y += s.y / e.gone.length;
      burst(s, colour, (e.gone.length > 14 ? 4 : 6) + Math.min(4, e.chain - 1), 1 + Math.min(5, e.chain - 1) * 0.14);
      if (p.med) (by[p.med] ??= []).push(s);
    }
    for (const m of e.made) { const q = spot(m.i), s = addPill(m, q.x, q.y); s.size = 0.2; floats.push({ ...toScreen(q.x, q.y), text: '', ring: true, t: 0, dur: 0.5 }); }
    for (const l of e.lines) { const q = spot(l.i); beams.push({ kind: 'line', x: q.x, y: q.y, across: WAYS[l.way][0] !== 0, t: 0, dur: 0.42 }); }
    for (const l of e.bursts) { const q = spot(l.i); beams.push({ kind: 'burst', x: q.x, y: q.y, t: 0, dur: 0.45 }); }
    if (e.sugar) sugarGlow = 1;
    // Each link in a chain hits harder than the last, and lights more of the window behind the pills
    const big = e.sugar ? 0.62 : e.bursts.length ? 0.42 : e.lines.length ? 0.36 : e.gone.length > 6 ? 0.24 : 0.12;
    hit(Math.max(big, Math.min(0.9, [0, 0, 0.26, 0.38, 0.52, 0.66][e.chain] ?? 0.8)), mid);
    if (e.chain > 1) { glow = 1; links = e.chain; lightShelf(); }
    if (e.chain > 4) light(0.3, '#ffe9a8');
    heroKick = Math.max(heroKick, 0.6);
    // Each lot of doses flies to whoever it is for.
    let k = 0;
    for (const d of e.given) {
      const lots = Math.min(d.n, 5), from = by[d.med] ?? [];
      for (let n = 0; n < lots; n++) orbs.push({ kind: 'dose', t: -0.02 * k++, dur: 0.36, from: from[n % Math.max(1, from.length)] ?? mid, who: d.id, colour: GLOW[d.med], med: d.med });
    }
    const land = e.given.length ? 0.34 : 0;
    later(land, () => {
      crowd(e.now.folk);
      for (const d of e.given) { const p = people.get(d.id); if (p) p.hit = 1; }
      e.cured.forEach(better);
    });
    if (e.chain > 1) {
      // A new link takes the last one's place
      for (let i = floats.length - 1; i >= 0; i--) if (floats[i].link) floats.splice(i, 1);
      const text = CHAIN[Math.min(e.chain, CHAIN.length - 1)], most = cols * cell - 20;
      c.font = `700 40px ${SHOUT}`;
      const size = Math.min(24 + e.chain * 7, (most / c.measureText(text).width) * 36), half = (c.measureText(text).width * size) / 80;
      const x = clamp(mid.x, left + half + 10, left + cols * cell - half - 10), y = clamp(mid.y, top + 40, top + rows * cell - 40);
      floats.push({ x, y, text, colour: ['', '', '#fff', '#fff3b0', '#ffe07a', GOLD][e.chain] ?? '#8ff7ea', size, t: 0, dur: 0.9 + e.chain * 0.03, link: true });
      if (e.chain > 2) floats.push({ x, y: y + size * 0.78, text: `Chain of ${e.chain}`, colour: '#fff', size: 17 + e.chain * 1.5, t: 0, dur: 0.9 + e.chain * 0.03, link: true });
    }
    return (e.lines.length || e.bursts.length ? 0.3 : 0.2) * speedy() + (e.cured.length ? 0.22 : 0);
  }
  /** Someone on the steps is cured. A window lights up behind them, bigger as the streak grows. */
  function better(q) {
    const p = people.get(q.id);
    if (!p) return;
    p.state = 'cured'; p.t = 0; p.pays = q.pays; p.hit = 0;
    const s = stair(q.pos), h = tall(), boss = FOLK[q.type].anyOrder, hot = Math.min(1, (q.streak ?? 0) / 20), y = s.y - h * 0.6;
    floats.push({ x: s.x, y: s.y - h * 1.15, text: `+$${q.pays}`, colour: GOLD, size: boss ? 46 : 30, t: 0, dur: 1.3 });
    halos.push({ x: s.x, y, r: h * (boss ? 1.9 : 0.6 + hot * 0.4), t: 0, dur: boss ? 1.5 : 0.75 });
    burst({ x: s.x, y }, '#fff3b0', boss ? 26 : 10 + Math.round(hot * 8)); burst({ x: s.x, y }, TEAL, boss ? 26 : 6, boss ? 1.7 : 1);
    hit(boss ? 1 : q.last ? 0.75 : q.tier ? 0.6 : 0.28 + hot * 0.1, { x: s.x, y });
    if (boss) { crack({ x: s.x, y }, h * 2.2, GOLD); light(0.4, '#ffe9a8'); }
    if (chatty && (boss || q.last)) impact.slow(boss ? 0.9 : 0.7, boss ? 0.25 : 0.35);
    if (q.tier) { for (let i = floats.length - 1; i >= 0; i--) if (floats[i].pane) floats.splice(i, 1); floats.push({ pane: true, text: `${q.streak} in a row!`, size: 27 + q.tier * 3, t: 0, dur: 1.3 }); }
    const line = chatty && curedLine(q.type);
    if (line) { speech.length = 0; speech.push({ text: line, who: p, t: 0, dur: 2.6 }); }
  }
  /** Cracks running out through the glass from where something hit it. */
  function crack(at, far, colour) {
    const lines = [], n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.4, line = [[at.x, at.y]];
      for (let k = 1; k <= 5; k++) { const r = (far * k * (0.86 + Math.random() * 0.28)) / 5, b = a + (Math.random() - 0.5) * 0.34; line.push([at.x + Math.cos(b) * r, at.y + Math.sin(b) * r]); }
      lines.push({ from: 0, line });
    }
    // Crossways too, so whole panes look loose
    for (const k of [1, 3]) for (let i = 0; i < n; i++) if ((i + k) % 3) lines.push({ from: k / 5, line: [lines[i].line[k], lines[(i + 1) % n].line[k]] });
    if (cracks.length > 2) cracks.shift();
    cracks.push({ lines, colour, t: 0, dur: 0.75 });
  }
  const timers = [];
  function later(wait, run) { if (wait) timers.push({ wait, run }); else run(); }

  function burst(s, colour, n, power = 1) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 200 - shards.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (60 + Math.random() * 210) * power;
      shards.push({ x: s.x, y: s.y, vx: Math.cos(a) * v + lean.tx * 90, vy: Math.sin(a) * v - 70 + lean.ty * 60, r: 3 + Math.random() * cell * 0.13, a, va: (Math.random() - 0.5) * 14, t: 0, dur: 0.45 + Math.random() * 0.4, colour });
    }
  }

  // ---- Drawing --------------------------------------------------------------------
  function sprite(name, x, y, h, { angle = 0, sx = 1, sy = 1, foot = false } = {}) {
    const a = art[name];
    if (!a) return;
    const k = h / a.height, w = a.width * k;
    c.save(); c.translate(x, y); if (angle) c.rotate(angle); c.scale(sx, sy);
    c.drawImage(a, -w / 2, foot ? -h : -h / 2, w, h);
    c.restore();
  }
  function drawPill(s, size) {
    const name = s.kind !== 'pill' ? s.kind : POWER[s.power] ?? s.med, a = art[name];
    if (!a) { c.fillStyle = GLOW[s.med] ?? '#888'; c.beginPath(); c.arc(0, 0, size * 0.4, 0, 7); c.fill(); return; }
    if (s.power) {
      // Strong pills keep their medicine's colour behind them.
      const g = c.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.62), col = s.power === 'sugar' ? '#ffd9f4' : GLOW[s.med];
      g.addColorStop(0, col); g.addColorStop(0.6, `${col}aa`); g.addColorStop(1, `${col}00`);
      c.save(); c.globalAlpha *= 0.75 + 0.25 * Math.sin(clock * 5 + s.id); c.fillStyle = g; c.fillRect(-size * 0.62, -size * 0.62, size * 1.24, size * 1.24); c.restore();
      if (s.med) { c.strokeStyle = GLOW[s.med]; c.lineWidth = size * 0.07; c.beginPath(); c.arc(0, 0, size * 0.44, 0, 7); c.stroke(); }
    }
    const k = (size * (s.power && s.power !== 'sugar' ? 0.76 : s.kind === 'pill' ? 0.84 : 0.88)) / Math.max(a.width, a.height);
    c.drawImage(a, (-a.width * k) / 2, (-a.height * k) / 2, a.width * k, a.height * k);
  }

  function draw(dt, { armed = false, quiet = false } = {}) {
    if (!backdrop) return;
    clock += dt; idle += dt;
    for (const t of [...timers]) if ((t.wait -= dt) <= 0) { timers.splice(timers.indexOf(t), 1); t.run(); }
    if (feel.calm) { lean.x = lean.tx * 0.3; lean.y = 0; } else {
      // The shop swings over, then settles with a slight lean.
      for (const [p, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { lean[v] += ((lean[t] * 0.42 - lean[p]) * 95 - lean[v] * 9) * dt; lean[p] += lean[v] * dt; }
    }
    glow = Math.max(0, glow - dt * 1.15); hurt = Math.max(0, hurt - dt * 1.1);
    if (dawn && (dawn.t += dt / 1.5) >= 1) dawn = null;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    shove();
    c.drawImage(backdrop, 0, 0, W, H);
    c.imageSmoothingQuality = 'medium';
    drawSteps(dt, quiet);
    drawShelf(dt, armed);
    if (dawn) drawShafts();
    drawEffects(dt);
    if (hurt) drawHurt();
    if (flash > 0) { if (!feel.calm) { c.globalAlpha = flash * 0.7; c.fillStyle = flashColour; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } flash -= dt * 1.7; }
  }

  /** Shakes and zooms the whole picture. The page moves the finished canvas, as
   *  redrawing this much glass at an odd scale is slow on a phone. */
  function shove() {
    const { x, y, zoom } = impact.kick, far = Math.hypot(x, y) * 9;
    const from = focus ?? { x: W / 2, y: H / 2 }, fx = clamp(from.x / W, 0.3, 0.7) * 100, fy = clamp(from.y / H, 0.3, 0.7) * 100;
    const next = far < 0.2 && zoom < 1.001 ? '' : `translate(${(x * 9).toFixed(1)}px, ${(y * 9).toFixed(1)}px) scale(${(zoom + (2 * far) / Math.min(W, H)).toFixed(4)})`;
    if (next === shoved) return;
    shoved = next; canvas.style.transform = next; canvas.style.transformOrigin = `${fx.toFixed()}% ${fy.toFixed()}%`;
  }

  function drawSteps(dt, quiet) {
    c.save(); c.beginPath(); c.rect(scene.x - 10, scene.y - 10, scene.w + 10, scene.h + 10); c.clip();
    // Light turning slowly through the glass sun
    if (!feel.calm) {
      const sx = img.x + img.w * 0.2, sy = img.y + img.h * 0.38;
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(sx, sy); c.rotate(clock * 0.04);
      c.fillStyle = 'rgba(255,190,90,.055)';
      for (let i = 0; i < 9; i++) { c.rotate((Math.PI * 2) / 9); c.beginPath(); c.moveTo(0, 0); c.lineTo(img.w, -img.w * 0.09); c.lineTo(img.w, img.w * 0.09); c.fill(); }
      c.restore();
    }
    const h = tall();
    heroKick = Math.max(0, heroKick - dt * 2.6);
    const kick = Math.sin(heroKick * Math.PI), heroH = h * 1.5 * HERO_BODY[heroLook], heroAt = { x: img.x + STAIR.hero * img.w, y: img.y + (STAIR.porch + 0.012) * img.h };
    if (sugarGlow > 0) sugarGlow -= dt * 0.9;
    if (dawn) { const from = hero(), r = Math.hypot(scene.w, scene.h) * 0.72 * swell(dawn.t * 2.4); c.globalAlpha = Math.min(1, (1 - dawn.t) * 1.8) * (feel.calm ? 0.5 : 0.9); c.drawImage(ROSE, from.x - r, from.y - r, r * 2, r * 2); c.globalAlpha = 1; }
    for (const o of halos) {
      o.t += dt / o.dur;
      if (o.t >= 1) continue;
      const r = o.r * swell(o.t * 3);
      c.globalAlpha = Math.min(1, (1 - o.t) * 2) * (feel.calm ? 0.6 : 1); c.drawImage(ROSE, o.x - r, o.y - r, r * 2, r * 2);
    }
    c.globalAlpha = 1;
    for (let i = halos.length - 1; i >= 0; i--) if (halos[i].t >= 1) halos.splice(i, 1);
    const order = [...people.values()].sort((a, b) => a.pos - b.pos);
    const heroDrawn = () => sprite(`hero-${heroLook}`, heroAt.x - kick * 5, heroAt.y, heroH, { foot: true, sy: 1 + Math.sin(clock * 2) * 0.006 + kick * 0.03, sx: 1 + kick * 0.02 });
    heroDrawn();
    for (const p of order) {
      p.t += dt; p.hit = Math.max(0, p.hit - dt * 3);
      if (p.state === 'cured') { if (p.t > 0.55) p.to = RULES.steps; }
      const speed = p.state === 'zombie' ? 3.6 : p.state === 'inside' ? 3 : 4.2, gap = p.to - p.pos;
      const moving = Math.abs(gap) > 0.02;
      p.pos += clamp(gap, -speed * 2.2 * dt, speed * dt);
      const s = stair(p.pos), boss = FOLK[p.type].anyOrder, tallness = h * (boss ? 1.28 : p.type === 'tradie' ? 1.05 : 1);
      const indoors = clamp((p.pos - (RULES.steps - 0.55)) / 0.5);
      if (p.state !== 'zombie' && p.pos >= RULES.steps - 0.03) { people.delete(p.id); continue; }
      const hop = moving ? Math.abs(Math.sin(p.pos * Math.PI * 2)) * h * 0.09 : 0;
      const sway = feel.calm ? 0 : p.state === 'zombie' ? Math.sin(clock * 1.7 + p.sway) * 0.045 : Math.sin(clock * 9) * 0.03;
      const tumble = gap < -0.1 ? -0.35 : 0, pop = p.state === 'cured' ? 1 + Math.max(0, 0.3 - p.t) : 1 + p.hit * 0.08;
      c.globalAlpha = 1 - indoors;
      if (sugarGlow > 0 && p.state === 'zombie') { c.save(); c.globalAlpha = sugarGlow * 0.6; c.fillStyle = feel.calm ? '#ffd9f4' : `hsl(${(clock * 400 + p.id * 60) % 360} 95% 75%)`; c.beginPath(); c.ellipse(s.x, s.y - tallness * 0.5, tallness * 0.45, tallness * 0.6, 0, 0, 7); c.fill(); c.restore(); }
      sprite(`${p.state === 'cured' ? 'cured' : 'zombie'}-${WHO[p.type]}`, s.x, s.y - hop, tallness * (1 - indoors * 0.2), { foot: true, angle: sway + tumble, sx: pop, sy: pop });
      c.globalAlpha = 1;
    }
    if (!quiet) for (const p of order) if (p.state === 'zombie' && people.has(p.id)) drawNeeds(p, h);
    c.restore();
  }

  /** What someone needs, on a pane above their head. */
  function drawNeeds(p, h) {
    const s = stair(p.pos), boss = FOLK[p.type].anyOrder;
    const list = p.z.needs.filter((n) => n.left > 0);
    if (!list.length) return;
    const u = clamp(img.w * 0.044, 20, 34), w = u * 2.02, rowH = u * 1.12;
    const y = s.y - h * (boss ? 1.31 : p.type === 'tradie' ? 1.08 : 1.03) - rowH * list.length - 9;
    const x = clamp(s.x - w / 2 + h * 0.05, scene.x + 3, scene.x + scene.w - w - 3);
    c.fillStyle = LEAD; round(x - 2.5, y - 2.5, w + 5, rowH * list.length + 5, 8); c.fill();
    c.beginPath(); c.moveTo(x + w / 2 - 6, y + rowH * list.length + 1); c.lineTo(x + w / 2 + 6, y + rowH * list.length + 1); c.lineTo(x + w / 2, y + rowH * list.length + 9); c.fill();
    c.font = `700 ${u * 1.05}px ${SHOUT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    list.forEach((n, i) => {
      const ry = y + (boss ? i : list.length - 1 - i) * rowH, now = boss || i === 0;
      c.globalAlpha = now ? 1 : 0.55;
      c.fillStyle = PAPER; round(x, ry, w, rowH - 1.5, 6); c.fill();
      c.save(); c.beginPath(); round(x, ry, w, rowH - 1.5, 6); c.clip(); c.globalAlpha *= 0.5; c.fillStyle = GLOW[n.med]; c.fillRect(x, ry, w * (n.left / n.of), rowH); c.restore();
      const a = art[n.med];
      if (a) { const k = (u * 0.98) / Math.max(a.width, a.height); c.drawImage(a, x + u * 0.55 - (a.width * k) / 2, ry + rowH / 2 - (a.height * k) / 2 - 1, a.width * k, a.height * k); }
      c.fillStyle = LEAD; c.textAlign = 'center'; c.fillText(n.left, x + u * 1.6, ry + rowH / 2 + 1);
      c.globalAlpha = 1;
    });
    // Arrow: climbs after your next move
    if (p.z.soon && p.z.pos === p.to) {
      const bob = feel.calm ? 0 : Math.abs(Math.sin(clock * 4)) * 3, ax = x + w + 1, ay = y - 3 - bob;
      c.fillStyle = '#e8364f'; c.strokeStyle = LEAD; c.lineWidth = 2.5; c.beginPath();
      c.moveTo(ax, ay - u * 0.42); c.lineTo(ax + u * 0.42, ay + u * 0.1); c.lineTo(ax - u * 0.42, ay + u * 0.1); c.closePath(); c.stroke(); c.fill();
    }
  }
  function round(x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

  function drawShelf(dt, armed) {
    const cx = left + (cols * cell) / 2, cy = top + (rows * cell) / 2;
    c.save();
    c.translate(cx, cy + lean.y * 7); c.rotate(turn()); c.translate(-cx, -cy);
    c.drawImage(shelf, left - 14, top - 14, cell * cols + 28, cell * rows + 28);
    if (glow) drawGlow();
    // The low side glows, so you can see which way things will roll
    const [dx, dy] = WAYS[way], pulse = 0.55 + 0.25 * Math.sin(clock * 3);
    for (let i = 0; i < open.length; i++) {
      const { x, y } = spot(i);
      if (!open[i]) continue;
      const nx = x + dx, ny = y + dy, edge = nx < 0 || ny < 0 || nx >= cols || ny >= rows;
      const X = left + x * cell, Y = top + y * cell;
      if (edge) { c.globalAlpha = pulse * 0.8; c.fillStyle = GOLD; c.fillRect(X + (dx > 0 ? cell - 1 : dx < 0 ? -4 : 4), Y + (dy > 0 ? cell - 1 : dy < 0 ? -4 : 4), dx ? 5 : cell - 8, dy ? 5 : cell - 8); }
      if (anyBottle && x === open.slice(y * cols, (y + 1) * cols).indexOf(true)) {
        // The front door, for bottles
        c.globalAlpha = 0.55 + 0.45 * Math.sin(clock * 4 + y * 0.5); c.fillStyle = TEAL;
        c.beginPath(); c.moveTo(X - 7, Y + cell / 2); c.lineTo(X + 3, Y + cell * 0.28); c.lineTo(X + 3, Y + cell * 0.72); c.fill();
      }
    }
    c.globalAlpha = 1;
    // Show a good swipe after a while
    const nudge = hint && idle > hint.after ? hint : null;
    c.save(); c.beginPath();
    for (let i = 0; i < open.length; i++) if (open[i]) { const { x, y } = spot(i); c.rect(left + x * cell - 1, top + y * cell - 1, cell + 2, cell + 2); }
    c.clip();
    for (const s of pills.values()) {
      if (s.wait > 0) s.wait -= dt;
      else if (s.t < 1) { s.t = Math.min(1, s.t + dt / s.dur); const k = s.ease(s.t); s.x = s.fx + (s.tx - s.fx) * k; s.y = s.fy + (s.ty - s.fy) * k; }
      s.size += (1 - s.size) * Math.min(1, dt * 12);
      let x = s.x, y = s.y;
      if (drag && at(s, drag.i)) { x += drag.x; y += drag.y; }
      let scale = s.size;
      if (held !== null && at(s, held)) scale *= 1.1 + Math.sin(clock * 9) * 0.04;
      if (nudge && at(s, nudge.a)) { const [ux, uy] = WAYS[nudge.way], b = Math.max(0, Math.sin((idle - nudge.after) * 5)) * 0.22; x += ux * b; y += uy * b; }
      if (armed && s.kind !== 'pill') c.globalAlpha = 0.35;
      c.save(); c.translate(left + (x + 0.5) * cell, top + (y + 0.5) * cell);
      if (s.spin && s.t < 1) c.rotate(s.spin * s.ease(s.t));
      c.scale(scale, scale); drawPill(s, cell); c.restore();
      c.globalAlpha = 1;
    }
    c.restore();
    if (armed) { c.strokeStyle = GOLD; c.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 7); c.lineWidth = 5; c.strokeRect(left - 3, top - 3, cell * cols + 6, cell * rows + 6); c.globalAlpha = 1; }
    if (cursor !== null) { const { x, y } = spot(cursor); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(left + x * cell + 3, top + y * cell + 3, cell - 6, cell - 6); }
    for (const b of [...beams]) {
      b.t += dt / b.dur;
      if (b.t >= 1) { beams.splice(beams.indexOf(b), 1); continue; }
      const X = left + (b.x + 0.5) * cell, Y = top + (b.y + 0.5) * cell, k = out(b.t);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - b.t;
      if (b.kind === 'line') {
        const far = k * cell * 7, thick = cell * (0.75 - b.t * 0.45);
        const a = b.across ? Math.max(left, X - far) : Math.max(top, Y - far), z = b.across ? Math.min(left + cols * cell, X + far) : Math.min(top + rows * cell, Y + far);
        c.fillStyle = '#bfeaff'; if (b.across) c.fillRect(a, Y - thick / 2, z - a, thick); else c.fillRect(X - thick / 2, a, thick, z - a);
        c.fillStyle = '#ffffff'; for (let i = 0; i < 16; i++) { const p = a + ((i * 0.618) % 1) * (z - a), q = Math.sin(i * 9 + clock * 20) * cell * 0.35; c.beginPath(); c.arc(b.across ? p : X + q, b.across ? Y + q : p, 2 + (i % 4) * 1.6, 0, 7); c.fill(); }
      } else {
        const r = k * cell * (RULES.splashReach + 0.7);
        c.fillStyle = '#ff9a3c'; c.beginPath(); c.moveTo(X, Y - r); c.lineTo(X + r, Y); c.lineTo(X, Y + r); c.lineTo(X - r, Y); c.fill();
      }
      c.restore();
    }
    c.restore();
  }

  const swell = (t) => (feel.calm ? 1 : 0.35 + out(Math.min(1, t)) * 0.65);
  function drawGlow() {
    c.globalAlpha = Math.min(1, glow * 1.7) * (feel.calm ? 0.35 : Math.min(0.8, 0.34 + links * 0.08));
    c.drawImage(lit, left - 14, top - 14, cell * cols + 28, cell * rows + 28);
    if (dawn) { // and the panes catch the light one after another
      const from = hero(), all = Math.hypot(W, H);
      for (let i = 0; i < open.length; i++) {
        if (!open[i]) continue;
        const { x, y } = spot(i), X = left + x * cell, Y = top + y * cell, k = feel.calm ? 1 - dawn.t : 1 - Math.abs(dawn.t * 1.5 - 0.1 - Math.hypot(X - from.x, Y - from.y) / all) * 3.4;
        if (k <= 0) continue;
        c.globalAlpha = k * (feel.calm ? 0.3 : 0.85); c.fillStyle = (x + y) % 3 ? TEAL : GOLD; c.fillRect(X + 2, Y + 2, cell - 4, cell - 4);
      }
    }
    c.globalAlpha = 1;
  }
  /** Coloured light, falling from him over the steps and the shelf. */
  function drawShafts() {
    const from = hero(), far = Math.hypot(W, H), k = feel.calm ? 0.35 : Math.min(1, dawn.t * 5) * Math.min(1, (1 - dawn.t) * 1.7);
    // Sideways the shelf is on his right, so the light opens both ways
    const start = wide ? -0.12 : 1.25, sweep = wide ? 3.3 : 2.0, n = 7;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = k * 0.36;
    [TEAL, GOLD, '#8a5cff'].forEach((colour, which) => {
      c.beginPath();
      for (let i = which; i < n; i += 3) {
        const a = start + (sweep * (i + 0.5)) / n + (feel.calm ? 0 : Math.sin(dawn.t * 3 + i) * 0.05), w = (sweep / n) * (0.2 + (i % 3 ? 0.07 : 0.16)) * (feel.calm ? 1 : 0.5 + out(dawn.t));
        c.moveTo(from.x, from.y); c.lineTo(from.x + Math.cos(a - w) * far, from.y + Math.sin(a - w) * far); c.lineTo(from.x + Math.cos(a + w) * far, from.y + Math.sin(a + w) * far); c.closePath();
      }
      c.fillStyle = colour; c.fill();
    });
    c.restore();
  }
  /** Someone got in: red splinters push in from the edges of the window. */
  function drawHurt() {
    const { x, y, w, h } = scene, n = 26, round = 2 * (w + h), half = round / n / 1.9;
    c.globalAlpha = Math.min(1, hurt * 2) * 0.9; c.strokeStyle = LEAD; c.lineWidth = 2.5;
    for (const [side, colour] of ['#e8364f', '#9c1f3f'].entries()) {
      c.beginPath();
      for (let i = 0; i < n; i++) {
        if ((i % 3 ? 0 : 1) !== side) continue;
        let d = ((i + 0.5) / n) * round;
        const deep = (16 + ((i * 7) % 5) * 9) * (feel.calm ? 0.7 : 0.4 + hurt * 0.6), skew = ((i % 3) - 1) * 9;
        const [px, py, ux, uy] = d < w ? [x + d, y, 1, 0] : (d -= w) < h ? [x + w, y + d, 0, 1] : (d -= h) < w ? [x + w - d, y + h, -1, 0] : [x, y + h - (d - w), 0, -1];
        c.moveTo(px - ux * half, py - uy * half); c.lineTo(px + ux * half, py + uy * half); c.lineTo(px - uy * deep + ux * skew, py + ux * deep + uy * skew); c.closePath();
      }
      c.fillStyle = colour; c.fill(); c.stroke();
    }
    c.globalAlpha = 1;
  }

  function drawEffects(dt) {
    for (const k of cracks) {
      k.t += dt / k.dur;
      if (k.t >= 1) continue;
      const show = feel.calm ? 1 : Math.min(1, k.t * 7);
      c.globalAlpha = Math.min(1, (1 - k.t) * 1.8) * (feel.calm ? 0.45 : 1); c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath();
      for (const { from, line } of k.lines) { if (show < from) continue; const upto = Math.max(2, Math.ceil(line.length * show)); for (let i = 0; i < Math.min(upto, line.length); i++) i ? c.lineTo(line[i][0], line[i][1]) : c.moveTo(line[i][0], line[i][1]); }
      c.strokeStyle = LEAD; c.lineWidth = 6; c.stroke(); c.strokeStyle = k.colour; c.lineWidth = 2.2; c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = cracks.length - 1; i >= 0; i--) if (cracks[i].t >= 1) cracks.splice(i, 1);
    for (const p of [...shards]) {
      p.t += dt / p.dur;
      if (p.t >= 1) { shards.splice(shards.indexOf(p), 1); continue; }
      p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = 1 - p.t * p.t;
      c.fillStyle = p.colour; c.strokeStyle = LEAD; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-p.r, p.r * 0.6); c.lineTo(p.r * 0.2, -p.r); c.lineTo(p.r, p.r * 0.5); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    c.globalAlpha = 1;
    for (const o of [...orbs]) {
      o.t += dt / (o.t < 0 ? 1 : o.dur);
      if (o.t >= 1) { orbs.splice(orbs.indexOf(o), 1); continue; }
      if (o.t < 0) continue;
      if (o.kind === 'bottle') {
        // Up to the porch, then bump, bump, bump down the steps
        const up = 0.26, door = stair(RULES.steps - 0.4);
        let x, y;
        if (o.t < up) { const k = o.t / up; x = o.from.x + (door.x - o.from.x) * k; y = o.from.y + (door.y - 20 - o.from.y) * k - Math.sin(k * Math.PI) * 40; } else {
          const k = (o.t - up) / (1 - up), pos = RULES.steps - 0.4 - k * (RULES.steps + 0.9), s = stair(pos); x = s.x; y = s.y - 14 - Math.abs(Math.sin(k * Math.PI * 5)) * 26;
        }
        sprite('bottle', x, y, tall() * 0.42, { angle: -o.t * 22 });
        continue;
      }
      const p = people.get(o.who);
      if (!p) continue;
      const s = stair(p.pos), to = { x: s.x, y: s.y - tall() * 0.6 }, k = o.t * o.t * (3 - 2 * o.t);
      const x = o.from.x + (to.x - o.from.x) * k + Math.sin(k * Math.PI) * (o.from.x < W / 2 ? -30 : 30), y = o.from.y + (to.y - o.from.y) * k;
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; c.fillStyle = o.colour; c.beginPath(); c.arc(x, y, cell * 0.28, 0, 7); c.fill(); c.restore();
      sprite(o.med, x, y, cell * 0.36, { angle: o.t * 9 });
    }
    if (strike) {
      strike.t += dt / 0.55;
      if (strike.t >= 1) strike = null; else {
        const k = strike.t, down = clamp(k / 0.55), a = -1.9 + down * down * 2.1;
        c.save(); c.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; c.translate(strike.x + cell * 1.7, strike.y + cell * 1.2); c.rotate(a);
        sprite('pestle', -cell * 1.7, -cell * 1.2, cell * 3.6, { angle: -0.35 }); c.restore();
        if (k > 0.52 && !strike.done) { strike.done = true; hit(0.85, { x: strike.x, y: strike.y }); light(0.5, '#ffe58a'); crack(strike, cell * 4.2, GOLD); }
      }
    }
    for (const f of [...floats]) {
      f.t += dt / f.dur;
      if (f.t >= 1) { floats.splice(floats.indexOf(f), 1); continue; }
      c.globalAlpha = f.t > 0.7 ? (1 - f.t) / 0.3 : 1;
      if (f.pane) { drawPane(f); c.globalAlpha = 1; continue; }
      if (f.ring) { c.strokeStyle = '#fff'; c.lineWidth = 5 * (1 - f.t); c.beginPath(); c.arc(f.x, f.y, cell * (0.3 + f.t * 0.7), 0, 7); c.stroke(); } else outlined(f.text, f.x, f.y - out(f.t) * 34, f.size * (feel.calm ? 1 : f.link ? 1 + Math.max(0, 0.14 - f.t) * 2.5 : Math.min(1, 0.6 + f.t * 4)), f.colour);
      c.globalAlpha = 1;
    }
    for (const s of [...speech]) {
      s.t += dt / s.dur;
      if (s.t >= 1) { speech.splice(speech.indexOf(s), 1); continue; }
      const size = clamp(scene.w * 0.036, 15, 21), most = Math.min(scene.w * 0.62, 330);
      c.font = `700 ${size}px Barlow, sans-serif`;
      const lines = []; let line = '';
      for (const word of s.text.split(' ')) { const next = line ? `${line} ${word}` : word; if (c.measureText(next).width > most) { lines.push(line); line = word; } else line = next; }
      lines.push(line);
      const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 22, h = lines.length * size * 1.2 + 14;
      const x = scene.x + scene.w - w - 10, y = scene.y + scene.h - h - 12; // in the garden, under the steps
      c.globalAlpha = Math.min(1, s.t * 12, (1 - s.t) * 6);
      c.fillStyle = PAPER; c.strokeStyle = LEAD; c.lineWidth = 3; round(x, y, w, h, 10); c.fill(); c.stroke();
      c.fillStyle = LEAD; c.textAlign = 'left'; c.textBaseline = 'middle';
      lines.forEach((l, i) => c.fillText(l, x + 11, y + 8 + size * (0.6 + i * 1.2)));
      c.globalAlpha = 1;
    }
  }
  /** A streak, set in a leaded pane up in the sky. */
  function drawPane(f) {
    const pop = feel.calm ? 1 : 1 + Math.max(0, 0.14 - f.t) * 5, h = f.size * 1.5;
    c.font = `700 ${f.size}px ${SHOUT}`;
    const w = c.measureText(f.text).width + h * 1.5, x = scene.x + Math.max(w / 2 + 12, scene.w * 0.42), y = scene.y + (wide ? Math.max(H < 520 ? 112 : 150, scene.h * 0.2) : 140);
    c.save(); c.translate(x, y); c.scale(pop, pop);
    const n = 7, slope = h * 0.42, panes = ['#1fb7b0', '#f59a1c', '#a0319c', '#ffc62e', '#a0319c', '#f59a1c', '#1fb7b0'];
    c.lineJoin = 'round'; c.strokeStyle = LEAD;
    c.beginPath(); c.moveTo(-w / 2 - slope, 0); c.lineTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(w / 2 + slope, 0); c.lineTo(w / 2, h / 2); c.lineTo(-w / 2, h / 2); c.closePath();
    c.lineWidth = 9; c.stroke(); c.lineWidth = 4; c.strokeStyle = GOLD; c.stroke(); c.save(); c.clip();
    c.strokeStyle = LEAD; c.lineWidth = 2.5;
    for (let i = 0; i < n; i++) { const a = -w / 2 - slope + ((w + slope * 2) * i) / n, b = a + (w + slope * 2) / n, lean = i % 2 ? 7 : -7; c.fillStyle = panes[i]; c.beginPath(); c.moveTo(a - (i ? lean : 0), -h / 2); c.lineTo(b + lean, -h / 2); c.lineTo(b - lean, h / 2); c.lineTo(a + (i ? lean : 0), h / 2); c.closePath(); c.fill(); c.stroke(); }
    c.restore(); outlined(f.text, 0, 2, f.size, '#fff'); c.restore();
  }
  function outlined(text, x, y, size, colour) {
    c.font = `700 ${size}px ${SHOUT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = LEAD; c.lineWidth = size * 0.24; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y);
  }

  ({ length: rows } = SHIFTS[0].shape);
  return {
    resize, reset, act, draw, pick, setLook,
    get board() { return { left, top, right: left + cols * cell, bottom: top + rows * cell, cell, tray, wide, scene }; },
    set cursor(i) { cursor = i; }, get cursor() { return cursor; },
    set held(i) { held = i; }, get held() { return held; },
    /** Whether cured customers say their line. */
    set chatty(on) { chatty = on; },
    /** A pill being pulled: { i, x, y } in cells. */
    set drag(d) { drag = d; },
    /** The swipe to suggest: { a, way, after } in seconds of doing nothing. */
    set hint(h) { hint = h; },
    get busy() { return orbs.some((o) => o.kind === 'bottle') || strike !== null; },
  };
}

/** A rose window, painted once: it stands behind the cured, behind long chains,
 *  and fills the sky for Maximum Daily Dose. */
function rose() {
  const t = document.createElement('canvas'), k = t.getContext('2d');
  t.width = t.height = 560; k.translate(280, 280); k.lineJoin = 'round'; k.strokeStyle = LEAD;
  const ring = (n, r0, r1, colours, turn = 0) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * Math.PI * 2, half = Math.PI / n, mid = (r0 + r1) / 2;
      // A petal: a point at the middle, round at the far end
      k.beginPath(); k.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      k.quadraticCurveTo(Math.cos(a - half) * mid, Math.sin(a - half) * mid, Math.cos(a - half * 0.86) * r1 * 0.9, Math.sin(a - half * 0.86) * r1 * 0.9);
      k.quadraticCurveTo(Math.cos(a) * r1 * 1.09, Math.sin(a) * r1 * 1.09, Math.cos(a + half * 0.86) * r1 * 0.9, Math.sin(a + half * 0.86) * r1 * 0.9);
      k.quadraticCurveTo(Math.cos(a + half) * mid, Math.sin(a + half) * mid, Math.cos(a) * r0, Math.sin(a) * r0);
      k.fillStyle = colours[i % colours.length]; k.fill(); k.lineWidth = 5; k.stroke();
      k.beginPath(); k.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); k.lineTo(Math.cos(a) * r1 * 0.97, Math.sin(a) * r1 * 0.97); k.lineWidth = 2; k.stroke();
    }
  };
  const disc = (r, colour) => { k.beginPath(); k.arc(0, 0, r, 0, 7); k.fillStyle = colour; k.fill(); };
  disc(278, LEAD); disc(270, GOLD); disc(262, LEAD); disc(256, '#2b1a55');
  ring(16, 168, 256, ['#1fb7b0', '#7a35c9', '#35e0d2', '#c23a9a']);
  disc(172, LEAD); disc(166, '#f0a52a'); disc(160, LEAD); disc(155, '#1a4f78');
  ring(12, 72, 155, ['#35e0d2', '#ffc62e', '#1fb7b0'], 0.5);
  disc(74, LEAD); disc(68, '#8ff7ea'); ring(8, 14, 66, ['#ffe58a', '#ffb52e']); disc(17, LEAD); disc(12, '#fff8dc');
  // Uneven glass
  k.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 40; i++) { const a = i * 2.4, r = (i * 53) % 250; k.fillStyle = i % 2 ? 'rgba(255,255,255,.1)' : 'rgba(21,10,38,.12)'; k.beginPath(); k.moveTo(Math.cos(a) * r, Math.sin(a) * r); k.lineTo(Math.cos(a + 0.3) * (r + 70), Math.sin(a + 0.3) * (r + 70)); k.lineTo(Math.cos(a + 0.5) * r, Math.sin(a + 0.5) * r); k.fill(); }
  return t;
}
