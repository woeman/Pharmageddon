// The rules of The Last Dose: no drawing, no page, and seeded luck, so a
// scripted player can play the whole fight. The page sets `aim`, `move` and
// `holding`, calls step(), and reads `events`.
import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { ATTACKS, BONUS, CLAUSES, CROWD, EASIER, FIELD, GROWTH, HELP, HERO, KIND_WORDS, PHASES, PRINT, QUIET, RIVALS, ROOF, SPECIAL, WORDS } from './config.js';

const LETTER = 11.6;  // how wide one letter of the fine print is
export const LINE = 30; // and how tall a line of it is
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How wide the field is on a screen of this shape. */
export const fieldWidth = (wide, tall) => clamp((wide / tall) * FIELD.tall, FIELD.narrow, FIELD.wide);

export function createFight({ width = 460, phase = 1, easy = false, allies = {}, perks = {}, seed = 1, time = 0 } = {}) {
  const g = {
    width, easy, allies, rng: dice(seed), perks,
    time, cures: 0, takings: 0, combo: 0, losses: 0, asked: phase > 4,
    events: [], next: 1, print: 0,
    aim: null, move: { x: 0, y: 0 }, holding: false,
    hero: { x: width / 2, y: 868, safe: 0 },
    charge: Math.min(0.9, perks.charge ?? 0),
  };
  enter(g, phase);
  return g;
}

/** The screen changed shape. */
export function setWidth(g, width) {
  const share = g.hero.x / g.width;
  g.width = width;
  g.hero.x = share * width;
  if (g.aim) g.aim.x = g.hero.x;
}

const tell = (g, type, more = {}) => g.events.push({ type, ...more });
const pick = (g, list) => list[Math.floor(g.rng() * list.length)];
const later = (g, wait, run) => g.timers.push({ wait, run });
const between = (g, low, high) => low + g.rng() * (high - low);
const pace = (g) => PHASES[g.phase].pace * (g.easy ? EASIER.pace : 1);
export const badge = (g) => ({ x: g.hero.x, y: g.hero.y - HERO.badge });
export const patience = (g) => (g.easy ? EASIER.patience : HERO.patience);

/** Begin a phase, from its start. */
function enter(g, n) {
  const p = PHASES[n], easy = g.easy ? EASIER.health : 1;
  Object.assign(g, {
    phase: n, stage: 'intro', wait: 3.6, clock: 0, over: false,
    health: p.health * easy, full: p.health * easy,
    strips: p.strips ? Array.from({ length: p.strips }, () => p.strip * easy) : [], strip: p.strip * easy,
    drink: { state: 'idle', t: 6 },
    shots: [], stuff: [], crowd: [], shops: [], puddles: [], timers: [],
    hearts: patience(g), rest: 0.4, turn: 0, stray: 3, gift: 11, throwIn: 0, nearIn: 0,
    helpers: 0, helpIn: 0, sway: 0,
    here: n > 4 ? RIVALS.map((r) => r.id) : [], comes: 1, turnOf: 0, cut: null,
    double: n > 4 ? 1 : 0, shield: 0, slow: 0, sleep: 0, wall: 0,
    rinse: 0, round: 0, mouth: { open: false, t: 2.5 }, held: 0,
  });
  g.hero.safe = 0;
  tell(g, 'phase', { n });
}

/** After losing: the same phase again, never the start. */
export function retry(g, easy = g.easy) {
  g.easy = easy;
  enter(g, g.phase);
}

/** Where he is and what can be dosed. The view hangs the paintings on these. */
export function giant(g) {
  const size = GROWTH[g.phase], x = g.width / 2 + Math.sin(g.sway * 0.5) * Math.min(46, g.width * 0.06);
  const face = { x, y: 262 + size * 14 };
  const side = Math.min(225, g.width * 0.325);
  const lift = g.drink.state === 'up' ? clamp(1 - g.drink.t / 1.2, 0, 1) : g.drink.state === 'glug' ? 1 : g.drink.state === 'down' ? clamp(g.drink.t / 0.8, 0, 1) : 0;
  const bottle = { x: x + side * (1 - lift) + 66 * lift, y: 282 + (face.y - 40 - 282) * lift };
  return { x, size, face, bottle, lift };
}
const peeled = (g) => g.strips.every((s) => s <= 0);

/** What a dose thrown from here would fly at. */
export function target(g) {
  const at = giant(g);
  const him = { ...at.face, r: 74 * at.size, what: 'him' };
  if (g.phase === 1 && !peeled(g)) {
    const bottle = { ...at.bottle, r: 58, what: 'bottle' };
    if (Math.abs(g.hero.x - bottle.x) <= Math.abs(g.hero.x - him.x) + 30) return bottle;
  }
  return him;
}

// ---- What the player does -------------------------------------------------------
export function useSpecial(g) {
  if (g.charge < 1 || g.stage !== 'fight' || g.cut) return false;
  g.charge = 0;
  sweep(g);
  for (const z of g.crowd) while (z.kind === 'zombie') if (dose(z, 1)) cured(g, z);
  g.hero.safe = Math.max(g.hero.safe, 1.2);
  tell(g, 'special');
  if (g.phase === 5) { if (g.mouth.open) g.rinse += 9; } else if (g.phase === 1 && !peeled(g)) { for (let i = 0; i < SPECIAL.damage; i++) peel(g, 1); } else hurt(g, SPECIAL.damage);
  return true;
}
export function askForHelp(g) {
  if (g.stage !== 'ask') return false;
  g.stage = 'answered'; g.wait = 3; g.asked = true;
  tell(g, 'asked');
  return true;
}

// ---- Time passing --------------------------------------------------------------
export function step(g, dt) {
  if (g.stage === 'lost' || g.stage === 'won') return;
  g.clock += dt; g.sway += dt;
  if (g.cut) { if ((g.cut.t -= dt) <= 0) { const { id } = g.cut; g.cut = null; assist(g, id); } return; }
  walk(g, dt);
  g.time += dt;
  if (g.stage === 'fight') fight(g, dt); else scene(g, dt);
  if (g.stage === 'lost' || g.cut) return;
  const slow = g.slow > 0 ? 0.45 : 1;
  for (const key of ['slow', 'sleep', 'wall']) if (g[key] > 0 && (g[key] = Math.max(0, g[key] - dt)) === 0) tell(g, 'ended', { what: key });
  fly(g, dt);
  fall(g, dt * slow);
  if (g.stage === 'fight') crowd(g, dt * (g.slow > 0 ? 0.7 : 1));
}

function walk(g, dt) {
  const h = g.hero, before = h.x;
  h.safe = Math.max(0, h.safe - dt);
  if (g.move.x || g.move.y) {
    h.x += g.move.x * HERO.keys * dt;
    h.y += g.move.y * 260 * dt;
  } else if (g.aim) {
    const dx = g.aim.x - h.x, most = HERO.drag * dt;
    h.x += clamp(dx * Math.min(1, dt * 22), -most, most);
    h.y += (g.aim.y - h.y) * Math.min(1, dt * 16);
  }
  h.x = clamp(h.x, 30, g.width - 30);
  h.y = clamp(h.y, ROOF.back, ROOF.front);
  h.vx = (h.x - before) / dt;
}

/** The parts that aren't fighting: entrances, the quiet, and the spit. */
function scene(g, dt) {
  const p = PHASES[g.phase];
  if (g.stage === 'ask') { g.quiet += dt; return; }
  if (g.stage === 'hold') {
    g.held = clamp(g.held + (g.holding ? dt : -dt * 0.6), 0, p.hold);
    if (g.held < p.hold) return;
    g.held = 0; g.rinse = 0; g.round++;
    if (g.round < p.rinse.length) { g.stage = 'swallow'; g.wait = 3; tell(g, 'swallow'); } else { g.stage = 'spit'; g.wait = 6.4; tell(g, 'spit'); }
    return;
  }
  if (g.stage === 'quiet') {
    g.quiet += dt;
    for (const [i, q] of QUIET.entries()) if (g.quiet >= q.at && g.left > q.left) { g.left = q.left; tell(g, 'quiet', { line: i }); }
    if (g.quiet > 7) { g.stage = 'ask'; g.quiet = 0; tell(g, 'ask'); }
    return;
  }
  if ((g.wait -= dt) > 0) return;
  if (g.stage === 'intro') {
    if (g.phase === 4 && !g.asked) { g.stage = 'quiet'; g.quiet = 0; g.left = 99; } else begin(g);
  } else if (g.stage === 'answered') begin(g);
  else if (g.stage === 'swallow') { g.stage = 'fight'; g.mouth = { open: false, t: 2 }; g.rest = 0.3; }
  else if (g.stage === 'outro') enter(g, g.phase + 1);
  else if (g.stage === 'spit') { g.stage = 'shrink'; g.wait = 6; tell(g, 'shrink'); }
  else if (g.stage === 'shrink') { g.stage = 'won'; g.cures++; g.takings += BONUS; tell(g, 'won'); }
}
function begin(g) { g.stage = 'fight'; g.clock = 0; tell(g, 'fight'); }

function fight(g, dt) {
  const p = PHASES[g.phase], plan = ATTACKS[p.id], slow = g.slow > 0 ? 0.5 : 1;
  for (const t of g.timers) t.wait -= dt * slow;
  const due = g.timers.filter((t) => t.wait <= 0);
  if (due.length) { g.timers = g.timers.filter((t) => t.wait > 0); for (const t of due) t.run(); }
  const worn = 1 - g.health / g.full; // he gets more insistent as he gets better
  if (g.sleep <= 0 && (plan.every || !g.timers.length) && (g.rest -= dt * slow) <= 0 && !(g.phase === 5 && g.mouth.open)) {
    THROWS[plan.mix[g.turn++ % plan.mix.length]](g, worn);
    const [first, end] = plan.every ?? plan.rest;
    g.rest = (first + (end - first) * worn) * (g.easy ? EASIER.gap : 1);
  }
  if (plan.strays && (g.stray -= dt) <= 0) { g.stray = plan.strays * between(g, 0.8, 1.2) * (g.easy ? 1.2 : 1); stray(g); }
  if ((g.gift -= dt) <= 0) {
    g.gift = g.hearts < patience(g) ? 12 : 17;
    if (g.phase !== 2) g.stuff.push(thing(g, 'clause', { x: between(g, 80, g.width - 80), y: 330, vy: 150 * pace(g), text: pick(g, KIND_WORDS), wide: 150 }));
  }
  if (g.phase === 1) drinking(g, dt);
  if (g.phase >= 4) helping(g, dt);
  if (g.phase === 5) gargling(g, dt);
  if ((g.throwIn -= dt) <= 0) { g.throwIn += HERO.every; throwUp(g); }
  if (g.helpers && (g.helpIn -= dt) <= 0) {
    g.helpIn = 0.9 / g.helpers;
    g.shots.push({ x: between(g, 40, g.width - 40), y: 940, vx: 0, vy: -HERO.pace * 0.8, power: 0.35, seek: true, small: true });
  }
}

// ---- Doses going up ---------------------------------------------------------------
function throwUp(g) {
  const from = badge(g), at = target(g);
  const most = 0.2 + ((g.width - FIELD.narrow) / (FIELD.wide - FIELD.narrow)) * 0.42;
  const lean = clamp(Math.atan2(at.x - from.x, from.y - at.y), -most, most);
  const many = g.double ? [-9, 9] : [0];
  for (const off of many) g.shots.push({ x: from.x + off + 12, y: from.y - 20, vx: Math.sin(lean) * HERO.pace, vy: -Math.cos(lean) * HERO.pace, power: many.length > 1 ? 0.62 : 1, what: at.what });
  tell(g, 'throw');
}

function fly(g, dt) {
  const him = giant(g);
  for (const s of g.shots) {
    const at = s.what === 'bottle' && !peeled(g) ? { ...him.bottle, r: 58 } : { ...him.face, r: 74 * him.size };
    if (s.seek) {
      const angle = Math.atan2(at.x - s.x, s.y - at.y), speed = Math.hypot(s.vx, s.vy), turn = clamp(angle - Math.atan2(s.vx, -s.vy), -5 * dt, 5 * dt);
      const now = Math.atan2(s.vx, -s.vy) + turn;
      s.vx = Math.sin(now) * speed; s.vy = -Math.cos(now) * speed;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (Math.hypot(s.x - at.x, s.y - at.y) < at.r * 0.62) { s.gone = true; land(g, s); }
    if (s.y < 60 || s.x < -60 || s.x > g.width + 60) s.gone = true;
  }
  g.shots = g.shots.filter((s) => !s.gone);
}

function land(g, s) {
  if (g.stage !== 'fight') return;
  g.charge = Math.min(1, g.charge + s.power / SPECIAL.hits);
  tell(g, 'hit', { x: s.x, y: s.y, what: s.what });
  if (g.phase === 5) { if (g.mouth.open) rinse(g, s.power); return; }
  if (s.what === 'bottle' && !peeled(g)) peel(g, s.power); else hurt(g, s.power * (PHASES[g.phase].dose ?? 1));
}
function peel(g, power) {
  const i = g.strips.findIndex((s) => s > 0);
  if (i < 0) return;
  g.strips[i] -= power;
  if (g.strips[i] > 0) return;
  g.strips[i] = 0;
  tell(g, 'peel', { strip: i, last: peeled(g), at: giant(g).bottle });
  if (peeled(g) && g.drink.state !== 'idle') g.drink = { state: 'down', t: 0.8 };
}
function hurt(g, power) {
  if (g.stage !== 'fight' || g.phase === 5) return;
  // He can't be finished while he can still drink, nor before everybody has arrived
  const waiting = g.phase === 1 ? !peeled(g) : g.phase === 4 && g.here.length < RIVALS.length;
  g.health = Math.max(waiting ? g.full * 0.12 : 0, g.health - power);
  if (g.health <= 0) finish(g);
}
function finish(g) {
  sweep(g);
  g.crowd.forEach((z) => { while (z.kind === 'zombie') if (dose(z, 1)) cured(g, z); });
  g.stage = 'outro'; g.wait = 3.4;
  g.timers = [];
  tell(g, 'beaten', { n: g.phase });
}
/** Take everything he has thrown out of the air. */
function sweep(g) {
  for (const s of g.stuff) if (s.kind !== 'clause') tell(g, 'puff', { x: s.x, y: s.y, kind: s.kind });
  g.stuff = g.stuff.filter((s) => s.kind === 'clause');
  g.puddles = []; g.timers = [];
}

// ---- Phase one: the bottle ----------------------------------------------------------
function drinking(g, dt) {
  const d = g.drink;
  d.t -= dt;
  if (d.state === 'glug' && !peeled(g)) g.health = Math.min(g.full, g.health + dt * g.full * 0.14);
  if (d.t > 0) return;
  if (d.state === 'idle' && !peeled(g)) { d.state = 'up'; d.t = 1.2; tell(g, 'lift'); }
  else if (d.state === 'up') { d.state = 'glug'; d.t = 2.6; tell(g, 'glug'); }
  else if (d.state === 'glug') { d.state = 'down'; d.t = 0.8; }
  else { d.state = 'idle'; d.t = 7; }
}

// ---- Phase five: rinse ------------------------------------------------------------------
function gargling(g, dt) {
  const m = g.mouth;
  if ((m.t -= dt) <= 0) {
    m.open = !m.open; m.t = m.open ? 6.2 : 4;
    tell(g, m.open ? 'open' : 'shut');
    if (m.open) { g.timers = []; THROWS.bubbles(g); later(g, 2, () => THROWS.round(g, 0)); } else g.rest = 0.4;
  }
}
function rinse(g, power) {
  g.rinse += power;
  const need = PHASES[5].rinse[g.round] * (g.easy ? EASIER.health : 1);
  if (g.rinse < need) return;
  g.rinse = need; g.held = 0; g.stage = 'hold';
  g.mouth.open = false;
  sweep(g);
  tell(g, 'full', { round: g.round });
}
/** How full his mouth is, from 0 to 1. */
export const mouthful = (g) => (g.phase === 5 && g.round < 2 ? clamp(g.rinse / (PHASES[5].rinse[g.round] * (g.easy ? EASIER.health : 1)), 0, 1) : 0);

// ---- Phase four: everybody ------------------------------------------------------------------
function helping(g, dt) {
  if (g.phase === 5 && g.stage !== 'fight') return;
  if ((g.comes -= dt) > 0) return;
  if (g.here.length < RIVALS.length) {
    const who = RIVALS[g.here.length];
    g.here.push(who.id);
    g.comes = HELP.between;
    tell(g, 'arrives', { id: who.id });
    if (g.losses && g.met >= g.here.length) assist(g, who.id); else { g.cut = { id: who.id, t: HELP.cut }; g.met = g.here.length; }
    return;
  }
  g.comes = HELP.again;
  assist(g, RIVALS[g.turnOf++ % RIVALS.length].id);
}
function assist(g, id) {
  const more = g.allies[id] === true ? HELP.sworn : 1, at = badge(g);
  const seek = (n, power, wait) => { for (let i = 0; i < n; i++) g.shots.push({ x: at.x + (i % 2 ? 1 : -1) * (20 + i * 9), y: 930 + i * wait, vx: (i % 2 ? 1 : -1) * 300, vy: -760, power, seek: true, tag: id }); };
  if (id === 'bulk') { g.double = 1; seek(Math.round(HELP.barrage * more), 0.8, 26); }
  if (id === 'wellness') g.shield = Math.max(g.shield, Math.round(HELP.shield * more));
  if (id === 'heritage') g.slow = HELP.slow * more;
  if (id === 'app') seek(Math.round(HELP.homing * more), 1.3, 40);
  if (id === 'night') { g.sleep = HELP.sleep * more; for (const s of g.stuff) if (s.kind !== 'clause') { s.asleep = 1; s.t = 0; } g.timers = []; }
  if (id === 'franchise') g.wall = HELP.wall * more;
  tell(g, 'assist', { id, sworn: more > 1 });
}

// ---- What he throws ------------------------------------------------------------------------------
const thing = (g, kind, more) => ({ kind, id: g.next++, t: 0, vx: 0, vy: 0, r: 15, spin: g.rng() * 6, ...more });
const throwIt = (g, kind, more) => { const s = thing(g, kind, more); g.stuff.push(s); return s; };
/** Something lobbed at a marked spot on the roof. */
function lob(g, kind, x, wait, more = {}) {
  const from = giant(g).face;
  const to = { x: clamp(x, 50, g.width - 50), y: between(g, ROOF.back + 12, ROOF.front - 4) };
  throwIt(g, kind, { x: from.x, y: from.y, from: { ...from }, to, air: wait / pace(g), r: 0, ...more });
}

const THROWS = {
  /** A word, whose letters drift apart on the way down. */
  word(g, worn) {
    const list = WORDS[PHASES[g.phase].id] ?? WORDS.pitch, words = Math.max(1, Math.round(g.width / 700)) + (worn > 0.55 && g.phase !== 3 ? 1 : 0);
    for (let n = 0; n < words; n++) later(g, n * 1.05, () => {
      const word = pick(g, list), from = giant(g).face, gap = g.phase === 1 ? 112 : 98, time = 2.9 / pace(g);
      const middle = clamp(g.hero.x + between(g, -90, 90), 60, g.width - 60);
      [...word].forEach((ch, i) => {
        if (ch === ' ') return;
        const x = from.x + (i - (word.length - 1) / 2) * 24, end = middle + (i - (word.length - 1) / 2) * gap;
        throwIt(g, 'letter', { ch, x, y: from.y + 30, vx: (end - x) / time, vy: (880 - from.y) / time, wave: i * 0.9, r: 15 });
      });
      tell(g, 'shout', { word });
    });
  },
  /** A round of flat whites, fanned out at him. */
  round(g, worn) {
    for (let n = 0; n < (worn > 0.5 ? 4 : 3); n++) later(g, n * 0.75, () => {
      const from = giant(g).face, at = badge(g), aim = Math.atan2(at.x - from.x, at.y - from.y), many = n % 2 ? 4 : 5, speed = 265 * pace(g);
      for (let i = 0; i < many; i++) { const a = aim + (i - (many - 1) / 2) * 0.24; throwIt(g, 'cup', { x: from.x, y: from.y + 40, vx: Math.sin(a) * speed, vy: Math.cos(a) * speed, r: 15 }); }
      tell(g, 'toss');
    });
  },
  /** Smashed avocado, on marked spots. */
  avo(g, worn) {
    const many = Math.round(4 + worn * 3 + g.width / 700);
    for (let i = 0; i < many; i++) later(g, i * 0.36, () => { lob(g, 'avo', i % 2 ? between(g, 40, g.width - 40) : g.hero.x + between(g, -20, 20), 1.35); tell(g, 'toss'); });
  },
  /** A tray of whole eggs, tipped from one side to the other. They bounce. */
  eggs(g, worn) {
    const left = g.rng() < 0.5, step = 74, many = Math.floor(g.width / step), hole = Math.floor(between(g, 1, many - 1));
    for (let i = 0; i <= many; i++) {
      if (Math.abs(i - hole) < 1 || (worn < 0.4 && i % 3 === 2)) continue;
      later(g, (i / many) * Math.min(2.6, 1.3 + many * 0.07), () => { const x = (left ? i : many - i) * step + 10; throwIt(g, 'egg', { x, y: 330, vy: 170 * pace(g), pull: 260 * pace(g), r: 14 }); });
    }
    tell(g, 'toss');
  },
  /** Invoices. They flutter. */
  bills(g, worn) {
    const many = Math.round((4 + worn * 2) * Math.max(1, g.width / 640));
    for (let i = 0; i < many; i++) later(g, i * 0.3, () => throwIt(g, 'bill', { x: between(g, 40, g.width - 40), y: 340, vy: 165 * pace(g), sweep: between(g, 40, 85), wave: g.rng() * 6, r: 17 }));
    tell(g, 'toss');
  },
  /** Bottles that burst into puddles. */
  tonic(g, worn) {
    const many = Math.round(3 + worn * 2 + g.width / 900);
    for (let i = 0; i < many; i++) later(g, i * 0.55, () => { lob(g, 'tonic', i % 2 ? between(g, 60, g.width - 60) : g.hero.x, 1.5); tell(g, 'toss'); });
  },
  /** Shopfronts: stand clear, then stand behind. */
  shops(g) {
    const many = Math.max(2, Math.round(g.width / 420));
    for (let i = 0; i < many; i++) later(g, i * 0.7, () => {
      const x = clamp(((i + between(g, 0.25, 0.75)) / many) * g.width, 80, g.width - 80);
      if (g.shops.some((s) => Math.abs(s.x - x) < 120)) return;
      g.shops.push({ id: g.next++, x, y: 818, t: 0, land: 1.5 / pace(g), life: 8, hits: 14, no: 1 + Math.floor(g.rng() * 400) });
      tell(g, 'shadow');
    });
    later(g, 1.6, () => THROWS.round(g, 0));
  },
  /** Lines of the contract, with gaps. One gap may hold the clause. */
  print(g, worn) {
    const rows = g.phase === 2 ? 3 : 2;
    let gapAt = g.hero.x;
    for (let n = 0; n < rows; n++) later(g, n * (1.75 - worn * 0.35) / pace(g), () => {
      const wide = (g.easy ? 142 : 118) + (g.width - FIELD.narrow) * 0.035, count = Math.max(2, Math.round(g.width / 330)), gaps = [];
      gapAt = clamp(gapAt + between(g, -190, 190), 90, g.width - 90);
      gaps.push(gapAt);
      // The other gaps keep their distance, so a line is always mostly line
      for (let tries = 0; gaps.length < count && tries < 30; tries++) { const x = between(g, 80, g.width - 80); if (gaps.every((o) => Math.abs(o - x) > wide + 70)) gaps.push(x); }
      line(g, gaps.map((x) => [x - wide / 2, x + wide / 2]), 178 * pace(g));
      if (g.phase === 2 && n !== 1) { const x = gaps.length > 1 ? gaps[1 + Math.floor(g.rng() * (gaps.length - 1))] : gaps[0]; clause(g, x, 178 * pace(g)); }
    });
    tell(g, 'rustle');
  },
  /** The contract scrolls, and leaves him a winding margin. */
  corridor(g, worn) {
    const wide = (g.easy ? 200 : 168) - worn * 14, from = clamp(g.hero.x, 130, g.width - 130), lean = from > g.width / 2 ? -1 : 1, reach = Math.min(150, g.width * 0.26);
    for (let n = 0; n < 12; n++) later(g, n * 0.3 / pace(g), () => {
      const x = clamp(from + lean * reach * (1 - Math.cos(n * 0.42)), wide / 2 + 10, g.width - wide / 2 - 10);
      line(g, [[x - wide / 2, x + wide / 2]], 190 * pace(g));
      if (n === 10) clause(g, x, 190 * pace(g));
    });
    tell(g, 'rustle');
  },
  /** Footnotes. There are always footnotes. */
  notes(g, worn) {
    for (let n = 0; n < 5 + Math.round(worn * 2); n++) later(g, n * 0.42, () => {
      const from = giant(g).face, many = Math.round(7 + g.width / 260);
      for (let i = 0; i < many; i++) { const a = (i - (many - 1) / 2) * 0.21 + (n % 2 ? 0.105 : 0); throwIt(g, 'letter', { ch: '*†‡§'[n % 4], x: from.x, y: from.y + 40, vx: Math.sin(a) * 235 * pace(g), vy: Math.cos(a) * 235 * pace(g), r: 13 }); }
    });
    tell(g, 'rustle');
  },
  /** Gargling makes bubbles. */
  bubbles(g) {
    for (let i = 0; i < 16 + Math.round(g.width / 150); i++) later(g, 0.3 + i * (g.easy ? 0.42 : 0.24), () => {
      const from = giant(g).face, a = between(g, -0.9, 0.9), speed = between(g, 125, 180) * pace(g);
      throwIt(g, 'bubble', { x: from.x, y: from.y + 40, vx: Math.sin(a) * speed * Math.max(1, g.width / 600), vy: Math.cos(a) * speed, r: between(g, 17, 28), wave: g.rng() * 6 });
    });
  },
};

/** One line of print across the field, broken where the gaps are. */
function line(g, gaps, vy) {
  const edges = [...gaps].sort((a, b) => a[0] - b[0]);
  let x = 0;
  for (const [from, to] of [...edges, [g.width, 0]]) {
    const many = Math.floor((from - x) / LETTER);
    if (many > 1) {
      // Whole words where they fit, so it can be read across the gaps
      const rest = (PRINT.slice(g.print) + PRINT).slice(0, many + 1), end = rest.lastIndexOf(' '), text = end > 0 ? rest.slice(0, end) : rest.slice(0, many);
      g.print = (g.print + text.length + (end > 0 ? 1 : 0)) % PRINT.length;
      const wide = from - x;
      throwIt(g, 'strip', { text, x: x + wide / 2, wide, y: 330, vy, r: 0 });
    }
    x = to;
  }
}
const clause = (g, x, vy) => throwIt(g, 'clause', { x, y: 330, vy, text: pick(g, CLAUSES), wide: 112, legal: true });

function fall(g, dt) {
  const at = badge(g), wide = g.width;
  for (const s of g.stuff) {
    s.t += dt;
    if (s.asleep) { s.y += 34 * dt; if (s.t > 1.6) s.gone = true; continue; }
    if (s.to) { // in the air on its way to a spot on the roof
      const k = Math.min(1, s.t / s.air);
      s.x = s.from.x + (s.to.x - s.from.x) * k;
      s.y = s.from.y + (s.to.y - s.from.y) * k - Math.sin(k * Math.PI) * 130;
      if (k < 1) continue;
      s.gone = true;
      if (g.wall > 0) { tell(g, 'blocked', { x: s.x, y: 712 }); continue; }
      const covered = g.shops.find((shop) => stands(shop) && Math.abs(shop.x - s.x) < 72);
      if (covered) { knock(g, covered, 3); continue; }
      const tonic = s.kind === 'tonic';
      g.puddles.push({ id: s.id, x: s.x, y: s.y, rx: tonic ? 84 : 56, ry: tonic ? 26 : 19, t: 0, life: tonic ? 3.6 : 1.5, tonic });
      tell(g, 'splat', { x: s.x, y: s.y, tonic });
      continue;
    }
    if (s.pull) s.vy += s.pull * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.kind === 'letter' && s.wave !== undefined) s.y += Math.cos(s.t * 3 + s.wave) * 34 * dt;
    if (s.sweep) s.x += Math.cos(s.t * 2.1 + s.wave) * s.sweep * 2.1 * dt;
    if (s.kind === 'bubble') s.x += Math.sin(s.t * 1.7 + s.wave) * 34 * dt;
    if (s.kind === 'egg' && !s.bounced && s.y > 872) { s.bounced = true; s.vy = -330; s.vx = (s.id % 2 ? 1 : -1) * 70; s.pull = 900; tell(g, 'bounce', { x: s.x, y: s.y }); }
    if (s.kind === 'clause') {
      if (Math.abs(s.x - at.x) < s.wide / 2 + 16 && Math.abs(s.y - at.y) < LINE / 2 + 26) { s.gone = true; caught(g, s); }
    } else if (g.wall > 0 && s.y > 712 && s.y < 780) { s.gone = true; tell(g, 'blocked', { x: s.x, y: 712 }); }
    else {
      const shop = s.kind === 'strip' ? null : g.shops.find((o) => stands(o) && Math.abs(o.x - s.x) < 66 + s.r && s.y > o.y - 118 && s.y < o.y);
      if (shop) { s.gone = true; knock(g, shop, 1); tell(g, 'puff', { x: s.x, y: s.y, kind: s.kind }); }
      else if (touching(s, at)) { if (struck(g, s.kind)) s.gone = s.kind !== 'strip'; }
    }
    if (s.y > 935 || s.x < -90 - (s.wide ?? 0) || s.x > wide + 90 + (s.wide ?? 0)) s.gone = true;
  }
  g.stuff = g.stuff.filter((s) => !s.gone);
  for (const p of g.puddles) {
    p.t += dt;
    const dx = (g.hero.x - p.x) / (p.rx + 6), dy = (g.hero.y - p.y) / (p.ry + 5);
    if (p.t > 0.08 && p.t < p.life - 0.35 && dx * dx + dy * dy < 1) struck(g, p.tonic ? 'tonic' : 'avo');
  }
  g.puddles = g.puddles.filter((p) => p.t < p.life);
  for (const s of g.shops) {
    const was = s.t < s.land;
    s.t += dt;
    if (was && stands(s)) {
      if (Math.abs(g.hero.x - s.x) < 78 && g.hero.y < s.y + 52) struck(g, 'shop');
      for (const z of g.crowd) if (z.kind === 'zombie' && Math.abs(z.x - s.x) < 78 && dose(z, 9)) cured(g, z); // it's a pharmacy, technically
      tell(g, 'landed', { x: s.x, y: s.y });
    }
    if (s.hits <= 0 || s.t > s.land + s.life) { s.gone = true; tell(g, 'crumble', { x: s.x, y: s.y }); }
  }
  g.shops = g.shops.filter((s) => !s.gone);
}
export const stands = (shop) => shop.t >= shop.land;
const knock = (g, shop, n) => { shop.hits -= n; shop.shake = 1; };
function touching(s, at) {
  if (s.kind === 'strip') return Math.abs(s.y - at.y) < LINE / 2 + HERO.radius - 5 && Math.abs(s.x - at.x) < s.wide / 2 + HERO.radius - 5;
  return Math.hypot(s.x - at.x, s.y - at.y) < s.r + HERO.radius;
}
function caught(g, s) {
  tell(g, 'clause', { x: s.x, y: s.y, text: s.text, legal: Boolean(s.legal), heal: g.hearts < patience(g) && (!s.legal || (g.read = (g.read ?? 0) + 1) % 3 === 0) });
  const e = g.events[g.events.length - 1];
  if (e.heal) g.hearts++; else g.charge = Math.min(1, g.charge + 0.22);
  if (s.legal && g.phase === 2) hurt(g, PHASES[2].clause);
}
/** The queue loses patience. Returns true if it counted. */
function struck(g, by) {
  if (g.hero.safe > 0 || g.stage !== 'fight') return false;
  if (g.shield > 0) { g.shield--; g.hero.safe = 1; tell(g, 'shielded', { left: g.shield }); return true; }
  g.hearts--; g.combo = 0;
  g.hero.safe = HERO.safe;
  tell(g, 'struck', { by, left: g.hearts });
  if (g.hearts > 0) return true;
  g.stage = 'lost'; g.losses++;
  tell(g, 'lost', { n: g.phase });
  return true;
}

// ---- The crowd on the roof -------------------------------------------------------------------------
function stray(g) {
  const many = g.phase === 3 ? 2 : 1;
  for (let i = 0; i < many; i++) {
    if (g.crowd.length > 11) return;
    const z = makeZombie(pick(g, CROWD), g.next++, g.rng), left = g.rng() < 0.5;
    z.doses = z.maxDoses = Math.min(3, z.doses);
    g.crowd.push({ ...z, x: left ? -30 - i * 45 : g.width + 30 + i * 45, y: between(g, ROOF.back + 8, ROOF.front), pace: 200 * z.speed + 28, left, hit: 0 });
  }
}
function crowd(g, dt) {
  const h = g.hero;
  let near = null;
  for (const z of g.crowd) {
    z.hit = Math.max(0, z.hit - dt * 5);
    if (z.kind !== 'zombie') { z.y += 95 * dt; if (z.y > 985) z.gone = true; continue; }
    const dx = h.x - z.x, dy = h.y - z.y, far = Math.hypot(dx, dy * 2);
    z.left = dx > 0;
    z.x += Math.sign(dx) * z.pace * (g.easy ? EASIER.pace : 1) * dt;
    if (Math.abs(dx) < 140) z.y += clamp(dy, -22 * dt, 22 * dt);
    if (Math.abs(dx) < 25 && Math.abs(dy) < 20) struck(g, z.type);
    if (far < HERO.reach && (!near || far < near.far)) near = { z, far };
  }
  if ((g.nearIn -= dt) <= 0 && near) {
    g.nearIn = HERO.near;
    near.z.hit = 1;
    tell(g, 'near', { x: near.z.x, y: near.z.y - 50 });
    if (dose(near.z, 1)) cured(g, near.z);
  }
  g.crowd = g.crowd.filter((z) => !z.gone);
}
function cured(g, z) {
  const pay = saleValue({ spend: ZOMBIES[z.type].spend, combo: g.combo++ });
  g.cures++; g.takings += pay;
  g.charge = Math.min(1, g.charge + SPECIAL.perCure);
  if (g.phase === 3) g.helpers = Math.min(8, g.helpers + 1);
  const heal = g.cures % 10 === 0 && g.hearts < patience(g);
  if (heal) g.hearts++;
  tell(g, 'cure', { x: z.x, y: z.y, pay, z, heal });
}
