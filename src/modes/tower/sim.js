// Steep Dose rules. No drawing, no browser: the page, the tests and the
// simulated players all drive it through createHill, step and the taps.
//
// Zombies climb a street towards the pharmacy at the top. Gear in the
// neighbours' yards doses them, and gravity does the rest: spilt medicine runs
// down the road, and so does anyone who gets knocked over. Things worth showing
// are pushed to `events`; the page drains them.

import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { TALL, RULES, GEAR, FOLK } from './config.js';
import { STEP, streetFor, at, nearest } from './street.js';

const WET = 0.3; // runoff is tracked in stretches of road this long
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Read a lot such as "s6 +j3" into who comes up and when. */
export function readLot(text, more = 1) {
  const send = [];
  let start = 0, end = 0;
  for (const word of text.split(' ')) {
    const [, plus, key, n] = /^(\+?)(\w)(\d+)$/.exec(word);
    const who = FOLK[key], count = key === 'P' || key === 'n' ? Number(n) : Math.round(n * more);
    start = plus ? start + 0.5 : end;
    for (let i = 0; i < count; i++) {
      // A peloton rides in fours.
      const wait = key === 'p' ? Math.floor(i / 4) * 2.6 + (i % 4) * who.gap : i * who.gap;
      send.push({ ...who, at: start + wait });
      end = Math.max(end, start + wait + who.gap);
    }
  }
  return send.sort((a, b) => a.at - b.at);
}

/** How much of what a customer spends counts, so that each shift is worth its `worth`. */
function shareOf(shift) {
  if (shift.endless) return 0.12;
  const all = shift.lots.flatMap((lot) => readLot(lot)).reduce((sum, q) => sum + ZOMBIES[q.type].spend, 0);
  return shift.worth / all;
}

export function createHill(shift, { rng = Math.random, gear = Object.keys(GEAR), shed = {}, noor = false, perks = {} } = {}) {
  const level = (key) => shed[key] ?? 0;
  const street = streetFor(shift.street), top = street.routes[0].path.at(-1);
  const stilts = RULES.stilts + level('stilt');
  return {
    rng, shift, street, gear, phase: 'hill', time: 0, nextId: 1, events: [],
    yards: street.yards.map(([x, y], i) => ({ i, x, y, gear: null })),
    folk: [], birds: [], queue: [], balls: [], rolling: [], vials: [],
    wet: street.routes.map((r) => new Float32Array(Math.ceil(r.length / WET) + 1)),
    lot: 0, lots: shift.endless ? Infinity : shift.lots.length, rest: Infinity, lane: 0,
    favours: RULES.favours + level('baking'), stilts, maxStilts: stilts, braces: perks.braces ?? 0,
    noor: noor ? RULES.noor : 0, tough: 1, share: shareOf(shift),
    till: 0, takings: 0, cures: 0, combo: 0, bestCombo: 0, tumbles: 0, ran: 0,
    charge: Math.min(1, perks.charge ?? 0), chargeBy: RULES.slam.charge * (1 + 0.25 * level('grip')),
    hero: {
      x: top[0] - 0.9, y: top[1] + 1.1, to: null, wait: 0,
      reach: RULES.hero.reach * (1 + 0.15 * level('boots')), speed: RULES.hero.speed * (1 + 0.2 * level('boots')),
    },
  };
}

// ---- Gear ------------------------------------------------------------------
/** How high up the hill something is: 0 at the bottom, 1 at the top. */
export const height = (y) => Math.max(0, Math.min(1, 1 - y / TALL));

/** What a kind of gear does at a level (1, 2, or 3 with a fork chosen). */
export function specs(kind, level = 1, fork = null) {
  const g = GEAR[kind], out = { ...g, runoff: 1, tumble: g.tumble ?? 0 };
  const apply = (better) => {
    for (const [key, v] of Object.entries(better)) {
      if (key === 'pierce') out.pierce = true;
      else if (key === 'tumble' && !out.tumble) out.tumble = v;
      else out[key] *= v;
    }
  };
  if (level > 1) apply(g.better);
  if (level > 2) apply(g.forks.find((f) => f.id === fork).better);
  if (out.slow) out.slow = Math.min(0.75, out.slow);
  return out;
}

/** The same, for a yard on this hill: pressure and outlook included. */
export function working(s, yard, item = yard.gear) {
  const w = specs(item.kind, item.level, item.fork), h = height(yard.y);
  w.reach *= 1 + RULES.outlook * h;
  let boost = 0;
  if (item.kind !== 'tank') for (const y of s.yards) {
    if (y.gear?.kind !== 'tank' || y === yard || y.gear.coned > 0) continue;
    const t = specs('tank', y.gear.level, y.gear.fork);
    if (dist(y, yard) <= t.reach * (1 + RULES.outlook * height(y.y))) boost = Math.max(boost, t.boost);
  }
  w.pressure = (1 + RULES.pressure * (1 - h)) * (1 + boost) * (1 + s.noor);
  return w;
}

/** Can a kind of gear reach the road from this yard? */
export function inReach(s, yard, kind) {
  const reach = specs(kind).reach * (1 + RULES.outlook * height(yard.y));
  return s.street.routes.some((route) => route.path.some(([x, y]) => Math.hypot(x - yard.x, y - yard.y) < reach - 0.1));
}
export const priceOf = (kind) => GEAR[kind].cost;
/** The upgrades on offer for a yard's gear: none, one, or two forks. */
export function upgrades(item) {
  const g = GEAR[item.kind];
  if (item.level === 1) return [{ cost: g.upgrade, name: `Better ${g.name.toLowerCase()}`, fork: null }];
  if (item.level === 2) return g.forks.map((f) => ({ cost: f.cost, name: f.name, blurb: f.blurb, fork: f.id }));
  return [];
}

export function place(s, i, kind) {
  const yard = s.yards[i];
  if (!yard || yard.gear || !s.gear.includes(kind) || s.favours < priceOf(kind)) return false;
  s.favours -= priceOf(kind);
  yard.gear = { id: s.nextId++, kind, level: 1, fork: null, wait: 0.3, spent: priceOf(kind), coned: 0, aim: -Math.PI / 2, age: 0 };
  s.events.push({ type: 'place', yard });
  return true;
}

export function upgrade(s, i, fork = null) {
  const item = s.yards[i]?.gear;
  const pick = item && upgrades(item).find((u) => u.fork === fork);
  if (!pick || s.favours < pick.cost) return false;
  s.favours -= pick.cost;
  item.spent += pick.cost; item.level += 1; item.fork = fork; item.age = 0;
  s.events.push({ type: 'upgrade', yard: s.yards[i], name: pick.name });
  return true;
}

export const refundFor = (item) => Math.floor(item.spent * RULES.refund);
export function giveBack(s, i) {
  const yard = s.yards[i];
  if (!yard?.gear) return 0;
  const back = refundFor(yard.gear);
  s.favours += back;
  yard.gear = null;
  s.events.push({ type: 'giveBack', yard, back });
  return back;
}

// ---- Taps --------------------------------------------------------------------
/** Send the hero somewhere on the road. */
export function sendHero(s, x, y) {
  const spot = nearest(s.street, x, y);
  s.hero.to = { x: spot.x, y: spot.y };
}
/** One step from where he is, for the keys: the closest bit of road that way.
 *  Up from a bend is the next bend, so he can cut across the yards. */
export function strideHero(s, dx, dy) {
  let best = null;
  for (const route of s.street.routes) for (const [x, y] of route.path) {
    const along = (x - s.hero.x) * dx + (y - s.hero.y) * dy, off = Math.abs((x - s.hero.x) * dy) + Math.abs((y - s.hero.y) * dx);
    if (along < 1.2 || y > TALL) continue;
    const far = along + off * 1.6;
    if (!best || far < best.far) best = { far, x, y };
  }
  if (best) s.hero.to = { x: best.x, y: best.y };
  return Boolean(best);
}
export function slam(s) {
  if (s.charge < 1 || s.phase !== 'hill') return false;
  s.charge = 0;
  s.events.push({ type: 'slam', x: s.hero.x, y: s.hero.y });
  for (const z of zombies(s)) if (dist(z, s.hero) < RULES.slam.reach + (ZOMBIES[z.type].boss ? 0.5 : 0)) {
    tumble(s, z, RULES.slam.tumble, true);
    give(s, z, RULES.slam.dose * s.tough, {});
  }
  return true;
}
export function tapCone(s, i) {
  const item = s.yards[i]?.gear;
  if (!item?.coned) return false;
  item.coned = 0;
  s.events.push({ type: 'coneGone', yard: s.yards[i] });
  return true;
}
export function tapBird(s, bird) {
  if (bird.state === 'away') return false;
  bird.state = 'away'; bird.t = 0;
  s.events.push({ type: 'shoo', bird });
  return true;
}
/** Bring the next lot up now. Early means favours. */
export function sendLot(s) {
  if (s.phase !== 'hill' || s.lot >= s.lots) return false;
  if (s.lot > 0 && s.rest === Infinity) return false; // still arriving
  const early = s.lot && s.rest > 0 ? Math.ceil((s.rest / RULES.rest) * RULES.earlyFavours) : 0;
  s.favours += early;
  const plan = lotPlan(s.shift, s.lot);
  s.tough = plan.tough;
  for (const q of readLot(plan.send, plan.more)) s.queue.push({ ...q, at: s.time + q.at });
  if (s.lot > 0) lotBonus(s);
  s.lot += 1;
  s.rest = Infinity;
  s.events.push({ type: 'lot', n: s.lot, early });
  return true;
}
export function lotPlan(shift, n) {
  return shift.endless ? shift.lot(n) : { send: shift.lots[n], more: 1, tough: shift.tough * (1 + n * 0.05) };
}
function lotBonus(s) {
  let gain = RULES.waveFavours;
  for (const y of s.yards) if (y.gear?.kind === 'tank') gain += Math.round(specs('tank', y.gear.level, y.gear.fork).rain);
  s.favours += gain;
  s.events.push({ type: 'bonus', gain });
}

// ---- Medicine ------------------------------------------------------------------
export const zombies = (s) => s.folk.filter((z) => z.kind === 'zombie');

function spill(s, x, y, amount) {
  s.street.routes.forEach((route, r) => {
    let best = Infinity, k = 0;
    for (let i = 0; i < route.path.length; i += 2) { const d = Math.hypot(route.path[i][0] - x, route.path[i][1] - y); if (d < best) { best = d; k = i; } }
    if (best < 0.7) s.wet[r][Math.floor((k * STEP) / WET)] += amount;
  });
}

/** Dose somebody. `from` is where it came from, for backpacks. */
function give(s, z, amount, { from = null, strips = 1, runoff = 0, quiet = false }) {
  if (z.kind !== 'zombie') return;
  if (runoff) spill(s, z.x, z.y, amount * RULES.runoff * runoff);
  if (from && z.type === 'backpacker' && (from.x - z.x) * z.dx + (from.y - z.y) * z.dy < 0) {
    amount *= 1 - RULES.packBlocks;
    s.events.push({ type: 'clonk', z });
  }
  if (z.hat > 0) {
    const off = Math.min(z.hat, amount * strips);
    z.hat -= off; amount -= off / strips;
    if (!quiet) s.events.push({ type: 'clonk', z });
    if (z.hat <= 0) s.events.push({ type: 'hatOff', z });
    if (amount <= 0) return;
  }
  const before = z.doses;
  const cured = dose(z, amount);
  if (z.type === 'piano') for (const q of [0.75, 0.5, 0.25]) if (before > z.maxDoses * q && z.doses <= z.maxDoses * q && !cured) { z.slip = RULES.piano.slips; s.events.push({ type: 'slip', z }); }
  if (!cured) { if (!quiet) s.events.push({ type: 'dose', z }); return; }
  s.cures += 1; s.combo += 1; s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.charge = Math.min(1, s.charge + s.chargeBy);
  s.favours += z.favours;
  z.roll = 0; z.early = z.s < s.street.routes[z.route].length * 0.4;
  s.events.push({ type: 'cure', z, favours: z.favours });
  if (z.type === 'intern') { s.noor = RULES.noor; s.events.push({ type: 'internJoins', z }); }
  if (z.type === 'piano') { s.rolling.push({ id: s.nextId++, kind: 'piano', route: z.route, s: z.s, left: z.s, ...RULES.piano, hit: new Set([z.id]) }); s.events.push({ type: 'piano', z }); }
}

/** Knock somebody down the hill. The big ones don't go far. */
function tumble(s, z, far, slammed = false) {
  if (z.type === 'frontrower' || z.type === 'piano') { if (slammed) z.slip = 0.6; return; }
  if (z.roll > 0.2) return;
  z.roll = far / ZOMBIES[z.type].size;
  s.tumbles += 1;
  s.events.push({ type: 'tumble', z });
}

// ---- Time -------------------------------------------------------------------------
export function step(s, dt) {
  if (s.phase !== 'hill') return;
  s.time += dt;
  while (s.queue.length && s.queue[0].at <= s.time) arrive(s, s.queue.shift());
  s.queue.sort((a, b) => a.at - b.at);
  if (s.lot > 0 && !s.queue.length && s.rest === Infinity && s.lot < s.lots) s.rest = RULES.rest;
  if (s.rest !== Infinity) {
    // Nobody left to treat? No point standing around.
    s.rest -= dt * (zombies(s).length ? 1 : 2);
    if (s.rest <= 0) sendLot(s);
  }
  runDown(s, dt);
  for (const y of s.yards) if (y.gear) work(s, y, dt);
  for (const z of s.folk) if (z.kind === 'zombie') climb(s, z, dt); else shop(s, z, dt);
  heroWork(s, dt);
  fly(s, dt);
  rollOn(s, dt);
  birds(s, dt);
  s.folk = s.folk.filter((z) => !z.gone);
  if (s.phase === 'hill' && s.lot >= s.lots && !s.queue.length && !s.folk.length && !s.birds.some((b) => b.state !== 'away')) {
    lotBonus(s);
    s.phase = 'won';
    s.events.push({ type: 'won', clean: s.stilts === s.maxStilts });
  }
}

function arrive(s, q) {
  if (q.type === 'ibis') {
    const homes = s.yards.filter((y) => y.gear), y = homes[Math.floor(s.rng() * homes.length)] ?? s.yards[0];
    s.birds.push({ id: s.nextId++, x: y.x, y: y.y, state: 'landing', t: 0 });
    s.events.push({ type: 'ibis' });
    return;
  }
  const kind = ZOMBIES[q.type], ways = s.street.routes.map((r, i) => i).filter((i) => Boolean(s.street.routes[i].steps) === Boolean(q.steps));
  const options = ways.length ? ways : s.street.routes.map((r, i) => i).filter((i) => !s.street.routes[i].steps);
  const z = makeZombie(q.type, s.nextId++, s.rng);
  z.route = options[q.type === 'peloton' ? s.lot % options.length : s.lane++ % options.length];
  Object.assign(z, {
    s: 0, favours: q.favours, pace: z.speed * RULES.stride, doses: z.doses * RULES.strength * s.tough,
    hat: (q.hat ?? 0) * s.tough, side: (s.rng() - 0.5) * (kind.boss ? 0 : 0.42), roll: 0, slip: 0, wade: 0, coneIn: 3, chargeIn: 3 + s.rng() * 3, charging: 0,
  });
  z.maxDoses = z.doses; z.maxHat = z.hat;
  put(s, z);
  s.folk.push(z);
  s.events.push({ type: 'arrive', z });
  if (kind.boss) s.events.push({ type: 'boss', z });
}
/** Where on the board somebody is, given how far up they are. */
function put(s, z) {
  const p = at(s.street.routes[z.route], z.s);
  z.x = p.x - p.dy * z.side; z.y = p.y + p.dx * z.side; z.dx = p.dx; z.dy = p.dy;
}

function climb(s, z, dt) {
  const route = s.street.routes[z.route], wet = s.wet[z.route];
  if (z.roll > 0) {
    const go = Math.min(z.roll, RULES.tumbleSpeed * dt);
    z.roll -= go; z.s = Math.max(0, z.s - go);
    if (z.roll <= 0) z.roll = 0;
  } else if (z.slip > 0) {
    const go = Math.min(z.slip, 1.4 * dt);
    z.slip -= go; z.s = Math.max(0, z.s - go);
  } else {
    let pace = z.pace;
    if (z.type === 'frontrower') {
      if (z.charging > 0) { z.charging -= dt; pace *= 3; } else if ((z.chargeIn -= dt) <= 0) { z.chargeIn = RULES.chargeEvery; z.charging = RULES.chargeLasts; s.events.push({ type: 'charge', z }); }
    }
    if (z.type !== 'influencer' && s.folk.some((o) => o.type === 'influencer' && o.kind === 'zombie' && dist(o, z) < RULES.glareReach)) pace *= 1 + RULES.glare;
    pace *= 1 - z.wade;
    z.s += pace * dt;
  }
  z.wade = 0;
  put(s, z);
  const k = Math.floor(z.s / WET);
  if (z.type === 'sunburnt') { wet[k] = 0; if (k) wet[k - 1] *= 0.5; } else if (wet[k] > 0.01) {
    const drink = wet[k] * Math.min(1, RULES.soak * dt);
    wet[k] -= drink; s.ran += drink;
    give(s, z, drink, { quiet: true });
    if (z.kind !== 'zombie') return;
  }
  if (z.type === 'council' && (z.coneIn -= dt) <= 0) {
    const y = s.yards.filter((o) => o.gear && !o.gear.coned && dist(o, z) < RULES.coneReach).sort((a, b) => b.gear.spent - a.gear.spent)[0];
    z.coneIn = y ? RULES.coneEvery : 0.5;
    if (y) { y.gear.coned = RULES.coneLasts; s.events.push({ type: 'cone', yard: y, z }); }
  }
  if (z.s >= route.length - 0.05) raid(s, z);
}
function raid(s, z) {
  z.gone = true; s.combo = 0;
  if (s.braces > 0) { s.braces -= 1; s.events.push({ type: 'braced', z }); return; }
  s.stilts = Math.max(0, s.stilts - ZOMBIES[z.type].damage);
  s.events.push({ type: 'raid', z });
  if (s.stilts <= 0) { s.phase = 'closed'; s.events.push({ type: 'closed' }); }
}
function shop(s, z, dt) {
  const route = s.street.routes[z.route];
  z.s += RULES.customerSpeed * dt;
  put(s, z);
  if (z.s < route.length - 0.05) return;
  z.gone = true;
  if (ZOMBIES[z.type].joins) return;
  const amount = saleValue({ spend: ZOMBIES[z.type].spend * s.share, combo: s.combo, early: z.early });
  s.till += amount; s.takings += amount;
  s.events.push({ type: 'sale', z, amount });
}

/** Medicine on the road runs downhill, drying as it goes. */
function runDown(s, dt) {
  const move = Math.min(1, (RULES.flow * dt) / WET), keep = 1 - RULES.dries * dt;
  for (const wet of s.wet) {
    for (let i = 0; i < wet.length; i++) {
      const next = i + 1 < wet.length ? wet[i + 1] : 0;
      wet[i] = (wet[i] * (1 - move) + next * move) * keep;
    }
  }
}

function work(s, yard, dt) {
  const item = yard.gear;
  item.age += dt;
  if (item.coned > 0) { item.coned = Math.max(0, item.coned - dt); return; }
  if (item.kind === 'tank') return;
  const w = working(s, yard);
  const near = zombies(s).filter((z) => dist(z, yard) <= w.reach + (ZOMBIES[z.type].boss ? 0.3 : 0) && z.y < TALL + 0.4);
  if (item.kind === 'pool') {
    for (const z of near) {
      if (z.type === 'sunburnt') continue;
      z.wade = Math.max(z.wade, z.type === 'piano' || z.type === 'frontrower' ? w.slow * 0.5 : w.slow);
      give(s, z, w.soaks * w.pressure * dt, { quiet: true });
    }
    return;
  }
  item.wait -= dt * w.pressure;
  if (item.wait > 0) return;
  if (item.kind === 'bins') {
    // Needs somebody below it on the road to be worth letting go.
    const way = s.street.routes.map((route, r) => ({ r, spot: closest(route, yard) })).filter((o) => o.spot.d < w.reach);
    const target = way.map((o) => ({ ...o, n: zombies(s).filter((z) => z.route === o.r && z.s < o.spot.s + 0.5 && z.s > o.spot.s - w.roll).length })).sort((a, b) => b.n - a.n)[0];
    if (!target?.n) { item.wait = 0.2; return; }
    item.wait = w.every;
    s.rolling.push({ id: s.nextId++, kind: 'bin', green: item.fork === 'green', route: target.r, s: target.spot.s + 0.3, left: w.roll, dose: w.dose, tumble: w.tumble, speed: 5, hit: new Set(), x: yard.x, y: yard.y });
    s.events.push({ type: 'bin', yard });
    return;
  }
  // Whoever is closest to getting in goes first.
  const wanted = near.filter((z) => dist(z, yard) >= (w.least ?? 0)).sort((a, b) => left(s, a) - left(s, b));
  if (!wanted.length) { item.wait = 0; return; }
  item.wait = w.every;
  const z = wanted[0];
  item.aim = Math.atan2(z.y - yard.y, z.x - yard.x);
  const medicine = { from: yard, strips: w.strips ?? 1, runoff: w.runoff };
  if (item.kind === 'cannon') {
    // Aim where they will be, not where they are.
    const flight = 0.55 + dist(z, yard) * 0.1;
    const spot = z.roll > 0 ? z : at(s.street.routes[z.route], z.s + z.pace * (1 - z.wade) * flight);
    s.balls.push({ id: s.nextId++, from: { x: yard.x, y: yard.y }, x: spot.x, y: spot.y, t: 0, flight, dose: w.dose, splash: w.splash, runoff: w.runoff });
    s.events.push({ type: 'lob', yard });
  } else if (w.all) {
    s.events.push({ type: 'spin', yard, reach: w.reach });
    for (const o of near) { give(s, o, w.dose, medicine); if (w.tumble && o.kind === 'zombie') tumble(s, o, w.tumble); }
  } else if (w.pierce) {
    const a = item.aim, end = { x: yard.x + Math.cos(a) * w.reach, y: yard.y + Math.sin(a) * w.reach };
    s.events.push({ type: 'spray', yard, x: end.x, y: end.y });
    for (const o of near) {
      const along = (o.x - yard.x) * Math.cos(a) + (o.y - yard.y) * Math.sin(a), off = Math.abs((o.x - yard.x) * Math.sin(a) - (o.y - yard.y) * Math.cos(a));
      if (along > 0 && off < 0.38) give(s, o, w.dose, medicine);
    }
  } else {
    s.events.push({ type: 'spray', yard, x: z.x, y: z.y });
    give(s, z, w.dose, medicine);
    if (w.tumble && z.kind === 'zombie') tumble(s, z, w.tumble);
  }
}
const left = (s, z) => s.street.routes[z.route].length - z.s;
function closest(route, p) {
  let d = Infinity, k = 0;
  route.path.forEach((q, i) => { const e = Math.hypot(q[0] - p.x, q[1] - p.y); if (e < d - 1e-6) { d = e; k = i; } });
  return { d, s: k * STEP };
}

function heroWork(s, dt) {
  const h = s.hero;
  h.wait -= dt;
  if (h.to) {
    const d = dist(h, h.to), go = h.speed * dt;
    if (d <= go) { h.x = h.to.x; h.y = h.to.y; h.to = null; } else { h.x += ((h.to.x - h.x) * go) / d; h.y += ((h.to.y - h.y) * go) / d; }
    return;
  }
  if (h.wait > 0) return;
  const z = zombies(s).filter((o) => dist(o, h) <= h.reach).sort((a, b) => left(s, a) - left(s, b))[0];
  if (!z) return;
  h.wait = RULES.hero.every;
  s.vials.push({ id: s.nextId++, x: h.x, y: h.y - 0.5, z, t: 0 });
  s.events.push({ type: 'throw', z });
}

function fly(s, dt) {
  for (const v of s.vials) {
    const d = Math.hypot(v.z.x - v.x, v.z.y - v.y), go = 9 * dt;
    v.t += dt;
    if (d <= go || v.t > 1) { v.done = true; give(s, v.z, RULES.hero.dose, { from: s.hero, runoff: 1 }); } else { v.x += ((v.z.x - v.x) * go) / d; v.y += ((v.z.y - v.y) * go) / d; }
  }
  s.vials = s.vials.filter((v) => !v.done);
  for (const b of s.balls) {
    b.t += dt;
    if (b.t < b.flight) continue;
    b.done = true;
    s.events.push({ type: 'splat', x: b.x, y: b.y, r: b.splash });
    spill(s, b.x, b.y, b.dose * RULES.runoff * b.runoff);
    for (const z of zombies(s)) if (dist(z, b) < b.splash) give(s, z, b.dose, {});
  }
  s.balls = s.balls.filter((b) => !b.done);
}

/** Bins and pianos on their way down. */
function rollOn(s, dt) {
  for (const b of s.rolling) {
    const go = b.speed * dt;
    b.s -= go; b.left -= go;
    const p = at(s.street.routes[b.route], Math.max(0, b.s));
    b.x = p.x; b.y = p.y; b.dx = p.dx; b.dy = p.dy;
    for (const z of zombies(s)) if (!b.hit.has(z.id) && dist(z, b) < (b.kind === 'piano' ? 0.75 : 0.5)) {
      b.hit.add(z.id);
      s.events.push({ type: 'bowled', z, by: b.kind });
      give(s, z, b.dose, {});
      if (z.kind === 'zombie') tumble(s, z, b.tumble);
    }
    if (b.left <= 0 || b.s <= 0) { b.done = true; s.events.push({ type: 'crash', kind: b.kind, x: b.x, y: b.y }); }
  }
  s.rolling = s.rolling.filter((b) => !b.done);
}

function birds(s, dt) {
  for (const b of s.birds) {
    b.t += dt;
    if (b.state === 'landing' && b.t > 1.2) { b.state = 'perched'; b.t = 0; } else if (b.state === 'perched' && b.t > RULES.ibisPatience) {
      const took = Math.min(s.favours, RULES.ibisTakes);
      s.favours -= took; b.state = 'away'; b.t = 0;
      s.events.push({ type: 'stolen', bird: b, took });
    } else if (b.state === 'away' && b.t > 1.2) b.gone = true;
  }
  s.birds = s.birds.filter((b) => !b.gone);
}

/** Maximum Daily Dose: a wave from the top of the street to the bottom. Cures
 *  everybody on the road, hard hats and all, and takes 40% of a boss's doses. */
export function legend(s) {
  if (s.phase !== 'hill') return false;
  s.events.push({ type: 'legend' });
  for (const z of zombies(s)) give(s, z, ZOMBIES[z.type].boss ? z.maxDoses * 0.4 : z.doses + z.hat + 1, {});
  return true;
}
