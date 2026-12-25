// A pretend player, for the title screen, the tests and the balance tool.
import { change, jump, kneel, goExpress, nextStop } from './sim.js';
import { RULES } from './config.js';

/** `slip` is the chance of missing any one thing, and `late` how slow he is to
 *  react, in seconds. `skips` makes him drive past stops while the line is short. */
export function createPlayer({ slip = 0, late = 0, skips = 0, rng = Math.random } = {}) {
  const missed = new Map();
  const slips = (id) => { if (!missed.has(id)) missed.set(id, rng() < slip); return missed.get(id); };
  let wait = 0;
  return function play(s, dt) {
    if (s.phase !== 'run' || s.inside) return;
    wait -= dt;
    const v = s.speed, ahead = s.things.filter((t) => t.kind !== 'evader' && !t.done && !t.gone && t.z + t.long > s.z - 0.5 && t.z - s.z < v * 2.2 + 8 && !slips(t.id));
    const when = (t) => (t.z - s.z) / (v - t.v);
    // Over and under
    for (const t of ahead) {
      if (!t.lanes.includes(s.lane) || t.open || t.z < s.z) continue;
      const soon = when(t);
      if (t.how === 'over' && soon < 0.3 - late * 0.4 && soon > 0 && s.y === 0) jump(s);
      if (t.how === 'under' && soon < 0.26 - late * 0.4 && s.kneel === 0) kneel(s);
    }
    if (s.charge >= 1 && !slips(`x${s.cures}`) && (nextStop(s)?.z ?? 0) - s.z > 110) goExpress(s);
    if (s.evader && s.evader.i < 6 - late * 8 && !slips(`e${Math.floor(s.time / 4)}`) && wait <= 0) {
      const way = s.lane === 0 ? 1 : -s.lane;
      if (change(s, way)) { wait = 0.18; return; }
    }
    if (wait > 0) return;
    // Which lane is worth being in
    const stop = nextStop(s), toStop = stop.z - RULES.platform - s.z, close = toStop < v * 1.8 && s.z < stop.z && !stop.final, stopping = close && s.line.length >= skips;
    const score = (lane) => {
      let sum = -Math.abs(lane - s.lane) * 0.6;
      for (const t of ahead) {
        const soon = when(t);
        if (!t.lanes.includes(lane) || soon > 1.9) continue;
        if (t.open) sum += 9;
        else if (t.how === 'around') sum -= 40 - Math.max(0, soon) * 5;
        else sum -= 1.5;
      }
      for (const f of s.folk) {
        const far = f.z - s.z;
        if (f.lane !== lane || f.state !== 'sick' || far < 0 || far > v * 1.7 || f.seat || slips(f.id)) continue;
        sum += f.needs > s.line.length ? -14 : 3 - far / v;
      }
      if (close) sum += lane === -1 ? (stopping ? 20 : -20) : 0;
      return sum;
    };
    const best = [-1, 0, 1].map((lane) => [score(lane), lane]).sort((a, b) => b[0] - a[0])[0][1];
    if (best !== s.lane) {
      const way = Math.sign(best - s.lane);
      // Not into the side of something
      if (!s.things.some((t) => t.how === 'around' && !t.gone && t.lanes.includes(s.lane + way) && t.z - s.z < 2.5 && t.z + t.long > s.z - 0.6)) { change(s, way); wait = 0.16 + late; }
    }
  };
}
