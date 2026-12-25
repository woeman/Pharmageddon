// A mouse or trackpad cuts without holding the button: a quick flick is a
// swipe, and a slow move only gets the pointer into place. This works out which
// is which. No browser in here, so the tests can wave it about.

const WINDOW = 40;   // ms of movement the speed is judged over
const START = 0.12;  // units a millisecond before a move counts as a flick
const STOP = 0.045;  // and how slow it gets before the flick is over
const REST = 70;     // ms without moving also ends it

/** `begin()` hands out a new stroke, `cut(stroke, from, to)` swipes. */
export function createBlade({ begin, cut, end }) {
  let trail = [], stroke = null;
  const stop = () => { if (stroke !== null) end(); stroke = null; };
  return {
    get cutting() { return stroke !== null; },
    /** The pointer is at `x`, `y`, at `t` in milliseconds. */
    move(x, y, t) {
      const before = trail.at(-1);
      if (before && t - before.t > REST) { stop(); trail = []; }
      const at = { x, y, t }, from = trail.at(-1);
      trail.push(at);
      if (!from) return;
      while (trail.length > 2 && t - trail[0].t > WINDOW) trail.shift();
      const speed = Math.hypot(x - trail[0].x, y - trail[0].y) / Math.max(8, t - trail[0].t);
      if (stroke === null) {
        if (speed < START) return;
        stroke = begin();
        // It was already a flick a moment ago, so the start of it counts too
        for (let i = 1; i < trail.length; i++) cut(stroke, trail[i - 1], trail[i]);
      } else if (speed < STOP) stop();
      else cut(stroke, from, at);
    },
    /** Called every frame, as a pointer that has stopped sends nothing. */
    rest(t) { if (stroke !== null && t - trail.at(-1).t > REST) { stop(); trail = []; } },
    lift() { stop(); trail = []; },
  };
}
