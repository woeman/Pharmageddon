// Characters for every mode. Each mode has its own art style, so its paintings
// live in its own folder: assets/<mode>/characters. Siege's are the originals,
// in assets/characters. Anyone whose painting hasn't loaded is drawn in code.
//
// Sprites stand on (0, 0) and are about 100 units tall.

const art = {};
let loaded = null; // the style whose people are loading, or have loaded
let look = 0;      // the hero's look, likewise
function load(style, file, name = file) {
  const img = new Image();
  img.onload = () => { art[name] = img; };
  img.src = new URL(`../../assets/${style ? `${style}/` : ''}characters/${file}.webp`, import.meta.url);
}
/** Start loading the paintings. Safe to draw before they arrive.
 *  `style` is the mode's art folder, or '' for the originals. `stage` is which
 *  of the hero's four looks to use, from heroStage(). Call it again whenever
 *  his look may have changed; it only fetches what is new. */
export function loadArt(style = '', stage = 1) {
  if (loaded !== style) {
    loaded = style; look = 0;
    for (const who of ['bowls', 'gym', 'tradie', 'tourist', 'intern', 'chairman']) { load(style, `zombie-${who}`); load(style, `cured-${who}`); }
    load(style, 'zombie-ibis');
    load('', 'vial');
  }
  if (look !== stage) {
    look = stage;
    for (const pose of ['stand', 'throw', 'swing', 'cheer']) load(style, `hero-${stage}-${pose}`, `hero-${pose}`);
  }
}
/** For a results screen: show him off when a game's takings have earned him a
 *  grander look. Empty when nothing changed. */
export function heroReveal(style, before, now) {
  if (now <= before) return '';
  const lines = { 2: 'He has found his good coat.', 3: 'The coat now has gold on it. Nobody asked how.', 4: 'He has become the final dose.' };
  const src = new URL(`../../assets/${style ? `${style}/` : ''}characters/hero-${now}-cheer.webp`, import.meta.url);
  return `<div class="reveal"><img src="${src}" alt=""><div><b>${now === 4 ? 'His final look' : 'A new look'}</b><p>${lines[now]}</p></div></div>`;
}
/** Draw a painting `tall` units high, standing on (0, 0). */
function paint(c, img, tall) {
  c.imageSmoothingQuality = 'high';
  const wide = (tall * img.width) / img.height;
  c.drawImage(img, -wide / 2, -tall, wide, tall);
}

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

/** `cured` 0 = zombie, 1 = customer. `hit` 0..1 is a fading
 *  squash. Paintings walk to the left unless `flip` is set. */
export function drawFolk(c, look, { time = 0, phase = 0, cured = false, skin = '#f0c39a', hit = 0, flip = false } = {}) {
  c.save();
  const t = time * (cured ? 11 : 4.5) + phase;
  c.rotate(Math.sin(t) * (cured ? 0.04 : 0.1));
  c.scale(1 + hit * 0.14, 1 - hit * 0.12);
  const img = (cured && art[`cured-${look.art}`]) || art[`zombie-${look.art}`];
  if (img) {
    c.translate(0, -Math.abs(Math.sin(t)) * (cured ? 6 : 3));
    if (flip) c.scale(-1, 1);
    paint(c, img, 112);
  } else (look.body === 'ibis' ? ibis : person)(c, look, { t, cured, skin });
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

const HERO_PIXELS = 6.4; // his paintings are all sized so that he stands 640 pixels tall
/** The hero, 100 units tall. `pose` is stand, throw, swing or cheer. He faces
 *  right unless `flip` is set. */
export function drawHero(c, pose, { time = 0, flip = false } = {}) {
  const img = art[`hero-${pose}`];
  if (!img) return;
  c.save();
  if (flip) c.scale(-1, 1);
  c.rotate(Math.sin(time * 1.6) * 0.008);
  paint(c, img, img.height / HERO_PIXELS); // same-sized man in every pose and look
  c.restore();
}

/** The thrown medicine. Teal always means healing. */
export function drawVial(c, spin) {
  const glow = c.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(94,255,226,.9)'); glow.addColorStop(1, 'rgba(94,255,226,0)');
  c.fillStyle = glow; c.fillRect(-30, -30, 60, 60);
  if (!art.vial) return;
  c.save(); c.rotate(spin); c.drawImage(art.vial, -17, -13.5, 34, 27); c.restore();
}
