// Plays Exact Change with pretend players and prints how each night goes.
// npm run balance:stealth, or add a number of games and a night: npm run balance:stealth 20 n4
import { fileURLToPath } from 'node:url';
import { NIGHTS, FOLK, RULES, lateNight } from '../src/modes/stealth/config.js';
import { createNight, step, act, context, throwCoin, countForMe, leaveNote, stopCounting, lightOf, listDone, marks, pay, clear, turnTo, footsteps, isWet, behind } from '../src/modes/stealth/sim.js';

export function seeded(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A pretend player. `care` from 0 to 1 is how much they respect the lights, `react` how often they think again. */
export function player(game, { care = 1, react = 0.2, greedy = 0.5, rng = Math.random } = {}) {
  const f = game.floor, W = f.w;
  let think = 0, go = { x: 0, y: 0 }, waited = 0, threwAt = -9;
  const danger = new Float32Array(f.w * f.h);
  function survey() {
    danger.fill(0);
    for (const z of game.folk) {
      const reach = lightOf(game, z);
      if (z.state === 'cured' || z.state === 'asleep' || z.state === 'stun') continue;
      for (let i = 0; i < danger.length; i++) {
        if (f.solid[i]) continue;
        const s = { x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 }, d = Math.hypot(s.x - z.x, s.y - z.y);
        if (d > FOLK[z.type].range + 2) continue;
        const off = Math.abs(turnTo(z.face, Math.atan2(s.y - z.y, s.x - z.x))), lit = d < reach + 0.4 && off < FOLK[z.type].wide + 0.12;
        if (!clear(f, z, s)) continue;
        if (lit) danger[i] += 40; else if (off < FOLK[z.type].wide + 0.35 && d < FOLK[z.type].range + 1.6) danger[i] += 9; else if (d < 1.6 && z.type !== 'camera' && !behind(game, z)) danger[i] += 14;
      }
    }
  }
  /** Cheapest way to any of the goals: returns the first step's tile and what it costs. */
  function route(goals) {
    const cost = new Float32Array(danger.length).fill(Infinity), open = [], start = Math.floor(game.hero.y) * W + Math.floor(game.hero.x);
    for (const g of goals) { cost[g] = 0; open.push(g); }
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i;
      const c = open.splice(k, 1)[0];
      if (c === start) break;
      for (const d of [1, -1, W, -W]) {
        const n = c + d;
        if (n < 0 || n >= danger.length || f.solid[n]) continue;
        const v = cost[c] + 1 + danger[c] * care;
        if (v < cost[n]) { if (cost[n] === Infinity) open.push(n); cost[n] = v; }
      }
    }
    let best = start;
    for (const d of [1, -1, W, -W]) if (cost[start + d] < cost[best]) best = start + d;
    return { cell: best, cost: cost[start], start };
  }
  const beside = (o) => [1, -1, W, -W].map((d) => Math.floor(o.y) * W + Math.floor(o.x) + d).filter((c) => c >= 0 && c < f.solid.length && !f.solid[c]);
  return function decide(dt) {
    const h = game.hero;
    if (game.counting) { if (!game.counting.auto && !countForMe(game)) leaveNote(game); return { x: 0, y: 0 }; }
    if ((think -= dt) > 0) return go;
    think = react * (0.7 + rng() * 0.6);
    survey();
    const chased = game.folk.filter((z) => z.state === 'chase'), c = context(game);
    if (h.posing) { if (!chased.length && !game.folk.some((z) => z.state === 'curious' && Math.hypot(z.x - h.x, z.y - h.y) < 5)) act(game); return (go = { x: 0, y: 0 }); }
    if (c?.kind === 'dose' && (c.sure || c.z.state === 'chase')) act(game);
    else if (c?.kind === 'shoo') act(game);
    else if (c?.kind === 'pay' && !chased.length && danger[Math.floor(h.y) * W + Math.floor(h.x)] < 20) { act(game); return (go = { x: 0, y: 0 }); }
    if (chased.length) {
      if (c?.kind === 'pose' && chased.every((z) => Math.hypot(z.x - h.x, z.y - h.y) > RULES.poseSeen + 0.2)) { act(game); return (go = { x: 0, y: 0 }); }
      let best = null, top = -Infinity;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2; let far = 0;
        while (far < 4 && !f.solid[Math.floor(h.y + Math.sin(a) * (far + 0.4)) * W + Math.floor(h.x + Math.cos(a) * (far + 0.4))]) far += 0.4;
        const p = { x: h.x + Math.cos(a) * far, y: h.y + Math.sin(a) * far }, score = Math.min(...chased.map((z) => Math.hypot(z.x - p.x, z.y - p.y) + (clear(f, z, p) ? 0 : 3)));
        if (far > 0.5 && score > top) { top = score; best = a; }
      }
      return (go = best === null ? { x: 0, y: 0 } : { x: Math.cos(best), y: Math.sin(best) });
    }
    // Where to? Somebody to cure, the next thing on the list, or the door.
    const goals = [];
    const prey = game.folk.filter((z) => z.type !== 'camera' && !['cured', 'retreat'].includes(z.state) && (z.type === game.plan.mustCure || z.type === 'intern' || rng() < greedy) && (behind(game, z) || z.state === 'asleep') && Math.hypot(z.x - h.x, z.y - h.y) < (z.type === game.plan.mustCure ? 30 : 6));
    const list = game.supplies.filter((s) => !s.paid);
    if (game.doses > 0 && prey.length) goals.push(...prey.map((z) => Math.floor(z.y) * W + Math.floor(z.x)));
    else if (list.length) goals.push(...list.flatMap(beside));
    else if (listDone(game)) goals.push(...f.exit.map((e) => Math.floor(e.y) * W + Math.floor(e.x)));
    else { const boss = game.folk.find((z) => z.type === game.plan.mustCure); goals.push(...(boss.path ?? []).map((p) => Math.floor(p.y) * W + Math.floor(p.x))); }
    const coin = game.coins.find((o) => o.air === 0 && Math.hypot(o.x - h.x, o.y - h.y) < 4 && clear(f, h, o));
    if (coin && danger[Math.floor(coin.y) * W + Math.floor(coin.x)] < 5) goals.splice(0, goals.length, Math.floor(coin.y) * W + Math.floor(coin.x));
    const way = route(goals), here = danger[way.start], there = danger[way.cell];
    if (there * care > 8 && there >= here) {
      waited += react;
      const side = [1, -1, W, -W].map((d) => way.start + d).filter((n) => !f.solid[n]).sort((a, b) => danger[a] - danger[b])[0];
      if (waited > 5 && game.time - threwAt > 9 && game.purse.length > 3) {
        const z = game.folk.filter((o) => o.type !== 'camera' && o.state === 'patrol').sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
        if (z) { const a = Math.atan2(z.y - h.y, z.x - h.x) + (rng() < 0.5 ? 0.9 : -0.9); throwCoin(game, game.purse.includes(50) ? 50 : game.purse[Math.floor(rng() * game.purse.length)], h.x + Math.cos(a) * 5, h.y + Math.sin(a) * 5); threwAt = game.time; waited = 0; }
      }
      if (waited > 14) { waited = 0; } else if (danger[side] < here) way.cell = side; else return (go = { x: 0, y: 0 });
    } else waited = Math.max(0, waited - react * 0.5);
    let gx = (way.cell % W) + 0.5 - h.x, gy = Math.floor(way.cell / W) + 0.5 - h.y;
    if (way.cell === way.start) { gx = f.exit[0].x - h.x; gy = f.exit[0].y - h.y; if (!listDone(game)) { gx = rng() - 0.5; gy = rng() - 0.5; } }
    const d = Math.hypot(gx, gy) || 1, ears = isWet(game, h.x, h.y) ? RULES.wetWalk : footsteps(game);
    const near = game.folk.some((z) => z.type !== 'camera' && z.state !== 'cured' && Math.hypot(z.x - h.x, z.y - h.y) < ears + 0.7), pace = near && rng() < care ? 0.45 : 1;
    return (go = { x: (gx / d) * pace, y: (gy / d) * pace });
  };
}

export function play(plan, options = {}) {
  const rng = seeded(options.seed ?? 1), game = createNight(plan, { rng, gear: options.gear, bao: options.bao }), decide = player(game, { ...options, rng });
  const dt = 1 / 30; let real = 0;
  while (game.phase === 'sneaking' && real < 420) { step(game, dt, decide(dt)); game.events.length = 0; real += dt; }
  return { game, real, won: game.phase === 'won', marks: marks(game), pay: pay(game) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const games = Number(process.argv[2]) || 12, only = process.argv[3];
  const crowd = { careful: { care: 1, react: 0.15, greedy: 0.7 }, casual: { care: 0.5, react: 0.35, greedy: 0.4 }, reckless: { care: 0.04, react: 0.5, greedy: 0.2 } };
  for (const plan of [...NIGHTS, { ...lateNight(3), id: 'late 4' }, { ...lateNight(14), id: 'late 15' }]) {
    if (only && plan.id !== only) continue;
    const line = Object.entries(crowd).map(([name, how]) => {
      const runs = Array.from({ length: games }, (_, i) => play(plan, { ...how, seed: i + 1 })), share = (test) => `${Math.round((runs.filter(test).length / games) * 100)}%`.padStart(4), mean = (get) => runs.reduce((a, r) => a + get(r), 0) / games;
      return `${name}: won${share((r) => r.won)} unseen${share((r) => r.marks.unseen)} all cured${share((r) => r.marks.everyone)} IOU${share((r) => !r.marks.exact && r.won)} ${Math.round(mean((r) => r.real))}s $${Math.round(mean((r) => r.pay))}`;
    });
    console.log(`${plan.id.padEnd(8)} ${line.join(' | ')}`);
  }
}
