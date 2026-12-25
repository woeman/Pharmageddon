// Runs The Ibis Has Landed with pretend players of three skills, to check how
// hard it is. Usage: node tools/chase.js [games] [scene id]
import { fileURLToPath } from 'node:url';
import { SCENES, ENDLESS } from '../src/modes/chase/config.js';
import { createChase, step } from '../src/modes/chase/sim.js';
import { createPlayer } from '../src/modes/chase/player.js';
import { seeded } from '../src/town/layout.js';

export const SKILLS = { new: { slip: 0.3, late: 0.25 }, fair: { slip: 0.13, late: 0.12 }, sharp: { slip: 0.03, late: 0 } };
export function play(scene, skill, seed, options = {}, limit = 420) {
  const rng = seeded(seed), s = createChase(scene, { rng, ...options });
  const player = createPlayer({ ...skill, rng: seeded(seed + 99) });
  while (s.phase === 'run' && s.time < limit) { player(s, 1 / 60); step(s, 1 / 60); s.events.length = 0; }
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const games = Number(process.argv[2]) || 60, only = process.argv[3];
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  for (const scene of [...SCENES, ENDLESS].filter((c) => !only || c.id === only)) {
    for (const [name, skill] of Object.entries(SKILLS)) {
      const runs = Array.from({ length: games }, (_, i) => play(scene, skill, i * 31 + 7));
      const won = runs.filter((s) => s.phase === 'won').length;
      const how = {};
      for (const s of runs) if (s.how) how[s.how] = (how[s.how] ?? 0) + 1;
      console.log(`${scene.id.padEnd(8)}${name.padEnd(6)} ${scene.endless ? `${Math.round(mean(runs.map((s) => s.run)))} m` : `won ${Math.round((won / games) * 100)}%`.padEnd(9)} ${Math.round(mean(runs.map((s) => s.time)))}s  $${Math.round(mean(runs.map((s) => s.till)))}  cured ${mean(runs.map((s) => s.cures)).toFixed(1)}  layers left ${mean(runs.map((s) => s.layers)).toFixed(1)}  pecked ${mean(runs.map((s) => s.pecked)).toFixed(1)}  lost to ${JSON.stringify(how)}`);
    }
  }
}
