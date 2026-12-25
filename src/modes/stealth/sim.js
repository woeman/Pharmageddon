// The rules of Exact Change, with no drawing. The page reads the game it returns
// and empties game.events to know what to show and play.
import { ZOMBIES } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { RULES, FOLK, LOUD, CHANGE } from './config.js';

const SOLID = new Set('#S=TPRV[]MQUX123456789');
const TAU = Math.PI * 2, rad = (deg) => (deg * Math.PI) / 180;
export const turnTo = (from, to) => ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sum = (coins) => coins.reduce((a, b) => a + b, 0);

/** Turns a night's map into a floor: what is solid, and where everything stands. */
export function readFloor(map) {
  const h = map.length, w = map[0].length, floor = { w, h, tiles: map.join(''), solid: [], marks: {}, supplies: [], loose: [], birds: [], plinths: [], machines: [], exit: [] };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = map[y][x], at = { x: x + 0.5, y: y + 0.5 };
    floor.solid.push(SOLID.has(c));
    if (/[1-9]/.test(c)) floor.supplies.push({ ...at, n: Number(c) });
    else if (/[A-La-l]/.test(c)) floor.marks[c] = at;
    else if (c === '@') floor.start = at;
    else if (c === '>') floor.exit.push(at);
    else if (c === '$') floor.loose.push(at);
    else if (c === '*') floor.birds.push(at);
    else if (c === 'O') floor.plinths.push(at);
    else if (c === 'X') floor.machines.push(at);
  }
  floor.supplies.sort((a, b) => a.n - b.n);
  floor.paths = new Map();
  return floor;
}
const cellOf = (f, x, y) => Math.floor(y) * f.w + Math.floor(x);
const blocked = (f, x, y) => x < 0 || y < 0 || x >= f.w || y >= f.h || f.solid[cellOf(f, x, y)];

/** How far a ray gets before something solid stops it. */
export function ray(f, x, y, angle, far) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let cx = Math.floor(x), cy = Math.floor(y);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ix = Math.abs(1 / dx), iy = Math.abs(1 / dy);
  let tx = (dx > 0 ? cx + 1 - x : x - cx) * ix, ty = (dy > 0 ? cy + 1 - y : y - cy) * iy;
  for (;;) {
    const t = Math.min(tx, ty);
    if (t >= far) return far;
    if (tx < ty) { cx += sx; tx += ix; } else { cy += sy; ty += iy; }
    if (cx < 0 || cy < 0 || cx >= f.w || cy >= f.h || f.solid[cy * f.w + cx]) return t;
  }
}
export const clear = (f, a, b) => { const d = dist(a, b); return ray(f, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), d) >= d - 1e-6; };

/** Steps from every tile to one tile, worked out once and kept. */
export function steps(f, x, y) {
  const goal = cellOf(f, x, y);
  if (f.paths.has(goal)) return f.paths.get(goal);
  const far = new Float32Array(f.w * f.h).fill(Infinity), queue = [goal];
  far[goal] = 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    for (const d of [1, -1, f.w, -f.w]) {
      const n = c + d;
      if (n >= 0 && n < far.length && !f.solid[n] && far[n] === Infinity) { far[n] = far[c] + 1; queue.push(n); }
    }
  }
  f.paths.set(goal, far);
  return far;
}
/** The next spot to head for on the way to a goal, cutting corners where it is clear. */
export function toward(f, from, goal) {
  if (clear(f, from, goal) && wide(f, from, goal)) return goal;
  const far = steps(f, goal.x, goal.y);
  let c = cellOf(f, from.x, from.y), best = null;
  for (let i = 0; i < 4; i++) {
    let next = c;
    for (const d of [1, -1, f.w, -f.w]) if (far[c + d] < far[next]) next = c + d;
    if (next === c) break;
    c = next;
    const spot = { x: (c % f.w) + 0.5, y: Math.floor(c / f.w) + 0.5 };
    if (!best || (clear(f, from, spot) && wide(f, from, spot))) best = spot;
  }
  return best;
}
/** Is there room for shoulders along this line? */
function wide(f, a, b) {
  const d = dist(a, b) || 1, nx = (-(b.y - a.y) / d) * 0.26, ny = ((b.x - a.x) / d) * 0.26;
  return clear(f, { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }) && clear(f, { x: a.x - nx, y: a.y - ny }, { x: b.x - nx, y: b.y - ny });
}
function openSpot(f, x, y) {
  let best = null, near = Infinity;
  for (let i = 0; i < f.solid.length; i++) {
    if (f.solid[i]) continue;
    const s = { x: (i % f.w) + 0.5, y: Math.floor(i / f.w) + 0.5 }, d = Math.hypot(s.x - x, s.y - y);
    if (d < near) { near = d; best = s; }
  }
  return best;
}

export function createNight(plan, { rng = Math.random, gear = {}, perks = {}, bao = false } = {}) {
  const floor = readFloor(plan.map), pick = (list) => list[Math.floor(rng() * list.length)];
  // Deal the price of each thing out of his own pocket, so the money always works out.
  const purse = [], supplies = floor.supplies.slice(0, plan.needs.length).map((s, i) => {
    let price;
    do { price = Array.from({ length: 2 + Math.floor(rng() * 2.4) }, () => pick(plan.coins)); } while (new Set(price).size < 2);
    purse.push(...price);
    return { ...s, name: plan.needs[i], price: sum(price), paid: false, iou: false };
  });
  for (let i = 0; i < plan.spare; i++) purse.push(pick(plan.coins));
  // On a night with a change machine some of his money comes in coins too big to use.
  if (floor.machines.length) {
    for (const [big, small] of Object.entries(CHANGE).reverse()) {
      if (Number(big) > 200 || Number(big) < 50) continue;
      const left = [...purse];
      if (small.every((c) => { const i = left.indexOf(c); if (i < 0) return false; left.splice(i, 1); return true; })) { purse.splice(0, purse.length, ...left, Number(big)); break; }
    }
  }
  const game = {
    plan, floor, rng, phase: 'sneaking', time: 0, slow: 1, events: [], seen: false, alarms: 0,
    hero: { ...floor.start, face: -Math.PI / 2, moving: 0, sneaking: true, safe: 1.2, posing: null, act: null, step: 0, walked: 0 },
    purse: purse.sort((a, b) => a - b), supplies, coins: [], counting: null, aiming: false,
    doses: plan.doses + (gear.bag ?? 0) + (bao ? 1 : 0) + Math.round((perks.charge ?? 0) / 0.3),
    composure: RULES.composure + (gear.collar ?? 0), braces: perks.braces ?? 0,
    gear, wet: new Map(), cars: [], cures: 0, takings: 0, hired: false, refill: null, nextId: 1,
    folk: [], birds: floor.birds.map((b, i) => ({ id: `b${i}`, ...b, home: { ...b }, face: 0, state: 'idle', has: [], walked: 0, wait: 1 + i })),
  };
  game.maxComposure = game.composure;
  game.startDoses = game.doses;
  for (const spot of floor.loose) game.coins.push({ id: game.nextId++, d: pick(plan.coins), ...spot, air: 0 });
  for (const who of plan.folk) {
    const path = [...who.path].map((m) => floor.marks[m]), kind = FOLK[who.type];
    game.folk.push({
      id: game.nextId++, type: who.type, ...path[0], path, leg: 0, wait: who.asleep ? 0 : rng() * 0.5, rest: who.wait ?? 0, look: who.look?.map(rad) ?? null, lookAt: 0, lookFor: 0,
      face: who.face !== undefined ? rad(who.face) : who.look ? rad(who.look[0]) : path[1] ? Math.atan2(path[1].y - path[0].y, path[1].x - path[0].x) : Math.PI / 2,
      state: who.asleep ? 'asleep' : 'patrol', see: 0, lost: 0, goal: null, timer: 0, walked: 0, sway: rng() * TAU, light: 1, stoop: false,
      doses: kind.doses ?? 1, posts: who.posts?.map((p) => [...p].map((m) => floor.marks[m])) ?? null, cone: kind.on ? rng() * kind.on : 0, jam: 0, line: 0,
    });
  }
  game.total = game.folk.filter((z) => z.type !== 'camera').length;
  return game;
}

const say = (game, type, more = {}) => game.events.push({ type, ...more });
export const listDone = (game) => game.supplies.every((s) => s.paid) && !(game.plan.mustCure && game.folk.some((z) => z.type === game.plan.mustCure && z.state !== 'cured'));
export const footsteps = (game) => (RULES.steps + game.purse.length * RULES.jingle * (game.gear.purse ? 0.5 : 1)) * (1 - 0.25 * (game.gear.soles ?? 0));
export const isWet = (game, x, y) => game.floor.tiles[cellOf(game.floor, x, y)] === '~' || game.wet.has(cellOf(game.floor, x, y));

/** How far this person's light reaches just now. Zero means it is off. */
export function lightOf(game, z) {
  const kind = FOLK[z.type];
  if (z.state === 'asleep' || z.state === 'cured' || z.state === 'stun' || z.jam > 0) return 0;
  if (z.stoop) return 0.9;
  if (kind.on && z.cone > kind.on && z.state !== 'chase') return 0;
  return kind.range * (z.state === 'chase' ? 1.15 : 1);
}
export function sees(game, z, spot) {
  const reach = lightOf(game, z), d = dist(z, spot);
  if (d > reach) return false;
  if (FOLK[z.type].wide < 3 && d > 0.45 && Math.abs(turnTo(z.face, Math.atan2(spot.y - z.y, spot.x - z.x))) > FOLK[z.type].wide) return false;
  return clear(game.floor, z, spot);
}

/** A sound. Everyone in earshot wakes up or comes to look. */
function noise(game, x, y, loud, kind = 'step') {
  const hum = game.folk.find((z) => z.type === 'cleaner' && z.state === 'patrol' && Math.hypot(z.x - x, z.y - y) < RULES.hum);
  if (hum && kind !== 'alarm') loud *= 0.25;
  say(game, 'noise', { x, y, loud, kind });
  for (const z of game.folk) {
    if (z.type === 'camera' || ['cured', 'stun', 'retreat'].includes(z.state) || Math.hypot(z.x - x, z.y - y) > loud) continue;
    if (z.state === 'chase' && z.lost < 0.5) continue;
    if (hum === z) continue;
    if (z.state === 'asleep') say(game, 'woke', { z });
    else if (z.state !== 'curious' && kind !== 'groan') say(game, 'heard', { z });
    z.state = 'curious'; z.goal = openSpot(game.floor, x, y); z.timer = 0; z.stoop = false; z.coin = kind === 'coin'; z.pause = 0.35;
  }
}

/** Throw a coin. It lands where it was sent, or short of the first wall. */
export function throwCoin(game, d, x, y) {
  const h = game.hero, i = game.purse.indexOf(d);
  if (i < 0 || game.phase !== 'sneaking' || h.posing) return null;
  game.purse.splice(i, 1);
  const angle = Math.atan2(y - h.y, x - h.x), range = RULES.throwRange + (game.gear.arm ? 2 : 0);
  let far = Math.min(range, Math.hypot(x - h.x, y - h.y));
  for (let t = 0; t < far; t += 0.1) if (game.floor.tiles[cellOf(game.floor, h.x + Math.cos(angle) * t, h.y + Math.sin(angle) * t)] === '#') { far = Math.max(0, t - 0.45); break; }
  const to = { x: h.x + Math.cos(angle) * far, y: h.y + Math.sin(angle) * far };
  const car = '[]'.includes(game.floor.tiles[cellOf(game.floor, to.x, to.y)]) ? cellOf(game.floor, to.x, to.y) : -1;
  const rest = blocked(game.floor, to.x, to.y) ? openSpot(game.floor, to.x, to.y) : to;
  const coin = { id: game.nextId++, d, ...rest, from: { x: h.x, y: h.y }, air: 0.3 + far * 0.05, total: 0.3 + far * 0.05, thrown: true, car };
  game.coins.push(coin);
  h.face = angle; h.act = { pose: 'throw', left: 0.35 };
  say(game, 'throw', { coin });
  return coin;
}

/** What the big button would do right now, or null. */
export function context(game) {
  const h = game.hero, near = (o, r = RULES.reach) => dist(h, o) < r;
  if (game.phase !== 'sneaking') return null;
  if (h.posing) return { kind: 'unpose', label: 'Step down' };
  const z = game.folk.filter((f) => f.type !== 'camera' && !['cured', 'retreat'].includes(f.state) && near(f) && clear(game.floor, h, f)).sort((a, b) => dist(h, a) - dist(h, b))[0];
  if (z && game.doses > 0) return { kind: 'dose', label: behind(game, z) ? 'Dose' : 'Fend off', z, sure: behind(game, z) };
  const bird = game.birds.find((b) => b.has.length && near(b, 1.5));
  if (bird) return { kind: 'shoo', label: 'Shoo', bird };
  const s = game.supplies.find((o) => !o.paid && near(o, 1.35));
  if (s) return { kind: 'pay', label: 'Pay', s };
  const plinth = game.floor.plinths.find((o) => near(o, 0.95));
  if (plinth) return { kind: 'pose', label: 'Pose', plinth };
  if (game.floor.machines.some((o) => near(o, 1.35)) && game.purse.some((c) => CHANGE[c])) return { kind: 'change', label: 'Change' };
  return null;
}
/** Nobody can dose a zombie who is looking at them. */
export function behind(game, z) {
  if (z.state === 'asleep' || z.state === 'stun' || z.stoop) return true;
  if (z.state === 'chase' && z.lost < 0.2) return false;
  if (FOLK[z.type].wide > 3) return lightOf(game, z) === 0 || Math.abs(turnTo(z.face, Math.atan2(game.hero.y - z.y, game.hero.x - z.x))) > 1.5;
  return Math.abs(turnTo(z.face, Math.atan2(game.hero.y - z.y, game.hero.x - z.x))) > 1.25;
}

export function act(game) {
  const c = context(game), h = game.hero;
  if (!c) return null;
  if (c.kind === 'dose') giveDose(game, c.z, c.sure);
  if (c.kind === 'shoo') shoo(game, c.bird);
  if (c.kind === 'pay') { game.counting = { kind: 'pay', s: c.s, down: [], auto: null }; h.moving = 0; h.face = Math.atan2(c.s.y - h.y, c.s.x - h.x); say(game, 'count', { s: c.s }); }
  if (c.kind === 'change') { game.counting = { kind: 'change', down: [], auto: null }; h.moving = 0; say(game, 'count', {}); }
  if (c.kind === 'pose') {
    const caught = game.folk.some((z) => (z.state === 'chase' || z.see > 0.4) && dist(z, h) < RULES.poseSeen && sees(game, z, h));
    h.posing = { ...c.plinth, back: { x: h.x, y: h.y }, which: 1 + Math.floor(game.rng() * 3), fooled: !caught }; h.x = c.plinth.x; h.y = c.plinth.y; h.moving = 0;
    say(game, 'pose', { fooled: !caught });
  }
  if (c.kind === 'unpose') stepDown(game);
  return c.kind;
}
function stepDown(game) { const h = game.hero; h.posing = null; say(game, 'unpose'); }

function giveDose(game, z, sure) {
  const h = game.hero;
  game.doses--;
  h.face = Math.atan2(z.y - h.y, z.x - h.x); h.act = { pose: 'dose', left: 0.4 };
  if (!sure) { stun(z, RULES.stun); say(game, 'spat', { z }); return; }
  if (--z.doses > 0) { // the manager takes some convincing
    const done = FOLK[z.type].doses - z.doses;
    say(game, 'halfway', { z, left: z.doses });
    z.path = z.posts[done]; z.leg = 0; z.state = 'retreat'; z.see = 0; z.stoop = false;
    h.safe = Math.max(h.safe, 1.2);
    noise(game, h.x, h.y, 5.5, 'groan');
    return;
  }
  z.state = 'cured'; z.timer = 1.8; z.see = 0; z.stoop = false; z.cured = game.time;
  game.cures++;
  if (ZOMBIES[z.type].joins) game.hired = true;
  const worth = saleValue({ spend: ZOMBIES[z.type].spend, combo: game.cures - 1 }) * (z.type === 'intern' ? 0 : 1);
  game.takings += worth;
  const tips = z.type === 'intern' ? 3 : z.type === 'manager' ? 4 : 2;
  for (let i = 0; i < tips; i++) {
    const a = game.rng() * TAU, spot = { x: z.x + Math.cos(a) * 0.5, y: z.y + Math.sin(a) * 0.5 };
    game.coins.push({ id: game.nextId++, d: game.plan.coins[Math.floor(game.rng() * Math.min(3, game.plan.coins.length))], ...(blocked(game.floor, spot.x, spot.y) ? { x: z.x, y: z.y } : spot), air: 0.35, total: 0.35, from: { x: z.x, y: z.y } });
  }
  say(game, 'cured', { z, worth });
}
function stun(z, time) { z.state = 'stun'; z.timer = time; z.see = 0; z.stoop = false; }
function shoo(game, bird) {
  for (const d of bird.has) {
    const a = game.rng() * TAU, spot = { x: bird.x + Math.cos(a) * 0.6, y: bird.y + Math.sin(a) * 0.6 };
    game.coins.push({ id: game.nextId++, d, ...(blocked(game.floor, spot.x, spot.y) ? openSpot(game.floor, bird.x, bird.y) : spot), air: 0.3, total: 0.3, from: { x: bird.x, y: bird.y } });
  }
  bird.has = []; bird.state = 'flee'; bird.wait = 5;
  bird.goal = Object.values(game.floor.marks).sort((a, b) => dist(b, game.hero) - dist(a, game.hero))[0];
  say(game, 'shoo', { bird });
  noise(game, bird.x, bird.y, 3.2, 'squawk');
}

// ---- Counting coins -----------------------------------------------------------
/** Put a coin down on the counter. Reaching the price pays; going over is refused. */
export function putCoin(game, d) {
  const c = game.counting, i = game.purse.indexOf(d);
  if (!c || i < 0) return false;
  if (c.kind === 'change') {
    if (!CHANGE[d]) return false;
    game.purse.splice(i, 1);
    game.purse.push(...CHANGE[d]); game.purse.sort((a, b) => a - b);
    game.counting = null;
    say(game, 'changed', { d });
    noise(game, game.hero.x, game.hero.y, 4.6, 'machine');
    return true;
  }
  if (sum(c.down) + d > c.s.price) { say(game, 'over'); return false; }
  game.purse.splice(i, 1); c.down.push(d);
  say(game, 'coin', { d });
  if (sum(c.down) === c.s.price) bag(game, false);
  return true;
}
export function takeBack(game, index) {
  const c = game.counting;
  if (!c?.down[index]) return;
  game.purse.push(...c.down.splice(index, 1)); game.purse.sort((a, b) => a - b);
}
export function stopCounting(game) {
  const c = game.counting;
  if (!c) return;
  game.purse.push(...c.down); game.purse.sort((a, b) => a - b);
  game.counting = null;
}
/** No money for it: leave a note. It hurts him, and it costs him the mark. */
export function leaveNote(game) {
  if (game.counting?.kind !== 'pay') return;
  game.purse.push(...game.counting.down.splice(0)); game.purse.sort((a, b) => a - b);
  bag(game, true);
}
function bag(game, iou) {
  const { s } = game.counting;
  s.paid = true; s.iou = iou;
  game.takings += RULES.stock - (iou ? Math.ceil(s.price / 100) : 0);
  game.counting = null;
  say(game, 'bagged', { s, iou, last: listDone(game) });
}
/** Let him count it out himself: no work, but the world keeps moving. */
export function countForMe(game) {
  const c = game.counting;
  if (c?.kind !== 'pay') return false;
  stopCounting(game);
  game.counting = c; c.down = [];
  const way = payment(game.purse, game.supplies.filter((s) => !s.paid).map((s) => s.price), c.s.price);
  if (!way) return false;
  c.auto = { coins: way, next: RULES.count };
  return true;
}
/** Coins from the purse that make `price`, leaving enough for the other prices if that can be done. */
export function payment(purse, prices, price) {
  const rest = [...prices]; rest.splice(rest.indexOf(price), 1);
  let any = null, tries = 0;
  const kinds = [...new Set(purse)].sort((a, b) => b - a), count = Object.fromEntries(kinds.map((k) => [k, purse.filter((c) => c === k).length]));
  function make(target, k, used, done) {
    if (target === 0) return done(used);
    if (k >= kinds.length || ++tries > 20000) return false;
    for (let n = Math.min(count[kinds[k]], Math.floor(target / kinds[k])); n >= 0; n--) {
      count[kinds[k]] -= n;
      const ok = make(target - n * kinds[k], k + 1, [...used, ...Array(n).fill(kinds[k])], done);
      count[kinds[k]] += n;
      if (ok) return ok;
    }
    return false;
  }
  const others = (i) => (i >= rest.length ? true : make(rest[i], 0, [], () => others(i + 1)));
  const best = make(price, 0, [], (used) => { any ??= used; return others(0) ? used : false; });
  return best || any;
}
/** Can everything still on the list be paid for exactly with what he has and what is on the floor? */
export function canPay(game) {
  const prices = game.supplies.filter((s) => !s.paid).map((s) => s.price);
  const all = [...game.purse, ...(game.counting?.down ?? []), ...game.coins.map((c) => c.d), ...game.birds.flatMap((b) => b.has)];
  if (!prices.length) return true;
  for (let i = 0, purse = all; i < prices.length; i++) {
    const way = payment(purse, prices.slice(i), prices[i]);
    if (!way) return false;
    purse = [...purse];
    for (const c of way) purse.splice(purse.indexOf(c), 1);
  }
  return true;
}

// ---- Time -----------------------------------------------------------------------
/** Move everything on by dt seconds. `go` is where he is headed: x and y from -1 to 1. */
export function step(game, dt, go = { x: 0, y: 0 }) {
  if (game.phase !== 'sneaking') { game.time += dt; for (const z of game.folk) if (z.state === 'cured') walkOut(game, z, dt); return; }
  const c = game.counting;
  if (c?.auto) {
    c.auto.next -= dt;
    if (c.auto.next <= 0) { c.auto.next = RULES.count; putCoin(game, c.auto.coins.shift()); }
  }
  game.slow = (c && !c.auto) || game.aiming ? RULES.slow : 1;
  dt *= game.slow;
  game.time += dt;
  for (const [cell, left] of game.wet) { if (left - dt <= 0) game.wet.delete(cell); else game.wet.set(cell, left - dt); }
  moveHero(game, dt, c ? { x: 0, y: 0 } : go);
  for (const car of game.cars) {
    car.left -= dt; car.next -= dt;
    if (car.next <= 0) { car.next = 0.8; noise(game, car.x, car.y, RULES.alarmLoud, 'alarm'); }
  }
  game.cars = game.cars.filter((car) => car.left > 0);
  moveCoins(game, dt);
  for (const z of game.folk) moveZombie(game, z, dt);
  for (const b of game.birds) moveBird(game, b, dt);
  game.folk = game.folk.filter((z) => !z.gone);
  // Never leave him stuck: if somebody still has to be cured, one more dose turns up by the door.
  const boss = game.plan.mustCure && game.folk.find((z) => z.type === game.plan.mustCure && z.state !== 'cured');
  if (boss && game.doses === 0 && !game.refill) { game.refill = { ...game.floor.start }; say(game, 'refill'); }
  if (game.refill && dist(game.refill, game.hero) < RULES.pickUp) { game.doses++; game.refill = null; say(game, 'dose'); }
  if (game.phase === 'sneaking' && listDone(game) && game.floor.exit.some((e) => dist(e, game.hero) < 0.85)) {
    game.phase = 'won';
    say(game, 'won');
  }
}

function moveHero(game, dt, go) {
  const h = game.hero, f = game.floor, push = Math.min(1, Math.hypot(go.x, go.y));
  h.safe = Math.max(0, h.safe - dt);
  if (h.act && (h.act.left -= dt) <= 0) h.act = null;
  if (h.posing) {
    if (push < 0.3) { h.held = 0; return; }
    if ((h.held = (h.held ?? 0) + dt) < 0.18) return;
    stepDown(game);
  }
  h.moving = push > 0.12 ? (push < 0.6 ? RULES.sneak : RULES.walk) : 0;
  h.sneaking = h.moving !== RULES.walk;
  if (!h.moving) { h.step = 0.12; return; }
  h.face = Math.atan2(go.y, go.x);
  const dx = Math.cos(h.face) * h.moving * dt, dy = Math.sin(h.face) * h.moving * dt, before = { x: h.x, y: h.y };
  slide(f, h, dx, dy, RULES.radius);
  h.walked += Math.hypot(h.x - before.x, h.y - before.y);
  h.step -= dt;
  if (h.step <= 0) {
    const wet = isWet(game, h.x, h.y);
    h.step = h.sneaking ? 0.5 : 0.32;
    if (wet) noise(game, h.x, h.y, h.sneaking ? RULES.wetSneak : RULES.wetWalk, 'squeak');
    else if (!h.sneaking) noise(game, h.x, h.y, footsteps(game), 'step');
  }
}
/** Move a round thing among square ones, sliding along whatever it touches. */
export function slide(f, o, dx, dy, r) {
  o.x += dx; o.y += dy;
  const cx = Math.floor(o.x), cy = Math.floor(o.y);
  for (const [x, y] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1], [cx, cy], [cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1]]) {
    if (!blocked(f, x + 0.5, y + 0.5)) continue;
    const nx = Math.max(x, Math.min(o.x, x + 1)), ny = Math.max(y, Math.min(o.y, y + 1)), ex = o.x - nx, ey = o.y - ny, d = Math.hypot(ex, ey);
    if (d >= r) continue;
    if (d > 1e-6) { o.x = nx + (ex / d) * r; o.y = ny + (ey / d) * r; } else { o.x -= dx; o.y -= dy; }
  }
}

function moveCoins(game, dt) {
  const h = game.hero;
  for (const c of game.coins) {
    if (c.air > 0) {
      c.air -= dt;
      if (c.air > 0) continue;
      c.air = 0; c.landed = game.time;
      if (!c.thrown) continue;
      if (c.car >= 0) {
        const x = (c.car % game.floor.w) + 0.5, y = Math.floor(c.car / game.floor.w) + 0.5;
        game.cars.push({ x, y, cell: c.car, left: RULES.alarm, next: 0 }); say(game, 'alarm', { x, y });
      } else noise(game, c.x, c.y, LOUD[c.d], 'coin');
      const cam = game.folk.find((z) => z.type === 'camera' && dist(z, c) < 1.6);
      if (cam) { cam.jam = 9; cam.see = 0; say(game, 'jam', { z: cam }); }
    } else if (!h.posing && dist(h, c) < RULES.pickUp && game.time - (c.landed ?? -9) > 0.25) {
      c.gone = true; game.purse.push(c.d); game.purse.sort((a, b) => a - b); say(game, 'picked', { c });
    }
  }
  game.coins = game.coins.filter((c) => !c.gone);
}

function walkOut(game, z, dt) {
  if ((z.timer -= dt) > 0) return;
  const out = game.floor.exit[0];
  if (go(game, z, out, 1.9, dt)) z.gone = true;
}
/** Walk towards a goal. True once there. */
function go(game, z, goal, speed, dt) {
  const d = dist(z, goal);
  if (d < 0.12) return true;
  const spot = toward(game.floor, z, goal);
  if (!spot) return true;
  const angle = Math.atan2(spot.y - z.y, spot.x - z.x), turn = turnTo(z.face, angle), rate = z.state === 'chase' ? 7 : 4.2;
  z.face += Math.max(-rate * dt, Math.min(rate * dt, turn));
  const pace = Math.abs(turn) > 0.9 ? 0 : 1, move = Math.min(d, speed * pace * dt);
  z.x += Math.cos(angle) * move; z.y += Math.sin(angle) * move; z.walked += move; z.still = move < 1e-5;
  return false;
}

function moveZombie(game, z, dt) {
  const kind = FOLK[z.type], h = game.hero, quick = game.plan.quick ?? 1;
  z.still = true;
  z.sway += dt;
  if (z.state === 'cured') { walkOut(game, z, dt); return; }
  if (z.state === 'asleep') return;
  if (z.state === 'stun') { if ((z.timer -= dt) <= 0) { z.state = 'curious'; z.goal = { x: z.x, y: z.y }; z.timer = 0; z.coin = false; z.pause = 0; } return; }
  if (z.jam > 0) { z.jam -= dt; return; }
  if (kind.on) z.cone = (z.cone + dt) % (kind.on + kind.off);
  if (z.state === 'retreat') { if (go(game, z, z.path[0], 3.6, dt)) { z.state = 'patrol'; z.wait = z.rest; } return; }

  // Is he in the light?
  const hidden = h.safe > 0 || (h.posing && h.posing.fooled);
  const sight = !hidden && sees(game, z, h), d = dist(z, h);
  if (sight) {
    const near = 1 - Math.min(1, d / (kind.range * 1.1));
    z.see = Math.min(1, z.see + dt * (RULES.notice + (RULES.noticeClose - RULES.notice) * near) * (game.plan.keen ?? 1) * (h.sneaking ? 0.8 : 1));
    if (!z.wary) { z.wary = true; say(game, 'glimpse', { z }); }
  } else if (z.state !== 'chase') { z.see = Math.max(0, z.see - dt * RULES.forget); if (z.see === 0) z.wary = false; }

  if (z.type === 'camera') {
    if (z.see >= 1 && !(z.told > game.time)) { z.told = game.time + 5; game.seen = true; game.alarms++; say(game, 'camera', { z }); noise(game, h.x, h.y, 9, 'alarm'); z.see = 0; }
    const [a, b] = z.look, swing = (1 - Math.cos((z.sway * TAU * quick) / 7.5)) / 2;
    if (!sight) z.face = a + (b - a) * swing; else z.sway -= dt;
    return;
  }
  if (z.see >= 1 && z.state !== 'chase') {
    z.state = 'chase'; z.lost = 0; z.stoop = false; game.seen = true;
    say(game, 'spotted', { z });
    noise(game, z.x, z.y, 3.4, 'groan');
  }
  if (z.state === 'chase') {
    if (sight) { z.lost = 0; z.goal = { x: h.x, y: h.y }; } else z.lost += dt;
    const arrived = go(game, z, z.goal ?? z, RULES.chase * Math.min(1.08, quick) * (kind.rides ? 1.05 : 1), dt);
    if (h.posing && !h.posing.fooled && d < 1.1) { h.posing = null; }
    if (h.safe <= 0 && !(h.posing?.fooled) && d < 0.62) { grab(game, z); return; }
    if (z.lost > RULES.lose || (h.posing?.fooled && (arrived || z.lost > 1))) { z.state = 'curious'; z.goal = { x: z.x, y: z.y }; z.timer = 0; z.coin = false; z.pause = 0; z.see = 0.3; say(game, 'lost', { z }); }
    return;
  }
  if (z.see > 0.3 && sight) { // stops and squints at him
    const turn = turnTo(z.face, Math.atan2(h.y - z.y, h.x - z.x));
    z.face += Math.max(-2 * dt, Math.min(2 * dt, turn));
    return;
  }
  if (z.state === 'curious') {
    if (z.pause > 0) { z.pause -= dt; const turn = turnTo(z.face, Math.atan2(z.goal.y - z.y, z.goal.x - z.x)); z.face += Math.max(-5 * dt, Math.min(5 * dt, turn)); return; }
    if (z.timer === 0 && dist(z, z.goal) > 0.55) { if (!go(game, z, z.goal, kind.speed * 1.45 * quick, dt)) return; }
    z.timer += dt;
    z.stoop = z.coin && z.timer < RULES.look && !kind.rides;
    if (!z.coin) z.face += Math.sin(z.timer * 2.4) * 1.5 * dt;
    if (z.timer > RULES.look) { z.state = 'patrol'; z.stoop = false; z.goal = null; z.wait = 0; }
    return;
  }
  // On his rounds.
  if (kind.rides) game.wet.set(cellOf(game.floor, z.x, z.y), RULES.dry);
  if (z.look && dist(z, z.path[0]) < 0.15) {
    z.lookFor -= dt;
    if (z.lookFor <= 0) { z.lookFor = 2.2; z.lookAt = (z.lookAt + 1) % z.look.length; }
    const turn = turnTo(z.face, z.look[z.lookAt]); z.face += Math.max(-1.6 * dt, Math.min(1.6 * dt, turn));
    return;
  }
  if (z.wait > 0) { z.wait -= dt; z.face += Math.sin(z.sway * 2.2) * 0.9 * dt; return; }
  if (go(game, z, z.path[z.leg], kind.speed * quick, dt)) {
    if (z.path.length > 1) z.leg = (z.leg + 1) % z.path.length;
    z.wait = z.rest;
  }
}

function grab(game, z) {
  const h = game.hero;
  if (game.braces > 0) { game.braces--; say(game, 'braced', { z }); } else { game.composure--; say(game, 'grabbed', { z }); }
  h.posing = null; h.safe = RULES.safe; h.act = { pose: 'throw', left: 0.4 };
  stopCounting(game);
  for (const o of game.folk) if (o.type !== 'camera' && !['cured', 'asleep', 'retreat'].includes(o.state) && dist(o, h) < 1.9) stun(o, RULES.stun);
  if (game.composure <= 0) { game.phase = 'lost'; say(game, 'thrownOut'); }
}

function moveBird(game, b, dt) {
  const h = game.hero;
  b.fly = b.state === 'flee' || b.state === 'steal';
  if (dist(h, b) < 0.5 && b.has.length) { shoo(game, b); return; }
  if ((b.wait -= dt) > 0 && b.state === 'idle') return;
  if (b.state === 'idle') {
    const coin = game.coins.filter((c) => c.air === 0 && game.time - (c.landed ?? 0) > 1.4 && steps(game.floor, c.x, c.y)[cellOf(game.floor, b.x, b.y)] < 11).sort((p, q) => dist(b, p) - dist(b, q))[0];
    if (coin) { b.state = 'steal'; b.goal = coin; say(game, 'swoop', { bird: b }); } else b.wait = 0.4;
    return;
  }
  if (b.state === 'steal' && b.goal.gone) { b.state = 'idle'; b.wait = 0.5; b.goal = null; return; }
  b.x0 = b.x;
  if (go(game, b, b.goal, b.state === 'flee' ? 4.2 : 2.5, dt)) {
    if (b.state === 'steal') { b.goal.gone = true; game.coins = game.coins.filter((c) => !c.gone); b.has.push(b.goal.d); say(game, 'stolen', { bird: b }); b.wait = 2.5; } else b.wait = 2;
    b.state = 'idle'; b.goal = null;
  }
}

/** The marks for a finished night: paid in full, never seen, everybody cured. */
export function marks(game) {
  return { exact: game.supplies.every((s) => s.paid && !s.iou), unseen: !game.seen, everyone: game.cures >= game.total };
}
/** What the night was worth, with the marks added on. */
export function pay(game) {
  const n = Object.values(marks(game)).filter(Boolean).length;
  return Math.max(0, Math.round(game.takings * (1 + (game.phase === 'won' ? n * RULES.mark : 0))));
}

const DOSED = 5.5; // tiles. As far as a groan carries, so nobody else hears it
/** Maximum Daily Dose: everyone close by is cured without a sound, whichever way
 *  they face, and cameras there jam. With nobody close, it finds the nearest one.
 *  The Centre Manager only takes one of his three doses. */
export function legend(game) {
  if (game.phase !== 'sneaking') return false;
  const h = game.hero, { x, y } = h, boss = (z) => FOLK[z.type].doses > 1;
  const folk = game.folk.filter((z) => z.type !== 'camera' && z.state !== 'cured').sort((a, b) => boss(a) - boss(b) || dist(h, a) - dist(h, b));
  const near = folk.filter((z) => dist(h, z) <= DOSED), { face } = h;
  say(game, 'legend', { x, y });
  for (const z of near.length ? near : folk.slice(0, 1)) { game.doses++; giveDose(game, z, true); }
  for (const z of game.folk) if (z.type === 'camera' && dist(h, z) <= DOSED) { z.jam = 9; z.see = 0; say(game, 'jam', { z }); }
  h.face = face;
  return true;
}
