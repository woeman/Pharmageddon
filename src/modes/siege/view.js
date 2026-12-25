// Draws a siege on a canvas, and works out what a tap landed on.
import { ZOMBIES } from '../../shared/zombies.js';
import { INK, drawFolk, drawHero, drawVial } from '../../shared/sprites.js';
import { feel, impact } from '../../shared/epic.js';
import { RULES } from './config.js';

const mix = (a, b, t) => a + (b - a) * t;
const streets = {};
const FONT = '"Bangers", "Impact", sans-serif';

export function createView(canvas, { curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, stage = 0, dpr = 1, backdrop = null;
  let clock = 0, flash = 0, focus = null, wave = 0, slamTime = 0, throwing = 0, side = 1;
  const pills = [], floats = [], bits = [], stars = [], hits = new Map();
  const petals = Array.from({ length: 16 }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.05, r: Math.random() * 6 }));

  // ---- Where things are -------------------------------------------------
  const skyline = () => H * 0.31;
  const counter = () => H * 0.8;
  function place(x, y) {
    const p = y * (0.6 + 0.4 * y); // slow and small far away, quick up close
    return { x: W / 2 + x * mix(0.215, 0.43, p) * stage, y: mix(skyline() + H * 0.015, counter(), p), h: mix(0.07, 0.185, p) * H };
  }
  const spot = (z) => { const at = place(z.x, z.y); at.h *= ZOMBIES[z.type].size; return at; };
  const HERO = 0.47; // his height as a share of the screen; the counter hides his legs
  const heroFeet = () => H * 1.2;
  const heroHand = () => ({ x: W / 2 + side * H * HERO * 0.2, y: heroFeet() - H * HERO * 0.76 });

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    stage = Math.min(W, H * 0.72);
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr);
    if (W && H) paintBackdrop(b, W, H);
  }

  for (const name of ['tall', 'wide']) {
    const img = new Image();
    img.onload = () => { streets[name] = img; resize(); };
    img.src = new URL(`../../../assets/siege/street-${name}.webp`, import.meta.url);
  }

  /** The zombie or customer under a tap. Zombies win, then the closest hit. */
  function pick(s, px, py) {
    let best = null, bestScore = Infinity;
    for (const z of s.folk) {
      if (z.kind === 'customer' && (z.upsold || ZOMBIES[z.type].joins)) continue;
      const at = spot(z);
      const rx = Math.max(26, at.h * 0.36), ry = Math.max(30, at.h * 0.58);
      const d = Math.hypot((px - at.x) / rx, (py - (at.y - at.h * 0.5)) / ry);
      const score = d + (z.kind === 'customer' ? 2 : 0);
      if (d <= 1 && score < bestScore) { best = z; bestScore = score; }
    }
    return best;
  }

  // ---- Reactions --------------------------------------------------------
  function float(text, x, y, { colour = '#fff', size = 24, life = 0.9 } = {}) {
    c.font = `${size}px ${FONT}`;
    const half = Math.min(W / 2, c.measureText(text).width / 2 + 8);
    floats.push({ text, x: Math.max(half, Math.min(W - half, x)), y, colour, size, life, age: 0 });
  }
  function burst(x, y, colours, n, power = 1) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 220 - bits.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (60 + Math.random() * 180) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: 3 + Math.random() * 5, colour: colours[i % colours.length], age: 0 });
    }
  }
  function toss(z, from) {
    pills.push({ from, z, age: 0 });
    hits.set(z.id, 1);
  }
  function react(e, s) {
    const at = e.z && spot(e.z);
    switch (e.type) {
      case 'dose':
        side = at.x < W / 2 ? -1 : 1; throwing = 1;
        toss(e.z, heroHand());
        break;
      case 'internDose': toss(e.z, internSpot(e.intern)); break;
      case 'cure':
        cured(e, s, at);
        if (floats.length < 5) float(e.early ? 'EARLY CURE!' : 'CURED!', at.x, at.y - at.h, { colour: e.early ? '#ffe45c' : '#b6ff5c', size: Math.max(17, at.h * 0.2) });
        break;
      case 'sale': {
        float(`+$${e.amount}`, at.x, at.y - at.h * 0.7, { colour: '#ffe45c', size: 30 });
        if (Math.random() < 0.3 || ZOMBIES[e.z.type].boss) float(curedLine(e.z.type), at.x, at.y - at.h * 1.05, { size: 18, life: 1.7 });
        burst(at.x, at.y - 20, ['#ffd23c', '#fff3b0'], 6, 0.7);
        break;
      }
      case 'upsell': float(`SUNSCREEN TOO? +$${e.amount}`, at.x, at.y - at.h, { colour: '#7df3e6', size: 20 }); break;
      case 'raid':
        impact.hit(0.9, { at });
        float('SHELF RAIDED!', at.x, at.y - at.h, { colour: '#ff5a4a', size: 30, life: 1.2 });
        burst(at.x, at.y - 30, ['#ff5a4a', '#fff', '#a06bff'], 18, 1.2);
        break;
      case 'shoo':
        burst(at.x, at.y - at.h * 0.5, ['#fffaf0', '#cfdc9c', '#2a2030'], 9, 0.8);
        float('SHOO!', at.x, at.y - at.h, { size: 20 });
        break;
      case 'stolen': float(e.amount ? `BIN CHICKEN STOLE $${e.amount}` : 'NOTHING TO STEAL', at.x, at.y - at.h, { colour: '#ff5a4a', size: 24, life: 1.3 }); break;
      case 'comboLost': float('STREAK LOST', W / 2, H * 0.72, { colour: '#ffb0a8', size: 20 }); break;
      case 'slam': slamTime = 1; flash = impact.flash(0.7); impact.hit(1, { at: { x: W / 2, y: H * 0.7 }, still: false }); break;
      case 'legend':
        flash = impact.flash(0.7); wave = 1;
        star(W / 2, H * 0.6, stage * 0.7, '#5effe2', 0.7);
        break;
    }
  }

  /** A cure lands harder the closer, bigger and later in a streak it is. */
  function cured(e, s, at) {
    const { boss } = ZOMBIES[e.z.type], x = at.x, y = at.y - at.h * 0.5, hot = Math.min(1, e.combo / 40);
    burst(x, y, ['#b6ff5c', '#fff', '#2fd0c0', '#ffe45c'], boss ? 46 : 10 + Math.round(hot * 10), (at.h / 110) * (1 + hot * 0.4));
    star(x, y, at.h * (boss ? 1.4 : 0.62 + hot * 0.3), boss ? '#ffe45c' : hot > 0.5 ? '#ffb13c' : '#fff6e6', boss ? 0.6 : 0.24);
    impact.hit(boss ? 1 : e.tier ? 0.55 : 0.18 + hot * 0.12, { at: { x, y } });
    if (boss) { impact.slow(0.9, 0.25); focus = { x, y, age: 0 }; }
    if (e.tier) float(`${e.combo} IN A ROW!`, W / 2, H * 0.36, { colour: '#ffe45c', size: Math.min(60, 34 + e.tier * 5), life: 1.3 });
  }
  /** An inked manga impact star, behind whoever was hit. */
  function star(x, y, r, colour, life) { if (stars.length < 14) stars.push({ x, y, r, colour, life, age: 0, turn: Math.random() * 6 }); }

  // ---- Frame ------------------------------------------------------------
  const internSpot = (i) => ({ x: W / 2 - stage * (0.4 - (i % 3) * 0.13), y: H * 0.875 }); // clear of the slam button

  function draw(s, dt) {
    clock += dt;
    const fade = (v, rate) => Math.max(0, v - dt * rate);
    flash = fade(flash, 2.4); wave = fade(wave, 1.1); slamTime = fade(slamTime, 1.1); throwing = fade(throwing, 3.5);

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    impact.camera(c, W, H);
    c.drawImage(backdrop, 0, 0, W, H);

    // Cured before this line pays extra
    const line = place(0, RULES.earlyLine), half = mix(0.25, 0.51, RULES.earlyLine * 0.75) * stage;
    c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = 'rgba(255,228,92,.55)';
    c.beginPath(); c.moveTo(W / 2 - half, line.y); c.lineTo(W / 2 + half, line.y); c.stroke(); c.setLineDash([]);

    drawStars(dt);
    if (wave) drawWave();
    for (const z of [...s.folk].sort((a, b) => a.y - b.y)) drawOne(z);
    for (const [id, v] of hits) v - dt * 7 > 0 ? hits.set(id, v - dt * 7) : hits.delete(id);

    drawCounter(s);
    drawPills(dt);
    drawBits(dt);
    if (slamTime) drawSlam();
    c.restore();
    drawPetals(dt);
    if (focus) drawFocus(dt);
    if (flash && !feel.calm) { c.fillStyle = `rgba(255,240,180,${flash * 0.7})`; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
  }

  function drawOne(z) {
    const kind = ZOMBIES[z.type], at = spot(z), k = at.h / 108, cured = z.kind === 'customer';
    c.fillStyle = 'rgba(29,16,38,.35)';
    c.beginPath(); c.ellipse(at.x, at.y, at.h * 0.26, at.h * 0.06, 0, 0, 7); c.fill();
    c.save(); c.translate(at.x, at.y); c.scale(k, k);
    drawFolk(c, kind.look, { time: clock, phase: z.phase, cured, skin: z.skin, flip: z.x < 0, hit: feel.calm ? 0 : hits.get(z.id) ?? 0 });
    c.restore();
    if (cured) {
      if (!z.upsold && !kind.joins) coin(at.x, at.y - at.h * 1.14 + Math.sin(clock * 9) * 3, Math.max(8, at.h * 0.1));
      return;
    }
    // Doses still needed: pips when few, a bar when many
    const top = at.y - at.h * 1.12, w = Math.max(24, at.h * (kind.boss ? 0.7 : 0.46));
    const tall = Math.max(6, at.h * 0.055);
    c.fillStyle = INK; c.beginPath(); c.roundRect(at.x - w / 2 - 2, top - 2, w + 4, tall + 4, 4); c.fill();
    if (z.maxDoses <= 6) {
      const each = w / z.maxDoses;
      for (let i = 0; i < z.maxDoses; i++) {
        c.fillStyle = i < z.doses ? '#ff3d7f' : '#5b4670';
        c.fillRect(at.x - w / 2 + i * each + 1, top, each - 2, tall);
      }
    } else { c.fillStyle = '#ff3d7f'; c.fillRect(at.x - w / 2, top, w * (z.doses / z.maxDoses), tall); }
  }

  function coin(x, y, r) {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#ffd23c'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.font = `${r * 1.7}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', x, y + 1);
  }

  function drawCounter(s) {
    const y = counter(), k = H / 800;
    c.fillStyle = '#ffd9a0'; c.fillRect(-20, y, W + 40, 22 * k); // counter top
    c.fillStyle = '#c2417d'; c.fillRect(-20, y + 22 * k, W + 40, H);
    c.fillStyle = '#8f2a72'; for (let x = W / 2 - 60 * k * Math.ceil(W / 120 / k); x < W; x += 60 * k) c.fillRect(x, y + 26 * k, 4 * k, H);
    c.strokeStyle = INK; c.lineWidth = 4;
    for (const line of [y, y + 22 * k]) { c.beginPath(); c.moveTo(-20, line); c.lineTo(W + 20, line); c.stroke(); }
    // The five shelves' worth of stock left to lose, as bottles on the counter
    for (let i = 0; i < RULES.shelves; i++) {
      const x = W / 2 + (i - 2) * stage * 0.17, up = i < s.shelves;
      c.save(); c.translate(x, y + 6 * k); c.scale(k, k);
      if (!up) { c.rotate(1.5); c.globalAlpha = 0.45; }
      c.lineWidth = 3; c.strokeStyle = INK;
      c.fillStyle = up ? ['#2fd0c0', '#ff8a3c', '#a06bff', '#ff8a3c', '#2fd0c0'][i] : '#8a7a94';
      c.beginPath(); c.roundRect(-11, -26, 22, 28, 4); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(-10, -18, 20, 11); c.beginPath(); c.roundRect(-8, -34, 16, 9, 2); c.fill(); c.stroke();
      c.restore();
    }
    s.interns.forEach((_, i) => {
      const at = internSpot(i);
      c.save(); c.translate(at.x, at.y + 62 * k); c.scale(k * 0.95, k * 0.95);
      drawFolk(c, ZOMBIES.intern.look, { time: clock * 0.4, phase: i, cured: true, flip: true, skin: i % 2 ? '#8c5a3a' : '#f0c39a' });
      c.restore();
      const beat = (clock * 0.5 + i * 0.5) % 1; // smitten, constantly
      c.globalAlpha = 1 - beat; c.fillStyle = '#ff3d7f'; c.font = `${22 * k}px sans-serif`; c.textAlign = 'center';
      c.fillText('♥', at.x + (W / 2 - at.x) * beat * 0.5, at.y - (45 + beat * 30) * k); c.globalAlpha = 1;
    });
    const pose = throwing ? 'throw' : s.phase === 'shop' || s.phase === 'won' ? 'cheer' : 'stand';
    if (slamTime) return; // he's busy, see drawSlam
    c.save(); c.translate(W / 2, heroFeet()); c.scale((H * HERO) / 100, (H * HERO) / 100);
    drawHero(c, pose, { time: clock, flip: side < 0 });
    c.restore();
  }

  function drawPills(dt) {
    for (const p of pills) {
      p.age += dt * 8;
      const at = spot(p.z), t = Math.min(1, p.age);
      const x = mix(p.from.x, at.x, t), y = mix(p.from.y, at.y - at.h * 0.55, t) - Math.sin(t * Math.PI) * 26;
      c.save(); c.translate(x, y); const k = mix(1.4, Math.max(0.6, at.h / 130), t); c.scale(k, k); drawVial(c, p.age * 9); c.restore();
    }
    prune(pills, (p) => p.age < 1);
  }
  function drawBits(dt) {
    for (const b of bits) {
      b.age += dt * 1.8; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.fillStyle = b.colour; c.strokeStyle = INK; c.lineWidth = 1.5;
      c.beginPath(); c.arc(b.x, b.y, Math.max(0, b.r * (1 - b.age)), 0, 7); c.fill(); c.stroke();
    }
    prune(bits, (b) => b.age < 1);
  }
  function drawStars(dt) {
    for (const s of stars) {
      s.age += dt;
      const t = Math.min(1, s.age / s.life), r = s.r * (feel.calm ? 0.8 : 0.5 + Math.sqrt(t) * 0.6);
      c.save(); c.translate(s.x, s.y); c.rotate(s.turn); c.globalAlpha = Math.min(1, (1 - t) * 2);
      c.beginPath();
      for (let i = 0; i < 26; i++) {
        const far = i % 2 ? r * (0.45 + t * 0.4) : r * (0.85 + ((i * 7) % 5) * 0.09), a = (i / 26) * Math.PI * 2;
        c.lineTo(Math.cos(a) * far, Math.sin(a) * far);
      }
      c.closePath(); c.fillStyle = s.colour; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
      c.restore();
    }
    prune(stars, (s) => s.age < s.life);
  }
  /** Maximum Daily Dose rolls up the street, from the counter to the horizon. */
  function drawWave() {
    const y = 1 - (1 - wave) * 1.05;
    if (y < 0) return;
    for (const [back, tall, colour] of [[0.12, 0.5, '#0e8f8a'], [0.05, 0.75, '#2fd0c0'], [0, 1, '#b8fff2']]) {
      const at = place(0, Math.min(1, y + back)), half = stage * 0.75 * (0.4 + at.h / H * 4), high = at.h * tall * 0.7;
      c.globalAlpha = Math.min(1, wave * 3) * 0.85; c.fillStyle = colour; c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.moveTo(W / 2 - half, at.y + 6);
      for (let i = 0; i <= 12; i++) {
        const x = W / 2 - half + (half * 2 * i) / 12;
        c.quadraticCurveTo(x - half / 12, at.y - high * (0.75 + 0.25 * Math.sin(i * 2.1 + (feel.calm ? 0 : clock * 9))), x, at.y - high * 0.35);
      }
      c.lineTo(W / 2 + half, at.y + 6); c.closePath(); c.fill(); c.stroke();
    }
    c.globalAlpha = 1;
  }
  /** Speed lines closing in on a cured boss. */
  function drawFocus(dt) {
    focus.age += dt;
    const t = focus.age / 0.5, far = Math.hypot(W, H);
    if (t >= 1) { focus = null; return; }
    if (feel.calm) return;
    c.globalAlpha = Math.min(1, (1 - t) * 2) * 0.8; c.fillStyle = INK;
    c.beginPath();
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + ((i * 13) % 7) * 0.02, near = stage * (0.42 + ((i * 5) % 9) * 0.03 + t * 0.2), w = 0.012 + ((i * 3) % 4) * 0.006;
      c.moveTo(focus.x + Math.cos(a) * near, focus.y + Math.sin(a) * near);
      c.lineTo(focus.x + Math.cos(a - w) * far, focus.y + Math.sin(a - w) * far);
      c.lineTo(focus.x + Math.cos(a + w) * far, focus.y + Math.sin(a + w) * far);
    }
    c.fill(); c.globalAlpha = 1;
  }
  function drawFloats(dt) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const f of floats) {
      f.age += dt;
      const t = f.age / f.life;
      c.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 3));
      c.font = `${f.size * (t < 0.12 ? 0.6 + t * 3.4 : 1)}px ${FONT}`;
      c.lineWidth = 6; c.strokeStyle = INK;
      c.strokeText(f.text, f.x, f.y - t * 34); c.fillStyle = f.colour; c.fillText(f.text, f.x, f.y - t * 34);
    }
    c.globalAlpha = 1;
    prune(floats, (f) => f.age < f.life);
  }
  function drawPetals(dt) {
    c.fillStyle = '#b98cff';
    for (const p of petals) {
      if (!feel.calm) { p.y += p.v * dt; p.x += p.v * dt * 0.6; p.r += dt; }
      if (p.y > 1) p.y = 0; if (p.x > 1) p.x = 0;
      c.save(); c.translate(p.x * W, p.y * H * 0.78); c.rotate(p.r); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore();
    }
  }
  function drawSlam() {
    // He comes down on the whole street like judgement
    const t = 1 - slamTime, fall = Math.min(1, t * 4);
    c.save(); c.globalAlpha = Math.min(1, slamTime * 3);
    if (fall === 1) for (let i = 1; i <= 3; i++) {
      c.beginPath(); c.ellipse(W / 2, H * 0.72, (t - 0.25) * stage * i * 0.6, (t - 0.25) * stage * i * 0.2, 0, 0, 7);
      c.lineWidth = 8; c.strokeStyle = '#5effe2'; c.stroke();
    }
    const big = (Math.min(H * 0.62, stage * 1.15)) / 116;
    c.translate(W / 2, mix(-H * 0.1, H * 0.78, fall * fall)); c.scale(big, big);
    drawHero(c, 'swing', { flip: side < 0 });
    c.restore();
  }
  const prune = (list, keep) => { for (let i = list.length - 1; i >= 0; i--) if (!keep(list[i])) list.splice(i, 1); };

  return { resize, draw, react, pick, spot, clear: () => { pills.length = floats.length = bits.length = stars.length = 0; focus = null; wave = 0; hits.clear(); } };
}

// The street at sunset. There is a tall painting and a wide one, both with the
// horizon and counter where skyline() and counter() put them. Drawn once per resize.
function paintBackdrop(c, W, H) {
  c.fillStyle = '#4a1d7a'; c.fillRect(0, 0, W, H);
  const wide = W / H >= 0.72, img = streets[wide ? 'wide' : 'tall'];
  if (!img) return;
  c.imageSmoothingQuality = 'high';
  // Phones vary, so the tall one stretches to fit and its road always does too.
  if (!wide) { c.drawImage(img, 0, 0, W, H); return; }
  const w = (H * img.width) / img.height, left = (W - w) / 2;
  c.drawImage(img, left, 0, w, H);
  if (left > 0) for (const x of [left, left + w]) { // very wide screens: more of the same street, mirrored
    c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(img, x === left ? 0 : -w, 0, w, H); c.restore();
  }
}
