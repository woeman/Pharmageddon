// A pretend player, for the title screen and the balance tool. It looks a
// moment ahead with the real rules. `late` is how old its view of the world is,
// `slip` how often it does the wrong thing for a moment.
import { glide, height, slope, goFold, heft } from './sim.js';

export function createPlayer({ late = 0.05, slip = 0, rng = Math.random, plan = 'look' } = {}) {
  let think = 0, wrong = 0;
  const waiting = [];
  return (s, dt) => {
    if ((think -= dt) <= 0) {
      think = 0.07;
      let tuck;
      if (plan === 'never') tuck = false;
      else if (plan === 'always') tuck = true;
      else if (plan === 'slope') tuck = slope(s, s.x + s.vx * (s.ground ? 0.05 : 0.35)) < -0.08;
      else tuck = look(s);
      if (wrong <= 0 && rng() < slip * 0.07) wrong = 0.35 + rng() * 0.3;
      if (wrong > 0) { wrong -= 0.07; tuck = !tuck; }
      if (plan === 'look' || plan === 'slope') for (const m of s.maggies) if (m.state === 'coming' && m.t < 0.4 && rng() > slip) tuck = true;
      waiting.push({ at: s.time + late, tuck });
      if (s.charge >= 1 && plan === 'look' && (!s.retreat || (s.retreat.flee <= 0 && s.retreat.x > s.x && s.retreat.x - s.x < 60))) goFold(s);
    }
    while (waiting.length && waiting[0].at <= s.time) s.tuck = waiting.shift().tuck;
  };
}

/** Try holding for a few lengths of time and keep whichever ends up quickest. */
function look(s) {
  const load = heft(s);
  let best = -1e9, answer = false;
  for (const wait of [0, 0.15, 0.4, 0.8]) for (const hold of [0, 0.2, 0.45, 0.8, 1.3]) {
    if (!hold && wait) continue;
    const b = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, ground: s.ground };
    let pain = 0;
    for (let t = 0; t < 1.9; t += 0.05) {
      glide(s, b, t >= wait && t < wait + hold, 0.05, load);
      if (b.landed && b.hit > 10) pain += b.hit;
    }
    const score = b.vx * b.vx + b.vy * b.vy + 24 * (b.y - height(s, b.x)) * 0.8 + 24 * b.y * 0.5 + (b.x - s.x) * 9 - pain * 30;
    if (score > best) { best = score; answer = wait === 0 && hold > 0; }
  }
  return answer;
}
