// Plays Herbs & Spite with simulated gardeners of different skill and prints
// how often they get through each night. Run it after changing
// src/modes/garden/config.js. Add a night's number to check just that one.
import { createGarden, step, plant, pull, whyNot, golden, sendSione, tapCone, tapBird, tapCustomer, cellAt, colsOf } from '../src/modes/garden/sim.js';
import { NIGHTS, HERBS, ROWS, overtime } from '../src/modes/garden/config.js';
import { seeded } from './balance.js';

// think: seconds between decisions. wits: how often the best move is seen.
// grudges: how many grudgeworts they like. mixes: whether they use companions.
export const GARDENERS = {
  idle: null,
  sleepy: { think: 4, wits: 0.45, grudges: 1, mixes: false },
  newbie: { think: 2.4, wits: 0.65, grudges: 3, mixes: false },
  decent: { think: 1.4, wits: 0.85, grudges: 5, mixes: true },
  sharp: { think: 0.8, wits: 0.97, grudges: 6, mixes: true },
  petals: { think: 0.8, wits: 0.97, grudges: 5, mixes: false, only: ['feverphew', 'grudgewort'] },
};

export const herbsFor = (n) => NIGHTS.slice(0, n + 1).map((x) => x.herb).filter(Boolean);

function decide(s, who, rng) {
  const cone = s.cones[0]; if (cone && rng() < who.wits) { tapCone(s, cone); return; }
  const bird = s.birds.find((b) => b.state === 'perched'); if (bird && rng() < who.wits) { tapBird(s, bird); return; }
  const tip = s.folk.find((z) => z.kind === 'customer' && !z.tipped); if (tip && rng() < 0.3) tapCustomer(s, tip);
  const zs = s.folk.filter((z) => z.kind === 'zombie');
  const worst = zs.reduce((a, z) => Math.max(a, z.y), -1);
  if (s.charge >= 1 && (zs.length > 8 || worst > 4.5)) { golden(s); return; }
  const all = s.cells.filter(Boolean);
  const bare = !s.herbs.includes('feverphew'); // the first night is all mint
  const wild = all.find((h) => h.wild); if (wild && !bare && rng() < 0.4) { pull(s, wild.c, wild.r); return; }
  const can = (k) => s.herbs.includes(k) && (!who.only || who.only.includes(k)) && s.rest[k] <= 0 && s.spite >= HERBS[k].cost;
  const has = (c, k) => all.filter((h) => h.c === c && h.kind === k).length;
  const cols = colsOf(s);
  const danger = (c) => zs.filter((z) => Math.abs(z.x - c) < (z.type === 'bodycorp' ? 1.5 : 0.5)).reduce((n, z) => n + (z.doses + z.hat) * (0.6 + Math.max(0, z.y) * 0.35), 0);
  const power = (c) => has(c, 'feverphew') * 1 + has(c, 'teatree') * 1.6 + has(c, 'hurtle') * 1.4 + 0.3;
  const byNeed = [...cols].sort((a, b) => danger(b) / power(b) - danger(a) / power(a));
  const target = rng() < who.wits ? byNeed[0] : cols[Math.floor(rng() * cols.length)];
  const put = (k, c, rows) => {
    const free = rows.filter((r) => !whyNot(s, k, c, r));
    if (!free.length) return false;
    const score = (r) => (who.mixes ? new Set([[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].map(([x, y]) => cellAt(s, x, y)?.kind).filter((o) => o && o !== k)).size : 0);
    free.sort((a, b) => score(b) - score(a));
    return !!plant(s, k, c, free[0]);
  };
  if (s.sione && s.sione.rest <= 0 && worst > 4) sendSione(s, zs.find((z) => z.y === worst).x);
  const close = zs.filter((z) => z.y > 3.2);
  if (can('thyme') && close.length >= 2) { const z = close[0]; if (put('thyme', z.x, [Math.floor(z.y) - 1, Math.floor(z.y), Math.floor(z.y) + 1].filter((r) => r >= 0 && r < ROWS))) return; }
  const grudges = all.filter((h) => h.kind === 'grudgewort').length;
  const calm = danger(byNeed[0]) / power(byNeed[0]) < 14;
  if (can('grudgewort') && grudges < who.grudges && calm) {
    for (const c of [...cols].sort(() => rng() - 0.5)) if (put('grudgewort', c, [5, 4])) return;
  }
  const front = zs.filter((z) => z.x === target && z.y < 2.4).length;
  if (can('aloe') && front && has(target, 'aloe') < 1 && has(target, 'feverphew') && rng() < 0.6 && put('aloe', target, [2])) return;
  if (can('chamomild') && has(target, 'chamomild') < 1 && has(target, 'feverphew') && rng() < 0.3 && put('chamomild', target, [3, 2])) return;
  if (can('hurtle') && has(target, 'hurtle') < 2 && put('hurtle', target, [5, 4, 3])) return;
  if (can('teatree') && has(target, 'teatree') < 1 && zs.some((z) => z.hat > 0 && z.x === target) && put('teatree', target, [3, 2])) return;
  if (can('mint') && (bare ? has(target, 'mint') < 2 : !all.some((h) => h.kind === 'mint') && rng() < 0.3) && put('mint', target, [3, 2, 4])) return;
  if (can('feverphew')) { if (danger(target) > 0 || s.spite > 200) put('feverphew', target, [4, 3, 5, 2]); }
}

export function play(who, night, seed, options = {}) {
  const rng = seeded(seed);
  const s = createGarden(night, { rng, ...options });
  const player = typeof who === 'string' ? GARDENERS[who] : who;
  let next = 1;
  while (s.phase === 'night' && s.time < 600) {
    step(s, 1 / 30); s.events.length = 0;
    if (player && s.time >= next) { next = s.time + player.think * (0.7 + rng() * 0.6); decide(s, player, rng); }
  }
  return s;
}

export const decideFor = (s, who) => decide(s, who, Math.random);

if (globalThis.process?.argv[1]?.endsWith('garden.js')) {
  const only = Number(process.argv[2]) || 0;
  const plans = [...NIGHTS, overtime(0), overtime(3), overtime(6)];
  console.log('wins % / palings left / seconds, for each gardener with an empty shed');
  console.log('night'.padEnd(26) + Object.keys(GARDENERS).map((n) => n.padEnd(15)).join(''));
  plans.forEach((night, i) => {
    if (only && i + 1 !== only) return;
    const row = Object.keys(GARDENERS).map((name) => {
      const runs = Array.from({ length: name === 'idle' ? 4 : 24 }, (_, seed) => play(name, night, seed + 1, { herbs: herbsFor(i), sione: i > 6 }));
      const avg = (f) => runs.reduce((n, r) => n + f(r), 0) / runs.length;
      return `${Math.round(avg((r) => (r.phase === 'won') * 100))}/${avg((r) => r.palings).toFixed(1)}/${Math.round(avg((r) => r.time))}`.padEnd(15);
    });
    console.log(`${i + 1} ${night.title}`.padEnd(26) + row.join(''));
  });
}
