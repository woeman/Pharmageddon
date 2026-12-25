// Draws Take Two and Fling on a canvas. The rules never need this file.
import { ZOMBIES } from '../../shared/zombies.js';
import { drawFolk, drawHero } from '../../shared/sprites.js';
import { feel, impact } from '../../shared/epic.js';
import { RULES, MEDICINES, MATERIALS } from './config.js';
import { HULL, flightPath, folkSize, maxSpeed, swell } from './sim.js';

// A 1950s travel poster: coral, cream, turquoise and navy.
const INK = '#14284b', CREAM = '#ffeccb', CORAL = '#f4553a', SEA = '#168f93', MIST = '#7df3e6', MUSTARD = '#ffc23a';
// Flat inks for the big shapes, from the back of the print to the front
const FOAMY = [INK, '#2fd0c0', '#f2fffd'], GLUG = [INK, '#4f9e3a', '#d9ff9a'], GOLD = [INK, MUSTARD, '#fff8e2'];
const FONT = '"Bangers", "Impact", sans-serif';
const LEDGE = 7.75;                       // where his shoes go
const JETTY = 2.95;                       // where cured customers climb out
const STAGE = { w: 10, up: 12.9, down: 2.6 }; // metres that must always be in view
const HULLS = [[CORAL, CREAM], ['#168f93', CREAM], ['#1f4a7a', '#ffc23a'], ['#e79a2b', CREAM]];
const PRAISE = { 2: 'REPEAT SCRIPT!', 3: 'BULK BILLED!', 4: 'HERD IMMUNITY!' };
const OBJECTIONS = ['OBJECTION!', 'SECONDED!', 'NOT IN THE BY-LAWS!', 'POINT OF ORDER!', 'ALL IN FAVOUR?'];
const BONKS = ['oof', 'braaains?', 'rude', 'my avo!'];

const art = {};
export function loadFlingArt() {
  for (const name of ['river', 'cliff', 'crate', 'drum', 'keg', 'cooler', 'ring', ...Object.keys(MEDICINES)]) {
    const img = new Image();
    img.onload = () => { art[name] = img; loadFlingArt.onload?.(name); };
    img.src = medicineArt(name);
  }
}
export const medicineArt = (name) => new URL(`../../../assets/fling/${name}.webp`, import.meta.url).href;

export function createView(canvas) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, S = 1, ox = 0, oy = 0, dpr = 1, backdrop = null;
  let clock = 0, swung = 0, flash = 0, gloom = 0, wave = null, ribbon = null, lastFlight = [], flight = [], hint = 0;
  const floats = [], bits = [], swimmers = [], flyers = [], rings = [], blooms = [], spouts = [], suns = [], hits = new Map();
  const petals = Array.from({ length: 14 }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.05, r: Math.random() * 6 }));

  const X = (x) => ox + x * S, Y = (y) => oy - y * S;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    S = Math.min(W / STAGE.w, H / (STAGE.up + STAGE.down));
    ox = Math.min((W - STAGE.w * S) / 2, 6.5 * S);
    oy = H - STAGE.down * S - (H - (STAGE.up + STAGE.down) * S) * 0.34;
    paintBackdrop();
  }
  loadFlingArt.onload = (name) => { if (name === 'river' || name === 'cliff') resize(); };

  /** Sky, city, river and cliff. Painted once per resize. */
  function paintBackdrop() {
    backdrop = document.createElement('canvas');
    backdrop.width = canvas.width; backdrop.height = canvas.height;
    const b = backdrop.getContext('2d');
    b.scale(dpr, dpr);
    b.imageSmoothingQuality = 'high';
    b.fillStyle = CORAL; b.fillRect(0, 0, W, H);
    if (art.river) {
      // The far bank is 637 pixels down the painting; the sun is 1057 across.
      const k = Math.max(S / 62, W / 1536, (H - Y(1.5)) / 387, (Y(1.5) / 637) * 0.8), top = Y(1.5) - 637 * k;
      const left = Math.max(W - 1536 * k, Math.min(0, X(6.6) - 1057 * k));
      b.drawImage(art.river, left, top, 1536 * k, 1024 * k);
      if (top > -1) {
        // Tall phones see more sky: the same clouds, upside down
        b.save(); b.translate(0, top + 1); b.scale(1, -1);
        b.drawImage(art.river, 0, 0, 1536, 500, left, 0, 1536 * k, 500 * k); b.restore();
      }
    }
    if (art.cliff) {
      // The ledge is 70 pixels down the painting and its lip is 650 across.
      const k = S / 106, left = X(2.4) - 650 * k, top = Y(LEDGE) - 74 * k, wide = art.cliff.width * k, tall = art.cliff.height * k;
      b.drawImage(art.cliff, left, top, wide, tall);
      if (left > 0) { // wide screens see further inland: the same rock, mirrored
        b.save(); b.translate(left + 1, 0); b.scale(-1, 1);
        b.beginPath(); b.rect(0, 0, 600 * k, H); b.clip();
        b.drawImage(art.cliff, 0, top, wide, tall); b.restore();
      }
    }
  }

  // ---- Reactions --------------------------------------------------------
  function float(text, x, y, { colour = '#fff', size = 24, life = 0.9 } = {}) {
    c.font = `${size}px ${FONT}`;
    const half = Math.min(W / 2, c.measureText(text).width / 2 + 8);
    // Keep words off each other when several land at once.
    let at = y;
    for (const f of floats) if (f.age < 0.35 && Math.abs(f.y - at) < size && Math.abs(f.x - x) < half * 2) at = f.y - size * 1.05;
    floats.push({ text, x: Math.max(half, Math.min(W - half, x)), y: Math.max(H * 0.12, at), colour, size, life, age: 0 });
  }
  function burst(x, y, colours, n, power = 1) {
    n = Math.min(feel.calm ? Math.ceil(n / 3) : n, 200 - bits.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (1.5 + Math.random() * 4.5) * power * S;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.4 * S, r: (0.06 + Math.random() * 0.1) * S, colour: colours[i % colours.length], age: 0, spin: Math.random() * 6 });
    }
  }
  /** A cloud of foam, cut from flat paper, that opens into a ring and is gone. */
  function bloom(x, y, size, inks = FOAMY, { life = 0.55, wait = 0 } = {}) { if (blooms.length < 16) blooms.push({ x, y, r: size * S, inks, life, age: -wait, lobes: 9 + Math.round(size * 2), turn: Math.random() * 6 }); }
  /** A column of foam. `x`, `y` and `tall` are in metres. */
  function spout(x, y, tall, inks = FOAMY, wait = 0) { if (spouts.length < 10) spouts.push({ x, y, tall, inks, age: -wait }); }
  /** The words on a strip of card that slides across the sky. */
  function announce(text, { size = 44, paper = CORAL, colour = CREAM, sad = false } = {}) { ribbon = { text, size, paper, colour, sad, age: 0 }; }
  const spray = (x, power) => burst(X(x), Y(0), [CREAM, '#ff8a6b', '#35b5b2', '#fff'], 12, power);

  function react(e, s) {
    const x = e.x === undefined ? 0 : X(e.x), y = e.y === undefined ? Y(0) : Y(e.y);
    const top = e.who ? y - e.who.h * 0.6 * S : y;
    switch (e.type) {
      case 'launch':
        swung = 1; flight = []; hint = 0;
        burst(X(RULES.launch.x), Y(RULES.launch.y), ['#ffd23c', '#fff3b0'], 8, 0.7);
        impact.hit(0.2, { at: { x: X(RULES.launch.x), y: Y(RULES.launch.y) } });
        break;
      case 'plop': case 'splash': spray(e.x, 0.8); break;
      case 'fizz':
        rings.push({ x, y, age: 0, size: MEDICINES[e.med].foam / 30 });
        if (e.wet) { spray(e.x, 1.4); spout(e.x, 0, 1.1 + MEDICINES[e.med].foam / 28); }
        impact.hit(0.2 + MEDICINES[e.med].foam / 260, { at: { x, y } });
        break;
      case 'keg':
        impact.hit(0.8, { at: { x, y } });
        rings.push({ x, y, age: 0, size: 1.6 });
        bloom(x, y, 1.5, GLUG, { life: 0.6 }); spout(e.x, e.y - 0.4, 4.4, GLUG);
        burst(x, y, ['#4f9e3a', '#b6ff5c', INK, '#ffd23c'], 26, 1.4);
        float('GLUG!', x, y - S * 2.2, { colour: '#b6ff5c', size: 40 });
        break;
      case 'dose': case 'thud':
        if (e.who) hits.set(e.who.id, 1);
        if (e.who && ZOMBIES[e.who.z.type].boss && !floats.some((f) => OBJECTIONS.includes(f.text))) float(OBJECTIONS[Math.floor(Math.random() * OBJECTIONS.length)], x, top - 20, { size: 22, life: 1.2 });
        break;
      case 'bonk': if (Math.random() < 0.5) float(BONKS[Math.floor(Math.random() * BONKS.length)], x, top, { size: 17, colour: '#e6ffd0' }); break;
      case 'cure':
        cured(e, x, y);
        float('CURED!', x, top, { colour: '#b6ff5c', size: 24 });
        swimmers.push({ from: { x: e.x, y: e.y }, x: e.x, y: e.y, who: e.who, amount: e.amount, age: 0, spin: e.angle });
        break;
      case 'internJoins':
        burst(x, y, ['#ff8fc0', '#fff', '#ff3d7f'], 18);
        bloom(x, y, 1.3, [INK, '#ff8fc0', '#fff']); impact.hit(0.4, { at: { x, y } });
        if (e.last) impact.slow(0.7, 0.35);
        float('INTERN RESCUED!', x, top, { colour: '#ff9ccb', size: 28, life: 1.5 });
        swimmers.push({ from: { x: e.x, y: e.y }, x: e.x, y: e.y, who: e.who, amount: 0, age: 0, spin: e.angle });
        break;
      case 'shoo':
        float('SHOO!', x, top, { size: 22 });
        burst(x, y, ['#fffaf0', '#cfdc9c', '#2a2030'], 8, 0.7);
        flyers.push({ x, y, age: 0, who: e.who });
        break;
      case 'break': {
        const colours = e.what === 'glass' ? ['#d8fffa', '#fff', '#7fe0dc'] : e.what === 'cooler' ? ['#1f9e94', '#fff6e6'] : ['#8a5a2e', '#c98a4a', '#5e3a1c'];
        burst(x, y, colours, 10 + Math.round(e.w * e.h * 8), 0.9);
        impact.hit(0.3, { at: { x, y } });
        break;
      }
      case 'dissolve': burst(x, y, ['#ff8fc0', '#fff'], 6, 0.5); break;
      case 'legend':
        flash = impact.flash(0.7); wave = { age: 0 };
        suns.push({ x: X(6.6), y: Y(1.4), r: 9 * S, age: 0, life: 1.3 });
        for (const f of s.folk) if (!ZOMBIES[f.z.type].steals) dousing(f.body.getPosition());
        break;
      case 'lost':
        gloom = 0.01; impact.hit(0.55, { still: false });
        announce('OUT OF TABLETS', { size: 40, paper: INK, sad: true });
        break;
    }
    if (wave?.age === 0 && e.type === 'cure') dousing(e);
  }
  /** The wave gets to somebody, and foam goes up over them. */
  function dousing({ x, y }) {
    const wait = Math.max(0, (x + 1) / 11) * 0.62;
    spout(x, 0, 3.4 + (x % 1) * 1.4, FOAMY, wait);
    bloom(X(x), Y(y), 1.1, FOAMY, { life: 0.7, wait });
  }
  /** A cure lands harder the more of them come from one fling. */
  function cured(e, x, y) {
    const boss = ZOMBIES[e.who.z.type].boss, hot = Math.min(1, (e.inOne - 1) / 4);
    bloom(x, y, boss ? 2.6 : 0.95 + hot * 0.5, boss || hot >= 0.5 ? GOLD : FOAMY, { life: boss ? 0.9 : 0.5 });
    burst(x, y, ['#b6ff5c', '#fff', '#2fd0c0', '#ffe45c'], boss ? 44 : 10 + Math.round(hot * 12), boss ? 1.7 : 1 + hot * 0.4);
    impact.hit(boss ? 1 : e.tier || e.last ? 0.6 : 0.2 + hot * 0.2, { at: { x, y } });
    if (boss) { suns.push({ x, y, r: 6 * S, age: 0, life: 1.1 }); impact.slow(0.9, 0.25); flash = impact.flash(0.5); }
    else if (e.last) impact.slow(0.7, 0.35);
    if (e.tier) announce(`${e.combo} IN A ROW!`, { size: 48 + e.tier * 4, paper: MUSTARD, colour: INK });
    else if (boss) announce('MOTION CARRIED!', { size: 54, paper: MUSTARD, colour: INK });
    else if (e.inOne > 1) announce(PRAISE[e.inOne] ?? 'PHARMAGEDDON!', { size: 40 + e.inOne * 4 });
    else if (e.last) announce('ALL HANDS CURED!', { size: 44, paper: SEA });
  }

  // ---- Frame ------------------------------------------------------------
  /** `aim` is the pending launch, { vx, vy }, or null. */
  function draw(s, dt, { aim = null, teach = false, idle = false } = {}) {
    clock += dt;
    const fade = (v, rate) => Math.max(0, v - dt * rate);
    flash = fade(flash, 2.4); swung = fade(swung, 1.7);
    if (gloom) gloom = Math.min(1, gloom + dt * 2.2);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!backdrop) return;
    if (idle) { c.drawImage(backdrop, 0, 0, W, H); drawPetals(dt); return; }
    c.save();
    impact.camera(c, W, H);
    c.drawImage(backdrop, 0, 0, W, H);
    drawSuns(dt);
    if (wave) drawWave(dt);
    drawJetty();
    drawSpouts(dt);
    s.boats.forEach((b, i) => drawBoat(b, HULLS[(s.level.id.length + i) % HULLS.length]));
    for (const t of s.things) drawThing(t);
    for (const f of s.folk) drawPatient(f);
    for (const [id, v] of hits) v - dt * 7 > 0 ? hits.set(id, v - dt * 7) : hits.delete(id);
    drawBlooms(dt);
    drawSwimmers(dt);
    drawFoam(s);
    drawWater(s);
    drawFlyers(dt);
    drawTablet(s);
    drawHeroAndTee(s, aim);
    if (aim) drawAim(s, aim);
    else if (teach) drawHint(dt);
    drawRings(dt);
    drawBits(dt);
    c.restore();
    drawPetals(dt);
    if (gloom) drawGloom();
    if (ribbon) drawRibbon(dt);
    if (flash && !feel.calm) { c.fillStyle = `rgba(255,244,214,${flash})`; c.fillRect(0, 0, W, H); }
    drawFloats(dt);
  }

  /** Run `paint` in a body's own space: metres, y down, origin at its middle. */
  function inBody(body, paint) {
    const p = body.getPosition();
    c.save();
    c.translate(X(p.x), Y(p.y)); c.rotate(-body.getAngle()); c.scale(S, S);
    c.strokeStyle = INK; c.lineWidth = 0.075; c.lineJoin = 'round';
    paint();
    c.restore();
  }

  function drawBoat(boat, [paintwork, trim]) {
    inBody(boat.body, () => {
      const h = boat.w / 2, k = h - 0.35, y = HULL / 2;
      c.beginPath(); c.moveTo(-h, -y); c.lineTo(h, -y); c.lineTo(k, y); c.lineTo(-k, y); c.closePath();
      c.fillStyle = paintwork; c.fill();
      c.save(); c.clip();
      c.fillStyle = 'rgba(20,40,75,.28)'; c.fillRect(-h, y - 0.42, boat.w, 0.5);
      c.fillStyle = 'rgba(255,190,90,.5)'; c.fillRect(h - 0.4, -y, 0.4, HULL);
      c.fillStyle = trim; c.fillRect(-h, -y, boat.w, 0.17);
      c.restore();
      c.stroke();
      c.beginPath(); c.moveTo(-h, -y + 0.17); c.lineTo(h, -y + 0.17); c.lineWidth = 0.05; c.stroke();
      c.scale(0.01, 0.01); // text sizes below 1 don't draw reliably
      let size = 32;
      c.font = `${size}px ${FONT}`;
      size = Math.min(size, (size * (boat.w * 100 - 90)) / c.measureText(boat.name).width);
      c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 6; c.strokeText(boat.name, 0, -29); c.fillStyle = trim; c.fillText(boat.name, 0, -29);
    });
  }

  function drawThing(t) {
    inBody(t.body, () => {
      const { w, h, what } = t, x = -w / 2, y = -h / 2, img = art[what];
      if (img) {
        // The keg's tap sticks out above the part that things bump into.
        const tall = what === 'keg' ? h * 1.24 : h;
        c.drawImage(img, x - 0.02, h / 2 - tall, w + 0.04, tall + 0.02);
        if (t.fuse !== null) { c.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 60); c.fillStyle = '#b6ff5c'; c.fillRect(x, y, w, h); c.globalAlpha = 1; }
      } else {
        const along = w > h, long = along ? w : h, thin = along ? h : w;
        if (!along) c.rotate(Math.PI / 2);
        c.beginPath(); c.rect(-long / 2, -thin / 2, long, thin);
        c.fillStyle = { timber: '#b8763a', glass: 'rgba(190,255,248,.42)', tin: '#c3d0d8', steel: '#3f6791' }[what] ?? '#b8763a';
        c.fill();
        c.save(); c.clip();
        if (what === 'timber') {
          c.fillStyle = '#dd9a52'; c.fillRect(-long / 2, -thin / 2, long, thin * 0.3);
          c.strokeStyle = '#7d4a20'; c.lineWidth = 0.025;
          for (let i = -long / 2 + 0.2; i < long / 2; i += 0.55) { c.beginPath(); c.moveTo(i, thin * 0.1); c.lineTo(i + 0.32, thin * 0.14); c.stroke(); }
        } else if (what === 'glass') {
          c.fillStyle = 'rgba(255,255,255,.65)'; c.fillRect(-long / 2, -thin / 2, long, thin * 0.28);
        } else {
          c.fillStyle = what === 'tin' ? '#8296ab' : '#294a70';
          for (let i = -long / 2 + 0.08; i < long / 2; i += 0.22) c.fillRect(i, -thin / 2, 0.09, thin);
        }
        c.restore();
        c.strokeStyle = INK; c.lineWidth = 0.06; c.stroke();
        c.beginPath(); c.rect(-long / 2, -thin / 2, long, thin); c.stroke();
        if (!along) c.rotate(-Math.PI / 2);
      }
      if (t.hp < t.maxHp * 0.65) { // cracks
        c.beginPath(); c.moveTo(x + w * 0.3, y); c.lineTo(x + w * 0.52, y + h * 0.4); c.lineTo(x + w * 0.36, y + h * 0.62); c.lineTo(x + w * 0.6, y + h);
        c.lineWidth = 0.05; c.stroke();
      }
    });
  }

  function folk(type, { w, h }, options, ring) {
    c.save();
    c.translate(0, h / 2);
    const k = h / (ZOMBIES[type].look.body === 'ibis' ? 104 : 108);
    c.scale(k, k);
    drawFolk(c, ZOMBIES[type].look, options);
    c.restore();
    if (ring && art.ring) { const wide = Math.max(0.95, w * 1.6); c.drawImage(art.ring, -wide / 2, -wide * 0.02, wide, wide * 0.38); }
  }

  function drawPatient(f) {
    const { z } = f, kind = ZOMBIES[z.type], p = f.body.getPosition();
    inBody(f.body, () => folk(z.type, f, { time: clock * (f.wet ? 1.6 : 0.55), phase: z.phase, skin: z.skin, hit: feel.calm ? 0 : hits.get(z.id) ?? 0 }, f.wet && !kind.steals));
    // Doses still needed
    if (kind.steals) return;
    const lean = Math.abs(Math.sin(f.body.getAngle()));
    const top = Y(p.y) - (f.h * (1 - lean) + f.w * lean) * 0.5 * S - 11, w = Math.max(24, f.w * S);
    c.fillStyle = INK; c.beginPath(); c.roundRect(X(p.x) - w / 2 - 2, top - 2, w + 4, 10, 4); c.fill();
    c.fillStyle = '#8fa3b8'; c.fillRect(X(p.x) - w / 2, top, w, 6);
    c.fillStyle = CORAL; c.fillRect(X(p.x) - w / 2, top, w * (z.doses / z.maxDoses), 6);
    c.fillStyle = INK;
    if (z.maxDoses <= 6) for (let i = 1; i < z.maxDoses; i++) c.fillRect(X(p.x) - w / 2 + (w * i) / z.maxDoses - 0.75, top, 1.5, 6);
  }

  /** Cured customers dive in, get a rubber ring and paddle over to pay. */
  function drawSwimmers(dt) {
    for (const w of swimmers) {
      w.age += dt;
      const { type, skin, phase } = w.who.z, size = folkSize(type);
      const leap = Math.min(1, w.age / 0.75), swimming = leap === 1;
      if (!swimming) {
        w.y = w.from.y + (0.25 - w.from.y) * leap + Math.sin(leap * Math.PI) * 1.6;
        w.x = w.from.x - leap * 0.5;
      } else {
        if (!w.wet) { w.wet = true; spray(w.x, 0.7); }
        w.x -= dt * 2.6;
        w.y = swell(w.x, clock) + 0.3;
      }
      c.save();
      c.translate(X(w.x), Y(w.y)); c.scale(S, S);
      c.rotate(swimming ? -0.12 : -w.spin * (1 - leap) - leap * 6.28);
      folk(type, size, { time: clock * 0.8, phase, skin, cured: true }, swimming);
      c.restore();
      if (w.x < JETTY) {
        w.done = true;
        if (w.amount) float(`+$${w.amount}`, X(JETTY) + 10, Y(1.6), { colour: '#ffe45c', size: 28 });
        api.onPaid?.(w);
      }
    }
    prune(swimmers, (w) => !w.done);
  }

  function drawJetty() {
    c.save(); c.translate(X(0), Y(0)); c.scale(S, S);
    c.strokeStyle = INK; c.lineWidth = 0.06; c.fillStyle = '#9a5f2e';
    for (const x of [2.45, 3.05]) { c.beginPath(); c.rect(x, -0.45, 0.14, 1.9); c.fill(); c.stroke(); }
    c.beginPath(); c.rect(1.9, -0.5, 1.45, 0.17); c.fillStyle = '#c98a4a'; c.fill(); c.stroke();
    c.beginPath(); c.rect(2.62, -1.75, 0.1, 1.25); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(2.02, -2.2, 1.34, 0.56, 0.08); c.fillStyle = '#fff6e6'; c.fill(); c.stroke();
    c.scale(0.01, 0.01);
    c.fillStyle = CORAL; c.font = `27px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Dose & Sons', 269, -190);
    c.restore();
  }

  function drawFoam(s) {
    if (!s.foam.length) return;
    const at = s.foam.map((b) => {
      const p = b.body.getPosition(), left = Math.min(1, (b.life - b.age) / 0.35, 0.4 + b.age * 5);
      return [X(p.x), Y(p.y), Math.max(0.5, b.r * 1.45 * left * S)];
    });
    const all = (grow, dx = 0, dy = 0) => { c.beginPath(); for (const [x, y, r] of at) { c.moveTo(x + r * grow, y); c.arc(x + dx * r, y + dy * r, Math.max(0.2, r * grow), 0, 7); } c.fill(); };
    c.fillStyle = 'rgba(94,255,226,.22)'; all(2.1);
    c.fillStyle = '#0f7d78'; all(1.22);
    c.fillStyle = '#7df3e6'; all(1);
    c.fillStyle = '#f2fffd'; all(0.5, -0.25, -0.3);
  }

  function drawWater(s) {
    const t = s.time, line = (dy, k) => {
      c.beginPath(); c.moveTo(-20, Y(0) + dy * S);
      for (let x = -20; x <= W + 20; x += 12) c.lineTo(x, Y(swell((x - ox) / S, t) * k - dy) + Math.sin(x * 0.05 + t * 2 + dy * 9) * 1.5);
    };
    line(0, 1); c.lineTo(W + 20, H + 20); c.lineTo(-20, H + 20); c.closePath();
    const g = c.createLinearGradient(0, Y(0), 0, H);
    g.addColorStop(0, 'rgba(22,150,152,.66)'); g.addColorStop(0.25, 'rgba(14,112,126,.82)'); g.addColorStop(1, 'rgba(16,58,98,.95)');
    c.fillStyle = g; c.fill();
    c.lineCap = 'round';
    line(0, 1); c.lineWidth = 4; c.strokeStyle = CREAM; c.stroke();
    c.lineWidth = 2.5;
    for (const [dy, col] of [[0.32, '#ffeccbaa'], [0.8, '#ff7a5caa'], [1.5, '#49c4bf77']]) {
      c.setLineDash([S * 0.9, S * 0.7, S * 0.3, S * 1.1]); c.lineDashOffset = Math.sin(t * 0.5 + dy) * S;
      line(dy, 0.6); c.strokeStyle = col; c.stroke();
    }
    c.setLineDash([]);
  }

  function pill(med, x, y, angle = 0, grow = 1) {
    const img = art[med];
    if (!img) return;
    const r = MEDICINES[med].radius * S * 1.12 * grow, k = (2 * r) / Math.max(img.width, img.height);
    const glow = c.createRadialGradient(x, y, r * 0.5, x, y, r * 2);
    glow.addColorStop(0, 'rgba(94,255,226,.75)'); glow.addColorStop(1, 'rgba(94,255,226,0)');
    c.fillStyle = glow; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    c.save(); c.translate(x, y); c.rotate(angle); c.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k); c.restore();
  }

  function drawTablet(s) {
    const dots = s.tablet ? flight : lastFlight;
    c.fillStyle = s.tablet ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.32)';
    for (const [x, y] of dots) { c.beginPath(); c.arc(X(x), Y(y), Math.max(1.5, S * 0.045), 0, 7); c.fill(); }
    if (!s.tablet) { if (flight.length) { lastFlight = flight; flight = []; } return; }
    const p = s.tablet.body.getPosition(), last = flight.at(-1);
    if (s.tablet.landed === null && (!last || Math.hypot(p.x - last[0], p.y - last[1]) > 0.45)) flight.push([p.x, p.y]);
    pill(s.tablet.med, X(p.x), Y(p.y), -s.tablet.body.getAngle());
  }

  function drawHeroAndTee(s, aim) {
    const { x, y } = RULES.launch, next = s.tray[0];
    if (s.mack) drawMack();
    // He tees off. The stand is brass, like everything he owns.
    c.save(); c.translate(X(x), Y(LEDGE)); c.scale(S, S);
    const tall = y - LEDGE - 0.36;
    c.strokeStyle = INK; c.lineWidth = 0.06; c.fillStyle = '#ffd23c';
    c.beginPath(); c.moveTo(-0.24, 0.05); c.lineTo(0.24, 0.05); c.lineTo(0.05, -0.12); c.lineTo(0.05, -tall + 0.1); c.lineTo(0.2, -tall - 0.03); c.lineTo(-0.2, -tall - 0.03); c.lineTo(-0.05, -tall + 0.1); c.lineTo(-0.05, -0.12); c.closePath();
    c.fill(); c.stroke(); c.restore();

    const power = aim ? Math.hypot(aim.vx, aim.vy) / maxSpeed(s) : 0;
    const pose = s.phase === 'won' ? 'cheer' : aim ? 'swing' : swung > 0.35 ? 'throw' : 'stand';
    c.save();
    c.translate(X(1.28) - power * 0.12 * S, Y(LEDGE));
    if (aim && !feel.calm && power > 0.85) c.translate(Math.sin(clock * 70) * 1.2, 0);
    c.scale(S * 0.0245, S * 0.0245);
    drawHero(c, pose, { time: clock });
    c.restore();
    if (next && !s.tablet && s.phase === 'play') pill(next, X(x), Y(y + (feel.calm ? 0 : Math.sin(clock * 3) * 0.03)), clock * 0.4, 1);
    if (swung > 0.55) { // the pestle's arc
      const t = (1 - swung) / 0.45;
      c.lineCap = 'round';
      for (const [w, col] of [[0.5, INK], [0.36, '#ffd23c'], [0.12, '#fff']]) {
        c.beginPath(); c.arc(X(1.3), Y(9.3), 1.15 * S, -2 + t * 1.2, -1.2 + t * 1.9);
        c.lineWidth = w * S * (1 - t); c.strokeStyle = col; c.stroke();
      }
    }
  }

  function drawMack() {
    // "His coat flew, and there was no wind." There was a fan.
    c.save(); c.translate(X(0.52), Y(LEDGE)); c.scale(S, S);
    c.save(); c.scale(0.0165, 0.0165); drawFolk(c, ZOMBIES.intern.look, { time: clock * 0.25, cured: true, skin: '#c98d5e' }); c.restore();
    c.translate(-0.02, -0.95); c.strokeStyle = INK; c.lineWidth = 0.05;
    c.beginPath(); c.rect(-0.04, 0.2, 0.08, 0.72); c.fillStyle = '#fff6e6'; c.fill(); c.stroke();
    c.beginPath(); c.arc(0, 0, 0.3, 0, 7); c.fillStyle = 'rgba(255,246,230,.75)'; c.fill(); c.stroke();
    c.rotate(clock * (feel.calm ? 0 : 14)); c.fillStyle = '#2fd0c0';
    for (let i = 0; i < 3; i++) { c.rotate((Math.PI * 2) / 3); c.beginPath(); c.ellipse(0, -0.14, 0.07, 0.13, 0, 0, 7); c.fill(); }
    c.restore();
  }

  function drawAim(s, { vx, vy }) {
    const path = flightPath(vx, vy, s.mack ? RULES.mackGuide : RULES.guide);
    const power = Math.hypot(vx, vy) / maxSpeed(s);
    path.forEach((p, i) => {
      const r = S * 0.13 * (1 - (i / path.length) * 0.6);
      c.beginPath(); c.arc(X(p.x), Y(p.y), r, 0, 7);
      c.fillStyle = power > 0.98 ? '#ffe45c' : '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
    });
  }
  /** A ghostly thumb showing the very first drag. */
  function drawHint(dt) {
    hint = (hint + dt * 0.55) % 1.25;
    const t = Math.min(1, hint / 0.75), ease = t * t * (3 - 2 * t);
    const x0 = X(6), y0 = Y(5), x = x0 - ease * S * 2.6, y = y0 + ease * S * 1.5;
    c.save(); c.globalAlpha = hint > 1 ? (1.25 - hint) * 4 : 1; c.lineCap = 'round';
    for (const [w, col] of [[9, INK], [5, '#fff']]) { c.setLineDash([1, 13]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x, y); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
    c.setLineDash([]);
    c.beginPath(); c.arc(x, y, 21 + (t === 1 ? 6 : 0), 0, 7); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.restore();
  }

  function drawFlyers(dt) {
    for (const f of flyers) {
      f.age += dt;
      const { h } = f.who;
      c.save(); c.translate(f.x + f.age * f.age * 3 * S, f.y - f.age * 5 * S); c.scale(S, S); c.rotate(0.3 + Math.sin(f.age * 20) * 0.1);
      folk('ibis', { w: 0.5, h }, { time: f.age * 5 });
      c.restore();
    }
    prune(flyers, (f) => f.age < 2.5);
  }
  function drawRings(dt) {
    for (const r of rings) {
      r.age += dt * 2.6;
      c.globalAlpha = Math.max(0, 1 - r.age);
      c.beginPath(); c.arc(r.x, r.y, (0.3 + r.age * 1.7 * r.size) * S, 0, 7);
      c.lineWidth = (1 - r.age) * 0.35 * S + 1; c.strokeStyle = '#d8fffa'; c.stroke();
    }
    c.globalAlpha = 1;
    prune(rings, (r) => r.age < 1);
  }
  // ---- The big shapes: flat paper cut-outs, printed a touch out of line -----
  const out = (t) => 1 - (1 - t) ** 3;
  function drawBlooms(dt) {
    for (const b of blooms) {
      b.age += dt;
      if (b.age < 0) continue;
      const t = Math.min(1, b.age / b.life), r = b.r * (feel.calm ? 0.8 : 0.35 + 0.65 * out(t)), hole = feel.calm ? 0 : Math.max(0, (t - 0.18) / 0.82) ** 0.7;
      if (feel.calm) c.globalAlpha = (1 - t) * 0.6;
      b.inks.forEach((ink, i) => {
        const at = r * [1.06, 1, 0.8][i], q = at * Math.sin(Math.PI / b.lobes), off = i ? 0 : r * 0.07;
        const gone = r * hole * 1.12;
        if (gone >= at) return;
        c.beginPath();
        for (let n = 0; n < b.lobes; n++) {
          const a = b.turn + (n / b.lobes) * Math.PI * 2;
          c.arc(b.x + off + Math.cos(a) * (at - q), b.y + off + Math.sin(a) * (at - q), q, a - Math.PI / 2, a + Math.PI / 2);
        }
        c.closePath();
        if (gone > 1) { c.moveTo(b.x + gone, b.y); c.arc(b.x, b.y, gone, 0, Math.PI * 2, true); }
        c.fillStyle = ink; c.fill();
      });
      c.globalAlpha = 1;
    }
    prune(blooms, (b) => b.age < b.life);
  }
  /** Foam going up in a column, with a cloud for a hat. */
  function drawSpouts(dt) {
    for (const p of spouts) {
      p.age += dt;
      if (p.age < 0) continue;
      const t = Math.min(1, p.age / 0.8), up = feel.calm ? 0.6 : Math.sin(Math.min(1, t * 1.12) ** 0.55 * Math.PI);
      const x = X(p.x), foot = Y(p.y - 0.3), tall = p.tall * up * S, wide = (0.26 + p.tall * 0.07) * S;
      if (feel.calm) c.globalAlpha = (1 - t) * 0.5;
      p.inks.forEach((ink, i) => {
        const w = wide * [1.22, 1, 0.42][i], h = tall + (i ? 0 : S * 0.06), lean = i === 2 ? -wide * 0.2 : 0;
        c.fillStyle = ink; c.beginPath();
        c.moveTo(x - w * 1.9 + lean, foot);
        c.quadraticCurveTo(x - w * 0.6 + lean, foot - h * 0.2, x - w * 0.62 + lean, foot - h);
        c.lineTo(x + w * 0.62 + lean, foot - h);
        c.quadraticCurveTo(x + w * 0.6 + lean, foot - h * 0.2, x + w * 1.9 + lean, foot);
        c.fill();
        c.beginPath();
        for (const [dx, dy, r] of [[-1.15, 0, 0.72], [0, 0.55, 0.95], [1.15, 0, 0.72], [-1.75, -0.8, 0.42], [1.8, -0.7, 0.46]]) {
          const grow = i === 0 ? r * wide + S * 0.06 : r * wide * (i === 1 ? 1 : 0.62), cx = x + dx * wide + lean, cy = foot - tall - dy * wide - (i === 2 ? wide * 0.16 : 0);
          c.moveTo(cx + grow, cy); c.arc(cx, cy, grow, 0, 7);
        }
        c.fill();
      });
      c.globalAlpha = 1;
    }
    prune(spouts, (p) => p.age < 0.8);
  }
  /** Bands of flat colour opening out over the water, like a second sunset. */
  function drawSuns(dt) {
    for (const s of suns) {
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      c.save(); c.beginPath(); c.rect(-W, -H, W * 3, H + Y(0)); c.clip();
      if (feel.calm) c.globalAlpha = (1 - t) * 0.25;
      const reach = (i) => (i > 3 ? 0 : s.r * (feel.calm ? 0.8 : out(Math.max(0, Math.min(1, t * 1.25 - i * 0.07)))) * (1 - i * 0.17));
      const open = feel.calm ? 0 : s.r * 1.02 * Math.max(0, t * 1.45 - 0.45);
      [SEA, MUSTARD, CREAM, MIST].forEach((ink, i) => {
        const far = reach(i), near = Math.max(open, reach(i + 1) - 1);
        if (far <= near) return;
        c.fillStyle = ink; c.beginPath(); c.arc(s.x, s.y, far, 0, 7);
        if (near > 0) { c.moveTo(s.x + near, s.y); c.arc(s.x, s.y, near, 0, Math.PI * 2, true); }
        c.fill();
      });
      c.restore();
    }
    prune(suns, (s) => s.age < s.life);
  }
  /** Maximum Daily Dose: a wave of medicine as tall as the cliff goes down the river. */
  function drawWave(dt) {
    wave.age += dt;
    const t = wave.age / 1.3, far = (W - ox) / S + 9;
    if (t >= 1) { wave = null; return; }
    c.save(); c.translate(X(feel.calm ? 7 : -2 + far * t), Y(-0.6)); c.scale(S, S);
    if (feel.calm) c.globalAlpha = Math.sin(t * Math.PI) * 0.4;
    const high = 7.6 * (feel.calm ? 0.7 : Math.sin(Math.min(1, t * 1.6 + 0.12) * Math.PI / 2));
    for (const [k, back, ink] of [[1.03, -0.09, INK], [1, 0, '#0f6f78'], [0.86, 0.5, SEA], [0.7, 0.95, '#2fd0c0'], [0.5, 1.5, MIST]]) {
      const h = high * k;
      c.fillStyle = ink; c.beginPath(); c.moveTo(-back + 0.2, 0);
      c.bezierCurveTo(-back - 1.5, -h * 0.25, -back - 1.7, -h * 0.72, -back + 0.75 * k, -h * 0.74); // the hollow face, up to the lip
      c.bezierCurveTo(-back + 0.2, -h * 1.02, -back - 1.5, -h * 1.06, -back - 2.6, -h * 0.9);
      c.bezierCurveTo(-back - 4.6, -h * 0.62, -back - 5.4, -h * 0.16, -back - 9, 0);
      c.fill();
    }
    const crest = [[0.75, 0.7, 0.36], [0.35, 0.86, 0.5], [-0.35, 0.97, 0.6], [-1.2, 1.02, 0.56], [-2, 0.98, 0.5], [-2.75, 0.88, 0.42], [-3.4, 0.76, 0.32], [1.15, 0.58, 0.2], [0.9, 0.46, 0.13]];
    for (const [grow, ink, dy] of [[0.09, INK, 0.03], [0, '#f2fffd', 0]]) {
      c.fillStyle = ink; c.beginPath();
      crest.forEach(([x, y, r], i) => { const q = r + grow, dip = feel.calm ? 0 : Math.sin(clock * 9 + i * 1.7) * 0.07; c.moveTo(x + q, -y * high + dip + dy); c.arc(x, -y * high + dip + dy, q, 0, 7); });
      c.fill();
    }
    c.restore();
  }
  /** Nothing left to fling: the print goes to its night colours. */
  function drawGloom() {
    c.fillStyle = `rgba(20,40,75,${gloom * 0.42})`; c.fillRect(0, 0, W, H);
  }
  /** A strip of card slides in, holds, and slides on. A sad one sags instead. */
  function drawRibbon(dt) {
    const r = ribbon, life = r.sad ? 1.6 : 1.25;
    r.age += dt;
    if (r.age >= life) { ribbon = null; return; }
    const size = Math.min(r.size * (W > 700 ? 1.15 : 1), H * 0.13);
    c.font = `${size}px ${FONT}`;
    const fit = Math.min(1, (W - 56) / c.measureText(r.text).width), wide = c.measureText(r.text).width * fit / 2 + size * 0.55, tall = size * fit * 0.66;
    const inn = out(Math.min(1, r.age / 0.22)), leave = Math.max(0, (r.age - life + 0.22) / 0.22) ** 2, slide = feel.calm ? 0 : (inn - 1 + leave) * (W / 2 + wide);
    c.save(); c.translate(W * (W > H ? 0.58 : 0.5) + (r.sad ? 0 : slide), H * (H < 480 ? 0.32 : 0.215) + (r.sad && !feel.calm ? (1 - inn) * -H * 0.3 + leave * H * 0.1 : 0));
    c.rotate(r.sad ? 0.035 : -0.05);
    if (feel.calm || r.sad) c.globalAlpha = Math.min(1, r.age * 5, (life - r.age) * 5);
    const card = (grow, dx, dy) => { // both ends cut to a swallowtail
      const w = wide + grow, h = tall + grow;
      c.beginPath(); c.moveTo(-w + dx, -h + dy); c.lineTo(w + dx, -h + dy); c.lineTo(w - h * 0.5 + dx, dy); c.lineTo(w + dx, h + dy); c.lineTo(-w + dx, h + dy); c.lineTo(-w + h * 0.5 + dx, dy); c.closePath(); c.fill();
    };
    c.fillStyle = INK; card(size * 0.16, size * 0.07, size * 0.1);
    c.fillStyle = r.sad ? '#8fa3b8' : CREAM; card(size * 0.1, 0, 0);
    c.fillStyle = r.paper; card(0, 0, 0);
    c.scale(fit, fit); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (r.colour !== INK && !r.sad) { c.fillStyle = INK; c.fillText(r.text, size * 0.05, size * 0.1); }
    c.fillStyle = r.colour; c.fillText(r.text, 0, size * 0.05);
    c.restore();
  }
  function drawBits(dt) {
    for (const b of bits) {
      b.age += dt; b.vy += 14 * S * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.globalAlpha = Math.max(0, 1 - b.age / 0.8);
      c.fillStyle = b.colour;
      c.save(); c.translate(b.x, b.y); c.rotate(b.spin + b.age * 9); c.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); c.restore();
    }
    c.globalAlpha = 1;
    prune(bits, (b) => b.age < 0.8);
  }
  function drawFloats(dt) {
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    for (const f of floats) {
      f.age += dt;
      const t = f.age / f.life;
      c.globalAlpha = Math.min(1, (1 - t) * 3);
      c.font = `${f.size * (feel.calm ? 1 : Math.min(1, 0.5 + f.age * 6))}px ${FONT}`;
      const y = f.y - 34 * t;
      c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(f.text, f.x, y); c.fillStyle = f.colour; c.fillText(f.text, f.x, y);
    }
    c.globalAlpha = 1;
    prune(floats, (f) => f.age < f.life);
  }
  function drawPetals(dt) {
    c.fillStyle = CREAM;
    for (const p of petals) {
      if (!feel.calm) { p.y += p.v * dt; p.x += p.v * dt * 0.6; p.r += dt; }
      if (p.y > 1) p.y = 0;
      if (p.x > 1) p.x = 0;
      c.save(); c.translate(p.x * W, p.y * Y(0)); c.rotate(p.r); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore();
    }
  }
  const prune = (list, keep) => { for (let i = list.length - 1; i >= 0; i--) if (!keep(list[i])) list.splice(i, 1); };

  const api = {
    resize, draw, react,
    /** True while cured customers are still on their way to pay. */
    get busy() { return swimmers.length > 0; },
    clear({ keepFlight = false } = {}) {
      for (const list of [floats, bits, swimmers, flyers, rings, blooms, spouts, suns, flight]) list.length = 0;
      if (!keepFlight) lastFlight = [];
      hits.clear(); swung = flash = gloom = 0; wave = ribbon = null;
    },
    onPaid: null,
  };
  return api;
}
