// The gardener who plays Herbs & Spite for watch me play. It only reads the game
// and says what it would do next, so a visible hand can do it.
import { whyNot, cellAt, colsOf } from '../../modes/garden/sim.js';
import { HERBS, ROWS } from '../../modes/garden/config.js';

// fill: what goes in an empty spot once nobody is in trouble. saves: how many lemon
// trees he puts spite by for. rows: where each likes to stand.
export const MANNERS = {
  neighbours: { grudges: 8, lemons: 2, trees: 1, mint: 4, fill: ['feverphew', 'chamomild', 'mint', 'teatree', 'aloe', 'hurtle'] },
  lemons: { grudges: 8, lemons: 3, trees: 1, bold: true, mint: 3, saves: 4, fill: ['hurtle', 'feverphew', 'mint', 'hurtle', 'aloe'] },
  wild: { grudges: 6, lemons: 1, trees: 2, mint: 6, fill: ['mint', 'teatree', 'feverphew', 'chamomild', 'teatree'] },
};
const ROWS_FOR = { grudgewort: [5, 4, 3], feverphew: [4, 3, 5, 2], teatree: [3, 2, 4], hurtle: [5, 4, 3], chamomild: [3, 2, 4], aloe: [2, 1, 3], mint: [3, 2, 4, 1] };

export function createGardener({ manner, rng }) {
  const who = MANNERS[manner] ?? MANNERS.neighbours;
  /** What to do next: { do, ... }, or null for nothing. */
  function decide(g) {
    if (g.cones[0] && rng() < 0.8) return { do: 'cone', cone: g.cones[0] };
    const bird = g.birds.find((b) => b.state === 'perched');
    if (bird && rng() < 0.8) return { do: 'bird', bird };
    const zs = g.folk.filter((z) => z.kind === 'zombie'), worst = zs.reduce((a, z) => Math.max(a, z.y), -1), on = zs.filter((z) => z.y > -0.3);
    if (g.charge >= 1 && (on.length > (g.rushed ? 5 : 4) || worst > 4.3)) return { do: 'golden' };
    if (g.sione && g.sione.rest <= 0 && worst > 3.4) return { do: 'sione', c: Math.round(zs.find((z) => z.y === worst).x) };
    const all = g.cells.filter(Boolean), count = (k) => all.filter((h) => h.kind === k).length, has = (c, k) => all.filter((h) => h.c === c && h.kind === k).length;
    const cols = colsOf(g), room = 30 - all.length;
    const wild = all.filter((h) => h.wild), extra = wild.length > (who.mint) || (wild.length && room < 4);
    if (extra && rng() < 0.6) return { do: 'pull', c: wild[0].c, r: wild[0].r };
    const tip = g.folk.find((z) => z.kind === 'customer' && !z.tipped && z.y < 4.6);
    if (tip && rng() < 0.3) return { do: 'tip', z: tip };
    const can = (k) => g.herbs.includes(k) && g.rest[k] <= 0 && g.spite >= HERBS[k].cost;
    const danger = (c) => zs.filter((z) => Math.abs(z.x - c) < (z.type === 'bodycorp' ? 1.5 : 0.5)).reduce((n, z) => n + (z.doses + z.hat) * (0.6 + Math.max(0, z.y) * 0.35), 0);
    const power = (c) => has(c, 'feverphew') + has(c, 'teatree') * 1.6 + has(c, 'hurtle') * 1.4 + 0.3;
    const need = (c) => danger(c) / power(c), byNeed = [...cols].sort((a, b) => need(b) - need(a));
    const target = rng() < 0.93 ? byNeed[0] : cols[Math.floor(rng() * cols.length)];
    const spot = (k, c, rows = ROWS_FOR[k]) => {
      if (!can(k)) return null;
      const friends = (r) => new Set([[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].map(([x, y]) => cellAt(g, x, y)?.kind).filter((o) => o && o !== k && o !== 'mint')).size;
      const free = rows.filter((r) => r >= 0 && r < ROWS && !whyNot(g, k, c, r) && !on.some((z) => Math.abs(z.x - c) < 0.6 && Math.abs(z.y - r - 0.4) < 0.7)).sort((a, b) => friends(b) - friends(a));
      return free.length ? { do: 'plant', k, c, r: free[0] } : null;
    };
    const close = zs.filter((z) => z.y > (who.bold ? 1.4 : 2.8));
    if (close.length >= 2) { const z = close[0], y = Math.floor(z.y), here = spot('thyme', Math.round(z.x), [y, y + 1, y - 1].filter((r) => r >= 0)); if (here) return here; }
    const calm = need(byNeed[0]) < 14;
    // Lemon trees are dear, so he puts spite by for one whenever it's quiet.
    if (who.saves && count('hurtle') < who.saves && all.length > 12 + count('hurtle') * 2 && need(byNeed[0]) < 45) { const c = [...cols].sort((a, b) => has(a, 'hurtle') - has(b, 'hurtle') || rng() - 0.5).find((x) => spot('hurtle', x)); return c === undefined ? null : spot('hurtle', c); }
    if (calm && count('grudgewort') < who.grudges) for (const c of [...cols].sort(() => rng() - 0.5)) { const here = spot('grudgewort', c); if (here) return here; }
    const tries = [
      () => has(target, 'aloe') < 1 && has(target, 'feverphew') && zs.some((z) => z.x === target && z.y < 1.8) && spot('aloe', target),
      () => has(target, 'chamomild') < 1 && has(target, 'feverphew') && rng() < 0.4 && spot('chamomild', target),
      () => has(target, 'hurtle') < who.lemons && spot('hurtle', target),
      () => has(target, 'teatree') < who.trees && (who.trees > 1 || zs.some((z) => z.hat > 0 && z.x === target)) && spot('teatree', target),
      () => (danger(target) > 0 || g.spite > 200) && has(target, 'feverphew') < 3 && spot('feverphew', target),
    ];
    for (const run of tries) { const here = run(); if (here) return here; }
    // Nobody is in trouble: fill the garden up.
    if (g.spite > 130 || calm) for (const k of [...who.fill].sort(() => rng() - 0.5)) for (const c of [...cols].sort((a, b) => cols.length * (rng() - 0.5) || a - b)) {
      if (k === 'mint' ? count('mint') >= who.mint : has(c, k) > (k === 'feverphew' ? 2 : 1)) continue;
      const here = spot(k, c, [...ROWS_FOR[k], 1]); if (here) return here;
    }
    return null;
  }
  return decide;
}
