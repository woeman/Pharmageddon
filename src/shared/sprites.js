// Placeholder sprites, drawn in code: thick ink outlines and flat colour in the
// "Retro sunset leap" palette. Every mode can use them. To swap in real art,
// replace the body of drawFolk; nothing else knows how a zombie is drawn.
//
// Sprites stand on (0, 0), face the player and are about 100 units tall.

export const INK = '#1d1026';
const SICK = '#8dbb4c', SICK_DARK = '#5f8f3a', EYE = '#ffe45c';

function shape(c, fill, path, line = 4) {
  c.beginPath();
  path(c);
  c.fillStyle = fill;
  c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); }
}
const oval = (x, y, rx, ry, a = 0) => (c) => c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
const box = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r);

function limb(c, colour, width, ...pts) {
  c.lineCap = c.lineJoin = 'round';
  for (const [w, s] of [[width + 7, INK], [width, colour]]) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = w; c.strokeStyle = s; c.stroke();
  }
}

/** `cured` 0 = zombie, 1 = customer. `hit` 0..1 is a fading flash. */
export function drawFolk(c, look, { time = 0, phase = 0, cured = false, skin = '#f0c39a', hit = 0 } = {}) {
  c.save();
  const t = time * (cured ? 11 : 4.5) + phase;
  c.rotate(Math.sin(t) * (cured ? 0.04 : 0.1));
  c.scale(1 + hit * 0.14, 1 - hit * 0.12);
  (look.body === 'ibis' ? ibis : person)(c, look, { t, cured, skin });
  c.restore();
}

function person(c, look, { t, cured, skin }) {
  const flesh = cured ? skin : SICK;
  const stepY = Math.sin(t) * 5;
  const trousers = look.suit ? '#2f1a52' : '#33406e';
  limb(c, trousers, 11, [-9, -34], [-10, -6 - Math.max(0, stepY)]);
  limb(c, trousers, 11, [9, -34], [10, -6 + Math.min(0, stepY)]);
  // Zombies reach for you. Customers swing a shopping bag.
  if (cured) {
    limb(c, flesh, 8, [-18, -56], [-27, -42], [-22, -32]);
    limb(c, flesh, 8, [18, -56], [28, -44], [27, -34]);
    shape(c, '#fff', box(19, -34, 18, 20, 2), 3);
    shape(c, '#18a999', box(26, -30, 4, 12, 0), 0);
    shape(c, '#18a999', box(22, -26, 12, 4, 0), 0);
  }
  shape(c, look.shirt, (p) => {
    p.moveTo(-19, -62); p.quadraticCurveTo(0, -70, 19, -62); p.lineTo(21, -30);
    if (cured) p.lineTo(-21, -30);
    else for (let i = 0; i <= 6; i++) p.lineTo(21 - i * 7, i % 2 ? -34 : -26); // ragged hem
    p.closePath();
  });
  if (look.vest) { shape(c, '#fff3b0', box(-13, -62, 5, 32, 0), 0); shape(c, '#fff3b0', box(8, -62, 5, 32, 0), 0); }
  if (look.suit) {
    shape(c, '#fff', (p) => { p.moveTo(-8, -65); p.lineTo(8, -65); p.lineTo(0, -44); p.closePath(); }, 2.5);
    shape(c, '#e8347c', (p) => { p.moveTo(-3, -64); p.lineTo(3, -64); p.lineTo(4, -48); p.lineTo(0, -43); p.lineTo(-4, -48); p.closePath(); }, 2);
  }
  if (look.lanyard) {
    c.beginPath(); c.moveTo(-9, -64); c.lineTo(0, -46); c.lineTo(9, -64); c.lineWidth = 3; c.strokeStyle = '#e8347c'; c.stroke();
    shape(c, '#fff', box(-6, -47, 12, 10, 2), 2.5);
  }
  if (!cured) {
    const reach = Math.sin(t * 0.8) * 4;
    limb(c, flesh, 9, [-18, -56], [-31, -58 + reach], [-29, -74 + reach]);
    limb(c, flesh, 9, [18, -56], [31, -60 - reach], [30, -77 - reach]);
  }

  // Head
  shape(c, flesh, oval(-19, -80, 5, 6)); shape(c, flesh, oval(19, -80, 5, 6));
  shape(c, flesh, box(-19, -100, 38, 40, 16));
  shape(c, look.hair, (p) => {
    p.moveTo(-20, -84); p.lineTo(-22, -99); p.lineTo(-13, -98); p.lineTo(-11, -108); p.lineTo(-2, -101);
    p.lineTo(5, -109); p.lineTo(10, -100); p.lineTo(21, -101); p.lineTo(20, -84); p.quadraticCurveTo(0, -98, -20, -84); p.closePath();
  }, 3.5);
  if (look.hat === 'hardhat') { shape(c, '#fff', (p) => { p.arc(0, -94, 20, Math.PI, 0); p.closePath(); }); shape(c, '#fff', box(-25, -96, 50, 6, 3)); }
  if (look.hat === 'sweatband') shape(c, '#2fd0c0', box(-21, -96, 42, 8, 3), 3);
  if (look.hat === 'sunnies') { shape(c, INK, box(-16, -103, 14, 9, 4), 2); shape(c, INK, box(2, -103, 14, 9, 4), 2); }
  if (cured) {
    shape(c, INK, oval(-7, -80, 2.6, 3.6), 0); shape(c, INK, oval(7, -80, 2.6, 3.6), 0);
    shape(c, '#fff', (p) => { p.arc(0, -73, 7, 0.1, Math.PI - 0.1); p.closePath(); }, 2.5);
  } else {
    shape(c, SICK_DARK, oval(12, -92, 3, 2), 0);
    shape(c, EYE, oval(-8, -82, 8, 9), 3); shape(c, EYE, oval(9, -83, 6.5, 7.5), 3);
    shape(c, INK, oval(-6 + Math.sin(t * 0.7) * 2, -81, 2, 2.4), 0); shape(c, INK, oval(8, -84, 2, 2.4), 0);
    shape(c, '#5a1230', oval(0, -68, 9, 5.5 + Math.sin(t) * 1.5), 3);
    shape(c, '#fff', box(-5, -73, 4, 4, 0.5), 0); shape(c, '#fff', box(3, -66, 4, 3, 0.5), 0);
  }
}

function ibis(c, _look, { t, cured }) {
  const feather = cured ? '#fffaf0' : '#cfdc9c';
  limb(c, '#7c2f4a', 3, [-6, -30], [-7, -14], [-9, -2 - Math.max(0, Math.sin(t) * 6)]);
  limb(c, '#7c2f4a', 3, [6, -30], [7, -14], [9, -2 + Math.min(0, Math.sin(t) * 6)]);
  const flap = cured ? 0 : Math.sin(t * 2) * 10;
  shape(c, feather, oval(-23, -52 - flap, 11, 20, 0.7)); shape(c, feather, oval(23, -52 - flap, 11, 20, -0.7));
  shape(c, feather, oval(0, -46, 21, 22));
  limb(c, '#2a2030', 9, [0, -62], [5, -76], [0, -88]);
  shape(c, '#2a2030', oval(0, -90, 12, 11));
  limb(c, '#2a2030', 4, [0, -84], [-7, -70], [-5, -52]); // the famous beak
  shape(c, cured ? '#fff' : EYE, oval(-5, -92, 5, 5.5), 2); shape(c, cured ? '#fff' : EYE, oval(6, -92, 5, 5.5), 2);
  shape(c, INK, oval(-4, -91, 1.8, 2), 0); shape(c, INK, oval(5, -93, 1.8, 2), 0);
  if (cured) shape(c, '#e8347c', (p) => { p.moveTo(0, -64); p.lineTo(-10, -70); p.lineTo(-10, -58); p.lineTo(10, -70); p.lineTo(10, -58); p.closePath(); }, 2.5);
}

/** The hero from behind, at his counter. `throwing` 0..1, `side` -1 or 1. */
export function drawHeroBack(c, { time = 0, throwing = 0, side = 1 } = {}) {
  c.save();
  c.rotate(Math.sin(time * 1.6) * 0.012);
  const flap = Math.sin(time * 3) * 5;
  shape(c, '#e9def5', (p) => { // coat tails, always in the wind
    p.moveTo(-30, -58); p.quadraticCurveTo(-60, -30, -74 - flap, 6); p.lineTo(-20, 12); p.lineTo(24, 12);
    p.lineTo(66 + flap, 2); p.quadraticCurveTo(56, -34, 30, -58); p.closePath();
  });
  shape(c, '#fff', (p) => {
    p.moveTo(-34, 14); p.lineTo(-38, -56); p.quadraticCurveTo(-30, -74, 0, -76); p.quadraticCurveTo(30, -74, 38, -56); p.lineTo(34, 14); p.closePath();
  });
  c.beginPath(); c.moveTo(0, -60); c.lineTo(0, 14); c.moveTo(-22, -52); c.lineTo(-16, -20); c.moveTo(22, -52); c.lineTo(16, -20);
  c.lineWidth = 2.5; c.strokeStyle = '#b9a4d6'; c.stroke();
  const up = -50 - throwing * 58;
  limb(c, '#fff', 17, [side * 33, -56], [side * (50 + throwing * 4), -40 - throwing * 22], [side * (44 + throwing * 16), up]);
  shape(c, '#c98d5e', oval(side * (44 + throwing * 16), up - 9, 8, 8));
  limb(c, '#fff', 17, [-side * 33, -56], [-side * 48, -34], [-side * 38, -16]);
  shape(c, '#c98d5e', box(-10, -88, 20, 18, 4));
  shape(c, '#1b1522', (p) => {
    p.moveTo(-20, -84); p.lineTo(-27, -102); p.lineTo(-20, -104); p.lineTo(-22, -120); p.lineTo(-9, -117); p.lineTo(-2, -127);
    p.lineTo(8, -118); p.lineTo(22, -121); p.lineTo(20, -106); p.lineTo(28, -101); p.lineTo(20, -84); p.lineTo(8, -78); p.lineTo(-8, -78); p.closePath();
  });
  shape(c, '#f1ecff', (p) => { p.moveTo(5, -119); p.quadraticCurveTo(16, -108, 11, -90); p.quadraticCurveTo(9, -106, 1, -114); p.closePath(); }, 0);
  c.restore();
}

export function drawPestle(c) {
  const gold = c.createLinearGradient(-12, 0, 12, 0);
  gold.addColorStop(0, '#a8620c'); gold.addColorStop(0.4, '#ffe27a'); gold.addColorStop(1, '#c07a12');
  shape(c, gold, (p) => {
    p.moveTo(-6, -60); p.quadraticCurveTo(0, -66, 6, -60); p.lineTo(9, 10); p.quadraticCurveTo(20, 40, 0, 44); p.quadraticCurveTo(-20, 40, -9, 10); p.closePath();
  });
}

export function drawPill(c, spin, colour = '#ff3d7f') {
  c.save(); c.rotate(spin);
  shape(c, colour, box(-13, -6, 26, 12, 6), 3);
  shape(c, '#fff', (p) => { p.roundRect(0, -6, 13, 12, [0, 6, 6, 0]); }, 3);
  c.restore();
}
