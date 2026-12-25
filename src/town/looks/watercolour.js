// Watercolour Morning: thin washes on cotton paper, with a pencil line that comes and goes.
// The paper is the lightest colour. Kerbs and the gaps between washes are left bare.
import { inSquares } from '../land.js';
import { ROADS, seeded } from '../layout.js';
import { GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from '../terrain.js';

const TAU = Math.PI * 2;
const PAPER = '#fbf8f0', SEPIA = '#6b5248';
const SIDE = 480, FINE = 3; // a texture tile: canvas pixels across, and how many to an art pixel

/** Smooth noise from 0 to 1 that repeats at the tile's edge. `cells` is how many bumps across. */
function noise(cells, seed) {
  const rnd = seeded(seed), grid = Float32Array.from({ length: cells * cells }, rnd), out = new Float32Array(SIDE * SIDE);
  const cell = new Int32Array(SIDE), part = new Float32Array(SIDE);
  for (let i = 0; i < SIDE; i++) { const at = (i / SIDE) * cells, t = at % 1; cell[i] = at | 0; part[i] = t * t * (3 - 2 * t); }
  for (let y = 0; y < SIDE; y++) {
    const top = cell[y] * cells, low = ((cell[y] + 1) % cells) * cells, v = part[y];
    for (let x = 0; x < SIDE; x++) {
      const a = cell[x], b = (a + 1) % cells, u = part[x];
      out[y * SIDE + x] = (grid[top + a] * (1 - u) + grid[top + b] * u) * (1 - v) + (grid[low + a] * (1 - u) + grid[low + b] * u) * v;
    }
  }
  return out;
}

/** A repeating tile, fixed to the town so squares meet. `dot(i)` gives [r, g, b, alpha] for each pixel. */
function pattern(dot, scale = FINE) {
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const ctx = c.getContext('2d'), image = ctx.createImageData(SIDE, SIDE);
  for (let i = 0; i < SIDE * SIDE; i++) image.data.set(dot(i), i * 4);
  ctx.putImageData(image, 0, 0);
  const made = ctx.createPattern(c, 'repeat');
  made.setTransform(new DOMMatrix().scale(1 / scale));
  return made;
}

function mixColours() {
  const broad = noise(5, 11), middling = noise(13, 23), small = noise(34, 37), speck = noise(200, 41), tooth = noise(240, 53);
  const slope = (n, i) => n[i] - n[(i + SIDE + 1) % (SIDE * SIDE)];
  // How much pigment has settled: soft pools, a second wash with a darker rim, then grains.
  // Streets were painted in one go, so they have no second wash.
  const settled = new Float32Array(SIDE * SIDE), even = new Float32Array(SIDE * SIDE);
  for (let i = 0; i < settled.length; i++) {
    const wet = broad[i] * 0.55 + middling[i] * 0.33 + small[i] * 0.12, over = Math.min(1, Math.max(0, (wet - 0.52) * 22)), rim = Math.exp(-(((wet - 0.55) / 0.018) ** 2));
    even[i] = 0.55 + (wet - 0.5) * 0.7 + (speck[i] - 0.5) * 0.36;
    settled[i] = 0.55 + (wet - 0.5) * 0.9 + over * 0.2 + rim * 0.2 + (speck[i] - 0.5) * 0.3;
  }
  /** A flat wash from thin to thick. */
  const wash = (thin, thick, scale, pigment = settled) => pattern((i) => { const t = pigment[i]; return [thin[0] + (thick[0] - thin[0]) * t, thin[1] + (thick[1] - thin[1]) * t, thin[2] + (thick[2] - thin[2]) * t, 255]; }, scale);
  return {
    // The grass is mixed coarser, so the eye does not catch it repeating.
    grass: wash([238, 235, 212], [184, 192, 154], 1.7),
    path: wash([249, 241, 224], [233, 215, 188], FINE, even),
    sand: wash([250, 240, 214], [238, 219, 178]),
    road: wash([236, 231, 229], [187, 184, 191], FINE, even),
    river: wash([234, 239, 238], [178, 199, 209], 1.7),
    plank: wash([236, 215, 188], [201, 168, 135], FINE, even),
    pencil: pattern((i) => [107, 84, 74, Math.max(0, Math.min(1, (middling[i] - 0.3) * 4)) * (0.35 + speck[i] * 0.6) * 235]),
    // The tooth of the paper, lit from the top left.
    paper: pattern((i) => { const lift = slope(tooth, i) + slope(small, i) * 2; return lift > 0 ? [255, 253, 246, Math.min(38, lift * 62)] : [112, 92, 84, Math.min(26, -lift * 38)]; }),
  };
}

/** The river's ripples: a few long pale strokes, and fewer dark ones. */
function rippleTile() {
  const c = document.createElement('canvas'), rnd = seeded(77);
  c.width = c.height = SIDE;
  const ctx = c.getContext('2d');
  ctx.lineCap = 'round';
  for (let n = 0; n < 46; n++) {
    const x = rnd() * SIDE, y = rnd() * SIDE, long = 26 + rnd() * 70, sag = 2 + rnd() * 5;
    ctx.strokeStyle = n % 4 ? 'rgba(252,252,248,.5)' : 'rgba(108,146,172,.28)'; ctx.lineWidth = 1.5 + rnd() * 3;
    for (const dx of [0, -SIDE]) for (const dy of [0, -SIDE]) { ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.quadraticCurveTo(x + dx + long / 2, y + dy + sag, x + dx + long, y + dy); ctx.stroke(); }
  }
  const made = ctx.createPattern(c, 'repeat');
  made.setTransform(new DOMMatrix().scale(1 / FINE));
  return made;
}

/** Every dash down the middle of the streets, corners cut the way terrain.js cuts them. */
function streetDashes() {
  const dashes = [], toward = (b, q) => { const d = Math.hypot(q[0] - b[0], q[1] - b[1]), f = Math.min(22, d / 2) / d; return [b[0] + (q[0] - b[0]) * f, b[1] + (q[1] - b[1]) * f]; };
  for (const [, points] of ROADS) {
    const line = points.flatMap((p, i) => (i && i < points.length - 1 ? [toward(p, points[i - 1]), toward(p, points[i + 1])] : [p]));
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1], line[i]], long = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / long, dy = (by - ay) / long;
      const count = Math.max(1, Math.round(long / 26)), gap = long / count;
      for (let n = 0; n < count; n++) { const from = (n + 0.5) * gap - 6; dashes.push([ax + dx * from, ay + dy * from, ax + dx * (from + 12), ay + dy * (from + 12)]); }
    }
  }
  return dashes;
}

export function create({ trees, calm }) {
  const paint = mixColours(), ripples = rippleTile(), middle = streetDashes();

  /** One wash with bare paper round it, and its edge dried darker. */
  function lay(ctx, land, name, wash, edge) {
    ctx.fillStyle = wash; ctx.fill(land.area(name));
    ctx.strokeStyle = PAPER; ctx.lineWidth = 1.6; ctx.stroke(land.edge(name, 0.3));
    const rim = land.edge(name, -1.3);
    ctx.strokeStyle = edge;
    ctx.globalAlpha = 0.15; ctx.lineWidth = 5; ctx.stroke(rim);
    ctx.globalAlpha = 0.4; ctx.lineWidth = 1; ctx.stroke(rim);
    ctx.globalAlpha = 1;
  }
  const pencil = (ctx, shape, width = 0.7) => { ctx.strokeStyle = paint.pencil; ctx.lineWidth = width; ctx.stroke(shape); };

  function dashes(ctx, land) {
    ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.beginPath();
    for (const [ax, ay, bx, by] of middle) if (Math.abs(ax - land.x - 64) < 90 && Math.abs(ay - land.y - 64) < 90) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
    ctx.stroke();
  }

  function bridge(ctx, land, b) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0, lines = new Path2D();
    ctx.fillStyle = 'rgba(92,116,158,.26)'; if (b.across) ctx.fillRect(b.x0, b.y1, w, 13); else ctx.fillRect(b.x1, b.y0 + 6, 8, h - 6);
    ctx.fillStyle = PAPER; ctx.fillRect(b.x0, b.y0, w, h);
    if (b.across) {
      ctx.fillStyle = paint.path; ctx.fillRect(b.x0, b.y0 + 1, w, 7); ctx.fillRect(b.x0, b.y1 - 8, w, 7);
      ctx.fillStyle = paint.road; ctx.fillRect(b.x0, b.y0 + 9.5, w, h - 19);
      for (const y of [b.y0 + 0.5, b.y0 + 8.6, b.y1 - 8.6, b.y1 - 0.5]) { lines.moveTo(b.x0, y); lines.lineTo(b.x1, y); }
      ctx.save(); ctx.beginPath(); ctx.rect(b.x0, b.y0 + 9, w, h - 18); ctx.clip(); dashes(ctx, land); ctx.restore();
      pencil(ctx, lines, 1);
      return;
    }
    ctx.fillStyle = paint.plank; ctx.fillRect(b.x0 + 3, b.y0, w - 6, h);
    ctx.fillStyle = 'rgba(150,108,82,.22)';
    for (let y = b.y0, n = 0; y < b.y1; y += 7, n++) { if (n % 3 === 1 || n % 7 === 0) ctx.fillRect(b.x0 + 3, y, w - 6, 6.4); lines.moveTo(b.x0 + 3, y); lines.lineTo(b.x1 - 3, y); }
    pencil(ctx, lines, 0.9);
    // Hand rails, with a post every other plank.
    for (const x of [b.x0 + 1.5, b.x1 - 1.5]) {
      ctx.fillStyle = '#c9a283'; ctx.fillRect(x - 1.5, b.y0, 3, h);
      ctx.fillStyle = '#8f6a55'; for (let y = b.y0 + 3; y < b.y1; y += 14) ctx.fillRect(x - 1.6, y, 3.2, 3.4);
    }
  }

  /** Grass darkens, then a thread of bare paper, then the river's own dark edge. */
  function bank(ctx, land) {
    ctx.globalCompositeOperation = 'destination-out'; ctx.fill(land.area('water')); ctx.globalCompositeOperation = 'source-over';
    for (const [by, strokes] of [[3, [[9, 'rgba(122,142,98,.2)'], [2, 'rgba(112,130,92,.34)']]], [-3.4, [[11, 'rgba(98,138,166,.15)'], [2.6, 'rgba(88,128,160,.38)']]], [0, [[2.8, PAPER]]]]) {
      const line = land.edge('water', by);
      for (const [width, colour] of strokes) { ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke(line); }
    }
    pencil(ctx, land.edge('water', 1.5), 0.8);
  }

  function ground(ctx, land) {
    ctx.lineCap = 'round';
    ctx.fillStyle = paint.grass; ctx.fillRect(land.x, land.y, land.size, land.size);
    // Outlines take time to trace, so leave out whatever is nowhere near this square.
    const has = (name) => land.past(name, land.x + land.size / 2, land.y + land.size / 2) < 112;
    if (has('sand')) lay(ctx, land, 'sand', paint.sand, '#c9a878');
    if (has('path')) { lay(ctx, land, 'path', paint.path, '#bf9d80'); pencil(ctx, land.edge('path', 1.2)); }
    if (has('road')) {
      ctx.strokeStyle = PAPER; ctx.lineWidth = 3.4; ctx.stroke(land.edge('kerb', -0.8));
      pencil(ctx, land.edge('kerb', 0.8), 0.6);
      lay(ctx, land, 'road', paint.road, '#87818c');
      dashes(ctx, land);
    }
    if (has('water')) bank(ctx, land);

    // Tufts, in pencil and a touch of green. A few dots of colour for flowers.
    land.scatter(27, (x, y, rnd, kind) => {
      if (kind !== GRASS || rnd() < 0.3 || land.past('water', x, y) < 7 || land.past('path', x, y) < 4) return;
      const tall = 2.6 + rnd() * 2.6;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(98,112,78,.62)' : 'rgba(118,100,84,.5)'; ctx.lineWidth = 0.6; ctx.beginPath();
      for (const lean of [-1.7, -0.3, 1.5]) { ctx.moveTo(x + lean * 0.5, y); ctx.quadraticCurveTo(x + lean * 0.6, y - tall * 0.6, x + lean * 1.4, y - tall * (1 - Math.abs(lean) * 0.12)); }
      ctx.stroke();
      if (rnd() < 0.25) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(232,178,152,.9)' : 'rgba(255,253,246,.95)'; for (let n = 0; n < 3; n++) { ctx.beginPath(); ctx.arc(x + 4 + rnd() * 7, y - rnd() * 5, 0.9, 0, TAU); ctx.fill(); } }
    });
    // Fallen jacaranda petals, each a small wet dab.
    for (const [kind, tx, ty] of land.jacarandas) {
      const rnd = seeded(tx * 31 + ty), reach = kind === 'jaca' ? 86 : 50;
      for (let n = 0; n < reach * 0.55; n++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * reach, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * 0.42, tone = rnd(), size = 0.9 + rnd() * 1.2, turn = rnd() * 3;
        if (x < land.x - 3 || y < land.y - 3 || x > land.x + land.size + 3 || y > land.y + land.size + 3 || land.past('water', x, y) < 2) continue;
        ctx.fillStyle = tone < 0.45 ? 'rgba(166,146,204,.6)' : tone < 0.8 ? 'rgba(190,172,220,.65)' : 'rgba(142,122,186,.5)';
        ctx.beginPath(); ctx.ellipse(x, y, size * 1.35, size * 0.75, turn, 0, TAU); ctx.fill();
      }
    }
    for (const b of land.bridges) bridge(ctx, land, b);
  }

  /** Cover the view with a tile that stays put in the town, or drifts by (dx, dy). */
  function cover(ctx, view, fill, dx = 0, dy = 0) {
    const x = view.x + dx, y = view.y + dy;
    ctx.translate(-x, -y); ctx.fillStyle = fill; ctx.fillRect(x, y, view.w, view.h); ctx.translate(x, y);
  }
  const petals = Array.from({ length: calm ? 0 : 5 }, () => ({ x: Math.random() * 600, y: Math.random() * 600, s: Math.random() }));

  return {
    chunk: inSquares(ground, trees),
    shadow: { colour: '#6472a6', alpha: 0.27, lean: 0.34, squash: 0.3, all: true },
    glow: null,
    tones: { [WATER]: [192, 208, 215], [ROAD]: [207, 204, 208], [KERB]: [250, 247, 238], [PATH]: [242, 229, 206], [DECK]: [216, 190, 160], [SAND_]: [243, 229, 196], [GRASS]: [[209, 211, 182], [201, 204, 172]] },
    doses: ['#12998c', '#fbf8f0'],
    water(ctx, view, time) {
      cover(ctx, view, paint.river);
      cover(ctx, view, ripples, Math.sin(time * 0.22) * 5 - time * 0.9, Math.sin(time * 0.31) * 1.2);
    },
    foot(ctx, x, y, r) {
      ctx.fillStyle = 'rgba(92,104,156,.2)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y, r * 1.12, r * 0.44, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 0.5, y, r * 0.74, r * 0.28, 0, 0, TAU); ctx.fill();
    },
    ring(ctx, x, y, r, type) {
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, TAU);
      ctx.strokeStyle = 'rgba(251,248,240,.9)'; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = type === 'cure' ? '#12998c' : '#cf7a45'; ctx.lineWidth = 1.8; ctx.stroke();
    },
    pin(ctx, x, y, open) {
      ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.bezierCurveTo(x - 2, y + 7, x - 6, y + 5, x - 6, y + 1); ctx.arc(x, y + 1, 6, Math.PI, 0); ctx.bezierCurveTo(x + 6, y + 5, x + 2, y + 7, x, y + 11);
      ctx.lineJoin = 'round'; ctx.strokeStyle = PAPER; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = open ? '#d9733f' : '#a8a0b8'; ctx.fill();
      ctx.strokeStyle = open ? '#94452a' : '#756c88'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x, y + 1, 2.3, 0, TAU); ctx.fill();
    },
    post(ctx, x, y) {
      ctx.fillStyle = 'rgba(92,104,156,.24)'; ctx.beginPath(); ctx.ellipse(x + 4, y - 0.5, 8, 1.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a98265'; ctx.fillRect(x - 1.3, y - 13, 2.6, 13);
      ctx.beginPath(); ctx.moveTo(x - 11, y - 25); ctx.lineTo(x + 10.5, y - 25.6); ctx.lineTo(x + 11, y - 12.6); ctx.lineTo(x - 10.6, y - 12); ctx.closePath();
      ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = SEPIA; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.lineWidth = 0.8; ctx.beginPath();
      for (const [dy, w] of [[-21.5, 14], [-18.5, 11], [-15.5, 13]]) { ctx.moveTo(x - 7.5, y + dy); ctx.quadraticCurveTo(x - 7.5 + w / 2, y + dy - 0.9, x - 7.5 + w, y + dy); }
      ctx.stroke();
    },
    dose(ctx, x, y) {
      ctx.fillStyle = 'rgba(46,170,156,.22)'; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 3.7, 0, TAU); ctx.fillStyle = '#1ea596'; ctx.fill(); ctx.strokeStyle = '#0d6f66'; ctx.lineWidth = 0.7; ctx.stroke();
      ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x - 1.2, y - 1.3, 1.1, 0, TAU); ctx.fill();
    },
    // Bursts keep their colours, thinned with water.
    spark(ctx, x, y, colour, left) { ctx.globalAlpha = Math.min(0.7, left * 2); ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, 1.9, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; },
    weather(ctx, view, time) {
      for (const q of petals) {
        const wrap = (v, size) => (((v % (size + 20)) + size + 20) % (size + 20)) - 10;
        const x = wrap(q.x - view.x + time * (5 + q.s * 4), view.w), y = wrap(q.y - view.y + time * (4 + q.s * 3) + Math.sin(time * 0.8 + q.s * 9) * 5, view.h);
        ctx.fillStyle = q.s < 0.5 ? 'rgba(166,146,204,.8)' : 'rgba(192,174,222,.85)';
        ctx.beginPath(); ctx.ellipse(x, y, 2.3, 1.2, Math.sin(time * 0.9 + q.s * 20), 0, TAU); ctx.fill();
      }
      cover(ctx, view, paint.paper);
    },
  };
}
