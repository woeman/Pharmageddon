// A pretend player. It shows newcomers how to play behind the title screen,
// and plays hundreds of games for tools/balance-swipe.js.
import { WORLD } from './config.js';
import { swipe } from './sim.js';

/** `rate` swipes a second, `wobble` is how far off they land (in units),
 *  `care` the chance of noticing a toad in the way, `aim` the chance of
 *  swiping along a pack rather than any old way. */
export function createPlayer({ rate, wobble, care, aim }, rng = Math.random) {
  let next = 0.6, stroke = 0, going = null;
  return {
    get finger() { return going && { x: going.x, y: going.y }; },
    step(s, dt) {
      if (going) {
        const t = Math.min(1, (going.t += dt / 0.13));
        const x = going.x0 + (going.x1 - going.x0) * t, y = going.y0 + (going.y1 - going.y0) * t;
        swipe(s, stroke, going.x, going.y, x, y);
        going.x = x; going.y = y;
        if (t === 1) going = null;
        return;
      }
      if ((next -= dt) > 0 || s.wash > 0) return;
      const packs = s.packs.filter((p) => p.left && p.y < WORLD.hand - 8 && p.y > 12);
      const bird = s.birds.find((b) => b.state === 'in' && Math.abs(b.x) < s.width / 2);
      if (!packs.length && !bird) return;
      next = (1 / rate) * (0.7 + rng() * 0.6);
      const p = packs.sort((a, b) => b.left - a.left || a.vy - b.vy)[0] ?? { x: bird.x, y: bird.y, vx: 0, vy: 0, a: 0, va: 0, cols: 2 };
      const off = () => (rng() + rng() - 1) * wobble;
      const lead = 0.07, a = rng() < aim ? p.a + p.va * lead : rng() * Math.PI;
      const cx = p.x + p.vx * lead + off(), cy = p.y + p.vy * lead + off();
      const half = p.cols * 3.5 + 5, flip = (Math.cos(a) * p.x < 0) ? -1 : 1; // push tablets outwards
      const dx = Math.cos(a) * half * flip, dy = Math.sin(a) * half * flip;
      const inTheWay = s.toads.some((t) => t.state === 'leap' && Math.hypot(t.x - cx, t.y - cy) < half + 9);
      if (inTheWay && rng() < care) { next = 0.12; return; }
      stroke += 1;
      going = { t: 0, x0: cx - dx, y0: cy - dy, x1: cx + dx, y1: cy + dy, x: cx - dx, y: cy - dy };
    },
  };
}
