// Plays Take Two and Fling with simulated players and prints how each level
// goes. Run it after changing src/modes/fling/config.js.
import { createFling, launch, tap, step, patients, maxSpeed } from '../src/modes/fling/sim.js';
import { LEVELS, RULES, MEDICINES } from '../src/modes/fling/config.js';
import { seeded } from './balance.js';

// wobble: how far off each aim is     reads: how often they use a medicine as
// its label suggests (rain from above, big fizz beside the boat)
export const PLAYERS = {
  newbie: { wobble: 0.11, reads: 0.2 },
  decent: { wobble: 0.05, reads: 0.6 },
  sharp: { wobble: 0.015, reads: 0.85 },
};

/** The launch that passes through a target after `t` seconds. */
function lob(target, t) {
  const { x, y } = RULES.launch;
  return { vx: (target.x - x) / t, vy: (target.y - y + (RULES.gravity * t * t) / 2) / t };
}

export function play(level, player, seed, { mack = false } = {}) {
  const rng = seeded(seed * 7919 + 13);
  const s = createFling(level, { rng, mack });
  for (let i = 0; i < 60 * 120 && s.phase === 'play'; i++) {
    if (!s.tablet && s.tray.length && s.quiet > 0.4) {
      const med = s.tray[0], m = MEDICINES[med];
      const people = patients(s), who = people[Math.floor(rng() * people.length)];
      const target = { ...who.body.getPosition() };
      let tapAt = Infinity;
      if (rng() < player.reads) {
        if (m.shower) { target.y += 1.8 + rng(); tapAt = 1; }
        else if (med === 'shufflease' && rng() < 0.6) {
          const boat = s.boats.reduce((a, b) => (Math.abs(b.x - target.x) < Math.abs(a.x - target.x) ? b : a));
          target.x = boat.x + (target.x < boat.x ? -1 : 1) * (boat.w / 2 + 0.4); target.y = 0;
        } else if (m.foam && rng() < 0.4) tapAt = 0.97;
      }
      const flight = 0.95 + rng() * 0.9;
      const v = lob(target, flight), off = () => 1 + (rng() + rng() + rng() - 1.5) * 2 * player.wobble;
      const speed = Math.hypot(v.vx, v.vy);
      if (speed > maxSpeed(s)) continue;
      launch(s, v.vx * off(), v.vy * off());
      s.tapAt = s.time + flight * tapAt;
    }
    step(s);
    s.events.length = 0;
    if (s.tablet && s.time > s.tapAt) tap(s);
  }
  return { won: s.phase === 'won', flings: s.flings, till: s.till, marks: s.marks, left: patients(s).length };
}

export const report = (level, player, runs, options) => {
  const all = Array.from({ length: runs }, (_, i) => play(level, player, i + 1, options)), won = all.filter((r) => r.won);
  const mean = (list, f) => list.reduce((n, r) => n + f(r), 0) / (list.length || 1);
  return { wins: won.length / runs, flings: mean(won, (r) => r.flings), best: Math.min(...won.map((r) => r.flings)), till: mean(won, (r) => r.till), top: all.filter((r) => r.marks === 3).length / runs };
};

if (process.argv[1]?.endsWith('fling.js')) {
  const runs = Number(process.argv[2]) || 60;
  const only = process.argv[3]; // a level's id, to check just that one
  for (const [i, level] of LEVELS.entries()) {
    if (only && only !== level.id) continue;
    const cells = Object.entries(PLAYERS).map(([name, p]) => {
      const r = report(level, p, runs, { mack: i > 5 });
      return `${name} ${String(Math.round(r.wins * 100)).padStart(3)}% in ${r.flings.toFixed(1)} (best ${r.best}, 3 marks ${Math.round(r.top * 100)}%)`;
    });
    console.log(`${String(i + 1).padStart(2)} ${level.id.padEnd(10)} par ${level.par}/${level.tray.length}  ${cells.join('  ')}`);
  }
}
