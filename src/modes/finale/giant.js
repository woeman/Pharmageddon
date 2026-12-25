// Barnaby Glugg, at the size he thinks he is. Drawn in ink until his
// paintings in assets/finale have loaded.
import { INK } from '../../shared/sprites.js';
import { box, oval, poly, shape, words } from './stamps.js';

const SKIN = '#d98a5c', SHADE = '#7c3350', ROBE = '#3f8f4e', ROBE_DARK = '#1f4c3c', WOOD = '#c98a4a', GLOW = '#c6ff3d', TONIC = '#9a35d6';

/** Everything is placed around his mouth, at (0, 0), and he is `size` big. */
export function drawBody(c) {
  // Robe, chest and necklace
  shape(c, ROBE_DARK, (p) => { p.moveTo(-70, 60); p.bezierCurveTo(-190, 90, -250, 170, -270, 640); p.lineTo(270, 640); p.bezierCurveTo(250, 170, 190, 90, 70, 60); p.closePath(); }, 8);
  shape(c, SKIN, (p) => { p.moveTo(-46, 30); p.lineTo(-62, 82); p.quadraticCurveTo(-90, 260, 0, 470); p.quadraticCurveTo(90, 260, 62, 82); p.lineTo(46, 30); p.closePath(); }, 6);
  shape(c, SHADE, (p) => { p.moveTo(-46, 40); p.quadraticCurveTo(0, 104, 46, 40); p.lineTo(46, 62); p.quadraticCurveTo(0, 122, -46, 62); p.closePath(); }, 0);
  c.strokeStyle = SHADE; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 150); c.lineTo(0, 210); c.moveTo(-44, 188); c.quadraticCurveTo(-20, 212, -4, 200); c.moveTo(44, 188); c.quadraticCurveTo(20, 212, 4, 200); c.stroke();
  for (const side of [-1, 1]) {
    shape(c, ROBE, (p) => { p.moveTo(side * 58, 66); p.bezierCurveTo(side * 150, 90, side * 230, 150, side * 262, 640); p.lineTo(side * 30, 640); p.bezierCurveTo(side * 20, 480, side * 110, 260, side * 58, 66); p.closePath(); }, 7);
    c.strokeStyle = ROBE_DARK; c.lineWidth = 7; for (const k of [0, 1, 2]) { c.beginPath(); c.moveTo(side * (130 + k * 28), 170 + k * 22); c.quadraticCurveTo(side * (120 + k * 34), 330, side * (90 + k * 50), 620); c.stroke(); }
    c.strokeStyle = '#ff9a4c'; c.lineWidth = 6; c.beginPath(); c.moveTo(side * 96, 84); c.bezierCurveTo(side * 170, 100, side * 236, 170, side * 260, 420); c.stroke();
  }
  for (let i = -7; i <= 7; i++) shape(c, i % 2 ? WOOD : '#8d5426', oval(i * 11.5, 156 - i * i * 1.75, 9.5), 4);
  shape(c, '#ffd23c', oval(0, 184, 24), 5); shape(c, TONIC, oval(0, 184, 13), 3);
}
export function drawHead(c, { mouth = 'smile', full = 0, time = 0, calm = false }) {
  const puff = mouth === 'full' ? 1 : full * 0.75;
  shape(c, '#3a2118', oval(0, -186, 30, 28), 7); shape(c, '#e8347c', box(-18, -166, 36, 13, 5), 4); // topknot
  for (const s of [-1, 1]) shape(c, SKIN, oval(s * 80, -52, 15, 23), 6);
  shape(c, SKIN, (p) => { p.moveTo(-76, -80); p.bezierCurveTo(-82, -176, 82, -176, 76, -80); p.bezierCurveTo(80 + puff * 46, -20, 62 + puff * 34, 44, 0, 56); p.bezierCurveTo(-62 - puff * 34, 44, -80 - puff * 46, -20, -76, -80); }, 8);
  shape(c, '#3a2118', (p) => { p.moveTo(-80, -70); p.bezierCurveTo(-92, -188, 92, -188, 80, -70); p.bezierCurveTo(66, -128, 30, -136, 0, -138); p.bezierCurveTo(-30, -136, -66, -128, -80, -70); }, 6);
  shape(c, '#3a2118', (p) => { p.moveTo(-70, -20); p.bezierCurveTo(-64 - puff * 30, 66, -20, 86, 0, 88); p.bezierCurveTo(20, 86, 64 + puff * 30, 66, 70, -20); p.bezierCurveTo(48, 0, 30, -22, 0, -20); p.bezierCurveTo(-30, -22, -48, 0, -70, -20); }, 6); // beard
  const blink = !calm && Math.sin(time * 0.9) > 0.985;
  for (const s of [-1, 1]) {
    shape(c, '#3a2118', poly([s * 14, -92], [s * 58, -106], [s * 60, -96], [s * 16, -82]), 3);
    if (blink) { shape(c, SHADE, box(s * 36 - 20, -68, 40, 5, 2), 0); continue; }
    const glow = c.createRadialGradient(s * 36, -64, 4, s * 36, -64, 44); glow.addColorStop(0, 'rgba(198,255,61,.85)'); glow.addColorStop(1, 'rgba(198,255,61,0)');
    c.fillStyle = glow; c.fillRect(s * 36 - 44, -108, 88, 88);
    shape(c, GLOW, (p) => { p.moveTo(s * 36 - 22, -58); p.quadraticCurveTo(s * 36, -86, s * 36 + 22, -58); p.quadraticCurveTo(s * 36, -50, s * 36 - 22, -58); }, 5);
  }
  shape(c, SHADE, poly([-7, -30], [0, -56], [9, -28]), 0);
  drawMouth(c, mouth, time);
}
/** Only his mouth, so it can also go over a painting. */
export function drawMouth(c, mouth, time = 0) {
  if (mouth === 'full') shape(c, '#7d2a3e', oval(0, 6, 13, 8), 5);
  else if (mouth === 'open') {
    shape(c, '#3b0f2b', oval(0, 14, 40, 34), 7); shape(c, '#fff', box(-24, -17, 48, 11, 4), 3);
    c.save(); c.beginPath(); c.ellipse(0, 14, 36, 30, 0, 0, Math.PI * 2); c.clip();
    shape(c, TONIC, (p) => { p.moveTo(-50, 60); p.lineTo(-50, 14); for (let x = -50; x <= 50; x += 10) p.lineTo(x, 14 + Math.sin(x * 0.12 + time * 7) * 5); p.lineTo(50, 60); p.closePath(); }, 4, '#e9c8ff');
    for (let i = 0; i < 4; i++) { const k = (time * 0.9 + i / 4) % 1; shape(c, null, oval(-22 + i * 15, 40 - k * 40, 3 + i), 3, '#fff'); }
    c.restore();
  } else if (mouth === 'spit') shape(c, '#3b0f2b', oval(0, 10, 30, 28), 8);
  else { shape(c, '#fff', (p) => { p.moveTo(-34, -8); p.quadraticCurveTo(0, 10, 34, -8); p.quadraticCurveTo(26, 24, 0, 25); p.quadraticCurveTo(-26, 24, -34, -8); }, 5); shape(c, null, (p) => { p.moveTo(-12, 0); p.lineTo(-11, 21); p.moveTo(12, 0); p.lineTo(11, 21); }, 3); }
}
/** An arm from the shoulder to a hand. */
export function drawArm(c, from, hand) {
  const elbow = { x: (from.x + hand.x) / 2 + Math.sign(from.x) * 46, y: Math.max(from.y, hand.y) * 0.5 + (from.y + hand.y) * 0.25 + 60 };
  c.lineCap = c.lineJoin = 'round';
  const limb = (wide, colour, a, b, d) => { c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(b.x, b.y, d.x, d.y); c.lineWidth = wide; c.strokeStyle = colour; c.stroke(); };
  limb(58, INK, from, elbow, hand); limb(44, SKIN, from, elbow, hand);
  const mid = { x: from.x * 0.25 + elbow.x * 0.5 + hand.x * 0.25, y: from.y * 0.25 + elbow.y * 0.5 + hand.y * 0.25 }, near = { x: (from.x + elbow.x) / 2, y: (from.y + elbow.y) / 2 };
  limb(102, INK, from, near, mid); limb(86, ROBE, from, near, mid);
}
export function drawHand(c, x, y) {
  shape(c, SKIN, oval(x, y, 34, 30), 6);
  for (let i = 0; i < 4; i++) shape(c, SKIN, box(x - 34, y - 27 + i * 14, 34, 14, 7), 4);
}
/** The master batch. Its label comes off in strips, 1 (whole) to 0 (gone). */
export function drawBottle(c, strips) {
  shape(c, '#5b1a86', (p) => { p.roundRect(-46, -58, 92, 150, 20); p.roundRect(-18, -98, 36, 46, 4); }, 8);
  shape(c, TONIC, box(-39, -34, 78, 118, 15), 0);
  shape(c, '#e0b0ff', box(-36, -46, 9, 116, 4), 0); shape(c, '#c98a4a', box(-20, -112, 40, 22, 5), 6);
  shape(c, '#e9e2f2', box(-40, -22, 80, 94, 3), 4);
  words(c, 'FOR G_RGL', 0, -4, 17, { fill: '#c4163f', line: 0, wide: 72 }); words(c, 'NG ONLY', 0, 18, 17, { fill: '#c4163f', line: 0 });
  words(c, 'DO NOT SW', 0, 42, 14, { fill: INK, line: 0 }); words(c, '(turn over)', 0, 60, 10, { fill: INK, line: 0, font: 'Barlow', weight: 700 });
  strips.forEach((left, i) => {
    if (left <= 0) return;
    const y = -24 + i * 33, curl = (1 - left) * 34;
    shape(c, ['#ffd23c', '#ff8a4c', '#ffd23c'][i], (p) => { p.moveTo(-42, y); p.lineTo(42 - curl, y); p.quadraticCurveTo(46 - curl, y + 17, 42 - curl * 1.3, y + 33); p.lineTo(-42, y + 33); p.closePath(); }, 4);
    if (curl > 2) shape(c, '#fff6e6', oval(42 - curl, y + 16, 6, 17), 3);
    words(c, ['VIVA', 'GLUG', '100% YES'][i], -curl * 0.4, y + 17, 21, { fill: INK, line: 0, wide: 74 - curl });
  });
}
