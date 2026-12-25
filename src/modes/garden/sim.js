// Herbs & Spite rules. No drawing, no browser: the page, the tests and the
// simulated gardeners all drive it through startNight, step and the taps.
//
// Zombies walk down five rows of a garden towards the back fence. Herbs treat
// them. Things worth showing are pushed to `events`; the page drains them.

import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { COLS, ROWS, RULES, HERBS } from './config.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** `herbs` is what can be planted, `shed` the levels bought there. */
export function createGarden(night, { rng = Math.random, herbs = Object.keys(HERBS), shed = {}, sione = false } = {}) {
  const level = (key) => shed[key] ?? 0;
  const palings = RULES.palings + level('paling');
  const s = {
    rng, night, phase: 'night', time: 0, nextId: 1, events: [], queue: [],
    herbs, cells: Array(COLS * ROWS).fill(null), cones: [], folk: [], petals: [], lemons: [], birds: [],
    spite: RULES.spite + 25 * level('compost'),
    trickle: RULES.trickle * (1 + 0.12 * level('worms')),
    companion: RULES.companion + 0.05 * level('labels'),
    palings, maxPalings: palings, grudge: RULES.grudge * level('paling'),
    rest: Object.fromEntries(herbs.map((h) => [h, 0])),
    till: 0, takings: 0, cures: 0, combo: 0, bestCombo: 0, trampled: 0, charge: 0,
    lastCols: [], water: 0, tide: false, motion: null, rushed: false,
    sione: sione ? { rest: 0, col: null, left: 0 } : null,
  };
  const crowd = [];
  for (const [type, count] of Object.entries(night.send)) {
    for (let i = 0; i < count; i++) {
      const only = count === 1;
      const early = ZOMBIES[type].steals || type === 'council' ? 0.15 : type === 'shuffler' ? 0 : 0.1;
      // Leave time to plant something, then arrive evenly with some jitter.
      crowd.push({ type, at: only ? 0.45 : early + ((i + s.rng() * 0.8) / count) * (1 - early) });
    }
  }
  crowd.sort((a, b) => a.at - b.at);
  // The last of the ordinary crowd turn up together.
  const late = crowd.filter((q) => ZOMBIES[q.type].spend && !ZOMBIES[q.type].boss).slice(-Math.round(crowd.length * night.rush));
  for (const q of crowd) q.at = late.includes(q) ? night.over - 5 + s.rng() * 6 : 9 + q.at * (night.over - 22);
  s.queue = crowd.sort((a, b) => a.at - b.at);
  s.total = crowd.filter((q) => !ZOMBIES[q.type].steals).length;
  s.rushAt = night.over - 7;
  return s;
}

export const colsOf = (s) => s.night.cols ?? [0, 1, 2, 3, 4];
export const cellAt = (s, c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? null : s.cells[r * COLS + c]);
const setCell = (s, c, r, v) => { s.cells[r * COLS + c] = v; };
const coneAt = (s, c, r) => s.cones.find((k) => k.c === c && k.r === r);
const patients = (s) => s.folk.filter((z) => z.kind === 'zombie');
/** Petals only reach people who have come in off the mud. */
const treatable = (s) => patients(s).filter((z) => z.y > -0.35);
/** The committee is three rows wide. */
const inCol = (z, c) => Math.abs(z.x - c) <= (ZOMBIES[z.type].boss ? 1 : 0.5);

// ---- Planting ---------------------------------------------------------------
export function whyNot(s, kind, c, r) {
  if (s.phase !== 'night') return 'closed';
  if (!s.herbs.includes(kind)) return 'unknown';
  if (!colsOf(s).includes(c) || r < 0 || r >= ROWS) return 'outside';
  if (s.rest[kind] > 0) return 'resting';
  if (s.spite < HERBS[kind].cost) return 'spite';
  if (cellAt(s, c, r) || coneAt(s, c, r)) return 'taken';
  if (flooded(s, r)) return 'flooded';
  return null;
}
function grow(s, kind, c, r, wild = false) {
  const kindOf = HERBS[kind];
  const herb = { id: s.nextId++, kind, c, r, wild, health: kindOf.health, wait: kindOf.fuse ?? (kindOf.every ?? 1) * 0.6, spread: kindOf.spread ?? 0, age: 0, friends: 0, dry: false };
  setCell(s, c, r, herb);
  meet(s);
  s.events.push({ type: 'plant', herb });
  return herb;
}
export function plant(s, kind, c, r) {
  if (whyNot(s, kind, c, r)) return null;
  s.spite -= HERBS[kind].cost;
  s.rest[kind] = HERBS[kind].rest;
  return grow(s, kind, c, r);
}
/** Pull a herb out. Mint that planted itself is worth a little spite. */
export function pull(s, c, r) {
  const herb = cellAt(s, c, r);
  if (!herb || s.phase !== 'night') return 0;
  const worth = herb.wild ? RULES.mintWorth : Math.round(HERBS[herb.kind].cost * RULES.pulled * (herb.health / HERBS[herb.kind].health));
  remove(s, herb);
  earn(s, worth);
  s.events.push({ type: 'pull', herb, worth });
  return worth;
}
function remove(s, herb) {
  setCell(s, herb.c, herb.r, null);
  for (const b of s.birds) if (b.herb === herb.id) leave(s, b);
  meet(s);
}
const earn = (s, spite) => { s.spite = Math.min(RULES.maxSpite, s.spite + spite); };

/** Who is happy with their neighbours? Mint gets along with nobody. */
function meet(s) {
  for (const herb of s.cells) {
    if (!herb) continue;
    const kinds = new Set();
    for (const [dc, dr] of SIDES) {
      const other = cellAt(s, herb.c + dc, herb.r + dr);
      if (other && other.kind !== herb.kind && other.kind !== 'mint' && other.kind !== 'thyme') kinds.add(other.kind);
    }
    herb.friends = herb.kind === 'mint' || herb.kind === 'thyme' ? 0 : Math.min(RULES.maxCompanions, kinds.size);
  }
}
export const flooded = (s, r) => s.water > r + 0.4;
const banned = (s, herb) => s.motion?.state === 'carried' && s.motion.herb === herb.kind;
const perchedOn = (s, herb) => s.birds.some((b) => b.herb === herb.id && b.state === 'perched');
export const working = (s, herb) => !banned(s, herb) && !perchedOn(s, herb);
const pace = (s, herb) => (1 + herb.friends * s.companion) * (herb.dry ? 0.6 : 1);

// ---- Taps -------------------------------------------------------------------
export function tapCone(s, cone) {
  if (!s.cones.includes(cone)) return false;
  s.cones.splice(s.cones.indexOf(cone), 1);
  s.events.push({ type: 'coneGone', c: cone.c, r: cone.r });
  return true;
}
export function tapBird(s, bird) {
  if (!s.birds.includes(bird) || bird.state === 'away') return false;
  s.events.push({ type: 'shoo', bird });
  leave(s, bird);
  return true;
}
export function tapCustomer(s, z) {
  if (z.kind !== 'customer' || z.tipped || !s.folk.includes(z)) return false;
  z.tipped = true;
  s.till += RULES.tip; s.takings += RULES.tip;
  s.events.push({ type: 'upsell', z, amount: RULES.tip });
  return true;
}
/** The golden capsule: a dose for everyone in the garden. */
export function golden(s) {
  if (s.charge < 1 || s.phase !== 'night') return false;
  s.charge = 0;
  s.events.push({ type: 'golden' });
  for (const z of patients(s)) treat(s, z, RULES.golden, { hats: true });
  for (const b of s.birds) if (b.state !== 'away') leave(s, b);
  s.cones = [];
  return true;
}
/** Sione stands in one row and alphabetises whoever is in it. */
export function sendSione(s, c) {
  const i = s.sione;
  if (!i || i.rest > 0 || !colsOf(s).includes(c) || s.phase !== 'night') return false;
  i.col = c; i.left = RULES.sioneHolds; i.rest = RULES.sioneRests;
  s.events.push({ type: 'sione', c });
  return true;
}

// ---- Medicine ---------------------------------------------------------------
function treat(s, z, amount, { hats = false } = {}) {
  if (z.kind !== 'zombie') return;
  if (z.hat > 0) {
    if (hats) { z.hat = 0; s.events.push({ type: 'hatOff', z }); } else {
      z.hat -= amount;
      s.events.push({ type: 'clonk', z });
      if (z.hat <= 0) s.events.push({ type: 'hatOff', z });
      return;
    }
  }
  s.events.push({ type: 'dose', z });
  if (!dose(z, amount)) return;
  const kind = ZOMBIES[z.type];
  s.combo += 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.cures += 1;
  z.early = z.y < RULES.earlyRow;
  if (s.charge < 1) { s.charge = Math.min(1, s.charge + RULES.charge); if (s.charge >= 1) s.events.push({ type: 'charged' }); }
  s.events.push({ type: 'cure', z, early: z.early });
  if (kind.joins) s.events.push({ type: 'internJoins', z });
  if (kind.boss) s.motion = null;
}

function splash(s, x, y, radius, amount, options) {
  for (const z of treatable(s)) {
    const wide = ZOMBIES[z.type].boss ? 1 : 0;
    if (Math.hypot(Math.max(0, Math.abs(z.x - x) - wide), z.y - y) <= radius) treat(s, z, amount, options);
  }
}

function work(s, herb, dt) {
  const kind = HERBS[herb.kind];
  herb.age += dt;
  if (kind.regrow) herb.health = Math.min(kind.health, herb.health + kind.regrow * pace(s, herb) * dt);
  if (!working(s, herb)) return;
  if (kind.spite) { earn(s, kind.spite * pace(s, herb) * dt); return; }
  if (herb.kind === 'mint') {
    herb.spread -= dt;
    if (herb.spread <= 0) { herb.spread = kind.spread * (0.8 + s.rng() * 0.4); creep(s, herb); }
  }
  if (!kind.every && !kind.fuse) return;
  herb.wait -= dt * (kind.fuse ? 1 : pace(s, herb));
  if (herb.wait > 0) return;
  const mid = herb.r + 0.5;
  const ahead = (z, reach) => z.y > mid - reach && z.y < mid + 0.7;
  switch (herb.kind) {
    case 'feverphew': {
      if (!treatable(s).some((z) => inCol(z, herb.c) && z.y < mid + 0.4)) return;
      s.petals.push({ id: s.nextId++, c: herb.c, y: mid - 0.3, dose: kind.dose });
      break;
    }
    case 'teatree': {
      const near = treatable(s).filter((z) => inCol(z, herb.c) && ahead(z, kind.reach)).sort((a, b) => b.y - a.y)[0];
      if (!near) return;
      treat(s, near, kind.dose, { hats: true });
      s.events.push({ type: 'lash', herb, z: near });
      break;
    }
    case 'mint': {
      const near = treatable(s).filter((z) => Math.abs(z.x - herb.c) <= (ZOMBIES[z.type].boss ? 2 : 1) && ahead(z, kind.reach));
      if (!near.length) return;
      for (const z of near) treat(s, z, kind.dose);
      s.events.push({ type: 'breath', herb });
      break;
    }
    case 'hurtle': {
      // Aim where the splash reaches the most people, then at whoever is closest.
      const crowd = treatable(s).filter((z) => Math.abs(z.x - herb.c) <= 1.5 && z.y < mid);
      const reached = (z) => crowd.filter((o) => Math.hypot(o.x - z.x, o.y - z.y) <= kind.splash).length;
      const target = crowd.map((z) => ({ z, n: reached(z) })).sort((a, b) => b.n - a.n || b.z.y - a.z.y)[0]?.z;
      if (!target) return;
      const flight = 0.8;
      const stopped = target.eating || target.held > 0;
      s.lemons.push({ id: s.nextId++, fromC: herb.c, fromY: mid, x: target.x, y: Math.min(ROWS, target.y + (stopped ? 0 : target.pace * flight)), t: 0, flight, dose: kind.dose });
      break;
    }
    case 'thyme': {
      s.events.push({ type: 'thyme', herb });
      for (const z of treatable(s)) if (Math.abs(z.x - herb.c) <= kind.reach && Math.abs(z.y - mid) <= kind.reach) z.held = Math.max(z.held, kind.holds);
      splash(s, herb.c, mid, kind.reach, kind.dose);
      remove(s, herb);
      return;
    }
  }
  s.events.push({ type: 'throw', herb });
  herb.wait += kind.every;
}

function creep(s, herb) {
  if (s.cells.filter((h) => h?.kind === 'mint').length >= HERBS.mint.most) return;
  const free = SIDES.map(([dc, dr]) => [herb.c + dc, herb.r + dr])
    .filter(([c, r]) => colsOf(s).includes(c) && r >= 0 && r < ROWS && !cellAt(s, c, r) && !coneAt(s, c, r) && !flooded(s, r));
  if (!free.length) return;
  const [c, r] = free[Math.floor(s.rng() * free.length)];
  grow(s, 'mint', c, r, true);
  s.events.push({ type: 'creep', c, r });
}

// ---- Zombies ------------------------------------------------------------------
function spawn(s, type) {
  const kind = ZOMBIES[type];
  if (kind.steals) { land(s); return; }
  const z = makeZombie(type, s.nextId++, s.rng);
  const cols = colsOf(s);
  // Whichever rows have been quiet longest are likelier.
  const quiet = cols.filter((c) => !s.lastCols.includes(c));
  const from = quiet.length ? quiet : cols;
  const c = kind.boss ? 2 : from[Math.floor(s.rng() * from.length)];
  s.lastCols = [c, ...s.lastCols].slice(0, Math.max(1, Math.floor(cols.length / 2)));
  z.x = c; z.y = -1.1; z.pace = z.speed * RULES.stride;
  z.doses = z.maxDoses = Math.round(z.doses * RULES.strength * (s.night.tough ?? 1));
  z.hat = z.maxHat = type === 'tradie' ? RULES.hat : 0;
  z.held = 0; z.eating = null; z.row = s.rng();
  if (type === 'council') z.coneIn = 5;
  if (kind.boss) { z.motionIn = 8; s.events.push({ type: 'boss', z }); }
  s.folk.push(z);
  s.events.push({ type: 'arrive', z });
}

function walk(s, z, dt) {
  const boss = ZOMBIES[z.type].boss;
  if (boss) chair(s, z, dt);
  z.eating = null;
  if (z.held > 0) { z.held -= dt; return; }
  if (!boss && s.sione?.left > 0 && s.sione.col === z.x && z.y > -0.3) return;
  // A herb is in the way once they are standing at its top edge.
  const r = Math.floor(z.y + 0.12);
  const wide = boss ? [z.x - 1, z.x, z.x + 1] : [z.x];
  const meals = z.y > -0.12 ? wide.map((c) => cellAt(s, c, r)).filter(Boolean) : [];
  const haze = s.cells.some((h) => h?.kind === 'chamomild' && working(s, h) && Math.abs(h.c - z.x) <= (boss ? 2 : 1) && z.y > h.r - 1.1 && z.y < h.r + 1.6);
  z.calm = haze;
  let speed = haze ? HERBS.chamomild.slow : 1;
  if (z.y < s.water) speed *= RULES.wade;
  z.wading = z.y < s.water;
  if (meals.length) {
    z.eating = meals[0].id;
    for (const herb of meals) {
      herb.health -= RULES.bite * (boss ? 4 : 1) * (haze ? 0.6 : 1) * dt;
      if (herb.health <= 0) trample(s, herb);
    }
    return;
  }
  z.y += z.pace * speed * dt;
  if (z.type === 'council' && (z.coneIn -= dt) <= 0 && z.y > 0) {
    z.coneIn = 11;
    const at = Math.floor(z.y) + 1;
    if (at < ROWS - 1 && !cellAt(s, z.x, at) && !coneAt(s, z.x, at)) {
      s.cones.push({ c: z.x, r: at, health: RULES.cone });
      s.events.push({ type: 'cone', c: z.x, r: at });
    }
  }
  if (z.y >= ROWS) breakIn(s, z);
}
function trample(s, herb) {
  remove(s, herb);
  s.trampled += 1;
  const worth = Math.round(herb.wild ? 0 : HERBS[herb.kind].cost * RULES.trampled);
  earn(s, worth);
  s.events.push({ type: 'trample', herb, worth });
}
function breakIn(s, z) {
  z.gone = true;
  s.palings = Math.max(0, s.palings - ZOMBIES[z.type].damage);
  if (s.combo >= 5) s.events.push({ type: 'comboLost' });
  earn(s, s.grudge); // nothing makes spite like a break-in
  s.combo = 0;
  if (ZOMBIES[z.type].boss) s.motion = null;
  s.events.push({ type: 'raid', z });
  if (s.palings <= 0) { s.phase = 'closed'; s.events.push({ type: 'closed' }); }
}
function leaveShopping(s, z, dt) {
  z.y += RULES.customerSpeed * dt;
  if (z.y < ROWS + 0.2) return;
  z.gone = true;
  const amount = saleValue({ spend: ZOMBIES[z.type].spend, combo: s.combo, early: z.early });
  if (!amount) return;
  s.till += amount; s.takings += amount;
  s.events.push({ type: 'sale', z, amount });
}

// ---- The committee --------------------------------------------------------------
// It moves to ban the commonest herb. Any other zombie in the garden seconds
// it. With nobody left to second it, the motion lapses.
function chair(s, z, dt) {
  const m = s.motion;
  if (!m) {
    if (z.y < -0.2 || (z.motionIn -= dt) > 0) return;
    const count = {};
    for (const h of s.cells) if (h && h.kind !== 'mint') count[h.kind] = (count[h.kind] ?? 0) + (h.kind === 'grudgewort' ? 0.4 : 1);
    const herb = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    if (!herb) { z.motionIn = 3; return; }
    s.motion = { state: 'moved', herb, left: RULES.motionVote };
    s.events.push({ type: 'moved', herb, z });
    return;
  }
  m.left -= dt;
  if (m.left > 0) return;
  if (m.state === 'moved') {
    const second = treatable(s).find((o) => o !== z);
    if (second) {
      s.motion = { state: 'carried', herb: m.herb, left: RULES.motionLasts };
      s.events.push({ type: 'carried', herb: m.herb, z: second });
      return;
    }
    s.events.push({ type: 'lapsed', herb: m.herb, z });
  }
  s.motion = null;
  z.motionIn = RULES.motionEvery;
}

// ---- Bin chickens -----------------------------------------------------------------
function land(s) {
  const spots = s.cells.filter((h) => h && h.kind !== 'thyme' && !s.birds.some((b) => b.herb === h.id));
  if (!spots.length) return;
  const herb = spots[Math.floor(s.rng() * spots.length)];
  const bird = { id: s.nextId++, herb: herb.id, x: herb.c, y: herb.r, state: 'landing', t: 0 };
  s.birds.push(bird);
  s.events.push({ type: 'ibis', bird });
}
function leave(_s, bird) { bird.state = 'away'; bird.t = 0; bird.herb = null; }
function perch(s, b, dt) {
  b.t += dt;
  if (b.state === 'landing' && b.t > 1.2) { b.state = 'perched'; b.t = 0; }
  if (b.state === 'perched' && b.t > RULES.ibisPatience) {
    const amount = Math.min(s.till, ZOMBIES.ibis.steals);
    s.till -= amount;
    s.events.push({ type: 'stolen', bird: b, amount });
    leave(s, b);
  }
}

// ---- One moment ---------------------------------------------------------------------
export function step(s, dt) {
  if (s.phase !== 'night') return;
  s.time += dt;
  earn(s, s.trickle * dt);
  for (const key of s.herbs) s.rest[key] = Math.max(0, s.rest[key] - dt);
  if (s.sione) { s.sione.rest = Math.max(0, s.sione.rest - dt); s.sione.left = Math.max(0, s.sione.left - dt); }

  while (s.queue.length && s.queue[0].at <= s.time) spawn(s, s.queue.shift().type);
  if (!s.rushed && s.time >= s.rushAt) { s.rushed = true; s.events.push({ type: 'rush' }); }

  const tide = (s.night.tide ?? []).some(([from, to]) => s.time >= from && s.time < to);
  if (tide !== s.tide) { s.tide = tide; s.events.push({ type: tide ? 'tideIn' : 'tideOut' }); }
  s.water = clamp(s.water + (tide ? 1 : -1) * dt * 0.4, 0, RULES.tideRows);

  const burning = patients(s).filter((z) => z.type === 'sunburnt');
  for (const herb of [...s.cells]) {
    if (!herb || cellAt(s, herb.c, herb.r) !== herb) continue;
    herb.dry = !flooded(s, herb.r) && burning.some((z) => Math.abs(z.x - herb.c) <= 1 && Math.abs(z.y - herb.r - 0.5) < 1.6);
    if (flooded(s, herb.r) && (herb.health -= RULES.salt * dt) <= 0) { trample(s, herb); continue; }
    work(s, herb, dt);
  }

  for (const p of s.petals) {
    p.y -= RULES.petalSpeed * dt;
    const cone = s.cones.find((k) => k.c === p.c && Math.abs(k.r + 0.5 - p.y) < 0.2);
    if (cone) {
      p.gone = true;
      if ((cone.health -= p.dose) <= 0) tapCone(s, cone); else s.events.push({ type: 'bonk', c: cone.c, r: cone.r });
      continue;
    }
    const hit = treatable(s).filter((z) => inCol(z, p.c) && Math.abs(z.y - p.y) < 0.25).sort((a, b) => b.y - a.y)[0];
    if (hit) { treat(s, hit, p.dose); p.gone = true; } else if (p.y < -1) p.gone = true;
  }
  s.petals = s.petals.filter((p) => !p.gone);

  for (const l of s.lemons) {
    l.t += dt;
    if (l.t < l.flight) continue;
    l.gone = true;
    s.events.push({ type: 'splat', x: l.x, y: l.y });
    splash(s, l.x, l.y, HERBS.hurtle.splash, l.dose);
  }
  s.lemons = s.lemons.filter((l) => !l.gone);

  for (const z of s.folk) {
    if (z.kind === 'customer') leaveShopping(s, z, dt); else walk(s, z, dt);
    if (s.phase !== 'night') return;
  }
  s.folk = s.folk.filter((z) => !z.gone);
  for (const b of s.birds) perch(s, b, dt);
  s.birds = s.birds.filter((b) => b.state !== 'away' || b.t < 1.5);

  if (!s.queue.length && !s.folk.length) {
    s.phase = 'won';
    s.birds = [];
    s.events.push({ type: 'dawn', clean: s.palings === s.maxPalings });
  }
}

/** Maximum Daily Dose: cures everybody in the garden and out on the mud, hard
 *  hats and all, and takes 40% of the committee's doses. Cones and birds go too. */
export function legend(s) {
  if (s.phase !== 'night') return false;
  s.events.push({ type: 'legend' });
  for (const z of patients(s)) treat(s, z, ZOMBIES[z.type].boss ? Math.ceil(z.maxDoses * 0.4) : z.doses, { hats: true });
  for (const b of s.birds) if (b.state !== 'away') leave(s, b);
  s.cones = [];
  return true;
}
