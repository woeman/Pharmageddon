// Keeps the painted squares of ground near the hero. The look paints each one the
// first time it is needed. Water is left see-through so the view can move it.
import { WORLD } from './layout.js';

export const CHUNK = 128;
const KEPT = 80; // squares. A big desktop window shows about 30

export function createGround(paint) {
  const chunks = new Map();
  let zoom = 1;
  const get = (cx, cy) => {
    const key = cy * 100 + cx;
    let c = chunks.get(key);
    if (!c) {
      c = paint.chunk(cx, cy, zoom);
      if (zoom > 1 && chunks.size >= KEPT) chunks.delete(chunks.keys().next().value);
    } else if (zoom > 1) chunks.delete(key); // back to the end of the queue
    chunks.set(key, c);
    return c;
  };
  return {
    get,
    /** Canvas pixels to an art pixel. Changing it means painting afresh. */
    set zoom(z) { if (z !== zoom) { zoom = z; chunks.clear(); } },
    /** Paint one more chunk near (x, y), so none has to be painted in a hurry. */
    prepare(x, y) {
      const mx = x / CHUNK, my = y / CHUNK;
      let best = null, near = zoom > 1 ? 3.6 : 5;
      for (let cy = 0; cy * CHUNK < WORLD.h; cy++) for (let cx = 0; cx * CHUNK < WORLD.w; cx++) {
        const d = Math.hypot(cx + 0.5 - mx, cy + 0.5 - my);
        if (d < near && !chunks.has(cy * 100 + cx)) { near = d; best = [cx, cy]; }
      }
      if (best) get(...best);
    },
  };
}
