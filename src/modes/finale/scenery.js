// What stands still: the sky, the city in front of him, and the pharmacy roof.
// Each is painted once per screen size (and per phase for the sky).
import { box, oval, poly, shape } from './stamps.js';

const canvasOf = (wide, tall) => { const el = document.createElement('canvas'); el.width = wide; el.height = tall; return el; };
const noise = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/** `room` is the screen in field units: { left, right, top, scale }. */
export function paintSky(wide, tall, room, look, art) {
  const el = canvasOf(wide, tall), c = el.getContext('2d');
  c.scale(room.scale, room.scale); c.translate(-room.left, -room.top);
  const full = room.right - room.left, middle = (room.left + room.right) / 2;
  const sky = c.createLinearGradient(0, 0, 0, 820);
  sky.addColorStop(0, look.deep); sky.addColorStop(0.62, look.sky); sky.addColorStop(1, look.deep);
  c.fillStyle = sky; c.fillRect(room.left, room.top, full, 1000 - room.top);
  if (art) { // the storm is painted: only lean its colours towards the phase
    const size = Math.max(full / art.width, (820 - room.top) / art.height);
    c.globalAlpha = 0.9; c.drawImage(art, middle - (art.width * size) / 2, room.top, art.width * size, art.height * size); c.globalAlpha = 1;
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = look.sky; c.fillRect(room.left, room.top, full, 900); c.globalCompositeOperation = 'source-over';
  } else {
    for (let i = 0; i < 26; i++) { // speed lines from behind him, like a cover
      const a = (i / 26) * Math.PI * 2, wide2 = 0.045 + noise(i) * 0.05;
      c.globalAlpha = 0.13; shape(c, look.glow, poly([middle, 330], [middle + Math.cos(a) * 1600, 330 + Math.sin(a) * 1600], [middle + Math.cos(a + wide2) * 1600, 330 + Math.sin(a + wide2) * 1600]), 0);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 9; i++) cloud(c, room.left + noise(i + 3) * full, 90 + noise(i + 40) * 330, 60 + noise(i + 9) * 80, look.deep);
  }
  const halo = c.createRadialGradient(middle, 340, 60, middle, 340, 520);
  halo.addColorStop(0, `${look.glow}cc`); halo.addColorStop(1, `${look.glow}00`);
  c.fillStyle = halo; c.fillRect(room.left, room.top, full, 1000);
  return el;
}
function cloud(c, x, y, size, colour) {
  c.globalAlpha = 0.5;
  shape(c, colour, (p) => { for (let i = 0; i < 5; i++) { p.moveTo(x + (i - 2) * size * 0.5 + size * 0.4, y); p.arc(x + (i - 2) * size * 0.5, y - (2 - Math.abs(i - 2)) * size * 0.16, size * 0.4, 0, Math.PI * 2); } }, 0);
  c.globalAlpha = 1;
}

/** The river and the city, up to his waist. */
export function paintCity(wide, tall, room, look) {
  const el = canvasOf(wide, tall), c = el.getContext('2d');
  c.scale(room.scale, room.scale); c.translate(-room.left, -room.top);
  const full = room.right - room.left, near = 830;
  for (const [row, base, colour, lit] of [[0, 640, `${look.deep}`, '#ff9a4c'], [1, 700, '#170a2c', '#ffd23c']]) {
    let x = room.left - 20, n = row * 50;
    while (x < room.right + 20) {
      const w = 34 + noise(n) * 44, h = 20 + noise(n + 7) * (row ? 90 : 130) * (0.4 + 0.6 * Math.abs((x - room.left) / full - 0.5) * 2);
      const top = base - h;
      shape(c, colour, box(x, top, w, near - top), 3, row ? '#000' : '#2a0f3c');
      if (noise(n + 21) > 0.6) shape(c, colour, box(x + w * 0.4, top - 22, 4, 24), 0);
      c.fillStyle = lit;
      for (let wy = top + 9; wy < base + 20; wy += 13) for (let wx = x + 7; wx < x + w - 7; wx += 10) if (noise(wx * 3 + wy) > 0.7) { c.globalAlpha = 0.5; c.fillRect(wx, wy, 4, 6); }
      c.globalAlpha = 1;
      x += w + 3; n++;
    }
  }
  // Dark towards the roof, so everything falling past stands out
  const veil = c.createLinearGradient(0, 470, 0, 830);
  veil.addColorStop(0, 'rgba(16,7,32,0)'); veil.addColorStop(0.55, 'rgba(16,7,32,.72)'); veil.addColorStop(1, 'rgba(16,7,32,.9)');
  c.fillStyle = veil; c.fillRect(room.left, 470, full, 530);
  return el;
}

/** The pharmacy roof he stands on. */
export function paintRoof(wide, tall, room) {
  const el = canvasOf(wide, tall), c = el.getContext('2d');
  c.scale(room.scale, room.scale); c.translate(-room.left, -room.top);
  const full = room.right - room.left, middle = (room.left + room.right) / 2;
  shape(c, '#241540', box(room.left - 10, 796, full + 20, 220), 5);
  const deck = c.createLinearGradient(0, 796, 0, 925);
  deck.addColorStop(0, '#35205c'); deck.addColorStop(1, '#4b2d78');
  c.fillStyle = deck; c.fillRect(room.left, 799, full, 126);
  c.strokeStyle = 'rgba(20,8,38,.45)'; c.lineWidth = 2.5; c.beginPath();
  for (const y of [822, 852, 888]) { c.moveTo(room.left, y); c.lineTo(room.right, y); }
  for (let x = -20; x <= 20; x++) { c.moveTo(middle + x * 74, 799); c.lineTo(middle + x * 92, 925); }
  c.stroke();
  shape(c, '#ff8a4c', box(room.left - 10, 793, full + 20, 7), 3); // the last of the sun on the back edge
  for (const side of [room.left + full * 0.08, room.right - full * 0.1]) { shape(c, '#2b1a4a', box(side - 22, 762, 44, 36, 4), 4); shape(c, '#4b2d78', oval(side, 764, 20, 6), 3); }
  shape(c, '#170b2b', box(room.left - 10, 922, full + 20, 100), 5);
  return el;
}
