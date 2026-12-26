// The pharmacist's hand in Bitter Pill, for watch me play. It looks a move ahead the
// way a good player does: it can see what a swipe sets rolling, but not what falls in after.
import { swipe, moves, wanted } from '../../modes/match/sim.js';

// see: how many of the best swipes he weighs up. big: how much he likes a long chain and
// a strong pill. cures and folk: how much he cares about who is on the steps, until
// somebody is close to the door. bowls: bottles. leans: leaning left.
export const MANNERS = {
  showy: { see: 12, big: 4, cures: 1, bowls: 4, folk: 0.15 },
  tidy: { see: 7, big: 1.2, cures: 9, bowls: 3 },
  bowler: { see: 10, big: 2, cures: 3, bowls: 14, leans: 3, folk: 0.4 },
};

export function createDispenser({ manner, rng }) {
  const who = MANNERS[manner] ?? MANNERS.showy;
  const copy = (g) => ({ ...g, rng, cells: g.cells.map((p) => p && { ...p }), folk: g.folk.map((z) => ({ ...z, needs: z.needs.map((n) => ({ ...n })) })), queue: g.queue.map((q) => ({ ...q })) });
  const danger = (g) => g.folk.some((z) => z.pos >= 4);
  /** What a swipe is worth, from trying it twice in his head. */
  function weigh(g, m) {
    let sum = 0;
    for (let k = 0; k < 2; k++) {
      const h = copy(g), beats = swipe(h, m.a, m.way), clears = beats.filter((b) => b.type === 'clear');
      for (const c of clears) sum += c.gone.length * 0.5 + (c.chain - 1) * who.big + c.cured.length * (danger(g) ? 6 : who.cures) + c.made.length * who.big * 0.6 + (c.lines.length + c.bursts.length + c.sugar) * who.big;
      sum += beats.filter((b) => b.type === 'out').length * who.bowls - beats.filter((b) => b.type === 'climb').reduce((n, b) => n + b.inside.length * 14, 0);
    }
    return sum / 2 + m.score * (danger(g) ? 1 : who.folk ?? 0.8) + (m.way === 'left' ? who.leans ?? 0 : 0);
  }
  return {
    swipe(g) {
      const all = moves(g).sort((a, b) => b.score - a.score).slice(0, who.see);
      return all.map((m) => ({ ...m, worth: weigh(g, m) })).sort((a, b) => b.worth - a.worth)[rng() < 0.92 ? 0 : Math.min(1, all.length - 1)];
    },
    /** A pill for the golden pestle: the one the front of the queue wants, or null to save it. */
    pestle(g) {
      if (g.charge < 1 || !g.folk.length || (g.folk.length < 2 && g.folk[0]?.pos < 2)) return null;
      const front = [...g.folk].sort((a, b) => b.pos - a.pos)[0], med = wanted(front)[0]?.med;
      const all = g.cells.flatMap((p, i) => (p?.kind === 'pill' && p.med === med && !p.power ? [i] : []));
      return all.length > 6 || front.pos > 3 ? all[Math.floor(rng() * all.length)] ?? null : null;
    },
  };
}
