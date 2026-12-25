// The rules of Coat Tails, with no drawing. He slides and glides along a curve
// of hills. Tucking his coat in makes him heavy and spreading it makes him
// light, so diving down one side and sailing off the other is how he gets speed.
import { RULES as R, FOLK, viewBonus } from './config.js';
import { ZOMBIES } from '../../shared/zombies.js';

const between = (rng, [lo, hi]) => lo + rng() * (hi - lo);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---- The hills ------------------------------------------------------------------
// `knots` are the bottoms and tops in turn, joined by half a cosine each.
function piece(s, x) {
  const k = s.knots;
  let lo = 0, hi = k.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (k[mid].x <= x) lo = mid; else hi = mid - 1; }
  return lo;
}
export function height(s, x) {
  const i = piece(s, x), a = s.knots[i], b = s.knots[i + 1], t = clamp((x - a.x) / (b.x - a.x), 0, 1);
  return a.y + (b.y - a.y) * (0.5 - Math.cos(t * Math.PI) / 2);
}
export function slope(s, x) {
  const i = piece(s, x), a = s.knots[i], b = s.knots[i + 1], t = clamp((x - a.x) / (b.x - a.x), 0, 1);
  return ((b.y - a.y) * Math.PI * Math.sin(t * Math.PI)) / (2 * (b.x - a.x));
}

/** Lay hills, and what is on them, until they reach `x`. */
function lay(s, x) {
  const { route, rng } = s;
  while (s.knots.at(-1).x < x) {
    const last = s.knots.at(-1), up = !last.top, wide = between(rng, route.wide), tall = between(rng, route.tall);
    // The bottoms wander a little, so no two valleys are level
    s.low = clamp(s.low + (rng() - 0.5) * 3.4, -3, 3);
    s.knots.push(up ? { x: last.x + wide * 0.95, y: s.low + tall, top: true } : { x: last.x + wide * 1.05, y: s.low, top: false });
    if (up || last.x < 60 || last.x > route.long - 45) continue;
    const kind = s.queue.shift() ?? weighted(route.mix, rng, s.lastKind);
    s.lastKind = kind;
    PLACE[kind](s, last, s.knots.at(-1), rng);
  }
}
function weighted(mix, rng, not) {
  const list = Object.entries(mix).filter(([k]) => k !== not || Object.keys(mix).length < 2);
  let r = rng() * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [k, w] of list) if ((r -= w) < 0) return k;
  return list[0][0];
}

function person(s, who, x, more = {}) {
  const f = FOLK[who], one = { id: ++s.id, who, type: f.type, pose: f.pose, x, y: height(s, x), walk: f.walk ?? 0, heft: f.heft ?? 1, needs: f.needs ?? 0, state: 'sick', seed: s.rng(), ...more };
  s.folk.push(one);
  return one;
}
const LAZY = ['lounger', 'sunny', 'packer', 'poser'];
// What can be on a hill. `top` is its crest and `low` the bottom after it.
export const PLACE = {
  loungers(s, top, low, rng) {
    const n = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) person(s, LAZY[Math.floor(rng() * 4)], low.x - 3 + i * 2.6 + rng());
  },
  tradies(s, top, low, rng) { for (let i = 0; i < 2; i++) person(s, 'tradie', low.x - 6 + i * 2.2 + rng()); },
  joggers(s, top, low) { for (let i = 0; i < 2; i++) person(s, 'jogger', low.x + 2 + i * 2.4); },
  riders(s, top, low) { for (let i = 0; i < 5; i++) person(s, 'rider', low.x - 4 + i * 1.7); },
  forward(s, top, low) { person(s, 'forward', low.x - 2); },
  tablets(s, top, low, rng) {
    // An arc through the air off the crest, where a good leap goes
    const high = 3 + rng() * 5, n = 9;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); s.tablets.push({ x: top.x - 5 + t * 22, y: top.y + 1.5 + high * 4 * t * (1 - t) * 0.8 + 1.5 * (1 - t) }); }
  },
  barbie(s, top, low, rng) {
    const x = low.x - 1;
    s.barbies.push({ x, y: height(s, x) });
    for (let i = 0; i < 3; i++) person(s, 'queuer', x + 2.4 + i * 1.3);
    PLACE.kiter(s, { x: x + 20, y: low.y + 7 }, low, rng);
  },
  kiter(s, top, low, rng) { const y = top.y + 6 + rng() * 6; person(s, 'kiter', top.x + 6 + rng() * 6, { y, base: y }); },
  maggie(s, top) { s.maggies.push({ id: ++s.id, x: top.x - 1, y: top.y + 6, tree: top.x - 1, state: 'perched', t: 0 }); },
  juno(s, top) { const y = top.y + 8; person(s, 'juno', top.x + 9, { y, base: y }); },
};

// ---- Starting ---------------------------------------------------------------------
export function createRun(route, { rng = Math.random, shop = {}, juno = false, perks = {} } = {}) {
  const s = {
    route, rng, id: 0, phase: 'run', time: 0, events: [],
    x: 0, y: 0, vx: 13, vy: 0, ground: true, tuck: false, air: 0, best: 0, slide: 0,
    knots: [], low: 0, queue: [...route.first], lastKind: '',
    folk: [], tablets: [], barbies: [], maggies: [], chain: [], retreat: null,
    storm: 0, wet: 0, soaked: false, peakWet: 0,
    charge: clamp(perks.charge ?? 0, 0, 1), braces: perks.braces ?? 0, fold: 0,
    crisp: 0, crisps: 0, crumples: 0, torn: 0, cures: 0, till: 0, longest: 0, high: 0,
    suburb: 0, got: false,
    // What the shop changes
    stiff: shop.starch ?? 0, drop: 1 + (shop.buttons ?? 0) * 0.06,
    holds: 1 - (shop.stitching ?? 0) * 0.3, soak: 1 - (shop.wax ?? 0) * 0.18, draught: 1 + (shop.lining ?? 0) * 0.16,
  };
  s.legs = route.endless || route.long === Infinity ? 420 : route.long / route.suburbs.length;
  s.knots.push({ x: -80, y: 13, top: true }, { x: -30, y: 11, top: false }, { x: -4, y: 13, top: true }, { x: 16, y: 0, top: false });
  lay(s, 260);
  s.y = height(s, 0);
  s.storm = -route.start - (juno ? 35 : 0);
  if (route.retreat) s.retreat = { x: 130, y: 19, left: route.retreat, flee: 0, t: 0 };
  return s;
}

const say = (s, type, more) => s.events.push({ type, ...more });
export const speed = (s) => Math.hypot(s.vx, s.vy);
export const heft = (s) => { let n = 0; for (const c of s.chain) n += c.heft; return n / (n + R.weight); };
export const reach = (s) => (s.fold > 0 ? R.foldReach : R.reach + speed(s) * R.reachSpeed) * s.draught;
export const progress = (s) => clamp(s.x / s.route.long, 0, 1);

/** Move one body along the hills. Shared with the pretend player, which looks ahead with it. */
export function glide(s, b, tuck, dt, load = 0) {
  const g = tuck ? R.tucked * s.drop * (1 + load * R.heavyTucked) : R.open * (1 + s.wet * R.soggy);
  const drag = (tuck ? R.dragTucked : R.dragOpen * (1 - s.stiff * R.stiffDrag)) * (1 - load * R.heavyDrag);
  b.hit = 0; b.angle = 1; b.landed = false;
  b.vy -= g * dt;
  const v = Math.hypot(b.vx, b.vy), k = Math.max(0, 1 - drag * v * dt);
  b.vx *= k; b.vy *= k;
  b.x += b.vx * dt; b.y += b.vy * dt;
  const floor = height(s, b.x);
  if (b.y <= floor) {
    const m = slope(s, b.x), len = Math.hypot(1, m), tx = 1 / len, ty = m / len;
    const along = b.vx * tx + b.vy * ty, into = Math.max(0, b.vx * ty - b.vy * tx);
    if (!b.ground) { b.landed = true; b.hit = into; b.angle = into / Math.max(1, Math.hypot(b.vx, b.vy)); }
    const keep = Math.max(R.trot, along - (R.rub + (tuck && m > 0 ? R.scuff : 0)) * dt);
    b.vx = tx * keep; b.vy = ty * keep; b.y = floor; b.ground = true;
  } else if (b.y > floor + 0.12) b.ground = false;
}

export function goFold(s) {
  if (s.phase !== 'run' || s.fold > 0 || s.charge < 1) return false;
  s.charge = 0; s.fold = R.foldTime; s.ground = false;
  say(s, 'fold');
  return true;
}

function cure(s, one, by) {
  one.state = 'chain'; one.joined = s.time;
  s.cures++;
  const pay = Math.round(ZOMBIES[one.type].spend * R.pays);
  s.till += pay;
  // They come from where they stood, and the chain pulls them in
  const link = { id: one.id, who: one.who, type: one.type, seed: one.seed, heft: one.heft, x: one.x, y: one.y + 0.6, px: one.x - 0.01, py: one.y + 0.6, joined: 0 };
  if (s.chain.length < R.most_chain) s.chain.push(link);
  s.longest = Math.max(s.longest, s.chain.length);
  say(s, 'cure', { one, by, pay, chain: s.chain.length });
  if (one.who === 'forward') say(s, 'forward');
  if (one.who === 'juno') { s.got = true; say(s, 'juno'); }
  if (s.fold <= 0 && s.charge < 1) { s.charge = Math.min(1, s.charge + 1 / R.foldNeeds); if (s.charge === 1) say(s, 'ready'); }
}

/** People come off the end of the chain. They are cured, so they just walk home. */
function tear(s, share, least, why) {
  if (s.braces > 0 && s.chain.length) { s.braces--; say(s, 'braced'); return; }
  const n = Math.min(s.chain.length, Math.max(least, Math.round(s.chain.length * share * s.holds)));
  if (!n) return;
  s.torn += n;
  say(s, 'torn', { why, lost: s.chain.splice(s.chain.length - n, n) });
}

function pull(s, dt) {
  // A rope of people: each keeps going, falls slowly like paper, and is held by the one in front
  const c = s.chain, floaty = Math.exp(-1.6 * dt);
  for (const d of c) {
    const vx = (d.x - d.px) * floaty, vy = (d.y - d.py) * floaty;
    d.px = d.x; d.py = d.y; d.x += vx; d.y += vy - 7 * dt * dt; d.joined += dt;
  }
  for (let pass = 0; pass < 3; pass++) {
    let ax = s.x - 0.9, ay = s.y + 0.7;
    for (let i = 0; i < c.length; i++) {
      const d = c[i], dx = d.x - ax, dy = d.y - ay, far = Math.hypot(dx, dy) || 1;
      // New arrivals are reeled in over a moment rather than snapping into place
      const rope = R.link + Math.max(0, far - R.link) * Math.max(0, 0.9 - d.joined * 1.8);
      if (far > rope) {
        const k = (far - rope) / far;
        if (i === 0) { d.x -= dx * k; d.y -= dy * k; } else { const p = c[i - 1]; d.x -= dx * k * 0.86; d.y -= dy * k * 0.86; p.x += dx * k * 0.14; p.y += dy * k * 0.14; }
      }
      const floor = height(s, d.x) + 0.35;
      if (d.y < floor) d.y = floor;
      ax = d.x; ay = d.y;
    }
  }
  // Being reeled in doesn't fling anyone, and nobody outruns the man in front
  const most = (speed(s) * 1.25 + 4) * dt;
  for (const d of c) {
    if (d.joined < 0.6) { d.px = d.x; d.py = d.y; continue; }
    const vx = d.x - d.px, vy = d.y - d.py, far = Math.hypot(vx, vy);
    if (far > most) { d.px = d.x - (vx * most) / far; d.py = d.y - (vy * most) / far; }
  }
}

export function step(s, dt) {
  s.time += dt;
  if (s.phase !== 'run') { coast(s, dt); return; }
  lay(s, s.x + 240);
  const load = heft(s), wasGround = s.ground;

  if (s.fold > 0) {
    s.fold = Math.max(0, s.fold - dt);
    const r = s.retreat, seek = r && r.flee <= 0 && r.x > s.x - 2 && r.x - s.x < 70;
    const aim = seek ? r.y - 1.5 : Math.max(height(s, s.x + 9), height(s, s.x + 20), height(s, s.x)) + 4.5;
    s.vx += (R.foldSpeed - s.vx) * Math.min(1, dt * 5);
    s.vy += (clamp((aim - s.y) * 2.6, -22, 22) - s.vy) * Math.min(1, dt * 7);
    s.x += s.vx * dt; s.y = Math.max(height(s, s.x) + 0.6, s.y + s.vy * dt); s.ground = false; s.air += dt;
    if (!s.fold) say(s, 'unfold');
  } else {
    const before = s.air;
    glide(s, s, s.tuck, dt, load);
    if (s.landed) land(s, load, before);
    if (s.ground) { s.air = 0; if (s.tuck && slope(s, s.x) < -0.1) s.slide += dt; } else {
      s.air += dt;
      if (wasGround) { s.slide = 0; s.leftAt = s.y; }
      if (s.air > 0.32 && before <= 0.32 && speed(s) > 15) say(s, 'lift');
      for (const b of s.barbies) {
        if (s.tuck || Math.abs(s.x - b.x) > R.barbieWide || s.y > b.y + R.barbieHigh) continue;
        s.vy = Math.min(Math.max(s.vy, R.barbieMost), s.vy + R.barbieLift * dt);
        if (!b.used) { b.used = true; say(s, 'barbie'); }
      }
    }
  }
  s.vx = Math.min(s.vx, R.most);
  s.high = Math.max(s.high, s.y - height(s, s.x));
  pull(s, dt);
  meet(s, dt);
  birds(s, dt);
  if (s.retreat) balloon(s, dt);
  weather(s, dt);
  places(s);
  tidy(s);
}

function land(s, load, airtime) {
  if (airtime < 0.22) return;
  const quick = speed(s);
  if (s.hit > R.crumple + s.stiff * R.stiffCrumple - load * R.heavyCrumple && s.angle > 0.45) {
    s.crumples++; s.crisp = 0;
    s.vx *= R.crumpleKeeps; s.vy *= R.crumpleKeeps;
    say(s, 'crumple', { x: s.x, y: s.y });
    tear(s, R.torn, 1, 'crumple');
  } else if (s.angle < R.crisp && slope(s, s.x) < R.crispSlope && quick > R.crispSpeed) {
    s.crisp++; s.crisps++; s.till += R.crispPays * Math.min(5, s.crisp);
    const k = 1 + R.crispPush / quick;
    s.vx *= k; s.vy *= k;
    say(s, 'crisp', { streak: s.crisp, x: s.x, y: s.y });
  } else { s.crisp = 0; say(s, 'land', { hit: s.hit }); }
}

function meet(s, dt) {
  const near = reach(s), quick = speed(s);
  for (const f of s.folk) {
    if (f.state !== 'sick' || f.x > s.x + 60) continue;
    if (f.walk) { f.x += f.walk * dt; f.y = height(s, f.x); }
    if (f.base !== undefined) f.y = f.base + Math.sin(s.time * 1.3 + f.seed * 9) * 0.7;
    const dx = f.x - s.x, dy = f.y + 0.6 - (s.y + 0.6), far = Math.hypot(dx, dy);
    if (far < near) {
      if (f.needs && quick < f.needs && s.fold <= 0) {
        if (far < 2 && !f.shrugged) { f.shrugged = true; s.vx *= 0.6; s.vy *= 0.6; say(s, 'bounced', { one: f }); }
      } else cure(s, f, 'draught');
      continue;
    }
    if (f.needs) continue;
    for (const d of s.chain) if (d.joined > 0.5 && Math.abs(d.x - f.x) < R.handReach && Math.abs(d.y - f.y - 0.6) < R.handReach) { cure(s, f, 'hand'); break; }
  }
  for (const t of s.tablets) {
    if (t.got || Math.abs(t.x - s.x) > near) continue;
    if (Math.hypot(t.x - s.x, t.y - s.y - 0.6) > Math.max(2, near * 0.75)) continue;
    t.got = true; s.till += R.tablet; say(s, 'tablet', { x: t.x, y: t.y });
    if (s.fold <= 0 && s.charge < 1) { s.charge = Math.min(1, s.charge + R.tabletCharge); if (s.charge === 1) say(s, 'ready'); }
  }
}

function birds(s, dt) {
  for (const m of s.maggies) {
    if (m.state === 'perched') {
      if (s.x > m.x - R.maggieSees && s.x < m.x + 6 && !s.ground && s.fold <= 0) { m.state = 'coming'; m.t = R.maggieWarns; say(s, 'maggie', { m }); }
    } else if (m.state === 'coming') {
      m.t -= dt;
      const k = 1 - Math.max(0, m.t) / R.maggieWarns;
      // It climbs behind him, then drops
      const tx = s.x - 9 * (1 - k * k), ty = s.y + 1 + 9 * Math.sin(Math.PI * Math.min(1, 0.35 + k * 0.65));
      m.x += (tx - m.x) * Math.min(1, dt * 12); m.y += (ty - m.y) * Math.min(1, dt * 12);
      if (m.t > 0) continue;
      m.state = 'gone'; m.t = 0;
      if (s.tuck || s.ground || s.fold > 0) say(s, 'dodged', { m });
      else { s.vx *= R.maggieKeeps; s.vy = Math.min(s.vy, 0); say(s, 'swooped', { m }); tear(s, 0, R.maggieTears, 'maggie'); }
    } else { m.t += dt; m.x += (s.vx * 0.6 + 9) * dt; m.y += 7 * dt; }
  }
}

function balloon(s, dt) {
  const r = s.retreat;
  r.t += dt;
  if (r.flee > 0) { r.flee -= dt; r.x += (s.vx + 34) * dt; } else {
    const ahead = r.x - s.x;
    r.x += clamp(s.vx * (1.05 - ahead / 90), 3, 20) * dt;
    if (ahead < -14) { r.flee = 2.4; } // he went under it, so it drifts back into view ahead
  }
  const ground = Math.max(height(s, r.x), height(s, r.x + 8), height(s, r.x - 8));
  r.y += (ground + 5.5 + r.left * 1.1 + Math.sin(r.t * 0.8) * 1.4 - r.y) * Math.min(1, dt * 1.5);
  if (r.left && r.flee <= 0 && Math.hypot(r.x - s.x, r.y - s.y - 0.6) < reach(s) + 0.9) {
    r.left--; r.flee = 2.4;
    cure(s, { id: ++s.id, who: 'guru', type: FOLK.guru.type, heft: 2, x: r.x, y: r.y, seed: s.rng() }, 'draught');
    say(s, 'guru', { left: r.left });
    if (!r.left) finish(s, 'won');
  }
}

function weather(s, dt) {
  if (s.phase !== 'run') return;
  const pace = s.route.storm + (s.route.long === Infinity ? Math.min(6, s.suburb * 0.55) : 0);
  s.storm = Math.max(s.storm + pace * dt, s.x - R.stormMost);
  const inRain = s.x < s.storm;
  s.wet = clamp(s.wet + (inRain ? R.soak * s.soak : -R.dry) * dt, 0, 1);
  s.peakWet = Math.max(s.peakWet, s.wet);
  if (inRain && !s.soaked) { s.soaked = true; say(s, 'rain'); } else if (!inRain && s.soaked && s.x > s.storm + 12) { s.soaked = false; say(s, 'dry'); }
  if (s.wet >= 1) finish(s, 'lost');
}

function places(s) {
  if (s.phase !== 'run') return;
  if (s.x >= s.route.long) { toll(s, true); finish(s, 'won'); return; }
  if (s.x >= (s.suburb + 1) * s.legs) { s.suburb++; toll(s, false); }
}
export const suburbName = (s, i = s.suburb) => s.route.suburbs[Math.min(i, s.route.suburbs.length - 1)];
function toll(s, last) {
  const each = s.chain.reduce((sum, d) => sum + ZOMBIES[d.type].spend, 0) * R.toll;
  // and there is a little on top for being early
  const early = Math.round(clamp(s.x - s.storm, 0, R.stormMost) * R.early), pay = Math.round(each * viewBonus(s.chain.length)) + early;
  s.till += pay;
  say(s, 'suburb', { name: suburbName(s), pay, early, chain: s.chain.length, last });
}

function finish(s, phase) {
  s.phase = phase; s.fold = 0; s.tuck = false; s.endedAt = s.time;
  // Whoever is still holding on when it is over has got where they were going
  if (phase === 'won' && s.route.retreat) toll(s, true);
  say(s, phase);
}
/** After the finish he floats down. */
function coast(s, dt) {
  lay(s, s.x + 240);
  s.vx += ((s.phase === 'won' ? 11 : 4) - s.vx) * Math.min(1, dt * 1.6);
  glide(s, s, false, dt);
  pull(s, dt);
  if (s.retreat) { s.retreat.y = Math.max(height(s, s.retreat.x), s.retreat.y - 3 * dt); s.retreat.flee = 0; }
  if (s.phase === 'lost') s.storm += 14 * dt;
}

function tidy(s) {
  const gone = s.x - 90;
  if (s.folk[0]?.x < gone || s.tablets[0]?.x < gone) {
    s.folk = s.folk.filter((f) => f.x > gone && f.state === 'sick');
    s.tablets = s.tablets.filter((t) => t.x > gone && !t.got);
    s.barbies = s.barbies.filter((b) => b.x > gone);
    s.maggies = s.maggies.filter((m) => m.x > gone && !(m.state === 'gone' && m.t > 4));
  }
  while (s.knots.length > 8 && s.knots[2].x < gone - 60) s.knots.shift();
  // Someone who was missed turns up again until she is caught
  if (s.route.juno && !s.got && !s.folk.some((f) => f.who === 'juno' && f.x > s.x - 5) && !s.queue.includes('juno') && s.x < s.route.long - 320) s.queue.push('juno');
}

/** Maximum Daily Dose: one beat of the coat. Everybody in sight is cured and
 *  takes hold, the storm is blown back, and one of a full retreat comes down. */
export function legend(s) {
  if (s.phase !== 'run') return false;
  say(s, 'legend');
  for (const f of s.folk) if (f.state === 'sick' && f.x > s.x - 20 && f.x < s.x + 55) cure(s, f, 'legend');
  s.storm -= 60;
  const r = s.retreat;
  if (r && r.left > 1 && r.flee <= 0 && Math.abs(r.x - s.x) < 55) { // the last one is his to fetch
    r.left--; r.flee = 2.4;
    cure(s, { id: ++s.id, who: 'guru', type: FOLK.guru.type, heft: 2, x: r.x, y: r.y, seed: s.rng() }, 'legend');
    say(s, 'guru', { left: r.left });
  }
  return true;
}
