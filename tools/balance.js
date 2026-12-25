// Plays siege defence with simulated players of different skill and prints how
// far they get. Run it after changing src/modes/siege/config.js.
import { createSiege, startShift, step, tapZombie, tapCustomer, miss, slam, buyUpgrade, upgradeBlock } from '../src/modes/siege/sim.js';
import { SHIFTS } from '../src/modes/siege/config.js';

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WISHES = ['strength', 'splash', 'training', 'pestle', 'loyalty', 'strength', 'splash', 'pestle', 'training', 'loyalty', 'pestle', 'training', 'loyalty'];

export function play(player, seed, wants = WISHES) {
  const rng = seeded(seed);
  const s = createSiege({ rng });
  const wishes = [...wants];
  let next = 0, clock = 0;
  const log = [];
  while (s.phase !== 'closed' && s.phase !== 'won') {
    startShift(s);
    while (s.phase === 'shift') {
      step(s, 1 / 30); clock += 1 / 30; s.events.length = 0;
      if (clock < next) continue;
      next = clock + (1 / player.taps) * (0.7 + rng() * 0.6);
      const near = s.folk.filter((p) => p.kind === 'zombie' && p.y > 0.05).sort((a, b) => b.y - a.y);
      if (s.charge >= 1 && (near.length > 5 || near[0]?.y > 0.75)) slam(s);
      else if (near.length && rng() > player.accuracy) miss(s);
      else if (near.length) {
        // Lesser players often chase whichever zombie catches their eye.
        const pick = rng() < player.focus ? near[0] : near[Math.floor(rng() * near.length)];
        tapZombie(s, pick.id);
      }
      else { const c = s.folk.find((p) => p.kind === 'customer' && !p.upsold); if (c) tapCustomer(s, c.id); }
    }
    log.push(`${s.shift}:${s.shelves}/$${s.till}`);
    if (s.phase !== 'shop') break;
    while (s.shelves < 3 && buyUpgrade(s, 'restock'));
    for (let i = 0; i < wishes.length;) {
      if (!upgradeBlock(s, wishes[i])) { buyUpgrade(s, wishes[i]); wishes.splice(i, 1); } else i++;
    }
    while (buyUpgrade(s, 'restock'));
  }
  return { won: s.phase === 'won', shift: s.shift, takings: s.takings, seconds: Math.round(clock), log };
}

export const PLAYERS = {
  sleepy: { taps: 1.4, accuracy: 0.8, focus: 0.3 },
  newbie: { taps: 2.2, accuracy: 0.85, focus: 0.5 },
  decent: { taps: 3.2, accuracy: 0.92, focus: 0.75 },
  sharp: { taps: 4.5, accuracy: 0.97, focus: 0.9 },
};

if (globalThis.process?.argv[1]?.endsWith('balance.js')) {
  for (const [name, player] of Object.entries(PLAYERS)) {
    const runs = Array.from({ length: 200 }, (_, i) => play(player, i + 1));
    const avg = (f) => (runs.reduce((n, r) => n + f(r), 0) / runs.length).toFixed(1);
    const reached = SHIFTS.map((_, i) => runs.filter((r) => !r.won && r.shift === i + 1).length);
    console.log(`${name.padEnd(7)} wins ${avg((r) => r.won * 100)}%  takings $${avg((r) => r.takings)}  ${avg((r) => r.seconds)}s  closed on shift 1-8: ${reached.join(' ')}`);
    if (process.argv.includes('-v')) console.log('   ', runs[0].log.join('  '));
  }
}
