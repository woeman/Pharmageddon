// The Last Dose. opts: manner ('careful' or 'showy'), and phases, the parts to play in
// order (1 to 5; every one of them if left out). It always tries to finish on the win:
// when time is getting short it leaves parts out, never the last.
import { MANNERS, createPlayer } from '../players/finale.js';

// About how long each part takes him, to see what still fits. The last includes the spit and the shrink.
const TAKES = { 1: 36, 2: 44, 3: 46, 4: 68, 5: 64 };

export const loaded = () => window.finale;
export default async function play({ opts, until, wait, left, ready, rng, $ }) {
  const { finale } = window, g = () => finale.game;
  const parts = [...(opts.phases ?? [1, 2, 3, 4, 5])];
  finale.robot = createPlayer(MANNERS[opts.manner] ?? MANNERS.careful, rng);
  finale.start({ phase: parts[0] });
  await wait(0.2);
  ready();
  for (;;) {
    const now = g().phase;
    await until(() => ['lost', 'won', 'outro'].includes(g().stage) || (left() < -15 && now !== 5) || left() < -45, 400);
    const { stage } = g();
    if (stage === 'won') return void await wait(1.2);
    if (stage === 'lost') {
      // He gets up again: the same part, from its start
      if (left() < 0) return void await wait(1);
      await until(() => $('#again, #gentle'), 4);
      await wait(0.4);
      $('#again').click();
      await wait(0.2);
      continue;
    }
    if (stage !== 'outro') return;
    // What still fits before the end of the show? Series B goes first, everybody turning up goes last
    parts.shift();
    for (const spare of [3, 2, 4]) if (parts.reduce((sum, n) => sum + TAKES[n], 0) > left() + 14 && parts.includes(spare) && parts.at(-1) !== spare) parts.splice(parts.indexOf(spare), 1);
    const next = parts[0];
    if (!next) return void await wait(2);
    if (next === now + 1) await until(() => g().phase !== now, 8);
    else { await wait(2.6); finale.start({ phase: next }); await wait(0.1); }
  }
}
