// Moonlit Woodblock: flat inks printed from carved wood, by the light of one moon.
// Every look has the same parts, listed in looks/README.md.
import { ROADS, seeded } from '../layout.js';
import { inSquares } from '../land.js';
import { wobble, GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from '../terrain.js';

const TAU = Math.PI * 2;
const KEY = '#0a1222', MOON = '#e9e6d0', AMBER = '#e6b767', TEAL = '#2fb5a8';
const LAWN = '#1e4653', PAVING = '#6b848d', STREET = '#1b2b45', EDGING = '#91a5a6', BEACH = '#7d8d8b', RIVER = '#152d4c';

function sheet(w, h, k, draw) {
  const c = document.createElement('canvas');
  c.width = w * k; c.height = h * k;
  const ctx = c.getContext('2d');
  ctx.scale(k, k); draw(ctx);
  return c;
}

/** A pointed cut, the shape one push of the gouge leaves. */
function nick(ctx, x, y, long, wide, turn) {
  const c = Math.cos(turn), s = Math.sin(turn), mx = x + c * long * 0.4, my = y + s * long * 0.4, ex = x + c * long, ey = y + s * long;
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx - s * wide, my + c * wide, ex, ey);
  ctx.quadraticCurveTo(mx + s * wide, my - c * wide, x, y);
}

const GRAIN = 256; // art pixels before the wood repeats
/** The run of the plank: long wavering lines that meet themselves at every edge. */
const makeGrain = () => sheet(GRAIN, GRAIN, 3, (ctx) => {
  const rnd = seeded(11);
  for (let n = 0; n < 150; n++) {
    const y = rnd() * GRAIN, a = rnd() * TAU, b = rnd() * TAU, sway = 1 + rnd() * 2;
    ctx.strokeStyle = n % 3 ? 'rgba(8,16,34,.13)' : 'rgba(200,220,215,.055)';
    ctx.lineWidth = 0.3 + rnd() * 0.7;
    for (const up of [-GRAIN, 0, GRAIN]) {
      ctx.beginPath();
      for (let x = 0; x <= GRAIN; x += 8) ctx.lineTo(x, y + up + sway * Math.sin((x / GRAIN) * TAU + a) + 0.7 * Math.sin((x / GRAIN) * TAU * 3 + b));
      ctx.stroke();
    }
  }
});

const FADE = 640;
/** Where the printer wiped the ink back: broad soft patches of dark and light. */
const makeFade = () => sheet(FADE, FADE, 0.25, (ctx) => {
  const rnd = seeded(5);
  for (let n = 0; n < 18; n++) {
    const x = rnd() * FADE, y = rnd() * FADE, r = 90 + rnd() * 110, tone = n % 2 ? '8,18,40' : '120,170,170';
    for (const dx of [-FADE, 0, FADE]) for (const dy of [-FADE, 0, FADE]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, `rgba(${tone},${n % 2 ? 0.26 : 0.1})`); g.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = g; ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
});

const RIPPLE = 192;
/** Fine cuts lying along the water. `tones` are picked at random. */
const makeRipples = (seed, count, tones) => sheet(RIPPLE, RIPPLE, 2, (ctx) => {
  const rnd = seeded(seed);
  for (let n = 0; n < count; n++) {
    const x = rnd() * RIPPLE, y = rnd() * RIPPLE, long = 14 + rnd() * 34, wide = 0.5 + rnd() * 0.7;
    ctx.fillStyle = tones[(rnd() * tones.length) | 0];
    ctx.beginPath();
    for (const dx of [-RIPPLE, 0]) for (const dy of [-RIPPLE, 0, RIPPLE]) nick(ctx, x + dx, y + dy, long, wide, 0);
    ctx.fill();
  }
});

const GLINT = { w: 90, h: 240 };
/** The moon on the water: short pale cuts, thickest down the middle. */
const makeGlint = () => sheet(GLINT.w, GLINT.h, 2, (ctx) => {
  const rnd = seeded(23);
  ctx.fillStyle = MOON;
  ctx.beginPath();
  for (let y = 2; y < GLINT.h - 2; y += 3.5) for (let k = 0; k < 2; k++) {
    const off = (rnd() + rnd() + rnd() - 1.5) * 44, long = (5 + rnd() * 16) * (1 - Math.abs(off) / 80);
    nick(ctx, GLINT.w / 2 + off - long / 2, y, long, 0.9, 0);
  }
  ctx.fill();
});

const makeFirefly = () => sheet(12, 12, 3, (ctx) => {
  const g = ctx.createRadialGradient(6, 6, 0, 6, 6, 6);
  g.addColorStop(0, '#fbeebc'); g.addColorStop(0.16, '#f2d490'); g.addColorStop(0.2, 'rgba(230,183,103,.3)'); g.addColorStop(1, 'rgba(230,183,103,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 12, 12);
});

export function create({ trees, calm }) {
  const grain = makeGrain(), fade = makeFade(), firefly = makeFirefly(), glint = makeGlint();
  const ripples = [makeRipples(3, 104, ['#0d203b', '#0d203b', '#2b4f69']), makeRipples(8, 16, ['#416d85'])];

  /** Lay a repeating picture over the whole square, lined up with the town. */
  function overlay(ctx, land, picture, size) {
    const paint = ctx.createPattern(picture, 'repeat');
    paint.setTransform(new DOMMatrix().scale(size / picture.width));
    ctx.fillStyle = paint; ctx.fillRect(land.x, land.y, land.size, land.size);
  }
  const line = (ctx, path, colour, width) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke(path); };

  /** The dashes down the middle of each street. */
  function dashes(ctx, land) {
    ctx.save(); ctx.clip(land.area('road', -8));
    ctx.setLineDash([12, 14]); ctx.strokeStyle = '#8296a0'; ctx.lineWidth = 1.4;
    for (const [, points] of ROADS) { ctx.beginPath(); points.forEach((p, i) => { const next = points[i + 1]; if (i && next) ctx.arcTo(...p, ...next, 26); else ctx.lineTo(...p); }); ctx.stroke(); }
    ctx.restore();
  }

  function bridge(ctx, b) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    ctx.fillStyle = 'rgba(6,14,32,.5)'; ctx.fillRect(b.x0 + 4, b.y0 + 6, w, h + 5); // its shadow on the water
    ctx.fillStyle = b.across ? PAVING : '#536878'; ctx.fillRect(b.x0, b.y0, w, h);
    if (b.across) {
      ctx.fillStyle = STREET; ctx.fillRect(b.x0, b.y0 + 8, w, h - 16);
      ctx.fillStyle = EDGING; ctx.fillRect(b.x0, b.y0 + 7, w, 1.4); ctx.fillRect(b.x0, b.y1 - 8.4, w, 1.4);
      ctx.fillStyle = '#8296a0'; for (let x = b.x0 + 6; x < b.x1 - 12; x += 26) ctx.fillRect(x, (b.y0 + b.y1) / 2 - 0.7, 12, 1.4);
      ctx.fillStyle = KEY; ctx.fillRect(b.x0, b.y0 - 1, w, 2); ctx.fillRect(b.x0, b.y1 - 1, w, 2);
      return;
    }
    for (let y = b.y0, n = 0; y < b.y1; y += 8, n++) {
      ctx.fillStyle = ['#5a7080', '#4b6070', '#647b88'][(n * 7) % 3]; ctx.fillRect(b.x0, y, w, 8);
      ctx.fillStyle = KEY; ctx.fillRect(b.x0, y, w, 0.9);
    }
    for (const x of [b.x0, b.x1 - 4]) {
      ctx.fillStyle = '#91a5a6'; ctx.fillRect(x, b.y0, 4, h);
      ctx.fillStyle = KEY; ctx.fillRect(x - 0.6, b.y0, 1.1, h); ctx.fillRect(x + 3.5, b.y0, 1.1, h);
      for (let y = b.y0; y <= b.y1; y += 32) { ctx.fillStyle = KEY; ctx.fillRect(x - 1.6, y - 4, 7.2, 8); ctx.fillStyle = MOON; ctx.fillRect(x - 0.6, y - 3, 5.2, 4); }
    }
  }

  function ground(ctx, land) {
    ctx.lineCap = 'round';
    ctx.fillStyle = LAWN; ctx.fillRect(land.x, land.y, land.size, land.size);
    ctx.fillStyle = BEACH; ctx.fill(land.area('sand'));
    line(ctx, land.edge('path', 1.2), KEY, 2.4);
    ctx.fillStyle = PAVING; ctx.fill(land.area('path'));
    line(ctx, land.edge('kerb', 0.5), KEY, 1);
    ctx.fillStyle = EDGING; ctx.fill(land.area('kerb'));
    ctx.fillStyle = STREET; ctx.fill(land.area('road'));
    dashes(ctx, land);
    overlay(ctx, land, fade, FADE);

    // Grass in small carved tufts, gathered in drifts so most of the lawn stays bare.
    const cuts = { '#3a7079': new Path2D(), '#133241': new Path2D(), '#55707a': new Path2D(), '#68797b': new Path2D() };
    land.scatter(15, (x, y, rnd, kind) => {
      const drift = wobble(x * 0.9 + 60, y * 0.9) + rnd() * 0.5;
      if (kind === GRASS && drift > 0.42 && land.past('path', x, y) > 5 && land.past('water', x, y) > 6) {
        const tone = cuts[rnd() < 0.7 ? '#3a7079' : '#133241'], tall = 4.5 + rnd() * 3.5;
        for (const lean of [-0.5, 0.05, 0.55]) nick(tone, x + lean * 2, y, tall * (1 - Math.abs(lean) * 0.4), 0.8, -Math.PI / 2 + lean);
      } else if (kind === PATH && drift > 0.5 && land.past('path', x, y) < -4) nick(cuts['#55707a'], x, y, 5 + rnd() * 9, 0.6, rnd() * 0.3 - 0.15);
      else if (kind === SAND_ && drift > 0.1) nick(cuts['#68797b'], x, y, 8 + rnd() * 12, 0.7, 0.1);
    });
    for (const [colour, path] of Object.entries(cuts)) { ctx.fillStyle = colour; ctx.fill(path); }

    // Fallen jacaranda flowers, pale as paper.
    const fallen = [new Path2D(), new Path2D()];
    for (const [kind, tx, ty] of land.jacarandas) {
      const rnd = seeded(tx * 31 + ty), reach = kind === 'jaca' ? 84 : 50;
      for (let n = 0; n < reach * 0.7; n++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * reach, turn = rnd() * TAU, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * 0.42;
        if (land.past('water', x, y) > 3) nick(fallen[n % 2], x, y, 3.4, 1.3, turn);
      }
    }
    ctx.fillStyle = '#8482a5'; ctx.fill(fallen[0]); ctx.fillStyle = '#b4b0c8'; ctx.fill(fallen[1]);
    overlay(ctx, land, grain, GRAIN);

    // The river's edge: a dark cut bank, then pale lines following it out.
    line(ctx, land.edge('water', 3.5), '#4c7480', 1.2);
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = KEY; ctx.fill(land.area('water')); ctx.globalCompositeOperation = 'source-over';
    line(ctx, land.edge('water'), KEY, 4);
    ctx.lineCap = 'butt';
    line(ctx, land.edge('water', -4), 'rgba(150,184,188,.75)', 1.1); line(ctx, land.edge('water', -9), 'rgba(110,150,165,.38)', 0.9);
    for (const b of land.bridges) bridge(ctx, b);
  }

  const wrap = (v, size) => ((v % size) + size) % size;
  const drifting = Array.from({ length: calm ? 0 : 18 }, (_, n) => ({ x: Math.random() * 900, y: Math.random() * 900, s: Math.random(), petal: n % 3 === 0 }));

  return {
    chunk: inSquares(ground, trees),
    lift: { herbs: ['color-dodge', '#8a8f86', 0.55] }, // printed darker than the rest of the town
    shadow: { colour: '#081126', alpha: 0.42, lean: 0.34, squash: 0.3, all: true },
    glow: { stops: [[0, 'rgba(230,170,90,.34)'], [0.45, 'rgba(210,140,70,.12)'], [1, 'rgba(200,130,70,0)']], lamps: 0.8, windows: 0.4 },
    tones: { [WATER]: [21, 45, 76], [ROAD]: [27, 43, 69], [KERB]: [145, 165, 166], [PATH]: [107, 132, 141], [DECK]: [130, 150, 158], [SAND_]: [125, 141, 139], [GRASS]: [[30, 70, 83], [36, 78, 91]] },
    doses: [TEAL, '#0a1222'],
    water(ctx, view, time) {
      ctx.fillStyle = RIVER; ctx.fillRect(0, 0, view.w, view.h);
      ripples.forEach((tile, n) => {
        const ox = wrap(view.x + time * (n ? -2.2 : 1.6), RIPPLE), oy = wrap(view.y, RIPPLE);
        for (let y = -oy; y < view.h; y += RIPPLE) for (let x = -ox; x < view.w; x += RIPPLE) ctx.drawImage(tile, x, y, RIPPLE, RIPPLE);
      });
      // The moon keeps its place in the sky, so its light keeps its place on the screen.
      ctx.globalAlpha = 0.34 + Math.sin(time * 0.5) * 0.07;
      for (let y = -wrap(view.y, GLINT.h); y < view.h; y += GLINT.h) ctx.drawImage(glint, view.w * 0.64 - GLINT.w / 2 + Math.sin(time * 0.35) * 2, y, GLINT.w, GLINT.h);
      ctx.globalAlpha = 1;
    },
    foot(ctx, x, y, r) { ctx.fillStyle = 'rgba(8,16,36,.5)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU); ctx.fill(); },
    ring(ctx, x, y, r, type) {
      for (const [colour, width] of [[KEY, 4], [type === 'cure' ? '#4fd3c2' : MOON, 2]]) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, TAU); ctx.stroke(); }
    },
    // A drop of lamplight, or an empty one where nothing is built yet.
    pin(ctx, x, y, open) {
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.quadraticCurveTo(x - 7, y + 5, x - 6, y); ctx.arc(x, y, 6, Math.PI, 0); ctx.quadraticCurveTo(x + 7, y + 5, x, y + 12);
      ctx.fillStyle = open ? AMBER : '#4a6076'; ctx.fill(); ctx.strokeStyle = KEY; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = open ? '#fbf3d6' : '#91a5a6'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
    },
    dose(ctx, x, y) {
      ctx.fillStyle = 'rgba(79,211,194,.28)'; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
      ctx.fillStyle = TEAL; ctx.strokeStyle = KEY; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 3.8, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = MOON; ctx.beginPath(); ctx.arc(x - 1.2, y - 1.2, 1.1, 0, TAU); ctx.fill();
    },
    spark(ctx, x, y, colour, left) { ctx.fillStyle = colour; ctx.beginPath(); nick(ctx, x, y, left > 0.3 ? 4 : 2.4, 1.3, x); ctx.fill(); },
    post(ctx, x, y) {
      ctx.fillStyle = 'rgba(8,16,36,.5)'; ctx.beginPath(); ctx.ellipse(x + 3, y, 8, 2.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = KEY; ctx.lineWidth = 1.4;
      for (const [colour, ...at] of [['#4c5d70', x - 1.6, y - 13, 3.2, 13], ['#d6d3bf', x - 11, y - 26, 22, 14]]) { ctx.fillStyle = colour; ctx.fillRect(...at); ctx.strokeRect(...at); }
      ctx.fillStyle = '#3b4f66'; for (const [dy, w] of [[-22.6, 15], [-19.4, 12], [-16.2, 14]]) ctx.fillRect(x - 8, y + dy, w, 1.2);
    },
    // Fireflies that come up and fade slowly, and now and then a petal.
    weather(ctx, view, time) {
      for (const q of drifting) {
        const x = wrap(q.x - view.x + time * (q.petal ? 5 : 2) + Math.sin(time * 0.4 + q.s * 20) * 9, view.w + 24) - 12, y = wrap(q.y - view.y + time * (q.petal ? 6 : -1.5) + Math.sin(time * 0.3 + q.s * 40) * 7, view.h + 24) - 12;
        if (q.petal) { ctx.fillStyle = '#b4b0c8'; ctx.beginPath(); nick(ctx, x, y, 4.5, 1.6, Math.sin(time * 0.5 + q.s * 9)); ctx.fill(); continue; }
        ctx.globalAlpha = 0.2 + 0.6 * (0.5 + 0.5 * Math.sin(time * 0.6 + q.s * 30)); ctx.drawImage(firefly, x - 6, y - 6, 12, 12);
      }
      ctx.globalAlpha = 1;
    },
  };
}
