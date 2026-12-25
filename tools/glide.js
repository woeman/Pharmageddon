// Flies Coat Tails with pretend players of several skills, to check how hard it
// is. Usage: node tools/glide.js [games] [round id]
import { fileURLToPath } from 'node:url';
import { ROUNDS, ENDLESS } from '../src/modes/glide/config.js';
import { createRun, step, speed } from '../src/modes/glide/sim.js';
import { createPlayer } from '../src/modes/glide/player.js';
import { seeded } from '../src/town/layout.js';

export const SKILLS = {
  never: { plan: 'never' }, always: { plan: 'always' },
  new: { plan: 'slope', late: 0.2, slip: 0.9 }, fair: { late: 0.16, slip: 0.6 }, sharp: { late: 0.05, slip: 0.05 },
};
export function play(route, skill, seed, options = {}, limit = 400) {
  const s = createRun(route, { rng: seeded(seed), ...options }), player = createPlayer({ ...skill, rng: seeded(seed + 99) });
  let sum = 0, n = 0;
  while (s.phase === 'run' && s.time < limit) { player(s, 1 / 60); step(s, 1 / 60); s.events.length = 0; sum += speed(s); n++; }
  s.mean = sum / n;
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const games = Number(process.argv[2]) || 40, only = process.argv[3];
  for (const route of [...ROUNDS, ENDLESS].filter((r) => !only || r.id === only)) for (const [name, skill] of Object.entries(SKILLS)) {
    const runs = Array.from({ length: games }, (_, i) => play(route, skill, i * 31 + 7)), of = (f) => runs.map(f).reduce((a, b) => a + b, 0) / games;
    const won = runs.filter((s) => s.phase === 'won').length;
    console.log(`${route.id.padEnd(8)}${name.padEnd(7)}${`won ${Math.round((won / games) * 100)}%`.padEnd(9)} ${of((s) => s.time).toFixed(0)}s  ${of((s) => s.x).toFixed(0)}m at ${of((s) => s.mean).toFixed(1)}  $${of((s) => s.till).toFixed(0)}  cured ${of((s) => s.cures).toFixed(0)}  longest ${of((s) => s.longest).toFixed(0)}  crisp ${of((s) => s.crisps).toFixed(0)}  crumpled ${of((s) => s.crumples).toFixed(1)}  lost ${of((s) => s.torn).toFixed(0)}  peak wet ${of((s) => s.peakWet).toFixed(2)}  highest ${of((s) => s.high).toFixed(0)}`);
  }
}
