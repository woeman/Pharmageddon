// A season of Locum League: the queue at the door, the couch, handovers, prizes
// and the twelve nights. No drawing. A run is plain data, so it can be saved.
import { W, H, HOME, RULES, HABITS, LOCUMS, NIGHTS, GRADES, PRIZES, TRACKS, SEATS, LAST_NIGHT, wristbands } from './config.js';
import { heat, openDoors, seeded, countHabits } from './sim.js';

export const RIVALS = ['bulk', 'wellness', 'heritage', 'app', 'night', 'franchise'];
const shuffle = (list, rng) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function startSeason({ seed = Math.floor(Math.random() * 2 ** 31), grade = 0, cloakroom = {}, tilly = false, braces = 0 } = {}) {
  const rng = seeded(seed);
  const run = {
    seed, grade, night: 1, tokens: RULES.tokens + 2 * (cloakroom.float ?? 0), licence: RULES.licence + braces, fullLicence: RULES.licence + braces,
    units: [{ who: 'hero', hero: true, medicine: 'pestle', habits: [], level: 1, x: 2, y: HOME }],
    seats: SEATS + (cloakroom.couch ?? 0), line: 5 + (cloakroom.queue ?? 0), mortar: cloakroom.mortar ?? 0, tilly,
    queue: [], prizes: [], offer: null, till: 0, cures: 0, derbies: 0, hired: 0,
    tracks: [...shuffle(Object.keys(TRACKS), rng), ...shuffle(Object.keys(TRACKS), rng)], rivals: shuffle(RIVALS, rng), over: false, won: false,
  };
  run.seed = rng.state;
  fillQueue(run);
  return run;
}
/** Random numbers that carry on from where the save left off. */
function dice(run, use) { const rng = seeded(run.seed); const out = use(rng); run.seed = rng.state; return out; }

export const floorOf = (run) => run.units.filter((u) => u.seat === undefined);
export const couchOf = (run) => run.units.filter((u) => u.seat !== undefined);
export const bands = (run) => wristbands(run.night) + (run.prizes.includes('wristband') ? 1 : 0);
export const locumsOn = (run) => floorOf(run).filter((u) => !u.hero).length;
export const trackOf = (run) => run.tracks[(run.night - 1) % run.tracks.length];
export function nightOf(run) {
  if (run.night <= LAST_NIGHT) return NIGHTS[run.night - 1];
  const pool = NIGHTS.slice(5); // after hours: the hard ones, round and round
  return pool[(run.night - LAST_NIGHT - 1) % pool.length];
}
export const rivalOf = (run) => run.rivals[Math.floor((run.night - 1) / 4) % run.rivals.length];
export const toughness = (run) => GRADES[run.grade].tough * (1 + RULES.crowdGrowth[0] * (run.night - 1) + RULES.crowdGrowth[1] * (run.night - 1) ** 2);
export const income = (run) => RULES.income + Math.floor((run.night - 1) / RULES.incomeEvery) + (run.prizes.includes('tab') ? 2 : 0);

function fillQueue(run) {
  dice(run, (rng) => {
    const busy = new Set([...run.units.map((u) => u.who), ...run.queue]);
    const free = shuffle(Object.keys(LOCUMS).filter((id) => !busy.has(id) && (!LOCUMS[id].intern || run.tilly)), rng);
    while (run.queue.length < run.line && free.length) run.queue.push(free.pop());
  });
}

const freeSeat = (run) => { const used = new Set(couchOf(run).map((u) => u.seat)); for (let i = 0; i < run.seats; i++) if (!used.has(i)) return i; return -1; };
const at = (run, x, y) => floorOf(run).find((u) => u.x === x && u.y === y);
export const isHome = (x, y) => x >= 0 && x < W && y >= HOME && y < H;

/** Hire whoever is at place `i` in the queue. Goes to the tile given, or the couch, or any free tile. */
export function hire(run, i, spot = null) {
  const who = run.queue[i], price = RULES.prices[i];
  if (!who || run.tokens < price) return null;
  const unit = { who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1 };
  const room = locumsOn(run) < bands(run);
  if (spot?.seat !== undefined) { if (couchOf(run).some((u) => u.seat === spot.seat)) return null; unit.seat = spot.seat; } else if (spot) { if (!room || !isHome(spot.x, spot.y) || at(run, spot.x, spot.y)) return null; unit.x = spot.x; unit.y = spot.y; } else {
    const place = room ? bestSpot(run, unit) : null, seat = freeSeat(run);
    if (place) Object.assign(unit, place); else if (seat >= 0) unit.seat = seat; else return null;
  }
  run.tokens -= price; run.hired++;
  run.queue.splice(i, 1);
  run.units.push(unit);
  fillQueue(run);
  return unit;
}
/** Hire someone straight into a handover, so a full couch never blocks one. */
export function hireInto(run, i, to) {
  const who = run.queue[i], price = RULES.prices[i];
  if (!who || run.tokens < price || !canHandOver({ who }, to)) return false;
  const from = { who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1 };
  run.tokens -= price; run.hired++;
  run.queue.splice(i, 1);
  learn(run, from, to);
  fillQueue(run);
  return true;
}
/** Send the front of the queue home, so everyone behind gets cheaper. */
export function waveOn(run) {
  if (run.tokens < RULES.wave || !run.queue.length) return false;
  run.tokens -= RULES.wave;
  const gone = run.queue.shift();
  fillQueue(run);
  // Whoever was waved on doesn't walk straight round to the back.
  if (run.queue.at(-1) === gone) run.queue.pop(), fillQueue(run);
  return true;
}

/** The brightest free tile, close up for short reaches and further back for long ones. */
export function bestSpot(run, unit) {
  const front = unit.medicine === 'rigormortisnt' ? 3 : unit.medicine === 'grrrglex' ? 1.5 : 0;
  let best = null, top = -Infinity;
  for (let y = HOME; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(run, x, y)) continue;
    const score = heat(trackOf(run), x, y, run.prizes) - front * (y - HOME) - Math.abs(x - 2.5) * 0.2 - (front ? 0 : (H - 1 - y) * 0.35);
    if (score > top) { top = score; best = { x, y }; }
  }
  return best;
}

/** Move someone to a tile or a seat. Swaps with whoever is there. */
export function move(run, unit, spot) {
  const other = spot.seat !== undefined ? couchOf(run).find((u) => u.seat === spot.seat) : at(run, spot.x, spot.y);
  if (other === unit) return false;
  if (spot.seat !== undefined && (unit.hero || spot.seat >= run.seats)) return false;
  if (spot.seat === undefined && !isHome(spot.x, spot.y)) return false;
  if (other?.hero && unit.seat !== undefined) return false; // he doesn't sit
  if (spot.seat === undefined && unit.seat !== undefined && !other && locumsOn(run) >= bands(run)) return false;
  const from = { x: unit.x, y: unit.y, seat: unit.seat }, put = (u, p) => { delete u.seat; delete u.x; delete u.y; if (p.seat !== undefined) u.seat = p.seat; else { u.x = p.x; u.y = p.y; } };
  put(unit, spot);
  if (other) put(other, from);
  return true;
}

export const canHandOver = (from, to) => from !== to && !from.hero && !to.hero && to.level < RULES.levels;
/** What someone would become if another locum handed over to them. */
export const afterHandOver = (from, to) => ({ ...to, level: Math.min(RULES.levels, to.level + (from.level ?? 1)), habits: [...new Set([...to.habits, ...(from.habits ?? [LOCUMS[from.who].habit])])] });
function learn(run, from, to) { Object.assign(to, afterHandOver(from, to)); if (run.prizes.includes('laminator')) run.tokens++; }
/** One locum gives another their notes and goes home. The other keeps their own
 *  medicine, goes up a level and picks up the habit. */
export function handOver(run, from, to) {
  if (!canHandOver(from, to)) return false;
  run.units.splice(run.units.indexOf(from), 1);
  learn(run, from, to);
  return true;
}
/** A good reference, and a token for every level. */
export function sendHome(run, unit) {
  if (unit.hero) return false;
  run.units.splice(run.units.indexOf(unit), 1);
  run.tokens += unit.level;
  return true;
}

/** The rival's team, about as good as a sensible player's by that night. */
export function draftRival(run) {
  const rng = seeded(run.night * 7919 + run.tracks.length + RIVALS.indexOf(rivalOf(run)) * 31), size = Math.min(8, wristbands(run.night) + 1);
  const habits = shuffle(['caffeine', 'scholar', 'union', 'dancer', 'owl'], rng).slice(0, 2);
  const pool = shuffle(Object.keys(LOCUMS).filter((id) => !LOCUMS[id].intern), rng).sort((a, b) => habits.includes(LOCUMS[b].habit) - habits.includes(LOCUMS[a].habit));
  const team = pool.slice(0, size).map((who) => ({ who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1 }));
  let spare = Math.round((run.night - 2) * 1.05 * GRADES[run.grade].tough);
  for (let i = 0; spare > 0 && i < 40; i++) { const u = team[Math.floor(rng() * team.length)]; if (u.level < RULES.levels) { u.level++; spare--; const h = habits[i % 2]; if (!u.habits.includes(h) && u.habits.length < 3) u.habits.push(h); } }
  const track = trackOf(run), spots = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < W; x++) spots.push({ x, y, h: heat(track, x, y) + rng() });
  for (const u of [...team].sort((a, b) => (a.medicine === 'rigormortisnt' ? -1 : 0) - (b.medicine === 'rigormortisnt' ? -1 : 0))) {
    const close = u.medicine === 'rigormortisnt' || u.medicine === 'grrrglex';
    spots.sort((a, b) => b.h + (close ? b.y * 3 : -b.y * 0.3) - a.h - (close ? a.y * 3 : -a.y * 0.3));
    const s = spots.shift(); u.x = s.x; u.y = s.y;
  }
  return team;
}

/** Tonight, ready for sim.js. */
export function tonight(run, charge = 0) {
  const n = nightOf(run);
  // Tilly only needs rescuing once.
  const crowd = run.tilly ? n.crowd.replace('intern1 ', '') : n.crowd;
  return openDoors({ ours: floorOf(run).map((u) => ({ ...u, habits: [...u.habits] })), rivals: n.derby ? draftRival(run) : [], crowd, over: n.over, track: trackOf(run), tough: toughness(run), prizes: run.prizes, mortar: run.mortar, charge, seed: run.seed ^ (run.night * 2654435761) });
}

/** Put a finished night in the books. Returns what the player earned. */
export function settle(run, result) {
  const n = nightOf(run), hustle = countHabits(floorOf(run)).hustle?.step ?? 0;
  run.licence = Math.max(0, run.licence - result.lost);
  run.cures += result.us; run.till += RULES.pay * (result.took + (result.won ? 10 : 0) + (n.derby && result.won ? 30 : 0));
  if (n.derby && result.won) run.derbies++;
  if (result.joined) run.tilly = true;
  const earned = { pay: income(run), clean: result.clean ? RULES.cleanTip : 0, hustle: hustle ? HABITS.hustle.at[hustle - 1] : 0 };
  run.tokens += earned.pay + earned.clean + earned.hustle;
  run.offer = null;
  if (run.licence <= 0) { run.over = true; return earned; }
  if (run.night === LAST_NIGHT && result.boss) { run.won = true; run.till += RULES.pay * 150 * (run.grade + 1); }
  if (n.derby) dice(run, (rng) => { run.offer = shuffle(Object.keys(PRIZES).filter((p) => !run.prizes.includes(p)), rng).slice(0, result.won ? 3 : 2); if (!run.offer.length) run.offer = null; });
  // The Headliner keeps doing encores until somebody cures him.
  if (run.night !== LAST_NIGHT || run.won) run.night++;
  // The front of the queue gives up and goes for a kebab.
  run.queue.shift();
  fillQueue(run);
  return earned;
}
/** What the season has taken since this was last asked, for the business. The
 *  season itself carries on, so leaving in the middle of one still pays. */
export function cashUp(run) {
  if (!run.cures) return null; // nobody cured, nothing owed
  const had = run.banked ?? {}, since = (key) => Math.max(0, run[key] - (Number.isFinite(had[key]) ? had[key] : 0));
  const due = { cash: since('till'), cures: since('cures') };
  run.banked = { till: run.till, cures: run.cures };
  return due;
}
export function takePrize(run, id) { if (!run.offer?.includes(id)) return false; run.prizes.push(id); run.offer = null; return true; }

/** A bin chicken after the takings: shoo it for a token, or it takes one. */
export const birdLeft = (run, shooed) => (shooed ? 1 : run.tokens > 0 ? -1 : 0);
