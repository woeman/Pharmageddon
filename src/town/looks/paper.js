// Paper Cut-Outs: stacked sheets of coloured paper in soft daylight. Every sheet
// has a pale cut edge and a short shadow on the one below.
import { ROADS, seeded } from '../layout.js';
import { inSquares } from '../land.js';
import { GRASS, PATH, ROAD, WATER, SAND_, DECK, KERB } from '../terrain.js';

const TAU = Math.PI * 2, FINE = 3; // canvas pixels to an art pixel in the ready-made bits
const SHADE = 'rgba(66,60,88,', TEAL = '#3f9d97';
const ROW = 27, WAVE = 576; // one strip of river
const BLUES = ['#8fb0c4', '#9dbbcb', '#84a6bc'];
const FLOWERS = ['#fbf7ee', '#c9b9e2', '#e3b6b0', '#ecd08e'];

/** Draw something once, at full size, to stamp many times. */
function piece(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * FINE); c.height = Math.round(h * FINE);
  const ctx = c.getContext('2d');
  ctx.scale(FINE, FINE);
  draw(ctx);
  return { c, w, h };
}
/** Cut a shape out of paper. Shadows ignore the scale of the drawing, so `k` puts it back. */
function cut(ctx, shape, colour, lift, k, dark = 0.34) {
  ctx.shadowColor = `${SHADE}${dark})`; ctx.shadowBlur = lift * k * 1.7; ctx.shadowOffsetX = lift * k * 0.45; ctx.shadowOffsetY = lift * k * 0.8;
  ctx.fillStyle = colour; ctx.fill(shape);
  ctx.shadowColor = 'transparent';
}
const line = (ctx, shape, colour, width) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke(shape); };
const box = (x, y, w, h, r = 1) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
function petal(p, x, y, long, wide, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), at = (a, b) => [x + a * c - b * s, y + a * s + b * c];
  p.moveTo(x, y); p.quadraticCurveTo(...at(long * 0.55, wide), ...at(long, 0)); p.quadraticCurveTo(...at(long * 0.55, -wide), x, y);
}
function flower(ctx, x, y, r, colour, turn, k) {
  const p = new Path2D();
  for (let i = 0; i < 5; i++) { const a = turn + (i * TAU) / 5; p.moveTo(x + Math.cos(a) * r * 0.55 + r * 0.5, y + Math.sin(a) * r * 0.55); p.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, 0, TAU); }
  cut(ctx, p, colour, 0.6, k);
  ctx.fillStyle = '#d9b264'; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill();
}
/** A rounded patch with a gently scalloped edge. */
function patch(x, y, rx, ry, rnd) {
  const p = new Path2D(), n = 9 + Math.floor(rnd() * 4), turn = rnd() * TAU, r = Array.from({ length: n }, () => 0.86 + rnd() * 0.14);
  const at = (i, k) => { const a = turn + (i / n) * TAU; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; };
  p.moveTo(...at(0, r[0]));
  for (let i = 0; i < n; i++) p.quadraticCurveTo(...at(i + 0.5, 1.12 * r[i]), ...at(i + 1, r[(i + 1) % n]));
  return p;
}
/** The middle of each street, with its corners cut the way terrain.js cuts them, and stopping short of junctions. */
const middles = ROADS.map(([half, points]) => {
  const toward = (b, q, by) => { const d = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, f = Math.min(by, d / 2) / d; return [b[0] + (q[0] - b[0]) * f, b[1] + (q[1] - b[1]) * f]; };
  const last = points.length - 1, out = [toward(points[0], points[1], half + 9)], p = new Path2D();
  for (let i = 1; i < last; i++) out.push(toward(points[i], points[i - 1], 22), toward(points[i], points[i + 1], 22));
  out.push(toward(points[last], points[last - 1], half + 9));
  out.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  return p;
});

export function create({ trees, calm }) {
  // Paper fibre: faint short strands over one square of ground, wrapping at the edges.
  const fibre = piece(128, 128, (ctx) => {
    const rnd = seeded(7);
    ctx.lineWidth = 0.3;
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * 128, y = rnd() * 128, a = rnd() * TAU, l = 1 + rnd() * 2.6, bend = rnd() - 0.5;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(70,64,80,.06)';
      for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) {
        if (x + ox < -4 || x + ox > 132 || y + oy < -4 || y + oy > 132) continue;
        ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.quadraticCurveTo(x + ox + Math.cos(a + bend) * l * 0.5, y + oy + Math.sin(a + bend) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); ctx.stroke();
      }
    }
  });

  function ground(ctx, land) {
    const k = ctx.getTransform().a, whole = new Path2D();
    whole.rect(land.x, land.y, land.size, land.size);
    const sheet = (name, colour, lift, by = 0) => { cut(ctx, land.area(name, by), colour, lift, k); line(ctx, land.edge(name, by - 0.3), 'rgba(255,255,255,.5)', 0.6); };
    ctx.fillStyle = '#a9ba8d'; ctx.fill(whole);
    // Lawns: big offcuts of nearly the same green.
    land.scatter(74, (x, y, rnd, kind) => {
      const p = patch(x, y, 34 + rnd() * 30, 22 + rnd() * 20, rnd), tone = rnd();
      if (kind !== GRASS) return;
      cut(ctx, p, tone < 0.4 ? '#b3c298' : tone < 0.75 ? '#a1b384' : '#adbd8f', 1.5, k, 0.2);
      line(ctx, p, 'rgba(255,255,255,.2)', 0.5);
    }, 76, 3);
    // All the tufts of one green are cut together: a shadow each would be slow.
    const tufts = [new Path2D(), new Path2D()];
    land.scatter(25, (x, y, rnd, kind) => {
      const pick = rnd(), turn = rnd(), tone = rnd();
      if (kind !== GRASS) return;
      if (pick < 0.34) {
        for (const a of [-0.42, 0, 0.42]) petal(tufts[tone < 0.5 ? 0 : 1], x + a * 3, y, 6.5 - Math.abs(a) * 3 + turn * 2, 1.5, -Math.PI / 2 + a);
      } else if (pick < 0.44) flower(ctx, x, y, 2.5 + turn, FLOWERS[Math.floor(tone * 4)], turn * 6, k);
    }, 16, 5);
    cut(ctx, tufts[0], '#879c70', 0.7, k); cut(ctx, tufts[1], '#94a87c', 0.7, k);
    sheet('sand', '#e3d2ad', 1.6);
    sheet('sand', '#eadcbc', 1.1, -16);
    sheet('path', '#e5d9c0', 1.7);
    land.scatter(17, (x, y, rnd, kind) => {
      const w = 6 + rnd() * 5, h = 4 + rnd() * 2, tone = rnd();
      if (kind !== PATH || tone > 0.62 || land.past('road', x, y) < 7) return;
      ctx.fillStyle = tone < 0.34 ? 'rgba(255,252,242,.4)' : 'rgba(150,126,98,.11)'; ctx.fill(box(x - w / 2, y - h / 2, w, h, 1.5));
    }, 16, 9);
    sheet('kerb', '#f7f1e3', 1.3);
    sheet('road', '#a3a3b0', 0.9);
    ctx.setLineDash([12, 11]);
    for (const m of middles) { ctx.save(); ctx.translate(0.4, 0.8); line(ctx, m, `${SHADE}.2)`, 2.4); ctx.restore(); line(ctx, m, '#f4eddc', 2.2); }
    ctx.setLineDash([]);
    for (const [kind, tx, ty] of land.jacarandas) {
      const rnd = seeded(tx * 31 + ty), reach = kind === 'jaca' ? 84 : 48, tones = [new Path2D(), new Path2D()];
      for (let n = 0; n < reach * 0.5; n++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * reach, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * 0.42, turn = rnd() * TAU;
        if (land.past('water', x, y) > 3) petal(tones[n % 2], x, y, 4.2, 1.7, turn);
      }
      cut(ctx, tones[0], '#b7a5d3', 0.6, k); cut(ctx, tones[1], '#d3c6e6', 0.6, k);
    }
    // Open the river, then slide the bank and the shallows in underneath.
    ctx.globalCompositeOperation = 'destination-out'; ctx.fill(land.area('water'));
    ctx.globalCompositeOperation = 'source-atop';
    line(ctx, land.edge('water', 0.6), 'rgba(255,255,255,.55)', 1.2);
    const bank = land.edge('water'), shelf = land.edge('water', -8);
    const under = (shape, colour, width, dy) => { ctx.save(); ctx.translate(dy * 0.4, dy); line(ctx, shape, colour, width); ctx.restore(); };
    ctx.globalCompositeOperation = 'destination-over'; ctx.lineCap = 'round';
    under(bank, '#83956b', 3, 1.6);
    under(bank, `${SHADE}.2)`, 4, 3.4); under(bank, `${SHADE}.12)`, 8, 3.8);
    ctx.fillStyle = '#c3d8dd'; ctx.fill(whole);
    ctx.globalCompositeOperation = 'destination-out'; ctx.fill(land.area('water', -8));
    ctx.globalCompositeOperation = 'destination-over';
    under(shelf, `${SHADE}.2)`, 3, 1.4); under(shelf, `${SHADE}.1)`, 6, 2);
    ctx.lineCap = 'butt';
    ctx.globalCompositeOperation = 'source-over';
    land.bridges.forEach((b) => bridge(ctx, b, k));
    ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(fibre.c, land.x, land.y, 128, 128);
    ctx.globalCompositeOperation = 'source-over';
  }

  function bridge(ctx, b, k) {
    const w = b.x1 - b.x0, h = b.y1 - b.y0;
    if (b.across) {
      cut(ctx, box(b.x0, b.y0, w, h + 5), '#8b9bad', 3.6, k, 0.4); // the side of the deck
      cut(ctx, box(b.x0, b.y0, w, h), '#f0e8d6', 0.8, k);
      cut(ctx, box(b.x0, b.y0 + 8, w, h - 16, 0), '#a3a3b0', 0.8, k);
      const p = new Path2D(), rail = new Path2D();
      for (let x = b.x0 + 8; x < b.x1; x += 23) p.rect(x, (b.y0 + b.y1) / 2 - 1.1, 12, 2.2);
      for (const y of [b.y0, b.y1 - 3]) rail.rect(b.x0, y, w, 3);
      ctx.fillStyle = '#f4eddc'; ctx.fill(p);
      cut(ctx, rail, '#a9b7c4', 0.9, k);
      return;
    }
    cut(ctx, box(b.x0 + 1, b.y0, w - 2, h), '#8c6d52', 3.4, k, 0.4);
    for (let y = b.y0, n = 0; y < b.y1; y += 8, n++) cut(ctx, box(b.x0 + 2, y + 0.5, w - 4, 7, 0.8), ['#c6a27e', '#bb9670', '#cfae8b'][n % 3], 0.6, k);
    for (const x of [b.x0, b.x1 - 4]) {
      cut(ctx, box(x, b.y0, 4, h), '#a17e5f', 1.1, k);
      const posts = new Path2D();
      for (let y = b.y0 + 2; y < b.y1; y += 26) posts.roundRect(x - 0.7, y, 5.4, 5.4, 1.2);
      cut(ctx, posts, '#fbf7ee', 0.9, k);
    }
  }

  // Strips of river. Each has a wavy lower edge that shades the strip beneath, and always reaches past it.
  const strips = BLUES.map((colour, n) => piece(WAVE, ROW + 12, (ctx) => {
    const edge = (x) => ROW + 4 + Math.sin((x / WAVE) * TAU * 18 + n) * 1.9 + Math.sin((x / WAVE) * TAU * 8 + n * 2) * 0.9;
    const p = new Path2D(), crest = new Path2D();
    p.moveTo(-12, -3);
    for (let x = -12; x <= WAVE + 12; x += 2) { p.lineTo(x, edge(x)); if (x < -10) crest.moveTo(x, edge(x) - 0.3); else crest.lineTo(x, edge(x) - 0.3); }
    p.lineTo(WAVE + 12, -3);
    cut(ctx, p, colour, 1.9, FINE, 0.3);
    line(ctx, crest, 'rgba(255,255,255,.42)', 0.6);
  }));

  const pool = piece(40, 20, (ctx) => {
    ctx.scale(1, 0.44);
    const g = ctx.createRadialGradient(20, 22, 8, 20, 22, 20);
    g.addColorStop(0, `${SHADE}.36)`); g.addColorStop(0.55, `${SHADE}.24)`); g.addColorStop(1, `${SHADE}0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 40, 45);
  });
  const pins = ['#9b95a6', '#dba94f'].map((colour) => piece(20, 20, (ctx) => {
    const drop = (r) => { const p = new Path2D(); p.arc(10, 7, r, Math.PI * 0.86, Math.PI * 0.14); p.lineTo(10, 7 + r * 1.62); p.closePath(); return p; };
    cut(ctx, drop(6.4), '#fbf7ee', 1.5, FINE, 0.45); ctx.fillStyle = colour; ctx.fill(drop(4.9));
    ctx.fillStyle = '#fbf7ee'; ctx.beginPath(); ctx.arc(10, 6.8, 1.9, 0, TAU); ctx.fill();
  }));
  const post = piece(34, 34, (ctx) => {
    cut(ctx, box(15.5, 14, 3, 16), '#8c6d52', 1.2, FINE); cut(ctx, box(6, 3, 22, 14, 2), '#b08c6c', 1.7, FINE, 0.42); cut(ctx, box(7.3, 4.3, 19.4, 11.4, 1.3), '#fbf7ee', 0.5, FINE);
    ctx.fillStyle = '#8f8996'; for (const [y, w] of [[6.4, 14], [9.2, 11], [12, 13]]) ctx.fillRect(9.5, y, w, 1.1);
  });
  const dose = piece(16, 16, (ctx) => { cut(ctx, box(4.4, 2.6, 7, 10, 3.5), '#fbf7ee', 1.3, FINE, 0.45); ctx.fillStyle = TEAL; ctx.fill(box(5.2, 3.4, 5.4, 8.4, 2.7)); ctx.fillStyle = '#fbf7ee'; ctx.fillRect(5.2, 6.8, 5.4, 1.5); });
  const petals = ['#c9b9e2', '#e8dff2', '#b7a5d3', '#c3d2b8'].flatMap((colour) => [0.3, 1, -0.5].map((a) => piece(14, 14, (ctx) => {
    const p = new Path2D(); petal(p, 7 - Math.cos(a) * 4, 6 - Math.sin(a) * 4, 8, 3, a); cut(ctx, p, colour, 2, FINE, 0.3); line(ctx, p, 'rgba(255,255,255,.5)', 0.4);
  })));
  const stamp = (ctx, s, x, y) => ctx.drawImage(s.c, x, y, s.w, s.h);
  const loose = Array.from({ length: calm ? 0 : 9 }, (_, i) => ({ x: Math.random() * 600, y: Math.random() * 600, s: Math.random(), n: i }));
  const round = (n, by) => ((n % by) + by) % by;

  return {
    chunk: inSquares(ground, trees),
    shadow: { colour: '#423c58', alpha: 0.17, lean: 0.17, squash: 0.16, all: true },
    glow: null,
    tones: { [WATER]: [143, 176, 196], [ROAD]: [163, 163, 176], [KERB]: [247, 241, 227], [PATH]: [229, 217, 192], [DECK]: [190, 168, 144], [SAND_]: [232, 217, 184], [GRASS]: [[169, 186, 141], [177, 193, 150]] },
    doses: [TEAL, '#fbf7ee'],
    water(ctx, view, time) {
      const first = Math.floor(view.y / ROW) - 1;
      for (let j = Math.ceil((view.y + view.h) / ROW); j >= first; j--) {
        const way = j % 2 ? 1 : -1, ox = round(view.x + way * time * (2.6 + round(j, 3)) + round(j, 7) * 41, WAVE);
        for (let x = -ox; x < view.w; x += WAVE) stamp(ctx, strips[round(j, 3)], x, j * ROW - view.y);
      }
    },
    foot(ctx, x, y, r) { ctx.drawImage(pool.c, x - r * 1.25, y - r * 0.8, r * 2.7, r * 1.2); },
    ring(ctx, x, y, r, type) {
      for (const [colour, width, dy] of [[`${SHADE}.28)`, 4, 1.4], ['#fbf7ee', 4, 0], [type === 'cure' ? TEAL : '#dba94f', 2, 0]]) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.ellipse(x, y + dy, r, r * 0.45, 0, 0, TAU); ctx.stroke(); }
    },
    pin(ctx, x, y, open) { stamp(ctx, pins[open ? 1 : 0], x - 10, y - 3); },
    post(ctx, x, y) { stamp(ctx, post, x - 17, y - 29); },
    dose(ctx, x, y) { stamp(ctx, dose, x - 8, y - 8); },
    spark(ctx, x, y, colour, left) {
      const r = left > 0.3 ? 1.9 : 1.2, a = left * 9, c = Math.cos(a) * r, s = Math.sin(a) * r;
      ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(x + c, y + s); ctx.lineTo(x - s, y + c); ctx.lineTo(x - c, y - s); ctx.lineTo(x + s, y - c); ctx.fill();
    },
    weather(ctx, view, time) {
      for (const q of loose) {
        const x = round(q.x - view.x + time * (7 + q.s * 6), view.w + 28) - 14, y = round(q.y - view.y + time * (6 + q.s * 5) + Math.sin(time + q.s * 9) * 7, view.h + 28) - 14;
        stamp(ctx, petals[(q.n + Math.floor(time * 0.8 + q.s * 3) * 4) % petals.length], x, y);
      }
    },
  };
}
