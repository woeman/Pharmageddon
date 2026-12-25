// The rules of Bitter Pill, with no drawing. Everything happens in whole moves.
//
// swipe() and pestle() change the game at once and return a list of beats, in
// order, for the view to act out:
//   swap   { a, b }                two pieces trade places
//   no     { a, dir }              nothing lined up, so nothing moved
//   clear  { gone, made, lines, bursts, sugar, chain, given, cured, loose }
//   roll   { lean, moves, fresh }  the gaps fill in the direction of the lean
//   out    { bottles }             VivaGlug leaves by the front door
//   climb  { inside, came, cones, thrown, drank }
//   jumble { cells }               no moves were left, so the shelf resettled
//   won, lost
// Each beat also has `now`: the people and the numbers once it is over.
import { ZOMBIES } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { FOLK, MEDS, RULES } from './config.js';

export const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const any = (list, rng) => list[Math.floor(rng() * list.length)];

export function createShop(shift, { rng = Math.random, stock = {}, perks = {}, fergus = false } = {}) {
  const rows = shift.shape.length, cols = shift.shape[0].length;
  const hinges = RULES.hinges + (stock.hinge ?? 0);
  const g = {
    cols, rows, rng, fergus,
    open: shift.shape.join('').split('').map((k) => k === '#'),
    cells: Array(cols * rows).fill(null),
    meds: MEDS.slice(0, shift.meds),
    lean: 'down', turn: 0, nextId: 1,
    folk: [], queue: [], total: shift.send.length,
    hinges, maxHinges: hinges, braces: perks.braces ?? 0,
    charge: Math.min(1, perks.charge ?? 0),
    pills: RULES.pestlePills * (1 - 0.2 * (stock.pocket ?? 0)),
    bowlBack: RULES.bowlBack + (stock.wax ?? 0),
    till: 0, cures: 0, combo: 0, bestCombo: 0, bestChain: 0, bowled: 0, hired: false,
    phase: 'open',
  };
  g.queue = shift.send.map(([type, gap]) => ({ type, gap }));
  fillShelf(g);
  const plain = shuffled(g.cells.flatMap((p, i) => (p ? [i] : [])), rng);
  // Not in the doorway column, or the first lean would do the work.
  const deep = plain.filter((i) => i % cols > 1);
  for (let n = 0; n < (shift.bottles ?? 0); n++) g.cells[deep.pop()] = piece(g, 'bottle');
  for (let n = 0; n < (shift.cones ?? 0); n++) g.cells[deep.pop()] = piece(g, 'cone');
  for (let n = 0; n < (stock.jar ?? 0); n++) g.cells[deep.pop()].power = 'fizz';
  while (!moves(g).length) resettle(g);
  arrive(g);
  return g;
}

// ---- The shelf -------------------------------------------------------------
function piece(g, kind, med = null, power = null) { return { id: g.nextId++, kind, med, power }; }
const pill = (g) => piece(g, 'pill', any(g.meds, g.rng));
function shuffled(list, rng) {
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

function fillShelf(g) {
  for (let i = 0; i < g.cells.length; i++) {
    if (!g.open[i]) continue;
    do g.cells[i] = pill(g); while (runs(g, [i]).length);
  }
}

/** Mix up what is on the shelf, with nothing already lined up and a move to make. */
function resettle(g) {
  const spots = g.cells.flatMap((p, i) => (p ? [i] : [])), pieces = spots.map((i) => g.cells[i]);
  for (let tries = 0; tries < 400; tries++) {
    shuffled(pieces, g.rng);
    spots.forEach((i, k) => { g.cells[i] = pieces[k]; });
    if (!runs(g).length && moves(g).length) return;
  }
  // A shelf that can't be sorted out gets fresh pills instead.
  for (const i of spots) if (g.cells[i].kind === 'pill') g.cells[i] = null;
  for (const i of spots) if (!g.cells[i]) do g.cells[i] = pill(g); while (runs(g, [i]).length);
}

/** The cell next door, or -1 at the edge or a gap in the shelf. */
export function beside(g, i, way) {
  const [dx, dy] = WAYS[way], x = (i % g.cols) + dx, y = Math.floor(i / g.cols) + dy;
  if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) return -1;
  const j = y * g.cols + x;
  return g.open[j] ? j : -1;
}

const wild = (p) => p?.kind === 'pill' && p.power === 'sugar';
const counts = (p, med) => p?.kind === 'pill' && (p.med === med || p.power === 'sugar');

/** Every line of three or more of one medicine. Sugar pills go with anything.
 *  `near` looks only at the rows and columns through those cells. */
function runs(g, near = null) {
  const found = [];
  const scan = (line, axis) => {
    for (const med of g.meds) {
      let from = 0;
      for (let k = 0; k <= line.length; k++) {
        if (k < line.length && counts(g.cells[line[k]], med)) continue;
        const cells = line.slice(from, k);
        if (cells.length >= 3 && cells.some((i) => !wild(g.cells[i]))) found.push({ med, axis, cells });
        from = k + 1;
      }
    }
  };
  for (let y = 0; y < g.rows; y++) if (!near || near.some((i) => Math.floor(i / g.cols) === y)) scan(Array.from({ length: g.cols }, (_, x) => y * g.cols + x), 'x');
  for (let x = 0; x < g.cols; x++) if (!near || near.some((i) => i % g.cols === x)) scan(Array.from({ length: g.rows }, (_, y) => y * g.cols + x), 'y');
  return found;
}

/** Lines that touch and share a medicine make one group, and earn one strong pill at most. */
function groups(g, near = null) {
  const out = [];
  for (const run of runs(g, near)) {
    const joined = out.filter((o) => o.med === run.med && run.cells.some((i) => o.cells.has(i)));
    const into = { med: run.med, cells: new Set(run.cells), longest: run.cells.length, axes: new Set([run.axis]) };
    for (const o of joined) {
      o.cells.forEach((i) => into.cells.add(i)); o.axes.forEach((a) => into.axes.add(a));
      into.longest = Math.max(into.longest, o.longest);
      out.splice(out.indexOf(o), 1);
    }
    out.push(into);
  }
  for (const o of out) o.makes = o.longest >= 5 ? 'sugar' : o.axes.size > 1 ? 'splash' : o.longest === 4 ? 'fizz' : null;
  return out;
}

function trade(g, a, b) { [g.cells[a], g.cells[b]] = [g.cells[b], g.cells[a]]; }
const strong = (p) => p?.power === 'fizz' || p?.power === 'splash';

/** What a swipe would do: null if nothing, or a guess at how useful it is. */
export function judge(g, a, way) {
  const p = g.cells[a], b = beside(g, a, way);
  if (!p || p.kind === 'cone') return null;
  if (b < 0) return p.kind === 'bottle' && way === 'left' ? { score: 6 } : null;
  if (g.cells[b].kind === 'cone') return null;
  const want = {};
  for (const z of g.folk) for (const n of wanted(z)) {
    // Whoever is closest to the door, or holding everyone else up, comes first.
    const rush = 0.6 + (1.6 * z.pos) / RULES.steps + (FOLK[z.type].hurries ? 0.8 : 0);
    want[n.med] = Math.max(want[n.med] ?? 0, rush);
  }
  const worth = (i) => { const q = g.cells[i]; return q?.kind === 'pill' ? 0.3 + (want[q.med] ?? 0) : q?.kind === 'cone' ? 1 : 0; };
  if (strong(p)) {
    trade(g, a, b);
    const score = reach(g, b, p.power, way).reduce((s, i) => s + worth(i), 0) - 3;
    trade(g, a, b);
    return { score };
  }
  trade(g, a, b);
  const made = groups(g, [a, b]);
  let score = 0;
  for (const o of made) { for (const i of o.cells) score += worth(i); if (o.makes) score += 2.5; }
  // Leaning left with a bottle to shift is worth something too.
  if (way === 'left') for (const o of made) for (const i of o.cells) for (let k = i + 1; k % g.cols; k++) if (g.cells[k]?.kind === 'bottle') { score += 0.8; break; }
  trade(g, a, b);
  return made.length ? { score } : null;
}

/** Every swipe that does something. */
export function moves(g) {
  const out = [];
  for (let i = 0; i < g.cells.length; i++) for (const way of Object.keys(WAYS)) {
    const j = g.cells[i] && judge(g, i, way);
    if (j) out.push({ a: i, way, score: j.score });
  }
  return out;
}

/** The cells a strong pill clears from where it stands. */
function reach(g, i, power, way) {
  const x0 = i % g.cols, y0 = Math.floor(i / g.cols), out = [];
  for (let k = 0; k < g.cells.length; k++) {
    if (!g.cells[k]) continue;
    const dx = Math.abs((k % g.cols) - x0), dy = Math.abs(Math.floor(k / g.cols) - y0);
    if (power === 'splash' ? dx + dy <= RULES.splashReach : WAYS[way][0] ? dy === 0 : dx === 0) out.push(k);
  }
  return out;
}

// ---- A move ----------------------------------------------------------------
function beat(g, type, extra = {}) {
  return {
    type, ...extra,
    now: {
      folk: g.folk.map((z) => ({ ...z, needs: z.needs.map((n) => ({ ...n })), soon: z.wait <= pace(g, z) })),
      hinges: g.hinges, braces: g.braces, till: g.till, charge: g.charge, combo: g.combo,
      left: g.queue.length + g.folk.length,
    },
  };
}

export function swipe(g, a, way) {
  if (g.phase !== 'open' || !g.cells[a]) return [];
  const p = g.cells[a], b = beside(g, a, way);
  if (!judge(g, a, way)) return [beat(g, 'no', { a, way })];
  const beats = [];
  g.lean = way;
  if (b < 0) { rollOut(g, beats); settle(g, beats); } else {
    trade(g, a, b);
    beats.push(beat(g, 'swap', { a, b, lean: way }));
    if (strong(p)) clear(g, beats, new Set([b]), [], 1);
  }
  cascade(g, beats, [b, a]);
  endTurn(g, beats);
  return beats;
}

/** Clear every pill of one medicine. It doesn't use up a move. */
export function pestle(g, i) {
  const med = g.cells[i]?.med;
  if (g.phase !== 'open' || g.charge < 1 || !med) return [];
  g.charge = 0;
  const beats = [beat(g, 'whack', { i, med })];
  clear(g, beats, new Set(g.cells.flatMap((p, k) => (p?.med === med ? [k] : []))), [], 1, true);
  cascade(g, beats, []);
  if (!finish(g, beats)) tidy(g, beats);
  return beats;
}

function cascade(g, beats, fresh) {
  // The pills are random, so a chain can't go on for ever, but don't bet on it.
  for (let chain = beats.some((b) => b.type === 'clear') ? 2 : 1; chain < 40; chain++) {
    const found = groups(g);
    if (!found.length) break;
    const all = new Set(found.flatMap((o) => [...o.cells]));
    const made = found.filter((o) => o.makes).map((o) => {
      const cells = [...o.cells].filter((i) => !g.cells[i].power);
      const at = fresh.find((i) => cells.includes(i)) ?? cells[Math.floor(cells.length / 2)];
      return { at, med: o.med, power: o.makes };
    }).filter((m) => m.at !== undefined);
    clear(g, beats, all, made, chain);
    g.bestChain = Math.max(g.bestChain, chain);
    fresh = [];
  }
}

function clear(g, beats, start, made, chain, whacked = false) {
  const hit = new Set(), lines = [], bursts = [], matched = new Set(start), todo = [...start];
  let sugar = 0;
  while (todo.length) {
    const i = todo.pop(), p = g.cells[i];
    if (hit.has(i) || !p || p.kind === 'bottle') continue;
    hit.add(i);
    if (p.kind === 'cone') continue;
    if (p.power === 'sugar') sugar++;
    if (strong(p)) {
      (p.power === 'fizz' ? lines : bursts).push({ i, id: p.id, way: g.lean });
      todo.push(...reach(g, i, p.power, g.lean));
    }
  }
  // Cones go when something beside them is matched.
  for (const i of matched) for (const way of Object.keys(WAYS)) { const j = beside(g, i, way); if (j >= 0 && g.cells[j]?.kind === 'cone') hit.add(j); }

  const doses = {}, gone = [];
  for (const i of hit) {
    const p = g.cells[i];
    gone.push({ i, ...p });
    if (p.kind === 'pill' && p.power !== 'sugar') doses[p.med] = (doses[p.med] ?? 0) + 1;
    g.cells[i] = null;
  }
  const born = made.map((m) => {
    const p = piece(g, 'pill', m.power === 'sugar' ? null : m.med, m.power);
    g.cells[m.at] = p;
    return { i: m.at, ...p };
  });
  const given = [], cured = [];
  let loose = 0;
  for (const [med, n] of Object.entries(doses)) loose += give(g, med, n, given);
  for (let k = 0; k < sugar * RULES.sugarDoses; k++) for (const z of [...g.folk]) { const need = wanted(z)[0]; if (need) give(g, need.med, 1, given, z); }
  for (const z of [...g.folk]) if (!wanted(z).length) cured.push(cure(g, z));
  g.till += Math.round(loose * RULES.loosePill);
  if (!whacked) g.charge = Math.min(1, g.charge + gone.length / g.pills);
  beats.push(beat(g, 'clear', { gone, made: born, lines, bursts, sugar, chain, given, cured, loose, med: Object.keys(doses)[0] }));
  settle(g, beats);
}

/** Pills roll the way the shop leans, new ones follow, and bottles may leave. */
function settle(g, beats) {
  for (;;) {
    const across = WAYS[g.lean][0] !== 0, sign = WAYS[g.lean][0] + WAYS[g.lean][1];
    const slid = [], fresh = [];
    for (let line = 0; line < (across ? g.rows : g.cols); line++) {
      // This line's cells, starting from the low end.
      const spots = Array.from({ length: across ? g.cols : g.rows }, (_, k) => (across ? line * g.cols + k : k * g.cols + line)).filter((i) => g.open[i]);
      if (sign > 0) spots.reverse();
      const kept = spots.flatMap((i) => (g.cells[i] ? [{ i, p: g.cells[i] }] : []));
      spots.forEach((to, k) => {
        if (kept[k]) { g.cells[to] = kept[k].p; if (kept[k].i !== to) slid.push({ id: kept[k].p.id, from: kept[k].i, to }); return; }
        const p = g.cells[to] = pill(g);
        fresh.push({ to, back: spots.length - kept.length, ...p });
      });
    }
    if (slid.length || fresh.length) beats.push(beat(g, 'roll', { lean: g.lean, moves: slid, fresh }));
    if (g.lean !== 'left' || !rollOut(g, beats)) return;
  }
}

/** Bottles that have reached the front door go out and bowl down the steps. */
function rollOut(g, beats) {
  const bottles = [];
  for (let y = 0; y < g.rows; y++) {
    const i = y * g.cols + g.open.slice(y * g.cols, (y + 1) * g.cols).indexOf(true);
    if (g.cells[i]?.kind === 'bottle') { bottles.push({ i, id: g.cells[i].id }); g.cells[i] = null; }
  }
  if (!bottles.length) return false;
  g.bowled += bottles.length;
  for (const _ of bottles) {
    let floor = 0; // from the bottom up, so nobody shares a step
    for (const z of [...g.folk].sort((a, b) => a.pos - b.pos)) {
      z.pos = Math.max(floor, z.pos - (z.type === 'founder' ? 1 : g.bowlBack));
      floor = z.pos + 1;
    }
  }
  beats.push(beat(g, 'out', { bottles }));
  return true;
}

// ---- The people on the steps -------------------------------------------------
/** What a zombie could take right now. */
export function wanted(z) {
  const left = z.needs.filter((n) => n.left > 0);
  return FOLK[z.type].anyOrder ? left : left.slice(0, 1);
}

/** Give doses to whoever is nearest the door and needs them. Returns what is left over. */
function give(g, med, n, given, only = null) {
  for (const z of only ? [only] : [...g.folk].sort((a, b) => b.pos - a.pos)) {
    for (let need; n > 0 && (need = wanted(z).find((w) => w.med === med));) {
      const took = Math.min(n, need.left);
      need.left -= took; n -= took;
      given.push({ id: z.id, med, n: took, next: need.left === 0 && wanted(z).length > 0 });
    }
  }
  return n;
}

function cure(g, z) {
  g.folk.splice(g.folk.indexOf(z), 1);
  g.cures++; g.combo++;
  g.bestCombo = Math.max(g.bestCombo, g.combo);
  const { spend } = ZOMBIES[z.type];
  const pays = Math.round(saleValue({ spend, combo: g.combo, early: z.pos < RULES.steps / 2 }) * (g.fergus ? RULES.fergusCut : 1));
  g.till += pays;
  if (FOLK[z.type].fergus) { g.hired = true; g.fergus = true; }
  return { id: z.id, type: z.type, pos: z.pos, pays };
}

/** How many moves' worth of climbing happens in one move. */
function pace(g, z) { return g.folk.some((o) => o !== z && FOLK[o.type].hurries) ? FOLK[z.type].every : 1; }

function join(g, type) {
  const kind = FOLK[type], pool = shuffled([...g.meds], g.rng);
  // Spread the medicines out, so two people rarely wait on the same one.
  const busy = (m) => g.folk.some((z) => wanted(z).some((n) => n.med === m));
  pool.sort((a, b) => busy(a) - busy(b));
  const z = {
    id: g.nextId++, type, pos: 0, wait: kind.every, turns: 0,
    needs: kind.needs.map((n, k) => ({ med: kind.likes ?? pool[k % pool.length], left: n, of: n })),
  };
  g.folk.push(z);
  return z;
}

/** Let the next one in line onto the steps, if it is time and there is room. */
function arrive(g) {
  const next = g.queue[0];
  if (!next) return null;
  next.gap--;
  if ((next.gap > 0 && g.folk.length) || g.folk.some((z) => z.pos === 0)) return null;
  g.queue.shift();
  return join(g, next.type);
}

function endTurn(g, beats) {
  if (finish(g, beats)) return;
  g.turn++;
  const inside = [], cones = [], thrown = [];
  let drank = 0;
  const steps = new Map(g.folk.map((z) => [z, pace(g, z)]));
  for (const z of [...g.folk].sort((a, b) => b.pos - a.pos)) {
    z.wait -= steps.get(z);
    if (z.wait > 0) continue;
    if (g.folk.some((o) => o.pos === z.pos + 1)) { z.wait = 1; continue; } // stuck behind someone
    z.pos++; z.wait = FOLK[z.type].every;
    if (z.pos < RULES.steps) continue;
    g.folk.splice(g.folk.indexOf(z), 1);
    const braced = g.braces > 0;
    if (braced) g.braces--; else g.hinges = Math.max(0, g.hinges - ZOMBIES[z.type].damage);
    g.combo = 0;
    inside.push({ id: z.id, type: z.type, braced });
  }
  const has = (kind) => g.cells.filter((p) => p?.kind === kind).length;
  const drop = (kind, list, most) => {
    const spots = g.cells.flatMap((p, i) => (p?.kind === 'pill' && !p.power && i % g.cols > 1 ? [i] : []));
    if (has(kind) >= most || !spots.length) return;
    const i = any(spots, g.rng);
    g.cells[i] = piece(g, kind);
    list.push({ i, ...g.cells[i] });
  };
  for (const z of g.folk) {
    z.turns++;
    if (FOLK[z.type].cones && z.turns % RULES.coneEvery === 1) drop('cone', cones, RULES.mostCones);
    if (FOLK[z.type].throws) {
      // He has a sip from the shelf before he throws another.
      for (let sips = Math.min(2, has('bottle')); sips > 0; sips--) {
        const low = z.needs.filter((n) => n.left > 0 && n.left < n.of).sort((a, b) => a.left / a.of - b.left / b.of)[0];
        if (low) { low.left++; drank++; }
      }
      if (z.turns % RULES.throwEvery === 1) drop('bottle', thrown, RULES.mostBottles);
    }
  }
  const came = arrive(g);
  beats.push(beat(g, 'climb', { inside, came: came && { id: came.id, type: came.type }, cones, thrown, drank }));
  if (!finish(g, beats)) tidy(g, beats);
}

/** Never leave the player with nothing to swipe. */
function tidy(g, beats) {
  if (moves(g).length) return;
  resettle(g);
  beats.push(beat(g, 'jumble', { cells: g.cells.map((p) => p && { ...p }) }));
}

function finish(g, beats) {
  if (g.phase !== 'open') return true;
  if (g.hinges <= 0) g.phase = 'lost';
  else if (!g.queue.length && !g.folk.length) g.phase = 'won';
  else return false;
  beats.push(beat(g, g.phase));
  return true;
}

/** Maximum Daily Dose: cures everybody on the steps, and gives a boss 40% of
 *  what he needs. The shelf is left alone and it doesn't use up a move. */
export function legend(g) {
  if (g.phase !== 'open') return [];
  const given = [], cured = [];
  for (const z of [...g.folk].sort((a, b) => b.pos - a.pos)) {
    for (const need of z.needs) {
      const n = Math.min(need.left, ZOMBIES[z.type].boss ? Math.ceil(need.of * 0.4) : need.left);
      need.left -= n;
      if (n) given.push({ id: z.id, med: need.med, n, next: false });
    }
    if (!wanted(z).length) cured.push(cure(g, z));
  }
  const beats = [beat(g, 'legend', { given, cured })];
  finish(g, beats);
  return beats;
}
