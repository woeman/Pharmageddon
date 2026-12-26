// The Ibis Has Landed. opts: scene (0 to 8), skill { slip, late, keep }
import { createPlayer } from '../../modes/chase/player.js';

export const loaded = () => window.chaseGame;
export default async function play({ opts, each, until, wait, left, ready, rng }) {
  const { begin, legend } = window.chaseGame, g = () => window.chaseGame.game;
  let me;
  const start = () => { begin(opts.scene ?? 5); me = createPlayer({ slip: 0.05, late: 0.03, ...opts.skill, rng }); };
  start();
  each((dt) => { if (g().phase === 'run' && !legend.busy) me(g(), dt); });
  each(() => { if (legend.full && !legend.busy && g().view === 'back' && g().time > 8) legend.use(); });
  await wait(0.15);
  ready();
  await until(() => {
    if (g().phase === 'lost' && left() > 15) start();
    return g().phase === 'won' || left() < 0;
  }, 600);
  if (g().phase === 'won') await wait(1.6);
}
