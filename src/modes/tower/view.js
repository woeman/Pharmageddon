// Draws the hill on a canvas and turns a point on the screen into a place on
// it. Everything is a photograph of a clay model, in assets/tower, and moves a
// few frames a second, the way clay does.
import { ZOMBIES } from '../../shared/zombies.js';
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
const HERO = { stand: [0, 1], walk: [2, 3, 4, 5], wind: [6], throw: [7], raise: [8], slam: [9], cheer: [10] };

export function createView(canvas, { calm = false, look = 1, curedLine = () => '' } = {}) {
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
  for (const name of ['roll-bin', 'roll-green', 'roll-piano', 'cone', 'ibis', 'pharmacy', `hero-${look}`]) load(name);
  for (const kind of Object.keys(GEAR)) for (const v of [1, 2, ...GEAR[kind].forks.map((f) => f.id)]) load(`gear-${kind}-${v}`);

  let W = 0, H = 0, dpr = 1, u = 40, ox = 0, oy = 0, clock = 0, beat = 0, shake = 0, flash = 0;
  let street = null, backdrop = null, floor = 0, knock = 0;
  let heroPose = { name: 'stand', left: 0 }, heroFlip = false;
  const drops = [], marks = [], floats = [], hits = new Map(), kicks = new Map();

  // ---- Where things are -----------------------------------------------------
  const X = (x) => ox + x * u, Y = (y) => oy + y * u;
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const tray = document.getElementById('tray').getBoundingClientRect();
    const beside = W > H && H < 560; // a phone on its side: the tray stands to the right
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
    if (calm) n = Math.ceil(n / 3);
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
        burst(z.x, z.y - 0.5, [TEAL, '#c9fff6', '#ff8fb5', GOLD], 14, 1.1);
        float(`+${e.favours}`, z.x, z.y - 1.15, { colour: GOLD, size: e.favours > 1 ? 21 : 17, life: 0.9 });
        break;
      case 'sale':
        float(`$${e.amount}`, z.x + (Math.random() - 0.5), 1.2, { colour: '#a6f58a', size: 18 });
        if (Math.random() < 0.14 || ZOMBIES[z.type].boss) float(curedLine(z.type), 4.5, 2.6, { size: 14, life: 2.4 });
        break;
      case 'bowled': burst(z.x, z.y - 0.3, [PAPER, GOLD], 6); break;
      case 'crash': burst(e.x, Math.min(TALL, e.y), e.kind === 'piano' ? ['#5b2e1c', PAPER, INK, GOLD] : ['#3c5a44', '#e2392b', PAPER], e.kind === 'piano' ? 40 : 10, 1.4); if (e.kind === 'piano') { shake = 1; float('Ground floor.', 4.5, TALL - 1, { size: 26, life: 2 }); } break;
      case 'throw': pose('throw', 0.32); heroFlip = z.x < s.hero.x; break;
      case 'slam': pose('slam', 0.55); shake = 1; flash = 0.7; marks.push({ kind: 'ring', x: e.x, y: e.y, r: RULES.slam.reach, colour: GOLD, age: 0, life: 0.5 }); marks.push({ kind: 'crack', x: e.x, y: e.y, age: 0, life: 1.4 }); burst(e.x, e.y, ['#8c8698', GOLD, PAPER], 26, 1.6); break;
      case 'raid': case 'braced': knock = 1; shake = 0.8; burst(4.5, 1.5, ['#a56a3a', PAPER, TOMATO], 20, 1.2); float(e.type === 'raid' ? 'Timber!' : 'The brace held', 4.5, 0.4, { colour: e.type === 'raid' ? '#ffb09a' : TEAL, size: 24, life: 1.4 }); break;
      case 'cone': burst(y.x, y.y, [TOMATO, PAPER], 6); break;
      case 'coneGone': marks.push({ kind: 'cone', x: y.x, y: y.y - 0.6, age: 0, life: 0.7 }); break;
      case 'shoo': { const p = birdSpot(e.bird); burst(p.x, p.y - 0.4, [PAPER, INK], 9); float('Shoo!', p.x, p.y - 1.2); break; }
      case 'stolen': { const p = birdSpot(e.bird); float(e.took ? `Took ${e.took} favours` : 'Nothing to take', p.x, p.y - 1.2, { colour: '#ffb09a', life: 1.6 }); break; }
      case 'slip': shake = Math.max(shake, 0.3); float('Whoa, whoa, whoa', z.x, z.y - 1.4, { size: 16, life: 1.3 }); break;
      case 'won': pose('cheer', 9); break;
    }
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
    shake = Math.max(0, shake - dt * 2.4); flash = Math.max(0, flash - dt * 2); knock = Math.max(0, knock - dt * 1.6);
    for (const map of [hits, kicks]) for (const [id, v] of map) v - dt * 5 > 0 ? map.set(id, v - dt * 5) : map.delete(id);
    if (heroPose.left > 0 && (heroPose.left -= dt) <= 0) heroPose = { name: 'stand', left: 0 };
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingQuality = 'high';
    if (backdrop) c.drawImage(backdrop, 0, 0, W, H); else { c.fillStyle = SKY[s.street.id]; c.fillRect(0, 0, W, H); }
    c.save();
    if (shake && !calm) c.translate(Math.sin(clock * 71) * shake * 5, Math.cos(clock * 57) * shake * 4);

    drawRunoff(s);
    for (const m of marks) if (m.kind === 'splat' || m.kind === 'crack') drawMark(m);
    if (!demo) drawYards(s, selected, ghost, suggest);
    const lost = 1 - s.stilts / s.maxStilts;
    const things = [
      { y: 1.6, run: () => frame('pharmacy', 0, 4.5, 1.72, 0.95, { turn: lost * 0.13 * (calm ? 1 : 1) + Math.sin(clock * 30) * knock * 0.02 }) },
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
    for (const m of marks) { m.age += dt; if (m.kind !== 'splat' && m.kind !== 'crack') drawMark(m); }
    for (let i = marks.length - 1; i >= 0; i--) if (marks[i].age >= marks[i].life) marks.splice(i, 1);
    drawDrops(dt);
    c.restore();
    if (flash && !calm) { c.fillStyle = `rgba(255,236,170,${flash * 0.5})`; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
  }

  /** Something here wants a tap. */
  function nudge(x, y) {
    const by = calm ? 0 : Math.abs(Math.sin(clock * 5)) * 0.16;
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
    c.setLineDash([u * 0.22, u * 0.16]); c.lineDashOffset = calm ? 0 : -clock * 12; c.lineWidth = 3; c.strokeStyle = colour; c.stroke(); c.setLineDash([]);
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
    const item = y.gear, kick = calm ? 0 : kicks.get(item.id) ?? 0, coned = item.coned > 0;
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
    const strip = `folk-${z.type}`, hit = calm ? 0 : hits.get(z.id) ?? 0, k = boss ? 0.66 : 1.06 * kind.size;
    const quick = cured ? 11 : 3 + z.pace * (z.charging > 0 ? 9 : 4.5) * (1 - z.wade), step = Math.floor(clock * quick + z.phase * 2);
    // Frames 0 to 3 are the zombie, 4 to 7 the customer and 8 the tumble.
    let f = cured ? 4 + (step % 4) : rolling ? 8 : step % 4;
    if (z.type === 'tradie' && !cured && !rolling && z.hat <= 0) f += 9;
    if (boss && z.slip > 0) f = beat % 2;
    const jig = calm ? 0 : ((beat * 7 + z.id * 13) % 5 - 2) * 0.006;
    shadow(z.x, z.y, boss ? 0.62 : 0.26 * kind.size);
    if (z.wade > 0 && !rolling) { c.fillStyle = 'rgba(200,255,246,.85)'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + z.id; c.beginPath(); c.arc(X(z.x + Math.cos(a) * 0.24), Y(z.y + Math.sin(a) * 0.1 + Math.sin(clock * 4 + i) * 0.02), u * 0.075, 0, 7); c.fill(); } }
    if (z.type === 'influencer' && !cured) { c.beginPath(); c.arc(X(z.x), Y(z.y - 0.3), RULES.glareReach * u, 0, 7); c.fillStyle = `rgba(255,240,190,${0.16 + Math.sin(clock * 5) * 0.05})`; c.fill(); }
    if (rolling) {
      const spin = Math.floor(clock * 14) * -0.8 * (z.dx < 0 ? -1 : 1);
      c.save(); c.translate(X(z.x), Y(z.y - 0.42 * kind.size)); c.rotate(spin); c.translate(-X(z.x), -Y(z.y - 0.42 * kind.size));
      frame(strip, 8, z.x, z.y, k); c.restore();
      return;
    }
    frame(strip, f, z.x, z.y, k, { flip: z.dx < -0.12, turn: jig + (z.charging > 0 ? 0.16 * (z.dx < -0.12 ? -1 : 1) : 0), sx: 1 + hit * 0.1, sy: 1 - hit * 0.1, box: boss ? ART['folk-piano'] : null });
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
    if (!calm && s.charge >= 1) { const g = c.createRadialGradient(X(h.x), Y(h.y - 0.6), 0, X(h.x), Y(h.y - 0.6), u * 1.3); g.addColorStop(0, 'rgba(255,214,80,.6)'); g.addColorStop(1, 'rgba(255,214,80,0)'); c.fillStyle = g; c.fillRect(X(h.x) - u * 1.4, Y(h.y) - u * 2, u * 2.8, u * 2.8); }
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
    if (t >= 1) return;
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
      bead(d.x, d.y, d.r * (1 - (d.age / d.life) * 0.6), d.colour);
    }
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
    resize, draw, react, pickYard, pickBird, pickRoad,
    /** Fetch a street's picture ahead of time, so a shift doesn't open on bare sky. */
    fetchStreet: (id) => load(`street-${id}`),
    set look(n) { if (n !== look) { look = n; load(`hero-${n}`); } },
    clear() { drops.length = marks.length = floats.length = 0; hits.clear(); kicks.clear(); shake = flash = knock = 0; pose('stand', 0); },
    /** Where a board point is on the screen, for the browser test. */
    spot: (x, y) => ({ x: X(x), y: Y(y) }),
    /** How much a yard's height helps, for the tray. */
    outlook: (yard) => ({ pace: Math.round(RULES.pressure * (1 - height(yard.y)) * 100), reach: Math.round(RULES.outlook * height(yard.y) * 100) }),
    get unit() { return u; },
  };
}
