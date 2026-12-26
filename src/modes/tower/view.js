// Draws the hill on a canvas and turns a point on the screen into a place on
// it. Everything is a photograph of a clay model, in assets/tower, and moves a
// few frames a second, the way clay does.
import { ZOMBIES } from '../../shared/zombies.js';
import { feel, impact } from '../../shared/epic.js';
import { WIDE, TALL, RULES, GEAR } from './config.js';
import { STEP, nearest } from './street.js';
import { working, height } from './sim.js';

const INK = '#3a2218', PAPER = '#fff3dc', TEAL = '#2fe0cc', GOLD = '#ffc72e', TOMATO = '#ff6a3d';
const FONT = '"Titan One", "Bangers", sans-serif';
const WET = 0.3;
// The street photographs cover this much of the board and its surroundings.
const PHOTO = { x: -8.5, y: -4.5, wide: 26 };
const SKY = { stilt: '#63c9f5', gutter: '#93dcf6', mower: '#52bff6', park: '#ffd79b', drop: '#fb9fb6' };
// wide and tall are in the model's own units, and foot is where the ground is.
const FOLK = { frames: 9, wide: 1.55, tall: 1.5, foot: 0.13 };
const ART = {
  hero: { frames: 11, wide: 2.3, tall: 2.35, foot: 0.12 },
  gear: { frames: 1, wide: 1.75, tall: 1.95, foot: 0.2 },
  'folk-piano': { frames: 8, wide: 2.9, tall: 2.2, foot: 0.24 },
  'folk-tradie': { ...FOLK, frames: 13 },
  'roll-bin': { frames: 6, wide: 1.2, tall: 1.2, foot: 0.2 }, 'roll-green': { frames: 6, wide: 1.2, tall: 1.2, foot: 0.2 },
  'roll-piano': { frames: 8, wide: 2.1, tall: 2, foot: 0.22 },
  cone: { frames: 1, wide: 0.8, tall: 0.8, foot: 0.18 }, ibis: { frames: 3, wide: 1.5, tall: 1.4, foot: 0.13 },
  pharmacy: { frames: 1, wide: 2.9, tall: 2.75, foot: 0.1 },
};
export const framesOf = (kind) => ({ clothesline: 8, pool: 2 })[kind] ?? 1;
export const gearArt = (item) => `gear-${item.kind}-${item.fork ?? item.level}`;
/** Where medicine leaves each kind of gear, above the yard. */
const SPOUT = { sprinkler: 0.72, clothesline: 0.95, washer: 0.75, cannon: 0.8 };
/** Marks that lie on the ground, under everybody. */
const FLAT = new Set(['splat', 'crack', 'pat', 'rolls', 'thumb']);
const HERO = { stand: [0, 1], walk: [2, 3, 4, 5], wind: [6], throw: [7], raise: [8], slam: [9], cheer: [10] };

export function createView(canvas, { look = 1, curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  const art = {};
  function load(name) {
    if (name in art) return;
    art[name] = null;
    const img = new Image();
    img.onload = () => { art[name] = img; if (name.startsWith('street')) paintBackdrop(); };
    img.src = new URL(`../../../assets/tower/${name}.webp`, import.meta.url);
  }
  for (const who of ['shuffler', 'jogger', 'tradie', 'sunburnt', 'backpacker', 'council', 'influencer', 'peloton', 'frontrower', 'intern', 'piano']) load(`folk-${who}`);
  for (const name of ['roll-bin', 'roll-green', 'roll-piano', 'cone', 'ibis', 'pharmacy', 'pestle', `hero-${look}`]) load(name);
  for (const kind of Object.keys(GEAR)) for (const v of [1, 2, ...GEAR[kind].forks.map((f) => f.id)]) load(`gear-${kind}-${v}`);

  let W = 0, H = 0, dpr = 1, u = 40, ox = 0, oy = 0, clock = 0, beat = 0, flash = 0;
  let street = null, backdrop = null, floor = 0, knock = 0;
  let heroPose = { name: 'stand', left: 0 }, heroFlip = false;
  const drops = [], marks = [], floats = [], hits = new Map(), kicks = new Map(), pops = new Map();
  let cheer = null, wave = null, sweeping = false, bruise = 0, edges = null; // the big moments

  // ---- Where things are -----------------------------------------------------
  // ---- Clay -----------------------------------------------------------------
  // Everything thrown about is modelled once on a small canvas, then stamped.
  const models = {};
  function model(key, size, make) {
    if (!models[key]) { models[key] = document.createElement('canvas'); models[key].width = models[key].height = size; const g = models[key].getContext('2d'); g.translate(size / 2, size / 2); make(g, size / 2); }
    return models[key];
  }
  /** A closed, rounded outline through a ring of points. */
  function lumpy(g, n, far) {
    const p = Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * far(i), Math.sin((i / n) * Math.PI * 2) * far(i)]), half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    g.beginPath(); g.moveTo(...half(p[n - 1], p[0]));
    p.forEach((q, i) => g.quadraticCurveTo(...q, ...half(q, p[(i + 1) % n])));
    g.closePath();
  }
  /** The loops of a thumbprint, in an oval. */
  function ridges(g, r, colour, dy = 0) {
    g.save(); g.beginPath(); g.ellipse(0, 0, r * 0.72, r * 0.92, 0, 0, 7); g.clip();
    g.strokeStyle = colour; g.lineWidth = r * 0.07;
    for (let i = 0; i < 7; i++) { const w = r * (0.05 + i * 0.145), top = r * (0.18 - i * 0.2) + dy; g.beginPath(); g.moveTo(-w * 1.5, r * 1.1 + dy); g.bezierCurveTo(-w, r * 0.4 + dy, -w * 1.2, top, 0, top); g.bezierCurveTo(w * 1.2, top, w, r * 0.4 + dy, w * 1.1, r * 1.1 + dy); g.stroke(); }
    g.restore();
  }
  const shaded = (g, r, colour) => {
    g.save(); g.translate(0, r * 0.07); g.fillStyle = INK; g.globalAlpha = 0.4; g.fill(); g.restore();
    g.fillStyle = colour; g.fill(); g.save(); g.clip();
    const s = g.createLinearGradient(0, -r, 0, r); s.addColorStop(0, 'rgba(255,255,255,.5)'); s.addColorStop(0.35, 'rgba(255,255,255,0)'); s.addColorStop(0.6, 'rgba(40,16,10,0)'); s.addColorStop(1, 'rgba(40,16,10,.42)');
    g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2);
  };
  /** Plasticine that has hit something, with a thumbprint in it. */
  const splat = (colour, k) => model(`splat${colour}${k}`, 200, (g, r) => {
    lumpy(g, 18, (i) => r * (i % 2 ? 0.62 : 0.84 + 0.12 * Math.sin(i * 5.3 + k * 2.1))); shaded(g, r, colour);
    ridges(g, r * 0.62, 'rgba(40,16,10,.2)'); ridges(g, r * 0.62, 'rgba(255,255,255,.26)', r * 0.035); g.restore();
  });
  /** A pinched-off crumb. */
  const crumb = (colour) => model(`crumb${colour}`, 48, (g, r) => { lumpy(g, 7, (i) => r * (0.8 + 0.1 * Math.sin(i * 4))); shaded(g, r, colour); g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(-r * 0.26, -r * 0.36, r * 0.2, r * 0.12, -0.5, 0, 7); g.fill(); g.restore(); });
  /** A fat round lump, for the wave. */
  const lump = (colour) => model(`lump${colour}`, 220, (g, r) => { lumpy(g, 9, (i) => r * (0.84 + 0.07 * Math.sin(i * 3.7))); shaded(g, r, colour); g.translate(-r * 0.15, r * 0.05); ridges(g, r * 0.5, 'rgba(10,50,50,.2)'); ridges(g, r * 0.5, 'rgba(255,255,255,.3)', r * 0.03); g.restore(); });
  /** One enormous thumb was here. */
  const thumb = () => model('thumb', 320, (g, r) => {
    lumpy(g, 12, (i) => r * (0.86 + 0.05 * Math.sin(i * 4.4))); g.fillStyle = GOLD; g.fill(); g.fillStyle = 'rgba(58,34,24,.25)'; g.fill();
    lumpy(g, 12, (i) => r * (0.74 + 0.04 * Math.sin(i * 4.4))); g.fillStyle = '#a5761d'; g.fill();
    g.translate(0, r * 0.05); lumpy(g, 12, (i) => r * (0.68 + 0.04 * Math.sin(i * 4.4))); g.fillStyle = '#e3a92f'; g.fill(); g.clip();
    ridges(g, r * 0.78, 'rgba(90,50,10,.55)'); ridges(g, r * 0.78, 'rgba(255,240,180,.6)', r * 0.035);
  });
  function stamp(img, x, y, r, { turn = 0, sx = 1, sy = 1, alpha = 1 } = {}) {
    c.save(); c.translate(X(x), Y(y)); c.scale(sx, sy); c.rotate(turn); c.globalAlpha = alpha;
    c.drawImage(img, -r * u, -r * u, r * u * 2, r * u * 2); c.restore();
  }

  const X = (x) => ox + x * u, Y = (y) => oy + y * u;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const tray = document.getElementById('tray').getBoundingClientRect();
    const beside = W > H && (H < 560 || document.documentElement.dataset.watching); // a phone on its side, or a show on a wide screen: the tray stands to the right
    const room = beside ? W - (tray.width || 250) : W;
    floor = beside ? H : H - (tray.height || 120);
    // Clear of the money, wherever a notch has pushed it.
    const head = beside ? 8 : 42 + (parseFloat(getComputedStyle(document.getElementById('hud')).paddingTop) || 10);
    u = Math.min(room / 9.05, (floor - head) / 14.75);
    ox = (room - WIDE * u) / 2;
    oy = Math.max(head + 0.62 * u, floor - (TALL + 0.1) * u - Math.max(0, floor - head - 14.75 * u) * 0.25);
    paintBackdrop();
  }
  function paintBackdrop() {
    const img = street && art[`street-${street.id}`];
    backdrop = null;
    if (!img || !W) return;
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr); b.imageSmoothingQuality = 'high';
    b.fillStyle = SKY[street.id]; b.fillRect(0, 0, W, H);
    const wide = PHOTO.wide * u, tall = (wide * img.height) / img.width, x = X(PHOTO.x), y = Y(PHOTO.y);
    for (const side of [-1, 1]) { // very wide screens get a mirror image either side
      b.save(); b.translate(side < 0 ? x : x + wide * 2, y); b.scale(-1, 1);
      if (side < 0 ? x > 0 : x + wide < W) b.drawImage(img, 0, 0, wide + 1, tall);
      b.restore();
    }
    b.drawImage(img, x, y, wide, tall);
    if (y + tall < H) b.drawImage(img, 0, img.height - 4, img.width, 4, x, y + tall - 1, wide, H - y - tall + 1);
    // A little shade behind the money and the tray
    const g = b.createLinearGradient(0, 0, 0, 90);
    g.addColorStop(0, 'rgba(58,34,24,.42)'); g.addColorStop(1, 'rgba(58,34,24,0)');
    b.fillStyle = g; b.fillRect(0, 0, W, 90);
    // Clay pressed in from the sides, for when somebody gets in.
    edges = document.createElement('canvas'); edges.width = Math.ceil(W / 2); edges.height = Math.ceil(H / 2);
    const e = edges.getContext('2d'); e.scale(0.5, 0.5);
    for (const [grow, colour] of [[1.25, 'rgba(58,20,12,.45)'], [1, '#7a2d1c'], [0.72, '#a8412a']]) {
      e.fillStyle = colour;
      for (let i = 0; i < 9; i++) for (const side of [0, ox * 2 + WIDE * u]) { e.beginPath(); e.ellipse(side, ((i + 0.5) / 9) * H, (16 + ((i * 7 + (side ? 3 : 0)) % 5) * 5) * grow, (H / 14) * (0.8 + grow * 0.25), 0, 0, 7); e.fill(); }
    }
  }
  function setStreet(next) { if (next === street) return; street = next; load(`street-${next.id}`); paintBackdrop(); }

  const reachable = (px, py, x, y, r) => Math.hypot(px - X(x), py - Y(y)) / Math.max(r * u, 22);
  function pickYard(s, px, py) {
    let best = null;
    for (const y of s.yards) { const d = Math.min(reachable(px, py, y.x, y.y, 0.66), y.gear ? reachable(px, py, y.x, y.y - 0.6, 0.5) : 9); if (d < 1 && (!best || d < best.d)) best = { d, yard: y }; }
    return best?.yard ?? null;
  }
  const pickBird = (s, px, py) => s.birds.find((b) => b.state !== 'away' && reachable(px, py, birdSpot(b).x, birdSpot(b).y - 0.5, 0.75) < 1);
  /** The board point under the finger, if it is near the road. */
  function pickRoad(px, py) {
    const x = (px - ox) / u, y = (py - oy) / u, spot = street && nearest(street, x, y);
    return spot && spot.d < Math.max(0.8, 26 / u) && y < TALL + 0.4 ? { x, y } : null;
  }
  const birdSpot = (b) => {
    const ease = b.state === 'landing' ? 1 - Math.min(1, b.t / 1.2) : b.state === 'away' ? Math.min(1, b.t / 1.2) : 0;
    return { x: b.x + (b.state === 'away' ? 1 : -1) * ease * 6, y: b.y - 0.25 - ease * 5 };
  };

  // ---- Reactions ---------------------------------------------------------------
  function float(text, x, y, { colour = PAPER, size = 17, life = 1.1 } = {}) {
    c.font = `${size}px ${FONT}`;
    const half = c.measureText(text).width / 2 + 8;
    floats.push({ text, x: Math.max(half, Math.min(W - half, X(x))), y: Math.max(70, Y(y)), colour, size, life, age: 0 });
  }
  function burst(x, y, colours, n, power = 1) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 200 - drops.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (0.8 + Math.random() * 2.4) * power;
      drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.8, r: 0.035 + Math.random() * 0.055, colour: colours[i % colours.length], age: 0, life: 0.5 + Math.random() * 0.3 });
    }
  }
  const pose = (name, left) => { heroPose = { name, left }; };
  function react(e, s) {
    const z = e.z, y = e.yard;
    switch (e.type) {
      case 'place': burst(y.x, y.y, ['#c9a27a', '#f2dfb4', '#6cb53c'], 12, 0.9); break;
      case 'upgrade': burst(y.x, y.y - 0.4, [GOLD, PAPER, TEAL], 18, 1.1); float(e.name, y.x, y.y - 1.2, { colour: GOLD, size: 18 }); marks.push({ kind: 'ring', x: y.x, y: y.y, r: 0.9, colour: GOLD, age: 0, life: 0.4 }); break;
      case 'giveBack': burst(y.x, y.y, ['#c9a27a', '#f2dfb4'], 9); float(`+${e.back}`, y.x, y.y - 0.6, { colour: GOLD }); break;
      case 'spray': kicks.set(y.gear?.id, 1); marks.push({ kind: 'spray', from: { x: y.x, y: y.y - SPOUT[y.gear?.kind ?? 'sprinkler'] }, to: { x: e.x, y: e.y - 0.4 }, big: y.gear?.kind === 'washer', age: 0, life: y.gear?.kind === 'washer' ? 0.26 : 0.2 }); break;
      case 'spin': kicks.set(y.gear?.id, 1); marks.push({ kind: 'flick', x: y.x, y: y.y - 0.35, r: e.reach, age: 0, life: 0.38, turn: Math.random() * 6 }); break;
      case 'lob': kicks.set(y.gear?.id, 1); break;
      case 'splat': marks.push({ kind: 'splat', x: e.x, y: e.y, r: e.r, age: 0, life: 1.1, turn: Math.random() * 6 }); burst(e.x, e.y, ['#fffdf4', '#fff0b8'], 10); break;
      case 'bin': kicks.set(y.gear?.id, 1); break;
      case 'dose': hits.set(z.id, 1); break;
      case 'clonk': hits.set(z.id, 0.5); if (Math.random() < 0.4) burst(z.x, z.y - 0.9, [PAPER, GOLD], 2, 0.6); break;
      case 'hatOff': marks.push({ kind: 'hat', x: z.x, y: z.y - 1, age: 0, life: 0.9 }); break;
      case 'cure':
        cured(e, s);
        if (floats.length < 7) float(`+${e.favours}`, z.x, z.y - 1.15, { colour: GOLD, size: e.favours > 1 ? 21 : 17, life: 0.9 });
        break;
      case 'sale':
        float(`$${e.amount}`, z.x + (Math.random() - 0.5), 1.2, { colour: '#a6f58a', size: 18 });
        if (Math.random() < 0.14 || ZOMBIES[z.type].boss) float(curedLine(z.type), 4.5, 2.6, { size: 14, life: 2.4 });
        break;
      case 'bowled': burst(z.x, z.y - 0.3, [PAPER, GOLD], 6); break;
      case 'crash': burst(e.x, Math.min(TALL, e.y), e.kind === 'piano' ? ['#5b2e1c', PAPER, INK, GOLD] : ['#3c5a44', '#e2392b', PAPER], e.kind === 'piano' ? 40 : 10, 1.4); if (e.kind === 'piano') { impact.hit(0.8, { at: { x: X(e.x), y: Y(e.y) } }); marks.push({ kind: 'pat', x: e.x, y: Math.min(TALL, e.y), r: 1.5, colour: '#5b2e1c', k: 1, turn: 0.4, age: 0, life: 1.2 }); float('Ground floor.', 4.5, TALL - 1, { size: 26, life: 2 }); } break;
      case 'throw': pose('throw', 0.32); heroFlip = z.x < s.hero.x; break;
      case 'slam': pose('slam', 0.55); flash = impact.flash(0.5); impact.hit(0.9, { at: { x: X(e.x), y: Y(e.y) } }); marks.push({ kind: 'crack', x: e.x, y: e.y, age: 0, life: 1.4 }, { kind: 'thumb', x: e.x, y: e.y, r: RULES.slam.reach, age: 0, life: 1.3 }, { kind: 'pestle', x: e.x, y: e.y, age: 0, life: 0.6 }); burst(e.x, e.y, ['#8c8698', GOLD, PAPER], 34, 1.9); break;
      case 'legend': wave = { age: 0 }; sweeping = true; flash = impact.flash(0.6); break;
      case 'raid': case 'braced': knock = 1; impact.hit(e.type === 'raid' ? 0.85 : 0.5, { at: { x: X(4.5), y: Y(1.5) } }); if (e.type === 'raid') bruise = 1; burst(4.5, 1.5, ['#a56a3a', '#7a4a2a', TOMATO], 22, 1.2); float(e.type === 'raid' ? 'Timber!' : 'The brace held', 4.5, 0.4, { colour: e.type === 'raid' ? '#ffb09a' : TEAL, size: 24, life: 1.4 }); break;
      case 'cone': burst(y.x, y.y, [TOMATO, PAPER], 6); break;
      case 'coneGone': marks.push({ kind: 'cone', x: y.x, y: y.y - 0.6, age: 0, life: 0.7 }); break;
      case 'shoo': { const p = birdSpot(e.bird); burst(p.x, p.y - 0.4, [PAPER, INK], 9); float('Shoo!', p.x, p.y - 1.2); break; }
      case 'stolen': { const p = birdSpot(e.bird); float(e.took ? `Took ${e.took} favours` : 'Nothing to take', p.x, p.y - 1.2, { colour: '#ffb09a', life: 1.6 }); break; }
      case 'slip': impact.hit(0.35, { at: { x: X(z.x), y: Y(z.y) } }); float('Whoa, whoa, whoa', z.x, z.y - 1.4, { size: 16, life: 1.3 }); break;
      case 'won': pose('cheer', 9); break;
    }
  }

  /** Somebody is better. Clay flies further the longer the run and the bigger they are. */
  function cured(e, s) {
    const z = e.z, { boss, size } = ZOMBIES[z.type], hot = Math.min(1, s.combo / 50), big = boss || e.last, late = sweeping ? 0.08 + (Math.max(0, z.y) / TALL) * 0.55 : 0;
    const colours = ['#2fe0cc', GOLD, '#ff8fb5'], k = z.id % 3;
    pops.set(z.id, 1);
    marks.push({ kind: 'pat', x: z.x, y: z.y - 0.04, r: big ? 1.5 : Math.min(1, (0.62 + hot * 0.2) * size), colour: colours[boss ? 1 : hot > 0.5 && k ? 1 : 0], k, turn: z.id * 1.7, age: -late, life: big ? 1.1 : 0.55 });
    if (!sweeping || drops.length < 90) burst(z.x, z.y - 0.5, [TEAL, '#c9fff6', '#ff8fb5', GOLD], big ? 46 : 9 + Math.round(hot * 9), (big ? 1.9 : 1) * (1 + hot * 0.25));
    if (big) marks.push({ kind: 'rolls', x: z.x, y: z.y - 0.3, r: boss ? 3.1 : 2.2, age: 0, life: 0.8 });
    if (!sweeping || boss) impact.hit(boss ? 1 : e.last ? 0.7 : size > 1.2 ? 0.36 : 0.15 + hot * 0.12, { at: { x: X(z.x), y: Y(z.y - 0.5) } });
    if (big) impact.slow(boss ? 0.9 : 0.7, 0.3);
  }
  /** A run of cures, in letters rolled out by hand. */
  function streak(n, tier) {
    const words = `${n} in a row!`, size = Math.min(W * 0.125, 34 + tier * 4), colours = [GOLD, TEAL, '#ff8a5e', '#ff9fc0'];
    c.font = `${size}px ${FONT}`;
    let x = 0;
    const letters = [...words].map((text, i) => {
      const wide = c.measureText(text).width, img = document.createElement('canvas'), k = 2;
      img.width = Math.ceil((wide + 20) * k); img.height = Math.ceil(size * 1.6 * k);
      const g = img.getContext('2d'); g.scale(k, k); g.font = c.font; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const y = size * 0.75;
      g.strokeStyle = g.fillStyle = INK; g.lineWidth = 9; for (const d of [6, 3, 0]) g.strokeText(text, 10, y + d);
      g.fillStyle = colours[i % colours.length]; g.fillText(text, 10, y);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, wide + 20, y - size * 0.17); g.fillStyle = 'rgba(58,34,24,.2)'; g.fillRect(0, y + size * 0.2, wide + 20, size * 0.16);
      const at = { img, x: x + wide / 2, w: wide + 20, h: size * 1.6, turn: ((i * 7) % 5 - 2) * 0.035 };
      x += text === ' ' ? wide * 1.7 : wide;
      return at;
    });
    cheer = { letters, wide: x, age: 0, life: 1.4 };
    impact.hit(Math.min(0.75, 0.42 + tier * 0.05), { quiet: true });
  }

  // ---- Drawing bits ----------------------------------------------------------------
  /** Draw one frame of a strip, standing on a board point, `k` board units to a model unit. */
  function frame(name, i, x, y, k, { flip = false, turn = 0, sx = 1, sy = 1, lift = 0, alpha = 1, box = null } = {}) {
    const img = art[name];
    if (!img) return false;
    const a = box ?? ART[name] ?? (name.startsWith('folk') ? FOLK : name.startsWith('hero') ? ART.hero : ART.gear);
    const w = a.wide * k * u, h = a.tall * k * u, sw = img.width / a.frames;
    c.save();
    c.translate(X(x), Y(y) - lift * u);
    if (turn) c.rotate(turn);
    c.scale(flip ? -sx : sx, sy);
    if (alpha < 1) c.globalAlpha = alpha;
    c.drawImage(img, i * sw, 0, sw, img.height, -w / 2, -h * (1 - a.foot), w, h);
    c.restore();
    return true;
  }
  function shadow(x, y, r, alpha = 0.3) { c.fillStyle = `rgba(40,20,40,${alpha})`; c.beginPath(); c.ellipse(X(x) + r * u * 0.18, Y(y), r * u, r * u * 0.42, 0, 0, 7); c.fill(); }
  /** A glossy bead of medicine. */
  function bead(x, y, r, colour = TEAL) {
    c.fillStyle = 'rgba(20,90,90,.55)'; c.beginPath(); c.arc(X(x), Y(y) + r * u * 0.18, r * u * 1.12, 0, 7); c.fill();
    c.fillStyle = colour; c.beginPath(); c.arc(X(x), Y(y), r * u, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(X(x) - r * u * 0.3, Y(y) - r * u * 0.35, r * u * 0.28, 0, 7); c.fill();
  }
  function meter(x, y, w, share, colour) {
    const px = X(x) - (w * u) / 2, py = Y(y), h = Math.max(4, u * 0.1);
    c.fillStyle = INK; c.beginPath(); c.roundRect(px - 2, py - 2, w * u + 4, h + 4, h); c.fill();
    c.fillStyle = colour; c.beginPath(); c.roundRect(px, py, Math.max(h, w * u * share), h, h); c.fill();
  }

  // ---- Frame ----------------------------------------------------------------------------
  function draw(s, dt, { selected = null, ghost = null, demo = false, suggest = null } = {}) {
    setStreet(s.street);
    clock += dt;
    beat = Math.floor(clock * 8); // clay moves eight times a second
    flash = Math.max(0, flash - dt * 2); knock = Math.max(0, knock - dt * 1.6); bruise = Math.max(0, bruise - dt * 1.3); sweeping = false;
    for (const [map, rate] of [[hits, 5], [kicks, 5], [pops, 2.2]]) for (const [id, v] of map) v - dt * rate > 0 ? map.set(id, v - dt * rate) : map.delete(id);
    if (heroPose.left > 0 && (heroPose.left -= dt) <= 0) heroPose = { name: 'stand', left: 0 };
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.save();
    impact.camera(c, W, H);
    if (backdrop) c.drawImage(backdrop, 0, 0, W, H); else { c.fillStyle = SKY[s.street.id]; c.fillRect(0, 0, W, H); }

    drawRunoff(s);
    for (const m of marks) if (FLAT.has(m.kind)) drawMark(m);
    if (!demo) drawYards(s, selected, ghost, suggest);
    const lost = 1 - s.stilts / s.maxStilts;
    const things = [
      { y: 1.6, run: () => frame('pharmacy', 0, 4.5, 1.72, 0.95, { turn: lost * 0.13 + (feel.calm ? 0 : Math.sin(clock * 30) * knock * 0.035) }) },
      ...s.yards.filter((y) => y.gear).map((y) => ({ y: y.y + 0.05, run: () => drawGear(s, y) })),
      ...s.folk.map((z) => ({ y: z.y, run: () => drawFolk(s, z) })),
      ...s.rolling.filter((b) => b.dx !== undefined).map((b) => ({ y: b.y, run: () => drawRoller(b) })),
      { y: s.hero.y, run: () => drawHero(s) },
    ].sort((a, b) => a.y - b.y);
    for (const t of things) t.run();
    drawShots(s);
    for (const b of s.birds) {
      const p = birdSpot(b);
      if (b.state === 'perched') { frame('ibis', 0, p.x, p.y, 0.85, { turn: beat % 4 === 0 ? 0.05 : 0 }); if (!demo) nudge(p.x, p.y - 1.25); } else frame('ibis', 1 + (beat % 2), p.x, p.y, 0.85, { flip: b.state === 'away' });
    }
    for (const m of marks) { m.age += dt; if (!FLAT.has(m.kind)) drawMark(m); }
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].age >= marks[i].life) marks.splice(i, 1);
    drawDrops(dt);
    if (wave) drawWave(dt);
    c.restore();
    if (bruise && edges) { const push = feel.calm ? 0 : (1 - bruise) * 26; c.globalAlpha = Math.min(1, bruise * 1.6) * (feel.calm ? 0.45 : 0.9); c.drawImage(edges, -push, 0, W + push * 2, H); c.globalAlpha = 1; }
    if (flash && !feel.calm) { c.fillStyle = `rgba(255,236,170,${flash * 0.5})`; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
    if (cheer) drawCheer(dt);
  }

  /** Something here wants a tap. */
  function nudge(x, y) {
    const by = feel.calm ? 0 : Math.abs(Math.sin(clock * 5)) * 0.16;
    c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(X(x), Y(y - by) + u * 0.26); c.lineTo(X(x) - u * 0.2, Y(y - by)); c.lineTo(X(x) + u * 0.2, Y(y - by)); c.closePath(); c.fill(); c.stroke();
  }

  function drawRunoff(s) {
    c.lineCap = c.lineJoin = 'round';
    s.street.routes.forEach((route, r) => {
      const wet = s.wet[r], per = Math.round(WET / STEP);
      for (const [grow, colour] of [[1.35, 'rgba(18,110,112,.45)'], [1, '#35dccb'], [0.38, '#c4fff5']]) {
        c.strokeStyle = colour;
        for (let k = 0; k < wet.length; k++) {
          if (wet[k] < 0.12) continue;
          const i = k * per;
          if (i + per >= route.path.length || route.shared[i]) continue;
          const wide = Math.min(0.42, 0.05 + 0.1 * Math.sqrt(wet[k])), a = route.path[i], b = route.path[i + per];
          const sway = (j) => Math.sin(j * 0.55) * 0.09 + 0.06, off = grow < 0.5 ? -0.03 : 0;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
          // The shine slides down the hill with the water.
          if (grow < 0.5 && (k + Math.floor(clock * 6)) % 4 > 1) continue;
          c.lineWidth = wide * grow * u;
          c.beginPath(); c.moveTo(X(a[0] + nx * sway(k)), Y(a[1] + ny * sway(k) + off)); c.lineTo(X(b[0] + nx * sway(k + 1)), Y(b[1] + ny * sway(k + 1) + off)); c.stroke();
        }
      }
    });
  }

  function ringAt(x, y, r, colour, fill) {
    c.beginPath(); c.ellipse(X(x), Y(y), r * u, r * u, 0, 0, 7);
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.setLineDash([u * 0.22, u * 0.16]); c.lineDashOffset = feel.calm ? 0 : -clock * 12; c.lineWidth = 3; c.strokeStyle = colour; c.stroke(); c.setLineDash([]);
  }
  function drawYards(s, selected, ghost, suggest) {
    for (const y of s.yards) {
      if (y.gear) continue;
      const on = selected === y.i, r = 0.34 + (on || suggest === y.i ? Math.sin(clock * 6) * 0.03 : 0);
      c.beginPath(); c.ellipse(X(y.x), Y(y.y - 0.04), r * u, r * 0.55 * u, 0, 0, 7);
      c.lineWidth = on ? 4 : 2.5; c.strokeStyle = on ? TEAL : 'rgba(255,255,255,.95)'; c.stroke();
      c.fillStyle = on ? TEAL : 'rgba(140,96,60,.8)';
      c.fillRect(X(y.x) - u * 0.13, Y(y.y - 0.04) - u * 0.03, u * 0.26, u * 0.06); c.fillRect(X(y.x) - u * 0.03, Y(y.y - 0.04) - u * 0.1, u * 0.06, u * 0.2);
      if (suggest === y.i && !on) nudge(y.x, y.y - 0.75);
    }
    const yard = selected === null ? null : s.yards[selected];
    if (!yard) return;
    const item = yard.gear ?? (ghost && { kind: ghost, level: 1, fork: null });
    if (!item) return;
    const w = working(s, yard, item);
    ringAt(yard.x, yard.y, w.reach, item.kind === 'tank' ? GOLD : TEAL, item.kind === 'tank' ? 'rgba(255,199,46,.13)' : 'rgba(47,224,204,.14)');
    if (w.least) ringAt(yard.x, yard.y, w.least, 'rgba(255,255,255,.7)');
    if (!yard.gear) frame(gearArt(item), 0, yard.x, yard.y, 0.82, { alpha: 0.72 });
  }

  function drawGear(s, y) {
    const item = y.gear, kick = feel.calm ? 0 : kicks.get(item.id) ?? 0, coned = item.coned > 0;
    const grow = Math.min(1, 0.5 + item.age * 3), pop = 1 + Math.max(0, 0.35 - item.age) * 0.8 * Math.sin(item.age * 24);
    let f = 0;
    if (item.kind === 'clothesline') f = coned ? 0 : Math.floor(clock * (kick ? 16 : 5) + y.i * 3) % 8;
    if (item.kind === 'pool') f = Math.floor(clock * 2 + y.i) % 2;
    const flip = ['sprinkler', 'washer', 'cannon'].includes(item.kind) && Math.cos(item.aim) < -0.05;
    if (coned) { c.save(); c.filter = 'grayscale(.7) brightness(.8)'; }
    frame(gearArt(item), f, y.x, y.y, 0.82 * grow * pop, { box: { ...ART.gear, frames: framesOf(item.kind) }, flip, sx: 1 + kick * 0.08, sy: 1 - kick * 0.1 });
    if (coned) { c.restore(); frame('cone', 0, y.x, y.y + 0.12, 1.25, { turn: Math.sin(clock * 6) * 0.04 }); nudge(y.x, y.y - 1.15); }
  }

  function drawFolk(s, z) {
    const kind = ZOMBIES[z.type], cured = z.kind === 'customer', boss = z.type === 'piano', rolling = z.roll > 0 && !cured;
    const strip = `folk-${z.type}`, hit = feel.calm ? 0 : hits.get(z.id) ?? 0, k = boss ? 0.66 : 1.06 * kind.size;
    const quick = cured ? 11 : 3 + z.pace * (z.charging > 0 ? 9 : 4.5) * (1 - z.wade), step = Math.floor(clock * quick + z.phase * 2);
    // Frames 0 to 3 are the zombie, 4 to 7 the customer and 8 the tumble.
    let f = cured ? 4 + (step % 4) : rolling ? 8 : step % 4;
    if (z.type === 'tradie' && !cured && !rolling && z.hat <= 0) f += 9;
    if (boss && z.slip > 0) f = beat % 2;
    const pop = feel.calm ? 0 : pops.get(z.id) ?? 0, boing = Math.sin((1 - pop) * 17) * pop * 0.34; // squashed first, then springs back
    const jig = feel.calm ? 0 : ((beat * 7 + z.id * 13) % 5 - 2) * 0.006;
    shadow(z.x, z.y, boss ? 0.62 : 0.26 * kind.size);
    if (z.wade > 0 && !rolling) { c.fillStyle = 'rgba(200,255,246,.85)'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + z.id; c.beginPath(); c.arc(X(z.x + Math.cos(a) * 0.24), Y(z.y + Math.sin(a) * 0.1 + Math.sin(clock * 4 + i) * 0.02), u * 0.075, 0, 7); c.fill(); } }
    if (z.type === 'influencer' && !cured) { c.beginPath(); c.arc(X(z.x), Y(z.y - 0.3), RULES.glareReach * u, 0, 7); c.fillStyle = `rgba(255,240,190,${0.16 + Math.sin(clock * 5) * 0.05})`; c.fill(); }
    if (rolling) {
      const spin = Math.floor(clock * 14) * -0.8 * (z.dx < 0 ? -1 : 1);
      c.save(); c.translate(X(z.x), Y(z.y - 0.42 * kind.size)); c.rotate(spin); c.translate(-X(z.x), -Y(z.y - 0.42 * kind.size));
      frame(strip, 8, z.x, z.y, k); c.restore();
      return;
    }
    frame(strip, f, z.x, z.y, k, { flip: z.dx < -0.12, turn: jig + (z.charging > 0 ? 0.16 * (z.dx < -0.12 ? -1 : 1) : 0), sx: 1 + hit * 0.1 + boing * 0.8, sy: 1 - hit * 0.1 - boing, box: boss ? ART['folk-piano'] : null });
    if (cured) return;
    const top = z.y - (boss ? 1.44 : 1.26 * kind.size) - 0.08;
    if (z.doses < z.maxDoses || boss) meter(z.x, top, boss ? 1.5 : 0.55, z.doses / z.maxDoses, TOMATO);
    if (z.hat > 0 && z.hat < z.maxHat) meter(z.x, top - 0.2, 0.55, z.hat / z.maxHat, GOLD);
  }
  function drawRoller(b) {
    const piano = b.kind === 'piano', n = piano ? 8 : 6, f = Math.floor(clock * (piano ? 11 : 13)) % n;
    shadow(b.x, b.y, piano ? 0.6 : 0.3);
    frame(piano ? 'roll-piano' : b.green ? 'roll-green' : 'roll-bin', piano ? f : n - 1 - f, b.x, b.y, piano ? 0.8 : 1.02, { flip: b.dx > 0, lift: Math.abs(Math.sin(clock * 16)) * 0.14 });
  }
  function drawHero(s) {
    const h = s.hero, moving = h.to && Math.hypot(h.to.x - h.x, h.to.y - h.y) > 0.05;
    let list = HERO[heroPose.name];
    if (moving && heroPose.name !== 'slam') { list = HERO.walk; heroFlip = h.to.x < h.x - 0.05; } else if (s.charge >= 1 && heroPose.name === 'stand') list = HERO.raise;
    const f = list[Math.floor(clock * (moving ? 9 : 2.5)) % list.length];
    if (!feel.calm && s.charge >= 1) { const g = c.createRadialGradient(X(h.x), Y(h.y - 0.6), 0, X(h.x), Y(h.y - 0.6), u * 1.3); g.addColorStop(0, 'rgba(255,214,80,.6)'); g.addColorStop(1, 'rgba(255,214,80,0)'); c.fillStyle = g; c.fillRect(X(h.x) - u * 1.4, Y(h.y) - u * 2, u * 2.8, u * 2.8); }
    c.beginPath(); c.ellipse(X(h.x), Y(h.y), u * 0.46, u * 0.22, 0, 0, 7); c.strokeStyle = TEAL; c.lineWidth = 3; c.stroke();
    shadow(h.x, h.y, 0.34);
    frame(`hero-${look}`, f, h.x, h.y, 1.1, { flip: heroFlip });
    if (h.to) { c.beginPath(); c.ellipse(X(h.to.x), Y(h.to.y), u * 0.3, u * 0.15, 0, 0, 7); c.strokeStyle = PAPER; c.lineWidth = 3; c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); }
  }

  function drawShots(s) {
    for (const v of s.vials) { bead(v.x - 0.08, v.y - 0.32, 0.05); bead(v.x, v.y - 0.4, 0.095); }
    for (const b of s.balls) {
      const t = Math.min(1, b.t / b.flight), x = b.from.x + (b.x - b.from.x) * t, y = b.from.y - 0.8 + (b.y - b.from.y + 0.8) * t, up = Math.sin(t * Math.PI) * 2;
      shadow(b.from.x + (b.x - b.from.x) * t, b.from.y + (b.y - b.from.y) * t, 0.16);
      bead(x, y - up, 0.17, '#fff8dc');
    }
  }
  function drawMark(m) {
    const t = m.age / m.life;
    if (t >= 1 || t < 0) return;
    c.save();
    if (m.kind === 'spray') {
      const n = m.big ? 11 : 7;
      for (let i = 0; i < n; i++) {
        const q = Math.min(1, t * 1.7) - i / n * 0.75;
        if (q < 0 || q > 1) continue;
        const arc = m.big ? 0 : Math.sin(q * Math.PI) * 0.35;
        bead(m.from.x + (m.to.x - m.from.x) * q, m.from.y + (m.to.y - m.from.y) * q - arc, (m.big ? 0.09 : 0.065) * (1 - i / n * 0.45));
      }
    } else if (m.kind === 'flick') {
      for (let i = 0; i < 14; i++) { const a = m.turn + i * 0.449 + t * 1.2, r = m.r * (0.25 + t * 0.75); bead(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r * 0.85 + t * 0.35, 0.07 * (1 - t * 0.6)); }
    } else if (m.kind === 'splat') {
      c.globalAlpha = Math.min(1, (1 - t) * 1.6); const grow = Math.min(1, t * 9);
      for (const [k, colour, dy] of [[1, '#d9c79a', 0.05], [0.95, '#fffbe9', 0]]) {
        c.fillStyle = colour; c.beginPath();
        for (let i = 0; i <= 26; i++) { const a = m.turn + (i % 26) / 26 * Math.PI * 2, r = m.r * grow * k * (0.72 + 0.26 * Math.sin(i * 2.4 + m.turn) * (i % 2 ? 1 : 0.4)); c[i ? 'lineTo' : 'moveTo'](X(m.x + Math.cos(a) * r), Y(m.y + dy + Math.sin(a) * r * 0.62)); }
        c.fill();
      }
    } else if (m.kind === 'crack') {
      c.globalAlpha = 1 - t; c.strokeStyle = INK; c.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = 0.5 + (i % 3) * 0.3; c.lineWidth = 4 - (i % 3); c.beginPath(); c.moveTo(X(m.x), Y(m.y)); c.lineTo(X(m.x + Math.cos(a) * r * 0.5 + 0.05), Y(m.y + Math.sin(a) * r * 0.25)); c.lineTo(X(m.x + Math.cos(a) * r), Y(m.y + Math.sin(a) * r * 0.55)); c.stroke(); }
    } else if (m.kind === 'pat') {
      // Lands flat and wide, then dries up. Moved 14 times a second, by hand.
      const a = Math.floor(m.age * 14) / 14, land = feel.calm ? 1 : a < 0.07 ? 0.6 : a < 0.14 ? 1.16 : a < 0.21 ? 0.95 : 1, left = (1 - t) * 3;
      stamp(splat(m.colour, m.k), m.x, m.y, m.r * land * (feel.calm ? 1 : Math.min(1, 0.5 + left * 0.5)), { turn: m.turn, sy: 0.64, alpha: Math.min(feel.calm ? 0.7 : 1, left) });
    } else if (m.kind === 'rolls') {
      // Rolled-out strips of plasticine, flung off whoever is back on their feet
      const a = Math.floor(m.age * 14) / 14 / m.life, near = m.r * (0.25 + a * 0.6), far = m.r * Math.min(1, 0.55 + a * 1.4);
      c.globalAlpha = Math.min(1, (1 - t) * 3) * (feel.calm ? 0.5 : 1); c.lineCap = 'round';
      for (const [wide, dy, pick] of [[0.24, 0.05, [INK]], [0.19, 0, [GOLD, TEAL, '#ff8fb5']], [0.05, -0.045, ['rgba(255,255,255,.65)']]]) for (let i = 0; i < 13; i++) {
        const q = i * 0.483 + 0.2, l = near + (far - near) * (0.65 + ((i * 5) % 4) * 0.12), bend = 0.1 * ((i % 3) - 1);
        c.strokeStyle = pick[i % pick.length]; c.lineWidth = wide * u * (1 - t * 0.5);
        c.beginPath(); c.moveTo(X(m.x + Math.cos(q) * near), Y(m.y + dy + Math.sin(q) * near * 0.8)); c.quadraticCurveTo(X(m.x + Math.cos(q + bend) * (near + l) / 2), Y(m.y + dy + Math.sin(q + bend) * ((near + l) / 2) * 0.8), X(m.x + Math.cos(q) * l), Y(m.y + dy + Math.sin(q) * l * 0.8)); c.stroke();
      }
    } else if (m.kind === 'thumb') {
      stamp(thumb(), m.x, m.y, m.r * 1.12 * (feel.calm || m.age > 0.07 ? 1 : 0.8), { sy: 0.72, alpha: Math.min(feel.calm ? 0.6 : 0.95, (1 - t) * 1.7) });
    } else if (m.kind === 'pestle') {
      const img = art.pestle, a = Math.floor(m.age * 14) / 14, down = a < 0.07 ? 0.72 : a < 0.14 ? 1.12 : 1, r = 1.5 * u;
      if (img) { c.globalAlpha = Math.min(1, (1 - t) * 2.5); c.translate(X(m.x + 0.75), Y(m.y - 0.35 - Math.max(0, t - 0.3) * 1.6)); c.rotate(Math.PI / 2 + 0.35 - t * 0.4); c.scale(2 - down, down); c.drawImage(img, -r, -r, r * 2, r * 2); }
    } else if (m.kind === 'ring') {
      c.globalAlpha = 1 - t;
      for (const [w, k] of [[9, 1], [4, 0.75]]) { c.beginPath(); c.arc(X(m.x), Y(m.y), m.r * k * (0.3 + t * 0.7) * u, 0, 7); c.lineWidth = w; c.strokeStyle = m.colour; c.stroke(); }
    } else if (m.kind === 'hat') {
      c.globalAlpha = Math.min(1, (1 - t) * 3); c.translate(X(m.x + t * 0.9), Y(m.y - Math.sin(t * 3) * 0.9)); c.rotate(t * 9);
      c.fillStyle = INK; c.beginPath(); c.arc(0, 0, u * 0.21, Math.PI, 0); c.fill(); c.fillStyle = PAPER; c.beginPath(); c.arc(0, 0, u * 0.18, Math.PI, 0); c.fill(); c.fillRect(-u * 0.25, -u * 0.03, u * 0.5, u * 0.07);
    } else if (m.kind === 'cone') frame('cone', 0, m.x + t * 1.6, m.y - Math.sin(t * 3) * 1.1, 1.25, { turn: t * 8, alpha: 1 - t * t });
    c.restore();
  }
  function drawDrops(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 7 * dt;
      if (d.age > d.life) { drops.splice(i, 1); continue; }
      const r = d.r * 1.35 * (1 - (d.age / d.life) * 0.6) * u;
      c.drawImage(crumb(d.colour), X(d.x) - r, Y(d.y) - r, r * 2, r * 2);
    }
  }
  /** Maximum Daily Dose: one great roll of plasticine, down the whole hill. */
  function drawWave(dt) {
    wave.age += dt;
    const t = (feel.calm ? wave.age : Math.floor(wave.age * 24) / 24) / 0.95;
    if (t >= 1.15) { wave = null; return; }
    const gap = Math.max(1.35, W / u / 16), first = Math.floor(-ox / u / gap) - 1, n = Math.ceil(W / u / gap) + 3;
    c.save(); c.globalAlpha = feel.calm ? 0.55 * Math.min(1, (1.15 - t) * 4) : 1;
    for (const [back, colour, r] of [[3.3, '#0f8f86', 1.15], [2.1, '#ff8fb5', 0.72], [1.6, '#2fe0cc', 1.3], [0, '#a8fff0', 1.05]]) {
      const y = -2.5 + t * (TALL + 6) - back;
      for (let i = 0; i < n; i++) {
        const x = (first + i + (back % 1)) * gap, dip = Math.sin(i * 1.9 + back) * 0.45, roll = feel.calm ? i : i + t * 9;
        c.save(); c.translate(X(x), Y(y + dip)); c.rotate(roll); const s = r * gap * 0.72 * u * (1 + ((i * 7) % 3) * 0.12); c.drawImage(lump(colour), -s, -s, s * 2, s * 2); c.restore();
      }
    }
    c.restore();
  }
  function drawCheer(dt) {
    cheer.age += dt;
    const { letters, wide, age, life } = cheer;
    if (age > life) { cheer = null; return; }
    // Low on the hill, where nobody is about to get in
    const room = ox * 2 + WIDE * u, left = room / 2 - wide / 2, y = oy + TALL * 0.66 * u;
    letters.forEach((l, i) => {
      const a = Math.floor((age - i * 0.028) * 14) / 14;
      if (a < 0) return;
      const [sx, sy, up] = feel.calm ? [1, 1, 0] : a < 0.07 ? [0.7, 1.5, 0.6] : a < 0.14 ? [1.35, 0.6, 0] : a < 0.21 ? [0.92, 1.12, 0] : [1, 1, 0];
      c.save(); c.globalAlpha = Math.min(1, (life - age) * 4); c.translate(left + l.x, y + l.h * (0.5 - up)); c.rotate(l.turn + (feel.calm ? 0 : ((beat + i) % 3 - 1) * 0.02)); c.scale(sx, sy);
      c.drawImage(l.img, -l.w / 2, -l.h, l.w, l.h); c.restore();
    });
  }
  function drawFloats(dt) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.age += dt; f.y -= 24 * dt;
      if (f.age > f.life) { floats.splice(i, 1); continue; }
      const pop = f.age < 0.12 ? 0.6 + f.age * 3.4 : 1;
      c.save(); c.globalAlpha = Math.min(1, (f.life - f.age) * 4); c.translate(f.x, f.y); c.scale(pop, pop);
      c.font = `${f.size}px ${FONT}`; c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(f.text, 0, 0); c.fillStyle = f.colour; c.fillText(f.text, 0, 0);
      c.restore();
    }
  }

  return {
    resize, draw, react, streak, pickYard, pickBird, pickRoad,
    /** Fetch a street's picture ahead of time, so a shift doesn't open on bare sky. */
    fetchStreet: (id) => load(`street-${id}`),
    set look(n) { if (n !== look) { look = n; load(`hero-${n}`); } },
    clear() { drops.length = marks.length = floats.length = 0; hits.clear(); kicks.clear(); pops.clear(); cheer = wave = null; flash = knock = bruise = 0; pose('stand', 0); },
    /** Where a board point is on the screen, for the browser test. */
    spot: (x, y) => ({ x: X(x), y: Y(y) }),
    /** How much a yard's height helps, for the tray. */
    outlook: (yard) => ({ pace: Math.round(RULES.pressure * (1 - height(yard.y)) * 100), reach: Math.round(RULES.outlook * height(yard.y) * 100) }),
    get unit() { return u; },
  };
}
