// Draws Take Two and Fling on a canvas. The rules never need this file.
import { ZOMBIES } from '../../shared/zombies.js';
import { drawFolk, drawHero } from '../../shared/sprites.js';
import { RULES, MEDICINES, MATERIALS } from './config.js';
import { HULL, flightPath, folkSize, maxSpeed, swell } from './sim.js';

// A 1950s travel poster: coral, cream, turquoise and navy.
const INK = '#14284b', CREAM = '#ffeccb', CORAL = '#f4553a';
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

export function createView(canvas, { calm = false } = {}) {
  const c = canvas.getContext('2d');
  let W = 0, H = 0, S = 1, ox = 0, oy = 0, dpr = 1, backdrop = null;
  let clock = 0, shake = 0, swung = 0, streak = null, lastFlight = [], flight = [], hint = 0;
  const floats = [], bits = [], swimmers = [], flyers = [], rings = [], hits = new Map();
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
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, v = (1.5 + Math.random() * 4.5) * power * S;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.4 * S, r: (0.06 + Math.random() * 0.1) * S, colour: colours[i % colours.length], age: 0, spin: Math.random() * 6 });
    }
  }
  const spray = (x, power) => burst(X(x), Y(0), [CREAM, '#ff8a6b', '#35b5b2', '#fff'], 12, power);

  function react(e) {
    const x = e.x === undefined ? 0 : X(e.x), y = e.y === undefined ? Y(0) : Y(e.y);
    const top = e.who ? y - e.who.h * 0.6 * S : y;
    switch (e.type) {
      case 'launch':
        swung = 1; streak = 1; flight = []; hint = 0;
        burst(X(RULES.launch.x), Y(RULES.launch.y), ['#ffd23c', '#fff3b0'], 8, 0.7);
        break;
      case 'plop': case 'splash': spray(e.x, 0.8); break;
      case 'fizz':
        rings.push({ x, y, age: 0, size: MEDICINES[e.med].foam / 30 });
        if (e.wet) spray(e.x, 1.4);
        shake = Math.max(shake, 0.35);
        break;
      case 'keg':
        shake = 1; rings.push({ x, y, age: 0, size: 1.6 });
        burst(x, y, ['#1f4a7a', '#b6ff5c', INK, '#ffd23c'], 20, 1.3);
        float('GLUG!', x, y - S, { colour: '#b6ff5c', size: 34 });
        break;
      case 'dose': case 'thud':
        if (e.who) hits.set(e.who.id, 1);
        if (e.who && ZOMBIES[e.who.z.type].boss && !floats.some((f) => OBJECTIONS.includes(f.text))) float(OBJECTIONS[Math.floor(Math.random() * OBJECTIONS.length)], x, top - 20, { size: 22, life: 1.2 });
        break;
      case 'bonk': if (Math.random() < 0.5) float(BONKS[Math.floor(Math.random() * BONKS.length)], x, top, { size: 17, colour: '#e6ffd0' }); break;
      case 'cure':
        burst(x, y, ['#b6ff5c', '#fff', '#2fd0c0', '#ffe45c'], 14);
        float('CURED!', x, top, { colour: '#b6ff5c', size: 24 });
        if (e.inOne > 1) float(PRAISE[e.inOne] ?? 'PHARMAGEDDON!', W / 2, H * 0.3, { colour: '#ffe45c', size: 38 + e.inOne * 3, life: 1.2 });
        swimmers.push({ from: { x: e.x, y: e.y }, x: e.x, y: e.y, who: e.who, amount: e.amount, age: 0, spin: e.angle });
        break;
      case 'internJoins':
        burst(x, y, ['#ff8fc0', '#fff', '#ff3d7f'], 18);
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
        shake = Math.max(shake, 0.4);
        break;
      }
      case 'dissolve': burst(x, y, ['#ff8fc0', '#fff'], 6, 0.5); break;
    }
  }

  // ---- Frame ------------------------------------------------------------
  /** `aim` is the pending launch, { vx, vy }, or null. */
  function draw(s, dt, { aim = null, teach = false, idle = false } = {}) {
    clock += dt;
    const fade = (v, rate) => Math.max(0, v - dt * rate);
    shake = fade(shake, 2.6); swung = fade(swung, 1.7);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!backdrop) return;
    c.drawImage(backdrop, 0, 0, W, H);
    if (idle) { drawPetals(dt); return; }
    c.save();
    if (shake && !calm) c.translate(Math.sin(clock * 71) * shake * 6, Math.cos(clock * 57) * shake * 5);

    drawJetty();
    s.boats.forEach((b, i) => drawBoat(b, HULLS[(s.level.id.length + i) % HULLS.length]));
    for (const t of s.things) drawThing(t);
    for (const f of s.folk) drawPatient(f);
    for (const [id, v] of hits) v - dt * 7 > 0 ? hits.set(id, v - dt * 7) : hits.delete(id);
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
    inBody(f.body, () => folk(z.type, f, { time: clock * (f.wet ? 1.6 : 0.55), phase: z.phase, skin: z.skin, hit: calm ? 0 : hits.get(z.id) ?? 0 }, f.wet && !kind.steals));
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
    if (aim && !calm && power > 0.85) c.translate(Math.sin(clock * 70) * 1.2, 0);
    c.scale(S * 0.0245, S * 0.0245);
    drawHero(c, pose, { time: clock });
    c.restore();
    if (next && !s.tablet && s.phase === 'play') pill(next, X(x), Y(y + (calm ? 0 : Math.sin(clock * 3) * 0.03)), clock * 0.4, 1);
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
    c.rotate(clock * (calm ? 0 : 14)); c.fillStyle = '#2fd0c0';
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
      c.font = `${f.size * (calm ? 1 : Math.min(1, 0.5 + f.age * 6))}px ${FONT}`;
      const y = f.y - 34 * t;
      c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(f.text, f.x, y); c.fillStyle = f.colour; c.fillText(f.text, f.x, y);
    }
    c.globalAlpha = 1;
    prune(floats, (f) => f.age < f.life);
  }
  function drawPetals(dt) {
    c.fillStyle = CREAM;
    for (const p of petals) {
      if (!calm) { p.y += p.v * dt; p.x += p.v * dt * 0.6; p.r += dt; }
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
      for (const list of [floats, bits, swimmers, flyers, rings, flight]) list.length = 0;
      if (!keepFlight) lastFlight = [];
      hits.clear(); shake = swung = 0;
    },
    onPaid: null,
  };
  return api;
}
