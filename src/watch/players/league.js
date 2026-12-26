// Somebody who has managed a team in the Locum League before. The same sums as
// tools/league.js, but it says what it would do next, so that a hand can do it.
import { STEPS, LOCUMS, RULES, W, H, HOME } from '../../modes/league/config.js';
import { beat, canSlam, countHabits, heat, levelPower, slam } from '../../modes/league/sim.js';
import { afterHandOver, bands, bestSpot, canHandOver, floorOf, hire, hireInto, locumsOn, move, settle, startSeason, takePrize, tonight, trackOf, waveOn } from '../../modes/league/run.js';

const fresh = (who) => ({ who, medicine: LOCUMS[who].medicine, habits: [LOCUMS[who].habit], level: 1 });
const rank = (u) => (u.hero ? 0 : u.medicine === 'rigormortisnt' ? 1 : u.medicine === 'grrrglex' ? 2 : 3);

/** `fond` is a habit this manager can't resist. */
export function createManager({ fond = null } = {}) {
  const worth = (units) => { const c = countHabits(units); return units.reduce((s, u) => s + levelPower(u.level) * (1 + u.habits.reduce((t, h) => t + (h === fond ? 0.42 : 0.22) * c[h].step, 0)), 0) + Object.values(c).reduce((s, h) => s + (STEPS.includes(h.n + 1) ? 0.15 : 0), 0); };
  /** The best thing to spend tokens on: { queue, spot } to hire, { queue, to } for a handover, or null. */
  function deal(run) {
    const team = floorOf(run).filter((u) => !u.hero), now = worth(team);
    let best = null, top = 0.12;
    run.queue.forEach((who, i) => {
      const price = RULES.prices[i], from = fresh(who);
      if (price > run.tokens) return;
      const score = (units) => (worth(units) - now) / (price + 0.6);
      if (locumsOn(run) < bands(run)) { const s = score([...team, from]) + 0.3; if (s > top) { top = s; best = { queue: i, spot: bestSpot(run, from) }; } } else for (const to of team) if (canHandOver(from, to)) { const s = score(team.map((u) => (u === to ? afterHandOver(from, to) : u))); if (s > top) { top = s; best = { queue: i, to }; } }
    });
    return best;
  }
  /** Who should be standing where tonight, given the lights. */
  function places(run) {
    const track = trackOf(run), spots = [], out = [];
    for (let y = HOME; y < H; y++) for (let x = 0; x < W; x++) spots.push({ x, y, h: heat(track, x, y, run.prizes) });
    for (const u of [...floorOf(run)].sort((a, b) => rank(a) - rank(b))) {
      const close = rank(u) < 2, score = (s) => (u.hero ? 0 : s.h) + (close ? (H - s.y) * 2.2 : s.y * 0.35) - Math.abs(s.x - 2.5) * 0.25;
      spots.sort((a, b) => score(b) - score(a));
      const s = spots.shift();
      out.push({ unit: u, x: s.x, y: s.y, gain: score(s) - score({ x: u.x, y: u.y, h: heat(track, u.x, u.y, run.prizes) }) });
    }
    return out;
  }
  /** All of it at once, for the nights nobody is watching. */
  function plan(run) {
    for (let k = 0; k < 40; k++) {
      const d = deal(run);
      if (d) { if (d.to ? !hireInto(run, d.queue, d.to) : !hire(run, d.queue, d.spot)) break; } else if (run.tokens > 7) waveOn(run); else break;
    }
    for (const p of places(run)) if (p.unit.x !== p.x || p.unit.y !== p.y) move(run, p.unit, { x: p.x, y: p.y });
  }
  return { deal, places, plan };
}

/** A season played up to the evening of `night`, with plenty of licence left. */
export function seasonUpTo(night, { manager, rng, grade = 0, most = 40 }) {
  let best = null;
  for (let k = 0; k < most; k++) {
    const run = startSeason({ seed: Math.floor(rng() * 2 ** 31), grade, cloakroom: { float: 3, couch: 1, queue: 1, mortar: 2 }, tilly: true, braces: 2 });
    while (run.night < night && !run.over) {
      manager.plan(run);
      const game = tonight(run);
      for (let i = 0; i < 400 && game.phase === 'night'; i++) { if (canSlam(game) && game.crowd.filter((z) => !z.cured).length >= 4) slam(game); beat(game); game.events.length = 0; }
      settle(run, game.result);
      if (run.offer) takePrize(run, run.offer[Math.floor(rng() * run.offer.length)]);
    }
    if (run.over) continue;
    if (!best || run.licence > best.licence) best = run;
    if (run.licence >= run.fullLicence - 2) break;
  }
  return best;
}
