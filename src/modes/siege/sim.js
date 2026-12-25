// Siege defence rules. No drawing, no browser: the page and the tests both
// drive it through startShift, step, tapZombie, tapCustomer, miss and slam.
//
// The street runs from y = 0 (far end) to y = 1 (the counter); x is -1 to 1.
// Things worth showing are pushed to `events`; the page drains them each frame.

import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { RULES, SHIFTS, UPGRADES, shiftPlan } from './config.js';

export function createSiege({ rng = Math.random, perks = {} } = {}) {
  return {
    rng, phase: 'ready', shift: 0, time: 0, nextId: 1,
    folk: [], queue: [], events: [],
    shelves: RULES.shelves, till: 0, takings: 0, cures: 0, raids: 0,
    combo: 0, bestCombo: 0, charge: perks.charge ?? 0,
    braces: perks.braces ?? 0, // raids the shelf braces will still stop
    interns: [], // seconds until each one's next dose
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])),
  };
}

export function startShift(s) {
  s.shift += 1;
  s.phase = 'shift';
  s.time = 0;
  const plan = shiftPlan(s.shift);
  const queue = [];
  for (const [type, count] of Object.entries(plan.send)) {
    for (let i = 0; i < count; i++) {
      // Spread each type evenly with some jitter; bosses and interns come midway.
      const special = ZOMBIES[type].boss || ZOMBIES[type].joins;
      const at = special ? 0.35 + (i * 0.4) / count : (i + s.rng() * 0.8) / count;
      queue.push({ type, at: at * plan.over });
    }
  }
  s.queue = queue.sort((a, b) => a.at - b.at);
  s.events.push({ type: 'shift', shift: s.shift, title: plan.title });
}

function spawn(s, type) {
  const z = makeZombie(type, s.nextId++, s.rng);
  z.x = z.homeX = ZOMBIES[type].boss ? (s.rng() - 0.5) * 0.6 : s.rng() * 1.7 - 0.85;
  z.y = 0;
  const { pace, tough } = shiftPlan(s.shift);
  z.speed *= pace;
  z.doses = z.maxDoses = Math.round(z.doses * tough);
  s.folk.push(z);
  if (ZOMBIES[type].boss) s.events.push({ type: 'boss', z });
}

export function step(s, dt) {
  if (s.phase !== 'shift') return;
  s.time += dt;
  while (s.queue.length && s.queue[0].at <= s.time) spawn(s, s.queue.shift().type);

  for (const p of s.folk) {
    if (p.gone) continue;
    if (p.kind === 'customer') {
      p.y += RULES.customerSpeed * dt;
      p.x += (0 - p.x) * dt * 0.9;
      if (p.y >= 1) serve(s, p);
    } else {
      p.y += p.speed * dt;
      const weave = ZOMBIES[p.type].weave;
      if (weave) p.x = Math.max(-0.95, Math.min(0.95, p.homeX + Math.sin(s.time * 2.4 + p.phase) * weave));
      if (p.y >= 1) raid(s, p);
    }
    if (s.phase === 'closed') return;
  }
  s.folk = s.folk.filter((p) => !p.gone);

  const every = RULES.internEvery / (1 + s.upgrades.training * 0.5);
  s.interns.forEach((wait, i) => {
    s.interns[i] = wait - dt;
    if (s.interns[i] > 0) return;
    const target = nearest(s);
    if (!target) { s.interns[i] = 0; return; }
    s.interns[i] += every;
    s.events.push({ type: 'internDose', z: target, intern: i });
    give(s, target, 1);
  });

  if (!s.queue.length && !s.folk.length) {
    s.phase = s.shift === SHIFTS.length ? 'won' : 'shop';
    s.events.push({ type: 'shiftEnd' });
  }
}

const zombies = (s) => s.folk.filter((p) => p.kind === 'zombie' && !p.gone);
const nearest = (s) => zombies(s).reduce((a, b) => (!a || b.y > a.y ? b : a), null);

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
  const { steals } = ZOMBIES[z.type];
  if (steals) {
    const amount = Math.min(s.till, steals);
    s.till -= amount;
    s.events.push({ type: 'stolen', z, amount });
    return;
  }
  if (s.braces > 0) {
    s.braces -= 1;
    s.events.push({ type: 'braced', z });
    return;
  }
  s.raids += 1;
  s.combo = 0;
  s.shelves = Math.max(0, s.shelves - ZOMBIES[z.type].damage);
  s.events.push({ type: 'raid', z });
  if (s.shelves === 0) {
    s.phase = 'closed';
    s.events.push({ type: 'closed' });
  }
}

function give(s, z, amount) {
  if (!dose(z, amount)) return;
  if (z.kind === 'shooed') {
    z.gone = true;
    s.events.push({ type: 'shoo', z });
    return;
  }
  s.cures += 1;
  s.combo += 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  s.charge = Math.min(1, s.charge + (1 + s.upgrades.pestle * 0.3) / RULES.slamCharge);
  const early = z.y < RULES.earlyLine;
  z.pays = saleValue({ spend: ZOMBIES[z.type].spend, combo: s.combo, early, loyalty: s.upgrades.loyalty });
  s.events.push({ type: 'cure', z, early });
}

const byId = (s, id, kind) => s.folk.find((p) => p.id === id && p.kind === kind && !p.gone);

/** The player tapped a zombie. */
export function tapZombie(s, id) {
  const z = byId(s, id, 'zombie');
  if (s.phase !== 'shift' || !z) return false;
  s.events.push({ type: 'dose', z });
  if (s.upgrades.splash) {
    const gap = (o) => Math.hypot((o.x - z.x) * 0.6, o.y - z.y);
    zombies(s)
      .filter((o) => o !== z && gap(o) < RULES.splashRadius)
      .sort((a, b) => gap(a) - gap(b))
      .slice(0, s.upgrades.splash * RULES.splashTargets)
      .forEach((o) => give(s, o, 1));
  }
  give(s, z, 1 + s.upgrades.strength);
  return true;
}

/** The player tapped a cured customer: sell them something extra, once. */
export function tapCustomer(s, id) {
  const c = byId(s, id, 'customer');
  if (s.phase !== 'shift' || !c || c.upsold || ZOMBIES[c.type].joins) return false;
  c.upsold = true;
  const extra = saleValue({ spend: RULES.upsell, combo: s.combo, loyalty: s.upgrades.loyalty });
  c.pays += extra;
  s.events.push({ type: 'upsell', z: c, amount: extra });
  return true;
}

/** The player tapped nothing. Wild tapping costs the streak. */
export function miss(s) {
  if (s.phase !== 'shift') return;
  if (s.combo >= 5) s.events.push({ type: 'comboLost' });
  s.combo = 0;
}

/** The giant golden pestle: doses and shoves back the whole street. */
export function slam(s) {
  if (s.phase !== 'shift' || s.charge < 1) return false;
  s.charge = 0;
  s.events.push({ type: 'slam' });
  for (const z of zombies(s)) {
    z.y = Math.max(0, z.y - RULES.slamKnockback);
    give(s, z, RULES.slamDoses + s.upgrades.pestle);
  }
  return true;
}

export function upgradeCost(s, key) {
  const u = UPGRADES[key];
  return Math.round((u.cost * u.grow ** s.upgrades[key]) / 5) * 5;
}

/** Why an upgrade can't be bought right now, or null if it can. */
export function upgradeBlock(s, key) {
  const u = UPGRADES[key];
  if (u.needsIntern && !s.interns.length) return 'No interns yet';
  if (key === 'restock' && s.shelves >= RULES.shelves) return 'Shelves are full';
  if (s.upgrades[key] >= u.max) return 'Maxed out';
  if (s.till < upgradeCost(s, key)) return 'Not enough cash';
  return null;
}

export function buyUpgrade(s, key) {
  if (upgradeBlock(s, key)) return false;
  s.till -= upgradeCost(s, key);
  s.upgrades[key] += 1;
  if (key === 'restock') s.shelves += 1;
  return true;
}

/** Maximum Daily Dose: cures everybody on the street, and takes 40% of a
 *  boss's doses. */
export function legend(s) {
  if (s.phase !== 'shift') return false;
  s.events.push({ type: 'legend' });
  for (const z of zombies(s)) give(s, z, ZOMBIES[z.type].boss ? Math.ceil(z.maxDoses * 0.4) : z.doses);
  return true;
}
