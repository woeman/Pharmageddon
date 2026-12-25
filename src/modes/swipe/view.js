// Draws Pop Goes the Blister on a canvas. Everything is in the rules' units
// (160 tall, x = 0 in the middle), scaled up to the screen.
import { ZOMBIES } from '../../shared/zombies.js';
import { drawFolk, drawHero } from '../../shared/sprites.js';
import { feel, impact } from '../../shared/epic.js';
import { WORLD, RULES, height } from './config.js';
import { folkX, floorLife } from './sim.js';

// Black ink on cream paper, with vermilion as the only loud colour. Teal means medicine.
const INK = '#1a1716', RED = '#d23a22';
const TAU = Math.PI * 2;
const FONT = '"Bangers", "Impact", sans-serif';
const { ground: GROUND, tall: TALL } = WORLD;

const TEAL = '#2fd0c0', DEEP = '#0f7f78', GOLD = '#ffc21a', PAPER = '#fff6e6';

// ---- Brushwork, made once -------------------------------------------------
const noise = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
/** Ink dropped from a height, about 1 across: a blot, its fingers and its spray. */
const SPLATS = Array.from({ length: 4 }, (_, n) => {
  const p = new Path2D(), pts = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, far = i % 2 ? 0.27 + noise(n * 50 + i) * 0.08 : 0.34 + noise(n * 70 + i) ** 3 * 0.34; pts.push([Math.cos(a) * far, Math.sin(a) * far]); }
  pts.forEach(([x, y], i) => { const [nx, ny] = pts[(i + 1) % pts.length]; if (!i) p.moveTo((x + nx) / 2, (y + ny) / 2); else p.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); });
  p.closePath();
  for (let i = 0; i < 11; i++) { const a = noise(n * 90 + i) * TAU, far = 0.5 + noise(n * 30 + i) * 0.36, r = 0.012 + noise(n * 20 + i) ** 2 * 0.045, x = Math.cos(a) * far, y = Math.sin(a) * far; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
  return p;
});
/** One pull of a wide brush, from (0, 0) to (1, 0), about 1 thick. It runs dry at the end. */
const STROKE = (() => {
  const p = new Path2D(), hairs = 15, edge = (i) => (i / hairs - 0.5) * (0.92 + noise(i) * 0.08);
  for (let i = 0; i < hairs; i++) {
    const y0 = edge(i), y1 = edge(i + 1), end = 0.74 + noise(i + 40) * 0.26, start = noise(i + 80) * 0.018, bow = (x) => Math.sin(x * Math.PI) * -0.07;
    p.moveTo(start, y0 + bow(start)); p.quadraticCurveTo(0.45, y0 - 0.1, end * 0.8, y0 + bow(end * 0.8));
    p.lineTo(end, (y0 + y1) / 2 + bow(end)); p.lineTo(end * 0.8, y1 + bow(end * 0.8) + 0.012);
    p.quadraticCurveTo(0.45, y1 - 0.085, start, y1 + bow(start) + 0.012); p.closePath();
  }
  return p;
})();

const art = {};
const paintings = ['toad-leap', 'toad-puff', 'toad-sit', 'ibis-up', 'ibis-down', 'south-bank-tall', 'south-bank-wide'];

// Foil print, tablet and shine for each medicine. Teal always means healing.
const LOOKS = {
  nozombitol: { band: RED, pill: '#2fd0c0', shine: '#c9fff6', name: 'NOZOMBITOL' },
  shufflease: { band: '#4a4440', pill: '#8fe9ff', shine: '#ffffff', name: 'SHUFFLEASE' },
  placebolol: { band: '#f0a530', pill: '#fff3dc', shine: '#ffffff', name: 'PLACEBOLOL' },
  resurrectalol: { band: '#ffd23c', pill: '#ffc21a', shine: '#fff8c8', name: '' },
};

export function createView(canvas, { curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, k = 1, width = 74, backdrop = null;
  let clock = 0, loud = true, landed = true, flash = 0, slam = 0, word = null, tide = null, runs = 0, throwing = 0, side = 1, cheer = 0;
  const floats = [], bits = [], scraps = [], strokes = new Map(), hits = new Map(), tongues = [], splats = [], rings = [], slashes = [];
  const petals = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.05, r: Math.random() * 6 }));

  for (const name of paintings) {
    const img = new Image();
    img.onload = () => { art[name] = img; if (name.startsWith('south')) paintBackdrop(); };
    img.src = new URL(`../../../assets/swipe/${name}.webp`, import.meta.url);
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    k = H / TALL || 1;
    width = W / k || 74;
    paintBackdrop();
  }
  /** Cover the screen, with the edge of the paving a little behind their feet. */
  function paintBackdrop() {
    if (!W || !H) return;
    const wide = W / H > 1;
    const img = art[wide ? 'south-bank-wide' : 'south-bank-tall'];
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr);
    b.fillStyle = '#f5e8d2'; b.fillRect(0, 0, W, H);
    b.fillStyle = '#ddd0b9'; b.fillRect(0, (GROUND - 6) * k, W, H);
    if (!img) return;
    const edge = wide ? 0.817 : 0.82, line = (GROUND - 7) * k;
    const scale = Math.max(W / img.width, line / (img.height * edge), (H - line) / (img.height * (1 - edge)));
    b.imageSmoothingQuality = 'high';
    b.drawImage(img, (W - img.width * scale) / 2, line - img.height * edge * scale, img.width * scale, img.height * scale);
  }

  const toUnits = (px, py) => ({ x: (px - W / 2) / k, y: py / k });

  // ---- Reactions --------------------------------------------------------
  function float(text, x, y, { colour = '#fff', size = 5, life = 0.9, chat = false, cure = false } = {}) {
    size = Math.max(size, 14 / k); // still legible on a phone held sideways
    c.font = `${size}px ${FONT}`;
    const half = Math.min(width / 2, c.measureText(text).width / 2 + 2);
    floats.push({ text, x: Math.max(half - width / 2, Math.min(width / 2 - half, x)), y: Math.max(26, y), colour, size, life, chat, cure, age: 0 });
  }
  function burst(x, y, colours, n, power = 1) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 200 - bits.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (12 + Math.random() * 34) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 16, r: 0.6 + Math.random() * 1.1, colour: colours[i % colours.length], age: 0 });
    }
  }
  /** Feel it, unless it's the pretend player behind the title. */
  function thump(weight, x, y, options) { if (loud) impact.hit(weight, { at: { x: W / 2 + x * k, y: y * k }, ...options }); }
  const splat = (x, y, size, colour = INK, { life = 0.5, wait = 0, back = true } = {}) => { if (splats.length < 14) splats.push({ x, y, size, colour, life, back, age: -wait, turn: Math.random() * TAU, shape: SPLATS[Math.floor(Math.random() * SPLATS.length)] }); };
  /** A circle in one breath of the brush. */
  const ring = (x, y, r, colour, { life = 0.6, wait = 0, fat = 0.26, heart = null } = {}) => { if (rings.length < 8) rings.push({ x, y, r, colour, life, fat, heart, age: -wait, turn: Math.random() * TAU }); };
  /** Lettering on the sky, behind everything that matters. */
  const write = (text, { size = 13, ink = INK, colour = PAPER, seal = true } = {}) => { word = { text, size, ink, colour, seal, age: 0 }; };

  function cured(e, x, top) {
    const kind = ZOMBIES[e.z.type], tall = height(kind), y = GROUND - tall * 0.52, hot = Math.min(1, (e.combo ?? 0) / 40);
    const wait = tide?.age === 0 ? 0.1 + ((x + width / 2) / width) * 0.35 : slam > 0.7 ? 0.28 : 0;
    if (kind.boss) {
      splat(x, y, 76, INK, { life: 0.9 }); splat(x + 9, y - 12, 40, RED, { life: 0.9, wait: 0.08 }); splat(x - 14, y + 4, 30, GOLD, { life: 0.8, wait: 0.12 });
      ring(x, y, 31, INK, { life: 1.3, fat: 0.3, heart: TEAL });
      burst(x, y, [INK, INK, RED, TEAL, GOLD], 50, 2.1);
      thump(1, x, y);
      if (loud) { impact.slow(0.9, 0.25); flash = impact.flash(0.5); write('BY-LAW REPEALED!', { size: 13, ink: RED }); }
      return;
    }
    splat(x, y, tall * (1.05 + hot * 0.5), INK, { wait }); if (hot > 0.35) splat(x + 5, y - 5, tall * 0.7 * hot, RED, { wait: wait + 0.05 });
    ring(x, y, tall * (0.56 + hot * 0.16), TEAL, { wait, life: 0.55 + hot * 0.15 });
    burst(x, top + 12, [INK, TEAL, INK, '#b6ff5c', PAPER], 9 + Math.round(hot * 9), 1 + hot * 0.4);
    thump(e.tier || e.last ? 0.6 : 0.18 + hot * 0.12, x, y);
    if (e.last && loud) impact.slow(0.7, 0.35);
    if (e.tier) write(`${e.combo} IN A ROW`, { size: 14 + Math.min(4, e.tier * 0.7), ink: e.tier > 3 ? RED : INK });
  }

  function react(e, { quiet = false } = {}) {
    loud = !quiet;
    const z = e.z;
    const zx = z && (z.y >= 1 ? z.side * WORLD.stall : z.x), top = z && GROUND - height(ZOMBIES[z.type]);
    switch (e.type) {
      case 'throw': if (!e.intern) { side = e.pack.vx < 0 ? -1 : 1; throwing = 1; } break;
      case 'pop': {
        const look = LOOKS[e.med];
        burst(e.x, e.y, [look.shine, INK, look.pill], 4, 0.9);
        if (splats.length < 14) splat(e.x, e.y, 7, look.pill, { life: 0.25, back: false });
        break;
      }
      case 'course':
        if (e.oneStroke) {
          float('WHOLE COURSE, ONE SWIPE!', e.x, e.y - 10, { colour: '#ffe45c', size: 6.4, life: 1.1 });
          burst(e.x, e.y, [INK, '#ffe45c', PAPER, TEAL], 20, 1.7);
          slashes.push({ x: e.x, y: e.y, a: e.pack.a, long: e.pack.cols * RULES.pitch + 34, age: 0 });
          thump(0.45, e.x, e.y);
        } else float('COURSE FINISHED', e.x, e.y - 7, { colour: '#7df3e6', size: 4.6 });
        float(`+$${e.amount}`, e.x, e.y, { colour: '#ffd23c', size: 5.4 });
        scraps.push({ x: e.x, y: e.y, vx: e.pack.vx * 0.5, vy: -20, a: 0, age: 0, pack: e.pack });
        break;
      case 'landed': if (e.left) scraps.push({ x: e.x, y: GROUND + 2, vx: 0, vy: -14, a: 0, age: 0 }); break;
      case 'dose': hits.set(z.id, 1); break;
      case 'cure':
        cured(e, zx, top);
        if (!floats.some((f) => f.age < 0.3 && f.cure && Math.abs(f.x - zx) < 16)) float(e.caught ? 'ON THE FULL!' : 'CURED!', zx, top - 3, { colour: e.caught ? '#ffe45c' : '#b6ff5c', size: 4.4, cure: true });
        break;
      case 'nothing': float('NOTHING HAPPENED', zx, top - 2, { colour: '#e8dcf5', size: 3.6 }); break;
      case 'believed': float('SUGAR PILL! HE BELIEVED', zx, top - 9, { colour: '#ffd9a0', size: 4.2, life: 1.2 }); break;
      case 'sale':
        float(`+$${e.amount}`, z.side * 14, GROUND - 26, { colour: '#ffe45c', size: 5.4 });
        if ((Math.random() < 0.3 || ZOMBIES[z.type].boss) && !floats.some((f) => f.chat)) float(curedLine(z.type), z.side * 12, GROUND - 36, { size: 4, life: 1.8, chat: true });
        break;
      case 'raid':
        thump(0.85, z.side * 10, GROUND - 10);
        for (const [dx, dy, size] of [[0.5, 84, 52], [0.42, 56, 30], [0.52, 112, 40], [0.5, 30, 24]]) splat(z.side * width * dx, dy, size, INK, { life: 0.9, back: false });
        splat(z.side * 9, GROUND - 14, 34, RED, { life: 0.8 });
        float('SHELF RAIDED!', z.side * 14, GROUND - 32, { colour: '#ff5a4a', size: 6, life: 1.2 });
        burst(z.side * 8, GROUND - 14, [RED, INK, INK], 22, 1.4);
        break;
      case 'toad': thump(0.7, e.x, e.y); splat(e.x, e.y, 44, '#6f7a2a', { life: 0.8, back: false }); splat(e.x, e.y, 26, '#b7c94a', { life: 0.8, back: false }); burst(e.x, e.y, ['#b7c94a', '#e8e08a', '#6f7a2a'], 22, 1.5); break;
      case 'gulp': tongues.push({ x: e.x, y: e.y - 8, to: e.to, age: 0 }); break;
      case 'shoo': burst(e.x, e.y, ['#fffaf0', '#d8d2c4', '#2a2030'], 12, 1); float('SHOO!', e.x, e.y - 8, { size: 5 }); break;
      case 'stolen': float(e.amount ? `BIN CHICKEN STOLE $${e.amount}` : 'NOTHING TO STEAL', e.x, e.y - 12, { colour: '#ff5a4a', size: 4.8, life: 1.3 }); break;
      case 'boing': burst(e.x, e.y, ['#fff', '#c9c2d8'], 3, 0.6); break;
      case 'brolly': float('BY-LAW 14: NO FALLING MEDICINE', zx, top - 14, { size: 3.8, life: 1.4 }); break;
      case 'comboLost': float('STREAK LOST', 0, 44, { colour: '#ffb0a8', size: 4.4 }); break;
      case 'golden': slam = 1; landed = false; splat(e.x, e.y, 40, GOLD, { life: 0.5 }); burst(e.x, e.y, ['#ffd23c', '#fff8c8', INK], 24, 2); thump(0.4, e.x, e.y, { still: false }); break;
      case 'legend':
        tide = { age: 0 }; flash = impact.flash(0.7);
        ring(0, GROUND - 24, 40, INK, { life: 1.5, fat: 0.24, heart: TEAL });
        break;
      case 'closed': runs = 0.001; break;
      case 'sessionEnd': cheer = 4; break;
    }
  }

  /** Follow a finger. `null` ends the stroke; its trail fades by itself. */
  function trail(id, at) {
    if (!at) { const s = strokes.get(id); if (s) { strokes.delete(id); strokes.set(Symbol('old'), s); } return; }
    if (!strokes.has(id)) strokes.set(id, []);
    strokes.get(id).push({ ...at, t: clock });
  }

  // ---- Frame ------------------------------------------------------------
  function draw(s, dt, { hint = false } = {}) {
    clock += dt;
    const fade = (v, rate) => Math.max(0, v - dt * rate);
    flash = fade(flash, 2.4); slam = fade(slam, 1); throwing = fade(throwing, 3); cheer = fade(cheer, 1);
    if (runs) runs = Math.min(1, runs + dt / 1.3);
    if (!landed && slam < 0.715) land();
    for (const [id, v] of hits) v - dt * 7 > 0 ? hits.set(id, v - dt * 7) : hits.delete(id);
    for (const z of s.folk) z.x = folkX(s, z);

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    if (loud) impact.camera(c, W, H);
    if (backdrop) c.drawImage(backdrop, 0, 0, W, H);
    c.translate(W / 2, 0); c.scale(k, k);

    if (word) drawWord(dt);
    if (tide) drawTide(dt);
    drawPetals(dt);
    drawSplats(dt, true);
    drawRings(dt);
    for (const f of s.fizz) drawFizz(f);
    drawStaff(s);
    for (const z of [...s.folk].sort((a, b) => a.row - b.row || a.id - b.id)) drawOne(z);
    drawStall(s);
    for (const t of s.tablets) if (t.floor) drawTablet(t, floorLife(s));
    for (const t of s.toads) if (t.state === 'soon' || t.state === 'sit') drawToad(t);
    drawTongues(dt);
    drawScraps(dt);
    for (const p of s.packs) drawPack(p);
    if (hint) drawHint(s);
    for (const t of s.tablets) if (!t.floor) drawTablet(t);
    for (const b of s.birds) drawBird(b);
    for (const t of s.toads) if (t.state !== 'soon' && t.state !== 'sit') drawToad(t);
    drawBits(dt);
    drawSplats(dt, false);
    drawSlashes(dt);
    if (slam) drawGolden();
    drawTrails();
    if (s.wash > 0) drawWash(s);
    if (runs) drawRuns();
    c.restore();
    c.setTransform(dpr * k, 0, 0, dpr * k, (dpr * W) / 2, 0);
    if (flash && !feel.calm) { c.fillStyle = `rgba(255,250,236,${flash})`; c.fillRect(-width / 2, 0, width, TALL); }
    drawFloats(dt);
  }

  const at = (x, y, scale, paint, angle = 0) => {
    c.save(); c.translate(x, y); if (angle) c.rotate(angle); c.scale(scale, Math.abs(scale)); paint(); c.restore();
  };
  function shadow(x, y, r) { c.fillStyle = 'rgba(26,23,22,.3)'; c.beginPath(); c.ellipse(x, y, r, r * 0.22, 0, 0, TAU); c.fill(); }

  function drawOne(z) {
    const kind = ZOMBIES[z.type], y = GROUND + z.row * 4, tall = height(kind);
    shadow(z.x, y, tall * 0.28);
    const flip = z.side < 0; // paintings walk left
    at(z.x, y, tall / 100, () => drawFolk(c, kind.look, {
      time: clock, phase: z.phase, cured: z.kind === 'customer', skin: z.skin, hit: feel.calm ? 0 : hits.get(z.id) ?? 0, flip,
    }));
    if (z.brolly) drawBrolly(z.x, y - tall * 1.16, tall * 0.46);
    if (z.kind !== 'zombie') return;
    const w = kind.boss ? 24 : 11, top = y - tall * 1.22 - (z.brolly ? 7 : 0);
    c.fillStyle = INK; c.beginPath(); c.roundRect(z.x - w / 2 - 0.6, top - 0.6, w + 1.2, 2.8, 0.8); c.fill();
    const pips = z.maxDoses <= 6 ? z.maxDoses : 1;
    for (let i = 0; i < pips; i++) {
      const full = pips === 1 ? z.doses / z.maxDoses : Math.max(0, Math.min(1, z.doses - i));
      c.fillStyle = '#b9ac98'; c.fillRect(z.x - w / 2 + (i * w) / pips + 0.2, top, w / pips - 0.4, 1.6);
      c.fillStyle = RED; c.fillRect(z.x - w / 2 + (i * w) / pips + 0.2, top, (w / pips - 0.4) * full, 1.6);
    }
  }
  function drawBrolly(x, y, r) {
    c.lineWidth = 1; c.strokeStyle = INK; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + r * 0.9); c.stroke();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? '#d8cfc0' : '#3a3532';
      const a0 = Math.PI + (i * Math.PI) / 4, a1 = a0 + Math.PI / 4;
      c.beginPath(); c.moveTo(x, y - r * 0.62); c.lineTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r * 0.6);
      c.quadraticCurveTo(x + Math.cos((a0 + a1) / 2) * r * 1.1, y + Math.sin((a0 + a1) / 2) * r * 0.75, x + Math.cos(a1) * r, y + Math.sin(a1) * r * 0.6);
      c.closePath(); c.fill(); c.stroke();
    }
  }

  function drawStaff(s) {
    s.interns.forEach((_, i) => {
      const x = (i % 2 ? 1 : -1) * (9.5 + Math.floor(i / 2) * 3);
      at(x, GROUND - 7, 0.22, () => drawFolk(c, ZOMBIES.intern.look, { time: clock * 0.4, phase: i, cured: true, flip: i % 2 === 0, skin: i % 2 ? '#8c5a3a' : '#f0c39a' }));
      const beat = (clock * 0.5 + i * 0.5) % 1; // smitten, constantly
      c.globalAlpha = 1 - beat; c.fillStyle = RED; c.font = '4px sans-serif'; c.textAlign = 'center';
      c.fillText('♥', x - x * beat * 0.5, GROUND - 26 - beat * 7); c.globalAlpha = 1;
    });
    if (slam) return; // he's busy, see drawGolden
    const pose = cheer || s.phase === 'samples' || s.phase === 'won' ? 'cheer' : throwing ? 'throw' : 'stand';
    at(0, GROUND, 0.44, () => drawHero(c, pose, { time: clock, flip: side < 0 }));
  }

  function drawStall(s) {
    const top = GROUND - 11, left = -11.5, w = 23;
    shadow(0, GROUND + 4, 17);
    c.lineWidth = 0.9; c.strokeStyle = INK; c.lineJoin = 'round';
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff6e6' : RED; c.fillRect(left + (i * w) / 6, top + 2, w / 6 + 0.1, 13); }
    c.strokeRect(left, top + 2, w, 13);
    c.fillStyle = '#e9dcc0'; c.beginPath(); c.roundRect(left - 1.5, top, w + 3, 2.6, 0.8); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.roundRect(-9.4, top + 4.6, 18.8, 7.4, 1); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffd23c'; c.font = `4px ${FONT}`; c.fillText('DOSE & SONS', 0, top + 7.2);
    c.fillStyle = '#fff6e6'; c.font = '700 1.9px Barlow, sans-serif'; c.fillText('There are no sons.', 0, top + 10.4);
    // The five shelves' worth of stock left to lose
    for (let i = 0; i < s.shelves; i++) {
      c.save(); c.translate((i - (RULES.shelves - 1) / 2) * 4.5, top + 0.6); c.scale(0.155, 0.155);
      c.lineWidth = 4; c.fillStyle = ['#2fd0c0', RED, '#8a8078', RED, '#2fd0c0'][i];
      c.beginPath(); c.roundRect(-11, -26, 22, 28, 4); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(-10, -18, 20, 11); c.beginPath(); c.roundRect(-8, -34, 16, 9, 2); c.fill(); c.stroke();
      c.restore();
    }
  }

  // ---- Packs and tablets --------------------------------------------------
  function drawPack(p) {
    const look = LOOKS[p.med], n = RULES.pitch;
    if (p.med === 'resurrectalol') {
      const glow = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 20);
      glow.addColorStop(0, 'rgba(255,240,150,.95)'); glow.addColorStop(1, 'rgba(255,210,60,0)');
      c.fillStyle = glow; c.fillRect(p.x - 20, p.y - 20, 40, 40);
      c.save(); c.translate(p.x, p.y); c.rotate(clock * 0.8); c.fillStyle = 'rgba(255,236,140,.5)';
      for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(-1.4, 0); c.lineTo(0, -21); c.lineTo(1.4, 0); c.fill(); }
      c.restore();
    }
    const w = p.cols * n + 3, h = p.rows * n + 3, golden = p.med === 'resurrectalol';
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = 'rgba(26,23,22,.35)'; c.beginPath(); c.roundRect(-w / 2 + 0.8, -h / 2 + 1.3, w, h, 2.2); c.fill();
    // Foil, with a printed band and a hard shine across it
    c.fillStyle = golden ? '#ffe690' : '#d9d5e6'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 2.2); c.fill();
    c.save(); c.clip();
    c.fillStyle = look.band; if (p.rows > 1) c.fillRect(-w / 2, -1.5, w, 3); else { c.fillRect(-w / 2, -h / 2, w, 1.3); c.fillRect(-w / 2, h / 2 - 1.3, w, 1.3); }
    c.fillStyle = 'rgba(255,255,255,.55)';
    for (const x of [-w * 0.32, w * 0.2]) { c.beginPath(); c.moveTo(x, -h / 2); c.lineTo(x + 3.4, -h / 2); c.lineTo(x - 2.6, h / 2); c.lineTo(x - 6, h / 2); c.fill(); }
    c.restore();
    c.lineWidth = 1; c.strokeStyle = INK; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 2.2); c.stroke();
    if (p.rows > 1 && look.name) { c.fillStyle = '#fff'; c.font = `2.5px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(look.name, 0, 0.1); }
    for (let i = 0; i < p.blisters.length; i++) {
      const x = ((i % p.cols) - (p.cols - 1) / 2) * n, y = (Math.floor(i / p.cols) - (p.rows - 1) / 2) * n * (p.rows > 1 ? 1.06 : 1);
      if (p.blisters[i]) {
        c.fillStyle = look.pill; c.lineWidth = 0.7;
        c.beginPath(); c.arc(x, y, 2.5, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(x, y, 2.9, 0, TAU); c.fill();
        c.fillStyle = look.shine; c.beginPath(); c.ellipse(x - 0.9, y - 1, 0.95, 0.5, -0.7, 0, TAU); c.fill();
      } else { // torn foil
        c.fillStyle = INK; c.beginPath();
        for (let j = 0; j < 12; j++) { const r = j % 2 ? 1.6 : 2.7, a = (j / 12) * TAU + i; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
        c.fill();
      }
    }
    c.restore();
  }

  function drawTablet(t, life = RULES.floorSeconds) {
    const look = LOOKS[t.med], old = t.floor ? life - t.age : 9;
    if (t.floor && old < 1.5 && Math.sin(t.age * 18) > 0.3) return; // about to go off
    c.save(); c.translate(t.x, t.y);
    if (t.med !== 'placebolol' && !t.floor) {
      const r = t.strong ? 9 : 5.5, glow = c.createRadialGradient(0, 0, 1, 0, 0, r);
      glow.addColorStop(0, t.strong ? 'rgba(255,240,150,.9)' : 'rgba(94,255,226,.75)'); glow.addColorStop(1, 'rgba(94,255,226,0)');
      c.fillStyle = glow; c.fillRect(-r, -r, r * 2, r * 2);
    }
    c.rotate(t.floor ? 0 : t.age * 9);
    c.lineWidth = 0.7; c.strokeStyle = INK;
    if (t.strong) {
      c.fillStyle = '#ffd23c'; c.beginPath(); c.roundRect(-3.4, -1.7, 6.8, 3.4, 1.7); c.fill();
      c.fillStyle = '#2fd0c0'; c.beginPath(); c.roundRect(-3.4, -1.7, 3.4, 3.4, [1.7, 0, 0, 1.7]); c.fill();
      c.beginPath(); c.roundRect(-3.4, -1.7, 6.8, 3.4, 1.7); c.stroke();
    } else {
      c.fillStyle = look.pill; c.beginPath(); c.ellipse(0, 0, 2.1, t.floor ? 1.2 : 2.1, 0, 0, TAU); c.fill(); c.stroke();
      if (!t.floor) { c.beginPath(); c.moveTo(-1.4, 0); c.lineTo(1.4, 0); c.stroke(); }
    }
    c.restore();
  }

  function drawFizz(f) {
    c.fillStyle = 'rgba(143,233,255,.45)'; c.beginPath(); c.ellipse(f.x, GROUND + 3, RULES.fizzReach, 2.6, 0, 0, TAU); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 0.4;
    for (let i = 0; i < 9; i++) {
      const t = (clock * 0.9 + i * 0.37) % 1, x = f.x + Math.sin(i * 2.4) * RULES.fizzReach * 0.85;
      c.globalAlpha = Math.min(1, f.left) * (1 - t); c.beginPath(); c.arc(x, GROUND + 3 - t * 11, 0.7 + (i % 3) * 0.5, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** A finger showing which way to swipe, for a player's first few packs. */
  function drawHint(s) {
    const p = s.packs.find((q) => q.left === q.blisters.length && q.y < WORLD.hand - 10 && q.blisters.length > 3);
    if (!p) return;
    const a = p.a, half = p.cols * RULES.pitch * 0.5 + 8, t = (clock * 1.5) % 1;
    c.save(); c.translate(p.x, p.y); c.rotate(Math.cos(a) < 0 ? a + Math.PI : a);
    c.setLineDash([2.4, 2]); c.lineCap = 'round';
    for (const [w, col] of [[2.4, INK], [1.2, '#fff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-half, 0); c.lineTo(half - 1, 0); c.stroke(); }
    c.setLineDash([]);
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(half + 4, 0); c.lineTo(half - 1, -3.2); c.lineTo(half - 1, 3.2); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(-half + t * half * 2, 0, 3, 0, TAU); c.globalAlpha = 0.85; c.fill(); c.stroke();
    c.restore();
  }

  // ---- Wildlife ---------------------------------------------------------------
  function painted(name, x, y, tall, { flip = false, angle = 0, anchor = 0.5 } = {}) {
    const img = art[name];
    if (!img) return;
    const w = (tall * img.width) / img.height;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.rotate(angle); c.drawImage(img, -w / 2, -tall * anchor, w, tall); c.restore();
  }
  function drawToad(t) {
    const flip = t.dir > 0;
    if (t.state === 'soon') { // eyes over the edge, about to go
      const up = Math.sin((1 - t.wait / RULES.toadWarning) * Math.PI) * 9;
      painted('toad-sit', t.x, TALL + 13 - up, 17, { flip });
      c.fillStyle = '#ffe45c'; c.strokeStyle = INK; c.lineWidth = 1.2; c.font = `8px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeText('!', t.x, TALL - 13); c.fillText('!', t.x, TALL - 13);
    } else if (t.state === 'sit') { shadow(t.x, t.y, 7); painted('toad-sit', t.x, t.y, 13 + Math.sin(clock * 6) * 0.3, { flip, anchor: 1 }); }
    else if (t.state === 'puffed') { t.grow = Math.min(1, (t.grow ?? 0) + 0.12); painted('toad-puff', t.x, t.y, 14 + t.grow * 9, { angle: Math.sin(clock * 20) * 0.08 }); }
    else painted('toad-leap', t.x, t.y, 13.5, { flip, angle: Math.max(-0.7, Math.min(0.5, -t.vy / 130)) + 0.15 });
  }
  function drawTongues(dt) {
    for (const t of tongues) {
      t.age += dt * 5;
      const reach = Math.sin(Math.min(1, t.age) * Math.PI), x = t.x + (t.to - t.x) * reach, y = t.y + (GROUND + 2 - t.y) * reach;
      for (const [w, col] of [[2.4, INK], [1.3, '#ff7a9c']]) { c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(x, y); c.stroke(); }
    }
    prune(tongues, (t) => t.age < 1);
  }
  function drawBird(b) {
    const up = Math.sin(clock * 13) > 0, flip = (b.state === 'out') === (b.side > 0);
    painted(up ? 'ibis-up' : 'ibis-down', b.x, b.y + (up ? -2.5 : 2.5), up ? 21 : 16, { flip });
    if (b.loot) { c.fillStyle = '#ffd23c'; c.strokeStyle = INK; c.lineWidth = 0.7; c.beginPath(); c.arc(b.x + (flip ? 11 : -11), b.y + 5, 2.2, 0, TAU); c.fill(); c.stroke(); }
  }

  // ---- The rest -----------------------------------------------------------------
  /** A brush stroke of ink with a vermilion heart: fat in the middle, dry at the ends. */
  function drawTrails() {
    for (const [id, pts] of strokes) {
      while (pts.length && clock - pts[0].t > 0.2) pts.shift();
      if (!pts.length) { if (typeof id === 'symbol') strokes.delete(id); continue; }
      if (pts.length < 2) continue;
      for (const [w, col] of [[4.6, INK], [1.7, RED]]) {
        const l = [], r = [];
        pts.forEach((p, i) => {
          const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
          const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, t = i / (pts.length - 1);
          const half = (w / 2) * Math.min(1, t * 1.5 + 0.05) * (t > 0.85 ? (1 - t) / 0.15 * 0.8 + 0.2 : 1);
          l.push([p.x - (dy / d) * half, p.y + (dx / d) * half]); r.unshift([p.x + (dy / d) * half, p.y - (dx / d) * half]);
        });
        c.fillStyle = col; c.beginPath(); for (const [x, y] of [...l, ...r]) c.lineTo(x, y); c.closePath(); c.fill();
      }
    }
  }
  function drawWash(s) {
    const t = Math.min(1, s.wash * 3);
    c.globalAlpha = 0.5 * t; c.fillStyle = '#b7d94a'; c.fillRect(-width / 2 - 3, -3, width + 6, TALL + 6); c.globalAlpha = 1;
    c.strokeStyle = '#fff'; c.lineWidth = 0.6;
    for (let i = 0; i < 16; i++) {
      const y = (i * 37 + clock * 30 * (1 + (i % 3))) % 90, x = Math.sin(i * 5.1) * Math.min(34, width / 2);
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x + Math.sin(clock * 4 + i) * 2, 112 - y, 1.6 + (i % 4), 0, TAU); c.fill(); c.stroke();
    }
    shout('WASH YOUR HANDS', 0, 66, 9.4, '#fff');
    shout("YOU TOUCHED A TOAD", 0, 75, 5, '#ffe45c');
  }
  function shout(text, x, y, size, colour) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = `${size}px ${FONT}`;
    c.lineWidth = Math.max(1.2, size * 0.24); c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y);
  }
  function drawScraps(dt) {
    for (const f of scraps) {
      f.age += dt; f.vy += 90 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 7;
      if (f.y > GROUND + 3) { f.y = GROUND + 3; f.vy *= -0.4; f.vx *= 0.6; }
      c.save(); c.globalAlpha = Math.min(1, (1.6 - f.age) * 2); c.translate(f.x, f.y); c.rotate(f.a);
      if (f.pack && f.age < 0.16) { // the empty pack, screwed up into a ball
        const t = f.age / 0.16; c.scale(1 - t * 0.8, 1 - t * 0.6); drawPack({ ...f.pack, x: 0, y: 0 }); c.restore(); continue;
      }
      c.fillStyle = '#d9d5e6'; c.strokeStyle = INK; c.lineWidth = 0.7;
      c.beginPath(); for (let j = 0; j < 9; j++) { const r = j % 2 ? 1.7 : 2.9, a = (j / 9) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    prune(scraps, (f) => f.age < 1.5);
  }
  function drawBits(dt) {
    c.strokeStyle = INK; c.lineWidth = 0.3;
    for (const b of bits) {
      b.age += dt * 1.8; b.vy += 80 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.fillStyle = b.colour; c.beginPath(); c.arc(b.x, b.y, Math.max(0, b.r * (1 - b.age)), 0, TAU); c.fill(); c.stroke();
    }
    prune(bits, (b) => b.age < 1);
  }
  function drawFloats(dt) {
    for (const f of floats) {
      f.age += dt;
      const t = f.age / f.life;
      c.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 3));
      shout(f.text, f.x, f.y - t * 7, f.size * (t < 0.12 && !feel.calm ? 0.6 + t * 3.4 : 1), f.colour);
    }
    c.globalAlpha = 1;
    prune(floats, (f) => f.age < f.life);
  }
  function drawPetals(dt) {
    c.fillStyle = '#d23a22';
    for (const p of petals) {
      if (!feel.calm) { p.y += p.v * dt; p.x += p.v * dt * 0.6; p.r += dt; }
      if (p.y > 1) p.y = 0; if (p.x > 1) p.x = 0;
      c.save(); c.translate((p.x - 0.5) * width, p.y * GROUND); c.rotate(p.r); c.beginPath(); c.ellipse(0, 0, 1.2, 0.6, 0, 0, TAU); c.fill(); c.restore();
    }
  }
  // ---- Ink -----------------------------------------------------------------------
  const ease = (t) => 1 - (1 - t) ** 3;
  function drawSplats(dt, back) {
    for (const s of splats) {
      if (s.back !== back || (s.age += dt) < 0) continue;
      const t = Math.min(1, s.age / s.life), size = s.size * (feel.calm ? 0.9 : 0.4 + 0.6 * ease(Math.min(1, t * 3)));
      c.save(); c.translate(s.x, s.y); c.rotate(s.turn); c.scale(size, size);
      c.globalAlpha = Math.min(1, (1 - t) * 2) * (feel.calm ? 0.4 : 0.92); c.fillStyle = s.colour; c.fill(s.shape); c.restore();
    }
    prune(splats, (s) => s.age < s.life);
  }
  function brushRing(r, sweep, fat, turn) {
    const n = 30, half = (u) => (r * fat * 0.5) * Math.min(1, 0.45 + u * 5) * (1 - u * 0.72) * (0.92 + 0.16 * noise(Math.floor(u * n) + 7));
    c.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n, a = turn + u * sweep, d = r * (1 + u * 0.05) + half(u); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    for (let i = n; i >= 0; i--) { const u = i / n, a = turn + u * sweep, d = r * (1 + u * 0.05) - half(u); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    c.closePath(); c.fill();
  }
  function drawRings(dt) {
    for (const o of rings) {
      if ((o.age += dt) < 0) continue;
      const t = Math.min(1, o.age / o.life), sweep = 5.75 * (feel.calm ? 1 : ease(Math.min(1, t * 2.4)));
      c.save(); c.translate(o.x, o.y); c.globalAlpha = Math.min(1, (1 - t) * 2.5) * (feel.calm ? 0.5 : 1);
      if (o.colour !== INK && !feel.calm) { c.fillStyle = INK; brushRing(o.r, sweep, o.fat * 1.5, o.turn); }
      c.fillStyle = o.colour; brushRing(o.r, sweep, o.fat, o.turn);
      if (o.heart) { c.fillStyle = o.heart; brushRing(o.r, sweep * 0.96, o.fat * 0.4, o.turn + 0.06); }
      // Where the hairs of the brush parted
      c.strokeStyle = PAPER; c.lineWidth = Math.max(0.25, o.r * 0.018); c.lineCap = 'butt';
      for (const d of [0.985, 1.045]) { c.beginPath(); c.arc(0, 0, o.r * d, o.turn + sweep * 0.55, o.turn + sweep * (0.8 + d * 0.1)); c.stroke(); }
      c.restore();
    }
    prune(rings, (o) => o.age < o.life);
  }
  /** One pull of the brush, `t` of the way along. */
  function pull(long, thick, t, colour) {
    c.save(); c.scale(Math.max(0.01, long * t), thick); c.fillStyle = colour; c.fill(STROKE); c.restore();
  }
  /** The perfect swipe leaves its mark right through the pack. */
  function drawSlashes(dt) {
    for (const s of slashes) {
      s.age += dt;
      const t = s.age / 0.42, reach = feel.calm ? 1 : ease(Math.min(1, t * 3)), thin = feel.calm ? 0.6 : 1 - Math.max(0, t - 0.4);
      c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.translate(-s.long / 2, 0);
      c.globalAlpha = Math.min(1, (1 - t) * 2.4) * (feel.calm ? 0.4 : 1);
      pull(s.long, 11 * thin, reach, INK); pull(s.long * 0.94, 3.4 * thin, reach, RED);
      c.restore();
    }
    prune(slashes, (s) => s.age < 0.42);
  }
  function drawWord(dt) {
    const w = word, life = 1.35;
    w.age += dt;
    if (w.age >= life) { word = null; return; }
    c.font = `${w.size}px ${FONT}`;
    const fit = Math.min(1, (Math.min(width, 150) - 17) / c.measureText(w.text).width), wide = c.measureText(w.text).width * fit, size = w.size * fit;
    const t = feel.calm ? 1 : ease(Math.min(1, w.age / 0.28));
    c.save(); c.translate(0, 45); c.rotate(-0.06);
    c.globalAlpha = Math.min(1, (life - w.age) * 4, feel.calm ? w.age * 4 : 1);
    const long = wide * 1.62 + 8;
    c.save(); c.translate(-long * 0.37, 0); pull(long, size * 1.9, t, w.ink); c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.save(); c.beginPath(); c.rect(-wide, -size * 2, wide * (0.4 + t * 1.6), size * 4); c.clip();
    c.scale(fit, fit); c.fillStyle = w.colour; c.fillText(w.text, 0, 0); c.restore();
    if (w.seal && w.age > 0.3) stamp(wide / 2 + 1, size * 1.15, 7 * (feel.calm ? 1 : 1 + Math.max(0, 0.45 - w.age) * 5), w.ink === RED ? INK : RED);
    c.restore();
  }
  /** His seal: a capsule, pressed on in wet ink. */
  function stamp(x, y, size, colour) {
    c.save(); c.translate(x, y); c.rotate(0.12); c.scale(size / 10, size / 10);
    c.fillStyle = colour; c.beginPath(); c.roundRect(-5, -5, 10, 10, 1.6); c.fill();
    c.rotate(-0.7); c.strokeStyle = PAPER; c.lineWidth = 0.9; c.beginPath(); c.roundRect(-3.4, -1.7, 6.8, 3.4, 1.7); c.moveTo(0, -1.7); c.lineTo(0, 1.7); c.stroke();
    c.fillStyle = PAPER; c.beginPath(); c.roundRect(0, -1.7, 3.4, 3.4, [0, 1.7, 1.7, 0]); c.fill();
    c.restore();
  }
  /** Maximum Daily Dose: one stroke of medicine, as wide as the promenade. */
  function drawTide(dt) {
    tide.age += dt;
    const life = 1.5, t = tide.age / life;
    if (t >= 1) { tide = null; return; }
    const reach = feel.calm ? 1 : ease(Math.min(1, tide.age / 0.5)), long = width * 1.16, high = GROUND - 23;
    c.save(); c.globalAlpha = Math.min(1, (1 - t) * 2.2) * (feel.calm ? 0.4 : 1); c.translate(-long * 0.48, high); c.rotate(-0.035);
    pull(long, 66, reach, INK); c.translate(0, -1); pull(long * 0.98, 48, reach, TEAL); c.translate(0, -7); pull(long * 0.93, 9, reach, '#c9fff6');
    c.restore();
    if (feel.calm) return;
    // Medicine, falling like rain
    c.strokeStyle = DEEP; c.lineCap = 'round'; c.globalAlpha = Math.min(1, (1 - t) * 2); c.lineWidth = 0.9; c.beginPath();
    for (let i = 0; i < 44; i++) { const x = (noise(i) - 0.5) * width, y = ((noise(i + 9) + tide.age * (1.6 + noise(i + 5))) % 1.3) * 110 - 24; c.moveTo(x, y); c.lineTo(x - 0.8, y + 6 + noise(i + 3) * 9); }
    c.stroke(); c.globalAlpha = 1;
  }
  /** The last shelf has gone, and the ink runs. */
  function drawRuns() {
    const n = 15, step = (width + 12) / n, down = ease(runs) * 74;
    c.globalAlpha = feel.calm ? 0.55 * runs : 0.88; c.fillStyle = INK; c.beginPath(); c.moveTo(-width / 2 - 6, -8);
    for (let i = 0; i < n; i++) {
      const x = -width / 2 - 6 + i * step, y = (feel.calm ? 74 : down) * (0.3 + noise(i + 11) * 0.9);
      c.lineTo(x + step * 0.12, y * 0.45); c.bezierCurveTo(x + step * 0.34, y * 0.7, x + step * 0.2, y, x + step * 0.5, y); c.bezierCurveTo(x + step * 0.8, y, x + step * 0.66, y * 0.7, x + step * 0.88, y * 0.45);
    }
    c.lineTo(width / 2 + 6, -8); c.closePath(); c.fill(); c.globalAlpha = 1;
  }
  /** The pestle comes down on the promenade. */
  function land() {
    landed = true;
    splat(0, GROUND, 92, INK, { life: 0.8 }); splat(0, GROUND - 2, 56, GOLD, { life: 0.75 });
    burst(0, GROUND - 4, ['#ffd23c', '#fff8c8', INK, TEAL], 46, 2.6);
    thump(1, 0, GROUND, { still: false });
    if (loud) flash = impact.flash(0.6);
  }
  function drawGolden() {
    // Up he goes, and down comes the pestle on the whole promenade
    const t = 1 - slam, fall = Math.min(1, t * 3.5);
    c.save(); c.globalAlpha = Math.min(1, slam * 3);
    if (fall === 1) for (let i = 1; i <= 3; i++) {
      c.beginPath(); c.ellipse(0, GROUND, (t - 0.28) * 60 * i, (t - 0.28) * 14 * i, 0, 0, TAU);
      for (const [w, col] of [[4.4, INK], [2.4, '#ffd23c']]) { c.lineWidth = w * slam; c.strokeStyle = col; c.stroke(); }
    }
    c.translate(0, -20 + (GROUND + 22) * fall * fall); c.scale(0.82, 0.82);
    drawHero(c, 'swing', { flip: side < 0 });
    c.restore();
  }
  const prune = (list, keep) => { for (let i = list.length - 1; i >= 0; i--) if (!keep(list[i])) list.splice(i, 1); };

  return {
    resize, draw, react, trail, toUnits,
    get width() { return width; },
    clear: () => { for (const list of [floats, bits, scraps, tongues, splats, rings, slashes]) list.length = 0; hits.clear(); strokes.clear(); cheer = slam = flash = runs = 0; landed = true; word = tide = null; },
  };
}
