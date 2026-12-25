// Draws the club: the skyline, the light-up floor and everyone on it.
import { W, H, HOME, BAR, TRACKS, LOCUMS, CROWD, MEDICINES } from './config.js';
import { heat, isLit, isDrop } from './sim.js';

const FAR = 0.74; // how much smaller the far edge is
const HIGH = 2.12 * 0.98, WIDE = 1.7 * 0.98; // a strip's picture, in tiles
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const art = {};
const picture = (name) => { if (!art[name]) { art[name] = new Image(); art[name].src = `assets/league/${name}.webp`; } return art[name]; };

export function createView(canvas, { calm = false, look = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  let vw = 0, vh = 0, area = { x: 0, y: 0, w: 1, h: 1 }, tile = 60, cx = 0, top = 0, deep = 1;
  const places = new Map(); // where everyone is drawn, easing towards where they are
  let fx = [], shake = 0, flash = 0, time = 0, bird = null;
  const view = { look, soft: calm, ready: preload(look) };

  function preload(l) {
    const names = ['club', `hero-${l}`, 'ibis', ...Object.keys(LOCUMS).map((n) => `locum-${n}`), ...Object.keys(CROWD).filter((k) => k !== 'intern').map((k) => `crowd-${k}`)];
    return Promise.all(names.map((n) => picture(n).decode().catch(() => {})));
  }

  // ---- The floor, in perspective ------------------------------------------------
  const scaleAt = (y) => FAR / (1 - (y / H) * (1 - FAR));
  /** Where a spot on the floor is on screen. x runs 0 to 6 and y 0 to 7, from the far edge. */
  function spot(x, y) { const s = scaleAt(y); return { x: cx + (x - W / 2) * tile * s, y: top + ((s - FAR) / (1 - FAR)) * deep, s }; }
  function back(px, py) { const s = FAR + ((py - top) / deep) * (1 - FAR); if (s <= 0.3) return null; return { x: (px - cx) / (tile * s) + W / 2, y: ((1 - FAR / s) / (1 - FAR)) * H }; }

  view.resize = (free) => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    vw = innerWidth; vh = innerHeight;
    if (canvas.width !== Math.round(vw * ratio) || canvas.height !== Math.round(vh * ratio)) { canvas.width = Math.round(vw * ratio); canvas.height = Math.round(vh * ratio); }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    area = free ?? { x: 0, y: 0, w: vw, h: vh };
    // Leave room behind the far row for heads and a bit of skyline.
    tile = Math.min((area.w * 0.985) / W, area.h / (H * 0.74 + 1.6));
    cx = area.x + area.w / 2; deep = Math.min(tile * H * 0.98, area.h - tile * 1.85); top = area.y + area.h - deep - 6;
  };
  view.pickTile = (px, py) => { const p = back(px, py); if (!p) return null; const x = Math.floor(p.x), y = Math.floor(p.y); return x >= 0 && x < W && y >= 0 && y < H ? { x, y } : null; };
  /** Whoever is drawn under a point, nearest first. */
  view.pickUnit = (units, px, py) => [...units].sort((a, b) => b.y - a.y).find((u) => { const p = spot(u.x + 0.5, u.y + 0.8), h = tile * p.s * 1.45, w = tile * p.s * 0.42; return Math.abs(px - p.x) < w && py < p.y + 6 && py > p.y - h; });
  view.onBird = (px, py) => { if (!bird) return false; const p = spot(bird.x, 3.8); return Math.abs(px - p.x) < tile * 0.8 && Math.abs(py - p.y + tile * 0.4) < tile * 0.8; };
  view.where = (u) => { const p = spot(u.x + 0.5, u.y + 0.8); return { x: p.x, y: p.y - tile * p.s * 1.5 }; };
  view.clear = () => { places.clear(); fx = []; shake = 0; flash = 0; bird = null; };
  view.sendBird = () => { bird = { x: -1, dir: 1, gone: false }; };
  view.shooBird = () => { if (bird) { bird.gone = true; pop(bird.x, 3.2, 'HONK', '#ffc83c'); } };
  Object.defineProperty(view, 'bird', { get: () => bird });

  function backdrop(beatTime, busy) {
    const g = ctx.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, '#0b0216'); g.addColorStop(0.5, '#1d0636'); g.addColorStop(1, '#0c0218');
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    const im = picture('club');
    if (im.naturalWidth) {
      const foot = top + deep * 0.04, need = Math.max(vw, 0), k = Math.max(need / im.naturalWidth, (foot + 4) / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
      const left = clamp(cx - w * 0.413, vw - w, 0);
      ctx.drawImage(im, left, foot - h, w, h);
      if (foot - h > 0) { const f = ctx.createLinearGradient(0, foot - h, 0, foot - h + 60); f.addColorStop(0, '#0b0216'); f.addColorStop(1, '#0b021600'); ctx.fillStyle = f; ctx.fillRect(0, foot - h - 1, vw, 62); }
      const f = ctx.createLinearGradient(0, foot - 50, 0, foot); f.addColorStop(0, '#12041f00'); f.addColorStop(1, '#12041f'); ctx.fillStyle = f; ctx.fillRect(0, foot - 50, vw, 54);
      ball(left + w * 0.413, Math.max(area.y + tile * 0.62, foot - tile * 2.1), tile * 0.52, beatTime);
    }
    if (busy) return;
  }
  /** The mirror ball, one facet at a time. */
  function ball(x, y, r, t) {
    ctx.strokeStyle = '#6a4a90'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - r); ctx.stroke();
    ctx.fillStyle = '#160726'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    const rows = 8, turn = view.soft ? time * 0.1 : time * 0.35;
    for (let j = 0; j < rows; j++) {
      const a = -Math.PI / 2 + ((j + 0.5) / rows) * Math.PI, rr = Math.cos(a) * r, yy = y + Math.sin(a) * r, n = Math.max(5, Math.round(18 * Math.cos(a)));
      for (let i = 0; i < n; i++) {
        const b = (i / n) * Math.PI * 2 + turn, front = Math.cos(b); if (front < 0.06) continue;
        const twinkle = Math.sin(i * 12.9 + j * 78.2 + Math.floor(t) * 1.7), hue = [310, 190, 84, 268][(i + j) % 4];
        ctx.fillStyle = `hsl(${hue} 100% ${clamp(26 + front * 26 + (twinkle > 0.6 ? 32 : 0), 0, 92)}%)`;
        const w = (Math.PI * rr / n) * 1.7 * front, h = (r * Math.PI / rows) * 0.8 * Math.cos(a * 0.8);
        ctx.fillRect(x + Math.sin(b) * rr - w / 2, yy - h / 2, w, h);
      }
    }
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4); g.addColorStop(0, '#c86aff55'); g.addColorStop(1, '#c86aff00'); ctx.fillStyle = g; ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8); ctx.globalCompositeOperation = 'source-over';
  }

  function quad(x, y, inset = 0.045) {
    const a = spot(x + inset, y + inset), b = spot(x + 1 - inset, y + inset), c = spot(x + 1 - inset, y + 1 - inset), d = spot(x + inset, y + 1 - inset);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath();
    return { a, c };
  }
  function floor(o) {
    const { game, track, beatTime, planning, prizes } = o, b = Math.floor(beatTime), f = beatTime - b, hue = TRACKS[track].hue, drop = game && isDrop(game);
    const lit = (x, y, k) => (game ? isLit(game, x, y, Math.max(0, k)) : y === H - 1 && prizes?.includes('lamp') ? true : TRACKS[track].lit(x, y, ((k % BAR) + BAR) % BAR));
    const e1 = spot(0, 0), e2 = spot(W, 0), e3 = spot(W, H), e4 = spot(0, H);
    ctx.fillStyle = '#0d0319'; ctx.beginPath(); ctx.moveTo(e1.x - 5, e1.y - 3); ctx.lineTo(e2.x + 5, e2.y - 3); ctx.lineTo(e3.x + 6, e3.y + 5); ctx.lineTo(e4.x - 6, e4.y + 5); ctx.closePath(); ctx.fill();
    const strong = view.soft ? 0.62 : 1, fade = view.soft ? 0.25 : 0.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const now = lit(x, y, b), was = lit(x, y, b - 1), glow = strong * (now ? 1 - fade * f : was ? fade * 0.9 * (1 - f) ** 2 : 0), ours = y >= HOME;
      const tone = drop ? (hue + x * 24 + y * 16 + b * 40) % 360 : hue;
      const { a, c } = quad(x, y);
      ctx.fillStyle = (x + y) % 2 ? '#1a0a30' : '#200d3a'; ctx.fill();
      if (glow > 0.02) {
        const g = ctx.createLinearGradient(0, a.y, 0, c.y); g.addColorStop(0, `hsl(${tone} 100% 52% / ${glow * 0.62})`); g.addColorStop(1, `hsl(${tone} 100% 68% / ${glow * 0.95})`);
        ctx.fillStyle = g; ctx.fill();
      }
      ctx.lineWidth = now ? 2 : 1.2; ctx.strokeStyle = now ? `hsl(${tone} 100% 82% / ${0.4 + glow * 0.6})` : ours && planning ? '#7b46c4' : '#4a2380'; ctx.stroke();
      // While planning, dots say how many beats of the bar this tile is lit.
      if (planning && ours) {
        const n = heat(track, x, y, prizes ?? []), p = spot(x + 0.5, y + 0.93), r = tile * p.s * 0.034;
        for (let i = 0; i < n; i++) { ctx.fillStyle = now ? '#fff' : `hsl(${hue} 100% 74%)`; ctx.beginPath(); ctx.arc(p.x + (i - (n - 1) / 2) * r * 3, p.y, r, 0, 7); ctx.fill(); }
      }
    }
    // Light spilling up off the floor.
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, top - tile, 0, top + deep); g.addColorStop(0, `hsl(${hue} 100% 50% / 0)`); g.addColorStop(0.2, `hsl(${hue} 100% 50% / ${0.09 + (drop ? 0.12 : 0)})`); g.addColorStop(1, `hsl(${hue} 100% 40% / 0.04)`);
    ctx.fillStyle = g; ctx.fillRect(area.x, top - tile, area.w, deep + tile);
    for (let i = 0; i < 9; i++) { const t = time * (view.soft ? 0.05 : 0.16) + i * 0.7, p = spot(((Math.sin(t * 1.3 + i) + 1) / 2) * W, ((Math.cos(t + i * 2) + 1) / 2) * H); ctx.fillStyle = `hsl(${[310, 190, 84][i % 3]} 100% 70% / .13)`; ctx.beginPath(); ctx.ellipse(p.x, p.y, tile * p.s * 0.2, tile * p.s * 0.1, 0, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    if (planning) { const a = spot(0, HOME), z = spot(W, HOME); ctx.setLineDash([9, 7]); ctx.strokeStyle = '#fff8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke(); ctx.setLineDash([]); }
  }

  function outline(x, y, colour, fill) { quad(x, y, 0.02); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.lineWidth = 3.5; ctx.strokeStyle = colour; ctx.stroke(); }
  function sprite(name, frame, frames, x, y, s, { flip = false, squash = 0, alpha = 1, lift = 0, w = WIDE, h = HIGH, big = 1, glass = true } = {}) {
    const im = picture(name); if (!im.naturalWidth) return;
    const fw = im.naturalWidth / frames, dw = tile * s * w * big * 0.82, dh = tile * s * h * big * 0.82, foot = dh * (0.14 / h) * 0.98;
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    if (glass) { ctx.save(); ctx.globalAlpha = alpha * 0.16; ctx.scale(1, -0.55); ctx.drawImage(im, frame * fw, 0, fw, im.naturalHeight, -dw / 2, -dh + foot * 1.6, dw, dh); ctx.restore(); }
    ctx.globalAlpha = alpha; ctx.translate(0, -lift); ctx.scale(1 + squash * 0.5, 1 - squash);
    ctx.drawImage(im, frame * fw, 0, fw, im.naturalHeight, -dw / 2, -dh + foot, dw, dh);
    ctx.restore();
  }
  function meter(x, y, w, v, colour, dark = '#12041fcc') { ctx.fillStyle = dark; ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7); ctx.fillStyle = colour; ctx.fillRect(x - w / 2, y, w * clamp(v, 0, 1), 4); }
  function ring(x, y, r, colour, thick = 3) { ctx.strokeStyle = colour; ctx.lineWidth = thick; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, 7); ctx.stroke(); }

  function person(u, o, dt) {
    const { beatTime, selected, game, dragging } = o, f = beatTime % 1, key = u.id ?? u.who, place = places.get(key) ?? places.set(key, { x: u.x, y: u.y, act: 9, face: 1, hit: 0 }).get(key);
    const k = Math.min(1, dt * 13); place.x += (u.x - place.x) * k; place.y += (u.y - place.y) * k; place.act += dt; place.hit = Math.max(0, place.hit - dt * 4);
    const p = spot(place.x + 0.5, place.y + 0.8), lit = !u.tired && (u.hero || (game ? u.lit : false)), hue = TRACKS[o.track].hue, alpha = dragging === u ? 0.3 : 1;
    if (selected === u) ring(p.x, p.y, tile * p.s * 0.52, '#fff', 4);
    if (u.side === 1) ring(p.x, p.y, tile * p.s * 0.46, '#ff9a2a', 3);
    if (u.hero && !u.tired) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, p.y - tile * 3, 0, p.y); g.addColorStop(0, '#fff6d000'); g.addColorStop(1, '#fff0b048'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p.x - tile * 0.12, p.y - tile * 3); ctx.lineTo(p.x + tile * 0.12, p.y - tile * 3); ctx.lineTo(p.x + tile * p.s * 0.55, p.y); ctx.ellipse(p.x, p.y, tile * p.s * 0.55, tile * p.s * 0.22, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
    const acting = place.act < 0.3, frame = u.tired ? 2 : place.slam > 0 ? 3 : acting ? 1 : o.cheer && !u.hero ? 3 : 0;
    place.slam = Math.max(0, (place.slam ?? 0) - dt);
    const bounce = u.tired ? 0 : Math.max(0, Math.sin((1 - f) * Math.PI)) * 0.05 * (view.soft ? 0.4 : 1), hop = Math.min(0.25, Math.hypot(u.x - place.x, u.y - place.y)) * tile * 1.4;
    sprite(u.hero ? `hero-${view.look}` : `locum-${u.who}`, frame, 4, p.x + (place.hit > 0 ? Math.sin(time * 60) * 2 : 0), p.y, p.s, { flip: acting && place.face < 0, squash: bounce, alpha: u.tired ? 0.72 * alpha : alpha, lift: hop, w: u.hero ? 2.1 : WIDE, h: u.hero ? 2.75 : HIGH, big: (u.hero ? 1.04 : 1) * (1 + (u.level - 1) * 0.03) });
    if (alpha < 1) return;
    const headY = p.y - tile * p.s * (u.tired ? 1.32 : 1.56);
    if (u.level > 1) { // one star and the level, beside the head, so nobody's face is covered
      const r = tile * p.s * 0.12, x = Math.min(p.x + tile * p.s * 0.36, area.x + area.w - r * 2.6), y = headY + tile * p.s * 0.2;
      star(x, y, r, '#ffe14a'); ctx.font = `800 ${Math.max(10, r * 1.9)}px Barlow, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = '#1a0630'; ctx.strokeText(u.level, x + r * 0.9, y); ctx.fillStyle = '#ffe14a'; ctx.fillText(u.level, x + r * 0.9, y);
    }
    if (game && !u.tired) {
      meter(p.x, p.y + 4, tile * p.s * 0.6, u.stamina / u.most, u.side ? '#ff9a2a' : '#c89bff');
      if (u.shield > 0) { ctx.strokeStyle = '#ffe14a77'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y - tile * p.s * 0.68, tile * p.s * 0.48, tile * p.s * 0.78, 0, 0, 7); ctx.stroke(); }
      if (lit && !u.hero) { ctx.fillStyle = `hsl(${hue} 100% 85%)`; for (let i = 0; i < 2; i++) { const t = (time * 1.6 + i * 0.5) % 1; ctx.globalAlpha = 1 - t; ctx.fillRect(p.x + (i ? 1 : -1) * tile * p.s * 0.36, p.y - t * tile * 0.9, 3, 7); } ctx.globalAlpha = 1; }
    }
  }
  function star(x, y, r, colour) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.46 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = colour; ctx.strokeStyle = '#1a0630'; ctx.lineWidth = 3; ctx.stroke(); ctx.fill(); }

  function punter(z, o, dt) {
    const place = places.get(z.id) ?? places.set(z.id, { x: z.x, y: z.y - (z.y === 0 ? 0.7 : 0), out: 0, hit: 0 }).get(z.id), f = o.beatTime % 1;
    const k = Math.min(1, dt * (z.kind.step === 1 ? 13 : 8)); place.x += (z.x - place.x) * k; place.y += (z.y - place.y) * k; place.hit = Math.max(0, place.hit - dt * 5);
    if (z.cured) { place.out += dt; if (place.out > 1.6) return false; }
    const p = spot(place.x + 0.5, place.y + 0.8), moving = Math.hypot(z.x - place.x, z.y - place.y) > 0.06, b = Math.floor(o.beatTime), boss = z.kind.boss, big = boss ? 1.6 : z.type === 'frontrower' ? 1.16 : 1;
    const frame = z.cured ? 3 : z.dancing || (z.wait > 0 && !z.told) ? 2 : (b + (z.lean ? 1 : 0)) % 2;
    const name = z.type === 'intern' ? 'locum-tilly' : `crowd-${z.type}`;
    if (z.type === 'intern' && !z.cured) ring(p.x, p.y, tile * p.s * 0.48, '#2ff5d7', 4);
    if (z.type === 'intern') sprite(name, z.cured ? 3 : 2, 4, p.x, p.y, p.s, { alpha: z.cured ? 1 - clamp(place.out - 1, 0, 1) : 1 });
    else sprite(name, frame, 4, p.x + (place.hit > 0 ? Math.sin(time * 70) * 2.5 : 0), p.y, p.s, { flip: z.dancing ? b % 2 === 0 : z.lean, squash: z.dancing ? Math.sin((1 - f) * Math.PI) * 0.12 : moving ? 0 : 0.02, lift: moving ? Math.abs(Math.sin(place.y * 6 + place.x * 6)) * 4 : z.cured ? place.out * 26 : 0, alpha: z.cured ? clamp(1.6 - place.out, 0, 1) : 1, big, glass: !z.cured });
    if (z.cured) return true;
    const w = tile * p.s * (boss ? 1.5 : 0.62), y = p.y - tile * p.s * 1.72 * big;
    meter(p.x, y, w, 1 - z.hp / z.most, boss ? '#ff4fb4' : '#2ff5d7', '#3a5a10ee');
    if (z.armour > 0) { ctx.fillStyle = '#fff'; ctx.fillRect(p.x - w / 2 - 9, y - 2, 6, 7); }
    if (z.slow > 0) { ctx.fillStyle = '#ff9a2a66'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, tile * p.s * 0.4, tile * p.s * 0.15, 0, 0, 7); ctx.fill(); }
    return true;
  }

  // ---- What just happened ------------------------------------------------------------
  const at = (u, up = 0.7) => { const q = places.get(u.id) ?? u, p = spot(q.x + 0.5, q.y + 0.8); return { x: p.x, y: p.y - tile * p.s * up, s: p.s }; };
  function pop(x, y, text, colour, size = 17) { const p = spot(x + 0.5, y + 0.5); fx.push({ t: 0, life: 1, draw(t) { ctx.globalAlpha = Math.min(1, (1 - t) * 2.4); words(text, p.x, p.y - tile * (0.6 + t * 0.8), size, colour); } }); }
  function words(text, x, y, size, colour) { ctx.font = `700 ${size}px "Tilt Neon", sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a0630'; ctx.strokeText(text, x, y); ctx.fillStyle = colour; ctx.fillText(text, x, y); }
  view.pop = pop;
  view.react = (e, game) => {
    switch (e.type) {
      case 'act': {
        const u = e.unit, q = places.get(u.id), med = u.med; if (q) { q.act = 0; q.face = e.x - u.x || 1; }
        const from = at(u, 0.85), z = spot(e.x + 0.5, e.y + 0.8), to = { x: z.x, y: z.y - tile * z.s * 0.7 }, hue = med.hue;
        if (u.hero) { fx.push({ t: 0, life: 0.45, draw(t) { ctx.globalAlpha = 1 - t; const p = at(u, 0); ring(p.x, p.y, tile * p.s * (0.5 + t * 1.6), hue, 7 * (1 - t) + 1); } }); break; }
        if (med.area && !med.fizz && med.range === 2) { fx.push({ t: 0, life: 0.42, draw(t) { ctx.globalAlpha = 0.75 * (1 - t); ctx.fillStyle = hue; for (let i = 0; i < 9; i++) { const a = mix(0, 1, t * (0.6 + i * 0.07)), s = ((i % 3) - 1) * tile * 0.42 * a; ctx.beginPath(); ctx.arc(mix(from.x, to.x, a) + s, mix(from.y, to.y, a) - s * 0.3, tile * (0.06 + 0.15 * t), 0, 7); ctx.fill(); } } }); break; }
        const dud = !e.lucky;
        fx.push({ t: 0, life: 0.24, draw(t) { const x = mix(from.x, to.x, t), y = mix(from.y, to.y, t) - Math.sin(t * Math.PI) * tile * (med.fizz ? 0.9 : 0.35), r = tile * (med.fizz ? 0.17 : 0.1); ctx.globalAlpha = 0.35; ctx.fillStyle = hue; ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = dud ? '#b9a4c8' : hue; ctx.strokeStyle = '#1a0630'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); },
          done() {
            if (med.area) fx.push({ t: 0, life: 0.4, draw(t) { ctx.globalAlpha = 1 - t; ring(z.x, z.y, tile * z.s * 1.5 * Math.sqrt(t), hue, 6); ctx.globalAlpha = 0.3 * (1 - t); ctx.fillStyle = hue; ctx.beginPath(); ctx.ellipse(z.x, z.y, tile * z.s * 1.5, tile * z.s * 0.62, 0, 0, 7); ctx.fill(); } });
            if (med.luck && e.lucky) pop(e.x, e.y, 'It worked!', hue, 15);
          } });
        break;
      }
      case 'dose': { const q = places.get(e.z.id); if (q) q.hit = 1; break; }
      case 'cure': {
        const p = at(e.z, 0.7); sparks(p.x, p.y, e.z.kind.boss ? 46 : 14, ['#2ff5d7', '#ffe14a', '#ff4fb4']);
        if (e.z.kind.pay && e.unit.side === 0) pop(e.z.x, e.z.y, `$${e.z.kind.pay}`, '#ffe14a');
        break;
      }
      case 'chat': pop(e.z.x, e.z.y, '…', '#fff', 26); break;
      case 'hatOff': pop(e.z.x, e.z.y, 'Hat off', '#fff', 14); break;
      case 'pester': { const q = places.get(e.unit.id); if (q) q.hit = 1; break; }
      case 'tired': pop(e.unit.x, e.unit.y, e.unit.hero ? 'He\'s reflecting' : 'Tea break', '#c89bff', 15); break;
      case 'tea': pop(e.unit.x, e.unit.y, 'Good tea!', '#ff9a2a', 16); break;
      case 'drop': {
        const h = game.units.find((u) => u.hero), q = places.get(h?.id); if (q) q.slam = 0.55;
        flash = view.soft ? 0 : 0.5; shake = view.soft ? 0 : 1;
        for (let i = 0; i < 3; i++) fx.push({ t: -i * 0.16, life: 0.9, draw(t) { ctx.globalAlpha = 1 - t; const p = h ? at(h, 0) : { ...spot(3, 5), s: 1 }; ring(p.x, p.y, tile * 5.5 * t, ['#ff4fb4', '#2ff5d7', '#d4ff3a'][i], 10 * (1 - t) + 1); } });
        break;
      }
    }
  };
  function sparks(x, y, n, hues) {
    const bits = Array.from({ length: n }, (_, i) => ({ a: Math.random() * 6.3, v: 0.5 + Math.random(), c: hues[i % hues.length], r: 2 + Math.random() * 3 }));
    fx.push({ t: 0, life: 0.7, draw(t) { ctx.globalAlpha = 1 - t; for (const b of bits) { ctx.fillStyle = b.c; const d = tile * 0.95 * b.v * Math.sqrt(t); ctx.fillRect(x + Math.cos(b.a) * d - b.r / 2, y + Math.sin(b.a) * d + t * t * 26 - b.r / 2, b.r, b.r); } } });
  }

  /** o: { track, beatTime, units, crowd, fizz, game, planning, prizes, selected, target, dragging, cheer } */
  view.draw = (o, dt) => {
    time += dt; shake = Math.max(0, shake - dt * 2.4); flash = Math.max(0, flash - dt * 1.6);
    ctx.save();
    if (shake) ctx.translate(Math.sin(time * 71) * shake * 7, Math.cos(time * 83) * shake * 6);
    backdrop(o.beatTime); floor(o);
    for (const z of o.fizz ?? []) { const p = spot(z.x + 0.5, z.y + 0.6); ctx.globalAlpha = Math.min(0.75, z.left / 3); ctx.fillStyle = '#ffee48'; ctx.beginPath(); ctx.ellipse(p.x, p.y, tile * p.s * 0.44, tile * p.s * 0.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const t = (time * 1.4 + i * 0.27) % 1; ctx.beginPath(); ctx.arc(p.x + Math.sin(i * 9) * tile * 0.3, p.y - t * tile * 0.45, 3 * (1 - t) + 1, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    if (o.target) outline(o.target.x, o.target.y, o.target.bad ? '#ff5a5a' : '#d4ff3a', o.target.bad ? '#ff5a5a33' : '#d4ff3a44');
    if (o.suggest) outline(o.suggest.x, o.suggest.y, `rgba(212,255,58,${0.5 + 0.5 * Math.sin(time * 5)})`);
    const all = [...(o.units ?? []).map((u) => ({ y: places.get(u.id ?? u.who)?.y ?? u.y, run: () => person(u, o, dt) })), ...(o.crowd ?? []).filter((z) => !z.left).map((z) => ({ y: places.get(z.id)?.y ?? z.y, run: () => { if (!punter(z, o, dt)) z.left = true; } }))].sort((a, b) => a.y - b.y);
    if (bird) { bird.x += dt * (bird.gone ? -9 : 1.7); if (bird.x > W + 1 || bird.x < -2) bird = null; else all.push({ y: 3, run: () => { const p = spot(bird.x, 3.8); sprite('ibis', bird.x > 3.4 && !bird.gone ? 1 : 0, 2, p.x, p.y, p.s, { flip: bird.gone, w: 1.7, h: 1.4, lift: Math.abs(Math.sin(time * 9)) * 5, big: 1.1 }); } }); }
    all.sort((a, b) => a.y - b.y).forEach((a) => a.run());
    for (const q of fx) { q.t += dt; if (q.t >= 0 && q.t < q.life) q.draw(q.t / q.life); ctx.globalAlpha = 1; }
    const done = fx.filter((q) => q.t >= q.life); fx = fx.filter((q) => q.t < q.life); for (const q of done) q.done?.();
    if (flash) { ctx.fillStyle = `rgba(255,240,255,${flash * 0.55})`; ctx.fillRect(-10, -10, vw + 20, vh + 20); }
    ctx.restore();
  };
  return view;
}
export const hueOf = (medicine) => MEDICINES[medicine].hue;
