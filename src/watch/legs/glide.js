// Coat Tails. opts: round (0 to 8), skill { slip, late }
import { createPlayer } from '../../modes/glide/player.js';

export const loaded = () => window.glideGame;
export default async function play({ opts, each, until, wait, left, ready, rng }) {
  const { begin, legend } = window.glideGame, g = () => window.glideGame.game;
  window.glideGame.robot = true;
  let me;
  const start = () => { begin(opts.round ?? 5); me = createPlayer({ late: 0.04, slip: 0.1, ...opts.skill, rng }); };
  start();
  each((dt) => { if (g().phase === 'run' && !legend.busy) me(g(), dt); });
  each(() => { if (legend.full && !legend.busy && g().time > 12) legend.use(); });
  await wait(0.15);
  ready();
  await until(() => {
    if (g().phase === 'lost' && left() > 15) start();
    return g().phase === 'won' || left() < 0;
  }, 600);
  if (g().phase === 'won') await wait(2.2);
}
