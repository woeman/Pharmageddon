// Plays Pop Goes the Blister with simulated players of different skill and
// prints how far they get. Run it after changing src/modes/swipe/config.js.
import { createSwipe, startSession, step, swipe, strokeSpent, takeSample } from '../src/modes/swipe/sim.js';
import { createPlayer } from '../src/modes/swipe/player.js';
import { SESSIONS } from '../src/modes/swipe/config.js';
import { seeded } from './balance.js';

const WISHES = ['restock', 'hands', 'strength', 'bulk', 'avo', 'thumb', 'golden', 'floor', 'gloves', 'loyalty'];
export const PLAYERS = {
  sleepy: { rate: 0.7, wobble: 7, care: 0.4, aim: 0.3 },
  newbie: { rate: 1.0, wobble: 5, care: 0.6, aim: 0.5 },
  decent: { rate: 1.5, wobble: 3.5, care: 0.8, aim: 0.8 },
  sharp: { rate: 2.2, wobble: 2, care: 0.95, aim: 0.95 },
};

/** The cheat: scribbles all over the sky, lifting only when a swipe runs dry. */
function scribbler(rng) {
  let x = 0, y = 60, stroke = 1;
  return { step(s, dt) {
    const nx = Math.sin(s.time * 9) * (s.width / 2 - 6), ny = 60 + Math.sin(s.time * 5.3 + rng() * 0.1) * 38;
    if (strokeSpent(s, stroke)) stroke += 1;
    swipe(s, stroke, x, y, nx, ny); x = nx; y = ny;
  } };
}

export function play(player, seed, width = 74) {
  const rng = seeded(seed);
  const s = createSwipe({ rng, width });
  const hand = player === 'scribble' ? scribbler(rng) : createPlayer(player, rng);
  const log = [];
  let clock = 0;
  while (s.phase !== 'closed' && s.phase !== 'won') {
    startSession(s);
    while (s.phase === 'session' && clock < 3000) {
      hand.step(s, 1 / 60); step(s, 1 / 60); clock += 1 / 60; s.events.length = 0;
    }
    log.push(`${s.session}:${s.shelves}/$${s.till}`);
    if (s.phase !== 'samples') break;
    takeSample(s, WISHES.find((w) => s.offer.includes(w)));
  }
  return { won: s.phase === 'won', session: s.session, seconds: Math.round(clock), log, s };
}

if (process.argv[1]?.endsWith('balance-swipe.js')) {
  const width = Number(process.argv.find((a) => a.startsWith('--width='))?.slice(8) ?? 74);
  for (const [name, player] of [...Object.entries(PLAYERS), ['cheat', 'scribble']]) {
    const runs = Array.from({ length: 40 }, (_, i) => play(player, i + 1, width));
    const avg = (f) => (runs.reduce((n, r) => n + f(r), 0) / runs.length).toFixed(1);
    const closed = SESSIONS.map((_, i) => runs.filter((r) => !r.won && r.session === i + 1).length);
    console.log(`${name.padEnd(7)} wins ${avg((r) => r.won * 100)}%  takings $${avg((r) => r.s.takings)}  ${avg((r) => r.seconds)}s  whole packs ${avg((r) => r.s.courses)} (${avg((r) => r.s.oneStrokes)} in one)  toads ${avg((r) => r.s.licked)}  closed on session 1-8: ${closed.join(' ')}`);
    if (process.argv.includes('-v')) console.log('   ', runs[0].log.join('  '));
  }
}
