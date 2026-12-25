// Plays Steep Dose with pretend players and prints how each shift goes.
// npm run balance:tower             every shift
// npm run balance:tower 30 t6       30 games of one shift
import { createHill, step, place, upgrade, upgrades, sendLot, sendHero, slam, tapCone, tapBird, zombies, specs, height, priceOf } from '../src/modes/tower/sim.js';
import { SHIFTS, GEAR, RULES, closure } from '../src/modes/tower/config.js';
import { streetFor } from '../src/modes/tower/street.js';
import { seeded } from './balance.js';
export { seeded };

// think: seconds between decisions. wits: how often the best choice is seen.
// early: how readily the next lot is called up. hero: whether he gets moved.
export const PLAYERS = {
  idle: null,
  sleepy: { think: 4, wits: 0.3, early: 0, hero: 0.1 },
  casual: { think: 2.2, wits: 0.6, early: 0.02, hero: 0.4 },
  keen: { think: 1, wits: 0.95, early: 0.08, hero: 0.9 },
};
export const gearBy = (i) => SHIFTS.slice(0, i + 1).map((x) => x.gear).filter(Boolean);

const cover = {};
/** How much road a kind of gear can reach from a yard. */
function reaches(s, yard, kind) {
  const key = `${s.street.id}/${yard.i}/${kind}`;
  if (cover[key] === undefined) {
    const r = specs(kind).reach * (1 + RULES.outlook * height(yard.y));
    let n = 0;
    for (const route of s.street.routes) for (const p of route.path) if (Math.hypot(p[0] - yard.x, p[1] - yard.y) < r && p[1] < 14) n += 0.1 / s.street.routes.length;
    cover[key] = n;
  }
  return cover[key];
}

function decide(s, who, rng) {
  const coned = s.yards.find((y) => y.gear?.coned); if (coned && rng() < who.wits) { tapCone(s, coned.i); return; }
  const bird = s.birds.find((b) => b.state === 'perched'); if (bird && rng() < who.wits) { tapBird(s, bird); return; }
  const near = zombies(s).filter((z) => Math.hypot(z.x - s.hero.x, z.y - s.hero.y) < RULES.slam.reach).length;
  if (s.charge >= 1 && near >= 3) { slam(s); return; }
  if (rng() < who.hero) {
    const front = zombies(s).sort((a, b) => a.y - b.y)[0];
    if (front && Math.hypot(front.x - s.hero.x, front.y - s.hero.y) > s.hero.reach) { sendHero(s, front.x, front.y - 0.8); }
  }
  const placed = s.yards.filter((y) => y.gear), options = [];
  for (const kind of s.gear) for (const y of s.yards) {
    if (y.gear || s.favours < priceOf(kind)) continue;
    const w = specs(kind), road = reaches(s, y, kind), same = placed.filter((o) => o.gear.kind === kind).length;
    let worth;
    if (kind === 'pool') worth = placed.length > 2 && same < 2 ? road * 0.9 : 0;
    else if (kind === 'tank') worth = same < 2 ? placed.filter((o) => Math.hypot(o.x - y.x, o.y - y.y) < 2.4).length * 1.1 : 0;
    else if (kind === 'bins') worth = same < 2 && placed.length > 2 ? road * 0.9 : 0;
    else worth = (road * w.dose * (w.all ? 1.7 : w.splash ? 1.8 : 1)) / w.every * (1 + RULES.pressure * (1 - height(y.y)));
    if (worth) options.push({ score: worth / w.cost, run: () => place(s, y.i, kind) });
  }
  for (const y of placed) for (const u of upgrades(y.gear)) {
    if (s.favours < u.cost) continue;
    const w = specs(y.gear.kind, y.gear.level, y.gear.fork);
    const base = w.dose && w.every ? (reaches(s, y, y.gear.kind) * w.dose * (w.all ? 1.7 : w.splash ? 1.8 : 1)) / w.every : 3;
    options.push({ score: (base * 0.8) / u.cost, run: () => upgrade(s, y.i, u.fork) });
  }
  if (options.length) {
    options.sort((a, b) => b.score - a.score);
    (rng() < who.wits ? options[0] : options[Math.floor(rng() * options.length)]).run();
    return;
  }
  if (s.rest !== Infinity && rng() < who.early * (zombies(s).length ? 1 : 6)) sendLot(s);
}

export function play(name, shift, seed, options = {}) {
  const who = PLAYERS[name], rng = seeded(seed), s = createHill(shift, { rng, ...options });
  s.sofar = [];
  // A bit of time to look around, spend the first favours, then start.
  let think = 0;
  if (who) for (let i = 0; i < 4; i++) decide(s, who, rng);
  sendLot(s);
  while (s.phase === 'hill' && s.time < 1500) {
    step(s, 1 / 20);
    s.events.length = 0;
    if (who && (think -= 1 / 20) <= 0) { think = who.think; decide(s, who, rng); }
  }
  return s;
}

if (process.argv[1]?.endsWith('tower.js')) {
  const games = Number(process.argv[2]) || 12, only = process.argv[3];
  const list = [...SHIFTS.map((shift, i) => ({ shift, options: { gear: gearBy(i), noor: i > 4 } })), ...['stilt', 'drop'].map((id) => ({ shift: { ...closure(id), id: `c-${id}` }, options: { noor: true } }))];
  for (const { shift, options } of list.filter((o) => !only || o.shift.id === only)) {
    const cells = Object.keys(PLAYERS).map((name) => {
      const n = name === 'idle' ? 1 : games;
      let won = 0, clean = 0, stilts = 0, till = 0, time = 0, lots = 0, ran = 0;
      for (let k = 0; k < n; k++) { const s = play(name, shift, k * 131 + 7, options); won += s.phase === 'won'; clean += s.stilts === s.maxStilts; stilts += s.stilts; till += s.till; time += s.time; lots += s.lot; ran += s.ran; }
      return `${name} ${String(Math.round((won / n) * 100)).padStart(3)}% ${(stilts / n).toFixed(1)}st ${Math.round(time / n)}s $${Math.round(till / n)}${shift.endless ? ` ${(lots / n).toFixed(1)} lots` : ''}`.padEnd(31);
    });
    console.log(`${shift.id.padEnd(8)}${cells.join('| ')}`);
  }
}
if (process.argv[2] === 'streets') for (const id of ['stilt', 'gutter', 'mower', 'park', 'drop']) console.log(id, streetFor(id).routes.map((r) => r.length.toFixed(1)), Object.keys(GEAR).length);
