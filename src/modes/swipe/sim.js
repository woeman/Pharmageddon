// Pop Goes the Blister rules. No drawing, no browser: the page, the tests and
// the simulated players all drive it through startSession, step and swipe.
//
// He throws blister packs. A swipe pops every blister it passes over, and
// shoves the tablets the way it was going. Tablets fall on zombies.
// Things worth showing are pushed to `events`; the page drains them each frame.

import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { WORLD, RULES, MEDS, SESSIONS, SAMPLES, sessionPlan, height } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createSwipe({ rng = Math.random, width = 74 } = {}) {
  return {
    rng, width, phase: 'ready', session: 0, time: 0, nextId: 1,
    folk: [], packs: [], tablets: [], fizz: [], toads: [], birds: [], queue: [], events: [],
    shelves: RULES.shelves, till: 0, takings: 0, cures: 0, raids: 0,
    combo: 0, bestCombo: 0, courses: 0, oneStrokes: 0, popped: 0, licked: 0,
    charge: 0, wash: 0, throwIn: 0, side: 1, used: {},
    interns: [], // seconds until each one's next throw
    samples: Object.fromEntries(Object.keys(SAMPLES).map((k) => [k, 0])),
    offer: [],
  };
}

export function startSession(s) {
  s.session += 1;
  s.phase = 'session';
  s.time = 0;
  s.throwIn = 0.5;
  s.used = {};
  const plan = sessionPlan(s.session);
  s.queue = [];
  for (const [type, count] of Object.entries(plan.send)) {
    for (let i = 0; i < count; i++) {
      // Spread each type evenly with some jitter; bosses and interns come midway.
      const special = ZOMBIES[type]?.boss || ZOMBIES[type]?.joins;
      const late = type === 'toad' || type === 'ibis' ? 0.12 : 0;
      const at = special ? 0.35 + (i * 0.4) / count : late + ((i + s.rng() * 0.8) / count) * (1 - late);
      s.queue.push({ type, at: at * plan.over });
    }
  }
  s.queue.sort((a, b) => a.at - b.at);
  s.events.push({ type: 'session', title: plan.title });
}

// ---- Where the crowd is ---------------------------------------------------
// They walk in from both sides. `y` is progress, 1 being the stall. On a wide
// screen they start below 0, so they have a bit further to come, but the path
// stretches too or a computer would be far easier than a phone.
const lane = (s) => clamp(s.width / 2 + 6, 42, 60 + s.width * 0.14);
export const folkX = (s, z) => z.side * (WORLD.stall + (lane(s) - WORLD.stall) * (1 - z.y));
const progressAt = (s, x) => 1 - (Math.abs(x) - WORLD.stall) / (lane(s) - WORLD.stall);
export const mouthY = (z) => WORLD.ground - 0.77 * height(ZOMBIES[z.type]);
const patients = (s) => s.folk.filter((z) => z.kind === 'zombie' && !z.gone);
/** Medicine only counts on people you can see. */
const inView = (s) => patients(s).filter((z) => Math.abs(folkX(s, z)) < s.width / 2 - 1);

function spawn(s, type) {
  if (type === 'toad') {
    const x = (s.rng() - 0.5) * (Math.min(s.width, 130) - 26);
    s.toads.push({ id: s.nextId++, state: 'soon', wait: RULES.toadWarning, x, y: WORLD.tall + 8, vx: 0, vy: 0, dir: s.rng() < 0.5 ? -1 : 1 });
    s.events.push({ type: 'toadSoon', x });
    return;
  }
  if (type === 'ibis') {
    const side = s.rng() < 0.5 ? -1 : 1;
    s.birds.push({ id: s.nextId++, side, t: 0, high: 40 + s.rng() * 30, x: 0, y: 0, state: 'in' });
    s.events.push({ type: 'ibisIn' });
    return;
  }
  const z = makeZombie(type, s.nextId++, s.rng);
  const { pace, tough } = sessionPlan(s.session);
  s.side = -s.side;
  z.side = s.rng() < 0.75 ? s.side : -s.side; // mostly taking turns
  // Bosses are slow, so they start on screen rather than half off it.
  z.y = progressAt(s, ZOMBIES[type].boss ? s.width / 2 - 6 : s.width / 2 + 9);
  z.speed *= pace;
  z.doses = z.maxDoses = Math.round(z.doses * (ZOMBIES[type].boss ? tough * 0.75 : tough));
  z.row = s.rng();
  if (ZOMBIES[type].boss) { z.brolly = false; z.brollyIn = 1.5; s.events.push({ type: 'boss', z }); }
  s.folk.push(z);
}

// ---- Packs ------------------------------------------------------------------
export function throwPack(s, med, { size = null, to = null, from = 0, intern = false } = {}) {
  const spec = size ?? MEDS[med];
  const golden = med === 'resurrectalol';
  const cols = golden || size ? spec.cols : spec.cols + s.samples.bulk * (2 / spec.rows);
  const wall = clamp(s.width / 2 - 12, 4, RULES.spread);
  if (to === null) {
    // Mostly thrown over somebody who needs it, sometimes just thrown.
    const crowd = inView(s);
    to = crowd.length && s.rng() < 0.75 ? folkX(s, crowd[Math.floor(s.rng() * crowd.length)]) : (s.rng() - 0.5) * 2 * Math.min(wall, 50);
  }
  to = clamp(to + (s.rng() - 0.5) * 10, -wall, wall);
  const apex = RULES.apex[0] + s.rng() * (RULES.apex[1] - RULES.apex[0]);
  const vy = -Math.sqrt(2 * RULES.gravity * (WORLD.hand - apex));
  const vx = (to - from) / ((-vy / RULES.gravity) * 1.45); // over the mark a little after the top
  const pack = {
    id: s.nextId++, med, cols, rows: spec.rows, x: from, y: WORLD.hand, vx, vy,
    a: (s.rng() - 0.5) * 0.9, va: (s.rng() < 0.5 ? -1 : 1) * (0.5 + s.rng() * 1.1),
    blisters: Array(cols * spec.rows).fill(true), left: cols * spec.rows, stroke: null, oneStroke: true,
  };
  s.packs.push(pack);
  s.events.push({ type: 'throw', pack, intern });
  return pack;
}

/** Where blister `i` of a pack is. */
export function blisterAt(p, i) {
  const u = ((i % p.cols) - (p.cols - 1) / 2) * RULES.pitch;
  const v = (Math.floor(i / p.cols) - (p.rows - 1) / 2) * RULES.pitch;
  const cos = Math.cos(p.a), sin = Math.sin(p.a);
  return { x: p.x + u * cos - v * sin, y: p.y + u * sin + v * cos };
}

/** Distance from a point to the line a finger just drew. */
function gap(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy;
  const t = len ? clamp(((px - x0) * dx + (py - y0) * dy) / len, 0, 1) : 0;
  return Math.hypot(px - x0 - t * dx, py - y0 - t * dy);
}

/** One swipe only goes so far, so scribbling without lifting gets nowhere. */
export const strokeSpent = (s, stroke) => (s.used[stroke] ?? 0) > RULES.strokeLength;

/** Part of a swipe, from one point to the next. `stroke` is the same for every
 *  part until the finger lifts. A tap is a swipe that goes nowhere.
 *  A `light` swipe is a mouse with no button held. A mouse can't be lifted over
 *  things, so until it pops something it is only on its way: it doesn't run dry
 *  and it doesn't bother the toads. */
export function swipe(s, stroke, x0, y0, x1, y1, { light = false } = {}) {
  if (s.phase !== 'session' || s.wash > 0 || strokeSpent(s, stroke)) return 0;
  const passing = light && !(stroke in s.used);
  if (!passing) s.used[stroke] = (s.used[stroke] ?? 0) + Math.hypot(x1 - x0, y1 - y0);
  // Toads first: touch one and the hand is no good for anything else.
  for (const t of s.toads) {
    if (passing || t.state !== 'leap' || gap(t.x, t.y, x0, y0, x1, y1) > 7.5) continue;
    t.state = 'puffed'; t.vy = Math.min(t.vy, -20); t.age = 0;
    s.wash = RULES.washSeconds / (1 + s.samples.gloves);
    s.licked += 1;
    if (s.combo >= 5) s.events.push({ type: 'comboLost' });
    s.combo = 0;
    s.events.push({ type: 'toad', x: t.x, y: t.y });
    return 0;
  }
  for (const b of s.birds) {
    if (b.state === 'out' || gap(b.x, b.y, x0, y0, x1, y1) > 9) continue;
    b.state = 'out'; b.t = 0; b.fromX = b.x; b.fromY = b.y;
    s.events.push({ type: 'shoo', x: b.x, y: b.y });
  }
  const reach = RULES.popRadius + s.samples.thumb * 1.1;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const push = { x: ((x1 - x0) / len) * RULES.shove, y: ((y1 - y0) / len) * RULES.shove * 0.5 };
  let count = 0;
  for (const p of s.packs) {
    for (let i = 0; i < p.blisters.length; i++) {
      if (!p.blisters[i]) continue;
      const at = blisterAt(p, i);
      if (gap(at.x, at.y, x0, y0, x1, y1) > reach) continue;
      p.blisters[i] = false;
      p.left -= 1;
      if (p.stroke === null) p.stroke = stroke; else if (p.stroke !== stroke) p.oneStroke = false;
      count += 1;
      s.popped += 1;
      s.events.push({ type: 'pop', x: at.x, y: at.y, med: p.med });
      if (p.med === 'resurrectalol') golden(s, at);
      else drop(s, p.med, at, p.vx * 0.35 + push.x, p.vy * 0.25 + push.y);
    }
    if (p.left === 0 && !p.done && p.med !== 'resurrectalol') finish(s, p);
  }
  if (count) s.used[stroke] ??= 0;
  return count;
}

function drop(s, med, at, vx, vy, strong = false) {
  s.tablets.push({ id: s.nextId++, med, strong, x: at.x, y: at.y, vx, vy, age: 0, floor: false });
}

/** Finish the course: a bonus, and a stronger capsule from under the foil. */
function finish(s, p) {
  p.done = true;
  const oneStroke = p.oneStroke && p.blisters.length > 3;
  s.courses += 1;
  if (oneStroke) s.oneStrokes += 1;
  const amount = Math.round((oneStroke ? RULES.oneStroke : RULES.course) * (1 + s.samples.loyalty * 0.25));
  s.till += amount;
  s.takings += amount;
  drop(s, 'nozombitol', p, p.vx * 0.3, -18, true);
  if (oneStroke) drop(s, 'nozombitol', p, -p.vx * 0.3, -26, true);
  s.events.push({ type: 'course', x: p.x, y: p.y, pack: p, amount, oneStroke });
}

function golden(s, at) {
  s.charge = 0;
  s.events.push({ type: 'golden', x: at.x, y: at.y });
  for (const z of inView(s)) {
    z.y = Math.max(progressAt(s, s.width / 2 + 9), z.y - RULES.goldenShove);
    if (z.brolly) { z.brolly = false; z.brollyIn = RULES.brolly.down; }
    give(s, z, RULES.goldenDoses, true);
  }
}

// ---- Medicine meets zombie --------------------------------------------------
function give(s, z, amount, caught) {
  s.events.push({ type: 'dose', z, amount });
  if (!dose(z, amount * (1 + s.samples.strength * 0.5))) return;
  s.cures += 1;
  s.combo += 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.charge = Math.min(1, s.charge + (1 + s.samples.golden * 0.35) / RULES.goldenCures);
  z.pays = saleValue({ spend: ZOMBIES[z.type].spend, combo: s.combo, early: caught, loyalty: s.samples.loyalty });
  s.events.push({ type: 'cure', z, caught });
}

function swallow(s, t, z) {
  t.gone = true;
  if (t.med === 'shufflease') fizzUp(s, t.x);
  if (t.med === 'placebolol') {
    if (s.rng() * 3 < 1) { s.events.push({ type: 'believed', z }); give(s, z, ZOMBIES[z.type].boss ? 3 : 99, !t.floor); }
    else s.events.push({ type: 'nothing', z });
    return;
  }
  give(s, z, t.strong ? 3 : 1, !t.floor);
}

function fizzUp(s, x) {
  const near = s.fizz.find((f) => Math.abs(f.x - x) < 5);
  if (near) near.left = RULES.fizzSeconds;
  else { s.fizz.push({ x, left: RULES.fizzSeconds }); s.events.push({ type: 'fizz', x }); }
}

/** How long a tablet stays good on the ground. */
export const floorLife = (s) => RULES.floorSeconds * (s.samples.floor ? 3 : 1);

function stepTablets(s, dt) {
  const crowd = inView(s);
  const seek = RULES.seek + s.samples.avo * 7;
  for (const t of s.tablets) {
    t.age += dt;
    if (t.floor) {
      if (t.age > floorLife(s)) { t.gone = true; continue; }
      const z = crowd.find((o) => o.kind === 'zombie' && !(o.chew > s.time) && Math.abs(folkX(s, o) - t.x) < 4 * ZOMBIES[o.type].size);
      if (z) { z.chew = s.time + RULES.chewSeconds; swallow(s, t, z); }
      continue;
    }
    let near = null, best = seek * (t.strong ? 2 : 1);
    for (const z of crowd) {
      if (z.kind !== 'zombie') continue;
      const d = Math.abs(folkX(s, z) - t.x);
      if (d < best) { best = d; near = z; }
    }
    if (near) t.vx += clamp((folkX(s, near) - t.x) * 9 - t.vx * 2.5, -120, 120) * dt;
    t.vy += RULES.gravity * 1.15 * dt;
    t.x = clamp(t.x + t.vx * dt, -s.width / 2 + 3, s.width / 2 - 3);
    t.y += t.vy * dt;
    if (t.vy > 0) {
      for (const z of crowd) {
        if (z.kind !== 'zombie') continue;
        const tall = height(ZOMBIES[z.type]), dx = t.x - folkX(s, z);
        if (z.brolly && !t.bounced && Math.abs(dx) < 0.46 * tall && t.y > WORLD.ground - 1.3 * tall && t.y < WORLD.ground - 0.8 * tall) {
          t.vx = (dx < 0 ? -1 : 1) * 34; t.vy = -38; t.bounced = true;
          s.events.push({ type: 'boing', x: t.x, y: t.y });
          break;
        }
        if (!(z.brolly) && Math.abs(dx) < 0.2 * tall && t.y > mouthY(z)) { swallow(s, t, z); break; }
      }
    }
    if (!t.gone && t.y >= WORLD.ground + 2) {
      if (t.med === 'shufflease') { fizzUp(s, t.x); t.gone = true; continue; }
      t.floor = true; t.y = WORLD.ground + 2; t.age = 0;
    }
  }
  s.tablets = s.tablets.filter((t) => !t.gone);
}

// ---- Wildlife -----------------------------------------------------------------
function stepToads(s, dt) {
  for (const t of s.toads) {
    if (t.state === 'soon') {
      if ((t.wait -= dt) > 0) continue;
      t.state = 'leap';
      const apex = 34 + s.rng() * 42;
      t.vy = -Math.sqrt(2 * RULES.gravity * (t.y - apex));
      t.vx = t.dir * (4 + s.rng() * 9);
      if (Math.abs(t.x + t.vx * 3) > s.width / 2 - 8) { t.vx = -t.vx; t.dir = -t.dir; }
      s.events.push({ type: 'toadUp' });
    } else if (t.state === 'sit') {
      // Off the clock, and eating everything on the ground.
      t.wait -= dt;
      const lunch = s.tablets.find((o) => o.floor && Math.abs(o.x - t.x) < RULES.toadReach);
      if (lunch && (t.lick = (t.lick ?? 0.7) - dt) <= 0) {
        t.lick = 0.5; lunch.gone = true;
        s.events.push({ type: 'gulp', x: t.x, y: t.y, to: lunch.x });
      }
      if (t.wait <= 0) { t.state = 'off'; t.vy = -46; t.vx = t.dir * 14; }
      continue;
    }
    t.vy += RULES.gravity * dt;
    t.x += t.vx * dt; t.y += t.vy * dt;
    if (t.state === 'leap' && t.vy > 0 && t.y > WORLD.ground + 6) { t.state = 'sit'; t.y = WORLD.ground + 6; t.wait = 2.6; }
    if (t.y > WORLD.tall + 20) t.gone = true;
  }
  s.toads = s.toads.filter((t) => !t.gone);
  s.tablets = s.tablets.filter((t) => !t.gone);
}

function stepBirds(s, dt) {
  for (const b of s.birds) {
    b.t += dt;
    if (b.state === 'in') {
      const t = Math.min(1, b.t / 4.2), out = s.width / 2 + 14;
      b.x = b.side * out * (1 - t);
      b.y = b.high + Math.sin(b.t * 3) * 5 + (WORLD.ground - 22 - b.high) * t ** 3;
      if (t < 1) continue;
      const amount = Math.min(s.till, ZOMBIES.ibis.steals);
      s.till -= amount;
      b.state = 'out'; b.loot = amount > 0; b.t = 0; b.fromX = b.x; b.fromY = b.y;
      s.events.push({ type: 'stolen', amount, x: b.x, y: b.y });
    } else {
      b.x = b.fromX - b.side * b.t * 55;
      b.y = b.fromY - b.t * 45;
      if (b.y < -20 || Math.abs(b.x) > s.width / 2 + 20) b.gone = true;
    }
  }
  s.birds = s.birds.filter((b) => !b.gone);
}

// ---- The clock ----------------------------------------------------------------
export function step(s, dt) {
  if (s.phase !== 'session') return;
  s.time += dt;
  if (s.wash > 0 && (s.wash -= dt) <= 0) s.events.push({ type: 'washed' });
  while (s.queue.length && s.queue[0].at <= s.time) spawn(s, s.queue.shift().type);

  for (const f of s.fizz) f.left -= dt;
  s.fizz = s.fizz.filter((f) => f.left > 0);

  for (const p of s.folk) {
    if (p.gone) continue;
    if (p.kind === 'customer') {
      p.y += (RULES.customerSpeed / (lane(s) - WORLD.stall)) * dt;
      if (p.y >= 1) serve(s, p);
      continue;
    }
    if (ZOMBIES[p.type].boss && (p.brollyIn -= dt) <= 0) {
      p.brolly = !p.brolly;
      p.brollyIn = p.brolly ? RULES.brolly.up : RULES.brolly.down;
      if (p.brolly) s.events.push({ type: 'brolly', z: p });
    }
    const x = folkX(s, p);
    const slow = s.fizz.some((f) => Math.abs(f.x - x) < RULES.fizzReach) ? RULES.fizzSlow : 1;
    p.y += p.speed * slow * dt;
    if (p.y >= 1) raid(s, p);
    if (s.phase === 'closed') return;
  }

  for (const p of s.packs) {
    p.vy += RULES.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
    if (p.vy > 0 && p.y > WORLD.ground + 4) {
      p.gone = true;
      s.events.push({ type: 'landed', x: p.x, left: p.left });
      if (p.med === 'resurrectalol' && p.left) s.charge = 0.7; // missed it, but there's another
    }
  }
  s.packs = s.packs.filter((p) => !p.gone && !p.done);

  stepTablets(s, dt);
  stepToads(s, dt);
  stepBirds(s, dt);
  s.folk = s.folk.filter((p) => !p.gone);

  const crowd = patients(s);
  const plan = sessionPlan(s.session);
  if (crowd.length && (s.throwIn -= dt) <= 0) {
    s.throwIn = (plan.every / (1 + s.samples.hands * 0.15)) * (0.8 + s.rng() * 0.4);
    if (s.charge >= 1) { s.charge = 0; throwPack(s, 'resurrectalol', { to: 0 }); }
    else throwPack(s, draw(s, plan.crate));
  }
  s.interns.forEach((wait, i) => {
    s.interns[i] = wait - dt;
    if (s.interns[i] > 0 || !crowd.length) return;
    s.interns[i] = RULES.internEvery;
    const worst = crowd.reduce((a, b) => (b.y > a.y ? b : a));
    throwPack(s, 'nozombitol', { size: { cols: 3, rows: 1 }, to: folkX(s, worst), from: i % 2 ? 9 : -9, intern: true });
  });

  if (!s.queue.length && !s.folk.length) endSession(s);
}

function draw(s, crate) {
  let roll = s.rng() * Object.values(crate).reduce((a, b) => a + b, 0);
  for (const [med, odds] of Object.entries(crate)) if ((roll -= odds) < 0) return med;
  return 'nozombitol';
}

function serve(s, p) {
  p.gone = true;
  if (ZOMBIES[p.type].joins) {
    s.interns.push(1);
    s.events.push({ type: 'internJoins', z: p });
    return;
  }
  s.till += p.pays;
  s.takings += p.pays;
  s.events.push({ type: 'sale', z: p, amount: p.pays });
}

function raid(s, z) {
  z.gone = true;
  s.raids += 1;
  s.combo = 0;
  s.shelves = Math.max(0, s.shelves - ZOMBIES[z.type].damage);
  s.events.push({ type: 'raid', z });
  if (s.shelves === 0) {
    s.phase = 'closed';
    s.events.push({ type: 'closed' });
  }
}

function endSession(s) {
  if (s.packs.some((p) => p.med === 'resurrectalol')) s.charge = 1; // still in the air: keep it for next time
  s.packs = []; s.tablets = []; s.toads = []; s.birds = []; s.fizz = []; s.wash = 0;
  s.phase = s.session === SESSIONS.length ? 'won' : 'samples';
  s.offer = offer(s);
  s.events.push({ type: 'sessionEnd' });
}

/** Three samples to choose from. A raided stall is always offered a restock. */
function offer(s) {
  const hurt = s.shelves < RULES.shelves;
  const pool = Object.keys(SAMPLES).filter((k) => k !== 'restock' && s.samples[k] < SAMPLES[k].max);
  const picks = hurt ? ['restock'] : [];
  while (picks.length < 3 && pool.length) picks.push(...pool.splice(Math.floor(s.rng() * pool.length), 1));
  if (!picks.length) picks.push('restock'); // every sample taken, but there must be something to press
  return picks.sort(() => s.rng() - 0.5);
}

export function takeSample(s, key) {
  if (!s.offer.includes(key)) return false;
  s.offer = [];
  s.samples[key] += 1;
  if (key === 'restock') s.shelves = Math.min(RULES.shelves, s.shelves + 1);
  return true;
}

/** Maximum Daily Dose: cures every zombie on screen, shuts the umbrella and
 *  takes 40% of a boss's doses. */
export function legend(s) {
  if (s.phase !== 'session') return false;
  s.events.push({ type: 'legend' });
  for (const z of inView(s)) {
    if (z.brolly) { z.brolly = false; z.brollyIn = RULES.brolly.down; }
    const strong = 1 + s.samples.strength * 0.5; // give() adds it back
    give(s, z, ZOMBIES[z.type].boss ? Math.ceil(z.maxDoses * 0.4) / strong : z.doses, true);
  }
  return true;
}
