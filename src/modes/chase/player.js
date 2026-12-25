// A pretend player, for the title screen, the tests and the balance tool.
import { RULES, THINGS, FOLK } from './config.js';
import { MOVES, steer, jump, slide, toss, target, decoy, panelX } from './sim.js';

/** `slip` is the chance of missing any one thing, and `late` how slow he is to
 *  move, in seconds. */
export function createPlayer({ slip = 0, late = 0, keep = 2, rng = Math.random } = {}) {
  const missed = new Map();
  const slips = (key) => { if (!missed.has(key)) missed.set(key, rng() < slip); return missed.get(key); };
  let think = 0;
  return function play(s, dt) {
    if (s.phase !== 'run') return;
    think -= dt;
    const beat = Math.floor(s.time * 1.2);
    if (s.view === 'front') {
      const f = s.face, m = MOVES[f.move];
      if (!m) return;
      const key = `${s.reels}-${s.faces.length}-${f.i}`, soon = m.at - f.t;
      if (slips(key)) return;
      if (f.move === 'gulp' && f.t > 0.6 + late) toss(s);
      if (f.move === 'wingLow' && soon < 0.36 && soon > 0) jump(s);
      if (f.move === 'stomp' && soon < 0.36 && soon > 0) jump(s);
      if (f.move === 'wingHigh' && soon < 0.3 && soon > 0 && !s.slide) slide(s);
      const drop = f.drops.find((d) => !d.done);
      if (f.move === 'peck' && f.t > m.lock + late && f.t < m.at) steer(s, f.x + (f.x > 0 ? -2.1 : 2.1));
      else if (drop && f.move !== 'peck') steer(s, drop.x);
      return;
    }
    const v = s.v, ahead = s.things.filter((t) => !t.done && t.z > s.z - 0.5 && t.z - s.z < v * (1.7 - late));
    for (const t of ahead) {
      const thing = THINGS[t.kind], when = (t.z - s.z) / v;
      if (!thing || Math.abs(t.x - s.x) > thing.w / 2 + 0.35 || slips(t.id)) continue;
      if (thing.how === 'over' && when < 0.2 + (thing.long ? -0.06 : 0.06)) jump(s);
      if (thing.how === 'under' && when < 0.2 && s.slide < 0.1) slide(s);
    }
    if (s.layers > keep || (target(s)?.z - s.z < 9)) { if (think <= 0 && s.layers > 0 && target(s)) { toss(s); think = 0.35 + late; } }
    if (s.charge >= 1 && ahead.filter((t) => t.kind === 'folk').length > 1) decoy(s);
    if (slips(`s${beat}`)) return;
    let best = s.x, low = Infinity;
    for (let i = 0; i <= 14; i++) {
      const x = -s.half + 0.4 + ((s.half * 2 - 0.8) * i) / 14;
      let cost = Math.abs(x - s.x) * 0.12;
      for (const t of ahead) {
        const dx = Math.abs(t.x - x), near = 1.6 - (t.z - s.z) / v;
        if (t.kind === 'filling') cost -= dx < 0.7 ? 1.2 * near : 0;
        else if (t.kind === 'folk') cost += t.state === 'zombie' && !t.dosed && dx < 1 + (FOLK[t.who].wide ?? 0.4) ? 6 * near : 0;
        else if (t.kind === 'gate') cost += Math.abs(x - panelX(s, t.timber)) * 9;
        else if (THINGS[t.kind].how === 'around') cost += dx < THINGS[t.kind].w / 2 + 0.55 ? 14 * near : 0;
      }
      const k = s.strike;
      if (k && !k.gate && k.locked && !k.landed) cost += Math.max(0, RULES.peckWidth + 0.35 - Math.abs(x - k.x)) * 30;
      if (cost < low) { low = cost; best = x; }
    }
    steer(s, best);
  };
}
