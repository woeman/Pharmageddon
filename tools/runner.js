// Runs Replacement Bus Service with pretend players of three skills, to check
// how hard it is. Usage: node tools/runner.js [games] [route id]
import { fileURLToPath } from 'node:url';
import { ROUTES, ENDLESS } from '../src/modes/runner/config.js';
import { createRun, step } from '../src/modes/runner/sim.js';
import { createPlayer } from '../src/modes/runner/player.js';
import { seeded } from '../src/town/layout.js';

export const SKILLS = { new: { slip: 0.3, late: 0.22 }, fair: { slip: 0.13, late: 0.1 }, sharp: { slip: 0.02, late: 0 }, greedy: { slip: 0.02, late: 0, skips: 20 } };
export function play(route, skill, seed, options = {}, limit = 900) {
  const s = createRun(route, { rng: seeded(seed), ...options }), player = createPlayer({ ...skill, rng: seeded(seed + 99) });
  s.why = {};
  while (s.phase === 'run' && s.time < limit) {
    player(s, 1 / 60); step(s, 1 / 60);
    for (const e of s.events.splice(0)) if (e.type === 'crash') s.why[e.how] = (s.why[e.how] ?? 0) + 1;
  }
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const games = Number(process.argv[2]) || 60, only = process.argv[3];
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const route of [...ROUTES, ENDLESS].filter((r) => !only || r.id === only)) {
    for (const [name, skill] of Object.entries(SKILLS)) {
      const runs = Array.from({ length: games }, (_, i) => play(route, skill, i * 31 + 7)), of = (f) => mean(runs.map(f));
      const why = {};
      for (const s of runs) for (const [k, n] of Object.entries(s.why)) why[k] = (why[k] ?? 0) + n / games;
      const won = runs.filter((s) => s.phase === 'won').length;
      console.log(`${route.id.padEnd(8)}${name.padEnd(7)}${route.endless ? `${of((s) => s.passed).toFixed(1)} stops` : `won ${Math.round((won / games) * 100)}%`.padEnd(9)} ${Math.round(of((s) => s.time))}s, ${of((s) => s.clock).toFixed(0)}s spare  $${Math.round(of((s) => s.till))}  cured ${of((s) => s.cures).toFixed(0)}  longest ${of((s) => s.longest).toFixed(0)}  crashes ${of((s) => s.crashes).toFixed(1)} ${JSON.stringify(Object.fromEntries(Object.entries(why).map(([k, n]) => [k, +n.toFixed(1)])))}`);
    }
  }
}
