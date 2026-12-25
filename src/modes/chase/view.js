// Draws The Ibis Has Landed as a 1970s monster movie poster come to life. Most
// of the time the camera runs behind him. In a close-up it runs in front.
import { RULES, FOLK, THINGS } from './config.js';
import { MOVES, target, panelX } from './sim.js';
import { sound } from '../../shared/sound.js';
import { feel, impact } from '../../shared/epic.js';
import { createArt, INK, CREAM, RED, ORANGE, TEAL, GOLD } from './art.js';

const SHOUT = 'Shrikhand, Bangers, serif';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const FAR = 85; // metres of path drawn
const TALL = { back: 2.75, front: 3.5 }; // he is drawn bigger than life, being the hero

export function createView(canvas, { look = 1, curedLine = () => '' } = {}) {
  const c = canvas.getContext('2d', { alpha: false });
  let W = 0, H = 0, dpr = 1, finest = 2, lens = 1, horizon = 0, feet = 0, high = 6, back = 5.2;
  let sky = null, skies = {}, ground = {}, laid = '', stale = true;
  let clock = 0, cut = 0, flash = 0, stride = 0, sway = 0, swayV = 0, lastX = 0, throwing = 0, birdRun = 0;
  let front = false, blow = null, lunch = null;
  const floats = [], bits = [], falling = [], tosses = [];
  // The big moments: see the section on them below
  const bands = [], cracks = [], puffs = [], later = [], queue = new Map();
  let title = null, puff = null, wave = null, reel = 0, wound = 0, quiet = false;
  const petals = Array.from({ length: 9 }, (_, i) => ({ x: (i * 0.37) % 1, y: (i * 0.61) % 1, v: 0.05 + (i % 5) * 0.02, r: i }));
  const art = createArt(() => { skies = {}; laid = ''; stale = true; });
  art.setLook(look);

  // ---- The camera ------------------------------------------------------------------
  function resize() {
    dpr = Math.min(finest, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); skies = {};
    stale = true; aim();
  }
  function aim() {
    const wide = Math.min(W, H * 0.86);
    back = front ? 5.6 : 5.2;
    horizon = H * (front ? 0.47 : W > H ? 0.3 : 0.33);
    feet = H * (front ? 0.86 : W > H ? 0.86 : 0.78);
    lens = (wide * (front ? 0.92 : 0.88) * back) / 6.4;
    high = ((feet - horizon) * back) / lens;
  }
  const bend = (run) => Math.sin(run / 61) * 0.0042 + Math.sin(run / 23 + 1) * 0.0016;
  let turn = 0, eye = 0;
  /** Where a spot `ahead` metres in front of him lands on the screen. */
  function place(x, ahead, y = 0) {
    const d = Math.max(0.35, front ? back - ahead : back + ahead), k = lens / d;
    const off = d - back;
    return { x: W / 2 + (x - eye + (off > 0 ? turn * off * off : 0)) * k, y: horizon + (high - y) * k, k, d };
  }

  // ---- Backdrop and ground, painted once for each size -------------------------------
  // Both ways the camera looks are kept, so a turn in the middle of a run costs nothing.
  function paint(night, boards) {
    stale = false;
    const key = `${night}${boards}`, way = `${key}${front}`;
    if (laid !== key) { laid = key; skies = {}; layGround(night, boards); }
    sky = skies[way] ??= paintSky(night);
  }
  function paintSky(night) {
    const A = art.art, sky = document.createElement('canvas');
    sky.width = Math.ceil(Math.max(W * 1.5, 700) * dpr); sky.height = Math.ceil((horizon + 60) * dpr);
    const k = sky.getContext('2d'), sw = sky.width / dpr, sh = sky.height / dpr;
    k.scale(dpr, dpr); k.imageSmoothingQuality = 'high';
    k.fillStyle = '#c4241c'; k.fillRect(0, 0, sw, sh);
    const foot = horizon + 6;
    if (A.sky) { const s = Math.max(sw / A.sky.width, sh / A.sky.height) * 1.02; k.drawImage(A.sky, 0, 0, A.sky.width * s, A.sky.height * s); }
    const glow = k.createLinearGradient(0, 0, 0, foot); glow.addColorStop(0, 'rgba(70,8,24,.55)'); glow.addColorStop(0.55, 'rgba(230,60,20,.05)'); glow.addColorStop(1, 'rgba(255,170,60,.85)');
    k.fillStyle = glow; k.fillRect(0, 0, sw, sh);
    const u = Math.min(1.15, horizon / 330);
    if (A.sun) { const r = 250 * u; k.drawImage(A.sun, sw * 0.5 - r * 0.2, foot - 330 * u, r, r); }
    if (A.city) {
      const cw = A.city.width * u * 0.82, ch = A.city.height * u * 0.82, x = sw * 0.5 - cw * 0.35;
      // Lower blocks to both sides, their cut edges faded into the haze
      const far = document.createElement('canvas'); far.width = A.city.width - 60; far.height = A.city.height - 120;
      const f = far.getContext('2d'); f.drawImage(A.city, -60, -120);
      const soft = f.createLinearGradient(0, 0, far.width, 0); soft.addColorStop(0, 'rgba(0,0,0,0)'); soft.addColorStop(0.12, '#000'); soft.addColorStop(0.8, '#000'); soft.addColorStop(1, 'rgba(0,0,0,0)');
      f.globalCompositeOperation = 'destination-in'; f.fillStyle = soft; f.fillRect(0, 0, far.width, far.height);
      k.globalAlpha = 0.9;
      for (let i = -3; i <= 3; i++) { const w = cw * 0.86, h = ch * (0.62 - Math.abs(i) * 0.06), at = x + cw * 0.05 + i * w * 0.8; if (!i || at > sw || at + w < 0) continue; k.save(); k.translate(at + w / 2, 0); if (i % 2) k.scale(-1, 1); k.drawImage(far, -w / 2, foot - h + 26 * u, w, h); k.restore(); }
      k.globalAlpha = 1;
      k.drawImage(A.city, x, foot - ch + 26 * u, cw, ch);
    }
    if (A.dome) k.drawImage(A.dome, sw * 0.13, foot - 118 * u, 124 * u, 130 * u);
    // Palms and treetops along the horizon
    if (A.palm) for (let i = 0, n = Math.max(13, Math.round(sw / 62)); i < n; i++) { const s = (0.24 + ((i * 37) % 10) * 0.018) * u, x = (sw * (i + 0.5)) / n + ((i * 53) % 30) - 15; if (Math.abs(x - sw * 0.6) > sw * 0.1) k.drawImage(A.palm, x - 126 * s, foot - 380 * s, 252 * s, 404 * s); }
    k.save(); k.beginPath(); k.moveTo(0, sh);
    for (let x = 0; x <= sw; x += 14) k.lineTo(x, foot - 11 * u - Math.abs(Math.sin(x * 0.043)) * 12 * u - Math.abs(Math.sin(x * 0.11 + 2)) * 8 * u);
    k.lineTo(sw, sh); k.closePath(); k.clip(); k.fillStyle = '#4b4a1e'; k.fillRect(0, 0, sw, sh);
    if (A.leaves) for (let x = 0; x < sw; x += 210) k.drawImage(A.leaves, x, foot - 48 * u, 210, 105);
    const low = k.createLinearGradient(0, foot - 30 * u, 0, foot + 14); low.addColorStop(0, 'rgba(255,160,40,.35)'); low.addColorStop(1, 'rgba(60,16,30,.75)'); k.fillStyle = low; k.fillRect(0, 0, sw, sh);
    k.restore();
    if (night) { k.globalCompositeOperation = 'multiply'; k.fillStyle = '#5b4a9e'; k.fillRect(0, 0, sw, sh); k.globalCompositeOperation = 'source-over'; }
    return sky;
  }
  function layGround(night, boards) {
    const A = art.art;
    // The grass tile holds 16 metres, and the path tile 8.
    const tile = (w, h, f) => { const o = document.createElement('canvas'); o.width = w; o.height = h; f(o.getContext('2d'), w, h); return o; };
    const dark = (g, w, h) => { if (night) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#6a5ab0'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; } };
    ground.grass = tile(1024, 512, (g, w, h) => {
      g.fillStyle = boards ? '#3b4a3a' : '#8f9a2c'; g.fillRect(0, 0, w, h);
      if (A.leaves) { g.globalAlpha = boards ? 0.7 : 0.55; for (let x = 0; x < w; x += 256) for (let y = 0; y < h; y += 128) { g.save(); g.translate(x + 128, y + 64); g.scale((x / 256) % 2 ? -1 : 1, (y / 128) % 2 ? -1 : 1); g.drawImage(A.leaves, -128, -64, 256, 128); g.restore(); } g.globalAlpha = 1; }
      if (boards) { g.fillStyle = 'rgba(20,40,60,.5)'; g.fillRect(0, 0, w, h); }
      const n = boards ? 40 : 90;
      for (let i = 0; i < n; i++) { g.fillStyle = (boards ? ['#e0672a', '#ffb24a', '#5a7a9a'] : ['#e9327f', '#a35fd0', '#f7b733', '#c9c04a'])[i % (boards ? 3 : 4)]; g.beginPath(); g.ellipse((i * 197) % w, (i * 131) % h, boards ? 16 : 4.5, 2.2, 0, 0, 7); g.fill(); }
      dark(g, w, h);
    });
    // The picture has one bank of flowers with a straight side, so build a whole bush from it.
    ground.bush = A.flowers && tile(720, 413, (g) => { g.drawImage(A.flowers, 0, 0); g.save(); g.translate(720, 0); g.scale(-1, 1); g.drawImage(A.flowers, 0, 40, 440, 373); g.restore(); g.drawImage(A.flowers, 0, 130, 350, 283, 190, 130, 350, 283); });
    ground.path = tile(512, 1024, (g, w, h) => {
      g.fillStyle = '#d98a55'; g.fillRect(0, 0, w, h);
      if (A.path) for (let y = 0; y < h; y += 512) g.drawImage(A.path, 0, y, w, 512);
      if (boards) {
        g.fillStyle = 'rgba(86,38,24,.42)'; g.fillRect(0, 0, w, h);
        for (let y = 0, i = 0; y < h; y += 64, i++) { g.fillStyle = `rgba(${i % 3 ? '255,190,120' : '60,20,20'},${0.08 + (i % 4) * 0.05})`; g.fillRect(0, y, w, 64); g.fillStyle = 'rgba(27,13,18,.85)'; g.fillRect(0, y, w, 6); for (const x of [40, w - 40]) { g.beginPath(); g.ellipse(x, y + 34, 3, 5, 0, 0, 7); g.fill(); } }
      }
      for (const x of [0, w - 26]) { // a brick edge, or a rail
        for (let y = 0; y < h; y += 128) { g.fillStyle = (y / 128) % 2 ? '#f2c890' : '#c2603a'; g.fillRect(x, y, 26, 128); }
      }
      dark(g, w, h);
    });
  }

  function drawGround(s) {
    const top = Math.max(horizon + 1, horizon + (high * lens) / FAR), dir = front ? -1 : 1, half = s.half + 0.35;
    c.fillStyle = s.scene.night ? '#3a2350' : '#a8522c'; c.fillRect(0, horizon - 1, W, H - horizon + 1);
    c.imageSmoothingQuality = 'low';
    let y = top;
    while (y < H) {
      const size = y - horizon < 40 ? 1.5 : 2.5;
      const d = (high * lens) / (y + size / 2 - horizon), k = lens / d, off = d - back;
      const run = s.run + dir * off, next = (high * lens) / (y + size - horizon);
      const mid = W / 2 + (-eye + (off > 0 ? turn * off * off : 0)) * k;
      const deep = Math.max(0.02, Math.abs(d - next));
      const lawn = Math.max(48 * k, W * 1.1 + Math.abs(mid - W / 2) * 2);
      const gv = (((run % 16) + 16) % 16) / 16, gh = clamp((deep / 16) * 512, 0.3, 200);
      c.drawImage(ground.grass, 0, Math.min(511 - gh, gv * 512), 1024, gh, mid - lawn / 2, y, lawn, size + 0.7);
      const ph = clamp((deep / 8) * 1024, 0.5, 400);
      c.drawImage(ground.path, 0, Math.min(1023 - ph, ((gv * 2) % 1) * 1024), 512, ph, mid - half * k, y, half * 2 * k, size + 0.7);
      y += size;
    }
    // Smooth ink lines down both sides of each edge, over the steps between strips
    c.fillStyle = INK;
    for (const [e, wide] of [[-half, 0.1], [half, 0.1], [-half * 0.9, 0.05], [half * 0.9, 0.05]]) {
      c.beginPath();
      for (const w of [-wide * 0.3, wide * 0.7]) { const n = 26; for (let i = 0; i <= n; i++) { const q = w > 0 ? n - i : i, off = 60 * (q / n) ** 2.2 - back + 2.2, p = place(e + Math.sign(e) * w, front ? -off : off); c.lineTo(p.x, p.y); } }
      c.closePath(); c.fill();
    }
    // Far off, the ground sinks into the shadow of the treeline
    const deep = (H - horizon) * 0.24, haze = c.createLinearGradient(0, horizon - 3, 0, horizon + deep), night = s.scene.night;
    haze.addColorStop(0, night ? 'rgba(24,10,40,.95)' : 'rgba(62,20,32,.95)'); haze.addColorStop(0.18, night ? 'rgba(60,28,90,.7)' : 'rgba(170,70,40,.72)'); haze.addColorStop(0.5, night ? 'rgba(90,40,110,.3)' : 'rgba(246,150,60,.34)'); haze.addColorStop(1, 'rgba(250,150,60,0)');
    c.fillStyle = haze; c.fillRect(0, horizon - 3, W, deep + 3);
    c.imageSmoothingQuality = 'high';
  }

  // ---- Scenery beside the path ---------------------------------------------------------
  function scenery(s, list) {
    const every = 4.5, first = Math.floor((s.run - (front ? FAR * 0.7 : 4)) / every), last = Math.floor((s.run + (front ? 5 : FAR)) / every);
    for (let i = first; i <= last; i++) {
      if (i < 0) continue;
      const pick = (i * 7919 + 13) % 17, side = i % 2 ? 1 : -1, ahead = i * every - s.run, x = side * (s.half + 1.7 + (pick % 5) * 0.7);
      const d = front ? back - ahead : back + ahead; if (d < 0.9) continue;
      list.push({ d, f: () => {
        const A = art.art, p = place(x, ahead);
        if (p.y > H + 900) return;
        // Seen from the front, what has just passed the camera must not hide him.
        // From behind, what is about to pass it must not either.
        c.globalAlpha = clamp((FAR - d) / 14) * clamp(front ? (d - 5.2) / 3.5 : (d - 2.6) / 2.4);
        shade(p, 1.1, 0.22);
        if (pick % 6 < 2) { const h = 8.6 * p.k, img = A.palm; if (img) drawAt(img, p.x, p.y + 0.1 * p.k, (h * img.width) / img.height, h, side > 0); }
        else if (pick % 6 === 2 || pick % 6 === 5) {
          const img = A.jacaranda; if (img) {
            const w = 6.6 * p.k, h = (w * img.height) / img.width, X = x + side * 1.3, q = place(X, ahead);
            c.strokeStyle = INK; c.lineCap = 'butt'; c.lineWidth = 0.78 * p.k; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - side * 0.1 * p.k, q.y - 5 * p.k); c.stroke(); c.strokeStyle = '#7a4434'; c.lineWidth = 0.62 * p.k; c.stroke(); c.strokeStyle = 'rgba(240,170,100,.5)'; c.lineWidth = 0.16 * p.k; c.stroke();
            c.save(); c.translate(q.x + side * 0.6 * p.k, q.y - 8.6 * p.k); c.scale(-side, 1); c.save(); c.translate(0.5 * p.k, 0.5 * p.k); c.scale(-1, 1); c.drawImage(img, 0, 0, w * 0.62, h * 0.62); c.restore(); c.drawImage(img, 0, 0, w, h); c.restore();
          }
        } else { const img = ground.bush; if (img) { const h = 1.9 * p.k; drawAt(img, p.x + side * 1.1 * p.k, p.y + 0.15 * p.k, (h * img.width) / img.height, h, side < 0); } }
        c.globalAlpha = 1;
      } });
    }
  }
  function drawAt(img, x, y, w, h, flip) { c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(img, -w / 2, -h, w, h); c.restore(); }
  function shade(p, w, a = 0.4) { c.fillStyle = `rgba(40,8,24,${a})`; c.beginPath(); c.ellipse(p.x, p.y, w * p.k, w * 0.26 * p.k, 0, 0, 7); c.fill(); }

  // ---- Things on the path ------------------------------------------------------------------
  function drawThing(s, t, ahead) {
    const fade = clamp((FAR * 0.8 - (back + ahead)) / 10);
    c.globalAlpha = fade;
    if (t.kind === 'filling') {
      if (!t.got) floating(t.what, place(t.x, ahead, t.y + Math.sin(clock * 4 + t.id) * 0.08), place(t.x, ahead));
    } else if (t.kind === 'folk') drawFolk(s, t, ahead);
    else if (t.kind === 'gap') {
      const a = place(0, ahead), b = place(0, ahead + THINGS.gap.long), w = s.half + 0.02;
      c.beginPath(); c.moveTo(a.x - w * a.k, a.y); c.lineTo(a.x + w * a.k, a.y); c.lineTo(b.x + w * b.k, b.y); c.lineTo(b.x - w * b.k, b.y); c.closePath();
      const g = c.createLinearGradient(0, b.y, 0, a.y); g.addColorStop(0, '#120a1c'); g.addColorStop(0.35, '#23384e'); g.addColorStop(1, '#0e1626'); c.fillStyle = g; c.fill();
      c.lineWidth = Math.max(1, 0.07 * a.k); c.strokeStyle = INK; c.stroke();
      c.strokeStyle = 'rgba(255,170,80,.6)'; c.lineWidth = Math.max(1, 0.035 * a.k); for (let i = 0; i < 4; i++) { const q = place((i - 1.5) * 1.1 + Math.sin(clock * 2 + i) * 0.2, ahead + 0.7 + (i % 3) * 0.5); c.beginPath(); c.moveTo(q.x - 0.4 * q.k, q.y); c.lineTo(q.x + 0.4 * q.k, q.y); c.stroke(); }
      for (let i = 0; i < 5; i++) { const x = (i - 2) * s.half * 0.42, r = 0.3 + ((i * 7 + t.id) % 5) * 0.13, q = place(x, ahead), e = place(x, ahead + r); c.fillStyle = '#8a4a30'; c.beginPath(); c.moveTo(q.x - 0.34 * q.k, q.y + 1); c.lineTo(q.x + 0.34 * q.k, q.y + 1); c.lineTo(e.x + 0.3 * e.k, e.y); c.lineTo(e.x + 0.05 * e.k, e.y - 0.1 * e.k); c.lineTo(e.x - 0.3 * e.k, e.y); c.closePath(); c.fill(); c.lineWidth = Math.max(1, 0.05 * q.k); c.strokeStyle = INK; c.stroke(); }
    } else if (t.kind === 'gate') {
      for (let i = 0; i < 3; i++) {
        const p = place(panelX(s, i), ahead), w = ((s.half * 2) / 3) * p.k, hit = s.strike?.gate === t && !s.strike.landed;
        const o = art.prop(i === t.open || (i === t.burst && i === t.timber) ? 'broken' : i === t.timber ? 'timber' : 'stone');
        c.drawImage(o.img, p.x - w / 2, p.y - 2.75 * p.k, w + 1, 2.8 * p.k);
        if (i === t.timber && t.open < 0 && hit) { c.lineWidth = 0.12 * p.k; c.strokeStyle = GOLD; c.globalAlpha = fade * (0.6 + 0.4 * Math.sin(clock * 12)); c.strokeRect(p.x - w / 2, p.y - 2.6 * p.k, w, 2.6 * p.k); c.globalAlpha = fade; }
      }
    } else {
      const o = art.prop(t.kind), p = place(t.x, ahead), wide = THINGS[t.kind].w > 6;
      const w = (wide ? s.half * 2 + 0.9 : o.wide) * p.k, h = o.tall * p.k, sink = t.kind === 'limb' || t.kind === 'sprinkler' ? 0 : 0.12;
      if (t.kind === 'limb') { shade(p, s.half, 0.28); c.drawImage(o.img, p.x - w * 0.55, p.y - (o.tall + 1.15) * p.k, w * 1.1, h * 1.05); }
      else { if (!wide) shade(p, o.wide * 0.55); c.save(); c.translate(p.x, p.y + sink * p.k); if (t.knocked) c.rotate(0.16); c.drawImage(o.img, -w / 2, -h, w, h); c.restore(); }
    }
    c.globalAlpha = 1;
  }
  function floating(what, p, floor) {
    shade(floor, 0.3, 0.32);
    const r = 0.98 * p.k;
    const g = c.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r); g.addColorStop(0, 'rgba(255,240,180,.85)'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    c.save(); c.translate(p.x, p.y); c.scale(p.k, p.k * 0.9); c.rotate(Math.sin(clock * 2 + p.x * 0.01) * 0.2); art.filling(c, what, 0.86, true); c.restore();
  }
  function drawFolk(s, t, ahead) {
    if (back + ahead < 0.9) return;
    const cured = t.state === 'cured' && !queue.has(t.id), img = art.art[`${cured ? 'cured' : 'zombie'}-${t.who}`], p = place(t.x, ahead), edge = FOLK[t.who].edge;
    if (!img) return;
    const h = (edge ? 3 : 2.5) * p.k, w = (h * img.width) / img.height, tt = clock * (cured ? 10 : t.who === 'jogger' ? 9 : 4) + t.phase;
    shade(p, 0.6);
    c.save(); c.translate(p.x + (edge ? (t.x < 0 ? -0.7 : 0.7) * p.k : 0), p.y + 0.05 * p.k);
    c.translate(0, -Math.abs(Math.sin(tt)) * (cured ? 0.22 : 0.08) * p.k);
    c.rotate(Math.sin(tt) * (edge ? 0.02 : cured ? 0.05 : 0.1));
    if (cured && t.t < 0.3) c.scale(1 + (0.3 - t.t), 1 - (0.3 - t.t) * 0.8);
    if (edge ? t.x > 0 : t.x > s.x) c.scale(-1, 1);
    c.drawImage(img, -w * (edge ? 0.42 : 0.5), -h, w, h); c.restore();
    if (t === aimed) { // who the next bite is for
      const y = p.y - h - 0.42 * p.k + Math.sin(clock * 8) * 0.07 * p.k, r = 0.3 * p.k;
      c.beginPath(); c.moveTo(p.x - r, y - r); c.lineTo(p.x + r, y - r); c.lineTo(p.x, y + r * 0.6); c.closePath(); c.fillStyle = TEAL; c.fill(); c.lineWidth = Math.max(1.5, 0.08 * p.k); c.strokeStyle = INK; c.stroke();
    }
  }
  let aimed = null;

  // ---- Her ----------------------------------------------------------------------------------------
  /** The rest of her shadow: wings from one side of the lawn to the other. */
  function overhead(x, t) {
    const p = place(x * 0.6, 3.5), w = Math.max(W * 0.62, 7 * p.k), beat = feel.calm ? 0 : Math.sin(clock * 5) * 0.12;
    c.fillStyle = `rgba(40,4,24,${0.24 * clamp(t * 1.6)})`; c.beginPath();
    c.ellipse(p.x, p.y, w * 0.2, w * 0.13, 0, 0, 7);
    for (const d of [-1, 1]) { c.moveTo(p.x, p.y - w * 0.07); c.quadraticCurveTo(p.x + d * w * 0.5, p.y - w * (0.24 + beat), p.x + d * w, p.y - w * 0.04); c.quadraticCurveTo(p.x + d * w * 0.5, p.y + w * 0.02, p.x, p.y + w * 0.09); }
    c.fill();
  }
  function shadowMark(x, ahead, t, locked) {
    const p = place(x, ahead), r = mix(1.9, RULES.peckWidth + 0.1, clamp(t)) * p.k;
    c.fillStyle = `rgba(30,4,20,${0.25 + 0.35 * clamp(t)})`; c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.42, 0, 0, 7); c.fill();
    // The beak's own shadow, long and curved
    c.strokeStyle = `rgba(30,4,20,${0.3 + 0.3 * clamp(t)})`; c.lineCap = 'round'; c.lineWidth = 0.42 * p.k; c.beginPath(); c.moveTo(p.x, p.y); c.quadraticCurveTo(p.x + r * 0.9, p.y + r * 0.3, p.x + r * 1.7, p.y + r * 1.2); c.stroke();
    c.lineWidth = Math.max(3, 0.11 * p.k); c.strokeStyle = locked ? '#fff3c9' : 'rgba(255,90,50,.85)'; c.setLineDash(locked ? [] : [0.35 * p.k, 0.25 * p.k]); c.lineDashOffset = -clock * 40;
    c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.42, 0, 0, 7); c.stroke(); c.setLineDash([]);
    if (locked) { c.lineWidth = Math.max(2, 0.05 * p.k); c.strokeStyle = RED; c.beginPath(); c.ellipse(p.x, p.y, r * 1.1, r * 0.47, 0, 0, 7); c.stroke(); }
  }
  function beak(t, x, ahead) { // t: 0 raised, 1 in the ground, and back up
    const p = place(x, ahead), up = (1 - ease(clamp(t))) * H * 1.05, size = H * 0.62, flip = x < 0;
    art.strike(c, p.x, p.y - up + 6, p.x + (flip ? 1 : -1) * W * 0.32, -H * 0.35 - up, size, !flip ? false : true);
  }
  function drawBird(s) {
    const f = s.face, m = f?.move, t = f?.t ?? 0, k = W > H ? Math.max(W / 2100, H / 1100) : Math.max(W / 730, H / 1650), grow = 1 + Math.sin(clock * 1.3) * 0.02;
    const o = { time: clock, stride: birdRun };
    const x = W / 2 - s.x * 9 - 160 * k, y = horizon - H * (W > H ? 0.1 : 0.1) + Math.abs(Math.sin(birdRun)) * -14;
    if (m === 'roar') { const q = Math.sin(clamp(t / 1.6) * Math.PI); o.head = -0.28 * q; o.headSize = 1 + 0.18 * q; o.spread = q; }
    if (m === 'gulp') { const q = ease(clamp(t / 0.45)) * (1 - ease(clamp((t - (f.fed ? f.fedAt ?? t : 1.75)) / 0.3))); o.headSize = 1 + 0.62 * q; o.head = -0.12 * q + Math.sin(clock * 24) * 0.015 * q; o.hx = -170 * q; o.hy = -20 * q; }
    if (m === 'stomp') { const q = MOVES.stomp.at - 0.5; o.foot = t < q ? ease(clamp(t / 0.6)) : Math.max(0, 1 - (t - q) * 9); }
    if (m === 'wingLow' || m === 'wingHigh') o.spread = clamp(t * 3) * 1.2;
    if (m === 'peck' && t > MOVES.peck.at - 0.22 && t < MOVES.peck.at + 0.4) o.noHead = true;
    if (reel) { const q = Math.sin(Math.min(1, reel) * Math.PI); o.head = (o.head ?? 0) - 0.42 * q; o.spread = (o.spread ?? 0) + q * 1.4; o.hy = (o.hy ?? 0) - 30 * q; }
    c.save(); c.translate(x, y); c.scale(k * grow, k * grow); art.ibis(c, o); c.restore();
    birdAt = { x, y, k: k * grow, hs: o.headSize ?? 1, hx: o.hx ?? 0, hy: o.hy ?? 0 };
    // Dust where her feet land
    c.fillStyle = 'rgba(255,190,110,.5)'; for (let i = 0; i < 9; i++) { const a = (birdRun * 0.7 + i * 0.37) % 1; c.globalAlpha = (1 - a) * 0.5; c.beginPath(); c.ellipse(W / 2 + (i - 4) * W * 0.11, horizon + 16 - a * 40, 20 + a * 46, 12 + a * 24, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
  }
  let birdAt = null;
  const mouth = () => (birdAt ? { x: birdAt.x + (132 + birdAt.hx + 115 * birdAt.hs) * birdAt.k, y: birdAt.y + (-85 + birdAt.hy - 65 * birdAt.hs) * birdAt.k } : { x: W / 2, y: H * 0.3 });

  /** Her attacks in a close-up that reach him: wing, ripple, beak. */
  function attack(s, behind) {
    const f = s.face; if (!f?.move) return;
    const m = MOVES[f.move], t = f.t, wing = f.move === 'wingLow' || f.move === 'wingHigh';
    if (f.move === 'peck') {
      if (behind) { if (t < m.at + 0.1) shadowMark(f.x, 0, t / m.lock, t >= m.lock); } else if (t > m.at - 0.16 && t < m.at + 0.42) beak(t < m.at ? (t - m.at + 0.16) / 0.16 : t < m.at + 0.16 ? 1 : 1 - (t - m.at - 0.16) / 0.26, f.x, 0);
    }
    if (f.move === 'stomp' && behind && t > m.at - 0.5) {
      const q = (t - m.at + 0.5) / 0.5, p = place(0, mix(-26, 1.2, clamp(q, 0, 1.35))), w = W * 0.62 + p.k * 2;
      for (const [dy, h, colour] of [[0, 0.7, 'rgba(60,14,24,.55)'], [-0.16, 0.5, '#e98a4c'], [-0.34, 0.24, '#ffd9a0']]) { c.fillStyle = colour; c.beginPath(); c.ellipse(p.x, p.y + dy * p.k, w, h * p.k * 0.6, 0, 0, 7); c.fill(); }
    }
    if (wing) {
      const img = art.art['ibis-wing-far']; if (!img) return;
      const low = f.move === 'wingLow', p = place(0, 0), y = p.y - (low ? 0.42 : 1.95) * p.k, side = f.side, q = clamp((t - m.at + 0.2) / 0.42);
      const park = ease(clamp(t / 0.35)), X = W / 2 + side * mix(W * 0.62 + (1 - park) * W * 0.6, -W * 1.4, ease(q)), w = Math.max(W * 0.95, p.k * 7), h = w * 0.36;
      if (!behind) {
        if (t < m.at - 0.05) { // the line it will take
          c.fillStyle = `rgba(255,236,180,${0.2 + 0.08 * Math.sin(clock * 12)})`; const b = 0.62 * p.k; c.fillRect(0, y - b / 2, W, b);
          c.fillStyle = 'rgba(255,240,200,.95)'; for (let i = 0; i < 3; i++) { const cx = W / 2 - side * (i - 1) * W * 0.24 - side * ((clock * 160) % (W * 0.24)); c.beginPath(); c.moveTo(cx + side * 10, y - 11); c.lineTo(cx - side * 10, y); c.lineTo(cx + side * 10, y + 11); c.closePath(); c.fill(); }
        }
        c.save(); c.translate(X, y); c.scale(side, 1); c.rotate(low ? 0.1 : -0.05); c.drawImage(img, -w * 0.12, -h * (low ? 0.72 : 0.6) + Math.sin(clock * 30) * 2, w, h); c.restore();
      }
    }
    if (f.move === 'gulp' && !behind && t > MOVES.gulp.open[0] && t < MOVES.gulp.open[1] && !f.fed) {
      const at = mouth(), r = 34 + Math.sin(clock * 10) * 5; c.lineWidth = 6; c.strokeStyle = INK; c.beginPath(); c.arc(at.x, at.y, r, 0, 7); c.stroke(); c.lineWidth = 3.5; c.strokeStyle = TEAL; c.stroke();
      say('TAP!', at.x, at.y + 5, 25, TEAL);
    }
  }

  // ---- Him --------------------------------------------------------------------------------------------
  function drawHero(s, dt) {
    const p = place(s.x, 0, s.y), floor = place(s.x, 0), size = ((front ? TALL.front : TALL.back) * p.k) / 100;
    const vx = dt > 0 ? (s.x - lastX) / dt : 0; lastX = s.x;
    swayV += (-vx * 0.55 - sway) * 60 * dt - swayV * 7 * dt; sway += swayV * dt; sway = clamp(sway, -7, 7);
    shade(floor, 0.75 - Math.min(0.35, s.y * 0.2), 0.5);
    if (s.mercy > 0 && s.phase === 'run' && !wave && s.mercy < RULES.mercy - 0.25) c.globalAlpha = 0.72 + 0.28 * Math.cos(clock * 12);
    c.save(); c.translate(p.x, p.y); c.scale(size, size);
    if (s.stumble > 0) c.rotate(Math.sin(s.stumble * 24) * 0.12);
    art.hero(c, { back: !front, stride, air: clamp(s.y * 2.2), low: s.slide > 0 ? clamp(Math.min(s.slide, RULES.slide - s.slide) * 11) : 0, lean: clamp(vx / 9, -1, 1), stack: s.stack, sway: feel.calm ? 0 : sway + Math.sin(stride) * 0.5, throwing });
    c.restore(); c.globalAlpha = 1;
    if (s.wraps > 0) { c.lineWidth = 3; c.strokeStyle = 'rgba(246,227,189,.8)'; c.beginPath(); c.ellipse(p.x, p.y - 50 * size, 46 * size, 66 * size, 0, 0, 7); c.setLineDash([8, 7]); c.lineDashOffset = clock * 20; c.stroke(); c.setLineDash([]); }
  }
  const hand = (s) => { const p = place(s.x, 0, s.y), h = (front ? TALL.front : TALL.back) * p.k; return { x: p.x + (front ? 0.2 : -0.2) * h, y: p.y - 1.28 * h }; };

  // ---- Words and bits --------------------------------------------------------------------------------------
  function say(text, x, y, size, colour = CREAM) { c.font = `${size}px ${SHOUT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = size * 0.24; c.strokeStyle = INK; c.strokeText(text, x, y); c.fillStyle = colour; c.fillText(text, x, y); }
  function float(text, x, y, { size = 25, colour = CREAM, life = 0.95 } = {}) {
    c.font = `${size}px ${SHOUT}`;
    const half = Math.min(W / 2, c.measureText(text).width / 2 + 10);
    for (const f of floats) if (Math.abs(f.y - y) < size && f.age < 0.3) y -= size * 1.05;
    floats.push({ text, x: clamp(x, half, W - half), y: clamp(y, 110, H - 30), size, colour, life, age: 0 });
  }
  function burst(x, y, colours, n, power = 1, more = {}) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 190 - bits.length);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = (70 + Math.random() * 220) * power * (feel.calm ? 0.4 : 1); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 110, r: 3 + Math.random() * 6, long: 0.6, spin: a, turn: 7, fall: 620, colour: colours[i % colours.length], age: 0, life: 0.7, ...more }); }
  }

  // ---- The big moments --------------------------------------------------------------------------------------
  // Printed like the poster: fat bands of flat ink that don't quite line up,
  // cracks in the path, painted dust, and lettering stacked five colours deep.
  const DOSE = ['#0b6f70', TEAL, '#c9fff4'], SUNNY = [RED, ORANGE, GOLD];
  const hit = (weight, at, more) => { if (!quiet) impact.hit(weight, { at, still: false, ...more }); };
  /** Bands that open out from a spot in the gardens, or from `at` on the screen. */
  function band(r, colours, { x = 0, z = null, y = 0, at = null, life = 0.4, flat = 1, thick = 0.16, wait = 0 } = {}) { if (bands.length < 26) bands.push({ r, colours, x, z, y, at, life, flat, thick, age: -wait }); }
  function drawBands(s, dt, under) {
    for (const b of bands) {
      if ((b.flat < 1) !== under) continue;
      b.age += dt; if (b.age < 0) continue;
      const t = Math.min(1, b.age / b.life), p = b.at ?? place(b.x, b.z - s.run, b.y), k = b.at ? 1 : p.k;
      if (p.d < 0.8) continue;
      const open = feel.calm ? 0.8 : 1 - (1 - t) ** 3, wide = b.r * k * b.thick * (feel.calm ? 0.5 : 1 - t * 0.75), r = b.r * k * open;
      c.globalAlpha = Math.min(1, (1 - t) * (feel.calm ? 0.8 : 2.4));
      const line = (q, w, colour, dx = 0) => { c.lineWidth = w; c.strokeStyle = colour; c.beginPath(); c.arc(dx, 0, Math.max(0.5, q), 0, 7); c.stroke(); };
      c.save(); c.translate(p.x, p.y); c.scale(1, b.flat);
      line(r, wide * b.colours.length + Math.min(6, 2 + wide * 0.3), INK);
      b.colours.forEach((colour, i) => line(r + (1 - i) * wide, wide, colour, (i - 1) * 1.6));
      c.restore();
    }
    c.globalAlpha = 1;
    prune(bands, (b) => b.age < b.life);
  }
  /** The path splits where she lands. It stays split until he has run past. */
  function crack(x, z, size) { cracks.push({ x, z, size, age: 0, arms: Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.28 + Math.random() * 0.4, l = size * (0.6 + Math.random() * 0.6); return [a, l, a + (Math.random() - 0.5) * 0.9]; }) }); if (cracks.length > 5) cracks.shift(); }
  function drawCracks(s, dt) {
    for (const k of cracks) {
      k.age += dt;
      const ahead = k.z - s.run, open = Math.min(1, k.age * 9), dot = (a, l) => place(k.x + Math.cos(a) * l * open, ahead + Math.sin(a) * l * open);
      if ((front ? back - ahead : back + ahead) < 1.6 + k.size) { k.age = 9; continue; }
      c.globalAlpha = Math.min(1, (2.6 - k.age) * 1.6);
      for (const [colour, w, lift] of [['#ffb466', 0.12, 1.5], [INK, 0.09, 0]]) {
        c.fillStyle = colour; c.beginPath();
        for (const [a, l, b] of k.arms) { const m = [k.x + Math.cos(a) * l * 0.5 * open, Math.sin(a) * l * 0.5 * open], p = place(k.x, ahead), q = place(m[0], ahead + m[1]), e = place(m[0] + Math.cos(b) * l * 0.5 * open, ahead + m[1] + Math.sin(b) * l * 0.5 * open), n = w * k.size * 0.5; c.moveTo(p.x - n * p.k, p.y + lift); c.lineTo(q.x - n * 0.6 * q.k, q.y + lift); c.lineTo(e.x, e.y + lift); c.lineTo(q.x + n * 0.6 * q.k, q.y + n * 0.5 * q.k + lift); c.lineTo(p.x + n * p.k, p.y + n * 0.6 * p.k + lift); }
        c.fill();
        const h = dot(0, 0); c.beginPath(); c.ellipse(h.x, h.y + lift, k.size * 0.3 * h.k * open, k.size * 0.09 * h.k * open, 0, 0, 7); c.fill();
      }
    }
    c.globalAlpha = 1;
    prune(cracks, (k) => k.age < 2.6);
  }
  /** Painted dust: one cloud, made once, then only moved about. */
  function cloud() {
    puff = document.createElement('canvas'); puff.width = puff.height = 128;
    const k = puff.getContext('2d');
    for (const [colour, dx, dy, m] of [[INK, 0, 0, 1.08], ['#a5512c', 0, 0, 1], ['#e08a4a', -3, -5, 0.86], ['#ffd09a', -8, -11, 0.56]]) { k.fillStyle = colour; k.beginPath(); for (const [x, y, r] of [[64, 66, 34], [36, 72, 22], [92, 72, 23], [48, 44, 22], [80, 42, 24], [64, 88, 24]]) { k.moveTo(64 + (x - 64) * m + dx + r * m, 64 + (y - 64) * m + dy); k.arc(64 + (x - 64) * m + dx, 64 + (y - 64) * m + dy, r * m, 0, 7); } k.fill(); }
    k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { k.globalAlpha = Math.random() * 0.5; k.fillRect((i * 53) % 128, (i * 97) % 128, 1 + (i % 9), 1); } // dry brush
  }
  function dust(x, y, size, n, wide = 1) { if (feel.calm) n = Math.ceil(n / 3); for (let i = 0; i < n && puffs.length < 26; i++) { const a = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; puffs.push({ x: x + a * size * 0.5, y, vx: a * size * 3.4 * wide * (feel.calm ? 0.2 : 1), vy: -(1 - Math.abs(a) * 0.7) * size * 1.5, size: size * (0.7 + Math.random() * 0.5), turn: Math.random() * 6, age: -Math.random() * 0.05 }); } }
  function drawDust(dt) {
    if (!puffs.length) return;
    if (!puff) cloud();
    for (const p of puffs) { p.age += dt; if (p.age < 0) continue; const t = p.age / 0.6; p.x += p.vx * dt * (1 - t); p.y += p.vy * dt * (1 - t); const r = p.size * (0.5 + Math.sqrt(t) * 0.8); c.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 1.6)); c.save(); c.translate(p.x, p.y); c.rotate(p.turn + t * 0.6); c.drawImage(puff, -r / 2, -r / 2, r, r); c.restore(); }
    c.globalAlpha = 1;
    prune(puffs, (p) => p.age < 0.6);
  }
  /** Lettering off the top of the poster. Drawn once, then shown. */
  function bill(text, size, colours = SUNNY, life = 1.25) {
    if (quiet) return;
    c.font = `${size}px ${SHOUT}`; size = Math.min(size, (size * W * 0.78) / c.measureText(text).width);
    c.font = `${size}px ${SHOUT}`;
    const deep = size * 0.085, w = c.measureText(text).width + size * 0.9, h = size * 2, o = document.createElement('canvas');
    o.width = Math.ceil(w * dpr); o.height = Math.ceil(h * dpr);
    const k = o.getContext('2d'); k.scale(dpr, dpr); k.font = `${size}px ${SHOUT}`; k.textAlign = 'center'; k.lineJoin = 'round';
    const x = w / 2 - deep, y = h * 0.6, n = colours.length;
    k.strokeStyle = INK; k.lineWidth = size * 0.24; for (let i = n; i >= 0; i--) k.strokeText(text, x + i * deep * 0.8, y + i * deep);
    for (let i = n; i > 0; i--) { k.fillStyle = k.strokeStyle = colours[i - 1]; k.lineWidth = size * 0.07; k.strokeText(text, x + i * deep * 0.8, y + i * deep); k.fillText(text, x + i * deep * 0.8, y + i * deep); }
    k.fillStyle = CREAM; k.strokeStyle = INK; k.lineWidth = size * 0.05; k.strokeText(text, x, y); k.fillText(text, x, y);
    title = { o, w, h, life, age: 0 };
  }
  function drawBill(dt) {
    if (!title) return;
    title.age += dt;
    const q = title.age / title.life, t = Math.min(1, title.age / 0.16); if (q >= 1) { title = null; return; }
    c.save(); c.translate(W / 2, Math.max(W > H ? 92 : 128, H * (front ? 0.3 : 0.2))); c.rotate(-0.055);
    c.globalAlpha = feel.calm ? clamp(Math.min(q * 6, (1 - q) * 4)) : clamp((1 - q) * 6);
    if (!feel.calm) { const z = t < 1 ? 1.2 - 0.25 * t : 0.95 + Math.min(0.05, (title.age - 0.16) * 0.5); c.scale(z, z); }
    c.drawImage(title.o, -title.w / 2, -title.h / 2, title.w, title.h); c.restore(); c.globalAlpha = 1;
  }
  /** Do something a little later, by the game's own clock. */
  const soon = (wait, f) => later.push({ at: clock + wait, f });

  // Maximum Daily Dose: an arch of medicine rolls from him to the horizon, the
  // way the sun comes up on a supergraphic, and whoever it passes is cured.
  const WAVE = 0.85, waveAt = (t) => mix(-3.2, 62, t * t);
  const arrives = (ahead) => Math.sqrt(clamp((ahead + 3.2) / 65)) * WAVE;
  function drawArch() {
    const t = wave.age / WAVE; if (t >= 1 || feel.calm) return;
    const p = place(0, front ? -waveAt(t) : waveAt(t)); if (p.d < 0.6) return;
    const w = 0.62 * p.k, r = 5.4 * p.k;
    c.lineCap = 'butt';
    const arc = (q, wide, colour) => { c.lineWidth = wide; c.strokeStyle = colour; c.beginPath(); c.arc(p.x, p.y, Math.max(1, q), Math.PI, 0); c.stroke(); };
    arc(r, w * 5 + Math.max(3, w * 0.4), INK);
    ['#0b6f70', TEAL, '#c9fff4', CREAM, GOLD].forEach((colour, i) => arc(r + (2 - i) * w, w + 0.6, colour));
  }
  /** The path lights up behind the arch, and it breaks over the horizon. */
  function drawWave(s, dt) {
    wave.age += dt;
    const t = clamp(wave.age / WAVE), over = clamp((wave.age - WAVE * 0.8) / 0.9);
    if (wave.age > WAVE * 0.8 + 0.9) { wave = null; return; }
    const from = front ? 0.9 : -back + 1.1, to = front ? -waveAt(t) : waveAt(t), a = feel.calm ? 0.3 * Math.sin(clamp(wave.age / 1.4) * Math.PI) : 0.62 * (1 - over);
    c.globalAlpha = a; c.fillStyle = TEAL;
    if (front ? to < from : to > from) { // round the bends, one edge up and the other back
      c.beginPath();
      for (let i = 0; i < 28; i++) { const q = i < 14 ? i / 13 : (27 - i) / 13, p = place((s.half + 0.35) * (i < 14 ? -1 : 1), mix(from, to, q * q)); c.lineTo(p.x, p.y); }
      c.closePath(); c.fill();
    }
    if (over > 0) {
      const p = place(0, front ? -60 : 60), r = Math.max(W, H * 0.7) * (feel.calm ? 0.5 : 0.12 + (1 - (1 - over) ** 3) * 0.7);
      c.save(); c.beginPath(); c.rect(-20, -20, W + 40, horizon + 22); c.clip();
      ['#0b6f70', TEAL, '#c9fff4', CREAM, GOLD].forEach((colour, i) => { c.globalAlpha = (feel.calm ? 0.3 : 0.85) * Math.min(1, (1 - over) * 1.7); c.lineWidth = r * 0.085; c.strokeStyle = colour; c.beginPath(); c.arc(p.x, horizon + 6, r * (1 - i * 0.085), Math.PI, 0); c.stroke(); });
      c.restore();
    }
    c.globalAlpha = 1;
  }
  /** Hurt: the edges of the film tear and go dark red. The middle stays clear. */
  function drawWound(dt) {
    wound = Math.max(0, wound - dt * 1.7); if (!wound) return;
    const deep = Math.min(W, H) * (feel.calm ? 0.09 : 0.05 + 0.11 * wound), n = 46;
    for (const [colour, m] of [['#5e0a16', 1], [INK, 0.62]]) {
      c.fillStyle = colour; c.globalAlpha = Math.min(1, wound * 1.8) * (feel.calm ? 0.5 : 0.92); c.beginPath();
      for (const side of [0, 1]) { const X = side ? W : 0, d = side ? -1 : 1; c.moveTo(X, 0); for (let i = 0; i <= n; i++) c.lineTo(X + d * deep * m * (0.35 + ((i * 7 + side * 3) % 11) / 11 * (i % 2 ? 1 : 0.4)), (H * i) / n); c.lineTo(X, H); c.closePath(); }
      c.fill();
    }
    c.globalAlpha = 1;
  }

  function pop(e, s, hot) {
    const ahead = e.f.z - s.z, p = place(e.f.x, ahead, 1.3);
    band(1.25 + hot * 0.7, DOSE, { x: e.f.x, z: s.run + ahead, y: 1.3, life: 0.34 + hot * 0.12 });
    if (hot > 0.35) band(1.9 + hot * 0.9, SUNNY, { x: e.f.x, z: s.run + ahead, y: 1.3, life: 0.44, wait: 0.05, thick: 0.09 });
    burst(p.x, p.y, [TEAL, '#fff', GOLD], 9 + Math.round(hot * 9), clamp(p.k / 45, 0.35, 1));
    if (floats.length > 5) return;
    float(`+$${e.amount}`, p.x, p.y - 1.5 * p.k, { size: clamp(p.k * 0.62, 21, 36) * (1 + hot * 0.25), colour: GOLD });
    if (e.early) { if (!floats.some((f) => f.early)) { float('Long throw!', p.x, p.y - 2.2 * p.k, { size: 19, colour: TEAL }); floats.at(-1).early = true; } }
    else if (Math.random() < 0.22) float(curedLine(e.f.type), p.x, p.y - 2.3 * p.k, { size: 17, life: 1.9 });
  }
  /** `hush` is for the menus, where someone runs in the background. */
  function react(e, s, { hush = false } = {}) {
    quiet = hush;
    const span = Math.min(W, H), h = hand(s), me = place(s.x, 0, s.y + 1);
    switch (e.type) {
      case 'turn': front = e.view === 'front'; cut = 1; flash = 0; aim(); stale = true; floats.length = bits.length = tosses.length = bands.length = cracks.length = puffs.length = 0; later.length = 0; queue.clear(); wave = null; reel = 0; blow = null; break;
      case 'toss': throwing = 1; tosses.push({ what: e.what, bird: e.bird, x: h.x, y: h.y, to: e.bird ? null : s.bites.at(-1)?.to, t: 0, secs: s.bites.at(-1)?.secs ?? 0.3 }); break;
      case 'cure': {
        if (e.tier) { bill(`${e.streak} in a row`, 46 + Math.min(4, e.tier) * 6, e.tier > 2 ? DOSE : SUNNY); hit(0.5, me); }
        if (front) break; // it landed behind the camera
        const hot = Math.min(1, (e.streak ?? 0) / 20), ahead = e.f.z - s.z;
        if (wave && wave.age < 0.05) { queue.set(e.f.id, clock + arrives(ahead)); soon(arrives(ahead), () => { queue.delete(e.f.id); pop(e, s, 0.5); }); break; }
        pop(e, s, hot); hit(0.17 + hot * 0.12, place(e.f.x, ahead, 1.3));
        break;
      }
      case 'lot': band(150, SUNNY, { at: h, life: 0.5, thick: 0.1 }); burst(h.x, h.y - 30, [GOLD, CREAM], 14, 0.9); hit(0.34, h); break;
      case 'filling': burst(me.x, me.y - 20, [CREAM, GOLD], 4, 0.6); break;
      case 'extra': float(`+$${e.amount}`, me.x, me.y - 90, { size: 22, colour: GOLD }); break;
      case 'near': float(`Close! +$${e.amount}`, me.x, me.y - 104, { size: 25, colour: GOLD }); break;
      case 'fed': {
        const m = mouth(), top = Math.max(H * 0.36, m.y + 60);
        band(span * 0.36, DOSE, { at: m, life: 0.55, thick: 0.1 }); band(span * 0.5, SUNNY, { at: m, life: 0.65, wait: 0.09, thick: 0.08 });
        burst(m.x, m.y, [TEAL, '#fff', GOLD], 30, 1.5); float(`Down the hatch! +$${e.amount}`, W / 2, top, { size: 27, colour: GOLD, life: 1.2 });
        hit(0.75, m, { still: true }); reel = Math.max(reel, 0.7);
        if (s.face) s.face.fedAt = s.face.t;
        break;
      }
      case 'hurt':
        wound = 1; hit(0.62, h, { quiet: true }); burst(h.x, h.y, [CREAM, '#e9b368'], 14);
        for (const what of e.gone) falling.push({ what, x: h.x, y: h.y, vx: (Math.random() - 0.5) * 380, vy: -330 - Math.random() * 160, r: 0, age: 0 });
        break;
      case 'wrapped': burst(h.x, h.y, [CREAM, '#fff'], 18); hit(0.4, me); float('Greaseproof!', me.x, me.y - 100, { size: 26 }); break;
      case 'peck': {
        blow = { x: e.x, t: 0, gate: e.gate ? s.strike?.gate : null, z: s.z };
        const ahead = e.gate ? s.strike.gate.z - s.z : 0, p = place(e.x, ahead);
        crack(e.x, s.run + (front ? -ahead : ahead), e.gate ? 1.6 : 2.1); dust(p.x, p.y, clamp(p.k * 1.9, 34, 120), 9);
        burst(p.x, p.y, ['#c96a3c', '#8a4a2c', '#f2c890'], 16, 1.5, { ink: true, long: 0.75, fall: 900 });
        hit(0.8, p, { still: true });
        break;
      }
      case 'smash': {
        const gate = s.strike?.gate, p = place(e.x ?? panelX(s, gate?.timber ?? 1), gate ? gate.z - s.z : 6, 1.3);
        bill('Smashed it!', 62); band(4.4 * p.k, SUNNY, { at: p, life: 0.5, thick: 0.1 });
        burst(p.x, p.y, ['#a5612f', '#d08a48', '#7a4220'], 20, clamp(p.k / 22, 0.9, 2.2), { ink: true, long: 0.24, size: clamp(p.k * 0.5, 9, 26), grow: 1.6, life: 0.95 });
        dust(p.x, p.y + p.k, clamp(p.k * 2.6, 60, 170), 8); hit(1, p, { still: true });
        break;
      }
      case 'clonk': float('Clonk. Stone.', W / 2, H * 0.4, { size: 30 }); hit(0.55, null, { still: true }); break;
      case 'move': if (e.move === 'roar') soon(0.45, () => { const m = mouth(); for (let i = 0; i < 4; i++) band(span * 0.85, [ORANGE, GOLD, CREAM], { at: m, life: 0.9, wait: i * 0.2, thick: 0.022 }); hit(0.62, m); }); break;
      case 'stomp': {
        const p = place(0, -24);
        crack(-1.6, s.run - 12, 4); dust(W * 0.5, p.y + 6, Math.min(W, H) * 0.3, 14, 1.5);
        burst(W * 0.5, p.y + 20, ['#c96a3c', '#8a4a2c', '#f2c890'], 22, 1.9, { ink: true, long: 0.75, fall: 900, life: 0.9 });
        hit(0.95, p, { still: true });
        break;
      }
      case 'sweep': { const side = s.face?.side ?? 1; for (let i = 0; i < 3; i++) burst(W / 2 + side * W * (0.3 - i * 0.3), place(0, 0).y - H * 0.12, ['#fff6e2', '#e6d3b4', INK], 5, 0.8, { feather: true, fall: 110, life: 1.1, turn: 3 }); hit(0.5, null, { quiet: true }); break; }
      case 'land': { const p = place(s.x, 0); burst(p.x, p.y, ['#e9a06a'], 5, 0.5); break; }
      case 'decoy': cut = 0; lunch = { t: 0, x: h.x, y: h.y }; band(5.5, SUNNY, { z: s.run + (front ? -1 : 1), life: 0.65, flat: 0.3, thick: 0.1 }); if (!hush) flash = impact.flash(0.45); hit(0.8, h, { still: true }); break;
      case 'legend':
        wave = { age: 0 }; if (!hush) flash = impact.flash(0.8);
        burst(me.x, me.y, [TEAL, '#c9fff4', CREAM, GOLD], 46, 2.1, { life: 1 }); band(4, DOSE, { z: s.run, life: 0.6, flat: 0.3 });
        if (front) soon(arrives(40), () => { const m = mouth(); reel = 1.6; band(span * 0.6, DOSE, { at: m, life: 0.7 }); band(span * 0.85, [GOLD, CREAM, TEAL], { at: m, life: 0.85, wait: 0.12, thick: 0.08 }); burst(m.x, m.y, [TEAL, '#c9fff4', CREAM], 40, 2); hit(0.9, m, { still: true }); if (!quiet) sound.play('epic-boss'); });
        else soon(WAVE, () => hit(0.7, { x: W / 2, y: horizon }));
        break;
      case 'won': for (let i = 0; i < 3; i++) band(span * (0.5 + i * 0.2), i % 2 ? DOSE : SUNNY, { at: h, life: 0.9, wait: i * 0.14, thick: 0.09 }); burst(h.x, h.y, [TEAL, GOLD, CREAM, '#e9327f'], 50, 2, { life: 1.3, fall: 380 }); hit(0.85, h); if (!hush) impact.slow(s.scene.finale ? 1.1 : 0.6, 0.35); break;
      case 'lost': wound = 1.6; hit(1, h, { quiet: true }); if (!hush) impact.slow(0.9, 0.3); break;
    }
  }

  // ---- A frame ----------------------------------------------------------------------------------------------
  let paper = null;
  function draw(s, dt, { menu = false } = {}) {
    if (!W || !H) { resize(); if (!W) return; }
    if (front !== (s.view === 'front')) { front = !front; aim(); stale = true; }
    clock += dt;
    const night = !!s.scene.night, boards = s.scene.place === 'boardwalk';
    if (stale || paper !== `${night}${boards}`) { paper = `${night}${boards}`; paint(night, boards); }
    const fade = (v, r) => Math.max(0, v - dt * r);
    flash = fade(flash, 2.4); cut = fade(cut, 5.5); reel = fade(reel, 0.9); throwing = fade(throwing, 5);
    if (s.phase === 'run') { stride += dt * (6.5 + s.v * 0.62); birdRun += dt * 6.4; }
    eye += (s.x * 0.62 - eye) * Math.min(1, dt * 7); turn = feel.calm ? 0 : bend(s.run) * (front ? -1 : 1);
    if (later.length) { for (const l of later) if (l.at <= clock) { l.done = true; l.f(); } prune(later, (l) => !l.done); }
    aimed = !front && s.layers > 0 ? target(s) : null;

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    impact.camera(c, W, H, 1.1);
    const sw = sky.width / dpr, pan = feel.calm ? 0 : clamp(turn * 26000 * 0.4 - eye * 6, -(sw - W) / 2, (sw - W) / 2);
    c.fillStyle = '#7a1420'; c.fillRect(-20, -20, W + 40, H + 40);
    c.drawImage(sky, W / 2 - sw / 2 + pan, 0, sw, sky.height / dpr);
    drawGround(s);
    drawCracks(s, dt);
    if (wave) drawWave(s, dt);
    drawBands(s, dt, true);

    const list = [];
    scenery(s, list);
    if (!front) {
      for (const t of s.things) {
        const ahead = t.z - s.z, d = back + ahead;
        if (d < 1.1 || d > FAR) continue;
        list.push({ d, f: () => drawThing(s, t, ahead) });
      }
      if (Number.isFinite(s.end) && s.end - s.z < FAR - back && s.end - s.z > -4) list.push({ d: back + s.end - s.z, f: () => { const o = art.prop('exit'), p = place(0, s.end - s.z), w = o.wide * p.k * (s.half / 3); c.drawImage(o.img, p.x - w / 2, p.y - o.tall * p.k, w, o.tall * p.k); } });
      const k = s.strike;
      if (k && !k.landed) { const ahead = k.gate ? k.gate.z - s.z : 0.05; list.push({ d: back + ahead + (k.gate ? -0.4 : 0.1), f: () => { overhead(k.x, k.t / RULES.stalk); shadowMark(k.x, ahead - (k.gate ? 0.9 : 0), k.t / RULES.stalk, k.locked); } }); if (k.locked && k.t > RULES.stalk + RULES.lock - 0.16) list.push({ d: back + ahead - 0.2, f: () => beak((k.t - RULES.stalk - RULES.lock + 0.16) / 0.16, k.x, ahead) }); }
      if (blow) { blow.t += dt; const ahead = blow.gate ? blow.gate.z - s.z : 0; if (blow.t < 0.42) list.push({ d: back + ahead - 0.25, f: () => beak(blow.t < 0.14 ? 1 : 1 - (blow.t - 0.14) / 0.28, blow.x, ahead) }); else blow = null; }
      if (wave) list.push({ d: back + waveAt(wave.age / WAVE), f: drawArch });
      list.push({ d: back + 0.01, f: () => drawDust(dt) }, { d: back, f: () => drawHero(s, dt) });
      list.sort((a, b) => b.d - a.d).forEach((o) => o.f());
    } else {
      const her = list.filter((o) => o.d > back + 9), near = list.filter((o) => o.d <= back + 9);
      her.sort((a, b) => b.d - a.d).forEach((o) => o.f());
      if (s.decoy <= 0) drawBird(s);
      near.sort((a, b) => b.d - a.d).filter((o) => o.d > back).forEach((o) => o.f());
      if (wave) drawArch();
      drawDust(dt); // behind him, so it can't hide what is coming
      attack(s, true);
      for (const d of s.face?.drops ?? []) if (!d.done) { const q = clamp(d.t / d.secs), p = place(d.x, 0, (1 - q * q) * 9 + 0.9), floor = place(d.x, 0); c.lineWidth = 3; c.strokeStyle = 'rgba(255,240,190,.8)'; c.beginPath(); c.ellipse(floor.x, floor.y, 0.6 * floor.k, 0.2 * floor.k, 0, 0, 7); c.stroke(); floating(d.what, p, floor); }
      drawHero(s, dt);
      attack(s, false);
      near.filter((o) => o.d <= back).forEach((o) => o.f());
    }
    drawBands(s, dt, false);
    drawBits(s, dt);
    c.restore();
    if (!feel.calm) drawPetals(dt, s);
    if (night) { c.fillStyle = 'rgba(40,20,110,.17)'; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
    drawWound(dt); drawBill(dt);
    // A cut in the film: a black frame, or a soft dip when calm
    if (feel.calm ? cut > 0 : cut > 0.55) { c.globalAlpha = feel.calm ? cut * 0.8 : 1; c.fillStyle = INK; c.fillRect(0, 0, W, H); c.globalAlpha = 1; if (!feel.calm) { c.fillStyle = CREAM; c.fillRect(W * 0.31, 0, 2, H); c.fillRect(W * 0.72, 0, 1, H); } }
    if (flash && !feel.calm) { c.fillStyle = `rgba(255,232,190,${flash * 0.7})`; c.fillRect(0, 0, W, H); }
    if (menu) { c.fillStyle = 'rgba(40,6,16,.35)'; c.fillRect(0, 0, W, H); }
  }
  function drawBits(s, dt) {
    for (const t of tosses) {
      t.t += dt; const q = clamp(t.t / t.secs), f = t.bird ? null : s.things.find((z) => z.id === t.to); const to = t.bird ? mouth() : f ? place(f.x, f.z - s.z, 1.5) : t.last ?? { x: t.x, y: H * 0.3 }; t.last = to;
      const x = mix(t.x, to.x, q), y = mix(t.y, to.y, q) - Math.sin(q * Math.PI) * 60, k = t.bird ? 1.6 : mix(2, clamp((to.k ?? 40) / 26, 0.5, 2), q);
      const g = c.createRadialGradient(x, y, 2, x, y, 24 * k); g.addColorStop(0, 'rgba(94,255,226,.9)'); g.addColorStop(1, 'rgba(94,255,226,0)'); c.fillStyle = g; c.fillRect(x - 50, y - 50, 100, 100);
      c.save(); c.translate(x, y); c.rotate(q * 9); art.filling(c, t.what, 13 * k, true); c.restore();
    }
    for (let i = tosses.length; i--;) if (tosses[i].t >= tosses[i].secs) tosses.splice(i, 1);
    if (lunch) { lunch.t += dt; const q = lunch.t / 0.9; if (q > 1) lunch = null; else { const x = mix(lunch.x, W * 1.1, q), y = lunch.y - Math.sin(q * Math.PI) * H * 0.22; c.save(); c.translate(x, y); c.rotate(q * 8); c.scale(3, 3); art.sandwich(c, ['lettuce', 'egg', 'tomato'], 20); c.restore(); } }
    for (const f of falling) { f.age += dt; f.vy += 1100 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 8; c.save(); c.translate(f.x, f.y); c.rotate(f.r); art.filling(c, f.what, 30, true); c.restore(); }
    for (let i = falling.length; i--;) if (falling[i].age > 1.4) falling.splice(i, 1);
    for (const b of bits) {
      b.age += dt; b.vy += b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.feather) { b.vx *= 1 - 2 * dt; b.vy *= 1 - 2.5 * dt; }
      const q = b.age / b.life, w = (b.size ?? b.r) * (1 + (b.grow ?? 0) * q), h = w * b.long;
      c.globalAlpha = clamp((1 - q) * 2.4); c.fillStyle = b.colour; c.save(); c.translate(b.x, b.y); c.rotate(b.spin + b.age * b.turn);
      if (b.feather) { c.beginPath(); c.ellipse(0, 0, w * 1.9, w * 0.5, 0, 0, 7); c.fill(); }
      else { if (b.ink) { c.fillStyle = INK; c.fillRect(-w - 1.5, -h - 1.5, w * 2 + 3, h * 2 + 3); c.fillStyle = b.colour; } c.fillRect(-w, -h, w * 2, h * 2); }
      c.restore();
    }
    c.globalAlpha = 1;
    prune(bits, (b) => b.age < b.life);
  }
  const prune = (list, keep) => { for (let i = list.length; i--;) if (!keep(list[i])) list.splice(i, 1); };
  function drawFloats(dt) {
    for (const f of floats) { f.age += dt; const q = f.age / f.life; c.globalAlpha = clamp((1 - q) * 4); const pop = f.age < 0.12 && !feel.calm ? 0.6 + (f.age / 0.12) * 0.5 : 1; c.save(); c.translate(f.x, f.y - q * 34); c.scale(pop, pop); c.rotate(-0.04); say(f.text, 0, 0, f.size, f.colour); c.restore(); }
    c.globalAlpha = 1;
    for (let i = floats.length; i--;) if (floats[i].age > floats[i].life) floats.splice(i, 1);
  }
  function drawPetals(dt, s) {
    const img = art.art.petal; if (!img) return;
    for (const p of petals) {
      const speed = s.phase === 'run' ? 1 : 0.3;
      p.y += p.v * dt * 3.2 * speed; p.x += (p.x - 0.5) * dt * (front ? -0.35 : 0.55) * speed + Math.sin(clock + p.r) * dt * 0.03; p.r += dt * 1.6;
      if (p.y > 1.05 || p.x < -0.1 || p.x > 1.1) { p.y = 0.1 + Math.random() * 0.3; p.x = 0.2 + Math.random() * 0.6; }
      const k = 0.2 + p.y * 0.36; c.save(); c.translate(p.x * W, p.y * H); c.rotate(p.r); c.scale(k, k * Math.abs(Math.cos(p.r * 0.8)) + 0.1); c.drawImage(img, -34, -19); c.restore();
    }
  }
  function reset(s) { floats.length = bits.length = falling.length = tosses.length = 0; bands.length = cracks.length = puffs.length = later.length = 0; queue.clear(); blow = lunch = title = wave = null; front = s.view === 'front'; eye = s.x; lastX = s.x; sway = swayV = flash = wound = reel = 0; cut = 1; aim(); stale = true; }

  resize();
  return {
    resize, draw, react, reset, float,
    /** Fewer pixels, for a phone that can't keep up. */
    lighten() { if (dpr > 1.2) { finest = dpr * 0.75; resize(); } },
    setLook: art.setLook,
    get ready() { return art.ready; },
    /** Metres across the path for each pixel dragged. */
    get reach() { return back / lens; },
    /** The spot across the path that this part of the screen points to. The camera
     *  goes 0.62 of the way with him, so allow for that. */
    under: (px) => ((px - W / 2) * back) / lens / 0.38,
    /** Him and the sandwich on a canvas of their own, for the screens. */
    portrait(canvasTo, stack) { const k = canvasTo.getContext('2d'); k.clearRect(0, 0, canvasTo.width, canvasTo.height); k.save(); k.translate(canvasTo.width / 2, canvasTo.height * 0.97); const z = canvasTo.height / 172; k.scale(z, z); art.hero(k, { stride: 0.5, stack }); k.restore(); },
  };
}
