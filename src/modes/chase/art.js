// Pictures for The Ibis Has Landed: the poster cut-outs in assets/chase, the
// things drawn in code to match them, and the two puppets, him and her.
import { THINGS } from './config.js';

export const INK = '#1b0d12', CREAM = '#f6e3bd', RED = '#c9201f', ORANGE = '#f2701d', TEAL = '#2fd8c8', GOLD = '#f7b733';
const FILES = ['sky', 'sun', 'city', 'leaves', 'path', 'petal', 'palm', 'jacaranda', 'flowers', 'dome', 'ibis-head', 'ibis-body', 'ibis-leg', 'ibis-wing-far', 'ibis-wing-near',
  ...['scarf', 'gardener', 'jogger', 'hat', 'lady'].flatMap((w) => [`zombie-${w}`, `cured-${w}`])];

// Where each piece of him goes: left, top, width and height, with him 100 tall
// and standing on (0, 0). Made by the same script that cut him out.
const PIECES = {
  1: { legA: [-16.9, -52.5, 16.9, 52.9], legB: [-0.3, -52.5, 16.1, 52.7], lining: [-18.7, -52.5, 36.3, 31.1], armL: [-20.5, -84.1, 11.2, 39.7], armR: [9.5, -83.8, 9.3, 39.5], front: [-28.5, -100.5, 54.7, 84.9], back: [-26.2, -100.5, 54.7, 84.9] },
  2: { legA: [-17.1, -54.6, 17.4, 55.0], legB: [0.1, -54.6, 15.0, 54.9], lining: [-21.0, -54.3, 41.7, 34.0], armL: [-20.8, -84.0, 11.1, 39.5], armR: [9.3, -83.7, 9.1, 39.3], front: [-29.5, -100.5, 57.1, 85.3], back: [-27.5, -100.5, 57.1, 85.3] },
  3: { legA: [-16.7, -58.6, 16.7, 58.9], legB: [-0.2, -58.6, 14.7, 58.9], lining: [-24.9, -58.5, 41.3, 49.6], armL: [-22.2, -84.5, 12.3, 40.7], armR: [9.1, -84.1, 10.9, 40.3], front: [-32.8, -100.5, 65.8, 95.4], back: [-33.0, -100.5, 65.8, 96.2] },
  4: { legA: [-17.9, -51.6, 18.1, 52.3], legB: [-0.1, -51.6, 16.3, 52.3], lining: [-21.3, -49.3, 41.0, 39.0], front: [-38.5, -100.5, 76.8, 98.5], back: [-38.3, -100.5, 76.8, 98.5] },
};

export function createArt(onChange = () => {}) {
  const art = {}, props = {};
  let look = 0, waiting = 0;
  function load(name) {
    const img = new Image();
    waiting++;
    const done = () => { if (!--waiting) { for (const k of Object.keys(props)) delete props[k]; onChange(); } };
    img.onload = () => { art[name] = img; done(); };
    img.onerror = done;
    img.src = new URL(`../../../assets/chase/${name}.webp`, import.meta.url);
  }
  FILES.forEach(load);
  function setLook(n) {
    if (n === look) return;
    look = n;
    for (const part of Object.keys(PIECES[n])) load(`hero-${n}-${part}`);
    if (n === 4) for (const part of ['armL', 'armR']) load(`hero-1-${part}`); // his cape hides his own
  }

  // ---- Things drawn once, on their own little canvas -------------------------------------
  function sheet(w, h, draw, grain = 0.3) {
    const o = document.createElement('canvas');
    o.width = w; o.height = h;
    const k = o.getContext('2d');
    k.lineJoin = k.lineCap = 'round';
    draw(k, w, h);
    if (art.path && grain) { // the poster's own paper, so they sit in with the paintings
      k.globalCompositeOperation = 'source-atop'; k.globalAlpha = grain;
      k.drawImage(art.path, 0, 0, w, h);
      k.globalAlpha = 1; k.globalCompositeOperation = 'source-over';
    }
    return o;
  }
  const shape = (k, fill, pts, line = 6) => { k.beginPath(); pts.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); k.fillStyle = fill; k.fill(); if (line) { k.lineWidth = line; k.strokeStyle = INK; k.stroke(); } };
  const box = (k, fill, x, y, w, h, r = 6, line = 6) => { k.beginPath(); k.roundRect(x, y, w, h, r); k.fillStyle = fill; k.fill(); if (line) { k.lineWidth = line; k.strokeStyle = INK; k.stroke(); } };
  const word = (k, text, x, y, size, colour = CREAM) => { k.font = `${size}px Shrikhand, Bangers, serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineWidth = size * 0.16; k.strokeStyle = INK; k.strokeText(text, x, y); k.fillStyle = colour; k.fillText(text, x, y); };
  const some = (n, f) => { for (let i = 0; i < n; i++) f(i, ((i * 73 + 11) % 97) / 97, ((i * 41 + 29) % 89) / 89); };

  // Width and height in pixels, how to draw it, and how tall it stands in metres.
  const PROPS = {
    hedge: [900, 210, (k, w, h) => {
      k.beginPath(); k.moveTo(8, h); k.lineTo(8, 60);
      for (let x = 8; x < w - 8; x += 38) k.quadraticCurveTo(x + 19, 12 + ((x * 7) % 26), Math.min(w - 8, x + 38), 48 + ((x * 5) % 18));
      k.lineTo(w - 8, h); k.closePath();
      k.save(); k.clip(); k.fillStyle = '#59601f'; k.fillRect(0, 0, w, h);
      if (art.leaves) k.drawImage(art.leaves, 0, 0, w, h);
      const g = k.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,190,60,.38)'); g.addColorStop(0.4, 'rgba(40,20,20,0)'); g.addColorStop(1, 'rgba(30,8,30,.8)');
      k.fillStyle = g; k.fillRect(0, 0, w, h);
      some(34, (i, a, b) => { k.fillStyle = ['#e9327f', '#ff6fae', '#f7b733'][i % 3]; for (let p = 0; p < 5; p++) { k.beginPath(); k.ellipse(a * w + Math.cos(p * 1.26) * 9, 40 + b * 120 + Math.sin(p * 1.26) * 9, 8, 6, p * 1.26, 0, 7); k.fill(); } });
      k.restore(); k.lineWidth = 7; k.strokeStyle = INK; k.stroke();
    }, 1.05, 0],
    trunk: [900, 170, (k, w, h) => {
      const g = k.createLinearGradient(0, 20, 0, h); g.addColorStop(0, '#d98a4c'); g.addColorStop(0.45, '#8a4a2c'); g.addColorStop(1, '#3a1a1c');
      shape(k, g, [[14, 34], [200, 22], [460, 34], [700, 20], [886, 34], [886, 156], [640, 164], [300, 158], [14, 164]], 8);
      k.lineWidth = 4; k.strokeStyle = 'rgba(27,13,18,.7)';
      some(26, (i, a, b) => { k.beginPath(); k.moveTo(40 + a * 800, 40 + b * 100); k.lineTo(90 + a * 780 + b * 60, 44 + b * 100); k.stroke(); });
      for (const x of [14, 886]) { k.beginPath(); k.ellipse(x === 14 ? 24 : 876, 96, 20, 62, 0, 0, 7); k.fillStyle = '#e8b27a'; k.fill(); k.lineWidth = 7; k.strokeStyle = INK; k.stroke(); k.lineWidth = 3; k.beginPath(); k.ellipse(x === 14 ? 24 : 876, 96, 9, 32, 0, 0, 7); k.stroke(); }
    }, 0.92],
    esky: [230, 190, (k) => {
      box(k, '#2f5f9e', 14, 62, 202, 118, 12); box(k, '#234a80', 14, 118, 202, 62, 12, 0); box(k, CREAM, 6, 34, 218, 38, 10); k.lineWidth = 9; k.strokeStyle = INK; k.beginPath(); k.moveTo(48, 34); k.lineTo(58, 10); k.lineTo(172, 10); k.lineTo(182, 34); k.stroke();
      word(k, 'NOT YOURS', 115, 122, 30);
    }, 0.95],
    rug: [420, 170, (k, w, h) => {
      const at = (u, v) => [w * (0.14 + u * 0.72 + (v - 0) * (u - 0.5) * 0.36), 96 + v * 66];
      for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) shape(k, (i + j) % 2 ? RED : CREAM, [at(i / 8, j / 4), at((i + 1) / 8, j / 4), at((i + 1) / 8, (j + 1) / 4), at(i / 8, (j + 1) / 4)], 0);
      k.lineWidth = 6; k.strokeStyle = INK; k.beginPath(); [at(0, 0), at(1, 0), at(1, 1), at(0, 1)].forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); k.stroke();
      shape(k, '#c07a35', [[120, 60], [250, 60], [238, 128], [132, 128]]); k.lineWidth = 4; for (let i = 0; i < 6; i++) { k.beginPath(); k.moveTo(126, 72 + i * 10); k.lineTo(244, 72 + i * 10); k.stroke(); }
      k.lineWidth = 9; k.beginPath(); k.arc(185, 62, 48, Math.PI, 0); k.stroke();
      box(k, '#3d6b3a', 286, 44, 30, 84, 8); box(k, '#3d6b3a', 294, 14, 14, 36, 4); box(k, CREAM, 286, 74, 30, 26, 0, 4);
    }, 0.95],
    bin: [230, 330, (k) => {
      shape(k, '#3f6b3b', [[28, 74], [202, 74], [184, 306], [46, 306]], 8); shape(k, '#2a4a2e', [[120, 74], [202, 74], [184, 306], [130, 306]], 0);
      shape(k, GOLD, [[14, 40], [216, 40], [208, 82], [22, 82]], 8); box(k, INK, 34, 292, 38, 30, 14, 0); box(k, INK, 158, 292, 38, 30, 14, 0);
      shape(k, CREAM, [[62, 128], [168, 128], [164, 210], [66, 210]], 5); word(k, 'NO', 115, 152, 34, RED); word(k, 'IBISES', 115, 187, 27, RED);
    }, 1.75],
    urn: [300, 420, (k) => {
      const stone = k.createLinearGradient(60, 0, 240, 0); stone.addColorStop(0, '#f0cfa0'); stone.addColorStop(0.5, '#c39a78'); stone.addColorStop(1, '#6a4650');
      box(k, stone, 66, 372, 168, 40, 4, 8); shape(k, stone, [[118, 330], [182, 330], [202, 376], [98, 376]], 8);
      k.beginPath(); k.moveTo(50, 200); k.quadraticCurveTo(66, 336, 150, 338); k.quadraticCurveTo(234, 336, 250, 200); k.closePath(); k.fillStyle = stone; k.fill(); k.lineWidth = 8; k.strokeStyle = INK; k.stroke();
      if (art.flowers) k.drawImage(art.flowers, 0, 30, art.flowers.width - 60, 230, -6, 6, 312, 200);
      box(k, stone, 36, 182, 228, 32, 6, 8);
    }, 2, 0.12],
    stall: [560, 520, (k) => {
      box(k, '#8a4a2c', 40, 270, 480, 200, 8, 9); box(k, '#6b3323', 40, 380, 480, 90, 8, 0); box(k, '#c98a4a', 24, 244, 512, 40, 6, 9);
      for (const x of [120, 440]) { k.beginPath(); k.arc(x, 462, 46, 0, 7); k.fillStyle = '#3a2028'; k.fill(); k.lineWidth = 9; k.strokeStyle = INK; k.stroke(); k.beginPath(); k.arc(x, 462, 16, 0, 7); k.fillStyle = GOLD; k.fill(); k.stroke(); }
      box(k, '#5a2c20', 60, 90, 18, 160, 0, 6); box(k, '#5a2c20', 482, 90, 18, 160, 0, 6);
      for (let i = 0; i < 8; i++) shape(k, i % 2 ? CREAM : ORANGE, [[60 + i * 55, 20], [115 + i * 55, 20], [22 + (i + 1) * 64.5, 120], [22 + i * 64.5, 120]], 0);
      k.lineWidth = 9; k.strokeStyle = INK; k.beginPath(); k.moveTo(60, 20); k.lineTo(500, 20); k.lineTo(538, 120); k.lineTo(22, 120); k.closePath(); k.stroke();
      word(k, 'BRUNCH', 280, 330, 62, GOLD); word(k, 'sold out', 280, 392, 36);
      for (const [x, c] of [[170, '#d8463a'], [230, '#7ea63a'], [330, GOLD], [390, '#d8463a']]) { box(k, c, x, 186, 34, 58, 8, 6); }
    }, 2.6, 0.22],
    sprinkler: [900, 420, (k, w, h) => {
      for (const x of [26, w - 26]) { box(k, '#5a6a6a', x - 12, 150, 24, h - 160, 4, 7); box(k, '#b9472a', x - 20, 122, 40, 40, 10, 7); }
      for (let i = 0; i < 9; i++) { // two arcs of water, crossing at head height
        for (const d of [1, -1]) { k.beginPath(); k.moveTo(d > 0 ? 40 : w - 40, 140 - i * 3); k.quadraticCurveTo(w / 2, 40 - i * 7 + d * 6, d > 0 ? w - 60 - i * 26 : 60 + i * 26, 250 - i * 10); k.lineWidth = 7 - i * 0.5; k.strokeStyle = ['#e9fbff', '#8fd0e6', '#4f9fc9'][i % 3]; k.globalAlpha = 0.85; k.stroke(); }
      }
      k.globalAlpha = 1;
      some(70, (i, a, b) => { k.beginPath(); k.arc(50 + a * (w - 100), 50 + b * 220, 3 + (i % 4) * 2, 0, 7); k.fillStyle = i % 2 ? '#e9fbff' : '#8fd0e6'; k.fill(); });
    }, 2.7, 0.1],
    limb: [1000, 520, (k, w, h) => {
      k.strokeStyle = INK; k.lineWidth = 58; k.beginPath(); k.moveTo(-10, 210); k.bezierCurveTo(260, 150, 620, 300, 1010, 190); k.stroke();
      const g = k.createLinearGradient(0, 160, 0, 290); g.addColorStop(0, '#c98050'); g.addColorStop(1, '#4a2426'); k.strokeStyle = g; k.lineWidth = 44; k.stroke();
      k.lineWidth = 4; k.strokeStyle = 'rgba(27,13,18,.6)'; some(20, (i, a, b) => { k.beginPath(); k.moveTo(a * w, 196 + b * 34); k.lineTo(a * w + 60, 200 + b * 34); k.stroke(); });
      if (art.jacaranda) {
        const j = art.jacaranda;
        for (const [x, y, s, f] of [[-60, -40, 0.86, 1], [1050, -50, 0.92, -1], [330, -60, 0.72, 1], [740, -20, 0.7, -1], [180, 60, 0.5, 1], [900, 70, 0.52, -1]]) { k.save(); k.translate(x, y); k.scale(f * s, s); k.drawImage(j, 40, 0, j.width - 40, 270, 0, 0, j.width - 40, 270); k.restore(); }
      }
    }, 2.5, 0.05],
    stone: [320, 420, (k, w, h) => {
      box(k, '#b98a72', 6, 70, w - 12, h - 76, 2, 9); k.lineWidth = 5; k.strokeStyle = 'rgba(60,26,34,.75)';
      for (let r = 0; r < 5; r++) { const y = 80 + r * 66; k.beginPath(); k.moveTo(8, y); k.lineTo(w - 8, y); k.stroke(); for (let x = r % 2 ? 60 : 110; x < w; x += 104) { k.beginPath(); k.moveTo(x, y); k.lineTo(x, y + 66); k.stroke(); } }
      box(k, '#e0b48c', 0, 36, w, 42, 4, 9);
      const g = k.createLinearGradient(0, 80, 0, h); g.addColorStop(0, 'rgba(255,200,120,.25)'); g.addColorStop(1, 'rgba(40,10,40,.55)'); k.fillStyle = g; k.fillRect(8, 80, w - 16, h - 90);
    }, 2.7],
    timber: [320, 420, (k, w, h) => {
      for (let i = 0; i < 5; i++) box(k, i % 2 ? '#e79a3c' : '#f2b04e', 8 + i * 61, 40 + (i % 2) * 10, 58, h - 50, 3, 7);
      box(k, '#b8641f', 4, 96, w - 8, 40, 3, 7); box(k, '#b8641f', 4, 330, w - 8, 40, 3, 7);
      box(k, CREAM, 42, 164, w - 84, 134, 6, 7); word(k, 'SHUT', w / 2, 208, 62, RED); word(k, 'by order', w / 2, 262, 34, '#5a2c20');
    }, 2.7],
    broken: [320, 420, (k, w, h) => {
      for (const [x, t, l] of [[8, 60, -6], [262, 90, 8]]) shape(k, '#e79a3c', [[x, t], [x + 24, t + 46], [x + 50, t + 10], [x + 50 + l, h - 8], [x, h - 8]], 7);
      for (const [x, y, r] of [[70, 372, 0.3], [170, 386, -0.2], [236, 366, 0.7]]) { k.save(); k.translate(x, y); k.rotate(r); box(k, '#f2b04e', -40, -12, 80, 24, 2, 6); k.restore(); }
    }, 2.7],
    exit: [900, 760, (k, w) => {
      for (const x of [20, w - 120]) { box(k, '#c39a78', x, 190, 100, 562, 4, 10); box(k, '#e0b48c', x - 12, 160, 124, 40, 4, 10); if (art.flowers) k.drawImage(art.flowers, 40, 60, 380, 300, x - 30, 620, 170, 134); }
      k.lineWidth = 34; k.strokeStyle = INK; k.beginPath(); k.moveTo(70, 170); k.quadraticCurveTo(w / 2, -20, w - 70, 170); k.stroke(); k.lineWidth = 20; k.strokeStyle = '#3f6b5a'; k.stroke();
      box(k, RED, 200, 96, 500, 130, 14, 10); word(k, 'WAY OUT', 450, 164, 88, GOLD);
    }, 7.2, 0.18],
  };
  /** A drawn thing, made the first time it is needed. */
  function prop(name) {
    const [w, h, draw, tall, grain] = PROPS[name];
    return props[name] ??= { img: sheet(w, h, draw, grain), tall, wide: (tall * w) / h };
  }

  // ---- The sandwich ----------------------------------------------------------------------------
  const DEEP = { lettuce: 3.2, tomato: 3.4, beetroot: 3.2, cheese: 2.6, pineapple: 3.8, egg: 3.4 };
  /** One filling, `w` wide, lying with its underside on y = 0. */
  function filling(c, what, w, seen = false) {
    const h = DEEP[what] ?? 3, r = w / 2;
    c.lineWidth = 1.1; c.strokeStyle = INK; c.lineJoin = 'round';
    if (seen) { // from above, as they float along the path
      c.save(); c.scale(w / 20, w / 20);
      const disc = (rx, ry, fill) => { c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); };
      if (what === 'lettuce') { c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i * 0.449, q = i % 2 ? 11 : 8.4; c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.86); } c.closePath(); c.fillStyle = '#7fc23a'; c.fill(); c.stroke(); c.lineWidth = 1.4; c.strokeStyle = '#d9f08a'; c.beginPath(); c.moveTo(-7, 3); c.quadraticCurveTo(0, -1, 7, -4); c.moveTo(-1, 0); c.lineTo(-2, -6); c.moveTo(1, 0); c.lineTo(3, 5); c.stroke(); }
      if (what === 'tomato') { disc(10, 9, '#d92c22'); c.stroke(); for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(Math.cos(i * 1.257) * 5.4, Math.sin(i * 1.257) * 4.8, 2.7, 1.9, i * 1.257, 0, 7); c.fillStyle = '#ff9a6a'; c.fill(); } }
      if (what === 'beetroot') { disc(10, 9, '#8c1549'); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = '#d64e86'; for (const q of [7, 4.2, 1.6]) { c.beginPath(); c.ellipse(0, 0, q, q * 0.9, 0, 0, 7); c.stroke(); } }
      if (what === 'cheese') { c.beginPath(); c.moveTo(-10, -5); c.lineTo(4, -9); c.lineTo(10, 4); c.lineTo(-4, 9); c.closePath(); c.fillStyle = '#ffc93a'; c.fill(); c.stroke(); for (const [x, y, q] of [[-3, -1, 1.8], [4, 0, 1.4], [0, 5, 1.2]]) { c.beginPath(); c.arc(x, y, q, 0, 7); c.fillStyle = '#d98f1c'; c.fill(); } }
      if (what === 'pineapple') { disc(10.4, 9.4, '#ffd640'); c.stroke(); c.lineWidth = 1; c.strokeStyle = '#d99a1c'; for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(Math.cos(i * 0.628) * 4, Math.sin(i * 0.628) * 3.6); c.lineTo(Math.cos(i * 0.628) * 9, Math.sin(i * 0.628) * 8); c.stroke(); } disc(3.3, 3, '#a5301f'); c.strokeStyle = INK; c.stroke(); }
      if (what === 'egg') { c.beginPath(); c.moveTo(-10, 0); c.bezierCurveTo(-11, -9, -2, -8, 2, -9); c.bezierCurveTo(12, -9, 11, 2, 9, 5); c.bezierCurveTo(4, 12, -9, 9, -10, 0); c.fillStyle = '#fff6e0'; c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 4.2, 0, 7); c.fillStyle = '#ffae1c'; c.fill(); c.lineWidth = 1; c.stroke(); }
      c.restore();
      return h;
    }
    c.beginPath();
    if (what === 'lettuce') { c.moveTo(-r - 2, -1); for (let i = 0; i < 8; i++) c.quadraticCurveTo(-r + (i + 0.5) * (w / 8), i % 2 ? 2.4 : -h - 2.4, -r + (i + 1) * (w / 8), -1.2); c.lineTo(r, -h); c.lineTo(-r, -h); c.closePath(); c.fillStyle = '#7fc23a'; } else if (what === 'cheese') { c.moveTo(-r - 1, -h); c.lineTo(r + 1, -h); c.lineTo(r * 0.7, 0); c.lineTo(r * 0.3, -h * 0.4); c.lineTo(-r * 0.4, 2.2); c.lineTo(-r * 0.75, -h * 0.3); c.closePath(); c.fillStyle = '#ffc93a'; } else { c.roundRect(-r, -h, w, h, 1.6); c.fillStyle = { tomato: '#d92c22', beetroot: '#8c1549', pineapple: '#ffd640', egg: '#fff6e0' }[what]; }
    c.fill(); c.stroke();
    if (what === 'egg') { c.beginPath(); c.ellipse(1, -h, 4.2, 2.3, 0, 0, 7); c.fillStyle = '#ffae1c'; c.fill(); c.stroke(); }
    if (what === 'tomato' || what === 'pineapple') { c.fillStyle = 'rgba(255,240,200,.45)'; c.fillRect(-r + 2, -h + 0.7, w - 5, 1); }
    return h;
  }
  /** The whole thing, standing on (0, 0). `sway` bends the tower. */
  function sandwich(c, stack, w = 19, sway = 0) {
    const bread = (up) => { c.beginPath(); if (up) { c.moveTo(-w / 2 - 1, 0); c.bezierCurveTo(-w / 2 - 2, -9, w / 2 + 2, -9, w / 2 + 1, 0); } else c.roundRect(-w / 2 - 1, -4, w + 2, 4, [1, 1, 3, 3]); c.closePath(); c.fillStyle = up ? '#d98c3a' : '#e9b368'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = INK; c.stroke(); if (up) { c.fillStyle = CREAM; for (const [x, y] of [[-5, -4], [0, -5.4], [5, -4], [-2, -2.6], [3, -2.4]]) { c.beginPath(); c.ellipse(x, y, 0.9, 0.6, 0.4, 0, 7); c.fill(); } } };
    c.save(); bread(false); c.translate(0, -4);
    stack.forEach((what, i) => { const h = filling(c, what, w - ((i * 5) % 3)); c.translate(sway * 0.16, -h + 0.3); c.rotate(sway * 0.005); });
    bread(true);
    c.lineWidth = 1; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, -15); c.stroke(); c.beginPath(); c.arc(0, -15.5, 1.9, 0, 7); c.fillStyle = TEAL; c.fill(); c.stroke();
    c.restore();
  }

  // ---- Him -----------------------------------------------------------------------------------------
  /** The hero, 100 tall, feet on (0, 0). `back` is from behind. `stride` is how
   *  far through his step he is; `air` and `low` (0 to 1) are jumping and sliding. */
  function hero(c, { back = false, stride = 0, air = 0, low = 0, lean = 0, stack = [], sway = 0, throwing = 0 }) {
    const P = PIECES[look];
    const piece = (name, from = look) => { const i = art[`hero-${from}-${name}`], p = PIECES[from][name]; if (i) c.drawImage(i, p[0], p[1], p[2], p[3]); };
    if (!P) return;
    const step = Math.sin(stride), bob = Math.abs(Math.cos(stride)) * 3.4 * (1 - air) * (1 - low);
    c.save();
    c.imageSmoothingQuality = 'high';
    const tip = low * -1.02 + lean * 0.16 * (1 - low);
    c.translate(low * 26, 0); c.rotate(tip);
    c.translate(0, -bob - air * 2);
    c.save();
    if (back) c.scale(-1, 1);
    // Legs: the lifted one is drawn shorter, as if coming at you
    if (!back) piece('lining');
    for (const [name, side] of [['legA', 1], ['legB', -1]]) {
      const up = low ? (side > 0 ? 0.05 : 0.34) : air > 0.05 ? (side > 0 ? 0.42 : 0.2) * air : Math.max(0, step * side) * 0.44;
      const top = P.legA[1] + 6;
      c.save(); c.translate(0, top); c.scale(1 + up * 0.12, 1 - up); c.translate(0, -top); piece(name); c.restore();
    }
    const arm = (name, side, angle) => { c.save(); c.translate(side * 12.8, -83); c.rotate(angle); c.translate(-side * 12.8, 83); piece(name, look === 4 ? 1 : look); c.restore(); };
    const swing = look === 4 && !back ? 0 : step * 0.32;
    const flap = Math.sin(stride * 2) * 0.018;
    const raised = -2.86 + throwing * 1.5 - low * 0 + Math.sin(stride * 2) * 0.03;
    if (back) { arm('armL', -1, 0.16 + swing + low * 0.9 + air * 0.7); arm('armR', 1, raised); }
    c.save(); c.scale(1 + air * 0.13 + Math.abs(flap), 1); c.transform(1, 0, flap + sway * 0.004, 1, 0, 0);
    if (back) { c.scale(-1, 1); piece('back'); } else piece('front');
    c.restore();
    if (!back) { if (look !== 4) arm('armL', -1, 0.16 + swing + low * 0.9 + air * 0.7); arm('armR', 1, raised); }
    // His hand, where the raised arm ends
    const ax = 1.6, ay = 37.5, hx = 12.8 + ax * Math.cos(raised) - ay * Math.sin(raised), hy = -83 + ax * Math.sin(raised) + ay * Math.cos(raised);
    c.translate(hx, hy);
    if (back) c.scale(-1, 1);
    c.rotate(-tip * (back ? 1 : 1) * 0.9);
    sandwich(c, stack, 21, sway);
    c.restore();
    c.restore();
  }

  // ---- Her ---------------------------------------------------------------------------------------------
  // Pieces keep the places they had on the poster, which was 1536 wide.
  const BIRD = { 'ibis-wing-far': [227, 12, 750, 190], 'ibis-leg': [945, 425, 985, 445], 'ibis-head': [1004, 79, 1032, 245], 'ibis-body': [688, 160, 900, 330], 'ibis-wing-near': [1072, 298, 1090, 350] };
  const part = (c, name, angle = 0, dx = 0, dy = 0, size = 1) => {
    const img = art[name]; if (!img) return;
    const [x, y, px, py] = BIRD[name];
    c.save(); c.translate(px - 900 + dx, py - 330 + dy); c.rotate(angle); c.scale(size, size); c.drawImage(img, x - px, y - py, img.width / 1.3, img.height / 1.3); c.restore();
  };
  /** The bird, with her chest on (0, 0), about 1200 across the wings. */
  function ibis(c, { time = 0, stride = 0, head = 0, hx = 0, hy = 0, headSize = 1, noHead = false, foot = 0, spread = 0 }) {
    const flap = Math.sin(time * 5) * 0.1, step = Math.sin(stride);
    part(c, 'ibis-wing-far', flap + spread * 0.25);
    c.save(); c.translate(-120, 10); part(c, 'ibis-leg', 0.5 - step * 0.45, 0, -Math.max(0, -step) * 60); c.restore();
    part(c, 'ibis-leg', 0.35 + step * 0.45 - foot * 0.7, 0, -Math.max(0, step) * 60 - foot * 120);
    if (!noHead) part(c, 'ibis-head', head + Math.sin(time * 3.1) * 0.05, hx, hy, headSize);
    part(c, 'ibis-body');
    part(c, 'ibis-wing-near', -flap - spread * 0.25);
  }
  /** Her head coming down on (x, y) from a neck that starts at (nx, ny).
   *  `size` is the length of the beak. */
  function strike(c, x, y, nx, ny, size, flip = false) {
    const img = art['ibis-head']; if (!img) return;
    // On the picture the beak runs from (150, 110) to its tip at (524, 344).
    const k = size / 440, a = 0.62, f = flip ? -1 : 1;
    const tip = [524, 340], base = [40, 215];
    const bx = base[0] - tip[0], by = base[1] - tip[1];
    const X = x + f * k * (bx * Math.cos(a) - by * Math.sin(a)), Y = y + k * (bx * Math.sin(a) + by * Math.cos(a));
    c.lineCap = 'round';
    for (const [w, colour] of [[122, INK], [106, '#3a2f35'], [54, '#574a4e']]) {
      c.lineWidth = w * k; c.strokeStyle = colour; c.beginPath(); c.moveTo(nx, ny); c.quadraticCurveTo(X - f * size * 0.25, Y - size * 0.5, X + f * 14 * k, Y - 26 * k); c.stroke();
    }
    c.save(); c.translate(x, y); c.scale(f * k, k); c.rotate(a); c.drawImage(img, -tip[0], -tip[1]); c.restore();
  }

  return { art, prop, filling, sandwich, hero, ibis, strike, setLook, get ready() { return !waiting; }, tall: (name) => PROPS[name]?.[3] ?? THINGS[name] };
}
