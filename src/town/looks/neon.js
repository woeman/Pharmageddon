// Neon After Dark: wet black streets, and every edge a tube of light.
import { BUILDINGS, PROPS, ROADS, seeded } from '../layout.js';
import { inSquares } from '../land.js';
import { GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from '../terrain.js';

const TAU = Math.PI * 2;
const MAGENTA = '#ff2ec8', VIOLET = '#9e54ff', BLUE = '#3480ff', GREEN = '#8cff28', ORANGE = '#ff7a1e', AMBER = '#ffce46', LILAC = '#ceb2ff', TEAL = '#1effd6', WHITE = '#fff6ff';
const LIGHTS = [MAGENTA, AMBER, BLUE, VIOLET, ORANGE, GREEN];

/** Paint something small once, at the sharpest zoom, with its glow baked in. */
function stamp(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w * 3; c.height = h * 3;
  const ctx = c.getContext('2d');
  ctx.scale(3, 3); ctx.lineCap = ctx.lineJoin = 'round';
  draw(ctx);
  return { put: (to, x, y) => to.drawImage(c, x, y, w, h), c };
}
/** One tube of light: a wide faint glow, the colour, then a white-hot middle. */
function tube(ctx, path, colour, width = 1.2, power = 1) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, alpha, ink] of [[9, 0.07, colour], [5.5, 0.12, colour], [3, 0.26, colour], [1, 1, colour], [0.42, 0.85, WHITE]]) {
    ctx.globalAlpha = alpha * power; ctx.lineWidth = width * w; ctx.strokeStyle = ink; ctx.stroke(path);
  }
  ctx.globalAlpha = 1;
}
/** A soft blob of one colour, to build reflections from. */
const haze = (colour) => stamp(16, 16, (ctx) => {
  const g = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  g.addColorStop(0, colour); g.addColorStop(0.35, `${colour}99`); g.addColorStop(1, `${colour}00`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 16);
}).c;
/** A light's reflection in something wet: a tall streak that breaks into bars further down. */
const streak = (blob, seed) => stamp(16, 64, (ctx) => {
  const rnd = seeded(seed);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5; ctx.drawImage(blob, 2.5, -26, 11, 78);
  for (let y = 5; y < 58; y += 3.4 + y * 0.05) { const fade = 1 - y / 64, wide = 7 + rnd() * 8; ctx.globalAlpha = fade * (0.35 + rnd() * 0.4); ctx.drawImage(blob, 8 - wide / 2 + (rnd() - 0.5) * 2, y, wide, 2 + fade * 1.6); }
}).c;
/** The middle of each street, with its corners cut the way terrain.js cuts them. */
const middles = () => {
  const path = new Path2D();
  for (const [, line] of ROADS) {
    path.moveTo(...line[0]);
    for (let i = 1; i < line.length - 1; i++) for (const to of [line[i - 1], line[i + 1]]) {
      const [x, y] = line[i], d = Math.hypot(to[0] - x, to[1] - y), f = Math.min(22, d / 2) / d;
      path.lineTo(x + (to[0] - x) * f, y + (to[1] - y) * f);
    }
    path.lineTo(...line[line.length - 1]);
  }
  return path;
};

export function create({ atlas, trees, calm }) {
  const hazes = LIGHTS.map(haze), streaks = hazes.map((blob, i) => streak(blob, i * 7 + 3)), lanes = middles();
  // Every lit thing drops a few streaks on the wet ground in front of it.
  const mirrored = [];
  for (const b of BUILDINGS) {
    const rnd = seeded(b.x * 31 + b.y), wide = atlas.things[b.id][2] * 0.84;
    for (let i = 0; i < wide / 9; i++) mirrored.push([b.x + ((i + 0.2 + rnd() * 0.6) * 9 - wide / 2), b.y - 3, i % 2 ? 1 : Math.floor(rnd() * 5), 0.4 + rnd() * 0.45, 0.8 + rnd() * 0.5]);
  }
  for (const [kind, x, y] of PROPS) if (kind === 'lamp') mirrored.push([x, y - 2, 1, 1, 1]);

  function ground(ctx, land) {
    const { x: X, y: Y, size } = land, all = [X, Y, size, size];
    const shine = (list) => {
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, colour, alpha, long] of list) if (x > X - 10 && x < X + size + 10 && y > Y - 90 && y < Y + size) { ctx.globalAlpha = alpha; ctx.drawImage(streaks[colour], x - 8, y, 16, 64 * long); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    };
    ctx.fillStyle = '#070a14'; ctx.fillRect(...all);
    land.scatter(38, (x, y, rnd) => { // big soft patches, so the dark isn't flat
      const r = 24 + rnd() * 20, g = ctx.createRadialGradient(x, y, 0, x, y, r), tint = rnd() < 0.6 ? '16,44,34' : '34,18,64';
      g.addColorStop(0, `rgba(${tint},.5)`); g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }, 46);
    const sand = land.area('sand'), path = land.area('path'), kerb = land.area('kerb'), road = land.area('road');
    ctx.fillStyle = '#1a1026'; ctx.fill(sand);

    // Footpaths: dark glass flags with faint joints, lit along the outside.
    ctx.fillStyle = '#130d28'; ctx.fill(path);
    ctx.save(); ctx.clip(path);
    ctx.strokeStyle = VIOLET; ctx.globalAlpha = 0.17; ctx.lineWidth = 0.6; ctx.beginPath();
    for (let y = Math.floor(Y / 11) * 11; y <= Y + size; y += 11) {
      ctx.moveTo(X, y); ctx.lineTo(X + size, y);
      const step = ((y / 11) & 1) * 9;
      for (let x = Math.floor(X / 18) * 18 + step; x <= X + size; x += 18) { ctx.moveTo(x, y); ctx.lineTo(x, y + 11); }
    }
    ctx.stroke(); ctx.globalAlpha = 1;
    shine(mirrored);
    ctx.restore();
    tube(ctx, land.edge('path'), VIOLET, 0.8, 0.6);

    // Streets: wet and black, with the town upside down in them.
    ctx.fillStyle = '#0a0716'; ctx.fill(kerb);
    ctx.fillStyle = '#07060f'; ctx.fill(road);
    ctx.save(); ctx.clip(road);
    shine(mirrored);
    land.scatter(23, (x, y, rnd) => { if (rnd() < 0.4) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 + rnd() * 0.3; ctx.drawImage(streaks[Math.floor(rnd() * 5)], x - 8, y, 16, 20 + rnd() * 26); } }, 48, 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    tube(ctx, land.edge('road', 1), MAGENTA, 1.15);
    ctx.setLineDash([11, 13]); tube(ctx, lanes, AMBER, 1); ctx.setLineDash([]);

    // Sparse glowing blades. Fewer, brighter ones read better than a lawn.
    const blades = [[GREEN, 0.7], [GREEN, 0.38], [VIOLET, 0.6]].map(([colour, alpha]) => ({ colour, alpha, path: new Path2D() }));
    land.scatter(17, (x, y, rnd, kind) => {
      if (kind === SAND_) { if (rnd() < 0.5) { ctx.fillStyle = rnd() < 0.5 ? '#8f4a2c' : '#7a6aa0'; ctx.fillRect(x, y, 1, 1); } return; }
      if (kind !== GRASS || rnd() < 0.42 || land.past('water', x, y) < 4) return;
      const { path: tuft } = blades[Math.floor(rnd() ** 1.4 * 3)], tall = 2.6 + rnd() * 4.2, turn = (rnd() - 0.5) * 1.6;
      for (const lean of [-2.2, 0.2, 2.4]) { tuft.moveTo(x + lean * 0.35, y); tuft.quadraticCurveTo(x + lean * 0.4, y - tall * 0.7, x + lean + turn, y - tall * (1 - Math.abs(lean + turn) * 0.12)); }
    });
    ctx.lineCap = 'round';
    for (const { colour, alpha, path: tufts } of blades) {
      ctx.strokeStyle = colour;
      ctx.globalAlpha = alpha * 0.16; ctx.lineWidth = 3; ctx.stroke(tufts); ctx.globalAlpha = alpha; ctx.lineWidth = 0.7; ctx.stroke(tufts);
    }
    ctx.globalAlpha = 1;
    for (const [kind, tx, ty] of land.jacarandas) { // fallen blossom
      const rnd = seeded(tx * 31 + ty), reach = kind === 'jaca' ? 84 : 48;
      const petals = new Path2D(), halos = new Path2D();
      for (let n = 0; n < reach * 0.8; n++) {
        const a = rnd() * 7, d = Math.sqrt(rnd()) * reach, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * 0.42, r = 0.5 + rnd() * 0.7;
        if (x < X - 3 || y < Y - 3 || x > X + size + 3 || y > Y + size + 3) continue;
        halos.moveTo(x + r * 2.4, y); halos.arc(x, y, r * 2.4, 0, TAU);
        petals.moveTo(x + r * 1.3, y); petals.ellipse(x, y, r * 1.3, r * 0.8, 0, 0, TAU);
      }
      ctx.fillStyle = '#c58cff'; ctx.globalAlpha = 0.14; ctx.fill(halos); ctx.globalAlpha = 0.85; ctx.fill(petals); ctx.globalAlpha = 1;
    }

    // Cut the river out, then light its banks and their reflections.
    ctx.globalCompositeOperation = 'destination-out'; ctx.fill(land.area('water')); ctx.globalCompositeOperation = 'lighter';
    land.scatter(8, (x, y, rnd, kind) => {
      const deep = kind === WATER ? -land.past('water', x, y) : 0;
      if (deep < 2 || deep > 15 || rnd() < 0.35) return;
      ctx.globalAlpha = 0.5 * (1 - deep / 17); ctx.drawImage(streaks[rnd() < 0.6 ? 2 : Math.floor(rnd() * 5)], x - 4, y - 3, 8, 12 + rnd() * 18);
    }, 34, 3);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    tube(ctx, land.edge('water'), BLUE, 1.3);

    for (const b of land.bridges) bridge(ctx, b);
  }

  function bridge(ctx, { x0, x1, y0, y1, across }) {
    const w = x1 - x0, h = y1 - y0, rails = new Path2D(), planks = new Path2D();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7;
    if (across) for (let x = x0 + 9; x < x1; x += 15) ctx.drawImage(streaks[(x / 3) % 2 ? 0 : 1], x - 6, y1, 12, 44);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = across ? '#07060f' : '#1f0e1c'; ctx.fillRect(x0, y0, w, h);
    if (across) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      ctx.setLineDash([11, 13]); tube(ctx, lanes, AMBER, 1); ctx.setLineDash([]); ctx.restore();
      for (const y of [y0 + 1.5, y1 - 1.5]) { rails.moveTo(x0, y); rails.lineTo(x1, y); }
      for (const y of [y0 + 6, y1 - 6]) { planks.moveTo(x0, y); planks.lineTo(x1, y); }
      tube(ctx, planks, VIOLET, 0.7, 0.7); tube(ctx, rails, MAGENTA, 1.6);
      ctx.fillStyle = '#fff0c0'; for (let x = x0 + 6; x < x1; x += 12) for (const y of [y0 + 1.5, y1 - 1.5]) { ctx.beginPath(); ctx.arc(x, y, 1.2, 0, TAU); ctx.fill(); }
    } else {
      for (let y = y0 + 5; y < y1; y += 7) { planks.moveTo(x0 + 3, y); planks.lineTo(x1 - 3, y); }
      for (const x of [x0 + 1.5, x1 - 1.5]) { rails.moveTo(x, y0); rails.lineTo(x, y1); }
      tube(ctx, planks, ORANGE, 0.7, 0.6); tube(ctx, rails, LILAC, 1.5);
      ctx.fillStyle = AMBER; for (let y = y0 + 6; y < y1; y += 22) for (const x of [x0 + 1.5, x1 - 1.5]) { ctx.beginPath(); ctx.arc(x, y, 2, 0, TAU); ctx.fill(); }
    }
  }

  // The river: one square of long, wobbling reflections that joins up with itself.
  const TILE = 256, river = document.createElement('canvas');
  river.width = river.height = TILE * 2;
  {
    const ctx = river.getContext('2d'), rnd = seeded(77);
    ctx.scale(2, 2); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const x = (i + rnd()) * (TILE / 26), from = rnd() * TILE, long = 60 + rnd() * 110, wide = 6 + rnd() * 9, turn = rnd() * TAU, blob = hazes[Math.floor(rnd() * 5)], strong = 0.18 + rnd() * 0.36;
      for (let k = 0; k < long; k += 2.4 + rnd() * 3) {
        const y = (from + k) % TILE, w = wide * (0.5 + rnd() * 0.9), tall = 4 + rnd() * 5, px = x + Math.sin(k * 0.13 + turn) * 3 - w / 2;
        ctx.globalAlpha = Math.sin((k / long) * Math.PI) * strong * (0.5 + rnd() * 0.5);
        for (const ox of [0, -TILE, TILE]) for (const oy of [0, -TILE]) ctx.drawImage(blob, px + ox, y + oy, w, tall);
      }
    }
  }

  const pinned = (colour, core) => stamp(24, 24, (ctx) => {
    const p = new Path2D('M6 6 H18 L12 16 Z');
    ctx.fillStyle = '#120a26'; ctx.fill(p); ctx.globalAlpha = 0.45; ctx.fillStyle = colour; ctx.fill(p); ctx.globalAlpha = 1;
    tube(ctx, p, colour, 1.5); ctx.fillStyle = core; ctx.beginPath(); ctx.arc(12, 9.4, 1.6, 0, TAU); ctx.fill();
  });
  const openPin = pinned(AMBER, WHITE), shutPin = pinned('#7a5cb8', '#b9a2e6');
  const signpost = stamp(40, 44, (ctx) => {
    const board = new Path2D('M9 9 H31 V22 H9 Z'), pole = new Path2D('M20 23 V38'), words = new Path2D('M12.5 13 H27 M12.5 15.7 H23 M12.5 18.4 H26');
    tube(ctx, pole, VIOLET, 1.5); ctx.fillStyle = '#160b2c'; ctx.fill(board); tube(ctx, board, ORANGE, 1.2); ctx.strokeStyle = AMBER; ctx.lineWidth = 0.9; ctx.stroke(words);
  });
  const pill = stamp(24, 24, (ctx) => {
    const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 12);
    g.addColorStop(0, 'rgba(30,255,214,.75)'); g.addColorStop(0.4, 'rgba(30,255,214,.25)'); g.addColorStop(1, 'rgba(30,255,214,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 24, 24);
    ctx.lineWidth = 6; ctx.strokeStyle = TEAL; ctx.beginPath(); ctx.moveTo(12, 9.6); ctx.lineTo(12, 14.4); ctx.stroke();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#f2fffc'; ctx.stroke();
  });
  // Light from a shoe-sized puddle, so that nobody floats on the black.
  const puddle = stamp(32, 16, (ctx) => {
    ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    g.addColorStop(0, 'rgba(176,120,255,.5)'); g.addColorStop(0.45, 'rgba(140,70,255,.22)'); g.addColorStop(1, 'rgba(120,60,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  });
  const drops = Array.from({ length: calm ? 0 : 44 }, () => ({ x: Math.random() * 700, y: Math.random() * 700, s: Math.random() }));
  const motes = Array.from({ length: calm ? 0 : 12 }, (_, i) => ({ x: Math.random() * 600, y: Math.random() * 600, s: Math.random(), colour: [LILAC, MAGENTA, AMBER][i % 3] }));
  const wrap = (v, over) => ((v % over) + over) % over;

  return {
    chunk: inSquares(ground, trees),
    shadow: null,
    behind: ['source-atop', '#07050f', 0.5], // so a stand of jacarandas reads as one bright tree at a time
    glow: { stops: [[0, 'rgba(255,190,110,.34)'], [0.35, 'rgba(255,90,170,.13)'], [1, 'rgba(150,60,255,0)']], lamps: 0.8, windows: 0.35 },
    tones: { [WATER]: [14, 22, 74], [ROAD]: [196, 40, 158], [KERB]: [104, 28, 116], [PATH]: [62, 34, 104], [DECK]: [255, 150, 50], [SAND_]: [72, 38, 58], [GRASS]: [[10, 18, 26], [18, 46, 32]] },
    doses: [TEAL, '#4a3a78'],
    water(ctx, view, time) {
      ctx.fillStyle = '#05040f'; ctx.fillRect(0, 0, view.w, view.h);
      ctx.globalCompositeOperation = 'lighter';
      // Two copies slide past each other, so the light seems to break and join.
      for (const [alpha, dx, dy] of [[1, Math.sin(time * 0.5) * 3, time * 3], [0.55, 71 - time * 2, 40 + Math.sin(time * 0.4) * 5]]) {
        ctx.globalAlpha = alpha;
        for (let y = -wrap(view.y + dy, TILE); y < view.h; y += TILE) for (let x = -wrap(view.x + dx, TILE); x < view.w; x += TILE) ctx.drawImage(river, x, y, TILE, TILE);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    },
    foot(ctx, x, y, r) { ctx.drawImage(puddle.c, x - r * 1.5, y - r * 0.75, r * 3, r * 1.5); },
    ring(ctx, x, y, r, type) {
      const circle = new Path2D();
      circle.ellipse(x, y, r, r * 0.45, 0, 0, TAU);
      tube(ctx, circle, type === 'cure' ? TEAL : AMBER, 1.6);
    },
    pin(ctx, x, y, open) { (open ? openPin : shutPin).put(ctx, x - 12, y - 6); },
    post(ctx, x, y) { signpost.put(ctx, x - 20, y - 38); },
    dose(ctx, x, y) { pill.put(ctx, x - 12, y - 12); },
    spark(ctx, x, y, colour, left) {
      const r = left > 0.3 ? 1.1 : 0.7;
      ctx.fillStyle = colour;
      ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, r * 2.8, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    },
    weather(ctx, view, time) {
      if (calm) return;
      // Fine rain. All of it goes down in one stroke, which keeps phones quick.
      ctx.beginPath();
      for (const q of drops) {
        const x = wrap(q.x - view.x - time * 26, view.w + 30) - 15, y = wrap(q.y - view.y + time * (150 + q.s * 60), view.h + 40) - 20, long = 7 + q.s * 7;
        ctx.moveTo(x, y); ctx.lineTo(x - long * 0.15, y + long);
      }
      ctx.strokeStyle = 'rgba(190,170,255,.3)'; ctx.lineWidth = 0.6; ctx.stroke();
      for (const q of motes) {
        const x = wrap(q.x - view.x + Math.sin(time * 0.4 + q.s * 9) * 14, view.w + 20) - 10, y = wrap(q.y - view.y - time * (3 + q.s * 5), view.h + 20) - 10;
        ctx.fillStyle = q.colour;
        ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(x, y, 0.8, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
