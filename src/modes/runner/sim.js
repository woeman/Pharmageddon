// The rules of Replacement Bus Service, with no drawing. z runs up the road and
// lanes are -1, 0 and 1. He is the bus: whoever he runs into gets cured and joins
// the line behind him, and the line pays when he pulls in at a stop.
import { RULES, FOLK, THINGS, STOPS, TERMINI, ROUTES, endlessLeg, fareBonus } from './config.js';
import { ZOMBIES } from '../../shared/zombies.js';

const R = RULES;
const laneX = (lane) => lane * R.lane;
const par = (route) => R.speed + route.quick + R.perGear * 2;

export function createRun(route, { depot = {}, gus = false, perks = {}, rng = Math.random } = {}) {
  const s = {
    route, rng, phase: 'run', time: 0, events: [], id: 0,
    z: 0, x: 0, y: 0, vy: 0, lane: 0, kneel: 0, speed: 0, gear: 0, clean: 0, stumble: 0, mercy: 0, wantJump: 0,
    line: [],          // who is aboard, first behind him first
    path: [{ z: -60, x: 0, y: 0, k: 0 }], // where he has been, which is where they go
    folk: [], things: [], stops: [], built: 0, legs: 0, at: 0, passed: 0,
    clock: 0, till: 0, cures: 0, longest: 0, lost: 0, skipped: 0, called: 0, crashes: 0, combo: 0,
    charge: Math.min(0.9, perks.charge ?? 0), express: 0, evader: null, swerves: [], inside: null, gus: false,
    shoes: depot.shoes ?? 0, rope: depot.rope ?? 0, need: R.expressNeeds * (1 - 0.2 * (depot.box ?? 0)),
    perStop: 2 * (depot.timetable ?? 0) + (gus ? 3 : 0),
    good: 0,           // the lane the last row left open
  };
  while (s.built < R.ahead) layLeg(s);
  s.clock = s.stops[0].allows + R.grace;
  return s;
}
const say = (s, type, more = {}) => s.events.push({ type, ...more });

// ---- Laying the road ---------------------------------------------------------
const pick = (s, list) => list[Math.floor(s.rng() * list.length)];
function weigh(s, rows) {
  const list = Object.entries(rows).filter(([, w]) => w > 0);
  let at = s.rng() * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, w] of list) if ((at -= w) <= 0) return kind;
  return list.at(-1)[0];
}
function someone(s, z, lane, who = null, more = {}) {
  const type = who ?? pick(s, s.route.folk.filter((f) => f !== 'jogger')), f = FOLK[type];
  const one = { id: ++s.id, who: type, type: f.type, z, lane, x: laneX(lane), walk: f.walk, needs: f.needs ?? 0, turn: 0.7 + s.rng(), state: 'sick', ...more };
  s.folk.push(one);
  return one;
}
function thing(s, kind, z, lanes, more = {}) {
  const t = { id: ++s.id, kind, z, lanes, how: THINGS[kind].how, long: THINGS[kind].long ?? 0, v: THINGS[kind].v ?? 0, ...more };
  s.things.push(t);
  return t;
}
const others = (lane) => [-1, 0, 1].filter((l) => l !== lane);
/** The next lane worth being in: this one or one beside it. */
function wander(s) {
  const to = [-1, 0, 1].filter((l) => Math.abs(l - s.good) === 1);
  s.good = s.rng() < 0.25 ? s.good : pick(s, to);
  return s.good;
}
function riders(s, bus, many, driver) {
  for (let i = 0; i < many; i++) someone(s, bus.z + 2.2 + (i * (bus.long - 4)) / Math.max(1, many - 1), bus.lanes[0], driver && i === 0 ? 'driver' : null, { walk: bus.v ? -bus.v : 0, seat: i % 2 ? 0.78 : -0.78, bus: bus.id });
}

/** Each lays one row at z and returns how many metres it used up beyond the first. */
export const ROWS = {
  folk(s, z) { someone(s, z, wander(s)); return 0; },
  queue(s, z) { const g = wander(s), n = 3 + Math.floor(s.rng() * 2); for (let i = 0; i < n; i++) someone(s, z + i * 1.7, g, null, { walk: 0 }); return n * 1.7; },
  slalom(s, z) { for (let i = 0; i < 3; i++) someone(s, z + i * 11, wander(s)); return 22; },
  jog(s, z) { someone(s, z - 6, wander(s), 'jogger'); return 0; },
  cones(s, z) { const g = wander(s), lanes = s.rng() < 0.5 ? others(g) : [pick(s, others(g))]; thing(s, s.rng() < 0.5 ? 'cones' : 'barrier', z, lanes); someone(s, z + 1, g); return 0; },
  wall(s, z) { thing(s, 'barrier', z, [-1, 0, 1]); someone(s, z + 8, s.good); return 8; },
  hole(s, z) { const g = wander(s); thing(s, 'hole', z, s.rng() < 0.4 ? [-1, 0, 1] : others(g)); someone(s, z + 8, g); return 8; },
  boom(s, z) { const all = s.rng() < 0.65; thing(s, 'boom', z, all ? [-1, 0, 1] : others(wander(s))); someone(s, z + 7, s.good); return 7; },
  hoarding(s, z) { const g = wander(s); thing(s, 'hoarding', z, others(g)); someone(s, z + 4, g); return 4; },
  works(s, z) { for (let i = 0; i < 3; i++) { const g = wander(s); thing(s, i % 2 ? 'cones' : 'hoarding', z + i * 15, i % 2 ? [g === 0 ? pick(s, [-1, 1]) : 0] : others(g).slice(0, 1 + Math.floor(s.rng() * 2))); if (i !== 1) someone(s, z + i * 15 + 2, g, 'worker'); } return 32; },
  bus(s, z) { const g = wander(s), lanes = s.rng() < 0.5 ? others(g) : [pick(s, others(g))]; for (const l of lanes) thing(s, 'bus', z, [l]); for (let i = 0; i < 2; i++) someone(s, z + 3 + i * 5, g); return 12; },
  thru(s, z) { const g = wander(s), bus = thing(s, 'bus', z, [g], { open: true }); riders(s, bus, 4 + Math.floor(s.rng() * 3)); if (s.rng() < 0.6) thing(s, 'bus', z + 1, [pick(s, others(g))]); return 14; },
  heavy(s, z) { someone(s, z, wander(s), 'forward'); return 2; },
  scooter(s, z) { const g = wander(s); for (const l of s.rng() < 0.5 ? others(g) : [pick(s, others(g))]) thing(s, 'scooter', z + 8 + s.rng() * 3, [l]); someone(s, z, g); return 2; },
  evader(s, z) { s.things.push({ id: ++s.id, kind: 'evader', z, lanes: [], how: 'none', long: 0, v: 0 }); return 4; },
  // They set off when he gets close, so where they meet doesn't depend on his speed.
  three(s, z) { const g = wander(s); for (const l of [-1, 0, 1]) { const bus = thing(s, 'bus', z + 22, [l], { oncoming: true, open: l === g, three: true }); if (bus.open) riders(s, bus, 4, true); } return 30; },
};

function layLeg(s) {
  const plan = s.route.endless ? endlessLeg(s.legs) : s.route.legs[s.legs];
  if (!plan) { s.built = Infinity; return; }
  const from = s.built, end = from + plan.long, pace = plan.pace * par(s.route), list = [...(plan.first ?? [])];
  const last = [...(plan.last ?? [])], keep = end - R.platform - 24;
  let z = from + (s.legs ? 20 : 34), row = 0;
  s.good = s.legs ? -1 : 0;
  while (z < keep - last.length * 60) {
    let kind = list.shift() ?? weigh(s, plan.rows);
    if (kind === 'jog' && !s.route.folk.includes('jogger')) kind = 'folk';
    z += pace + ROWS[kind](s, z);
    row++;
  }
  for (const kind of last) z += pace + ROWS[kind](s, z);
  const final = !s.route.endless && s.legs === s.route.legs.length - 1, i = s.legs;
  const index = Math.max(0, ROUTES.indexOf(s.route));
  const name = final ? TERMINI[index] : s.route.endless ? STOPS[(i * 7 + 3) % STOPS.length] : STOPS[(index * 3 + i) % STOPS.length];
  const stop = { z: Math.max(end, z + 16 + R.platform), name, final, state: 'ahead', called: false, waiting: [], allows: 0 };
  // The time allowed for a leg is given when the last one ends.
  stop.allows = ((stop.z - from) / par(s.route)) * (plan.slack ?? s.route.slack - s.legs * R.tighten) + s.perStop;
  if (!final) for (let k = 0; k < 2 + (i % 2); k++) someone(s, stop.z - 4 + k * 1.6, -1, s.route.gus && i === 0 && k === 0 ? 'gus' : null, { walk: 0, stop: true });
  s.stops.push(stop);
  s.built = stop.z;
  s.legs++;
}

// ---- What the player can do ----------------------------------------------------
const overlaps = (s, t) => t.z - 0.7 < s.z && t.z + t.long + 0.4 > s.z;
export function change(s, way) {
  if (s.phase !== 'run') return false;
  const to = s.lane + way;
  if (Math.abs(to) > 1) return false;
  if (s.inside) { say(s, 'bump', { inside: true }); return false; }
  if (!s.express && s.things.some((t) => t.kind === 'bus' && !t.gone && t.lanes.includes(to) && overlaps(s, t))) {
    s.gear = Math.max(0, s.gear - 1); s.clean = 0;
    say(s, 'bump', { way });
    return false;
  }
  s.lane = to;
  s.swerves.push(s.time);
  s.swerves = s.swerves.filter((t) => s.time - t < R.shake);
  say(s, 'change', { way });
  if (s.evader && s.swerves.length > 1) shake(s);
  return true;
}
export function jump(s) {
  if (s.phase !== 'run' || s.inside) return false;
  if (s.y > 0) { s.wantJump = 0.14; return false; } // a touch early: he goes again as he lands
  s.vy = R.jump; s.y = 0.001; s.kneel = 0; s.wantJump = 0;
  say(s, 'jump');
  return true;
}
export function kneel(s) {
  if (s.phase !== 'run') return false;
  if (s.y > 0) s.vy = Math.min(s.vy, -11); // drop straight into it
  s.kneel = R.kneel; s.wantJump = 0;
  say(s, 'kneel');
  return true;
}
export function goExpress(s) {
  if (s.phase !== 'run' || s.charge < 1) return false;
  s.charge = 0; s.express = R.expressTime; s.mercy = 0;
  if (s.evader) shake(s);
  say(s, 'express');
  return true;
}

// ---- What happens to him ---------------------------------------------------------
function board(s, f) {
  f.state = 'aboard';
  s.cures++; s.combo++;
  s.line.push({ id: f.id, who: f.who, type: f.type, spend: ZOMBIES[f.type].spend });
  s.longest = Math.max(s.longest, s.line.length);
  if (!s.express) { const was = s.charge; s.charge = Math.min(1, s.charge + 1 / s.need); if (was < 1 && s.charge >= 1) say(s, 'ready'); }
  if (f.who === 'gus' && !s.gus) { s.gus = true; say(s, 'gus'); }
  say(s, 'cure', { one: f, x: f.x, z: f.z, aboard: s.line.length });
}
function shake(s) {
  s.evader = null;
  s.till += R.penalty; s.cures++;
  s.line.push({ id: ++s.id, who: 'evader', type: 'evader', spend: ZOMBIES.evader.spend });
  say(s, 'shaken', { amount: R.penalty, id: s.id });
}
function crash(s, how, thing) {
  const keep = 1 - R.loses * (1 - 0.3 * s.rope);
  const lose = Math.min(s.line.length, Math.max(R.losesLeast, Math.round(s.line.length * (1 - keep))));
  const gone = lose ? s.line.splice(-lose) : [];
  s.lost += gone.length; s.crashes++; s.combo = 0;
  s.gear = 0; s.clean = 0; s.stumble = 0.8; s.mercy = R.mercy; s.evader = null;
  s.clock -= R.late;
  say(s, 'crash', { how, thing, gone, late: R.late });
}
function fares(s) {
  const amount = Math.round(s.line.reduce((sum, p) => sum + p.spend, 0) * R.fare * fareBonus(s.line.length));
  const off = s.line.splice(0);
  s.till += amount;
  if (s.evader) s.evader = null;
  return { amount, off };
}
function finish(s, phase) { s.phase = phase; say(s, phase); }

/** How far along the route he is, 0 to 1. */
export const progress = (s) => (s.route.endless ? 0 : Math.min(1, s.z / s.route.legs.reduce((sum, l) => sum + l.long, 0)));
export const nextStop = (s) => s.stops.find((t) => t.state === 'ahead');
/** Where the line is, `back` metres behind him. */
export function along(s, back) {
  const z = s.z - back;
  let hi = s.path.length - 1, lo = 0;
  while (hi - lo > 1) { const mid = (hi + lo) >> 1; if (s.path[mid].z > z) hi = mid; else lo = mid; }
  const a = s.path[lo], b = s.path[hi], f = b.z > a.z ? Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z))) : 0;
  return { z, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, k: f < 0.5 ? a.k : b.k };
}

export function step(s, dt) {
  if (s.phase !== 'run') { if (s.phase === 'won') { s.speed *= 1 - dt * 1.6; s.z += s.speed * dt; s.path.push({ z: s.z, x: s.x, y: s.y, k: 0 }); } return; }
  s.time += dt;
  if (s.express > 0) { s.express -= dt; if (s.express <= 0) { s.express = 0; s.mercy = 0.8; say(s, 'expressEnds'); } } else s.clock -= dt;
  s.mercy = Math.max(0, s.mercy - dt); s.stumble = Math.max(0, s.stumble - dt); s.kneel = Math.max(0, s.kneel - dt); s.wantJump = Math.max(0, s.wantJump - dt);

  // Speed
  s.clean += dt * (1 + s.shoes * 0.25);
  if (s.clean > R.gearTime && s.gear < R.gears) { s.clean = 0; s.gear++; say(s, 'gear', { gear: s.gear }); }
  const stop = nextStop(s), pulled = s.stops.find((t) => t.called && !t.final && s.z < t.z + 1);
  let want = (R.speed + s.route.quick + (s.route.endless ? Math.min(3.5, s.passed * 0.18) : 0) + s.gear * R.perGear) * (s.stumble ? 0.45 : 1) * (pulled ? R.pullIn : 1) + (s.express ? R.expressSpeed : 0);
  s.speed += (want - s.speed) * Math.min(1, dt * (s.stumble ? 9 : 4));
  const was = s.z;
  s.z += s.speed * dt;

  // Across and up
  const to = laneX(s.lane), go = R.across * (1 + s.shoes * 0.15) * dt;
  s.x += Math.max(-go, Math.min(go, to - s.x));
  if (s.y > 0) {
    s.vy -= R.gravity * dt; s.y += s.vy * dt;
    if (s.y <= 0) { s.y = 0; s.vy = 0; say(s, 'land'); if (s.kneel) s.kneel = R.kneel; else if (s.wantJump) jump(s); }
  }
  s.path.push({ z: s.z, x: s.x, y: s.y, k: s.kneel > 0 ? 1 : 0 });
  while (s.path.length > 3 && s.path[1].z < s.z - 45) s.path.shift();

  traffic(s, dt);
  people(s, dt, was);
  if (s.phase !== 'run') return;

  // The fare evader climbs up the line towards him
  if (s.evader) {
    s.evader.i -= R.climb * dt;
    if (s.evader.i > s.line.length) s.evader.i = s.line.length;
    if (s.evader.i <= 0) { s.evader = null; crash(s, 'evader'); }
  }

  // Stops
  if (stop) {
    const start = stop.z - R.platform;
    if (stop.final) {
      if (s.z > start) { stop.state = 'done'; stop.called = true; s.called++; const paid = fares(s), spare = Math.round(Math.max(0, s.clock) * R.spare); s.till += spare; say(s, 'stop', { stop, ...paid }); finish(s, 'won'); s.spare = spare; }
    } else if (s.z > start && s.z < stop.z - 3 && !s.express && Math.abs(s.x - laneX(-1)) < 0.7 && !stop.called) {
      stop.called = true; s.called++; s.combo = 0;
      const paid = fares(s);
      stop.paid = paid.amount;
      say(s, 'stop', { stop, ...paid });
    }
    if (stop.called && !stop.final && s.kneel > 0 && !stop.knelt && s.z < stop.z) { stop.knelt = true; const amount = Math.round(stop.paid * R.tip); s.till += amount; say(s, 'knelt', { amount }); }
    if (s.phase === 'run' && s.z > stop.z) {
      stop.state = 'done'; s.passed++;
      if (!stop.called) { s.skipped++; say(s, 'skipped', { stop }); }
      const next = nextStop(s);
      if (next) { s.clock += next.allows; say(s, 'time', { amount: next.allows }); }
    }
  }
  if (s.built - s.z < R.ahead) { layLeg(s); if (!nextStop(s)?.allows) return; }
  if (s.clock <= 0) { s.clock = 0; finish(s, 'lost'); }
}

function traffic(s, dt) {
  const inside = s.inside;
  s.inside = null;
  for (const t of s.things) {
    if (t.oncoming && !t.v && t.z - s.z < 62) { t.v = -7; for (const f of s.folk) if (f.bus === t.id) f.walk = 7; if (t.open) say(s, 'three'); }
    t.z += t.v * dt;
    if (t.gone || t.done) continue;
    const near = t.z - s.z;
    if (near > 1.2) continue;
    if (t.kind === 'evader') { t.done = true; if (s.line.length >= 4 && !s.express && !s.evader) { s.evader = { i: Math.min(s.line.length, 8) }; say(s, 'evader'); } continue; }
    if (near < -t.long - 0.6) { t.done = true; if (!t.hit && t.how !== 'around' && t.lanes.some((l) => Math.abs(s.x - laneX(l)) < 1.1)) say(s, 'cleared', { thing: t }); continue; }
    const mine = t.lanes.some((l) => Math.abs(s.x - laneX(l)) < 1.05);
    if (!mine || near > 0.45) continue;
    if (s.express) { t.gone = true; say(s, 'smash', { thing: t }); continue; }
    if (t.open) {
      s.inside = t; s.y = Math.min(s.y, 0.5);
      s.lane = t.lanes[0];
      if (inside !== t) say(s, 'enter', { thing: t });
      continue;
    }
    if (s.mercy || t.hit) continue;
    if (t.how === 'over' && s.y > R.clears) continue;
    if (t.how === 'under' && s.kneel > 0 && s.y < 0.3) continue;
    t.hit = true;
    if (t.how === 'around') { // bounce off into a lane that is clear
      const free = [-1, 0, 1].filter((l) => !s.things.some((o) => o !== t && !o.gone && o.how === 'around' && !o.open && o.lanes.includes(l) && Math.abs(o.z - t.z) < 12) && !t.lanes.includes(l));
      if (free.length) s.lane = free.sort((a, b) => Math.abs(a - s.lane) - Math.abs(b - s.lane))[0];
    }
    crash(s, t.kind, t);
  }
  if (inside && s.inside !== inside) say(s, 'burst', { thing: inside });
  s.things = s.things.filter((t) => t.z + t.long > s.z - 22);
}

function people(s, dt, was) {
  for (const f of s.folk) {
    if (f.state !== 'sick') continue;
    const near = f.z - s.z;
    if (near < 45 || f.bus) f.z -= f.walk * dt;
    if (f.who === 'jogger' && near < 40 && near > 0) {
      f.turn -= dt;
      if (f.turn < 0) {
        f.turn = 1 + s.rng();
        const to = pick(s, [-1, 0, 1].filter((l) => Math.abs(l - f.lane) === 1));
        if (!s.things.some((t) => t.lanes.includes(to) && t.z - 3 < f.z && t.z + t.long + 3 > f.z)) f.lane = to;
      }
      f.x += Math.max(-3.4 * dt, Math.min(3.4 * dt, laneX(f.lane) - f.x));
    }
    if (f.z > s.z + 0.8 || f.z < was - 1.4) { if (f.z < s.z - 1.4 && !f.missed) { f.missed = true; say(s, 'missed', { one: f }); } continue; }
    const wide = s.express ? 9 : f.seat ? 1 : 1.15;
    if (Math.abs(f.x - s.x) > wide || (s.y > 1.05 && !s.express)) continue;
    if (f.needs && !s.express && s.line.length < f.needs) {
      if (s.mercy) continue;
      f.missed = true; f.state = 'passed';
      crash(s, 'forward');
      continue;
    }
    if (f.needs) say(s, 'heavy');
    board(s, f);
  }
  s.folk = s.folk.filter((f) => f.z > s.z - 20 && f.state !== 'gone' && (f.state !== 'aboard'));
}

/** Maximum Daily Dose: everyone in sight up the road gets aboard at once, and a
 *  fare evader pays. The big fella still has to be run into, with fewer to help. */
export function legend(s) {
  if (s.phase !== 'run') return false;
  say(s, 'legend');
  if (s.evader) shake(s);
  for (const f of s.folk) {
    if (f.state !== 'sick' || f.missed || f.z < s.z - 1 || f.z > s.z + 60) continue;
    if (f.needs) f.needs = Math.max(1, f.needs - Math.ceil(FOLK[f.who].needs * 0.4)); else board(s, f);
  }
  return true;
}
