// Replacement Bus Service. opts: route (0 to 8), skill { slip, late, skips }
import { createPlayer } from '../../modes/runner/player.js';

export const loaded = () => window.busGame;
export default async function play({ opts, each, until, wait, left, ready, rng }) {
  const { begin, legend } = window.busGame, g = () => window.busGame.game;
  let me;
  const start = () => { begin(opts.route ?? 3); me = createPlayer({ slip: 0.03, late: 0.02, ...opts.skill, rng }); };
  start();
  each((dt) => { if (g().phase === 'run' && !legend.busy) me(g(), dt); });
  each(() => { if (legend.full && !legend.busy && g().folk.filter((f) => f.state === 'sick' && f.z > g().z && f.z < g().z + 40).length > 3) legend.use(); });
  await wait(0.15);
  ready();
  await until(() => {
    if (g().phase === 'lost' && left() > 15) start();
    return g().phase === 'won' || left() < 0;
  }, 600);
  if (g().phase === 'won') await wait(2);
}
