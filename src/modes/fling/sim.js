// The rules of Take Two and Fling: boats that float, tablets that fizz, and
// foam that cures. No drawing, no browser. The page and the tests both drive it
// through createFling, launch, tap and step.
//
// Things worth showing are pushed to `events`; the page drains them each frame.

import { World, Vec2, Box, Circle, Polygon, Edge } from '../../vendor/planck.js';
import { ZOMBIES, makeZombie, dose } from '../../shared/zombies.js';
import { saleValue } from '../../shared/economy.js';
import { RULES, MEDICINES, MATERIALS, SIZES, marksFor } from './config.js';

export const STEP = 1 / 60;
export const HULL = 1.35; // height of a boat's hull
const DRAFT = 0.75;      // how much of it sits underwater once loaded
const STOUT = 2;         // boats float this much better than their size says
const WARM_UP = 5;       // seconds for the boats to find their level
const FOAM = 0x0004, SOLID = 0x0001;

/** The river's surface. It rolls gently, and so do the boats. */
export const swell = (x, t) => 0.035 * Math.sin(t * 1.4 + x * 0.7);

/** How big each of the folk stand, in metres. */
export function folkSize(type) {
  const { size, look } = ZOMBIES[type];
  if (look.body === 'ibis') return { w: 0.5, h: 0.8 };
  return { w: 0.56 * size, h: 1.35 * size };
}

export function createFling(level, { rng = Math.random, mack = false } = {}) {
  const s = {
    level, rng, mack, phase: 'play', time: 0, events: [],
    tray: [...level.tray], flings: 0, tablet: null,
    folk: [], things: [], boats: [], foam: [],
    till: 0, cures: 0, combo: 0, bestCombo: 0, flingCures: 0, stolen: 0, marks: 0,
    quiet: 0, nextId: 1,
    world: new World({ gravity: new Vec2(0, -RULES.gravity) }),
    warming: true, touches: [], knocks: [],
  };
  const land = s.world.createBody();
  land.createFixture(new Edge(new Vec2(2, 7.9), new Vec2(2, -6)), { friction: 0.4 });
  land.createFixture(new Edge(new Vec2(-12, 7.9), new Vec2(2, 7.9)), { friction: 0.6 });
  for (const plan of level.boats) launchBoat(s, plan);

  s.world.on('begin-contact', (c) => {
    const a = c.getFixtureA().getBody().getUserData(), b = c.getFixtureB().getBody().getUserData();
    s.touches.push([a, b]);
  });
  s.world.on('post-solve', (c, impulse) => {
    const hit = Math.max(...impulse.normalImpulses.slice(0, c.getManifold().pointCount));
    if (hit > 0.5) s.knocks.push([c.getFixtureA().getBody().getUserData(), c.getFixtureB().getBody().getUserData(), hit]);
  });
  for (let t = 0; t < WARM_UP; t += STEP) physics(s);
  s.warming = false;
  s.touches.length = s.knocks.length = 0;
  return s;
}

function launchBoat(s, { x, w, name, load, folk }) {
  const deck = HULL - DRAFT;
  const boat = { kind: 'boat', id: s.nextId++, x, w, name };
  boat.body = s.world.createDynamicBody({ position: new Vec2(x, deck - HULL / 2), angularDamping: 1.2, linearDamping: 0.4, userData: boat });
  const half = w / 2, keel = half - 0.35;
  const shape = new Polygon([new Vec2(-keel, -HULL / 2), new Vec2(keel, -HULL / 2), new Vec2(half, HULL / 2), new Vec2(-half, HULL / 2)]);
  const hull = boat.body.createFixture(shape, { density: 1, friction: 0.8 });
  s.boats.push(boat);

  let cargo = 0, lean = 0; // total mass, and how far it leans to one side
  for (const [what, dx, y, tw = SIZES[what][0], th = SIZES[what][1]] of load) {
    const { density, friction, hp } = MATERIALS[what];
    const thing = { kind: 'thing', id: s.nextId++, what, w: tw, h: th, hp, maxHp: hp, fuse: null };
    thing.body = s.world.createDynamicBody({ position: new Vec2(x + dx, deck + y + th / 2 + 0.01), userData: thing });
    thing.body.createFixture(new Box(tw / 2, th / 2), { density, friction, restitution: 0.05 });
    cargo += thing.body.getMass(); lean += thing.body.getMass() * dx;
    s.things.push(thing);
  }
  for (const [type, dx, y] of folk) {
    const z = makeZombie(type, s.nextId++, s.rng);
    const { w: zw, h: zh } = folkSize(type);
    const doses = s.level.doses?.[type];
    if (doses) z.doses = z.maxDoses = doses;
    const who = { kind: 'folk', id: z.id, z, w: zw, h: zh, wet: false, lastTouch: -1 };
    who.body = s.world.createDynamicBody({ position: new Vec2(x + dx, deck + y + zh / 2 + 0.01), angularDamping: 1.5, userData: who });
    who.body.createFixture(new Box(zw / 2, zh / 2), { density: ZOMBIES[type].boss ? 0.4 : 0.6, friction: 0.8 });
    cargo += who.body.getMass(); lean += who.body.getMass() * dx;
    s.folk.push(who);
  }
  // Weigh the hull so that, fully loaded, it floats level with its deck at
  // `deck`. The ballast sits low, and to whichever side the cargo doesn't.
  const waterline = keel + (half - keel) * (DRAFT / HULL);
  const mass = Math.max(1, STOUT * DRAFT * (keel + waterline) - cargo);
  hull.setDensity(mass / (HULL * (half + keel)));
  boat.body.resetMassData();
  boat.body.setMassData({ mass, center: new Vec2(-lean / mass, -HULL * 0.3), I: boat.body.getInertia() });
}

// ---- Floating -------------------------------------------------------------

/** Area and middle of the part of a body that is under the surface. */
function submerged(body, surface) {
  let area = 0, cx = 0, cy = 0;
  for (let f = body.getFixtureList(); f; f = f.getNext()) {
    const shape = f.getShape();
    if (shape.getType() === 'circle') {
      const p = body.getPosition(), r = shape.getRadius();
      const part = Math.min(1, Math.max(0, (surface - p.y + r) / (2 * r)));
      const a = Math.PI * r * r * part;
      area += a; cx += p.x * a; cy += p.y * a;
      continue;
    }
    const pts = shape.m_vertices.map((v) => body.getWorldPoint(v));
    const cut = [];
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      if (p.y <= surface) cut.push(p);
      if ((p.y <= surface) !== (q.y <= surface)) {
        const t = (surface - p.y) / (q.y - p.y);
        cut.push({ x: p.x + (q.x - p.x) * t, y: surface });
      }
    });
    for (let i = 1; i + 1 < cut.length; i++) {
      const [a, b, c] = [cut[0], cut[i], cut[i + 1]];
      const tri = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
      area += tri; cx += tri * (a.x + b.x + c.x) / 3; cy += tri * (a.y + b.y + c.y) / 3;
    }
  }
  return area > 1e-6 ? { area, at: new Vec2(cx / area, cy / area) } : null;
}

function floatBody(s, body, { buoyancy = 1, drag = 1.6 } = {}) {
  const p = body.getPosition();
  const wet = p.y < 3 && submerged(body, swell(p.x, s.time));
  if (!wet) return false;
  body.applyForce(new Vec2(0, wet.area * RULES.gravity * buoyancy), wet.at, true);
  const v = body.getLinearVelocityFromWorldPoint(wet.at);
  body.applyForce(new Vec2(-v.x * wet.area * drag, -v.y * wet.area * drag * 1.6), wet.at, true);
  body.applyTorque(-body.getAngularVelocity() * wet.area * 0.5, true);
  return true;
}

function physics(s) {
  s.time += STEP;
  for (const boat of s.boats) {
    floatBody(s, boat.body, { buoyancy: STOUT });
    // The mooring lines: boats bob and tip but stay put.
    const m = boat.body.getMass(), dx = boat.x - boat.body.getPosition().x;
    boat.body.applyForceToCenter(new Vec2(m * (dx * 9 - boat.body.getLinearVelocity().x * 3), 0), true);
    boat.body.applyTorque(-boat.body.getAngle() * m * 6, true);
  }
  for (const t of s.things) floatBody(s, t.body);
  for (const f of s.folk) {
    const was = f.wet;
    f.wet = floatBody(s, f.body, { buoyancy: 1.7, drag: 2.4 }) && f.body.getPosition().y < 0.45;
    if (!f.wet) continue;
    if (!was && !s.warming) s.events.push({ type: 'splash', x: f.body.getPosition().x, who: f });
    // Everyone gets a rubber ring, which keeps them upright and near the boats.
    const x = f.body.getPosition().x, m = f.body.getMass();
    const lean = Math.atan2(Math.sin(f.body.getAngle()), Math.cos(f.body.getAngle()));
    f.body.applyTorque(m * (-lean * 4 - f.body.getAngularVelocity()), true);
    const back = x < 3.2 ? 3.2 - x : x > 9.4 ? 9.4 - x : 0;
    f.body.applyForceToCenter(new Vec2(m * back * 5, 0), true);
  }
  for (const b of s.foam) floatBody(s, b.body, { buoyancy: 0.5, drag: 1 });
  if (s.tablet) s.tablet.inWater = floatBody(s, s.tablet.body, { drag: 3 });
  s.world.step(STEP, 8, 4);
}

// ---- Flinging -------------------------------------------------------------

export const maxSpeed = (s) => RULES.maxSpeed * (s.mack ? RULES.mackSpeed : 1);

/** Trim a launch to what his swing can manage. */
export function clampLaunch(s, vx, vy) {
  const k = Math.min(1, maxSpeed(s) / (Math.hypot(vx, vy) || 1));
  return { vx: vx * k, vy: vy * k };
}

/** Points along the flight, for the aiming guide. */
export function flightPath(vx, vy, seconds, gap = 0.06) {
  const path = [];
  for (let t = gap; t <= seconds; t += gap) {
    path.push({ x: RULES.launch.x + vx * t, y: RULES.launch.y + vy * t - (RULES.gravity * t * t) / 2 });
  }
  return path;
}

export const canLaunch = (s) => s.phase === 'play' && !s.tablet && s.tray.length > 0;

export function launch(s, vx, vy) {
  if (!canLaunch(s)) return false;
  const v = clampLaunch(s, vx, vy);
  const med = s.tray.shift(), m = MEDICINES[med];
  if (s.flings && !s.flingCures) s.combo = 0; // the last one cured nobody
  s.flings += 1;
  s.flingCures = 0;
  const tablet = { kind: 'tablet', med, age: 0, landed: null, wetAt: null, bounces: 0, touched: new Map(), inWater: false };
  tablet.body = s.world.createDynamicBody({ position: new Vec2(RULES.launch.x, RULES.launch.y), bullet: true, userData: tablet });
  tablet.body.createFixture(new Circle(m.radius), { density: m.density, friction: 0.4, restitution: m.bounce });
  tablet.body.setLinearVelocity(new Vec2(v.vx, v.vy));
  tablet.body.setAngularVelocity(-6);
  s.tablet = tablet;
  s.events.push({ type: 'launch', med });
  return true;
}

/** The player tapped while a tablet was in the air. */
export function tap(s) {
  if (!s.tablet || s.phase !== 'play' || s.tablet.age < 0.12 || !MEDICINES[s.tablet.med].foam) return false;
  fizz(s);
  return true;
}

// ---- Fizzing --------------------------------------------------------------

function blob(s, x, y, vx, vy) {
  const b = { kind: 'foam', age: 0, life: 1.6 + s.rng() * 1.1, r: 0.1 + s.rng() * 0.06, gone: false };
  b.body = s.world.createDynamicBody({ position: new Vec2(x, y), linearDamping: 0.5, fixedRotation: true, userData: b });
  b.body.createFixture(new Circle(b.r), { density: 0.25, friction: 0.15, restitution: 0.2, filterCategoryBits: FOAM, filterMaskBits: SOLID, filterGroupIndex: 0 });
  b.body.setLinearVelocity(new Vec2(vx, vy));
  s.foam.push(b);
}

/** Shove loose things away from (x, y). Light things fly, heavy ones shrug. */
function shove(s, x, y, power, reach = 2) {
  if (!power) return;
  for (const o of [...s.things, ...s.folk]) {
    const p = o.body.getPosition(), dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 0.01;
    if (d > reach) continue;
    const m = o.body.getMass(), dv = (power * (1 - d / reach)) / (0.7 + m);
    o.body.applyLinearImpulse(new Vec2((dx / d) * dv * m, (dy / d + 0.35) * dv * m), p, true);
  }
}

const endOfBoat = (boat, side) => boat.body.getWorldPoint(new Vec2((side * boat.w) / 2, 0));

function fizz(s) {
  const { body, med } = s.tablet, m = MEDICINES[med];
  const p = body.getPosition(), v = body.getLinearVelocity();
  let { x, y } = p;
  const wet = s.tablet.inWater || (s.tablet.wetAt !== null && y < 0.6); // still wet if it bobs up
  s.world.destroyBody(body);
  s.tablet = null;
  if (wet) {
    // Foam that starts under a hull finds its way out of the nearest side.
    for (const boat of s.boats) {
      const from = endOfBoat(boat, -1).x - 0.2, to = endOfBoat(boat, 1).x + 0.2;
      if (x > from && x < to) x = x - from < to - x ? from : to;
    }
    y = 0.05;
    for (const boat of s.boats) {
      const side = x < boat.body.getPosition().x ? -1 : 1, at = endOfBoat(boat, side);
      const near = Math.max(0, 1 - Math.abs(at.x - x) / 1.8);
      if (near) boat.body.applyLinearImpulse(new Vec2(0, m.lift * near), at, true);
    }
  }
  for (let i = 0; i < m.foam; i++) {
    const r = s.rng(), q = s.rng() * 2 - 1;
    if (wet) blob(s, x + q * 0.25, y + r * 0.2, q * m.burst * 0.55, m.burst * (0.75 + r * 0.75));
    else if (m.shower) blob(s, x + q * 0.3, y + r * 0.2, v.x * 0.3 + q * m.burst, Math.min(0, v.y * 0.35) - r * 2);
    else {
      const a = (i / m.foam) * Math.PI * 2, k = m.burst * Math.sqrt(0.05 + r) * 1.1;
      blob(s, x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, v.x * 0.12 + Math.cos(a) * k, Math.max(-1, v.y * 0.1) + Math.sin(a) * k + 0.8);
    }
  }
  shove(s, x, y, m.push);
  s.quiet = 0;
  s.events.push({ type: 'fizz', med, x, y, wet });
}

function eruptKeg(s, keg) {
  const { foam, push } = MATERIALS.keg;
  const p = keg.body.getPosition(), up = keg.body.getWorldVector(new Vec2(0, 1));
  for (let i = 0; i < foam; i++) {
    const q = s.rng() * 2 - 1, k = 4 + s.rng() * 4.5, a = Math.atan2(up.y, up.x) + q * 0.85;
    blob(s, p.x + up.x * 0.3 + q * 0.2, p.y + up.y * 0.3, Math.cos(a) * k, Math.sin(a) * k);
  }
  remove(s, s.things, keg);
  shove(s, p.x, p.y - 0.3, push, 1.7);
  s.quiet = 0;
  s.events.push({ type: 'keg', x: p.x, y: p.y });
}

// ---- Curing ---------------------------------------------------------------

function remove(s, list, o) {
  const i = list.indexOf(o);
  if (i < 0) return;
  list.splice(i, 1);
  s.world.destroyBody(o.body);
}

function give(s, who, amount) {
  const { z } = who, kind = ZOMBIES[z.type];
  if (z.kind !== 'zombie') return;
  const p = who.body.getPosition();
  const at = { x: p.x, y: p.y, angle: who.body.getAngle(), who };
  if (!dose(z, amount)) { s.events.push({ type: 'dose', ...at }); return; }
  remove(s, s.folk, who);
  if (z.kind === 'shooed') { s.events.push({ type: 'shoo', ...at }); return; }
  s.cures += 1;
  s.combo += 1;
  s.flingCures += 1;
  s.bestCombo = Math.max(s.bestCombo, s.combo);
  if (kind.joins) { s.events.push({ type: 'internJoins', ...at }); return; }
  const amountPaid = saleValue({ spend: kind.spend, combo: s.combo, early: s.flingCures >= RULES.bulk });
  s.till += amountPaid;
  s.events.push({ type: 'cure', ...at, amount: amountPaid, inOne: s.flingCures });
}

function handleTouches(s) {
  for (const [a, b] of s.touches.splice(0)) {
    for (const [one, other] of [[a, b], [b, a]]) {
      if (one?.kind === 'tablet' && one === s.tablet) {
        one.landed ??= one.age;
        one.bounces += 1;
        if (other?.kind === 'folk' && one.age - (one.touched.get(other) ?? -1) > 0.35) {
          one.touched.set(other, one.age);
          give(s, other, MEDICINES[one.med].touch);
        }
        if (other?.what === 'keg') other.fuse ??= 0.12;
      }
      if (one?.kind === 'foam' && !one.gone) {
        if (other?.kind === 'folk' && other.z.kind === 'zombie') { one.gone = true; give(s, other, RULES.blobDose); }
        if (other?.what === 'keg') other.fuse ??= 0.2;
      }
    }
  }
}

function handleKnocks(s) {
  for (const [a, b, hit] of s.knocks.splice(0)) {
    for (const [one, other] of [[a, b], [b, a]]) {
      const smash = other?.kind === 'tablet' ? MEDICINES[other.med].smash : 1;
      if (one?.kind === 'thing' && s.things.includes(one)) {
        if (one.what === 'keg' && hit > 3) one.fuse ??= 0.12;
        const hurt = hit * smash - 0.8;
        if (hurt <= 0 || one.hp === Infinity) continue;
        one.hp -= hurt;
        if (one.hp > 0) continue;
        const p = one.body.getPosition();
        s.events.push({ type: 'break', what: one.what, x: p.x, y: p.y, w: one.w, h: one.h, angle: one.body.getAngle() });
        remove(s, s.things, one);
      }
      if (one?.kind === 'folk' && hit > 1.6 && s.time - one.lastTouch > 1) {
        one.lastTouch = s.time;
        const p = one.body.getPosition();
        s.events.push({ type: 'bonk', x: p.x, y: p.y, who: one });
      }
    }
    if (hit > 1.2 && [a, b].some((o) => o?.kind === 'tablet')) s.events.push({ type: 'thud', hit });
  }
}

/** Zombies still to cure. Bin chickens don't count. */
export const patients = (s) => s.folk.filter((f) => !ZOMBIES[f.z.type].steals);

// ---- The clock ------------------------------------------------------------

/** Advance by exactly STEP seconds. */
export function step(s) {
  physics(s);
  handleTouches(s);
  handleKnocks(s);

  if (s.tablet) {
    const t = s.tablet, m = MEDICINES[t.med], p = t.body.getPosition();
    t.age += STEP;
    if (t.inWater && t.wetAt === null) { t.wetAt = t.age; s.events.push({ type: 'plop', x: p.x }); }
    const due = (t.landed !== null && t.age - t.landed > (m.shower ? 0 : RULES.fuse)) || (t.wetAt !== null && t.age - t.wetAt > RULES.wetFuse);
    if (p.x > 16 || p.x < -4 || t.age > 9) endTablet(s);
    else if (m.foam) { if (due) fizz(s); }
    else if (t.wetAt !== null || t.bounces > m.bounces || (t.landed !== null && t.body.getLinearVelocity().length() < 0.6)) endTablet(s);
  }
  for (const b of s.foam) {
    b.age += STEP;
    if (b.age > b.life) b.gone = true;
  }
  for (const b of s.foam.filter((o) => o.gone)) remove(s, s.foam, b);
  for (const t of [...s.things]) {
    if (t.fuse !== null && (t.fuse -= STEP) <= 0) eruptKeg(s, t);
    else if (t.body.getPosition().y < -5) remove(s, s.things, t);
  }

  s.quiet = s.tablet || s.foam.length || s.things.some((t) => t.fuse !== null) ? 0 : s.quiet + STEP;
  if (s.phase !== 'play') return;
  if (!patients(s).length) finish(s, true);
  else if (!s.tray.length && s.quiet > 0.7) finish(s, false);
}

function endTablet(s) {
  const p = s.tablet.body.getPosition();
  s.events.push({ type: 'dissolve', x: p.x, y: p.y });
  s.world.destroyBody(s.tablet.body);
  s.tablet = null;
}

function finish(s, won) {
  s.phase = won ? 'won' : 'lost';
  if (won) {
    s.marks = marksFor(s.level, s.flings);
    s.spare = s.tray.length * RULES.spare;
    s.till += s.spare;
  }
  for (const f of s.folk) {
    const { steals } = ZOMBIES[f.z.type];
    if (!steals) continue;
    const amount = Math.min(s.till, steals);
    s.till -= amount;
    s.stolen += amount;
  }
  s.events.push({ type: won ? 'won' : 'lost' });
}

/** Maximum Daily Dose: foam bursts over everyone still to cure, and gives each
 *  of them half their course, or 40% of a boss's. So anyone fresh still needs
 *  a fling, and anyone half done is cured. */
export function legend(s) {
  if (s.phase !== 'play') return false;
  s.events.push({ type: 'legend' });
  for (const f of patients(s)) give(s, f, f.z.maxDoses * (ZOMBIES[f.z.type].boss ? 0.4 : 0.5));
  return true;
}
