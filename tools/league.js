// Plays seasons of Locum League with simulated players and prints how far each gets.
// npm run balance:league [seasons] [grade 0-2]
import { startSeason, floorOf, couchOf, bands, locumsOn, hire, hireInto, waveOn, move, handOver, canHandOver, afterHandOver, tonight, settle, takePrize, bestSpot, trackOf, nightOf } from '../src/modes/league/run.js';
import { beat, canSlam, slam, countHabits, heat, levelPower } from '../src/modes/league/sim.js';
import { LOCUMS, RULES, W, H, HOME, LAST_NIGHT, STEPS } from '../src/modes/league/config.js';

const worth = (units) => { const c = countHabits(units); return units.reduce((s, u) => s + levelPower(u.level) * (1 + u.habits.reduce((t, h) => t + 0.22 * c[h].step, 0)), 0) + Object.values(c).reduce((s, h) => s + (STEPS.includes(h.n + 1) ? 0.15 : 0), 0); };
const fresh = (who) => ({ who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1 });

export const PLAYERS = {
  /** Hires from the front, stands people anywhere, never hands over. */
  newcomer(run, rng) {
    while (locumsOn(run) < bands(run) && run.tokens > 2) { const i = rng() < 0.6 ? 0 : 1; if (!hire(run, i)) break; }
    for (const u of floorOf(run)) move(run, u, { x: Math.floor(rng() * W), y: HOME + Math.floor(rng() * 3) });
  },
  /** Fills the floor, levels people up when there is change, stands in bright tiles. */
  casual(run, rng) {
    for (let k = 0; k < 20 && run.tokens > 0; k++) {
      if (locumsOn(run) < bands(run)) { if (!hire(run, 0)) break; } else { const to = floorOf(run).filter((u) => !u.hero && u.level < 3)[Math.floor(rng() * 3)]; if (!to || !hireInto(run, 0, to)) break; }
    }
    settleIn(run);
  },
  /** Weighs up every hire and handover, and lines everyone up with the lights. */
  regular(run) {
    for (let k = 0; k < 40; k++) {
      const team = floorOf(run).filter((u) => !u.hero), now = worth(team); let best = null, top = 0.12;
      run.queue.forEach((who, i) => {
        const price = RULES.prices[i]; if (price > run.tokens) return;
        const from = fresh(who);
        if (team.length < bands(run)) { const s = (worth([...team, from]) - now) / (price + 0.6) + 0.3; if (s > top) { top = s; best = () => hire(run, i, bestSpot(run, from)); } }
        else for (const to of team) if (canHandOver(from, to)) { const s = (worth(team.map((u) => (u === to ? afterHandOver(from, to) : u))) - now) / (price + 0.6); if (s > top) { top = s; best = () => hireInto(run, i, to); } }
      });
      if (best) { if (!best()) break; } else if (run.tokens > 7) waveOn(run); else break;
    }
    settleIn(run);
  },
};
function settleIn(run) {
  const track = trackOf(run), spots = [];
  for (let y = HOME; y < H; y++) for (let x = 0; x < W; x++) spots.push({ x, y, h: heat(track, x, y, run.prizes) });
  const order = [...floorOf(run)].sort((a, b) => rank(a) - rank(b));
  for (const u of order) {
    const close = rank(u) < 2;
    spots.sort((a, b) => score(b) - score(a));
    function score(s) { return (u.hero ? 0 : s.h) + (close ? (H - s.y) * 2.2 : s.y * 0.35) - Math.abs(s.x - 2.5) * 0.25; }
    const s = spots.shift(); if (u.x !== s.x || u.y !== s.y) move(run, u, s);
  }
}
const rank = (u) => (u.hero ? 0 : u.medicine === 'rigormortisnt' ? 1 : u.medicine === 'grrrglex' ? 2 : 3);

export function playNight(run, wits = 1) {
  const game = tonight(run);
  for (let i = 0; i < 400 && game.phase === 'night'; i++) { if (canSlam(game) && game.crowd.filter((z) => !z.cured).length >= 4 * wits) slam(game); beat(game); game.events.length = 0; }
  return game;
}
export function playSeason(kind, seed, options = {}, log) {
  let s = seed * 9301 + 7; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const run = startSeason({ seed, ...options });
  while (!run.over && !run.won) { PLAYERS[kind](run, rng); const n = run.night, game = playNight(run); log?.(n, game, run); settle(run, game.result); if (run.offer) takePrize(run, run.offer[Math.floor(rng() * run.offer.length)]); }
  return run;
}
if (process.argv[1]?.endsWith('league.js')) {
  const n = Number(process.argv[2] ?? 200), grades = process.argv[3] ? [Number(process.argv[3])] : [0, 1, 2];
  for (const grade of grades) for (const kind of Object.keys(PLAYERS)) {
    const lost = Array(LAST_NIGHT + 1).fill(0), beats = Array(LAST_NIGHT + 1).fill(0), played = Array(LAST_NIGHT + 1).fill(0), derby = [0, 0]; let won = 0, nights = 0, till = 0;
    for (let i = 1; i <= n; i++) {
      const run = playSeason(kind, i, { grade }, (k, g) => { lost[k] += g.result.lost; beats[k] += g.beat; played[k]++; if (g.derby) { derby[0] += g.result.won; derby[1]++; } });
      won += run.won; nights += run.night - (run.won ? 1 : 0); till += run.till;
    }
    console.log(`${['C', 'B', 'A'][grade]} ${kind.padEnd(9)} wins ${String(Math.round((won / n) * 100)).padStart(3)}%  nights ${(nights / n).toFixed(1)}  derbies ${Math.round((derby[0] / derby[1]) * 100)}%  till $${Math.round(till / n)}`);
    console.log(`   licence lost per night ${lost.slice(1).map((v, i) => (v / (played[i + 1] || 1)).toFixed(1)).join(' ')}   seconds ${beats.slice(1).map((v, i) => Math.round(((v / (played[i + 1] || 1)) * 60) / 132)).join(' ')}`);
  }
}
