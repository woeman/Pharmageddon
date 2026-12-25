// Paints the ground in square chunks, the first time each one is needed.
// Water is left see-through so the view can move it underneath.
import { PROPS, WORLD, BRIDGES, seeded } from './layout.js';
import { sampler, wobble, GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from './terrain.js';

export const CHUNK = 128;
const BANK = 11; // height of the rock wall where land drops to water

/** Read the ground swatches out of the picture as raw pixels. */
export function readSwatches(img, spots) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  return Object.fromEntries(Object.entries(spots).map(([name, [sx, sy, w, h]]) => [name, { w, h, px: x.getImageData(sx, sy, w, h).data }]));
}

export function createGround(swatches, trees) {
  const chunks = new Map();
  const petals = [...PROPS, ...trees].filter(([k]) => k === 'jaca' || k === 'jaca2');

  function paint(cx, cy) {
    const x0 = cx * CHUNK, y0 = cy * CHUNK;
    const ground = sampler(x0, y0 - BANK - 2, x0 + CHUNK, y0 + CHUNK);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CHUNK;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(CHUNK, CHUNK), out = image.data;
    const put = (i, r, g, b, a = 255) => { out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a; };
    const swatch = (i, name, x, y, light = 1) => {
      const s = swatches[name], k = ((y % s.h) * s.w + (x % s.w)) * 4;
      put(i, s.px[k] * light, s.px[k + 1] * light, s.px[k + 2] * light);
    };
    for (let py = 0; py < CHUNK; py++) for (let px = 0; px < CHUNK; px++) {
      const x = x0 + px, y = y0 + py, i = (py * CHUNK + px) * 4, kind = ground.at(x, y);
      const speck = ((x * 73 + y * 151) ^ (x * y)) & 7; // cheap dither
      if (kind === WATER) {
        const depth = -ground.waterPast(x, y);
        let wall = 0;
        if (depth < 26) for (let h = 1; h <= BANK + 1; h++) if (ground.waterPast(x, y - h) >= 0) { wall = h; break; }
        const deck = BRIDGES.find((b) => x >= b.x0 && x < b.x1 && y >= b.y1 && y < b.y1 + 16);
        if (wall && wall <= BANK) swatch(i, 'rock', x, y, wall < 3 ? 1.12 : 1.02 - wall * 0.05);
        else if (wall || depth < 1.6) put(i, 255, 214, 190, speck < 6 ? 220 : 90);
        else if (deck) put(i, 28, 12, 60, 120);
        else if (depth < 7) put(i, 150, 110, 220, speck < 3 ? 70 : 34);
      } else if (kind === GRASS) {
        const tone = wobble(x * 0.35, y * 0.35) + (speck - 3.5) * 0.06;
        const shore = ground.waterPast(x, y);
        swatch(i, 'grass', x, y, shore < 3 ? 0.72 : tone > 0.42 ? 1.09 : tone < -0.42 ? 0.89 : 1);
      } else if (kind === SAND_) swatch(i, 'sand', x, y, ground.waterPast(x, y) < 12 + speck ? 0.8 : 1);
      else if (kind === PATH) {
        const road = ground.roadPast(x, y);
        swatch(i, 'paver', x, y, road >= 11.5 && road < 13 ? 0.7 : 0.94);
      } else if (kind === KERB) put(i, ...(speck ? [246, 208, 158] : [226, 178, 132]));
      else if (kind === ROAD) {
        const mid = ground.roadPast(x, y);
        if (mid < -18 && (x + y) % 26 < 14) put(i, 250, 214, 140);
        else swatch(i, 'road', x, y, mid > -3 ? 0.84 : 1.06);
      } else if (kind === DECK) {
        const b = BRIDGES.find((d) => x >= d.x0 && x < d.x1 && y >= d.y0 && y < d.y1);
        const side = b.across ? Math.min(y - b.y0, b.y1 - 1 - y) : Math.min(x - b.x0, b.x1 - 1 - x);
        const along = b.across ? x - b.x0 : y - b.y0;
        if (b.across) {
          if (side < 3) put(i, ...(side === 0 ? [52, 34, 78] : along % 12 < 2 ? [255, 206, 140] : [120, 118, 160]));
          else if (side < 8) swatch(i, 'paver', x, y, 0.88);
          else if (Math.abs(y - (b.y0 + b.y1) / 2) < 1 && along % 26 < 14) put(i, 250, 214, 140);
          else swatch(i, 'road', x, y, 1.06);
        } else if (side < 3) put(i, ...(side === 0 ? [58, 28, 52] : along % 14 < 3 ? [255, 214, 150] : [150, 86, 60]));
        else {
          const plank = along % 7;
          const v = plank === 0 ? 0.55 : 0.9 + (((along / 7) | 0) % 3) * 0.08 + (speck === 0 ? -0.1 : 0);
          put(i, 206 * v, 132 * v, 84 * v);
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    // Fallen jacaranda petals.
    for (const [kind, tx, ty] of petals) {
      if (Math.abs(tx - x0 - 64) > 190 || Math.abs(ty - y0 - 64) > 130) continue;
      const rng = seeded(tx * 31 + ty), reach = kind === 'jaca' ? 96 : 56;
      for (let n = 0; n < reach * 1.6; n++) {
        const a = rng() * 7, d = Math.sqrt(rng()) * reach, tone = rng();
        const x = Math.round(tx + Math.cos(a) * d) - x0, y = Math.round(ty + Math.sin(a) * d * 0.42) - y0;
        if (x < 0 || y < 0 || x >= CHUNK || y >= CHUNK || ground.waterPast(x + x0, y + y0) < 0) continue;
        ctx.fillStyle = tone < 0.4 ? '#a765e0' : tone < 0.8 ? '#8446c4' : '#d9a5ff';
        ctx.fillRect(x, y, tone < 0.5 ? 2 : 1, 1);
      }
    }
    return canvas;
  }

  const get = (cx, cy) => {
    const key = cy * 100 + cx;
    if (!chunks.has(key)) chunks.set(key, paint(cx, cy));
    return chunks.get(key);
  };
  return {
    get,
    /** Paint one more chunk near (x, y), so none has to be painted in a hurry. */
    prepare(x, y) {
      const mx = x / CHUNK, my = y / CHUNK;
      let best = null, near = 5;
      for (let cy = 0; cy * CHUNK < WORLD.h; cy++) for (let cx = 0; cx * CHUNK < WORLD.w; cx++) {
        const d = Math.hypot(cx + 0.5 - mx, cy + 0.5 - my);
        if (d < near && !chunks.has(cy * 100 + cx)) { near = d; best = [cx, cy]; }
      }
      if (best) get(...best);
    },
  };
}
