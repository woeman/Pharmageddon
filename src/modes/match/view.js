// Draws Bitter Pill as stained glass, and acts out the beats sim.js returns.
// The paintings are in assets/match.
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

export function createView(canvas, { calm = false, look = 1, curedLine = () => '' } = {}) {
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
  let backdrop = null, shelf = null;
  let shake = 0, flash = 0, flashColour = '#fff', strike = null, heroKick = 0, sugarGlow = 0;
  const lean = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  let way = 'down', anyBottle = false;
  const pills = new Map(), people = new Map();
  const shards = [], orbs = [], floats = [], beams = [], speech = [];
  let chatty = true;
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
      cell = Math.min((H - tray - 26) / rows, (W * 0.5) / cols, 92);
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
    paintBackdrop(); paintShelf();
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
    for (const list of [shards, orbs, floats, beams, speech]) list.length = 0;
    pills.clear(); people.clear();
    ({ cols, rows, open } = g);
    way = 'down'; lean.tx = 0; lean.ty = 0; held = null; hint = null; idle = 0; drag = null;
    resize();
    g.cells.forEach((p, i) => {
      if (!p) return;
      const { x, y } = spot(i), s = addPill(p, x, calm ? y : y - rows - 1);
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

  // Long chain reactions gather pace, so nobody waits for one to finish.
  let chain = 1;
  const speedy = () => 1 / (1 + 0.42 * (chain - 1));
  /** Play one beat. Returns how long to wait before the next. */
  function act(e) {
    idle = 0; hint = null;
    chain = e.type === 'clear' ? e.chain : e.type === 'roll' ? chain : 1;
    if (e.type !== 'clear') crowd(e.now.folk); // doses land with the pills, not before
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
      case 'roll': {
        setLean(e.lean);
        let longest = 0;
        const [dx, dy] = WAYS[e.lean];
        const roll = (s, x, y) => {
          const far = Math.abs(x - s.x) + Math.abs(y - s.y), dur = (calm ? 0.12 : 0.13 + 0.055 * far) * speedy();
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
        shake = Math.max(shake, 0.35);
        for (const p of people.values()) if (p.state === 'zombie') p.hit = 1;
        return 0.55;
      }
      case 'climb': {
        for (const i of e.inside) {
          const p = people.get(i.id);
          if (p) { p.state = 'inside'; p.to = RULES.steps; p.t = 0; }
          if (!i.braced) { shake = 0.6; flash = 0.5; flashColour = '#e8364f'; }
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

  function setLean(w) { way = w; [lean.tx, lean.ty] = WAYS[w]; if (!calm) { lean.vx += lean.tx * 9; lean.vy += lean.ty * 9; } }

  function clear(e) {
    const by = {};
    let mid = { x: 0, y: 0 };
    for (const p of e.gone) {
      pills.delete(p.id);
      const q = spot(p.i), s = toScreen(q.x, q.y), colour = p.kind === 'cone' ? '#ff8a2b' : p.power === 'sugar' ? '#ffd9f4' : GLOW[p.med];
      mid.x += s.x / e.gone.length; mid.y += s.y / e.gone.length;
      burst(s, colour, calm ? 2 : e.gone.length > 14 ? 4 : 7);
      if (p.med) (by[p.med] ??= []).push(s);
    }
    for (const m of e.made) { const q = spot(m.i), s = addPill(m, q.x, q.y); s.size = 0.2; floats.push({ ...toScreen(q.x, q.y), text: '', ring: true, t: 0, dur: 0.5 }); }
    for (const l of e.lines) { const q = spot(l.i); beams.push({ kind: 'line', x: q.x, y: q.y, across: WAYS[l.way][0] !== 0, t: 0, dur: 0.42 }); }
    for (const l of e.bursts) { const q = spot(l.i); beams.push({ kind: 'burst', x: q.x, y: q.y, t: 0, dur: 0.45 }); shake = Math.max(shake, 0.25); }
    if (e.sugar) sugarGlow = 1;
    if (e.lines.length) shake = Math.max(shake, 0.2);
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
      for (const q of e.cured) {
        const p = people.get(q.id);
        if (!p) continue;
        p.state = 'cured'; p.t = 0; p.pays = q.pays; p.hit = 0;
        const s = stair(q.pos);
        floats.push({ x: s.x, y: s.y - tall() * 1.15, text: `+$${q.pays}`, colour: GOLD, size: 30, t: 0, dur: 1.3 });
        burst({ x: s.x, y: s.y - tall() * 0.5 }, '#fff3b0', 16);
        const line = chatty && curedLine(q.type);
        if (line) { speech.length = 0; speech.push({ text: line, who: p, t: 0, dur: 2.6 }); }
      }
    });
    if (e.chain > 1) floats.push({ x: clamp(mid.x, left + 90, left + cols * cell - 90), y: mid.y, text: CHAIN[Math.min(e.chain, CHAIN.length - 1)], colour: '#fff', size: 26 + e.chain * 3, t: 0, dur: 0.95 });
    return (e.lines.length || e.bursts.length ? 0.3 : 0.2) * speedy() + (e.cured.length ? 0.22 : 0);
  }
  const timers = [];
  function later(wait, run) { if (wait) timers.push({ wait, run }); else run(); }

  function burst(s, colour, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = 60 + Math.random() * 210;
      shards.push({ x: s.x, y: s.y, vx: Math.cos(a) * v + lean.tx * 90, vy: Math.sin(a) * v - 70 + lean.ty * 60, r: 3 + Math.random() * cell * 0.13, a, va: (Math.random() - 0.5) * 14, t: 0, dur: 0.45 + Math.random() * 0.4, colour });
    }
    if (shards.length > 260) shards.splice(0, shards.length - 260);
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
    if (calm) { lean.x = lean.tx * 0.3; lean.y = 0; } else {
      // The shop swings over, then settles with a slight lean.
      for (const [p, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { lean[v] += ((lean[t] * 0.42 - lean[p]) * 95 - lean[v] * 9) * dt; lean[p] += lean[v] * dt; }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(backdrop, 0, 0);
    shake = Math.max(0, shake - dt * 1.6);
    const sh = calm ? 0 : shake * 9;
    c.setTransform(dpr, 0, 0, dpr, Math.sin(clock * 71) * sh * dpr, Math.cos(clock * 57) * sh * dpr);
    c.imageSmoothingQuality = 'medium';
    drawSteps(dt, quiet);
    drawShelf(dt, armed);
    drawEffects(dt);
    if (flash > 0) { c.globalAlpha = Math.min(1, flash) * 0.55; c.fillStyle = flashColour; c.fillRect(-20, -20, W + 40, H + 40); c.globalAlpha = 1; flash -= dt * 1.5; }
  }

  function drawSteps(dt, quiet) {
    c.save(); c.beginPath(); c.rect(scene.x - 10, scene.y - 10, scene.w + 10, scene.h + 10); c.clip();
    // Light turning slowly through the glass sun
    if (!calm) {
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
      const sway = calm ? 0 : p.state === 'zombie' ? Math.sin(clock * 1.7 + p.sway) * 0.045 : Math.sin(clock * 9) * 0.03;
      const tumble = gap < -0.1 ? -0.35 : 0, pop = p.state === 'cured' ? 1 + Math.max(0, 0.3 - p.t) : 1 + p.hit * 0.08;
      c.globalAlpha = 1 - indoors;
      if (sugarGlow > 0 && p.state === 'zombie') { c.save(); c.globalAlpha = sugarGlow * 0.6; c.fillStyle = `hsl(${(clock * 400 + p.id * 60) % 360} 95% 75%)`; c.beginPath(); c.ellipse(s.x, s.y - tallness * 0.5, tallness * 0.45, tallness * 0.6, 0, 0, 7); c.fill(); c.restore(); }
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
      const bob = calm ? 0 : Math.abs(Math.sin(clock * 4)) * 3, ax = x + w + 1, ay = y - 3 - bob;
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

  function drawEffects(dt) {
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
        if (k > 0.52 && !strike.done) { strike.done = true; shake = 0.9; flash = 0.6; flashColour = '#ffe58a'; }
      }
    }
    for (const f of [...floats]) {
      f.t += dt / f.dur;
      if (f.t >= 1) { floats.splice(floats.indexOf(f), 1); continue; }
      c.globalAlpha = f.t > 0.7 ? (1 - f.t) / 0.3 : 1;
      if (f.ring) { c.strokeStyle = '#fff'; c.lineWidth = 5 * (1 - f.t); c.beginPath(); c.arc(f.x, f.y, cell * (0.3 + f.t * 0.7), 0, 7); c.stroke(); } else outlined(f.text, f.x, f.y - out(f.t) * 34, f.size * Math.min(1, 0.6 + f.t * 4), f.colour);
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
