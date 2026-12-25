// Everything small that flies about, drawn once each and kept as a picture.
// He throws warm, cream-coloured things with a hot rim. Teal is always medicine.
import { INK } from '../../shared/sprites.js';

const HOT = '#ff5a3c', CREAM = '#fff1d2', TEAL = '#2fe0cc';

export function shape(c, fill, path, line = 4, ink = INK) {
  c.beginPath(); path(c);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.lineWidth = line; c.lineJoin = 'round'; c.strokeStyle = ink; c.stroke(); }
}
export const oval = (x, y, rx, ry = rx, a = 0) => (c) => c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
export const box = (x, y, w, h, r = 0) => (c) => c.roundRect(x, y, w, h, r);
export const poly = (...points) => (c) => { points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
export function words(c, text, x, y, size, { fill = '#fff', ink = INK, line = size * 0.22, font = 'Bangers', weight = 400, align = 'center', wide } = {}) {
  c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (line) { c.lineWidth = line; c.strokeStyle = ink; c.strokeText(text, x, y, wide); }
  c.fillStyle = fill; c.fillText(text, x, y, wide);
}
/** The hot rim that marks something as his. */
const rim = (c, path, wide = 11) => shape(c, null, path, wide, HOT);

const DRAW = {
  letter(c, ch) { // a wooden bead off his necklace, with a letter on it
    rim(c, oval(0, 0, 15)); shape(c, '#f3c98a', oval(0, 0, 15), 5); shape(c, CREAM, oval(0, 0, 10.5), 0);
    words(c, ch, 0, 1.5, 21, { fill: INK, line: 0 });
  },
  cup(c) {
    rim(c, oval(0, 0, 16)); shape(c, '#fff', oval(0, 0, 16), 4.5); shape(c, '#8a4b22', oval(0, 0, 10.5), 3);
    shape(c, CREAM, (p) => { p.moveTo(0, 7); p.bezierCurveTo(-11, -1, -5, -8, 0, -3); p.bezierCurveTo(5, -8, 11, -1, 0, 7); }, 0);
  },
  egg(c) { rim(c, oval(0, 0, 13, 16.5)); shape(c, '#fffaf0', oval(0, 0, 13, 16.5), 4.5); shape(c, '#e3cfae', oval(3, 7, 7, 5, -0.5), 0); shape(c, '#fff', oval(-5, -7, 3, 4.5, 0.4), 0); },
  avo(c) {
    const toast = (p) => { p.moveTo(-18, 18); p.lineTo(-18, -4); p.bezierCurveTo(-30, -24, 30, -24, 18, -4); p.lineTo(18, 18); p.closePath(); };
    rim(c, toast); shape(c, '#d18a3f', toast, 5); shape(c, '#9ccb3d', oval(0, 1, 13, 12), 3);
    for (const [x, y] of [[-5, -3], [4, 2], [-2, 7], [6, -5]]) shape(c, '#e7ff9a', oval(x, y, 2.4), 0);
  },
  bill(c) {
    const sheet = poly([-15, -19], [15, -19], [15, 15], [9, 20], [3, 15], [-3, 20], [-9, 15], [-15, 20]);
    rim(c, sheet); shape(c, CREAM, sheet, 4.5); words(c, '$', 0, -6, 19, { fill: '#c4163f', line: 0 });
    for (const y of [5, 10]) shape(c, '#7a6a8c', box(-9, y, 18, 2.4), 0);
  },
  tonic(c) {
    const glass = (p) => { p.roundRect(-13, -10, 26, 32, 7); p.roundRect(-6, -24, 12, 16, 2); };
    rim(c, glass); shape(c, '#9a35d6', glass, 5); shape(c, CREAM, box(-9, 0, 18, 13, 2), 3); words(c, 'VG', 0, 7, 11, { fill: INK, line: 0 }); shape(c, '#d79bff', box(-9, -6, 4, 5, 2), 0);
  },
  bubble(c) {
    rim(c, oval(0, 0, 20), 8); shape(c, 'rgba(160,96,216,.75)', oval(0, 0, 20), 4, '#fff'); shape(c, '#fff', oval(-8, -8, 5, 3.4, -0.7), 0);
  },
  dose(c) {
    const glow = c.createLinearGradient(0, -20, 0, 34);
    glow.addColorStop(0, '#5effe2'); glow.addColorStop(1, 'rgba(94,255,226,0)');
    shape(c, glow, (p) => { p.moveTo(-6, -12); p.lineTo(6, -12); p.lineTo(0, 34); p.closePath(); }, 0);
    shape(c, TEAL, box(-6, -20, 12, 25, 6), 3.5); shape(c, '#fff', box(-6, -8, 12, 13, 6), 0); shape(c, null, box(-6, -20, 12, 25, 6), 3.5);
  },
  tag(c) { DRAW.dose(c); shape(c, '#ff8a1f', box(-12, 2, 24, 14, 4), 3); words(c, '2 FOR 1', 0, 9.5, 8.5, { fill: '#fff', line: 0 }); },
};
const ROOM = { letter: 24, cup: 25, egg: 25, avo: 29, bill: 28, tonic: 34, bubble: 27, dose: 38, tag: 38 };

/** Pictures of all of them, at the size the screen needs. */
export function createStamps() {
  let kept = new Map(), scale = 1;
  const make = (wide, tall, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.ceil(wide * scale)); canvas.height = Math.max(1, Math.ceil(tall * scale));
    const c = canvas.getContext('2d');
    c.scale(scale, scale); c.translate(wide / 2, tall / 2);
    draw(c);
    return { canvas, wide, tall };
  };
  const keep = (key, wide, tall, draw) => {
    if (!kept.has(key)) {
      // Lines of print and shopfronts are one of a kind, so let old ones go
      if (kept.size > 150) for (const old of kept.keys()) if (/^(strip|shop)/.test(old)) kept.delete(old);
      kept.set(key, make(wide, tall, draw));
    }
    return kept.get(key);
  };
  const put = (c, s, x, y, turn = 0, size = 1) => {
    if (!turn && size === 1) { c.drawImage(s.canvas, x - s.wide / 2, y - s.tall / 2, s.wide, s.tall); return; }
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); c.drawImage(s.canvas, -s.wide / 2, -s.tall / 2, s.wide, s.tall); c.restore();
  };
  return {
    keep, put,
    /** The screen changed: everything has to be drawn again, `s` pixels to the unit. */
    size(s) { if (s !== scale) { scale = s; kept = new Map(); } },
    small(c, kind, x, y, turn = 0, size = 1, ch = '') { const r = ROOM[kind]; put(c, keep(kind + ch, r * 2, r * 2, (d) => DRAW[kind](d, ch)), x, y, turn, size); },
    /** A strip of the contract. `s` is the line, `s.wide` its length. */
    strip(c, s) {
      put(c, keep(`strip${s.id}`, s.wide + 12, 42, (d) => {
        const w = s.wide, torn = [];
        for (let i = 0; i <= 4; i++) torn.push([w / 2 - (i % 2) * 5, -15 + i * 7.5]);
        for (let i = 4; i >= 0; i--) torn.push([-w / 2 + (i % 2) * 5, -15 + i * 7.5]);
        shape(d, null, poly(...torn), 9, HOT); shape(d, CREAM, poly(...torn), 4);
        words(d, s.text.trim(), 0, 1, 23, { fill: '#1d1026', line: 0, font: 'Barlow', weight: 700, wide: w - 16 });
      }), s.x, s.y);
    },
    clause(c, s) {
      put(c, keep(`clause${s.text}${s.wide}`, s.wide + 30, 60, (d) => {
        const w = s.wide / 2;
        shape(d, 'rgba(94,255,226,.28)', box(-w - 12, -27, w * 2 + 24, 54, 27), 0);
        shape(d, '#0b8f86', box(-w, -17, w * 2, 34, 17), 4, '#d8fff8');
        words(d, s.text, 0, 1.5, 20, { fill: '#fff', line: 0, wide: w * 2 - 18 });
      }), s.x, s.y, 0, 1 + Math.sin(s.t * 6) * 0.03);
    },
    shop(c, s, x, y, dark) {
      put(c, keep(`shop${s.no}`, 156, 136, (d) => {
        shape(d, '#e9d7ff', box(-66, -46, 132, 106, 4), 5); shape(d, '#3b2a6a', box(-54, -4, 62, 44, 3), 4); shape(d, '#6fd9ff', box(-49, 1, 22, 34), 0); shape(d, '#5a2c86', box(20, -4, 34, 64, 3), 4); shape(d, '#ffd23c', oval(47, 30, 3), 0);
        for (let i = 0; i < 6; i++) shape(d, i % 2 ? '#fff' : '#e8347c', (p) => { const w = 25; p.moveTo(-75 + i * w, -34); p.lineTo(-50 + i * w, -34); p.lineTo(-50 + i * w, -14); p.arc(-62.5 + i * w, -14, 12.5, 0, Math.PI); p.closePath(); }, 3.5);
        shape(d, INK, box(-70, -62, 140, 28, 4), 4); words(d, `CHEMIST No. ${s.no}`, 0, -47, 19, { fill: '#ffd23c', line: 0, wide: 128 });
        words(d, 'OPEN SOON', -23, 19, 13, { fill: CREAM, line: 0 });
      }), x, y - 60, dark);
    },
  };
}
