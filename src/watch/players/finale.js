// Somebody good at The Last Dose. The same thinking as tools/finale.js, with a
// steadier hand, and a way of standing about that suits whoever is watching.
import { askForHelp, giant, stands, target, useSpecial } from '../../modes/finale/sim.js';
import { HERO, ROOF } from '../../modes/finale/config.js';

// think: seconds between decisions. off: how far out he judges things. ahead: how far
// he looks. quick: how fast he moves. close: how much room he leaves. roam: how far he
// likes to wander off from under the giant. special: how full the air is before he clears it.
export const MANNERS = {
  careful: { think: 0.13, off: 7, ahead: 1, quick: 700, close: 10, roam: 0, special: 14 },
  showy: { think: 0.1, off: 5, ahead: 0.95, quick: 760, close: 3, roam: 0.8, special: 7 },
};
const toward = (from, to, most) => from + Math.max(-most, Math.min(most, to - from));

export function createPlayer({ think, off, ahead, quick, close, roam, special }, rng) {
  let wait = 0, goal = null, slip = 0, asked = 0;
  return (g, dt) => {
    g.holding = g.stage === 'hold';
    if (g.stage === 'ask' && (asked += dt) > 1.1) { asked = 0; askForHelp(g); }
    if ((wait -= dt) <= 0) { wait = think * (0.7 + rng() * 0.6); slip = (rng() + rng() - 1) * off; goal = choose(g); }
    if (g.stage === 'fight' && g.charge >= 1 && (g.phase !== 5 || g.mouth.open) && (g.stuff.length > special || g.hearts === 1 || g.phase === 5)) useSpecial(g);
    g.aim ??= { x: g.hero.x, y: g.hero.y };
    g.aim.x = toward(g.aim.x, goal.x, quick * dt); g.aim.y = toward(g.aim.y, goal.y, quick * dt * 0.4);
  };
  /** Lines of print fall slowly and leave few ways through, so he reads down the page:
   *  which gap to be in for the next line, knowing about the ones after it. */
  function lane(g) {
    const h = g.hero, slow = g.slow > 0 ? 0.45 : 1, rows = [];
    for (const s of g.stuff) {
      if (s.kind !== 'strip' && !s.legal) continue;
      const t = (h.y - HERO.badge - s.y) / (s.vy * slow);
      if (t < -0.13 || t > 2.4) continue;
      let row = rows.find((r) => Math.abs(r.t - t) < 0.06);
      if (!row) rows.push(row = { t, strips: [], clause: null });
      if (s.kind === 'strip') row.strips.push(s); else row.clause = s;
    }
    if (!rows.some((r) => r.strips.length)) return null;
    rows.sort((a, b) => a.t - b.t);
    const step = 20, n = Math.floor((g.width - 60) / step), at = (i) => 30 + i * step;
    let cost = null, before = 0;
    const from = [];
    for (const r of rows) {
      const reach = quick * 0.85 * Math.max(0.02, r.t - before - (cost ? 0.12 : 0.05)), now = new Float32Array(n + 1).fill(Infinity), back = new Int16Array(n + 1).fill(-1);
      for (let i = 0; i <= n; i++) {
        let here = r.clause ? Math.min(1.2, Math.abs(at(i) - r.clause.x) * 0.012) : 0;
        for (const s of r.strips) { const deep = s.wide / 2 + 11 - Math.abs(s.x - at(i)); if (deep > 0) here += 6; else if (deep > -16) here += 0.5; }
        if (!cost) now[i] = here + Math.abs(at(i) - h.x) * 0.0015 + Math.max(0, Math.abs(at(i) - h.x) - reach) * 0.05;
        else { const far = Math.ceil(reach / step); for (let j = Math.max(0, i - far); j <= Math.min(n, i + far); j++) { const c = cost[j] + here + Math.abs(i - j) * 0.03; if (c < now[i]) { now[i] = c; back[i] = j; } } }
      }
      cost = now; before = r.t; from.push(back);
    }
    let i = cost.indexOf(Math.min(...cost));
    for (let k = from.length - 1; k > 0 && i >= 0; k--) i = from[k][i];
    return { x: at(Math.max(0, i)), t: rows[0].t };
  }
  /** The best spot in reach: safe first, then with a clear throw at him. */
  function choose(g) {
    const h = g.hero, aim = target(g), clause = g.stuff.find((s) => s.kind === 'clause' && s.y > 380), reach = Math.min(560, (g.width - 460) * 0.45 + 90);
    const stroll = roam && g.phase !== 2 ? Math.sin(g.clock * 0.9) * reach * roam : 0;
    const at = giant(g), label = g.phase === 1 && g.strips.some((s) => s > 0); // the bottle first, which means standing on its side
    const way = lane(g);
    let best = { x: h.x, y: h.y, cost: Infinity };
    const tries = way ? [way.x] : [];
    for (let x = 40; x <= g.width - 40; x += 22) if (Math.abs(x - h.x) <= quick * 1.1) tries.push(x);
    for (const x of tries) {
      for (const y of [ROOF.back + 6, 852, ROOF.front - 4]) {
        let cost = Math.max(0, Math.abs(x - aim.x) - reach) * 0.012 + Math.abs(x - h.x) * 0.0012 + Math.abs(y - 868) * 0.002 + (roam && g.phase !== 2 ? Math.abs(x - aim.x - stroll) * 0.0011 : 0);
        if (label && Math.abs(x - at.bottle.x) > Math.abs(x - at.face.x)) cost += 0.6;
        if (way) cost += Math.abs(x - way.x) * 0.06;
        else if (clause) cost += Math.min(g.phase === 2 ? 1 : 1.6, Math.abs(x - clause.x) * 0.011);
        cost += danger(g, x, y);
        if (cost < best.cost) best = { x, y, cost };
      }
    }
    return best;
  }
  /** What would hit him on the way to a spot, and once he is there. */
  function danger(g, x, y) {
    const h = g.hero, slow = g.slow > 0 ? 0.45 : 1;
    let cost = 0;
    for (let t = 0.05; t < ahead; t += 0.06) {
      const go = quick * t, hx = toward(h.x, x, go), feet = toward(h.y, y, go * 0.4), hy = feet - HERO.badge;
      for (const s of g.stuff) {
        if (s.kind === 'clause' || s.asleep || s.t < 0.15) continue;
        if (s.to) {
          if (s.air - s.t < t * slow && Math.abs(s.to.x - hx + slip) < (s.kind === 'tonic' ? 98 : 70) && Math.abs(s.to.y - feet) < 34) cost += 0.7;
          continue;
        }
        const sx = s.x + s.vx * t * slow + slip, sy = s.y + s.vy * t * slow + ((s.pull ?? 0) * t * t) / 2;
        if (s.kind !== 'strip' && Math.hypot(sx - hx, sy - hy) < s.r + HERO.radius + close) cost += 1.2;
      }
      for (const p of g.puddles) if (Math.abs(p.x - hx) < p.rx + 9 && Math.abs(p.y - feet) < p.ry + 7) cost += 0.7;
      for (const s of g.shops) if (!stands(s) && s.land - s.t < t && Math.abs(s.x - hx) < 92 && feet < s.y + 56) cost += 0.8;
      for (const z of g.crowd) if (z.kind === 'zombie' && Math.abs(z.x - hx) < 42 && Math.abs(z.y - feet) < 26) cost += 0.6;
    }
    return cost;
  }
}
