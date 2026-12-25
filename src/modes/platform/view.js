// Draws A Bridge Too Pharm: a blueprint of The Big Bridge, and what it looks
// like once it is built. The rules are in sim.js; this only watches them.
import { AIR, STEEL, TIMBER, PIER, COLUMN, PROPOSED, DIMENSION, bubble, bubbleAt, isPost } from './sim.js';
import { FOLK, RULES } from './config.js';
import { feel, impact } from '../../shared/epic.js';
import { createHero } from './hero.js';
import { drawFolk, drawBird, drawBoss } from './folk.js';

const SHOUT = '"Saira Stencil One", Impact, sans-serif', LABEL = '700 {}px Barlow, sans-serif';
// Two versions of the world. `blue` is the drawing. `built` is the real thing.
const INKS = {
  blue: {
    sky: ['#0d2f96', '#1546bd', '#1a55cf'], grid: '#ffffff', gridA: 0.07, far: '#9fc3ff', farA: 0.42, farFill: '#123ca8', water: '#0c2c8c', mid: '#7fb0ff', midA: 0.5,
    fill: '#2f69de', deep: '#1a49b6', line: '#eaf4ff', top: '#ffffff', soft: '#8fb8ff', stone: '#2a5ccc', plank: '#456fce', plankLine: '#ffe9bd', note: '#bcd8ff',
  },
  built: {
    sky: ['#ff9d6b', '#ffcf8f', '#fff0c9'], grid: '#ffffff', gridA: 0, far: '#7a5a86', farA: 0.85, farFill: '#c98f93', water: '#d98c6c', mid: '#6b6f96', midA: 0.8,
    fill: '#8fa3b5', deep: '#5d7189', line: '#27304a', top: '#f4f8ff', soft: '#6f849b', stone: '#d8b993', plank: '#c98e4d', plankLine: '#5b3515', note: '#8a4f4a',
  },
};
const TEAL = '#16e0cc', GOLD = '#ffc83c', RED = '#ff5a4a', CHUNK = 8, MOST = 200;

export function createView(canvas, { look = 1, line = () => '', groan = () => '', label = (s) => s } = {}) {
  const ctx = canvas.getContext('2d'), hero = createHero(look);
  let W = 0, H = 0, dpr = 1, T = 40, game = null, time = 0, hurt = 0, flash = 0, stamp = null, real = null, reveal = -1, revealAt = [0, 0], far = {}, chunks = new Map(), stamped = 0, ended = 0;
  const cam = { x: 0, y: 0, ready: false }, insets = { top: 60, bottom: 0 };
  let fx = [], prev = { x: 0, y: 0 }, now = { x: 0, y: 0 };

  function resize() {
    dpr = Math.min(2.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    T = Math.max(26, Math.min(86, Math.min(W / 10.2, (H - insets.top) / 9.2)));
    chunks.clear(); far = {}; cam.ready = false;
  }

  function reset(s) {
    game = s; chunks.clear(); fx = []; reveal = -1; stamped = 0; ended = 0; hurt = flash = 0; stamp = real = null; cam.ready = false;
    hero.reset(); prev = now = { x: s.hero.x, y: s.hero.y };
  }

  // ---- The far away parts, drawn once each -----------------------------------------
  function layer(key, w, h, paint) {
    if (far[key]) return far[key];
    const c = document.createElement('canvas'), k = Math.min(dpr, 2);
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const g = c.getContext('2d'); g.scale(k, k); paint(g, w, h);
    return (far[key] = c);
  }
  const rand = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  function city(g, w, h, p, built) {
    g.lineJoin = 'round';
    const base = h * 0.78, u = h / 10;
    g.globalAlpha = p.farA; g.strokeStyle = p.far; g.lineWidth = 1.2;
    // Clouds, set out with a compass.
    for (let i = 0; i < 5; i++) { const x = w * (0.1 + 0.2 * i + rand(i) * 0.08), y = u * (1 + rand(i + 9) * 3), r = u * (0.5 + rand(i + 4) * 0.5); g.beginPath(); g.moveTo(x - r * 2, y); g.arc(x - r, y, r * 0.7, Math.PI, 0); g.arc(x + r * 0.2, y - r * 0.1, r, Math.PI * 1.1, -0.1); g.arc(x + r * 1.5, y, r * 0.6, Math.PI, 0); g.closePath(); if (built) { g.fillStyle = '#fff6e0'; g.globalAlpha = 0.7; g.fill(); g.globalAlpha = p.farA; } else g.stroke(); }
    if (!built) for (const [x, y, r] of [[0.2, 0.3, 2.6], [0.72, 0.42, 3.4]]) { g.beginPath(); g.arc(w * x, h * y, u * r, Math.PI, 0); g.stroke(); g.setLineDash([4, 6]); g.beginPath(); g.arc(w * x, h * y, u * r * 0.93, Math.PI, 0); g.moveTo(w * x - u * r - 14, h * y); g.lineTo(w * x + u * r + 14, h * y); g.moveTo(w * x, h * y - u * r - 14); g.lineTo(w * x, h * y + 14); g.stroke(); g.setLineDash([]); }
    // The city: made-up towers in no real order.
    g.fillStyle = p.farFill;
    for (let i = 0; i < 26; i++) {
      const x = (w / 26) * i + rand(i) * 10, tall = u * (0.8 + rand(i + 50) * 1.4 + 3.1 * Math.exp(-(((i - 15) / 5) ** 2)) * (0.6 + rand(i + 20) * 0.6)), wide = (w / 26) * (0.6 + rand(i + 7) * 0.5), y = base - tall, kind = i % 5;
      g.beginPath();
      if (kind === 1) { g.moveTo(x, base); g.lineTo(x, y + wide * 0.5); g.lineTo(x + wide, y); g.lineTo(x + wide, base); } else if (kind === 3) { g.moveTo(x, base); g.lineTo(x, y + 8); g.quadraticCurveTo(x + wide / 2, y - 14, x + wide, y + 8); g.lineTo(x + wide, base); } else g.rect(x, y, wide, tall);
      g.fill(); g.stroke();
      if (kind === 0) { g.beginPath(); g.moveTo(x + wide / 2, y); g.lineTo(x + wide / 2, y - u * 0.5); g.stroke(); }
      g.save(); g.globalAlpha = p.farA * 0.6; g.lineWidth = 0.7; g.beginPath();
      if (kind % 2) for (let q = y + wide * 0.6; q < base; q += 6) { g.moveTo(x + 3, q); g.lineTo(x + wide - 3, q); } else for (let q = x + 5; q < x + wide - 2; q += 6) { g.moveTo(q, y + 6); g.lineTo(q, base); }
      g.stroke(); g.restore();
    }
    // Trees along the bank, then the river.
    g.beginPath(); g.moveTo(0, base + u * 0.15); for (let x = 0; x < w; x += 16) g.quadraticCurveTo(x + 8, base - u * (0.35 + rand(x) * 0.25), x + 16, base + u * 0.05); g.lineTo(w, base + u * 0.3); g.lineTo(0, base + u * 0.3); g.closePath(); g.fillStyle = built ? '#8f6a7c' : p.farFill; g.fill(); g.stroke();
    g.globalAlpha = 1; g.fillStyle = p.water; g.fillRect(0, base + u * 0.28, w, h);
    g.globalAlpha = p.farA; g.strokeStyle = built ? '#ffe2ae' : p.far; g.beginPath();
    for (let i = 0; i < 70; i++) { const y = base + u * 0.35 + rand(i) * h * 0.24, x = rand(i + 80) * w, l = 14 + rand(i + 33) * 60; g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); }
    g.stroke();
  }
  // The Big Bridge itself, behind everything: two humps and a dip, in lattice.
  function span(g, w, h, p, built) {
    const deck = h * 0.62, top = (x) => { const k = x / w, hump = (c) => Math.exp(-(((k - c) / 0.115) ** 2)); return deck - h * (0.1 + 0.4 * Math.max(hump(0.24), hump(0.76))); };
    g.globalAlpha = p.midA; g.strokeStyle = p.mid; g.lineJoin = 'round';
    const line = (wide, f) => { g.lineWidth = wide; g.beginPath(); f(); g.stroke(); }, n = 34, at = (i) => (w / n) * i;
    line(built ? 9 : 2.4, () => { for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](at(i), top(at(i))); });
    if (!built) line(1.2, () => { for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](at(i), top(at(i)) + 9); });
    line(built ? 11 : 2.4, () => { g.moveTo(0, deck); g.lineTo(w, deck); }); if (!built) line(2, () => { g.moveTo(0, deck + 13); g.lineTo(w, deck + 13); });
    line(built ? 5 : 1.4, () => { for (let i = 0; i < n; i++) { g.moveTo(at(i), top(at(i))); g.lineTo(at(i), deck); const a = i % 2; g.moveTo(at(i + a), top(at(i + a))); g.lineTo(at(i + 1 - a), deck); } });
    for (const k of [0.24, 0.76]) { const x = w * k, s = h * 0.05; g.beginPath(); g.moveTo(x - s, deck + 13); g.lineTo(x + s, deck + 13); g.lineTo(x + s * 1.4, h); g.lineTo(x - s * 1.4, h); g.closePath(); g.fillStyle = built ? '#b98a78' : '#1a4dc0'; g.fill(); line(1.6, () => { g.rect(x - s * 0.5, deck + 40, s, h); for (let y = deck + 30; y < h; y += 26) { g.moveTo(x - s * 1.3, y); g.lineTo(x + s * 1.3, y); } }); }
  }

  function backdrop(c, kind) {
    const p = INKS[kind], built = kind === 'built';
    const g = c.createLinearGradient(0, 0, 0, H); p.sky.forEach((q, i) => g.addColorStop(i / 2, q)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const up = game ? 1 - Math.max(0, Math.min(1, cam.y / Math.max(1, game.h))) : 0; // how far up the drawing we are
    if (built) { c.fillStyle = '#fff4cf'; c.beginPath(); c.arc(W * 0.7, H * (0.22 + up * 0.12), Math.min(W, H) * 0.13, 0, 7); c.fill(); }
    const cw = Math.max(W * 1.5, 760), ch = Math.min(H * 0.72, 620), a = layer(`city-${kind}`, cw, ch, (q, w, h) => city(q, w, h, p, built));
    c.drawImage(a, -(cam.x * T * 0.08) % (cw - W + 1), H - ch * (1.18 - up * 0.5) , cw, ch);
    c.fillStyle = p.water; const under = H - ch * (1.18 - up * 0.5) + ch - 1; if (under < H) c.fillRect(0, under, W, H - under);
    const sw = Math.max(1500, W * 1.6), sh = Math.max(560, H * 0.8), b = layer(`span-${kind}`, sw, sh, (q, w, h) => span(q, w, h, p, built));
    c.drawImage(b, -((cam.x * T * 0.26 + sw * 0.1) % (sw - W)), H * 0.3 + up * H * 0.36, sw, sh);
    if (!built) {
      // Squared paper, sliding by at its own pace.
      for (const [step, alpha] of [[T / 2, p.gridA], [T * 2.5, p.gridA * 1.9]]) {
        c.strokeStyle = p.grid; c.globalAlpha = alpha; c.lineWidth = 1; c.beginPath();
        for (let x = -((cam.x * T) % step); x < W; x += step) { c.moveTo(x, 0); c.lineTo(x, H); }
        for (let y = -((cam.y * T) % step); y < H; y += step) { c.moveTo(0, y); c.lineTo(W, y); }
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }

  // ---- The parts he can touch, cached in squares ------------------------------------------
  const tile = (x, y) => (x < 0 || y < 0 || x >= game.w || y >= game.h ? AIR : game.tiles[y * game.w + x]);
  const steely = (t) => t === STEEL;
  function dirty(x0, y0, x1 = x0, y1 = y0) { for (const k of [...chunks.keys()]) { const [, cx, cy] = k.split(','); if (cx * CHUNK <= x1 + 2 && cx * CHUNK + CHUNK >= x0 - 2 && cy * CHUNK <= y1 + 2 && cy * CHUNK + CHUNK >= y0 - 2) chunks.delete(k); } }
  function chunk(kind, cx, cy) {
    const key = `${kind},${cx},${cy}`; let c = chunks.get(key);
    if (c !== undefined) return c;
    let any = false;
    for (let y = cy * CHUNK - 1; y <= cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK - 1; x <= cx * CHUNK + CHUNK; x++) if (tile(x, y)) any = true;
    if (!any) { chunks.set(key, null); return null; }
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(CHUNK * T * dpr) + 2;
    const g = c.getContext('2d'); g.scale(T * dpr, T * dpr); g.translate(-cx * CHUNK, -cy * CHUNK);
    for (const pass of [COLUMN, PIER, 0]) for (let y = cy * CHUNK - 1; y <= cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK - 1; x <= cx * CHUNK + CHUNK; x++) { const t = tile(x, y); if (t && game.rubbed[y * game.w + x] <= 0 && (pass ? t === pass : t !== COLUMN && t !== PIER)) part(g, x, y, t, INKS[kind], kind); }
    if (chunks.size > 90) chunks.delete(chunks.keys().next().value);
    chunks.set(key, c);
    return c;
  }
  const rule = (g, w, colour, ...pts) => { g.lineWidth = w; g.strokeStyle = colour; g.beginPath(); for (let i = 0; i < pts.length; i += 4) { g.moveTo(pts[i], pts[i + 1]); g.lineTo(pts[i + 2], pts[i + 3]); } g.stroke(); };
  function part(g, x, y, t, p, kind) {
    g.lineCap = 'butt'; g.lineJoin = 'round';
    if (t === STEEL) girder(g, x, y, p, tile(x - 1, y) !== STEEL, tile(x + 1, y) !== STEEL, tile(x, y + 1) === COLUMN || tile(x, y - 1) === COLUMN);
    if (t === COLUMN) post(g, x, y, p);
    if (t === TIMBER) {
      const l = tile(x - 1, y) !== TIMBER, r = tile(x + 1, y) !== TIMBER;
      g.fillStyle = p.plank; g.fillRect(x, y, 1, 0.24); rule(g, 0.045, p.plankLine, x, y + 0.02, x + 1, y + 0.02, x, y + 0.24, x + 1, y + 0.24);
      rule(g, 0.018, p.plankLine, x + 0.1, y + 0.09, x + 0.62, y + 0.1, x + 0.35, y + 0.16, x + 0.95, y + 0.155);
      if (l) rule(g, 0.045, p.plankLine, x + 0.02, y, x + 0.02, y + 0.26); if (r) rule(g, 0.045, p.plankLine, x + 0.98, y, x + 0.98, y + 0.26);
    }
    if (t === PIER) {
      g.fillStyle = p.stone; g.fillRect(x, y, 1.02, 1.02);
      const off = y % 2 ? 0.5 : 0; rule(g, 0.028, p.soft, x, y + 0.02, x + 1, y + 0.02, x, y + 0.5, x + 1, y + 0.5, x + off + 0.01, y, x + off + 0.01, y + 0.5, x + 0.5 - off + 0.01, y + 0.5, x + 0.5 - off + 0.01, y + 1);
      for (const [dx, dy, a] of [[-1, 0, [x + 0.03, y, x + 0.03, y + 1]], [1, 0, [x + 0.97, y, x + 0.97, y + 1]], [0, -1, [x, y + 0.03, x + 1, y + 0.03]], [0, 1, [x, y + 0.97, x + 1, y + 0.97]]]) if (tile(x + dx, y + dy) !== PIER) rule(g, 0.06, p.line, ...a);
    }
    if (kind === 'built') return;
    if (t === PROPOSED) {
      g.setLineDash([0.14, 0.1]);
      if (isPost(game, y * game.w + x)) rule(g, 0.035, '#8ff5ea', x + 0.33, y, x + 0.33, y + 1, x + 0.67, y, x + 0.67, y + 1);
      else {
        rule(g, 0.04, '#8ff5ea', x, y + 0.03, x + 1, y + 0.03, x, y + 0.42, x + 1, y + 0.42);
        const mine = game.group[y * game.w + x], next = (o) => tile(x + o, y) === PROPOSED && game.group[y * game.w + x + o] === mine;
        if (!next(-1)) rule(g, 0.04, '#8ff5ea', x + 0.02, y, x + 0.02, y + 0.44); if (!next(1)) rule(g, 0.04, '#8ff5ea', x + 0.98, y, x + 0.98, y + 0.44);
      }
      g.setLineDash([]);
    }
    if (t === DIMENSION) {
      rule(g, 0.022, p.line, x, y + 0.02, x + 1, y + 0.02);
      const l = tile(x - 1, y) !== DIMENSION, r = tile(x + 1, y) !== DIMENSION;
      g.fillStyle = p.line;
      if (l) { rule(g, 0.022, p.line, x + 0.02, y - 0.2, x + 0.02, y + 0.4); g.beginPath(); g.moveTo(x + 0.03, y + 0.02); g.lineTo(x + 0.3, y - 0.07); g.lineTo(x + 0.3, y + 0.11); g.fill(); let n = 1; while (tile(x + n, y) === DIMENSION) n++; text(g, `${n}000`, x + n / 2, y + 0.42, 0.34, p.note); }
      if (r) { rule(g, 0.022, p.line, x + 0.98, y - 0.2, x + 0.98, y + 0.4); g.beginPath(); g.moveTo(x + 0.97, y + 0.02); g.lineTo(x + 0.7, y - 0.07); g.lineTo(x + 0.7, y + 0.11); g.fill(); }
    }
  }
  function girder(g, x, y, p, l, r, joint) {
    g.fillStyle = p.deep; g.fillRect(x, y, 1, 0.52);
    g.fillStyle = p.fill; g.fillRect(x, y, 1, 0.13); g.fillRect(x, y + 0.41, 1, 0.11);
    rule(g, 0.04, p.soft, x, y + 0.13, x + 0.5, y + 0.41, x + 0.5, y + 0.41, x + 1, y + 0.13);
    rule(g, 0.026, p.line, x, y + 0.13, x + 1, y + 0.13, x, y + 0.41, x + 1, y + 0.41, x, y + 0.52, x + 1, y + 0.52);
    g.fillStyle = p.line; for (const [a, b] of [[0.5, 0.465], [0.02, 0.465], [0.25, 0.07], [0.75, 0.07]]) { g.beginPath(); g.arc(x + a, y + b, 0.024, 0, 7); g.fill(); }
    if (joint) { g.fillStyle = p.fill; g.fillRect(x + 0.14, y + 0.09, 0.72, 0.36); g.lineWidth = 0.028; g.strokeStyle = p.line; g.strokeRect(x + 0.14, y + 0.09, 0.72, 0.36); g.fillStyle = p.line; for (const a of [0.26, 0.5, 0.74]) for (const b of [0.18, 0.36]) { g.beginPath(); g.arc(x + a, y + b, 0.032, 0, 7); g.fill(); } }
    if (l) rule(g, 0.045, p.line, x + 0.02, y, x + 0.02, y + 0.53); if (r) rule(g, 0.045, p.line, x + 0.98, y, x + 0.98, y + 0.53);
    rule(g, 0.075, p.top, x, y + 0.03, x + 1, y + 0.03);
  }
  function post(g, x, y, p) {
    const up = steely(tile(x, y - 1)) ? -0.48 : 0;
    g.fillStyle = p.deep; g.globalAlpha = 0.75; g.fillRect(x + 0.24, y + up, 0.52, 1 - up); g.globalAlpha = 1;
    rule(g, 0.03, p.soft, x + 0.3, y, x + 0.7, y + 0.5, x + 0.7, y + 0.5, x + 0.3, y + 1, x + 0.3, y + 0.5, x + 0.7, y + 0.5);
    rule(g, 0.055, p.line, x + 0.27, y + up, x + 0.27, y + 1, x + 0.73, y + up, x + 0.73, y + 1);
  }
  function text(g, words, x, y, size, colour, font = LABEL, align = 'center') { g.save(); g.translate(x, y); g.scale(size / 20, size / 20); g.font = font === SHOUT ? `20px ${SHOUT}` : LABEL.replace('{}', 20); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(words, 0, 0); g.restore(); }

  function platforms(c, kind) {
    const x0 = Math.floor(cam.x / CHUNK), x1 = Math.floor((cam.x + W / T) / CHUNK), y0 = Math.floor(cam.y / CHUNK), y1 = Math.floor((cam.y + H / T) / CHUNK), size = CHUNK * T;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const img = chunk(kind, x, y);
      if (img) c.drawImage(img, Math.round((x * CHUNK - cam.x) * T * dpr) / dpr, Math.round((y * CHUNK - cam.y) * T * dpr) / dpr, img.width / dpr, img.height / dpr);
    }
  }
  const world = (c) => { c.translate(-cam.x * T, -cam.y * T); c.scale(T, T); };
  const onScreen = (x, y, m = 3) => x > cam.x - m && x < cam.x + W / T + m && y > cam.y - m && y < cam.y + H / T + m;
  const LETTERS = ' ABCD';
  function tag(c, x, y, letter, lit) {
    c.beginPath(); c.arc(x, y, 0.27, 0, 7); c.fillStyle = lit ? TEAL : '#0c2f96'; c.fill(); c.lineWidth = 0.05; c.strokeStyle = '#c9fff8'; c.stroke();
    text(c, letter, x, y + 0.02, 0.36, lit ? '#04263a' : '#c9fff8', SHOUT);
  }

  // ---- One frame ------------------------------------------------------------------------------
  function scene(c, kind, s) { ground(c, kind, s); cast(c, kind, s); }
  function ground(c, kind, s) {
    backdrop(c, kind);
    c.save(); world(c); notes(c, s, INKS[kind]); c.restore();
    platforms(c, kind);
  }
  function cast(c, kind, s) {
    const p = INKS[kind], built = kind === 'built';
    c.save(); world(c); c.lineCap = 'round';
    ringing(c, s);
    if (!built) for (const f of fx) if (f.type === 'ink') drawInk(c, f, s);
    titleBlock(c, s, kind);
    for (const l of s.lifts) if (!l.bird && onScreen(l.x, l.y, 12)) crane(c, l, p);
    if (s.boss) { c.save(); c.translate(s.boss.x, s.boss.y); drawBoss(c, s.boss, time); c.restore(); if (s.boss.doses > 0) for (let i = 0; i < s.boss.max; i++) { c.beginPath(); c.arc(s.boss.x - 0.5 + i * 0.5, s.boss.y - 4.1, 0.16, 0, 7); c.fillStyle = i < s.boss.doses ? '#0c2f96' : TEAL; c.fill(); c.lineWidth = 0.05; c.strokeStyle = '#eaf4ff'; c.stroke(); } }
    if (!built) groups(c, s);
    for (const l of s.lifts) if (l.bird && onScreen(l.x, l.y)) { c.save(); c.translate(l.x, l.y); drawBird(c, l, time); c.restore(); }
    pickups(c, s);
    for (const z of s.folk) if (z.state !== 'gone' && onScreen(z.x, z.y)) person(c, s, z);
    for (const r of s.rubbers) if (r.on) eraser(c, r);
    heroOn(c, s);
    effects(c, s, p);
    c.restore();
  }

  const JOKES = ['ALL DIMENSIONS APPROXIMATE', 'DO NOT SCALE. DO NOT CLIMB', 'MIND THE BIN CHICKEN', 'SMOKO HERE', 'RIVETS BY OTHERS', 'THIS WAY UP (PROBABLY)', 'TOLERANCE: SOME', 'CHECK WITH GARY', 'LOAD LIMIT: ONE PHARMACIST', 'IF FOUND, RETURN TO BRIDGE'];
  function notes(c, s, p) {
    (s.jokes ??= s.plan.notes ?? place(s)).forEach(([x, y, words]) => { if (!onScreen(x, y, 9)) return; text(c, words, x, y, 0.33, p.note); c.globalAlpha = 0.7; rule(c, 0.02, p.note, x - words.length * 0.09, y + 0.24, x + words.length * 0.09, y + 0.24); c.globalAlpha = 1; });
  }
  /** Find clear paper for a few remarks. */
  function place(s) {
    const out = [], seed = s.plan.id.length * 7 + (s.plan.title.length * 3);
    for (let i = 0; i < 60 && out.length < Math.min(5, s.h / 6); i++) {
      const words = JOKES[(seed + out.length) % JOKES.length], half = Math.ceil(words.length * 0.09) + 1, x = Math.floor(half + rand(seed + i) * (s.w - half * 2)), y = Math.floor(2 + rand(seed + i * 3 + 1) * (s.h - 5));
      let clear = !out.some((o) => Math.abs(o[1] - y) < 4);
      for (let q = x - half; q <= x + half && clear; q++) for (let r = y - 1; r <= y + 1; r++) if (tile(q, r) || s.folk.some((z) => Math.abs(z.x - q) < 1 && z.y - r < 2.5 && z.y - r > -1)) clear = false;
      if (clear) out.push([x + 0.5, y + 0.4, words]);
    }
    return out;
  }

  function ringing(c, s) {
    for (const w of s.waves) for (const cell of w.cells) {
      const k = w.at - cell.d; if (k < 0 || k > 5) continue;
      const a = (1 - k / 5) * (1 - cell.d / (w.max + 6)), post_ = tile(cell.x, cell.y) === COLUMN, soft = feel.calm;
      // The steel jumps as the ring goes under it, then trembles
      const j = soft ? 0 : Math.sin(time * 70 + cell.d) * 0.06 * a - (k < 1.4 && !post_ ? (1 - k / 1.4) * (w.all ? 0.34 : 0.24) : 0);
      c.globalAlpha = a; c.fillStyle = TEAL;
      if (post_) c.fillRect(cell.x + 0.2 + j, cell.y, 0.6, 1); else { c.fillRect(cell.x, cell.y - 0.02 + j, 1, 0.56); c.fillStyle = '#e6fffb'; c.fillRect(cell.x, cell.y - 0.06 + j, 1, 0.13); }
      // How loud it is, plotted along the top
      if (k < 2.6 && !post_) { c.fillStyle = '#bffff6'; const loud = (soft ? 0.5 : w.all ? 1.7 : 1.25) * (1 - k / 2.6) * (1 - cell.d / (w.max + 5)); for (let i = 0; i < 4; i++) { const h = loud * (0.45 + rand(cell.x * 4 + i) * 0.55); c.fillRect(cell.x + 0.08 + i * 0.25, cell.y - 0.1 - h + j, 0.07, h); } }
      c.globalAlpha = 1;
    }
  }
  function drawInk(c, f, s) { c.globalAlpha = Math.max(0, 1 - f.t / 0.7); c.fillStyle = TEAL; for (const [x, y, col] of f.cells) if (onScreen(x, y)) c.fillRect(x + (col ? 0.2 : 0), y, col ? 0.6 : 1, col ? 1 : 0.55); c.globalAlpha = 1; }
  function groups(c, s) {
    const seen = {};
    for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] === PROPOSED) { const g = s.group[i], b = (seen[g] ??= { x0: 1e9, x1: -1, y0: 1e9, y1: -1 }), x = i % s.w, y = (i - x) / s.w; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
    for (const [g, b] of Object.entries(seen)) { const x = (b.x0 + b.x1 + 1) / 2, y = (b.y0 + b.y1) / 2 + 0.22; if (onScreen(x, y)) tag(c, x, y, LETTERS[g]); }
  }
  function titleBlock(c, s, kind) {
    const e = s.exit; if (!e || !onScreen(e.x, e.y, 5)) return;
    const open = !(s.boss?.doses > 0), beat = 0.5 + 0.5 * Math.sin(time * 5), paper = kind === 'built' ? '#fff8e6' : '#f2f7ff';
    c.save(); c.translate(e.x, e.y);
    rule(c, 0.09, INKS[kind].line, -0.9, 0, -0.9, -1.2, 0.9, 0, 0.9, -1.2);
    if (open) { c.globalAlpha = 0.25 + beat * 0.3; c.fillStyle = TEAL; c.fillRect(-1.35, -2.55, 2.7, 1.9); c.globalAlpha = 1; }
    c.fillStyle = paper; c.fillRect(-1.2, -2.4, 2.4, 1.6); c.lineWidth = 0.06; c.strokeStyle = '#0c2f96'; c.strokeRect(-1.2, -2.4, 2.4, 1.6);
    rule(c, 0.03, '#0c2f96', -1.2, -1.98, 1.2, -1.98, -1.2, -1.62, -0.1, -1.62, -1.2, -1.24, -0.1, -1.24, -0.1, -1.98, -0.1, -0.8);
    text(c, 'THE BIG BRIDGE', 0, -2.18, 0.26, '#0c2f96', SHOUT);
    text(c, `SHEET ${s.plan.no ?? ''}`, -0.65, -1.79, 0.2, '#0c2f96'); text(c, 'DRAWN: ASLEEP', -0.65, -1.42, 0.135, '#0c2f96'); text(c, 'CHECKED:', -0.65, -1.02, 0.18, '#0c2f96');
    if (!stamped) { c.setLineDash([0.12, 0.09]); c.strokeStyle = open ? '#0a9c8f' : '#8fa3cc'; c.lineWidth = 0.05; c.strokeRect(0.02, -1.86, 1.06, 0.94); c.setLineDash([]); text(c, open ? 'STAMP' : 'NOT', 0.55, -1.52, 0.25, open ? '#0a9c8f' : '#8fa3cc', SHOUT); text(c, open ? 'HERE' : 'YET', 0.55, -1.23, 0.25, open ? '#0a9c8f' : '#8fa3cc', SHOUT); } else {
      const k = Math.min(1, (time - stamped) * 6), q = 1 + (1 - k) * 1.5; c.save(); c.translate(0.3, -1.45); c.rotate(-0.16); c.scale(q, q); c.globalAlpha = k; c.strokeStyle = '#0a9c8f'; c.lineWidth = 0.09; c.strokeRect(-1.2, -0.38, 2.4, 0.76); text(c, 'SIGNED OFF', 0, 0.03, 0.44, '#0a9c8f', SHOUT); c.restore(); c.globalAlpha = 1;
    }
    c.restore();
  }
  function crane(c, l, p) {
    const w = l.w / 2;
    rule(c, 0.045, p.line, l.x - w + 0.2, l.y, l.x, l.y - 1.7, l.x + w - 0.2, l.y, l.x, l.y - 1.7, l.x, l.y - 1.9, l.x, l.y - 40);
    c.fillStyle = GOLD; c.beginPath(); c.arc(l.x, l.y - 1.75, 0.17, 0, 7); c.fill(); c.lineWidth = 0.04; c.strokeStyle = p.line; c.stroke();
    c.save(); c.translate(l.x - w, l.y); const n = Math.round(l.w); for (let i = 0; i < n; i++) girder(c, i, 0, p, i === 0, i === n - 1, false); c.fillStyle = GOLD; for (let i = 0; i < n * 2; i++) { c.beginPath(); c.moveTo(i * 0.5 + 0.1, 0.52); c.lineTo(i * 0.5 + 0.3, 0.52); c.lineTo(i * 0.5 + 0.2, 0.41); c.lineTo(i * 0.5, 0.41); c.fill(); } c.restore();
  }
  function pickups(c, s) {
    s.scripts.forEach((q, i) => {
      if (q.got || !onScreen(q.x, q.y)) return;
      const f = feel.calm ? 0 : Math.sin(time * 2.6 + i * 2) * 0.09;
      c.save(); c.translate(q.x, q.y + f); c.rotate(-0.12 + f); { const g = c.createRadialGradient(0, 0, 0.2, 0, 0, 0.85); g.addColorStop(0, '#fff3b0dd'); g.addColorStop(1, '#ffc83c00'); c.fillStyle = g; c.fillRect(-0.9, -0.9, 1.8, 1.8); }
      c.fillStyle = '#fffdf4'; c.fillRect(-0.28, -0.37, 0.56, 0.74); c.lineWidth = 0.045; c.strokeStyle = '#0a1033'; c.strokeRect(-0.28, -0.37, 0.56, 0.74);
      text(c, 'Rx', -0.07, -0.18, 0.28, '#0a9c8f', SHOUT); rule(c, 0.03, '#7f8bb5', -0.18, 0.03, 0.18, 0.03, -0.18, 0.13, 0.14, 0.13, -0.18, 0.23, 0.06, 0.23); c.restore();
    });
    for (const q of s.flasks) {
      if (q.got || !onScreen(q.x, q.y)) continue;
      c.save(); c.translate(q.x, q.y); c.fillStyle = '#ff7a5c'; c.strokeStyle = '#0a1033'; c.lineWidth = 0.045; c.beginPath(); c.roundRect(-0.15, -0.6, 0.3, 0.6, 0.06); c.fill(); c.stroke(); c.fillStyle = '#f4f8ff'; c.beginPath(); c.roundRect(-0.13, -0.8, 0.26, 0.22, 0.05); c.fill(); c.stroke(); c.fillStyle = '#ffffff'; c.fillRect(-0.15, -0.42, 0.3, 0.1);
      rule(c, 0.035, '#ffffffaa', -0.05 + Math.sin(time * 3) * 0.04, -0.9, 0.02, -1.08, 0.08 + Math.sin(time * 3 + 1) * 0.04, -0.92, 0.12, -1.14); c.restore();
    }
  }

  function person(c, s, z) {
    const lift = z.air ?? 0, going = z.state === 'cured' ? Math.max(0, z.t - 1) : 0;
    c.save(); c.translate(z.x, z.y + lift - going * going * 14);
    if (going) rule(c, 0.045, '#eaf4ff', 0, -0.7, 0, -40); // somebody winds them home
    c.save(); c.scale(z.face, 1); drawFolk(c, z, time); c.restore();
    if (z.group && !z.cured) tag(c, -z.face * 0.62, -1.35, LETTERS[z.group], true);
    c.restore();
    const r = bubble(z);
    if (r > 0) {
      const b = bubbleAt(z), full = r > 0.45;
      rule(c, 0.04, '#d9fbff', z.x + z.face * 0.12, z.y - 0.72, b.x - z.face * r * 0.6, b.y + r * 0.6);
      const g = c.createRadialGradient(b.x - r * 0.35, b.y - r * 0.4, r * 0.05, b.x, b.y, r); g.addColorStop(0, '#ffffffee'); g.addColorStop(0.35, '#bff8ff77'); g.addColorStop(1, full ? '#16e0cc99' : '#9fd8ff66');
      c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, r, 0, 7); c.fill(); c.lineWidth = 0.045; c.strokeStyle = full ? '#d6fffa' : '#eaf4ff'; c.stroke();
    } else if (FOLK[z.type].awake && !z.cured && z.state === 'pacing') { const k = (time * 0.6 + z.id * 0.3) % 1; c.globalAlpha = 1 - k; text(c, 'z', z.x + z.face * (0.3 + k * 0.4), z.y - 1.4 - k * 0.7, 0.3 + k * 0.2, '#eaf4ff', SHOUT); c.globalAlpha = 1; }
    if (z.state === 'winding') text(c, '!', z.x, z.y - 1.9 + Math.sin(time * 40) * 0.05, 0.9, GOLD, SHOUT);
  }
  function eraser(c, r) {
    const j = feel.calm ? 0 : Math.sin(time * 38) * 0.07;
    c.save(); c.translate(r.x + j, r.y - 0.2); c.rotate(-0.12 + j * 0.3);
    c.lineWidth = 0.06; c.strokeStyle = '#0a1033'; c.lineJoin = 'round';
    c.fillStyle = '#ff9fb8'; c.beginPath(); c.roundRect(-1, -0.45, 2, 0.95, 0.2); c.fill(); c.stroke();
    c.fillStyle = '#f4f8ff'; c.beginPath(); c.rect(-0.95, -1.1, 1.9, 0.95); c.fill(); c.stroke(); c.fillStyle = '#0c2f96'; c.fillRect(-0.95, -0.78, 1.9, 0.3); text(c, 'SORRY', 0, -0.62, 0.3, '#ffffff', SHOUT);
    c.restore();
    if (!feel.calm && fx.length < MOST && Math.random() < 0.5) fx.push({ type: 'crumb', x: r.x + (Math.random() - 0.5) * 1.8, y: r.y + 0.3, vx: (Math.random() - 0.5) * 3, vy: -1, t: 0, life: 0.8 });
  }
  function heroOn(c, s) {
    const h = s.hero, k = view.blend, x = prev.x + (now.x - prev.x) * k, y = prev.y + (now.y - prev.y) * k;
    if (h.safe > 0 && s.phase === 'climbing' && !h.winch && Math.floor(time * 16) % 2) return;
    if (h.winch > 0) { rule(c, 0.055, '#0a1033', x, y - 1, x, y - 40); rule(c, 0.03, GOLD, x, y - 1, x, y - 40); }
    if (h.slam === 2) { const g = c.createLinearGradient(0, y - 4, 0, y); g.addColorStop(0, '#16e0cc00'); g.addColorStop(1, '#16e0cccc'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 0.5, y - 0.2); c.lineTo(x - 0.18, y - 4); c.lineTo(x + 0.18, y - 4); c.lineTo(x + 0.5, y - 0.2); c.fill(); }
    c.save(); c.translate(x, y); c.scale(h.face, 1); hero.draw(c, time); c.restore();
  }

  function effects(c, s, p) {
    for (const f of fx) {
      const k = f.t / f.life;
      if (f.type === 'word') { const q = Math.min(1, f.t * 9), e = q < 1 ? 1.7 - q * 0.7 : 1; c.save(); c.translate(f.x, f.y - k * (f.rise ?? 0.7)); c.rotate(f.turn); c.scale(e, e); c.globalAlpha = Math.min(1, (1 - k) * 3); c.lineJoin = 'round'; c.scale(f.size / 20, f.size / 20); c.font = `20px ${SHOUT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#0a1033'; c.strokeText(f.text, 0, 0); c.fillStyle = f.colour; c.fillText(f.text, 0, 0); c.restore(); c.globalAlpha = 1; }
      if (f.type === 'say') { c.save(); const size = 0.32, lines = f.lines, w = f.wide * size * 0.53 + 0.5, h = lines.length * size * 1.15 + 0.34, x = Math.max(cam.x + w / 2 + 0.15, Math.min(cam.x + W / T - w / 2 - 0.15, f.x)), y = f.y; c.globalAlpha = Math.min(1, (1 - k) * 4, f.t * 8); c.fillStyle = '#ffffff'; c.strokeStyle = '#0a1033'; c.lineWidth = 0.05; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, 0.18); c.fill(); c.stroke(); c.beginPath(); c.moveTo(f.x - 0.12, y - 0.03); c.lineTo(f.x, y + 0.24); c.lineTo(f.x + 0.12, y - 0.03); c.fill(); lines.forEach((t, i) => text(c, t, x, y - h + 0.34 + i * size * 1.15, size, '#0a1033')); c.restore(); }
      if (f.type === 'compass') compass(c, f, k);
      if (f.type === 'cloud') cloud(c, f, k);
      if (f.type === 'stamp') { const q = feel.calm ? 1 : 1 + Math.max(0, 1 - f.t / 0.13) * 1.3; c.save(); c.globalAlpha = Math.min(1, f.t * 10, (1 - k) * 4); c.translate(f.x, f.y); c.scale(f.size * q, f.size * q); rubberStamp(c, f.text, f.colour, 1 - k); c.restore(); }
      if (f.type === 'wrong') wrong(c, f, k);
      if (f.type === 'axes') { c.globalAlpha = (1 - k) * 0.9; c.setLineDash([0.9, 0.18, 0.18, 0.18]); rule(c, 0.05, '#ffffff', f.x - 30, f.y, f.x + 30, f.y, f.x, f.y - 30, f.x, f.y + 30); c.setLineDash([]); c.globalAlpha = 1; }
      if (f.type === 'burst') { c.globalAlpha = 1 - k; c.lineWidth = 0.12 * (1 - k) + 0.02; c.strokeStyle = f.colour; c.beginPath(); c.ellipse(f.x, f.y, f.size * (0.3 + k), f.size * (0.3 + k) * (f.flat ?? 1), 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
      if (f.type === 'crumb' || f.type === 'bit') { c.globalAlpha = 1 - k; c.fillStyle = f.colour ?? '#ff9fb8'; c.save(); c.translate(f.x, f.y); c.rotate(f.t * 9 + f.vx); const q = f.size ?? 0.1; c.fillRect(-q, -q * 0.4, q * 2, q * 0.8); c.restore(); c.globalAlpha = 1; }
      if (f.type === 'puff') { c.globalAlpha = 0.5 * (1 - k); c.fillStyle = '#eaf4ff'; c.beginPath(); c.arc(f.x + f.vx * f.t, f.y - f.t * 0.3, f.size * (0.5 + k), 0, 7); c.fill(); c.globalAlpha = 1; }
    }
  }
  // ---- The draughtsman's own marks: what a hit looks like on a drawing --------------------
  /** A circle set out with a compass, with its radius written on. */
  function compass(c, f, k) {
    const soft = feel.calm, r = f.size * (soft ? 1 : 1 - (1 - Math.min(1, k * 1.7)) ** 3), a = f.turn, x = Math.cos(a), y = Math.sin(a);
    c.globalAlpha = Math.min(1, (1 - k) * 1.8) * (soft ? 0.5 : 1);
    c.lineWidth = f.wide ?? 0.07; c.strokeStyle = f.colour; c.beginPath(); c.arc(f.x, f.y, r, 0, 7); c.stroke();
    c.lineWidth = 0.03; c.strokeStyle = '#ffffff'; c.beginPath();
    for (let i = 0; i < 48; i++) { const q = (i / 48) * Math.PI * 2, u = Math.cos(q), v = Math.sin(q), l = i % 4 ? 0.14 : 0.32; c.moveTo(f.x + u * (r - l), f.y + v * (r - l)); c.lineTo(f.x + u * r, f.y + v * r); }
    for (const [u, v] of [[1, 0], [0, 1]]) { c.moveTo(f.x - u * 0.4, f.y - v * 0.4); c.lineTo(f.x + u * 0.4, f.y + v * 0.4); }
    c.moveTo(f.x, f.y); c.lineTo(f.x + x * r, f.y + y * r); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(f.x + x * r, f.y + y * r); c.lineTo(f.x + x * (r - 0.4) - y * 0.12, f.y + y * (r - 0.4) + x * 0.12); c.lineTo(f.x + x * (r - 0.4) + y * 0.12, f.y + y * (r - 0.4) - x * 0.12); c.fill();
    if (f.label && r > 1.6) { c.save(); c.translate(f.x + x * r * 0.62, f.y + y * r * 0.62); c.rotate(Math.cos(a) < 0 ? a + Math.PI : a); text(c, f.label, 0, -0.24, 0.36, '#ffffff'); c.restore(); }
    c.globalAlpha = 1;
  }
  /** A revision cloud, the wobbly outline that says something here has changed for the better. */
  function cloud(c, f, k) {
    const soft = feel.calm, n = 9, r = f.size * (soft ? 0.8 : 0.45 + 0.55 * (1 - (1 - k) ** 3)), bump = r * 0.36;
    c.globalAlpha = Math.min(1, (1 - k) * 2) * (soft ? 0.6 : 1); c.beginPath();
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + f.turn, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r; c.arc(x, y, bump, a - 1.35, a + 1.35); }
    c.closePath(); c.lineJoin = 'round'; c.lineWidth = 0.17; c.strokeStyle = '#0a1a5e'; c.stroke(); c.lineWidth = 0.09; c.strokeStyle = f.colour; c.stroke();
    const q = f.size * 0.2, y = f.y - f.size * (0.5 + k * 0.9);
    c.fillStyle = f.colour; c.fillRect(f.x - q * 0.36, y - q, q * 0.72, q * 2); c.fillRect(f.x - q, y - q * 0.36, q * 2, q * 0.72);
    c.globalAlpha = 1;
  }
  /** Words in a box, thumped on at an angle. One unit is the height of the letters. */
  function rubberStamp(c, words, colour) {
    c.font = `20px ${SHOUT}`; const w = c.measureText(words).width / 20 + 0.9;
    c.rotate(-0.09); c.lineJoin = 'miter';
    c.fillStyle = '#0a1a5ee0'; c.fillRect(-w / 2, -0.82, w, 1.64);
    c.strokeStyle = colour; c.lineWidth = 0.13; c.strokeRect(-w / 2, -0.82, w, 1.64); c.lineWidth = 0.05; c.strokeRect(-w / 2 + 0.16, -0.66, w - 0.32, 1.32);
    text(c, words, 0, 0.06, 1, colour, SHOUT);
  }
  /** Red pencil: crossed out, and gone over twice. */
  function wrong(c, f, k) {
    const q = feel.calm ? 1 : Math.min(1, f.t * 9), s = f.size;
    c.globalAlpha = Math.min(1, (1 - k) * 2.5); c.lineCap = 'round';
    for (const [w, colour] of [[0.3, '#0a1033'], [0.17, RED]]) {
      c.lineWidth = w; c.strokeStyle = colour; c.beginPath();
      c.moveTo(f.x - s, f.y - s * 0.9); c.lineTo(f.x - s + 2 * s * q, f.y - s * 0.9 + 1.8 * s * q); c.moveTo(f.x + s * 0.95, f.y - s); c.lineTo(f.x + s * 0.95 - 1.9 * s * q, f.y - s + 1.9 * s * q);
      c.stroke();
    }
    c.lineWidth = 0.06; c.beginPath(); for (let i = 0; i <= 26 * q; i++) { const a = i * 0.5, r = s * (1.35 + 0.1 * Math.sin(i * 2.3)); c[i ? 'lineTo' : 'moveTo'](f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.92); } c.stroke();
    c.globalAlpha = 1;
  }
  /** Marks on the glass and not on the drawing: a stamp for a milestone, and red pencil round the edges. */
  function overlay(c, dt) {
    if (hurt > 0) {
      hurt = Math.max(0, hurt - dt * 1.8);
      c.globalAlpha = Math.min(1, hurt * 1.4); c.strokeStyle = RED; c.lineWidth = 3; c.beginPath();
      const deep = Math.min(W, H) * 0.1;
      for (let x = -deep; x < W + deep; x += 13) { const l = deep * (0.6 + rand(x) * 0.5); c.moveTo(x, 0); c.lineTo(x + l * 0.7, l); c.moveTo(x, H); c.lineTo(x + l * 0.7, H - l); }
      for (let y = 0; y < H; y += 13) { const l = deep * (0.5 + rand(y + 7) * 0.5); c.moveTo(0, y); c.lineTo(l, y + l * 0.7); c.moveTo(W, y); c.lineTo(W - l, y + l * 0.7); }
      c.stroke(); c.globalAlpha = 1;
    }
    if (flash > 0) { flash = Math.max(0, flash - dt * 2.6); c.fillStyle = `rgba(214,255,250,${flash * 0.7})`; c.fillRect(0, 0, W, H); }
    if (stamp) {
      stamp.t += dt;
      const k = stamp.t / stamp.life, big = Math.min(W * 0.075, H * 0.075, 46) * stamp.size, q = feel.calm ? 1 : 1 + Math.max(0, 1 - stamp.t / 0.13) * 1.4;
      if (k >= 1) { stamp = null; return; }
      c.save(); c.globalAlpha = Math.min(1, stamp.t * 10, (1 - k) * 5); c.translate(W / 2, Math.max(insets.top + big * 1.6, H * (H > W ? 0.235 : 0.27))); c.scale(big * q, big * q); rubberStamp(c, stamp.text, stamp.colour); c.restore();
    }
  }
  const announce = (text_, colour = TEAL, size = 1, life = 1.2) => { if (stamp && stamp.size > size && stamp.t < 0.4) return; stamp = { text: text_, colour, size, life, t: 0 }; };
  const at = (x, y) => ({ x: (x - cam.x) * T, y: (y - cam.y) * T });
  const add = (type, x, y, more) => { if (fx.length < MOST) fx.push({ type, x, y, t: 0, life: 0.5, turn: 0, ...more }); };
  function ouch(x, y, weight) {
    impact.hit(weight, { at: at(x, y) }); hurt = impact.flash(1);
    add('wrong', x, y, { size: 1.1, life: 0.8 });
    fx.push({ type: 'word', text: 'CLIP LOST', x, y: y - 1.5, colour: RED, size: 0.8, life: 1.1, t: 0, turn: 0.1, rise: -1.8 });
    bits(14, x, y, RED, 7, 0.12);
  }

  const word = (text_, x, y, colour, size = 0.8, life = 0.9) => fx.push({ type: 'word', text: text_, x, y, colour, size, life, t: 0, turn: feel.calm ? 0 : (Math.random() - 0.5) * 0.24 });
  const bits = (n, x, y, colour, speed = 6, size = 0.09) => { n = Math.min(feel.calm ? n / 3 : n, MOST - fx.length); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = speed * (0.4 + Math.random() * 0.6); fx.push({ type: 'bit', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, colour, size: size * (0.6 + Math.random() * 0.8), t: 0, life: 0.5 + Math.random() * 0.4 }); } };
  function say(x, y, words) {
    if (!words) return;
    const lines = ['']; for (const w of words.split(' ')) { if ((lines.at(-1) + w).length > 21) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim(); }
    fx = fx.filter((f) => f.type !== 'say' || Math.hypot(f.x - x, f.y - y) > 4);
    fx.push({ type: 'say', x, y, lines, wide: Math.max(...lines.map((l) => l.length)), t: 0, life: 2.4 });
  }

  /** Turn something the rules said into something to look at. */
  function hear(e) {
    const s = game;
    if (e.type === 'ring') {
      impact.hit(0.45, { at: at(e.x, e.y) });
      add('compass', e.x, e.y, { size: Math.min(4.2, 1.6 + e.reach * 0.3), life: 0.7, turn: e.x > s.hero.x ? -2.5 : -0.62, colour: TEAL, label: `R ${e.reach * 1000}` });
      word(['BONNNG', 'KLANG', 'DONNNG'][s.rings % 3], e.x, e.y + 1.35, TEAL, 1, 0.55); fx.at(-1).rise = -0.4; // under the steel, clear of whoever it cures
      fx.push({ type: 'burst', x: e.x, y: e.y, size: 2.3, flat: 0.3, colour: '#e6fffb', t: 0, life: 0.35 }); bits(18, e.x, e.y, '#fff3b0', 10);
    }
    if (e.type === 'slam' && !e.steel) { impact.hit(0.25, { at: at(e.x, e.y) }); word('TOK', e.x, e.y - 2, '#ffe9bd', 0.7, 0.6); }
    if (e.type === 'snap') { impact.hit(0.35, { at: at(e.x + e.w / 2, e.y), still: false }); bits(26, e.x + e.w / 2, e.y, '#ffe9bd', 7, 0.16); word('CRACK', e.x + e.w / 2, e.y - 1, '#ffe9bd', 0.9); dirty(e.x, e.y, e.x + e.w, e.y); }
    if (e.type === 'land') for (const d of [-1, 1]) fx.push({ type: 'puff', x: e.x + d * 0.2, y: e.y - 0.05, vx: d * 1.6, size: 0.16, t: 0, life: 0.35 });
    if (e.type === 'rebound') { fx.push({ type: 'burst', x: s.hero.x, y: s.hero.y, size: 1.1, flat: 0.3, colour: TEAL, t: 0, life: 0.4 }); }
    if (e.type === 'bounce' || e.type === 'pop') { bits(12, e.x, e.y, '#d6fffa', 5, 0.06); fx.push({ type: 'burst', x: e.x, y: e.y, size: 1, colour: '#d6fffa', t: 0, life: 0.3 }); word('POP', e.x, e.y - 0.4, '#eaf4ff', 0.6, 0.5); }
    if (e.type === 'woke') say(e.x, e.y - 1.7, groan());
    if (e.type === 'cured') {
      const boss = e.z === 'draughtsman', many = Math.min(6, e.count);
      add('cloud', e.x, e.y - (boss ? 1.6 : 0.75), { size: boss ? 4 : 1.15 + many * 0.17, life: boss ? 1.1 : 0.55 + many * 0.04, turn: e.x, colour: many > 2 && !boss ? GOLD : TEAL });
      if (!boss) impact.hit(e.tier || many > 2 ? 0.55 : 0.18 + many * 0.05, { at: at(e.x, e.y - 1), still: !e.struck });
      if (e.tier) announce(`${e.row} IN A ROW`, e.tier > 1 ? GOLD : TEAL, 1.2 + e.tier * 0.08);
      else if (many > 2) announce(`${e.count} ON ONE RING`, TEAL, 0.9 + many * 0.05);
    }
    if (e.type === 'cured') { bits(8 + Math.min(6, e.count) * 3, e.x, e.y - 0.7, TEAL, 6 + Math.min(6, e.count)); if (e.pay) word(`$${e.pay}${e.count > 1 ? ` ×${e.count}` : ''}`, e.x, e.y - 2, GOLD, 0.6 + Math.min(4, e.count) * 0.08, 1.1); if (e.count < 3 || e.z === 'draughtsman' || e.z === 'priya') say(e.x, e.y - (e.z === 'draughtsman' ? 3.9 : 2.5), line(e.z)); }
    if (e.type === 'dosed') { const z = s.folk.find((o) => o.id === e.id); word(z.type === 'tradie' ? 'HAT OFF' : 'ONE MORE', e.x, e.y - 2.1, '#eaf4ff', 0.6); }
    if (e.type === 'approved') { const cells = []; s.inked.forEach((v, i) => { if (v > 0.65) cells.push([i % s.w, Math.floor(i / s.w), s.tiles[i] === COLUMN]); }); fx.push({ type: 'ink', cells, t: 0, life: 0.7 }); add('stamp', e.x, e.y + 0.2, { text: 'APPROVED', size: 0.72, life: 1.5, colour: TEAL }); chunks.clear();
      impact.hit(0.7, { at: at(e.x, e.y) }); for (const [x, y] of cells) if (onScreen(x, y)) bits(4, x + 0.5, y + 0.2, '#d6fffa', 5); add('axes', e.x, e.y + 0.2, { life: 0.6 }); }
    if (e.type === 'script') { bits(10, e.x, e.y, GOLD, 5); word(`$${RULES.script}`, e.x, e.y - 0.7, GOLD, 0.6); }
    if (e.type === 'flask') { bits(8, e.x, e.y - 0.5, '#ff7a5c', 4); word('SMOKO', e.x, e.y - 1.2, '#ffffff', 0.7); }
    if (e.type === 'grabbed') ouch(e.x, e.y - 0.9, 0.9);
    if (e.type === 'caught' && s.turning <= 0) ouch(s.hero.x, Math.min(s.hero.y - 0.9, cam.y + (H - insets.bottom) / T - 1.6), 0.75);
    if (e.type === 'bird') word('SQUAWK', e.x, e.y - 2, '#eaf4ff', 0.5, 0.6);
    if (e.type === 'boss') {
      impact.hit(1, { at: at(e.x, e.y - 2) }); impact.slow(e.left ? 0.6 : 1, 0.3); flash = impact.flash(0.5);
      add('axes', e.x, e.y - 1.6, { life: 1.1 }); for (const i of [0, 1, 2]) add('compass', e.x, e.y - 1.6, { size: 3.4 + i * 2.6, life: 0.9 + i * 0.22, turn: -0.5 - i * 0.9, colour: i % 2 ? '#ffffff' : TEAL, wide: 0.13, label: i ? '' : 'NOT TO SCALE' });
      bits(e.left ? 40 : 70, e.x, e.y - 2, TEAL, 12, 0.16); if (!e.left) announce('PENCILS DOWN', GOLD, 1.3, 2); word(e.left ? `${e.left} TO GO` : 'AWAKE', e.x, e.y - 3.2, GOLD, 1.1, 1.5); }
    if (e.type === 'revised') { chunks.clear(); s.jokes = null; }
    if (e.type === 'legend') {
      real = feel.calm ? null : { x: e.x, y: e.y - 0.8, t: 0, r: e.reach };
      flash = impact.flash(0.8);
      for (const i of [0, 1, 2]) add('compass', e.x, e.y - 0.8, { size: e.reach - i * 3, life: 1.5 - i * 0.25, turn: -0.62 - i * 1.7, colour: i % 2 ? '#ffffff' : TEAL, wide: 0.16 - i * 0.03, label: i ? '' : 'R 9000' });
      add('axes', e.x, e.y - 0.8, { life: 1.1 }); bits(50, e.x, e.y - 0.8, TEAL, 14, 0.15);
      for (const z of s.folk) if (e.kept.includes(z.id)) word('SEE IN PERSON', z.x, z.y - 2, '#ffffff', 0.5, 2);
    }
    if (e.type === 'signed') { stamped = time + 0.32; }
  }
  /** Colour in the whole sheet, starting from the stamp. */
  function build() { reveal = 0; revealAt = [(game.exit.x - cam.x) * T, (game.exit.y - 1.4 - cam.y) * T]; chunks.clear(); real = null; impact.hit(0.85, { at: { x: revealAt[0], y: revealAt[1] } }); bits(40, game.exit.x, game.exit.y - 1.4, TEAL, 10, 0.13); }
  /** Get the finished bridge painted while nobody can see the page, ready for the strike. */
  function warm() { if (!game || feel.calm || warmed === game) return; warmed = game; const c = document.createElement('canvas'); c.width = c.height = 1; ground(c.getContext('2d'), 'built', game); }

  /** For a moment, everything the strike reaches is a real bridge. */
  function strike(s, dt) {
    ground(ctx, 'blue', s);
    real.t += dt;
    const { x, y } = at(real.x, real.y), k = Math.max(0, Math.min(1, real.t / 0.45, (1.35 - real.t) / 0.4)), r = real.r * T * (1 - (1 - k) ** 3), edge = () => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); };
    ctx.save(); edge(); ctx.clip(); ground(ctx, 'built', s); ctx.restore();
    edge(); ctx.lineWidth = 9; ctx.strokeStyle = TEAL; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    cast(ctx, 'blue', s);
    if (real.t > 1.35) real = null;
  }

  let rubKey = '', warmed = null;
  const view = {
    insets, resize, reset, hear, build, warm, blend: 1, cam,
    get tile() { return T; }, get building() { return reveal >= 0; },
    setLook(n) { hero.setLook(n); },
    /** Remember where he was, so frames between ticks can sit between. */
    ticked(s) { prev = now; now = { x: s.hero.x, y: s.hero.y }; },
    draw(dt) {
      const s = game; if (!s) return;
      time += dt;
      const h = s.hero;
      hero.step(h, Math.min(dt, 0.05) || 0, s.phase === 'signed' ? (time > stamped ? 2 : 1) : 0);
      // The camera looks where he is going, and steadies while he jumps.
      const roomW = W / T, roomH = (H - insets.bottom) / T, top = insets.top / T;
      const aimX = h.x + (s.w < roomW ? 0 : Math.max(-1.4, Math.min(1.4, h.vx * 0.3 + h.face * 0.5))) - roomW / 2, aimY = h.y - 1.1 - (roomH + top) / 2 + (h.vy > 9 ? 1.6 : 0);
      const clampX = s.w <= roomW ? (s.w - roomW) / 2 : Math.max(0, Math.min(s.w - roomW, aimX)), clampY = Math.max(-top - 1.6, Math.min(s.h - roomH + 0.3, aimY));
      if (!cam.ready) { cam.x = clampX; cam.y = clampY; cam.ready = true; } else { cam.x += (clampX - cam.x) * (1 - Math.exp(-dt * 6)); cam.y += (clampY - cam.y) * (1 - Math.exp(-dt * (h.ground || h.vy > 9 ? 7 : 3.2))); }
      canvas.camera = { x: cam.x * T, y: cam.y * T }; // for an art style, so its marks travel with the picture
      // Steel that has just gone, or just come back.
      if (s.rubbers.length) { let key = ''; const spots = []; for (let i = 0; i < s.rubbed.length; i++) if (s.rubbed[i] > 0) { key += `${i},`; spots.push(i); } if (key !== rubKey) { const old = new Set(rubKey.split(',')), fresh = new Set(key.split(',')); for (const i of new Set([...old, ...fresh])) if (i !== '' && old.has(i) !== fresh.has(i)) dirty(i % s.w, Math.floor(i / s.w)); rubKey = key; } }
      for (const f of fx) { f.t += dt; if (f.type === 'bit' || f.type === 'crumb') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 22 * dt; } }
      fx = fx.filter((f) => f.t < f.life);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save(); impact.camera(ctx, W, H);
      if (real) strike(s, dt); else if (reveal < 0) scene(ctx, 'blue', s);
      else {
        reveal += dt; const big = Math.hypot(W, H) * 1.1, k = Math.min(1, reveal / (feel.calm ? 0.01 : 1.1)), r = big * k * k * (3 - 2 * k);
        if (k < 1) scene(ctx, 'blue', s);
        ctx.save(); ctx.beginPath(); ctx.arc(revealAt[0], revealAt[1], r, 0, 7); ctx.clip(); scene(ctx, 'built', s); ctx.restore();
        if (k < 1) { ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(revealAt[0], revealAt[1], r, 0, 7); ctx.stroke(); }
      }
      ctx.restore();
      overlay(ctx, dt);
    },
  };
  return view;
}
