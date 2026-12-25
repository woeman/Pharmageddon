// Plays Bitter Pill with pretend players and prints how each shift goes.
// npm run balance:match            every shift
// npm run balance:match 200 s6     200 games of one shift
import { createShop, swipe, pestle, moves } from '../src/modes/match/sim.js';
import { SHIFTS, lateNight } from '../src/modes/match/config.js';

export function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// How many of the possible swipes each player notices before taking the best.
const PLAYERS = { distracted: 2, casual: 5, keen: 14 };

export function play(shift, sees, rng, options = {}) {
  const g = createShop(shift, { rng, ...options });
  let turns = 0;
  while (g.phase === 'open' && turns < 400) {
    if (g.charge >= 1 && sees > 2) {
      const front = [...g.folk].sort((a, b) => b.pos - a.pos)[0];
      const med = front?.needs.find((n) => n.left > 0)?.med, i = g.cells.findIndex((p) => p && p.med === med);
      if (med && i >= 0) { pestle(g, i); continue; }
    }
    const all = moves(g);
    let best = null;
    for (let k = 0; k < sees; k++) { const m = all[Math.floor(rng() * all.length)]; if (!best || m.score > best.score) best = m; }
    swipe(g, best.a, best.way);
    turns++;
  }
  return { g, turns };
}

if (process.argv[1]?.endsWith('match.js')) {
  const games = Number(process.argv[2]) || 60, only = process.argv[3];
  const list = [...SHIFTS, { ...lateNight(0), id: 'late1' }, { ...lateNight(5), id: 'late6' }, { ...lateNight(12), id: 'late13' }];
  for (const shift of list.filter((s) => !only || s.id === only)) {
    const line = Object.entries(PLAYERS).map(([name, sees]) => {
      let won = 0, clean = 0, turns = 0, till = 0;
      for (let k = 0; k < games; k++) {
        const r = play(shift, sees, seeded(k * 7919 + 13));
        if (r.g.phase === 'won') { won++; if (r.g.hinges === r.g.maxHinges) clean++; }
        turns += r.turns; till += r.g.till;
      }
      const pc = (n) => `${Math.round((n / games) * 100)}%`.padStart(4);
      return `${name} ${pc(won)} won ${pc(clean)} clean ${String(Math.round(turns / games)).padStart(3)} moves $${String(Math.round(till / games)).padStart(3)}`;
    });
    console.log(`${shift.id.padEnd(7)}${line.join(' | ')}`);
  }
}
