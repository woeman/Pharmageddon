// Scripted players for The Last Dose, to see how hard each phase is.
// Run `node tools/finale.js`, or with a number of games.
import { createFight, step, useSpecial, askForHelp, retry, target, stands, fieldWidth } from '../src/modes/finale/sim.js';
import { HERO, ROOF } from '../src/modes/finale/config.js';

export const TICK = 1 / 120;
// think: seconds between decisions. off: how far out they judge things.
// ahead: how far they look. quick: how fast they really move.
// spot: how long something new goes unnoticed. gawp: how long they stare at
// the giant instead, every few seconds.
export const PLAYERS = {
  shaky: { think: 0.42, off: 34, ahead: 0.6, quick: 340, spot: 0.7, gawp: 1.1 },
  average: { think: 0.28, off: 22, ahead: 0.85, quick: 430, spot: 0.45, gawp: 0.75 },
  good: { think: 0.14, off: 9, ahead: 0.95, quick: 620, spot: 0.25, gawp: 0.3 },
};

const toward = (from, to, most) => from + Math.max(-most, Math.min(most, to - from));

/** Somebody at the controls. Call it before every step. */
export function createPlayer({ think, off, ahead, quick, spot, gawp }, rng = Math.random) {
  let wait = 0, goal = null, slip = 0, look = 4;
  return (g, dt) => {
    g.holding = g.stage === 'hold';
    if (g.stage === 'ask' && g.quiet > 1.2) askForHelp(g);
    wait -= dt; look -= dt;
    if (look <= 0) { look = 3 + rng() * 4; wait = gawp; goal = { x: g.aim?.x ?? g.hero.x, y: g.aim?.y ?? g.hero.y }; }
    if (wait <= 0) {
      wait = think * (0.7 + rng() * 0.6);
      slip = (rng() + rng() - 1) * off;
      goal = choose(g, ahead, quick, slip, spot);
    }
    const useful = g.phase !== 5 || g.mouth.open;
    if (g.charge >= 1 && useful && (g.stuff.length > 9 || g.hearts === 1 || g.phase === 5)) useSpecial(g);
    if (!g.aim) g.aim = { x: g.hero.x, y: g.hero.y };
    goal ??= { ...g.aim };
    g.aim.x = toward(g.aim.x, goal.x, quick * dt);
    g.aim.y = toward(g.aim.y, goal.y, quick * dt * 0.4);
  };
}

/** The best spot in reach: safe first, then with a clear throw at him. */
function choose(g, ahead, quick, slip, spot) {
  const h = g.hero, aim = target(g);
  const clause = g.stuff.find((s) => s.kind === 'clause' && s.y > 420);
  const reach = Math.min(560, (g.width - 460) * 0.45 + 90);
  let best = { x: h.x, y: h.y, cost: Infinity };
  for (let x = 40; x <= g.width - 40; x += 22) {
    if (Math.abs(x - h.x) > quick * 1.3) continue;
    for (const y of [ROOF.back + 6, 852, ROOF.front - 4]) {
      let cost = Math.max(0, Math.abs(x - aim.x) - reach) * 0.012 + Math.abs(x - h.x) * 0.0012 + Math.abs(y - 868) * 0.002;
      if (clause) cost += Math.min(1.6, Math.abs(x - clause.x) * 0.011);
      cost += danger(g, x, y, ahead, quick, slip, spot);
      if (cost < best.cost) best = { x, y, cost };
    }
  }
  return best;
}

/** What would hit him on the way to a spot, and once he is there. */
function danger(g, x, y, ahead, quick, slip, spot) {
  const h = g.hero, slow = g.slow > 0 ? 0.45 : 1;
  let cost = 0;
  for (let t = 0.05; t < ahead; t += 0.06) {
    const go = quick * t, hx = toward(h.x, x, go), feet = toward(h.y, y, go * 0.4), hy = feet - HERO.badge;
    for (const s of g.stuff) {
      if (s.kind === 'clause' || s.asleep || s.t < spot) continue;
      if (s.to) {
        const soon = s.air - s.t < t * slow, wide = s.kind === 'tonic' ? 98 : 70;
        if (soon && Math.abs(s.to.x - hx + slip) < wide && Math.abs(s.to.y - feet) < 34) cost += 0.7;
        continue;
      }
      const sx = s.x + s.vx * t * slow + slip, sy = s.y + s.vy * t * slow + ((s.pull ?? 0) * t * t) / 2;
      if (s.kind === 'strip') {
        if (Math.abs(sy - hy) < 32 && Math.abs(sx - hx) < s.wide / 2 + 16) cost += 1.5;
      } else if (Math.hypot(sx - hx, sy - hy) < s.r + HERO.radius + 9) cost += 1.2;
    }
    for (const p of g.puddles) if (Math.abs(p.x - hx) < p.rx + 9 && Math.abs(p.y - feet) < p.ry + 7) cost += 0.7;
    for (const s of g.shops) if (!stands(s) && s.land - s.t < t && Math.abs(s.x - hx) < 92 && feet < s.y + 56) cost += 0.8;
    for (const z of g.crowd) if (z.kind === 'zombie' && Math.abs(z.x - hx) < 42 && Math.abs(z.y - feet) < 26) cost += 0.6;
  }
  return cost;
}

/** Play the whole fight, retrying each phase until it is beaten. */
export function play({ player = 'average', width = 462, seed = 1, allies = {}, easier = true, phase = 1 } = {}) {
  let s = seed * 7919;
  const rng = () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
  const g = createFight({ width, seed, allies, phase }), control = createPlayer(PLAYERS[player], rng);
  const tries = {}, took = {}, hits = {};
  let lost = 0, from = 0;
  for (let i = 0; i < 120 * 60 * 40 && g.stage !== 'won'; i++) {
    control(g, TICK);
    step(g, TICK);
    for (const e of g.events.splice(0)) {
      if (e.type === 'phase') { from = g.time; tries[e.n] = (tries[e.n] ?? 0) + 1; }
      if (e.type === 'struck') { const by = `${g.phase} ${e.by}`; hits[by] = (hits[by] ?? 0) + 1; }
      if (e.type === 'beaten' || e.type === 'won') { took[g.phase] = g.time - from; lost = 0; }
    }
    if (g.stage === 'lost') { lost++; g.aim = null; retry(g, g.easy || (easier && lost >= 2)); }
  }
  return { won: g.stage === 'won', time: g.time, tries, took, hits, easy: g.easy, cures: g.cures, takings: g.takings };
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
function report(shape, width, player, games) {
  const all = Array.from({ length: games }, (_, i) => play({ player, width, seed: i + 1 })), hits = {};
  const of = (read) => mean(all.map(read));
  console.log(`\n${shape} (${Math.round(width)} wide), ${player}: won ${all.filter((r) => r.won).length} of ${games}, ${Math.round(of((r) => r.time))} s with retries, ${all.filter((r) => r.easy).length} took Easier, ${Math.round(of((r) => r.cures))} cures, $${Math.round(of((r) => r.takings))}`);
  for (let n = 1; n <= 5; n++) {
    const tries = all.map((r) => r.tries[n] ?? 0);
    console.log(`  phase ${n}: ${mean(tries).toFixed(2)} tries, worst ${Math.max(...tries)}, beaten in ${Math.round(of((r) => r.took[n] ?? 0))} s`);
  }
  for (const r of all) for (const [by, n] of Object.entries(r.hits)) hits[by] = (hits[by] ?? 0) + n / games;
  const worst = Object.entries(hits).sort((a, b) => b[1] - a[1]).slice(0, 9);
  console.log(`  hit by: ${worst.map(([by, n]) => `${by} ${n.toFixed(1)}`).join(', ')}`);
}

if (globalThis.process?.argv[1]?.endsWith('tools/finale.js')) {
  const games = Number(process.argv[2]) || 40;
  const shapes = { phone: fieldWidth(390, 844), 'small phone': fieldWidth(360, 640), desktop: fieldWidth(1440, 900) };
  for (const [shape, width] of Object.entries(shapes)) for (const player of Object.keys(PLAYERS)) report(shape, width, player, games);
}
