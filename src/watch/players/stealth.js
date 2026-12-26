// Somebody good at Exact Change, who would like it noticed. Built on tools/stealth.js:
// he keeps out of the light, but he also strikes poses, and lures people with coins so
// that he can come up behind them.
import { FOLK, RULES } from '../../modes/stealth/config.js';
import { act, behind, clear, context, countForMe, footsteps, isWet, leaveNote, lightOf, listDone, turnTo } from '../../modes/stealth/sim.js';

// care: how much he respects the lights. hunt: how far he will go for a cure. poses and
// lures: how many he would like in a night. bold: how close to danger he walks at full pace.
export const MANNERS = {
  ghost: { care: 1, react: 0.12, hunt: 5, poses: 2, lures: 3, bold: 0 },
  showy: { care: 0.8, react: 0.1, hunt: 12, poses: 5, lures: 9, bold: 0.5 },
  brazen: { care: 0.3, react: 0.14, hunt: 14, poses: 1, lures: 4, bold: 1 },
};
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** `toss(coin, x, y)` throws one. The page does it by hand. */
export function createPlayer(game, { care, react, hunt, poses, lures, bold }, rng, toss) {
  const f = game.floor, W = f.w, danger = new Float32Array(f.w * f.h), cell = (o) => Math.floor(o.y) * W + Math.floor(o.x), spot = (c) => ({ x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 });
  const still = { x: 0, y: 0 };
  let think = 0, go = still, waited = 0, threwAt = -6, posedAt = -9, posed = 0, lured = 0, held = 0, target = null, admired = 0, done = 0, doneAt = 0, fetch = null, was = { x: 0, y: 0, at: 0 };

  function survey() {
    danger.fill(0);
    for (const z of game.folk) {
      if (['cured', 'asleep', 'stun'].includes(z.state)) continue;
      const kind = FOLK[z.type], reach = lightOf(game, z);
      for (let i = 0; i < danger.length; i++) {
        if (f.solid[i]) continue;
        const s = spot(i), d = far(s, z);
        if (d > kind.range + 2 || !clear(f, z, s)) continue;
        const off = Math.abs(turnTo(z.face, Math.atan2(s.y - z.y, s.x - z.x)));
        if (d < reach + 0.4 && off < kind.wide + 0.12) danger[i] += 40; else if (off < kind.wide + 0.35 && d < kind.range + 1.6 && !z.stoop) danger[i] += 9; else if (d < 1.6 && z.type !== 'camera' && !behind(game, z)) danger[i] += 14;
      }
    }
  }
  const room = (a, b) => { const d = far(a, b) || 1, nx = (-(b.y - a.y) / d) * 0.3, ny = ((b.x - a.x) / d) * 0.3; return clear(f, { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }) && clear(f, { x: a.x - nx, y: a.y - ny }, { x: b.x - nx, y: b.y - ny }); };
  /** The best way to any of the goals: where to head for now, and what it costs. */
  function route(goals) {
    const cost = new Float32Array(danger.length).fill(Infinity), open = [], start = cell(game.hero);
    for (const g of goals) { cost[g] = 0; open.push(g); }
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[k]]) k = i;
      const c = open.splice(k, 1)[0];
      if (c === start) break;
      for (const d of [1, -1, W, -W]) {
        const n = c + d;
        if (n < 0 || n >= danger.length || f.solid[n]) continue;
        const v = cost[c] + 1 + danger[c] * care;
        if (v < cost[n]) { if (cost[n] === Infinity) open.push(n); cost[n] = v; }
      }
    }
    // Along it as far as he can see a clear line, so that he walks like a person and not a rook
    let at = start, first = null, to = start;
    for (let i = 0; i < 9; i++) {
      let next = at;
      for (const d of [1, -1, W, -W]) if (cost[at + d] < cost[next]) next = at + d;
      if (next === at) break;
      at = next; first ??= at;
      if (danger[at] > 8 && danger[at] >= danger[start]) break;
      if (first === at || room(game.hero, spot(at))) to = at; else break;
    }
    return { cell: to, first: first ?? start, cost: cost[start], start };
  }
  const beside = (o) => [1, -1, W, -W].map((d) => cell(o) + d).filter((c) => c >= 0 && c < f.solid.length && !f.solid[c]);
  const awake = () => game.folk.filter((z) => z.type !== 'camera' && !['cured', 'asleep', 'stun', 'retreat'].includes(z.state));

  /** A coin beside somebody has them stooping for it, with their back to nobody in particular. */
  function lure(h) {
    if (lured >= lures || game.time - threwAt < 4 || game.purse.length < 4 || game.doses < 1) return false;
    const z = awake().filter((o) => ['patrol', 'curious'].includes(o.state) && !o.stoop && !FOLK[o.type].rides && far(o, h) > 2.4 && far(o, h) < 7.5 && !behind(game, o)).sort((a, b) => far(a, h) - far(b, h))[0];
    if (!z) return false;
    const range = RULES.throwRange + (game.gear.arm ? 2 : 0);
    let best = null, top = -Infinity;
    for (let i = 0; i < danger.length; i++) {
      if (f.solid[i]) continue;
      const s = spot(i), a = far(s, z), b = far(s, h);
      if (a > 3.1 || a < 1 || b > range || b < 1.6 || !clear(f, h, s)) continue;
      const score = -Math.abs(b - 3) - (danger[cell(h)] > 8 ? 0 : 0.4 * Math.abs(a - 2)) + rng() * 0.3;
      if (score > top) { top = score; best = s; }
    }
    if (!best) return false;
    const coin = [50, 100, 20, 200, 10].find((d) => game.purse.includes(d)) ?? game.purse[0];
    threwAt = game.time; lured++; target = z;
    toss(coin, best.x, best.y);
    return true;
  }

  return function decide(dt) {
    const h = game.hero;
    if (game.counting) { if (!game.counting.auto && !countForMe(game)) leaveNote(game); return still; }
    if ((think -= dt) > 0) return go;
    const since = react * (0.7 + rng() * 0.6);
    think = since;
    survey();
    const chased = game.folk.filter((z) => z.state === 'chase'), c = context(game);
    if (h.posing) {
      // Hold it while there is anybody to hold it for, then slip off behind them
      held += since;
      const watched = awake().some((z) => far(z, h) < FOLK[z.type].range + 1 && clear(f, z, h) && Math.abs(turnTo(z.face, Math.atan2(h.y - z.y, h.x - z.x))) < FOLK[z.type].wide + 0.35);
      if (watched) admired += since;
      const behindOne = awake().some((z) => far(z, h) < 2.5 && behind(game, z));
      if (held > 1.2 && !chased.length && !watched && (admired > 0.5 || held > 6) && (behindOne || held > 3 || !awake().some((z) => far(z, h) < 3)) || held > 10) { posedAt = game.time; act(game); }
      return (go = still);
    }
    if (c?.kind === 'dose' && (c.sure || c.z.state === 'chase')) act(game);
    else if (c?.kind === 'shoo') act(game);
    else if (c?.kind === 'pay' && !chased.length && danger[cell(h)] < 20) { act(game); return (go = still); }
    if (chased.length) {
      if (c?.kind === 'pose' && chased.every((z) => far(z, h) > RULES.poseSeen + 0.2)) { held = 0; act(game); return (go = still); }
      let best = null, top = -Infinity;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2; let reach = 0;
        while (reach < 4 && !f.solid[cell({ x: h.x + Math.cos(a) * (reach + 0.4), y: h.y + Math.sin(a) * (reach + 0.4) })]) reach += 0.4;
        const p = { x: h.x + Math.cos(a) * reach, y: h.y + Math.sin(a) * reach }, score = Math.min(...chased.map((z) => far(z, p) + (clear(f, z, p) ? 0 : 3))) - (best !== null && Math.abs(turnTo(Math.atan2(go.y, go.x), a)) > 2 ? 0.4 : 0);
        if (reach > 0.5 && score > top) { top = score; best = a; }
      }
      return (go = best === null ? still : { x: Math.cos(best), y: Math.sin(best) });
    }
    // A plinth, and somebody about who will have to walk past it
    if (posed < poses && game.time - posedAt > 6 && f.plinths.length) {
      const about = (o) => awake().some((z) => ['patrol', 'curious'].includes(z.state) && far(z, o) > 2.8 && far(z, o) < 10);
      const o = f.plinths.filter((p) => far(p, h) < (posed ? 5 : 9) && danger[cell(p)] < 9 && about(p)).sort((a, b) => far(a, h) - far(b, h))[0];
      if (o) {
        if (c?.kind === 'pose' && far(c.plinth, o) < 0.1) { held = admired = 0; posed++; posedAt = game.time; act(game); return (go = still); }
        const way = route([cell(o)]);
        if (way.cost < 18 && danger[way.first] < 9) return walk(h, spot(way.cell));
      }
    }
    // Where to? Somebody to cure, the next thing on the list, or the door.
    const goals = [], must = game.plan.mustCure, so = game.cures + game.supplies.filter((s) => s.paid).length;
    if (so !== done) { done = so; doneAt = game.time; }
    const keen = game.time - doneAt > 14 && Math.floor(game.time / 12) % 2 ? 2 : hunt; // getting nowhere? Something else, for a while
    const prey = game.folk.filter((z) => z.type !== 'camera' && !['cured', 'retreat'].includes(z.state) && (behind(game, z) || (z === target && game.time - threwAt < 4.5)) && far(z, h) < (z.type === must ? 30 : z.stoop || z.state === 'asleep' ? keen + 2 : keen));
    const list = game.supplies.filter((s) => !s.paid);
    if (game.doses > 0 && prey.length) goals.push(...prey.map(cell));
    else if (list.length) goals.push(...list.flatMap(beside));
    else if (listDone(game)) goals.push(...f.exit.map(cell));
    else { const boss = game.folk.find((z) => z.type === must); goals.push(...(boss?.path ?? []).map(cell)); }
    const coin = game.coins.find((o) => o.air === 0 && (o === fetch || (far(o, h) < 4 && clear(f, h, o))) && (!target || game.time - threwAt > 5 || !o.thrown));
    if (coin && danger[cell(coin)] < 5 && !prey.some((z) => far(z, h) < 2.5)) { goals.splice(0, goals.length, cell(coin)); fetch = coin; } else fetch = null;
    if (keen > 8 && !prey.some((z) => far(z, h) < 3.5) && game.time > 1.5 && danger[cell(h)] < 9 && lure(h)) return (go = still);
    const way = route(goals), here = danger[way.start], there = danger[way.first];
    if (there * care > 8 && there >= here) {
      waited += since;
      const side = [1, -1, W, -W].map((d) => way.start + d).filter((n) => !f.solid[n]).sort((a, b) => danger[a] - danger[b])[0];
      if (waited > 0.7 && lure(h)) { waited = 0; return (go = still); }
      if (waited > 6) waited = 0; else if (danger[side] < here) way.cell = side; else return (go = still);
    } else waited = Math.max(0, waited - since * 0.5);
    return walk(h, way.cell === way.start ? (fetch && goals[0] === way.start ? fetch : goals[0] === way.start && prey[0] ? prey[0] : listDone(game) ? f.exit[0] : { x: h.x + rng() - 0.5, y: h.y + rng() - 0.5 }) : spot(way.cell));
  };
  function walk(h, p) {
    // Caught on a corner? Back to the middle of this tile, and on from there
    if (far(h, was) > 0.25) { was = { x: h.x, y: h.y, at: game.time }; } else if (game.time - was.at > 1.4) { p = spot(cell(h)); if (game.time - was.at > 2) was.at = game.time; }
    const d = far(p, h) || 1;
    const ears = isWet(game, h.x, h.y) ? RULES.wetWalk : footsteps(game), near = awake().some((z) => far(z, h) < ears + 0.7), pace = near && rng() >= bold * 0.5 ? 0.45 : 1;
    return (go = { x: ((p.x - h.x) / d) * pace, y: ((p.y - h.y) / d) * pace });
  }
}
