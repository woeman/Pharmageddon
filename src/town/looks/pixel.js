// Golden Hour: the first look, 16-bit pixel art. One canvas pixel is one art pixel.
// Every look has the same parts, listed in looks/README.md.
import { PROPS, BRIDGES, seeded } from '../layout.js';
import { sampler, wobble, GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from '../terrain.js';

const CHUNK = 128, TAU = Math.PI * 2;
const BANK = 11; // height of the rock wall where land drops to water

/** Read the ground swatches out of the picture as raw pixels. */
function readSwatches(img, spots) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  return Object.fromEntries(Object.entries(spots).map(([name, [sx, sy, w, h]]) => [name, { w, h, px: x.getImageData(sx, sy, w, h).data }]));
}

export function create({ atlas, pictures, trees, calm }) {
  const swatches = readSwatches(pictures.ground, atlas.ground);
  const petals = [...PROPS, ...trees].filter(([k]) => k === 'jaca' || k === 'jaca2');

  function chunk(cx, cy) {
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

  // Water: one tile, drawn twice at different speeds.
  const tile = document.createElement('canvas');
  tile.width = swatches.water.w; tile.height = swatches.water.h;
  tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(swatches.water.px), swatches.water.w, swatches.water.h), 0, 0);

  const petalsInTheAir = Array.from({ length: calm ? 0 : 26 }, () => ({ x: Math.random() * 600, y: Math.random() * 600, s: Math.random() }));

  return {
    chunk,
    shadow: { colour: '#2c1050', alpha: 0.34, lean: 0.34, squash: 0.3, all: false },
    glow: { stops: [[0, 'rgba(255,190,90,.55)'], [0.4, 'rgba(255,150,60,.2)'], [1, 'rgba(255,120,60,0)']], lamps: 0.75, windows: 0.4 },
    tones: { [WATER]: [62, 44, 150], [ROAD]: [92, 70, 104], [KERB]: [226, 178, 132], [PATH]: [240, 188, 116], [DECK]: [130, 112, 160], [SAND_]: [226, 176, 110], [GRASS]: [[122, 148, 38], [134, 160, 44]] },
    doses: ['#5effe2', '#2c1050'],
    water(ctx, view, time) {
      for (const [alpha, vx, vy] of [[1, 5, 1.5], [0.4, -7, 3]]) {
        ctx.globalAlpha = alpha;
        const ox = (((view.x + time * vx) % tile.width) + tile.width) % tile.width, oy = (((view.y + time * vy) % tile.height) + tile.height) % tile.height;
        for (let y = -oy; y < view.h; y += tile.height) for (let x = -ox; x < view.w; x += tile.width) ctx.drawImage(tile, Math.round(x), Math.round(y));
      }
      ctx.globalAlpha = 1;
    },
    foot(ctx, x, y, r) { ctx.fillStyle = 'rgba(38,12,66,.38)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU); ctx.fill(); },
    ring(ctx, x, y, r, type) { ctx.strokeStyle = type === 'cure' ? '#5effe2' : '#ffe45c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, TAU); ctx.stroke(); },
    pin(ctx, x, y, open) {
      ctx.fillStyle = '#2a1434'; ctx.fillRect(x - 6, y - 1, 13, 7); ctx.fillRect(x - 4, y + 6, 9, 2); ctx.fillRect(x - 2, y + 8, 5, 2); ctx.fillRect(x, y + 10, 1, 1);
      ctx.fillStyle = open ? '#ffd23c' : '#8d6aa8'; ctx.fillRect(x - 5, y, 11, 5); ctx.fillRect(x - 3, y + 5, 7, 2); ctx.fillRect(x - 1, y + 7, 3, 2);
      ctx.fillStyle = open ? '#fff6e6' : '#b79acb'; ctx.fillRect(x - 5, y, 11, 1);
    },
    dose(ctx, px, py) {
      ctx.fillStyle = 'rgba(94,255,226,.35)'; ctx.fillRect(px - 5, py - 5, 10, 10);
      ctx.fillStyle = '#2a1434'; ctx.fillRect(px - 3, py - 4, 6, 8);
      ctx.fillStyle = '#5effe2'; ctx.fillRect(px - 2, py - 2, 4, 5); ctx.fillStyle = '#fff'; ctx.fillRect(px - 2, py - 3, 2, 2);
    },
    spark(ctx, x, y, colour, left) { const size = left > 0.3 ? 2 : 1; ctx.fillStyle = colour; ctx.fillRect(x, y, size, size); },
    post(ctx, px, py) {
      ctx.fillStyle = 'rgba(38,12,66,.38)'; ctx.fillRect(px - 5, py - 2, 14, 3);
      ctx.fillStyle = '#2a1434'; ctx.fillRect(px - 11, py - 25, 22, 14); ctx.fillRect(px - 2, py - 12, 4, 12);
      ctx.fillStyle = '#c98a50'; ctx.fillRect(px - 10, py - 24, 20, 12); ctx.fillStyle = '#f0c088'; ctx.fillRect(px - 10, py - 24, 20, 2);
      ctx.fillStyle = '#7a4630'; for (const [dy, w] of [[-20, 15], [-17, 12], [-14, 14]]) ctx.fillRect(px - 8, py + dy, w, 1);
      ctx.fillRect(px - 1, py - 11, 2, 10);
    },
    weather(ctx, view, time) {
      for (const q of petalsInTheAir) {
        const x = (((q.x - view.x + time * (14 + q.s * 12)) % (view.w + 20)) + view.w + 20) % (view.w + 20) - 10;
        const y = (((q.y - view.y + time * (9 + q.s * 9) + Math.sin(time * 2 + q.s * 9) * 6) % (view.h + 20)) + view.h + 20) % (view.h + 20) - 10;
        ctx.fillStyle = q.s < 0.5 ? '#b57bf0' : '#e2b6ff';
        ctx.fillRect(Math.round(x), Math.round(y), Math.sin(time * 5 + q.s * 20) > 0 ? 3 : 2, 2);
      }
    },
  };
}
