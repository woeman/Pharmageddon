// One night on the dance floor, with no drawing. Everything happens on the beat:
// call beat() once per beat and read game.events for what to show.
import { W, H, HOME, BAR, BARS, RULES, MEDICINES, HABITS, STEPS, CROWD, TRACKS } from './config.js';

/** A repeatable random number source. */
export function seeded(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Object.defineProperty(next, 'state', { get: () => a >>> 0 });
  return next;
}

/** 'shuffler6 jogger2' as a list of types. */
export const readCrowd = (text) => text.split(' ').flatMap((w) => { const [, type, n] = w.match(/^([a-z]+)(\d+)$/); return Array(Number(n)).fill(type); });

/** How far along each habit is: { caffeine: { n: 3, step: 1 } }. */
export function countHabits(units) {
  const out = {};
  for (const u of units) for (const h of u.habits) (out[h] ??= { n: 0 }).n++;
  for (const c of Object.values(out)) c.step = STEPS.filter((s) => c.n >= s).length;
  return out;
}
const bonus = (counts, unit, habit) => (unit.habits.includes(habit) && counts[habit]?.step ? HABITS[habit].at[counts[habit].step - 1] : 0);

export const levelPower = (level) => 1 + (level - 1) * RULES.perLevel;

/** How many beats of the bar a tile is lit. */
export function heat(track, x, y, prizes = []) {
  if (y === H - 1 && prizes.includes('lamp')) return BAR;
  let n = 0;
  for (let b = 0; b < BAR; b++) if (TRACKS[track].lit(x, y, b)) n++;
  return n;
}

function standing(unit, side, counts, { prizes, mortar }, id) {
  const med = MEDICINES[unit.medicine], ours = side === 0;
  const stamina = RULES.stamina * med.stamina * levelPower(unit.level) * (1 + bonus(counts, unit, 'union')) * (ours && prizes.includes('badges') ? 1.25 : 1);
  return {
    ...unit, id, side, med, stamina, most: stamina, shield: 0, tired: false, acts: 0, gave: 0,
    charge: ours && prizes.includes('thermos') ? med.tempo : 0,
    power: med.power * levelPower(unit.level) * (1 + bonus(counts, unit, 'scholar')) * (unit.hero ? 1 + 0.2 * mortar : 1),
    haste: 1 + bonus(counts, unit, 'caffeine'), chat: bonus(counts, unit, 'chatty'), owl: bonus(counts, unit, 'owl'), dance: bonus(counts, unit, 'dancer'),
  };
}

/** Set up a night. `ours` and `rivals` are units with x and y already chosen. */
export function openDoors({ ours, rivals = [], crowd, over, track, tough = 1, prizes = [], mortar = 0, charge = 0, seed = 1 }) {
  const rng = seeded(seed), types = readCrowd(crowd), counts = [countHabits(ours), countHabits(rivals)], derby = rivals.length > 0;
  // Bosses open the night; everyone else is shuffled. Hens arrive together.
  const rest = types.filter((t) => !CROWD[t].boss && t !== 'hen');
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const groups = [...types.filter((t) => CROWD[t].boss).map((t) => [t]), ...rest.map((t) => [t])];
  for (let n = types.filter((t) => t === 'hen').length; n > 0; n -= 4) groups.splice(1 + Math.floor(rng() * groups.length), 0, Array(Math.min(4, n)).fill('hen'));
  const span = over * (prizes.includes('fog') ? 1.35 : 1), door = [];
  let col = Math.floor(rng() * W);
  groups.forEach((g, i) => { const at = Math.floor((i / Math.max(1, groups.length)) * span); col = (col + 2 + Math.floor(rng() * 3)) % W; g.forEach((type, k) => door.push({ type, at, col: (col + k) % W, party: g.length > 1 ? i : null })); });
  let id = 0;
  return {
    beat: 0, lastBeat: BARS * BAR, track, derby, tough, prizes, rng, counts, door, total: types.filter((t) => CROWD[t].weight).length,
    units: [...ours.map((u) => standing(u, 0, counts[0], { prizes, mortar }, `u${id++}`)), ...rivals.map((u) => standing(u, 1, counts[1], { prizes: [], mortar: 0 }, `u${id++}`))],
    crowd: [], fizz: [], cured: [0, 0], took: 0, joined: false,
    charge: Math.min(1, charge), slams: prizes.includes('encore') ? 2 : 1, dropUntil: 0, dropAsked: false,
    teas: prizes.includes('tea') ? 2 : 0, phase: 'night', events: [], next: 0,
  };
}

export const isDrop = (game) => game.beat < game.dropUntil;
export function isLit(game, x, y, beat = game.beat) {
  if (beat < game.dropUntil) return true;
  if (y === H - 1 && game.prizes.includes('lamp')) return true;
  return TRACKS[game.track].lit(x, y, beat % BAR);
}
export const canSlam = (game) => game.phase === 'night' && game.slams > 0 && game.charge >= 1 && !isDrop(game) && !game.dropAsked && game.units.some((u) => u.hero && !u.tired);
/** He slams the pestle on the next beat, and the whole floor lights up. */
export function slam(game) { if (!canSlam(game)) return false; game.dropAsked = true; return true; }

const reach = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const awake = (game, side) => game.units.filter((u) => !u.tired && (side === undefined || u.side === side));
const present = (game) => game.crowd.filter((z) => !z.cured);
const taken = (game, x, y) => game.units.some((u) => u.x === x && u.y === y) || game.crowd.some((z) => !z.cured && z.x === x && z.y === y);

function give(game, unit, z, amount) {
  if (z.cured) return;
  if (z.armour > 0) { if (unit.med.strip) { z.armour = 0; game.events.push({ type: 'hatOff', z }); } else amount = Math.max(amount * 0.35, amount - z.armour); }
  amount = Math.min(z.hp, amount);
  z.hp -= amount; unit.gave += amount;
  game.events.push({ type: 'dose', z, amount });
  if (unit.med.slow && !z.kind.hot) z.slow = RULES.slowBeats;
  if (unit.chat && !z.kind.boss && game.rng() < unit.chat) { z.wait = Math.max(z.wait, 2); game.events.push({ type: 'chat', z }); }
  if (z.hp > 0.001) return;
  z.cured = true;
  game.events.push({ type: 'cure', z, unit });
  if (z.kind.joins) { game.joined = true; return; }
  game.cured[unit.side]++;
  if (unit.side === 0) { game.took += z.kind.pay; if (game.slams > 0) game.charge = Math.min(1, game.charge + 1 / RULES.dropCures); }
  if (z.party !== null) for (const o of present(game)) if (o.party === z.party) o.wait = Math.max(o.wait, 3);
}

function act(game, unit) {
  const med = unit.med, near = present(game).filter((z) => reach(unit, z) <= med.range && z.y >= 0).sort((a, b) => dist(unit, a) - dist(unit, b) || a.hp - b.hp);
  if (!near.length) return false;
  const power = unit.power * (1 + unit.owl * Math.floor(game.beat / BAR));
  // Splashes look for the thickest part of the crowd.
  const crowdAt = (z) => near.filter((o) => reach(o, z) <= 1).length;
  const z = med.area && !unit.hero ? near.reduce((best, o) => (crowdAt(o) > crowdAt(best) ? o : best)) : near[0];
  const lucky = !med.luck || game.rng() < med.luck;
  unit.acts++;
  game.events.push({ type: 'act', unit, z, lucky, x: z.x, y: z.y });
  if (med.fizz) game.fizz.push({ x: z.x, y: z.y, left: RULES.fizzBeats, unit, power });
  else if (unit.hero) for (const o of near) give(game, unit, o, power);
  else if (med.area) for (const o of present(game)) { if (reach(o, z) <= 1) give(game, unit, o, power); } else if (lucky) give(game, unit, z, power);
  if (med.shield) {
    const mate = awake(game, unit.side).filter((u) => u.shield < 1).sort((a, b) => a.stamina / a.most - b.stamina / b.most)[0];
    if (mate) { mate.shield = med.shield * levelPower(unit.level); game.events.push({ type: 'shield', unit: mate, from: unit }); }
  }
  return true;
}

function locums(game) {
  for (const u of awake(game)) {
    let lit = u.hero || isLit(game, u.x, u.y);
    if (!lit && u.dance) {
      const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: u.x + dx, y: u.y + dy })).find((p) => p.x >= 0 && p.x < W && (u.side ? p.y >= 0 && p.y < 3 : p.y >= HOME && p.y < H) && isLit(game, p.x, p.y) && !taken(game, p.x, p.y));
      if (spot) { game.events.push({ type: 'hop', unit: u, fromX: u.x, fromY: u.y }); u.x = spot.x; u.y = spot.y; lit = true; }
    }
    u.lit = lit;
    u.charge = Math.min(u.med.tempo, u.charge + (lit ? 2 + Math.max(0, u.dance - 1) : 1) * u.haste);
    if (u.charge >= u.med.tempo && act(game, u)) u.charge = 0;
  }
}

/** The next step of the shortest way to a tile beside someone to pester. */
function route(game, z, targets) {
  const goal = new Set(targets.flatMap((u) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => `${u.x + dx},${u.y + dy}`))));
  const seen = new Set([`${z.x},${z.y}`]), queue = [[z.x, z.y, null]];
  // Down first, and never the same side every time, so they spread out.
  const ways = z.lean ? [[0, 1], [1, 0], [-1, 0], [0, -1]] : [[0, 1], [-1, 0], [1, 0], [0, -1]];
  while (queue.length) {
    const [x, y, first] = queue.shift();
    if (first && goal.has(`${x},${y}`)) return first;
    for (const [dx, dy] of ways) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H || seen.has(key) || taken(game, nx, ny)) continue;
      seen.add(key); queue.push([nx, ny, first ?? { x: nx, y: ny }]);
    }
  }
  return null;
}

function tire(game, unit, amount, z) {
  if (unit.shield > 0) { const held = Math.min(unit.shield, amount); unit.shield -= held; amount -= held; }
  unit.stamina -= amount;
  game.events.push({ type: 'pester', unit, z });
  if (unit.stamina > 0) return;
  if (unit.side === 0 && game.teas > 0) { game.teas--; unit.stamina = unit.most / 2; game.events.push({ type: 'tea', unit }); return; }
  unit.stamina = 0; unit.tired = true; unit.charge = 0;
  game.events.push({ type: 'tired', unit });
}

function zombies(game) {
  const targets = awake(game);
  for (const z of present(game)) {
    if (z.slow > 0) z.slow--;
    if (z.wait > 0) { z.wait--; z.dancing = false; continue; }
    z.count -= z.slow > 0 ? 0.5 : 1;
    z.dancing = false;
    if (z.count > 0) continue;
    const spoiled = present(game).some((o) => o.kind.ring && reach(o, z) <= 1);
    if (isLit(game, z.x, z.y) && !z.kind.boss && (!spoiled || isDrop(game))) { z.dancing = true; z.count = 1; continue; }
    const beside = targets.filter((u) => !u.tired && reach(u, z) <= 1).sort((a, b) => dist(a, z) - dist(b, z))[0];
    if (beside) { tire(game, beside, z.kind.bite * game.tough ** RULES.biteGrowth, z); z.count = 2; continue; }
    z.count = z.kind.step;
    let spot = null;
    if (z.type === 'frontrower' && z.y < H - 1 && !taken(game, z.x, z.y + 1)) spot = { x: z.x, y: z.y + 1 };
    else if (targets.length) {
      const close = targets.reduce((a, b) => (dist(b, z) < dist(a, z) ? b : a));
      spot = route(game, z, [close]) ?? route(game, z, targets);
    }
    if (spot) { z.fromX = z.x; z.fromY = z.y; z.x = spot.x; z.y = spot.y; game.events.push({ type: 'step', z }); }
  }
}

function arrivals(game) {
  for (const d of game.door.filter((q) => q.at <= game.beat)) {
    // At a derby they come in the sides, between the teams.
    const spots = game.derby ? [[0, 3], [5, 3], [1, 3], [4, 3], [2, 3], [3, 3]] : [0, 1, -1, 2, -2, 3].map((k) => [(d.col + k + W) % W, 0]);
    if (game.derby && d.col % 2) spots.reverse();
    const spot = spots.find(([x, y]) => !taken(game, x, y));
    if (!spot) continue;
    game.door.splice(game.door.indexOf(d), 1);
    const kind = CROWD[d.type], hp = kind.hp * game.tough;
    const z = { id: `z${game.next++}`, type: d.type, kind, hp, most: hp, armour: (kind.armour ?? 0) * Math.sqrt(game.tough), x: spot[0], y: spot[1], count: kind.step, wait: 0, slow: 0, party: d.party, cured: false, dancing: false, lean: game.rng() < 0.5 };
    game.crowd.push(z);
    game.events.push({ type: 'arrive', z });
  }
}

/** Play one beat. */
export function beat(game) {
  if (game.phase !== 'night') return;
  if (game.dropAsked) {
    game.dropAsked = false; game.slams--; game.charge = 0; game.dropUntil = game.beat + RULES.dropBars * BAR;
    if (game.prizes.includes('speaker')) for (const z of present(game)) if (!z.kind.boss) z.wait = Math.max(z.wait, BAR * 2);
    game.events.push({ type: 'drop' });
  }
  arrivals(game);
  for (const f of game.fizz) { f.left--; for (const z of present(game)) if (z.x === f.x && z.y === f.y && !z.kind.hot) give(game, f.unit, z, f.power); }
  game.fizz = game.fizz.filter((f) => f.left > 0);
  locums(game);
  zombies(game);
  const boss = present(game).find((z) => z.kind.boss);
  if (boss && game.beat > 0 && game.beat % (BAR * 2) === 0) {
    const others = Object.keys(TRACKS).filter((t) => t !== game.track);
    game.track = others[Math.floor(game.rng() * others.length)];
    game.events.push({ type: 'track' });
  }
  game.beat++;
  if (game.beat === game.lastBeat - BAR * 2) game.events.push({ type: 'lastDrinks' });
  const left = present(game);
  if (!left.length && !game.door.length) end(game, 'clear');
  else if (!awake(game, 0).length && (!game.derby || !awake(game, 1).length)) end(game, 'tired');
  else if (game.beat >= game.lastBeat) end(game, 'closing');
}

function end(game, why) {
  game.phase = 'over';
  const weigh = (types) => types.reduce((sum, t) => sum + CROWD[t].weight, 0);
  const left = weigh([...present(game).map((z) => z.type), ...game.door.map((d) => d.type)]);
  const [us, them] = game.cured;
  // A derby is about who cured more. Any other night is about who is left over.
  const lost = Math.min(RULES.mostLost, game.derby ? Math.ceil(Math.max(0, them - us) / 2) : Math.ceil(left / 2));
  const boss = game.crowd.some((z) => z.kind.boss) ? !present(game).some((z) => z.kind.boss) : null;
  game.result = { why, boss, left, lost, us, them, won: game.derby ? us >= them : left === 0, clean: left === 0, took: game.took, joined: game.joined };
  game.events.push({ type: 'over', result: game.result });
}

/** Maximum Daily Dose: he takes a bar for himself. Cures up to a quarter of
 *  tonight's crowd, closest to our side first, and takes 40% off a boss. Everyone
 *  else stops to dance for a bar. No dice, and never enough to win a night alone. */
export function legend(game) {
  if (game.phase !== 'night') return false;
  const hero = game.units.find((u) => u.hero);
  let doses = Math.ceil(game.total / 4);
  game.events.push({ type: 'legend', unit: hero });
  for (const z of present(game).sort((a, b) => b.y - a.y || a.x - b.x)) {
    if (z.kind.boss) give(game, hero, z, z.most * 0.4);
    else if (!z.kind.weight || doses-- > 0) give(game, hero, z, z.hp / 0.35 + z.armour);
    else z.wait = Math.max(z.wait, BAR);
  }
  return true;
}
