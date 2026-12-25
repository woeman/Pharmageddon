// Draws The Last Dose. It reads the game and never changes it.
import { drawFolk, drawHero, INK } from '../../shared/sprites.js';
import { ZOMBIES } from '../../shared/zombies.js';
import { FIELD, HERO, PHASES, RIVALS } from './config.js';
import { badge, fieldWidth, giant, mouthful, stands } from './sim.js';
import { createStamps, box, oval, shape, words } from './stamps.js';
import { paintCity, paintRoof, paintSky } from './scenery.js';
import { createGiant } from './giant-art.js';

const TEAL = '#2fe0cc', HOT = '#ff5a3c', DAWN = { sky: '#ffb37a', deep: '#4f7fb0', glow: '#fff3c8' };
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const ease = (k) => k * k * (3 - 2 * k);
const picture = (file) => { const img = new Image(); img.src = new URL(`../../../assets/${file}`, import.meta.url); return img; };
const ready = (img) => img.complete && img.naturalWidth > 0;
const CURED = ['bowls', 'gym', 'tradie', 'tourist', 'intern'];

export function createView(canvas, { calm }) {
  const c = canvas.getContext('2d', { alpha: false });
  const stamps = createStamps(), art = createGiant(() => { skies = {}; });
  const cured = CURED.map((who) => picture(`characters/cured-${who}.webp`));
  const barnaby = picture('match/cured-founder.webp'); // him after: the right size, in sandals
  const rivals = {}, pets = {}; // fetched when somebody is about to need them
  let room = { left: 0, right: 460, top: 0, scale: 1, wide: 460 }, sharp = Math.min(2, devicePixelRatio || 1);
  let skies = {}, city = null, roof = null, field = 460;
  let bits = [], notes = [], waves = [], time = 0, shake = 0, wince = 0, pose = 'throw', poseFor = 0, sceneFor = 0, stage = '', face = 1, lately = { id: '', t: 0 };

  function resize(width) {
    const wide = innerWidth, tall = innerHeight;
    canvas.width = Math.round(wide * sharp); canvas.height = Math.round(tall * sharp);
    field = width ?? fieldWidth(wide, tall);
    const scale = Math.min(tall / FIELD.tall, wide / field), across = wide / scale;
    room = { scale: scale * sharp, css: scale, left: (field - across) / 2, right: (field + across) / 2, top: FIELD.tall - tall / scale };
    stamps.size(room.scale);
    skies = {}; city = null; roof = null;
    return field;
  }
  const skyFor = (n) => (skies[n] ??= paintSky(canvas.width, canvas.height, room, n > 5 ? DAWN : PHASES[n].look, n > 5 ? null : art.sky()));
  const flat = (img, alpha = 1) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha; c.drawImage(img, 0, 0); c.restore(); };

  // ---- Little effects ------------------------------------------------------------
  function burst(x, y, many, { colour = TEAL, speed = 200, size = 5, life = 0.5, up = 0, pull = 500 } = {}) {
    for (let i = 0; i < many && bits.length < 170; i++) { const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, size: size * (0.5 + Math.random()), colour, life, t: 0, pull }); }
  }
  function say(text, x, y, { size = 30, fill = '#fff', life = 0.9 } = {}) { if (notes.length > 7) notes.shift(); notes.push({ text, x: clamp(x, 60, field - 60), y, size, fill, life, t: 0, turn: (Math.random() - 0.5) * 0.2 }); }
  const jolt = (n) => { if (!calm) shake = Math.max(shake, n); };

  function react(e, g) {
    switch (e.type) {
      case 'hit': wince = 1; if (Math.random() < 0.7) burst(e.x, e.y, 3, { speed: 260, size: 6, life: 0.35 }); break;
      case 'near': pose = 'throw'; burst(e.x, e.y, 4, { speed: 120 }); break;
      case 'cure': burst(e.x, e.y - 50, 12, { speed: 190, up: 80 }); say(e.heal ? '+1 patience' : `$${e.pay}`, e.x, e.y - 105, { size: 28, fill: e.heal ? '#8dffef' : '#ffd23c' }); break;
      case 'clause': burst(e.x, e.y, 16, { speed: 230 }); say(e.heal ? '+1 patience' : e.legal ? 'Clause!' : 'Aw.', e.x, e.y - 40, { size: 38, fill: '#8dffef', life: 1.2 }); break;
      case 'puff': burst(e.x, e.y, 3, { colour: '#fff1d2', speed: 110, life: 0.4, pull: 0 }); break;
      case 'blocked': burst(e.x, e.y, 3, { colour: '#9be07a', speed: 130 }); break;
      case 'splat': burst(e.x, e.y, 9, { colour: e.tonic ? '#b04ae0' : '#9ccb3d', speed: 170, up: 120, pull: 800 }); break;
      case 'peel': burst(e.at.x, e.at.y, 16, { colour: '#ffd23c', speed: 260, size: 9, life: 0.9, pull: 300 }); say(e.last ? 'LABEL OFF!' : 'RRRIP!', e.at.x, e.at.y - 110, { size: 44, fill: '#ffd23c', life: 1.2 }); jolt(6); break;
      case 'glug': say('GLUG GLUG', giant(g).face.x, 180, { size: 44, fill: '#dba4ff', life: 1.6 }); break;
      case 'struck': pose = 'swing'; poseFor = 0.2; burst(g.hero.x, badge(g).y, 14, { colour: '#ffb03c', speed: 260 }); jolt(11); waves.push({ x: g.hero.x, y: badge(g).y, t: 0, colour: HOT, size: 150 }); break;
      case 'shielded': say('PTOO!', g.hero.x, badge(g).y - 70, { size: 40, fill: '#fff' }); burst(g.hero.x, badge(g).y, 12, { colour: '#fff', speed: 230 }); break;
      case 'special': pose = 'swing'; poseFor = 0.7; jolt(12); waves.push({ x: g.hero.x, y: badge(g).y, t: 0, colour: TEAL, size: 1300 }); say('THE FULL COURSE', field / 2, 640, { size: 50, fill: '#8dffef', life: 1.3 }); break;
      case 'landed': jolt(7); burst(e.x, e.y, 10, { colour: '#cbb4e8', speed: 200, up: 60 }); break;
      case 'crumble': burst(e.x, e.y - 50, 14, { colour: '#e9d7ff', speed: 190, size: 9 }); break;
      case 'beaten': pose = 'cheer'; poseFor = 2.6; jolt(10); burst(giant(g).face.x, giant(g).face.y, 40, { speed: 460, size: 9, life: 1.1 }); break;
      case 'assist': lately = { id: e.id, t: 1.6 }; break;
      case 'full': say('FULL!', giant(g).face.x, 170, { size: 66, fill: '#8dffef', life: 1.4 }); break;
      case 'swallow': say('GULP.', giant(g).face.x, 180, { size: 72, fill: '#dba4ff', life: 2 }); jolt(6); break;
      case 'asked': case 'won': pose = 'stand'; poseFor = 2.4; break;
      case 'phase':
        if (e.n === 3) for (const r of RIVALS) { rivals[r.id] ??= picture(`battle/rival-${r.id}.webp`); pets[r.id] ??= picture(`battle/pet-${r.pet}.webp`); }
        if (e.n > 3) react({ type: 'phase', n: 3 }, g);
    }
  }

  // ---- The big picture ---------------------------------------------------------------
  function drawGiant(g, menu) {
    if (g.stage === 'won') return;
    const at = giant(g), t = calm ? time * 0.5 : time;
    let size = at.size, x = at.face.x, y = at.face.y, turn = Math.sin(t * 0.8) * 0.02;
    let mood = g.stage === 'intro' || g.timers.length ? 'shout' : 'bliss', mouth = 'smile', full = mouthful(g), bottle = { ...at.bottle };
    if (g.phase === 5) mouth = g.stage === 'hold' || g.stage === 'swallow' ? 'full' : g.mouth.open ? 'open' : 'full';
    if (g.phase === 1 && g.drink.state === 'glug') mouth = 'spit';
    if (g.stage === 'outro') { turn += Math.sin(time * 9) * (calm ? 0 : 0.025); y += 12; }
    if (g.stage === 'hold') { const k = g.held / PHASES[5].hold; full = 1 + k * 0.6; if (!calm) x += Math.sin(time * 50) * k * 7; y -= k * 16; }
    if (g.stage === 'spit') { mouth = sceneFor < 0.9 ? 'full' : 'spit'; full = 1.7 - Math.min(1.7, sceneFor * 0.9); y += sceneFor < 0.9 ? -34 * sceneFor : 12; }
    if (g.stage === 'shrink') {
      // Down in jerks, like a lilo with the plug out
      const k = clamp(sceneFor / 2.2, 0, 1), jerk = k + Math.sin(k * Math.PI * 5) * 0.035 * (1 - k);
      if (k >= 1) return;
      size *= 1 - jerk * 0.88; const end = man(g); x += (end.x - x) * ease(k); y += (end.y - 80 - y) * ease(k); turn += Math.sin(time * 16) * 0.12 * (calm ? 0 : 1);
      bottle = null; mouth = 'smile';
    }
    if (g.phase > 1 && g.stage !== 'spit') bottle = bottle && { x: at.bottle.x + (at.size - 1) * Math.min(90, field * 0.1), y: at.bottle.y + 10 };
    if (g.phase === 5 && g.stage !== 'shrink') bottle = null; // he has finished it
    if (g.phase === 5) mood = mouth === 'open' || mouth === 'spit' ? 'shout' : 'puff';
    if (g.stage === 'spit' && sceneFor > 3.7) mouth = 'smile';
    if (g.stage === 'outro' || g.stage === 'shrink' || (g.stage === 'spit' && sceneFor > 3.7)) mood = 'realise';
    if (g.phase === 1 && at.lift > 0.2) mood = 'puff';
    if (menu) mood = 'bliss';
    if (bottle) bottle.lift = at.lift;
    art.draw(c, { mood, menu, away: Math.min(280 * size, field * 0.5), pixels: room.scale, keptSize: at.size, x, y, size, turn, mouth, full, bottle, strips: g.strips.map((s) => s / g.strip), time: t, calm, wince });
  }
  const man = (g) => ({ x: g.hero.x < g.width / 2 ? Math.min(g.width - 70, g.hero.x + 150) : Math.max(70, g.hero.x - 150), y: 868 });

  /** A bracket round whatever wants dosing, so nobody has to guess. */
  function pointer(g) {
    if (g.stage !== 'fight') return;
    const at = giant(g), spot = g.phase === 1 ? (g.strips.some((s) => s > 0) ? { ...at.bottle, r: 78, say: 'DOSE THE BOTTLE' } : { ...at.face, r: 108, say: 'NOW DOSE HIM' }) : g.phase === 5 && g.mouth.open ? { ...at.face, y: at.face.y + 14, r: 74, say: 'RINSE!' } : null;
    if (!spot || (g.phase === 1 && g.clock > 22)) return;
    const r = spot.r + (calm ? 0 : Math.sin(time * 5) * 5);
    c.strokeStyle = INK; c.lineCap = 'round';
    for (const [wide, colour] of [[11, INK], [5, TEAL]]) { c.lineWidth = wide; c.strokeStyle = colour; c.beginPath(); for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(spot.x + sx * r, spot.y + sy * r * 0.55); c.lineTo(spot.x + sx * r, spot.y + sy * r); c.lineTo(spot.x + sx * r * 0.55, spot.y + sy * r); } c.stroke(); }
    words(c, spot.say, clamp(spot.x, 90, field - 90), spot.y + r + 24, 25, { fill: '#8dffef' });
  }

  function drawRoofline(g) {
    for (const p of g.puddles) {
      const k = Math.min(1, p.t * 8) * clamp((p.life - p.t) / 0.4, 0, 1);
      shape(c, HOT, oval(p.x, p.y, (p.rx + 5) * k, (p.ry + 4) * k), 0); shape(c, p.tonic ? '#8a2cc4' : '#8fbf34', oval(p.x, p.y, p.rx * k, p.ry * k), 3); shape(c, p.tonic ? '#c77dff' : '#d4f27a', oval(p.x - p.rx * 0.3, p.y - p.ry * 0.25, p.rx * 0.32 * k, p.ry * 0.28 * k), 0);
    }
    for (const s of g.stuff) if (s.to && !s.asleep) mark(s.to.x, s.to.y, s.kind === 'tonic' ? 84 : 56, s.kind === 'tonic' ? 26 : 19, s.t / s.air);
    for (const s of g.shops) if (!stands(s)) mark(s.x, s.y + 8, 74, 34, s.t / s.land);
    for (const s of g.shops) {
      if (stands(s)) { const shook = s.shake > 0 && !calm ? Math.sin(time * 60) * 0.02 * (s.shake -= 0.1) : 0; stamps.shop(c, s, s.x, s.y, shook); if (s.hits < 6) words(c, 'CLOSING DOWN', s.x, s.y - 28, 23, { fill: '#ffd23c' }); } else { const k = s.t / s.land; if (k > 0.35) stamps.shop(c, s, s.x, s.y - (1 - ((k - 0.35) / 0.65) ** 2) * 900, 0); }
    }
    for (const z of [...g.crowd].sort((a, b) => a.y - b.y)) {
      c.save(); c.translate(z.x, z.y); const tall = 0.86 * ZOMBIES[z.type].size; c.scale(tall, tall);
      if (z.kind === 'zombie') { shape(c, 'rgba(10,4,22,.5)', oval(0, 0, 26, 7), 0); }
      drawFolk(c, ZOMBIES[z.type].look, { time, phase: z.phase, cured: z.kind !== 'zombie', skin: z.skin, hit: calm ? 0 : z.hit, flip: z.left });
      c.restore();
      if (z.kind === 'zombie' && z.maxDoses > 1) for (let i = 0; i < z.maxDoses; i++) shape(c, i < z.doses ? HOT : TEAL, oval(z.x + (i - (z.maxDoses - 1) / 2) * 13, z.y - 104 * tall, 5), 2.5);
    }
  }
  /** Something is about to land here. */
  function mark(x, y, rx, ry, k) {
    shape(c, 'rgba(255,90,60,.2)', oval(x, y, rx, ry), 3.5, HOT); shape(c, 'rgba(255,90,60,.5)', oval(x, y, rx * clamp(k, 0, 1), ry * clamp(k, 0, 1)), 0);
  }

  function drawHim(g) {
    const h = g.hero, at = badge(g), blink = h.safe > 0 && g.stage === 'fight';
    if ((poseFor -= 1 / 60) < 0 && g.stage === 'fight') pose = 'throw';
    if (g.stage === 'quiet' || g.stage === 'ask' || g.stage === 'intro' || g.stage === 'shrink' || g.stage === 'won') pose = 'stand';
    if (Math.abs(h.vx) > 60) face = Math.sign(h.vx);
    shape(c, 'rgba(8,3,20,.55)', oval(h.x, h.y, 36, 10), 0);
    c.save(); c.translate(h.x, h.y); c.rotate(clamp(h.vx / 5200, -0.16, 0.16)); c.scale(1.22, 1.22);
    if (blink) c.globalAlpha = calm ? 0.65 : 0.62 + Math.sin(time * 11) * 0.2; // a slow pulse, not a strobe
    drawHero(c, pose, { time, flip: face < 0 });
    c.restore();
    if (g.shield > 0 && g.stage === 'fight') { shape(c, 'rgba(235,255,250,.16)', oval(h.x, at.y, 58 + Math.sin(time * 3) * 2), 4 + g.shield * 1.5, 'rgba(240,255,250,.9)'); }
    if (g.stage === 'won' || g.stage === 'shrink' || g.stage === 'spit') return;
    // The badge: the only part of him that counts
    shape(c, 'rgba(47,224,204,.35)', oval(at.x, at.y, HERO.radius + 7), 0); shape(c, '#fff', oval(at.x, at.y, HERO.radius), 3.5); shape(c, '#0b8f86', box(at.x - 2.6, at.y - 7.5, 5.2, 15), 0); shape(c, '#0b8f86', box(at.x - 7.5, at.y - 2.6, 15, 5.2), 0);
  }

  function drawStuff(g) {
    for (const s of g.shots) stamps.small(c, s.tag === 'bulk' ? 'tag' : 'dose', s.x, s.y, Math.atan2(s.vx, -s.vy), s.small ? 0.7 : 1);
    if (g.wall > 0) {
      const fade = Math.min(1, g.wall * 2);
      c.globalAlpha = fade;
      for (let x = 22, i = 0; x < field + 20; x += 44, i++) for (const row of [0, 1]) stamps.put(c, stamps.keep('note', 52, 30, (d) => { shape(d, '#7fc96a', box(-23, -12, 46, 24, 3), 3.5); shape(d, null, box(-19, -8, 38, 16, 2), 1.5, '#eaffdf'); words(d, '$11', 0, 1, 14, { fill: '#103c1c', line: 0 }); }), x + row * 22, 704 + row * 20 + Math.sin(time * 3 + i) * 3, Math.sin(i * 9) * 0.1);
      c.globalAlpha = 1;
    }
    for (const s of g.stuff) {
      if (s.asleep) c.globalAlpha = clamp((1.6 - s.t) / 0.8, 0, 0.75);
      const tilt = s.asleep ? 0.5 : 0;
      if (s.kind === 'strip') stamps.strip(c, s);
      else if (s.kind === 'clause') stamps.clause(c, s);
      else if (s.kind === 'bubble') stamps.small(c, 'bubble', s.x, s.y, 0, s.r / 20);
      else stamps.small(c, s.kind, s.x, s.y, s.kind === 'letter' || s.kind === 'cup' ? tilt : s.kind === 'bill' ? Math.sin(s.t * 2.1 + s.wave) * 0.35 : s.spin + s.t * 3 * (s.id % 2 ? 1 : -1), s.to ? 1.15 : 1, s.ch);
      if (s.asleep) { words(c, 'z', s.x + 18, s.y - 20 - s.t * 16, 26, { fill: '#cfe3ff' }); c.globalAlpha = 1; }
    }
  }

  /** The queue he looks after, in front of the shop, and whoever has turned up. */
  function drawQueue(g) {
    const gap = 58, many = Math.ceil((room.right - room.left) / gap) + 1, left = g.stage === 'lost' ? 0 : 1;
    for (let i = 0; i < many; i++) {
      const img = cured[(i * 7 + 2) % cured.length];
      if (!ready(img)) continue;
      const tall = 150 + (i % 3) * 9, wide = (tall * img.width) / img.height, x = room.left + 20 + i * gap, hop = Math.abs(Math.sin(time * (g.stage === 'spit' || g.stage === 'shrink' || g.stage === 'won' ? 6 : 1.7) + i * 1.9)) * 5 * left;
      stamps.put(c, stamps.keep(`queue${(i * 7 + 2) % cured.length}`, wide, tall, (d) => { d.drawImage(img, -wide / 2, -tall / 2, wide, tall); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(30,12,60,.34)'; d.fillRect(-wide / 2, -tall / 2, wide, tall); }), x, 931 + (i % 2) * 9 + tall / 2 - hop);
    }
    const spots = Math.min(field, 900);
    g.here.forEach((id, i) => {
      const img = rivals[id], pet = pets[id];
      if (!img || !ready(img) || !ready(pet)) return;
      const place = [0, 5, 1, 4, 2, 3][i], x = field / 2 + ((place + 0.5) / 6 - 0.5) * spots, busy = lately.id === id && lately.t > 0, tall = 112;
      const up = busy ? 16 : Math.abs(Math.sin(time * 2 + i)) * 4, frame = busy ? 1 : 0;
      stamps.put(c, stamps.keep(`rival${id}${frame}`, 98, tall, (d) => d.drawImage(img, frame * 580, 0, 580, 660, -49, -tall / 2, 98, tall)), x, 947 - up);
      stamps.put(c, stamps.keep(`pet${id}${frame}`, 53, 48, (d) => d.drawImage(pet, frame * 560, 0, 560, 500, -26.5, -24, 53, 48)), x + 33, 981 - up * 0.6);
    });
  }

  function drawEffects(dt) {
    for (const w of waves) { const k = (w.t += dt / (w.size > 400 ? 0.8 : 0.45)); c.globalAlpha = clamp(1 - k, 0, 1); shape(c, null, oval(w.x, w.y, ease(clamp(k, 0, 1)) * w.size + 10), 26 * (1 - Math.min(1, k)) + 3, w.colour); }
    waves = waves.filter((w) => w.t < 1);
    for (const b of bits) { b.t += dt; b.vy += b.pull * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = clamp((b.life - b.t) / b.life * 1.6, 0, 1); c.fillStyle = b.colour; c.beginPath(); c.arc(b.x, b.y, b.size, 0, 7); c.fill(); }
    bits = bits.filter((b) => b.t < b.life);
    for (const n of notes) { n.t += dt; const k = n.t / n.life; c.globalAlpha = clamp((1 - k) * 3, 0, 1); c.save(); c.translate(n.x, n.y - k * 34); c.rotate(n.turn); const s = calm ? 1 : Math.min(1, 0.5 + n.t * 6); c.scale(s, s); words(c, n.text, 0, 0, n.size, { fill: n.fill, wide: field - 40 }); c.restore(); }
    notes = notes.filter((n) => n.t < n.life);
    c.globalAlpha = 1;
  }

  // ---- The spit ---------------------------------------------------------------------------
  const FLOTSAM = [['avo', 0.12, 0.1], ['cup', 0.3, 0.32], ['egg', 0.44, 0.16], ['bill', 0.6, 0.36], ['avo', 0.72, 0.12], ['cup', 0.86, 0.3], ['egg', 0.95, 0.2], ['bill', 0.2, 0.5], ['letter', 0.52, 0.55, 'V'], ['letter', 0.57, 0.52, 'G']];
  function drawSpit(g) {
    const t = sceneFor, at = giant(g).face, left = room.left, right = room.right, full = right - left;
    if (t > 0.9 && t < 3.6) { // out it comes
      const k = ease(clamp((t - 0.9) / 0.5, 0, 1)), end = clamp((t - 2.7) / 0.9, 0, 1), spread = 70 + (t - 0.9) * full * 0.42;
      for (const [grow, colour] of [[16, INK], [0, '#6fb81e'], [-0.24, '#c6ff3d'], [-0.5, '#eaffd0']]) {
        const w0 = (30 + (grow > 0 ? 8 : 26 * grow)) * (1 - end), w1 = (grow > 0 ? spread + 14 : spread * (1 + grow)) * (1 - end * 0.6), deep = at.y + (960 - at.y) * k;
        shape(c, colour, (p) => { p.moveTo(at.x - w0, at.y + 8); p.quadraticCurveTo(at.x - w0 - 14, at.y + 190, at.x - w1, deep); for (let i = 0; i <= 8; i++) p.lineTo(at.x - w1 + (i / 8) * w1 * 2, deep + Math.sin(i * 2.4 + t * 20) * 16); p.quadraticCurveTo(at.x + w0 + 14, at.y + 190, at.x + w0, at.y + 8); p.closePath(); }, 0);
      }
    }
    // Then the river stands up, goes over everything, and thinks better of it
    const rise = t < 1.5 ? 0 : t < 3.5 ? ease((t - 1.5) / 2) : t < 4.3 ? 1 : 1 - ease(clamp((t - 4.3) / 2, 0, 1));
    if (rise <= 0) return;
    const top = 1010 - rise * (1060 - room.top);
    for (const [back, colour, high, fast] of [[-44, '#4d2a96', 34, 1.5], [0, '#8ccf2a', 28, 2.3], [46, '#2fb8b8', 22, 3]]) {
      const crest = (x) => top + back + Math.sin(x * 0.012 + time * fast) * high + Math.sin(x * 0.031 - time * fast * 1.4) * high * 0.4;
      shape(c, colour, (p) => { p.moveTo(left - 10, 1010); for (let x = left - 10; x <= right + 24; x += 24) p.lineTo(x, crest(x)); p.lineTo(right + 24, 1010); p.closePath(); }, 7);
      c.lineWidth = 13; c.strokeStyle = '#f4fffb'; c.beginPath(); for (let x = left - 10; x <= right + 24; x += 24) x < left ? c.moveTo(x, crest(x) + 11) : c.lineTo(x, crest(x) + 11); c.stroke();
      if (back !== 46) continue;
      // Scales of foam, like an old print of a wave
      for (let row = 0; row < 9; row++) for (let x = left - 40 + (row % 2) * 45; x < right + 90; x += 90) stamps.put(c, stamps.keep('scale', 92, 50, (d) => { for (const [r, tone] of [[43, '#25a3a6'], [30, '#3dcac4'], [17, '#25a3a6']]) shape(d, tone, (p) => { p.arc(0, 23, r, Math.PI, 0); p.closePath(); }, 3, '#d9fff6'); }), x, crest(x) + 74 + row * 118, 0, 1);
      for (const [kind, x, down, ch] of FLOTSAM) { const px = left + ((x + time * 0.03) % 1) * full; stamps.small(c, kind, px, crest(px) + 70 + down * 1500, Math.sin(time * 2 + x * 20) * 0.6, 1.9, ch ?? ''); }
      // The pets have found it very refreshing
      RIVALS.forEach((r, i) => { const pet = pets[r.id], px = left + ((i + 0.5) / 6) * full; if (pet && ready(pet)) stamps.put(c, stamps.keep(`surf${r.id}`, 134, 120, (d) => d.drawImage(pet, 3 * 560, 0, 560, 500, -67, -60, 134, 120)), px, crest(px) - 34, Math.sin(time * 3 + i) * 0.2, field > 700 ? 1.2 : 0.8); });
    }
    const k = clamp((t - 2) * 3, 0, 1) * clamp((5 - t) * 2, 0, 1);
    if (k > 0) { c.globalAlpha = k; c.save(); c.translate(field / 2, 470); c.rotate(-0.07); words(c, 'SPLOOOOSH', 0, 0, Math.min(150, full * 0.21), { fill: '#fff' }); c.restore(); c.globalAlpha = 1; }
  }

  function draw(g, dt, { menu = false } = {}) {
    time += dt;
    if (stage !== g.stage) { stage = g.stage; sceneFor = 0; } else sceneFor += dt;
    shake = Math.max(0, shake - dt * 26); wince = Math.max(0, wince - dt * 7);
    lately.t -= dt;
    const dawn = g.phase === 5 && ((g.stage === 'spit' && sceneFor > 3.7) || g.stage === 'shrink' || g.stage === 'won');
    city ??= paintCity(canvas.width, canvas.height, room, PHASES[1].look); roof ??= paintRoof(canvas.width, canvas.height, room);
    flat(skyFor(dawn ? 6 : g.phase));
    const s = room.scale;
    c.setTransform(s, 0, 0, s, -room.left * s + Math.sin(time * 71) * shake * 0.6 * s, -room.top * s + Math.cos(time * 63) * shake * s);
    drawGiant(g, menu);
    flat(city, dawn ? 0.82 : 1);
    flat(roof);
    if (g.phase === 4 && (g.stage === 'quiet' || g.stage === 'ask' || g.stage === 'answered')) hush(g);
    if (!menu) pointer(g);
    drawRoofline(g);
    if (!menu) drawHim(g);
    if (dawn && g.stage !== 'spit' && (g.stage === 'won' || sceneFor > 2.1) && ready(barnaby)) { const at = man(g); shape(c, 'rgba(8,3,20,.55)', oval(at.x, at.y, 40, 10), 0); stamps.put(c, stamps.keep('barnaby', 107, 132, (d) => d.drawImage(barnaby, -53.5, -66, 107, 132)), at.x, at.y - 62 - Math.abs(Math.sin(time * 1.6)) * 2, Math.sin(time * 1.6) * 0.015); }
    drawStuff(g);
    if (!menu) drawQueue(g);
    drawEffects(dt);
    if (g.stage === 'spit') drawSpit(g);
  }
  /** The quiet: everything but him goes dark. */
  let dim = 0;
  function hush(g) {
    dim = g.stage === 'answered' ? Math.max(0, 1 - sceneFor / 1.6) : g.stage === 'quiet' ? Math.min(1, sceneFor / 2.5) : 1;
    const h = g.hero, glow = c.createRadialGradient(h.x, h.y - 50, 40, h.x, h.y - 50, 420);
    glow.addColorStop(0, 'rgba(8,4,24,0)'); glow.addColorStop(1, `rgba(8,4,24,${0.84 * dim})`);
    c.fillStyle = glow; c.fillRect(room.left - 20, room.top - 20, room.right - room.left + 40, 1040 - room.top);
  }

  return {
    resize, react, draw,
    /** Where a touch is, in field units. */
    point: (x, y) => ({ x: x / room.css + room.left, y: y / room.css + room.top }),
    units: (pixels) => pixels / room.css,
    clear() { bits = []; notes = []; waves = []; shake = 0; pose = 'throw'; },
    /** Frames keep coming late: draw fewer pixels. */
    lighten() { if (sharp > 1) { sharp = Math.max(1, sharp - 0.5); resize(field); } },
  };
}
