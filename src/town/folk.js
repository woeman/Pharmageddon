// The people and birds about town: how they wander, and how they are cured.
// No drawing. `rng` can be seeded for tests.
import { ZOMBIES, makeZombie, dose } from '../shared/zombies.js';
import { WORLD, INTERN_SPOTS } from './layout.js';
import { move, nearestFree } from './walk.js';
import { quickSampler, PATH } from './terrain.js';

// Which walking sprites each kind of zombie uses.
const LOOKS = { shuffler: 'bowls', jogger: 'gym', tradie: 'tradie', sunburnt: 'tourist' };
const TYPES = Object.keys(LOOKS);
const STROLL = { shuffler: 11, jogger: 24, tradie: 13, sunburnt: 14 };
const CROWD = 20, STAYS = 45; // zombies about town, and seconds a cured one hangs about
export const THROW = 84; // how far he can throw a dose

export function createFolk(grid, { rng = Math.random, rescued = () => false } = {}) {
  const ground = quickSampler();
  const folk = [], birds = [], events = [];
  let nextId = 1;

  function pathSpot(away) {
    for (let i = 0; i < 400; i++) {
      const x = 40 + rng() * (WORLD.w - 80), y = 80 + rng() * (WORLD.h - 120);
      if (ground.at(x, y) === PATH && grid.clear(x, y) && (!away || Math.hypot(away.x - x, away.y - y) > 330)) return { x, y };
    }
    return { x: 880, y: 700 };
  }
  function add(type, at, extra = {}) {
    const z = makeZombie(type, nextId++, rng);
    Object.assign(z, { look: LOOKS[type], x: at.x, y: at.y, home: { ...at }, roam: 90, goal: null, wait: rng() * 3, face: rng() * 6.28, going: false, age: 0, hit: 0 }, extra);
    folk.push(z);
    return z;
  }
  for (let i = 0; i < CROWD; i++) add(TYPES[i % TYPES.length], pathSpot(i < 6 ? null : { x: 880, y: 700 }));
  for (const [name, [x, y]] of Object.entries(INTERN_SPOTS)) {
    if (rescued(name)) continue;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      add(TYPES[(i + name.length) % 4], nearestFree(grid, x + Math.cos(a) * 30, y + Math.sin(a) * 22) ?? { x, y }, { guards: name, roam: 26 });
    }
  }
  for (let i = 0; i < 12; i++) { const at = pathSpot(); birds.push({ id: i, ...at, face: rng() < 0.5 ? -1 : 1, state: 'idle', t: rng() * 4, lift: 0 }); }

  function wander(p, dt, speed, hero) {
    p.wait -= dt;
    p.going = false;
    const near = hero ? Math.hypot(hero.x - p.x, hero.y - p.y) : 1e9;
    let goal = p.goal;
    if (p.kind === 'zombie' && !p.guards && near < 100) goal = near > 24 ? hero : null; // it wants brunch, or him
    else if (!goal || p.wait < -14) {
      if (p.wait > 0) return;
      const a = rng() * Math.PI * 2, d = p.roam * (0.3 + rng() * 0.7);
      goal = p.goal = { x: p.home.x + Math.cos(a) * d, y: p.home.y + Math.sin(a) * d * 0.7 };
      p.wait = 0;
      if (!grid.clear(goal.x, goal.y)) { p.goal = null; p.wait = 0.2; return; }
    }
    if (!goal) return;
    const dx = goal.x - p.x, dy = goal.y - p.y, d = Math.hypot(dx, dy);
    if (d < 3) { p.goal = null; p.wait = 1 + rng() * 4; return; }
    p.face = Math.atan2(dy, dx);
    p.going = move(grid, p, (dx / d) * speed * dt, (dy / d) * speed * dt);
    if (!p.going) { p.goal = null; p.wait = 0.5 + rng(); }
  }

  return {
    folk, birds, events,
    step(dt, hero, running) {
      for (const p of folk) {
        p.age += dt;
        p.hit = Math.max(0, p.hit - dt * 4);
        wander(p, dt, p.kind === 'zombie' ? STROLL[p.type] : 24, hero);
        // Cured people head home once he's out of sight, and new zombies turn up elsewhere.
        if (p.kind === 'customer' && p.age > STAYS && Math.hypot(p.x - hero.x, p.y - hero.y) > 330) p.gone = true;
      }
      for (let i = folk.length - 1; i >= 0; i--) if (folk[i].gone) folk.splice(i, 1);
      while (folk.filter((p) => !p.guards && !p.gone).length < CROWD) add(TYPES[Math.floor(rng() * TYPES.length)], pathSpot(hero));
      for (const b of birds) {
        b.t -= dt;
        const dx = b.x - hero.x, dy = b.y - hero.y, near = Math.hypot(dx, dy);
        if (b.state !== 'fly' && near < (running ? 52 : 26)) {
          b.state = 'fly'; b.t = 1.6 + rng(); b.vx = (dx / (near || 1)) * 90 + 20; b.vy = (dy / (near || 1)) * 60 - 20; b.face = b.vx > 0 ? 1 : -1;
          events.push({ type: 'shoo', b });
        }
        if (b.state === 'fly') {
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.lift = Math.min(46, b.lift + 70 * dt);
          if (b.t < 0) { const at = pathSpot(hero); Object.assign(b, at, { state: 'idle', t: 2, lift: 0 }); }
        } else if (b.t < 0) {
          b.state = ['idle', 'peck', 'walk', 'peck'][Math.floor(rng() * 4)];
          b.t = 0.8 + rng() * 2.5;
          if (b.state === 'walk') b.face = rng() < 0.5 ? -1 : 1;
        } else if (b.state === 'walk' && !move(grid, b, b.face * 12 * dt, 0)) b.face *= -1;
      }
    },
    /** The closest zombie he could dose from here. */
    target(hero, reach = THROW) {
      let best = null, near = reach;
      for (const p of folk) { if (p.kind !== 'zombie') continue; const d = Math.hypot(p.x - hero.x, (p.y - hero.y) * 1.2); if (d < near) { near = d; best = p; } }
      return best;
    },
    /** A dose lands. Returns what the cured customer pays, or 0 if it isn't cured yet. */
    dose(z, amount = 1) {
      if (z.kind !== 'zombie') return 0;
      z.hit = 1;
      if (!dose(z, amount)) return 0;
      z.age = 0; z.goal = null; z.wait = 2.4;
      events.push({ type: 'cure', z });
      const { guards } = z;
      if (guards && !folk.some((p) => p.guards === guards && p.kind === 'zombie')) events.push({ type: 'freed', name: guards });
      return ZOMBIES[z.type].spend;
    },
    guarded: (name) => folk.some((p) => p.guards === name && p.kind === 'zombie'),
  };
}
