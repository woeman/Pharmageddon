// Everybody and everything on the road, built from a few dozen flat faces each.
import { mat, Shape, BONES } from './gl.js';

// ---- Pictures for the shared sheet -------------------------------------------------
const dots = (c, w, h, colours, many, size = 1) => { for (let i = 0; i < many; i++) { c.fillStyle = colours[i % colours.length]; c.fillRect((i * 37 + (i * i) % 23) % w, (i * 53 + (i * i * 3) % 29) % h, size, size); } };
const fill = (c, colour, x, y, w, h) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
function words(c, text, x, y, size, colour, wide = 999) { c.fillStyle = colour; c.font = `${size}px Bungee, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y, wide); }

function face(c, { skin, dark, sick, brow = '#2b1b1b', beard = null, glasses = false, zinc = null, burnt = false }) {
  fill(c, skin, 0, 0, 32, 32);
  if (burnt) fill(c, sick ? '#b98a4a' : '#ee8a6a', 6, 16, 20, 6);
  if (sick) {
    fill(c, dark, 5, 9, 9, 9); fill(c, dark, 18, 9, 9, 9);
    fill(c, '#ffe45c', 6, 10, 7, 7); fill(c, '#ffe45c', 19, 10, 7, 7);
    fill(c, '#2a1a10', 8, 11, 2, 3); fill(c, '#2a1a10', 22, 13, 2, 3);
    fill(c, dark, 15, 16, 3, 4); fill(c, '#3a1220', 9, 22, 14, 7); fill(c, '#e9e2b8', 11, 22, 3, 2); fill(c, '#e9e2b8', 18, 27, 3, 2);
    fill(c, brow, 5, 6, 8, 2); fill(c, brow, 20, 7, 7, 2);
  } else {
    fill(c, '#fff', 7, 11, 6, 5); fill(c, '#fff', 19, 11, 6, 5); fill(c, '#2a1a10', 9, 11, 3, 5); fill(c, '#2a1a10', 20, 11, 3, 5);
    fill(c, brow, 6, 7, 8, 2); fill(c, brow, 18, 7, 8, 2); fill(c, dark, 15, 16, 3, 4);
    fill(c, '#7a2230', 9, 22, 14, 5); fill(c, '#fff', 10, 22, 12, 2);
  }
  if (beard) { fill(c, beard, 8, 19, 16, 3); fill(c, beard, 7, 20, 3, 4); fill(c, beard, 22, 20, 3, 4); }
  if (zinc) fill(c, zinc, 13, 15, 7, 4);
  if (glasses) { fill(c, '#20162c', 5, 10, 10, 7); fill(c, '#20162c', 17, 10, 10, 7); fill(c, '#20162c', 14, 11, 4, 2); fill(c, '#7d6cff', 7, 11, 4, 2); fill(c, '#7d6cff', 19, 11, 4, 2); }
}
const flowers = (base, petal, eye) => (c, w, h) => { fill(c, base, 0, 0, w, h); for (const [x, y] of [[5, 5], [20, 9], [10, 19], [26, 24], [2, 28], [18, 30]]) { fill(c, petal, x - 3, y - 1, 7, 3); fill(c, petal, x - 1, y - 3, 3, 7); fill(c, eye, x, y, 1, 1); } };
const vest = (base) => (c, w, h) => { fill(c, base, 0, 0, w, h); fill(c, '#f3f6d0', 5, 0, 4, h); fill(c, '#f3f6d0', w - 9, 0, 4, h); fill(c, '#f3f6d0', 0, h - 12, w, 5); };

/** Paint every tile. `faces` are the hero's four, already loaded. */
export function paintSheet(sheet, faces) {
  const t = {};
  t.white = sheet.tile(4, 4, (c) => fill(c, '#fff', 0, 0, 4, 4));
  faces.forEach((img, i) => { t[`him${i + 1}`] = sheet.tile(48, 64, (c) => { fill(c, '#ffd2b0', 0, 0, 48, 64); if (img) c.drawImage(img, 0, 0); }); });
  // The back of the coat, one for each look
  t.back1 = sheet.tile(64, 64, (c) => { fill(c, '#ffffff', 0, 0, 64, 64); fill(c, '#dfe3f2', 31, 0, 2, 64); fill(c, '#e9ecf6', 0, 0, 64, 5); fill(c, '#2fd8c8', 26, 14, 12, 28); fill(c, '#2fd8c8', 18, 22, 28, 12); });
  t.back2 = sheet.tile(64, 64, (c) => { fill(c, '#ffffff', 0, 0, 64, 64); for (let i = 0; i < 64; i++) { const y = 26 + Math.abs((i % 32) - 16); fill(c, '#6a2fd0', i, y - 12, 1, 6); fill(c, '#18c4b4', i, y - 6, 1, 7); fill(c, '#ffcf2a', i, y + 1, 1, 6); } words(c, 'HE IS', 32, 9, 13, '#3a1a7a'); words(c, 'THE BUS', 32, 56, 13, '#3a1a7a', 60); });
  t.back3 = sheet.tile(64, 64, (c) => { fill(c, '#fffdf6', 0, 0, 64, 64); for (const x of [0, 60]) fill(c, '#f2b632', x, 0, 4, 64); fill(c, '#f2b632', 0, 0, 64, 4); fill(c, '#6a2fd0', 14, 12, 36, 36); fill(c, '#18c4b4', 18, 16, 28, 28); fill(c, '#fff', 28, 19, 8, 22); fill(c, '#fff', 21, 26, 22, 8); fill(c, '#f2b632', 10, 50, 44, 3); });
  const blossom = (c, x, y) => { fill(c, '#8a52e8', x - 2, y - 2, 5, 5); fill(c, '#c9a2ff', x - 1, y - 1, 3, 3); fill(c, '#ffe08a', x, y, 1, 1); };
  t.back4 = sheet.tile(64, 64, (c) => { fill(c, '#fffdf6', 0, 0, 64, 64); for (const x of [0, 60]) fill(c, '#ffc53a', x, 0, 4, 64); fill(c, '#ffc53a', 0, 0, 64, 5); for (let i = 0; i < 40; i++) fill(c, '#c98a1e', 14 + i * 0.6, 62 - i * 1.3, 4, 3); for (const [x, y] of [[20, 44], [30, 30], [40, 14], [27, 18], [46, 24], [15, 30], [38, 38], [48, 40], [12, 14], [33, 9], [24, 54], [52, 52]]) blossom(c, x, y); });
  t.hem4 = sheet.tile(64, 64, (c) => { fill(c, '#fffdf6', 0, 0, 64, 64); fill(c, '#ffc53a', 0, 56, 64, 8); for (let i = 0; i < 15; i++) blossom(c, 6 + (i * 23) % 54, 6 + (i * 17) % 44); });
  t.shell = sheet.tile(32, 32, (c) => { fill(c, '#18b5a6', 0, 0, 32, 32); c.fillStyle = '#6a2fd0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(32, 0); c.lineTo(0, 22); c.fill(); c.strokeStyle = '#ffcf2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 23); c.lineTo(32, 1); c.stroke(); });
  // Clothes
  t.floral1 = sheet.tile(32, 32, flowers('#ff5aa0', '#fff', '#ffcf2a')); t.floral2 = sheet.tile(32, 32, flowers('#ff9a2a', '#fff3c8', '#d8302a')); t.floral3 = sheet.tile(32, 32, flowers('#7a4be0', '#ffd0ff', '#ffcf2a'));
  t.hivis = sheet.tile(32, 32, vest('#ff7a1a')); t.council = sheet.tile(32, 32, vest('#e4f03a'));
  t.shirt = sheet.tile(32, 32, (c) => { fill(c, '#eef2ff', 0, 0, 32, 32); fill(c, '#c2cbe6', 15, 0, 2, 32); fill(c, '#d8364a', 13, 0, 6, 24); });
  t.shirtB = sheet.tile(32, 32, (c) => { fill(c, '#9fd0ff', 0, 0, 32, 32); fill(c, '#7ab0e6', 15, 0, 2, 32); fill(c, '#2a3a80', 13, 0, 6, 24); });
  t.blouse = sheet.tile(32, 32, (c) => { fill(c, '#ffe9b0', 0, 0, 32, 32); for (let i = 0; i < 32; i += 6) fill(c, '#e0a24a', 0, i, 32, 2); });
  t.rugby = sheet.tile(32, 32, (c) => { fill(c, '#7a1f3d', 0, 0, 32, 32); fill(c, '#f5d23a', 0, 20, 32, 7); });
  t.five = sheet.tile(32, 32, (c) => { fill(c, '#7a1f3d', 0, 0, 32, 32); words(c, '5', 16, 17, 30, '#ffe45c'); });
  t.singlet = sheet.tile(32, 32, (c) => { fill(c, '#ff4f9a', 0, 0, 32, 32); fill(c, '#fff', 0, 12, 32, 5); fill(c, '#33206a', 0, 17, 32, 5); });
  t.driver = sheet.tile(32, 32, (c) => { fill(c, '#7fb2e5', 0, 0, 32, 32); fill(c, '#23315f', 13, 0, 6, 26); fill(c, '#ffd23c', 22, 8, 6, 3); });
  t.hood = sheet.tile(32, 32, (c) => { fill(c, '#3a3f55', 0, 0, 32, 32); fill(c, '#2a2d40', 8, 18, 16, 9); fill(c, '#e8e8f0', 13, 0, 1, 10); fill(c, '#e8e8f0', 18, 0, 1, 10); });
  const SICK = '#8fc04e', DARK = '#557f32';
  t.ill = sheet.tile(32, 32, (c) => face(c, { skin: SICK, dark: DARK, sick: true }));
  t.illBurnt = sheet.tile(32, 32, (c) => face(c, { skin: SICK, dark: DARK, sick: true, burnt: true, glasses: true, zinc: '#fff' }));
  t.illBeard = sheet.tile(32, 32, (c) => face(c, { skin: SICK, dark: DARK, sick: true, beard: '#4a3a2a' }));
  t.illGrey = sheet.tile(32, 32, (c) => face(c, { skin: SICK, dark: DARK, sick: true, beard: '#e4e2ea', brow: '#e4e2ea' }));
  for (const [i, skin, dark] of [[1, '#f0c39a', '#c98a66'], [2, '#c98d5e', '#96603a'], [3, '#8c5a3a', '#5f3a24'], [4, '#e2a878', '#b57a50']]) t[`well${i}`] = sheet.tile(32, 32, (c) => face(c, { skin, dark }));
  t.wellBurnt = sheet.tile(32, 32, (c) => face(c, { skin: '#f4a98a', dark: '#cf6f58', burnt: true, glasses: true, zinc: '#fff' }));
  t.wellBeard = sheet.tile(32, 32, (c) => face(c, { skin: '#e2a878', dark: '#b57a50', beard: '#4a3a2a' }));
  t.wellGrey = sheet.tile(32, 32, (c) => face(c, { skin: '#e2b088', dark: '#b5825a', beard: '#f1eff6', brow: '#d4d2dc' }));

  // Buses
  const side = (open) => (c, w, h) => {
    fill(c, '#fff1d8', 0, 0, w, h); fill(c, '#6a34b8', 0, 44, w, 12); fill(c, '#ff8a1f', 0, 38, w, 6); fill(c, '#3a1d66', 0, 58, w, 6);
    for (let x = 4; x < w - 8; x += 20) { fill(c, '#1f1a3a', x, 8, 17, 22); fill(c, open ? '#ffe9a0' : '#3d4f96', x + 1, 9, 15, 20); if (!open) { fill(c, '#7d9be0', x + 2, 10, 5, 8); fill(c, '#5a74c4', x + 7, 14, 4, 6); } }
    dots(c, w, h, ['#e6d3b4', '#c9b48e'], 30);
  };
  t.busSide = sheet.tile(128, 64, side(false)); t.busSideLit = sheet.tile(128, 64, side(true));
  const signs = ['NOT IN SERVICE', 'SORRY', 'NOPE', 'ASK AGAIN'], ads = [['VIVAGLUG', 'FEEL ALIVE AGAIN!', '#a6e02a', '#1d4a1a'], ['MISSING YOUR BUS?', 'SO IS YOUR BUS', '#ff5aa0', '#fff'], ['LEARN TO DRIVE', 'WE NEVER DID', '#2a7ae0', '#fff'], ['THIS SPACE', 'IS ALSO LATE', '#ffd23c', '#3a1a5a']];
  t.busBack = signs.map((sign, i) => sheet.tile(64, 80, (c) => {
    fill(c, '#fff1d8', 0, 0, 64, 80); fill(c, '#14101f', 4, 3, 56, 11); words(c, sign, 32, 9, 8, '#ffb52a', 54);
    fill(c, '#1f1a3a', 7, 16, 50, 20); fill(c, '#3d4f96', 9, 18, 46, 16); fill(c, '#7d9be0', 11, 19, 12, 8);
    const [a, b, bg, ink] = ads[i]; fill(c, bg, 7, 39, 50, 21); words(c, a, 32, 46, 9, ink, 46); words(c, b, 32, 55, 7, ink, 46);
    fill(c, '#6a34b8', 0, 62, 64, 10); fill(c, '#3a1d66', 0, 72, 64, 8); fill(c, '#e8203a', 3, 63, 9, 7); fill(c, '#e8203a', 52, 63, 9, 7); fill(c, '#ffb52a', 13, 63, 5, 7); fill(c, '#ffb52a', 46, 63, 5, 7); fill(c, '#f4f4e0', 24, 73, 16, 5);
  }));
  t.busFront = sheet.tile(64, 80, (c) => { fill(c, '#fff1d8', 0, 0, 64, 80); fill(c, '#14101f', 4, 3, 56, 12); words(c, 'SORRY', 32, 9, 11, '#ffb52a'); fill(c, '#1f1a3a', 5, 17, 54, 32); fill(c, '#33407c', 7, 19, 50, 28); fill(c, '#8fb52e', 14, 27, 10, 11); fill(c, '#ffe45c', 16, 30, 2, 2); fill(c, '#ffe45c', 20, 30, 2, 2); fill(c, '#6a34b8', 0, 52, 64, 18); fill(c, '#3a1d66', 0, 70, 64, 10); fill(c, '#fff7c0', 5, 56, 12, 9); fill(c, '#fff7c0', 47, 56, 12, 9); fill(c, '#20162c', 24, 57, 16, 8); });
  t.inHere = sheet.tile(64, 14, (c) => { fill(c, '#0d2a1a', 0, 0, 64, 14); words(c, 'OPEN', 32, 8, 12, '#9dff6a'); });
  t.chevron = sheet.tile(32, 32, (c) => { fill(c, '#4a3f55', 0, 0, 32, 32); for (const y of [2, 13, 24]) for (let i = 0; i < 16; i++) { fill(c, '#ffe45c', i, y + 8 - i * 0.55, 1, 5); fill(c, '#ffe45c', 31 - i, y + 8 - i * 0.55, 1, 5); } });
  t.busTop = sheet.tile(32, 64, (c) => { fill(c, '#f3e4cc', 0, 0, 32, 64); fill(c, '#d9c6a6', 6, 8, 20, 14); fill(c, '#d9c6a6', 6, 42, 20, 14); fill(c, '#fff8ea', 8, 10, 16, 4); fill(c, '#c9b48e', 0, 31, 32, 2); });
  // A bus drawn on boxes with a marker
  const card = (c, w, h) => { fill(c, '#c98f54', 0, 0, w, h); dots(c, w, h, ['#b87c42', '#d9a468'], 60); };
  t.card = sheet.tile(32, 32, (c, w, h) => { card(c, w, h); fill(c, '#e8cf9a', 0, 14, w, 4); });
  t.cardSide = sheet.tile(64, 40, (c, w, h) => { card(c, w, h); c.strokeStyle = '#2a1a3a'; c.lineWidth = 2; for (const x of [5, 35]) { c.strokeRect(x, 6, 22, 14); fill(c, '#bfe4ff', x + 1, 7, 20, 12); } fill(c, '#7a35c8', 0, 26, w, 5); fill(c, '#ff7a1a', 0, 31, w, 3); });
  t.cardFront = sheet.tile(64, 48, (c, w, h) => { card(c, w, h); c.strokeStyle = '#2a1a3a'; c.lineWidth = 2; c.strokeRect(8, 5, 48, 11); words(c, 'EXPRESS', 32, 11, 9, '#2a1a3a', 44); for (const x of [13, 51]) { c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(x, 34, 8, 0, 7); c.fill(); c.stroke(); } words(c, ':|', 32, 35, 14, '#2a1a3a'); });
  t.cardTop = sheet.tile(64, 64, (c, w, h) => { card(c, w, h); fill(c, '#e8cf9a', 29, 0, 6, h); words(c, 'BUS', 32, 33, 30, '#2a1a3a', 60); });

  // By the road
  t.brick = sheet.tile(64, 32, (c) => { fill(c, '#c9905e', 0, 0, 64, 32); for (let y = 0; y < 4; y++) for (let x = -1; x < 5; x++) fill(c, ['#d8a26c', '#cd945c', '#e0b07c', '#c48850'][(x * 3 + y * 5 + 8) % 4], x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 14, 6); });
  t.hedge = sheet.tile(32, 32, (c) => { fill(c, '#3f8a3a', 0, 0, 32, 32); dots(c, 32, 32, ['#57a844', '#2f7034', '#7cc452', '#ff6ab0'], 130, 2); });
  t.boards = sheet.tile(32, 32, (c) => { fill(c, '#fff4e0', 0, 0, 32, 32); for (let y = 3; y < 32; y += 4) fill(c, '#d8c6b0', 0, y, 32, 1); });
  t.window = sheet.tile(24, 32, (c) => { fill(c, '#fff', 0, 0, 24, 32); fill(c, '#ffd98a', 3, 3, 18, 26); fill(c, '#fff', 11, 0, 2, 32); fill(c, '#fff', 0, 15, 24, 2); fill(c, '#fff3cc', 4, 4, 5, 8); });
  t.lattice = sheet.tile(32, 32, (c) => { fill(c, '#5a4668', 0, 0, 32, 32); c.strokeStyle = '#fff4e0'; c.lineWidth = 2; for (let i = -32; i < 64; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 32, 32); c.moveTo(i + 32, 0); c.lineTo(i, 32); c.stroke(); } });
  t.tin = sheet.tile(32, 32, (c) => { fill(c, '#fff', 0, 0, 32, 32); for (let x = 0; x < 32; x += 4) fill(c, '#c9c2cc', x, 0, 1, 32); });
  t.office = [['#3a4a86', '#ffd98a', '#5a74b8'], ['#6a3a78', '#ffcf7a', '#94589c'], ['#24505e', '#ffe9b0', '#3f7f88']].map(([wall, lit, dim]) => sheet.tile(32, 64, (c) => { fill(c, wall, 0, 0, 32, 64); for (let y = 2; y < 62; y += 6) for (let x = 2; x < 30; x += 5) fill(c, (x * 7 + y * 13) % 5 < 2 ? lit : dim, x, y, 3, 4); }));
  t.glassStop = sheet.tile(32, 32, (c) => { fill(c, '#9fe0e8', 0, 0, 32, 32); fill(c, '#d8f6fa', 3, 3, 8, 26); fill(c, '#fff', 0, 0, 32, 2); });
  t.poster = [['JAB', 'FLU', '#ff5a7a'], ['LOL', 'BUS?', '#7a4be0'], ['NO SONS', 'DOSE &', '#1a9a8e']].map(([a, b, bg]) => sheet.tile(32, 44, (c) => { fill(c, '#fff', 0, 0, 32, 44); fill(c, bg, 2, 2, 28, 40); words(c, b, 16, 15, 10, '#fff', 26); words(c, a, 16, 29, 10, '#ffe45c', 26); }));
  t.stripes = sheet.tile(64, 16, (c) => { fill(c, '#fff', 0, 0, 64, 16); c.fillStyle = '#ff6a1a'; for (let i = -16; i < 64; i += 21) { c.beginPath(); c.moveTo(i, 16); c.lineTo(i + 10, 16); c.lineTo(i + 24, 0); c.lineTo(i + 14, 0); c.fill(); } });
  t.redStripes = sheet.tile(64, 16, (c) => { fill(c, '#fff', 0, 0, 64, 16); for (let x = 0; x < 64; x += 16) fill(c, '#e8203a', x, 0, 8, 16); });
  t.hoarding = sheet.tile(64, 64, (c) => { fill(c, '#ffc21a', 0, 0, 64, 64); fill(c, '#241a30', 3, 3, 58, 58); fill(c, '#ffc21a', 5, 5, 54, 54); words(c, 'DETOUR', 32, 14, 13, '#241a30', 50); c.fillStyle = '#241a30'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(32 + s * 24, 38); c.lineTo(32 + s * 10, 26); c.lineTo(32 + s * 10, 50); c.fill(); } fill(c, '#241a30', 18, 34, 28, 8); });
  t.hole = sheet.tile(64, 64, (c) => { fill(c, '#8a7a86', 0, 0, 64, 64); fill(c, '#6a4a3a', 3, 3, 58, 58); fill(c, '#2a1a24', 7, 9, 50, 50); fill(c, '#120a14', 11, 15, 42, 40); fill(c, '#7ad0ff', 14, 30, 30, 3); fill(c, '#d8364a', 20, 40, 28, 3); });
  t.low = sheet.tile(64, 20, (c) => { fill(c, '#e8203a', 0, 0, 64, 20); fill(c, '#fff', 2, 2, 60, 16); words(c, 'KNEEL', 32, 11, 14, '#e8203a', 56); });
  t.shop = [['CLOSED', '#ff4fa0'], ['MAYBE', '#4affe0'], ['BRUNCH?', '#ffd23c']].map(([a, neon]) => sheet.tile(64, 64, (c) => { fill(c, '#2a1d4a', 0, 0, 64, 64); fill(c, '#120c26', 3, 4, 58, 14); words(c, a, 32, 12, 12, neon, 54); fill(c, '#ffcf7a', 6, 24, 34, 32); fill(c, '#5a3a78', 12, 34, 8, 22); fill(c, '#7a4a88', 26, 38, 8, 18); fill(c, '#0f0a20', 44, 24, 14, 40); fill(c, neon, 55, 44, 2, 4); }));
  return t;
}

// ---- People ----------------------------------------------------------------------------
const JOINT = [[-1, 0, 0.95, 0], [0, 0, 0.06, 0], [1, 0, 0.62, 0], [1, -0.36, 0.52, 0], [3, 0, -0.31, 0], [1, 0.36, 0.52, 0], [5, 0, -0.31, 0], [0, -0.14, 0, 0], [7, 0, -0.46, 0], [0, 0.14, 0, 0], [9, 0, -0.46, 0], [6, 0, -0.3, 0.05]];
const out = Array.from({ length: 40 }, () => new Float32Array(16 * BONES));
let turn = 0;
/** Turn a list of joint angles into matrices. `drop` lowers the hips. */
export function pose(a, drop = 0, wide = 1) {
  const m = [];
  const flat = out[turn = (turn + 1) % out.length];
  for (let i = 0; i < BONES; i++) {
    const [up, x, y, z] = JOINT[i], r = a[i] ?? [0, 0, 0];
    const here = mat.place(i === 3 || i === 5 ? x * wide : x, i ? y : y - drop, z, r[0], r[1] ?? 0, r[2] ?? 0);
    m[i] = up < 0 ? here : mat.mul(m[up], here);
    flat.set(m[i], i * 16);
  }
  return flat;
}
const swing = Math.sin;
/** Every way of standing about. `t` is where they are in the step, in radians. */
export const POSES = {
  run: (t, k = 1) => [[0.1, swing(t) * 0.12], [0.24 * k, -swing(t) * 0.22], [-0.2, swing(t) * 0.1], [swing(t) * 1.05 * k, 0, -0.12], [-1.45], [-swing(t) * 1.05 * k, 0, 0.12], [-1.45], [-swing(t) * 1.05 * k - 0.1], [0.75 - swing(t - 0.9) * 0.75], [swing(t) * 1.05 * k - 0.1], [0.75 + swing(t - 0.9) * 0.75]],
  /** With the pestle up on his shoulder. */
  hero: (t, k = 1) => { const p = POSES.run(t, k); p[5] = [-0.75 + swing(t) * 0.12, 0, 0.42]; p[6] = [-2.0, 0, -0.35]; p[11] = [0.5, 0, 0.5]; return p; },
  /** Hands on the shoulders of whoever is in front. */
  conga: (t) => { const p = POSES.run(t, 0.8); p[1] = [0.12, 0, swing(t) * 0.14]; p[3] = [-1.35, 0, 0.1]; p[4] = [-0.15]; p[5] = [-1.35, 0, -0.1]; p[6] = [-0.15]; p[2] = [-0.1, 0, -swing(t) * 0.2]; return p; },
  knee: () => [[-0.25], [-0.35], [-0.15], [-0.4, 0, -1.25], [-0.5], [-0.4, 0, 1.25], [-0.5], [-1.5], [1.75], [0.35], [1.85]],
  air: () => [[0.1], [0.05], [-0.15], [-1.1, 0, -0.7], [-0.6], [-0.5, 0, 0.9], [-0.8], [-1.35], [1.5], [0.5], [0.9]],
  lurch: (t) => [[0, swing(t) * 0.1], [0.14, 0, swing(t) * 0.12], [0.1, 0, swing(t * 0.7) * 0.3], [-1.45 + swing(t) * 0.12, 0, 0.1], [-0.1], [-1.2 - swing(t) * 0.2, 0, -0.1], [-0.35], [-swing(t) * 0.4], [0.2 + 0.2 * swing(t)], [swing(t) * 0.4], [0.2 - 0.2 * swing(t)]],
  sit: (t) => [[0], [-0.05, 0, swing(t * 0.4) * 0.08], [0.2, 0, swing(t * 0.4) * 0.25], [-0.6], [-0.7], [-0.6], [-0.7], [-1.5], [1.5], [-1.5], [1.5]],
  cheer: (t) => [[0], [-0.1], [-0.2], [-2.7 + swing(t) * 0.3, 0, -0.25], [-0.2], [-2.7 - swing(t) * 0.3, 0, 0.25], [-0.2], [-swing(t) * 0.3], [0.3], [swing(t) * 0.3], [0.3]],
  charge: (t) => { const p = POSES.run(t, 1.1); p[1] = [0.62]; p[2] = [-0.5]; p[3] = [-0.7, 0, -0.9]; p[4] = [-1.1]; p[5] = [-0.7, 0, 0.9]; p[6] = [-1.1]; return p; },
  crawl: (t) => [[1.35], [0.1], [-0.9], [-2.3 + swing(t) * 0.5], [-0.4], [-2.3 - swing(t) * 0.5], [-0.4], [-0.6 + swing(t) * 0.5], [1.2], [-0.6 - swing(t) * 0.5], [1.2]],
  film: (t) => [[0, 0, 0.05], [-0.08, swing(t * 0.5) * 0.3], [0, 0, 0.15], [-2.1, 0, 0.3], [-0.4], [0.2, 0, 0.7], [-1.9], [0], [0], [-0.25], [0.5]],
  sign: (t) => [[0], [0, swing(t * 0.5) * 0.2], [0.1, 0, swing(t * 0.6) * 0.2], [-1.3, 0, -0.2], [-0.3], [-1.5 + swing(t) * 0.1, 0, 0.1], [0], [0], [0], [0], [0]],
  proud: (t) => [[0], [-0.06, 0.15], [0.02, -0.1], [0.25, 0, -0.55], [-1.5, 0, 0.9], [-0.75, 0, 0.5], [-2.0, 0, -0.35], [0.05, 0, -0.14], [0.05], [-0.1, 0, 0.16], [0.12], [0.5 + swing(t) * 0.02, 0, 0.5]],
};

function person(t, k) {
  const s = new Shape(t.white), { skin, faceTile, top, topTile, sleeve = top, bare = false, legs, shorts = false, shoe = '#2a2030', hair, build = 1, hat } = k;
  const w = 0.52 * build;
  s.bone = 0; s.box(0, -0.1, 0, w * 0.86, 0.2, 0.3 * build, legs);
  s.bone = 1; const cloth = topTile ? { front: topTile, back: k.backTile ?? topTile, left: topTile, right: topTile } : {};
  s.box(0, 0, 0, w * 0.86, 0.56, 0.3 * build, top, { top: [w * 1.18, 0.3 * build], faces: cloth });
  s.box(0, 0.54, 0, 0.17, 0.12, 0.16, skin);
  s.bone = 2;
  s.box(0, 0, 0, 0.36, 0.44, 0.38, skin, { top: [0.4, 0.4], faces: { front: faceTile } });
  if (hair) { s.box(0, 0.36, -0.02, 0.45, 0.14, 0.46, hair, { top: [0.34, 0.34] }); s.box(0, 0.1, -0.2, 0.42, 0.32, 0.08, hair); if (k.long) s.box(0, -0.22, -0.2, 0.36, 0.4, 0.1, hair); if (k.bun) s.blob(0, 0.44, -0.12, 0.13, 0.2, 5, hair); }
  if (hat === 'hard') { s.tube(0, 0.36, 0, 0.27, 0.17, 0.18, 8, '#fff'); s.box(0, 0.35, 0.06, 0.52, 0.03, 0.62, '#fff'); }
  if (hat === 'bucket') { s.tube(0, 0.34, 0, 0.38, 0.24, 0.05, 8, '#e8d8a0', { cap: false }); s.tube(0, 0.37, 0, 0.24, 0.19, 0.17, 8, '#e8d8a0'); }
  if (hat === 'cap') { s.box(0, 0.36, 0, 0.44, 0.13, 0.44, k.hatColour, { top: [0.36, 0.36] }); s.box(0, 0.36, 0.3, 0.38, 0.03, 0.22, k.hatColour); }
  if (hat === 'band') s.box(0, 0.3, 0, 0.43, 0.07, 0.43, '#fff');
  if (hat === 'hood') s.box(0, -0.02, -0.05, 0.5, 0.52, 0.42, '#2f3347', { skip: 'front' });
  for (const [arm, fore] of [[3, 4], [5, 6]]) {
    s.bone = arm; s.box(0, -0.31, 0, 0.13 * build, 0.34, 0.14 * build, sleeve, { top: [0.17 * build, 0.17 * build] });
    s.bone = fore; s.box(0, -0.28, 0, 0.1 * build, 0.3, 0.11 * build, bare ? skin : sleeve, { top: [0.12 * build, 0.13 * build] }); s.box(0, -0.4, 0.01, 0.12, 0.13, 0.13, skin);
  }
  for (const [thigh, shin, i] of [[7, 8, 0], [9, 10, 1]]) {
    s.bone = thigh; s.box(0, -0.46, 0, 0.17 * build, 0.5, 0.18 * build, legs, { top: [0.23 * build, 0.24 * build] });
    s.bone = shin; s.box(0, -0.42, 0, 0.13 * build, 0.43, 0.14 * build, shorts ? skin : legs, { top: [0.16 * build, 0.17 * build] });
    if (!(k.oneThong && i)) s.box(0, -0.5, 0.06, 0.17, 0.1, 0.32, shoe); else s.box(0, -0.5, 0.06, 0.15, 0.09, 0.28, skin);
  }
  return s;
}

const WHO = {
  commuter: [{ top: '#eef2ff', topTile: 'shirt', legs: '#3a3f66', hair: '#3a2415', oneThong: true, shoe: '#e8563a', well: 'well1', skin: '#f0c39a' }, { top: '#9fd0ff', topTile: 'shirtB', legs: '#5a4a3a', hair: '#1f1a24', well: 'well3', skin: '#8c5a3a', oneThong: true, shoe: '#ffd23c' }, { top: '#ffe9b0', topTile: 'blouse', legs: '#7a2a5a', hair: '#8a3a1a', long: true, well: 'well4', skin: '#e2a878', oneThong: true, shoe: '#3ac0e8' }],
  tourist: [{ top: '#ff5aa0', topTile: 'floral1', bare: true, shorts: true, legs: '#8a6a3a', hair: '#c9762b', hat: 'bucket', ill: 'illBurnt', well: 'wellBurnt', skin: '#f4a98a', shoe: '#7a5230' }, { top: '#ff9a2a', topTile: 'floral2', bare: true, shorts: true, legs: '#3a6a9a', hair: '#5a3a1a', hat: 'cap', hatColour: '#3a5ae0', ill: 'illBurnt', well: 'wellBurnt', skin: '#f4a98a', shoe: '#7a5230' }, { top: '#7a4be0', topTile: 'floral3', bare: true, shorts: true, legs: '#e8d8b0', hair: '#e8c04a', long: true, ill: 'illBurnt', well: 'wellBurnt', skin: '#f4a98a', shoe: '#7a5230' }],
  tradie: [{ top: '#ff7a1a', topTile: 'hivis', bare: true, shorts: true, legs: '#2f3a5a', hair: '#3a2415', hat: 'hard', build: 1.18, ill: 'illBeard', well: 'wellBeard', skin: '#e2a878', shoe: '#a8703a' }],
  worker: [{ top: '#e4f03a', topTile: 'council', legs: '#3a4a7a', hair: '#1f1a24', hat: 'hard', well: 'well2', skin: '#c98d5e', shoe: '#5a3a2a', lollipop: true }],
  jogger: [{ top: '#ff4f9a', topTile: 'singlet', sleeve: 'skin', bare: true, shorts: true, legs: '#33206a', hair: '#2b1b3d', hat: 'band', bun: true, build: 0.9, well: 'well4', skin: '#e2a878', shoe: '#c8ff3a' }],
  poser: [{ top: '#b48be8', legs: '#ff8ad0', hair: '#f0c04a', long: true, build: 0.92, well: 'well1', skin: '#f0c39a', shoe: '#fff', phone: true }],
  packer: [{ top: '#6aa84f', bare: true, shorts: true, legs: '#a88a5a', hair: '#d9a441', ill: 'illBeard', well: 'wellBeard', skin: '#e2a878', shoe: '#6a4a2a', pack: true }],
  forward: [{ top: '#7a1f3d', topTile: 'five', backTile: 'five', bare: true, shorts: true, legs: '#f4f0e6', hair: '#3a2a20', build: 1.7, well: 'well3', skin: '#8c5a3a', shoe: '#20162c' }],
  evader: [{ top: '#3a3f55', topTile: 'hood', legs: '#23202e', hair: null, hat: 'hood', build: 0.92, well: 'well2', skin: '#c98d5e', shoe: '#e8e8f0' }],
  driver: [{ top: '#7fb2e5', topTile: 'driver', bare: true, legs: '#23315f', hair: '#6a6470', hat: 'cap', hatColour: '#23315f', well: 'well2', skin: '#c98d5e' }],
  gus: [{ top: '#7fb2e5', topTile: 'driver', bare: true, legs: '#23315f', hair: '#e4e2ea', hat: 'cap', hatColour: '#23315f', build: 1.12, ill: 'illGrey', well: 'wellGrey', skin: '#e2b088' }],
};
function crowd(t) {
  const all = {};
  for (const [who, looks] of Object.entries(WHO)) all[who] = looks.map((k) => [true, false].map((sick) => {
    const skin = sick ? '#8fc04e' : k.skin;
    const s = person(t, { ...k, skin, sleeve: k.sleeve === 'skin' ? skin : k.sleeve, topTile: t[k.topTile], backTile: t[k.backTile], faceTile: t[sick ? k.ill ?? 'ill' : k.well] });
    if (k.pack) { s.bone = 1; s.box(0, -0.05, -0.42, 0.62, 0.95, 0.42, '#e0502a', { top: [0.5, 0.34] }); s.box(0, 0.9, -0.42, 0.8, 0.2, 0.24, '#3a6ae0'); s.box(0.36, 0.1, -0.42, 0.12, 0.4, 0.2, '#ffcf2a'); }
    if (k.phone) { s.bone = 4; s.box(0, -0.5, 0.08, 0.12, 0.22, 0.03, '#20162c'); }
    if (k.lollipop) { s.bone = 6; s.box(0, -0.42, 0.06, 0.05, 0.05, 0.9, '#e8e8f0'); s.box(0, -0.62, 0.6, 0.5, 0.5, 0.04, '#e8203a'); s.box(0, -0.42, 0.63, 0.34, 0.1, 0.03, '#fff'); }
    return s;
  }));
  return all;
}

/** Him, in each of his four looks. */
function hero(t, look) {
  const s = new Shape(t.white), SKIN = '#f3c3a0', HAIR = '#15121c', SHEEN = '#322c40', GOLD = '#ffc53a', gold = look > 2;
  const shell = look === 2 || look === 3, legs = shell ? '#18b5a6' : '#f4f6ff', cloth = shell ? { front: t.shell, back: t.shell, left: t.shell, right: t.shell } : {}, coat = '#ffffff', shade = '#dfe4f4';
  const shoes = look === 1 ? '#ffffff' : look === 2 ? '#6a2fd0' : GOLD;
  s.bone = 0; s.box(0, -0.12, 0, 0.42, 0.22, 0.3, legs);
  if (look > 1) { s.box(0, -0.02, 0, 0.5, 0.09, 0.38, gold ? GOLD : '#2a2030'); s.box(0.1, -0.08, 0.2, 0.26, 0.18, 0.1, gold ? GOLD : '#ff4fa0'); } // the bumbag
  // Chest, then the coat over it
  s.bone = 1;
  s.box(0, 0, 0.02, 0.4, 0.56, 0.28, shell ? '#6a2fd0' : '#f4f6ff', { top: [0.62, 0.3], faces: shell ? { front: t.shell } : {} });
  s.box(-0.24, 0, 0, 0.14, 0.6, 0.38, coat, { top: [0.32, 0.38] }); s.box(0.24, 0, 0, 0.14, 0.6, 0.38, coat, { top: [0.32, 0.38] });
  s.box(0, 0, -0.17, 0.5, 0.6, 0.08, coat, { top: [0.82, 0.1], faces: { back: t[`back${look}`] } });
  for (const x of [-1, 1]) { s.box(x * 0.34, 0.5, 0, 0.26, 0.13, 0.36, gold ? GOLD : coat, { top: [0.16, 0.28] }); s.box(x * 0.13, 0.2, 0.2, 0.09, 0.4, 0.03, gold ? GOLD : shade, { top: [0.18, 0.03] }); }
  s.box(0, 0.54, 0, 0.2, 0.16, 0.2, SKIN);
  { const h = 0.16 + look * 0.04, c = gold ? GOLD : look === 2 ? '#6a2fd0' : shade; // the collar, always up
    s.box(0, 0.56, -0.15, 0.36, h, 0.05, c, { top: [0.44 + look * 0.03, 0.05], lean: -0.05 });
    for (const x of [-1, 1]) s.box(x * 0.19, 0.56, -0.04, 0.05, h * 0.9, 0.24, c, { top: [0.05, 0.28] }); }
  if (look > 3) for (const x of [-1, 1]) { s.tube(x * 0.47, 0.54, 0, 0.12, 0.23, 0.2, 7, GOLD, { cap: false, leanX: x * 0.05 }); s.tube(x * 0.5, 0.6, 0, 0.05, 0.07, 0.3, 5, '#ffe08a', { leanX: x * 0.14 }); }
  // Head: his own painted face, small
  s.bone = 2;
  // The jaw is narrower than the picture, so each corner takes the bit of picture it sits on
  const F = t[`him${look}`], at = (x, y) => [F[0] + (F[2] - F[0]) * (0.5 + x / 0.4), F[3] - (F[3] - F[1]) * ((y + 0.01) / 0.43)], skin = (...p) => s.quad(...p, '#ffffff', p.map(([x, y]) => at(x, y)));
  skin([-0.19, 0.15, 0.2], [0.19, 0.15, 0.2], [0.2, 0.42, 0.2], [-0.2, 0.42, 0.2]);
  skin([-0.07, -0.01, 0.2], [0.07, -0.01, 0.2], [0.19, 0.15, 0.2], [-0.19, 0.15, 0.2]);
  for (const x of [-1, 1]) { s.quad([x * 0.19, 0.15, 0.2], [x * 0.2, 0.15, -0.16], [x * 0.2, 0.42, -0.16], [x * 0.2, 0.42, 0.2], SKIN); s.quad([x * 0.07, -0.01, 0.2], [x * 0.13, 0, -0.12], [x * 0.2, 0.15, -0.16], [x * 0.19, 0.15, 0.2], '#d99c7c'); s.box(x * 0.215, 0.14, 0, 0.03, 0.1, 0.07, SKIN); }
  s.box(0, 0.06, -0.15, 0.4, 0.4, 0.14, HAIR, { top: [0.44, 0.2] });
  for (const x of [-1, 1]) { s.box(x * 0.2, 0.26, -0.02, 0.05, 0.18, 0.36, HAIR); s.box(x * 0.205, 0.17, 0.12, 0.025, 0.12, 0.07, HAIR); }
  s.box(0, 0.385, -0.01, 0.43, 0.13, 0.44, HAIR, { top: [0.34, 0.42] });
  // Hair that always has its own wind
  const lock = (x, y, z, dx, dy, dz, w, flap, colour = HAIR) => { s.quad([x - w, y, z], [x + w, y, z], [x + dx + 0.01, y + dy, z + dz], [x + dx - 0.01, y + dy, z + dz], colour, t.white, [0, 0, flap, flap]); s.quad([x, y - w * 0.6, z], [x, y + w, z], [x + dx, y + dy + 0.01, z + dz], [x + dx, y + dy - 0.01, z + dz], colour === HAIR ? SHEEN : colour, t.white, [0, 0, flap, flap]); };
  const wild = 0.8 + look * 0.22;
  for (const [x, y, z, dx, dy, dz, w] of [[-0.16, 0.44, 0.1, -0.16, 0.12, -0.14, 0.09], [-0.05, 0.48, 0.12, -0.1, 0.2, -0.2, 0.1], [0.08, 0.48, 0.1, 0.04, 0.18, -0.24, 0.1], [0.17, 0.44, 0.05, 0.12, 0.08, -0.22, 0.08], [-0.18, 0.36, -0.1, -0.2, 0.02, -0.2, 0.09], [0, 0.46, -0.1, -0.05, 0.12, -0.32, 0.12], [0.16, 0.36, -0.14, 0.1, 0, -0.26, 0.1], [-0.08, 0.28, -0.2, -0.08, -0.08, -0.24, 0.1], [0.08, 0.26, -0.2, 0.04, -0.1, -0.22, 0.1]]) lock(x, y, z, dx * wild, dy * wild, dz * wild, w, 0.12);
  lock(-0.1, 0.46, 0.19, -0.08, -0.14, 0.04, 0.06, 0); lock(0.02, 0.46, 0.2, -0.05, -0.17, 0.03, 0.05, 0);
  // Arms: white sleeves, rolled if there is a shell suit to show off
  for (const [arm, fore] of [[3, 4], [5, 6]]) {
    s.bone = arm; s.box(0, -0.33, 0, 0.17, 0.4, 0.18, coat, { top: [0.24, 0.25] });
    s.bone = fore; s.box(0, -0.26, 0, 0.14, 0.28, 0.14, shell ? '#ffffff' : coat, { top: [0.17, 0.18], faces: cloth }); if (gold) s.box(0, -0.27, 0, 0.17, 0.05, 0.17, GOLD); s.box(0, -0.4, 0.01, 0.13, 0.14, 0.15, SKIN);
  }
  for (const [thigh, shin] of [[7, 8], [9, 10]]) {
    s.bone = thigh; s.box(0, -0.46, 0, 0.2, 0.5, 0.2, legs, { top: [0.25, 0.27], faces: cloth });
    s.bone = shin; s.box(0, -0.4, 0, shell ? 0.19 : 0.15, 0.41, shell ? 0.2 : 0.16, legs, { top: [0.18, 0.19], faces: cloth });
    s.box(0, -0.42, 0, 0.17, 0.12, 0.18, look === 2 ? '#ffcf2a' : shoes); s.box(0, -0.5, 0.06, 0.18, 0.1, 0.34, shoes); s.box(0, -0.53, 0.06, 0.2, 0.04, 0.37, look === 1 ? shade : '#ffffff');
    if (look === 4) for (const x of [-1, 1]) s.box(x * 0.11, -0.36, -0.06, 0.02, 0.2, 0.16, GOLD, { top: [0.02, 0.04], lean: -0.1 });
  }
  // The pestle
  s.bone = 11; s.tube(0, -0.1, 0, 0.045, 0.05, 0.75, 7, '#f7b52a'); s.tube(0, 0.65, 0, 0.07, 0.13, 0.22, 7, '#ffd25a'); s.tube(0, 0.87, 0, 0.13, 0.06, 0.09, 7, '#fff0a8'); s.tube(0, -0.2, 0, 0.05, 0.08, 0.12, 7, '#d98f1a');
  // The coat's tails: a curtain round his back that the wind has opinions about
  s.bone = 0;
  const long = [0.78, 0.8, 0.98, 1.12][look - 1], cols = 7, rows = 4, arc = Math.PI * 1.18;
  const p = (i, j) => { const a = -Math.PI / 2 - arc / 2 + (arc * i) / cols, k = j / rows, r = 0.24 + k * (0.16 + look * 0.035); return [Math.cos(a) * r * 1.12, 0.1 - long * k, Math.sin(a) * r * 0.85]; };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const f0 = (j / rows) ** 1.4, f1 = ((j + 1) / rows) ** 1.4, edge = gold && (j === rows - 1 || i === 0 || i === cols - 1);
    const tile = look === 4 && !(i === 0 || i === cols - 1) && j > 0 ? t.hem4 : t.white, u = (tile[2] - tile[0]) / 5, v = (tile[3] - tile[1]) / 3;
    const part = tile === t.white ? tile : [tile[0] + u * ((i - 1) % 5), tile[1] + v * (j - 1), tile[0] + u * (((i - 1) % 5) + 1), tile[1] + v * j];
    s.quad(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), tile !== t.white ? '#ffffff' : edge ? GOLD : i % 2 ? coat : shade, part, [f1, f1, f0, f0]);
  }
  // Teal flames, for a man who is the network
  if (look === 4) { s.glow = 1; s.bone = 1; for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, x = Math.cos(a) * 0.46, z = Math.sin(a) * 0.24 - 0.08, h = 0.18 + (i % 3) * 0.13; for (const [q, c] of [[1, '#19d8c4'], [0.55, '#b8fff2']]) s.quad([x - 0.1 * q, 0.1, z], [x + 0.09 * q, 0.1, z], [x * 1.25 + 0.01, 0.36 + h * q, z - 0.16], [x * 1.25 - 0.01, 0.36 + h * q, z - 0.16], c, t.white, [0, 0, 0.35, 0.35]); } s.glow = 0; }
  return s;
}

// ---- Things --------------------------------------------------------------------------------
function bus(t, open, plate) {
  const s = new Shape(t.white), W = 2.16, H = 3, L = 11, a = W / 2;
  const wall = (x, tile) => { for (const [z0, z1] of [[0, L / 2], [L / 2, L]]) s.quad([x, 0.35, z0], [x, 0.35, z1], [x, H, z1], [x, H, z0], '#ffffff', tile); };
  if (!open) { wall(-a, t.busSide); wall(a, t.busSide); s.quad([-a, 0.35, 0], [a, 0.35, 0], [a, H, 0], [-a, H, 0], '#ffffff', t.busBack[plate]); s.quad([a, 0.35, L], [-a, 0.35, L], [-a, H, L], [a, H, L], '#ffffff', t.busFront); } else {
    s.glow = 0.75;
    wall(-a, t.busSideLit); wall(a, t.busSideLit);
    for (let i = 0; i < 5; i++) s.quad([-0.62, 0.12, i * L / 5], [0.62, 0.12, i * L / 5], [0.62, 0.12, (i + 1) * L / 5], [-0.62, 0.12, (i + 1) * L / 5], '#ffffff', t.chevron);
    s.box(0, 0, L / 2, W, 0.1, L, '#5a4a66');
    for (const x of [-0.82, 0.82]) for (let z = 1.6; z < L - 1.4; z += 1.7) { s.box(x, 0.1, z, 0.46, 0.42, 0.5, '#7a3ad0'); s.box(x, 0.5, z - 0.22, 0.46, 0.55, 0.1, '#ff8a1f'); }
    for (const z of [2.4, 5.8, 9.2]) for (const x of [-0.55, 0.55]) s.box(x, 0.1, z, 0.06, 2.8, 0.06, '#ffe45c');
    s.glow = 0;
  }
  for (const x of [-a, a]) for (const z of [1.9, L - 2]) { s.box(x * 0.97, 0, z, 0.16, 0.8, 0.8, '#1a1424', { top: [0.16, 0.6] }); s.box(x * 1.02, 0.26, z, 0.1, 0.28, 0.28, '#cfc8d8'); }
  s.box(0, 0.2, L / 2, W * 0.94, 0.16, L * 0.98, '#241a30', { skip: open ? 'topbase' : '' });
  for (const x of [-1, 1]) s.box(x * 1.2, 1.9, L - 0.1, 0.1, 0.45, 0.2, '#241a30');
  return s;
}
function busRoof(t, open) {
  const s = new Shape(t.white);
  for (let i = 0; i < 2; i++) s.quad([-1.08, 3, i * 5.5], [1.08, 3, i * 5.5], [1.08, 3, (i + 1) * 5.5], [-1.08, 3, (i + 1) * 5.5], '#ffffff', t.busTop);
  if (open) { s.glow = 1; s.box(0, 2.62, 0.02, 1.9, 0.42, 0.1, '#9dff6a', { faces: { back: t.inHere } }); s.box(-1.06, 0.2, 0, 0.1, 2.8, 0.12, '#9dff6a'); s.box(1.06, 0.2, 0, 0.1, 2.8, 0.12, '#9dff6a'); }
  return s;
}
function pieces(t) {
  const m = {}, S = (f) => { const s = new Shape(t.white); f(s); return s; };
  const cone = (s, x, z, k = 1) => { s.box(x, 0, z, 0.42 * k, 0.06, 0.42 * k, '#e8501a'); s.tube(x, 0.06, z, 0.16 * k, 0.1 * k, 0.32 * k, 6, '#ff6a1a', { cap: false }); s.tube(x, 0.06 + 0.32 * k, z, 0.1 * k, 0.075 * k, 0.12 * k, 6, '#ffffff', { cap: false }); s.tube(x, 0.06 + 0.44 * k, z, 0.075 * k, 0.03 * k, 0.18 * k, 6, '#ff6a1a'); };
  m.cones = S((s) => { for (const x of [-0.66, 0, 0.66]) cone(s, x, 0, 1.2); s.box(0, 0.5, 0, 1.7, 0.1, 0.06, '#fff', { faces: { back: t.stripes, front: t.stripes } }); });
  m.cone = S((s) => cone(s, 0, 0, 1.2));
  m.barrier = S((s) => { s.box(0, 0, 0, 2.1, 0.3, 0.62, '#ff6a1a', { top: [2.1, 0.46] }); s.box(0, 0.3, 0, 2.1, 0.42, 0.4, '#ffffff', { top: [2.1, 0.26], faces: { back: t.stripes, front: t.stripes } }); s.glow = 1; s.box(-0.8, 0.72, 0, 0.18, 0.16, 0.12, '#ffcf2a'); s.box(0.8, 0.72, 0, 0.18, 0.16, 0.12, '#ffcf2a'); });
  m.hole = S((s) => { s.quad([-1.1, 0.03, 0], [1.1, 0.03, 0], [1.1, 0.03, 2.2], [-1.1, 0.03, 2.2], '#ffffff', t.hole); for (const x of [-1, 1]) s.box(x, 0, 0.1, 0.08, 0.6, 0.08, '#ff6a1a'); s.box(0, 0.46, 0.1, 2, 0.12, 0.05, '#fff', { faces: { back: t.stripes } }); });
  m.boom = S((s) => { s.box(0, 1.28, 0, 2.32, 0.2, 0.1, '#fff', { faces: { back: t.redStripes, front: t.redStripes } }); s.box(0, 1.5, 0, 1.1, 0.4, 0.06, '#fff', { faces: { back: t.low, front: t.low } }); for (let x = -1; x <= 1; x += 0.5) s.box(x, 1.02, 0, 0.05, 0.28, 0.03, '#e8203a'); });
  m.boomPost = S((s) => { s.box(0, 0, 0, 0.4, 1.25, 0.4, '#ffc21a'); s.box(0, 1.2, 0, 0.3, 0.5, 0.3, '#3a2a4a'); s.glow = 1; s.box(0, 1.7, 0, 0.18, 0.18, 0.18, '#ff3a4a'); });
  m.hoarding = S((s) => { s.box(0, 0.3, 0, 2.1, 2.1, 0.12, '#ffc21a', { faces: { back: t.hoarding, front: t.hoarding } }); for (const x of [-0.8, 0.8]) s.box(x, 0, 0.05, 0.12, 0.4, 0.7, '#5a4a66'); s.glow = 1; for (const x of [-0.85, 0.85]) s.box(x, 2.4, 0, 0.2, 0.2, 0.14, '#ffb52a'); });
  m.scooter = S((s) => { s.box(0, 0.16, 0, 0.26, 0.08, 1.1, '#241a30'); s.box(0, 0.2, 0.5, 0.09, 1.05, 0.09, '#ff4fa0', { lean: 0.14 }); s.box(0, 1.24, 0.64, 0.7, 0.07, 0.07, '#241a30'); for (const z of [-0.55, 0.62]) s.tube(0, 0, z, 0.03, 0.03, 0.3, 5, '#ff4fa0'); for (const z of [-0.55, 0.62]) s.box(0, 0, z, 0.08, 0.3, 0.3, '#14101f'); s.glow = 1; s.box(0, 1, 0.55, 0.26, 0.2, 0.1, '#fffbd0'); s.quad([-0.7, 0.03, 0.9], [0.7, 0.03, 0.9], [0.24, 0.03, 0.62], [-0.24, 0.03, 0.62], '#fff0a0'); });
  m.lights = S((s) => { s.glow = 1; for (const x of [-0.78, 0.78]) { s.quad([x - 0.26, 0.9, 11.06], [x + 0.26, 0.9, 11.06], [x + 0.26, 1.24, 11.06], [x - 0.26, 1.24, 11.06], '#fffbe0'); s.quad([x - 1, 0.04, 17], [x + 1, 0.04, 17], [x + 0.3, 0.04, 11.4], [x - 0.3, 0.04, 11.4], '#ffe9a0'); } });

  // Greenery
  const PURPLE = ['#8a4fe0', '#a86cf4', '#c79aff'], tree = (cols, r, h) => S((s) => { s.tube(0, 0, 0, 0.3, 0.17, h * 0.5, 5, '#6a4636', { leanX: 0.2 }); s.tube(0.15, h * 0.42, 0, 0.12, 0.06, h * 0.3, 4, '#6a4636', { leanX: -0.8 }); for (const [x, y, z, q] of [[0.2, 0.44, 0, 1], [-0.95, 0.52, 0.5, 0.7], [1.1, 0.5, -0.4, 0.72], [0.1, 0.66, -0.2, 0.75]]) s.blob(x * r * 0.7, h * y, z * r * 0.7, r * q, h * 0.42 * q, 6, (k, i) => cols[(k + i) % 2 + (k > 1 ? 1 : 0)] ?? cols[2]); });
  m.jaca = tree(PURPLE, 2.2, 6); m.fig = tree(['#2f7a3a', '#459a44', '#78c452'], 2.4, 5.4); m.flame = tree(['#e0401a', '#ff6a1a', '#ffa02a'], 2, 5);
  m.palm = S((s) => { for (let i = 0; i < 4; i++) s.tube(i * i * 0.05, i * 1.5, 0, 0.2 - i * 0.02, 0.17 - i * 0.02, 1.5, 5, i % 2 ? '#9a7450' : '#86623f', { leanX: (2 * i + 1) * 0.05, cap: false }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, X = 0.8, c = Math.cos(a), d = Math.sin(a), w = 0.32; const mid = [X + c * 1.3, 6.5, d * 1.3], tip = [X + c * 2.5, 5.3 + (i % 3) * 0.3, d * 2.5]; const g = i % 2 ? '#3f9a44' : '#5fb84a'; s.quad([X, 6, 0], [mid[0] - d * w, mid[1], mid[2] + c * w], tip, [mid[0] + d * w, mid[1], mid[2] - c * w], g); } });
  m.bush = S((s) => { s.blob(0, 0, 0, 0.9, 1.1, 6, (k, i) => ['#ff4fa0', '#e8328a', '#ff86c0'][(k + i) % 3]); s.blob(0.8, 0, 0.5, 0.6, 0.8, 5, (k, i) => ['#3f8a3a', '#57a844'][(k + i) % 2]); });

  // Buildings
  m.house = ['#ffe2b8', '#b8e6e0', '#ffc9c0'].map((wall, i) => S((s) => {
    const roof = ['#d8432f', '#3a7a8a', '#a83a5a'][i], f = { left: t.boards, right: t.boards, back: t.boards, front: t.boards };
    s.box(0, 0, 0, 5.6, 1.7, 6.6, '#5a4668', { faces: { left: t.lattice, right: t.lattice, back: t.lattice, front: t.lattice } });
    s.box(0, 1.7, 0, 5.4, 2.5, 6.4, wall, { faces: f, tint: { left: wall, right: wall, back: wall, front: wall } });
    for (const x of [-1, 1]) { for (const z of [-1.9, 1.9]) s.quad([x * 2.72, 2.3, z - 0.5], [x * 2.72, 2.3, z + 0.5], [x * 2.72, 3.7, z + 0.5], [x * 2.72, 3.7, z - 0.5], '#ffffff', t.window); }
    // A verandah on the road side, both sides so it can stand on either
    for (const x of [-1, 1]) { s.box(x * 3.4, 1.6, 0, 1.5, 0.14, 6.6, '#c9a47c'); for (const z of [-3, -1, 1, 3]) s.box(x * 4.05, 0, z, 0.13, 4.2, 0.13, '#fff'); s.box(x * 4.05, 2.4, 0, 0.08, 0.1, 6.2, '#fff'); for (let z = -2.8; z < 3; z += 0.7) s.box(x * 4.05, 1.7, z, 0.06, 0.72, 0.06, '#fff'); }
    for (const x of [-1, 1]) { s.quad([x * 4.4, 4.1, -3.7], [x * 4.4, 4.1, 3.7], [0, 6.1, 2.3], [0, 6.1, -2.3], roof, t.tin); s.quad([-4.4, 4.1, x * 3.7], [4.4, 4.1, x * 3.7], [0, 6.1, x * 2.3], [0, 6.1, x * 2.3], roof, t.tin); }
  }));
  m.tower = t.office.map((tile, i) => S((s) => { const h = 13 + i * 5; for (let k = 0; k < 2; k++) s.box(0, k * h / 2, 0, 6 - k * 0.8, h / 2, 6 - k * 0.8, '#6a5a8a', { faces: { left: tile, right: tile, back: tile, front: tile } }); s.box(1, h, 0, 1, 2, 1, '#3a2a5a'); }));
  m.shop = t.shop.map((tile) => S((s) => { s.glow = 0.55; s.box(0, 0, 0, 5, 5, 6.6, '#3a2a5e', { faces: { left: tile, right: tile } }); s.glow = 0; s.box(0, 3.4, 0, 7, 0.14, 6.4, '#c8325a'); s.box(0, 5, 0, 5, 3, 6.6, '#4a3a72', { faces: { left: t.office[1], right: t.office[1] } }); }));
  m.lamp = S((s) => { s.box(0, 0, 0, 0.14, 5, 0.14, '#4a3a5a'); s.box(0.7, 4.95, 0, 1.6, 0.12, 0.14, '#4a3a5a'); s.glow = 1; s.box(1.3, 4.78, 0, 0.6, 0.16, 0.26, '#fff3b0'); });
  m.pole = S((s) => { s.box(0, 0, 0, 0.24, 7, 0.24, '#7a5a44'); s.box(0, 6.2, 0, 2.2, 0.16, 0.16, '#6a4a38'); for (const x of [-0.9, 0.9]) s.box(x, 6.36, 0, 0.1, 0.18, 0.1, '#bfe4ff'); for (const x of [-0.9, 0.9]) s.box(x, 6.5, 5, 0.04, 0.04, 10, '#2a1a30'); });
  m.bin = S((s) => { s.box(0, 0.08, 0, 0.55, 0.95, 0.6, '#3a8a4a', { top: [0.66, 0.72] }); s.box(0, 1.03, 0, 0.72, 0.1, 0.8, '#ffcf2a'); });
  m.ibis = S((s) => { s.box(0, 0.4, 0, 0.3, 0.36, 0.6, '#f4f0ea', { top: [0.22, 0.5] }); s.box(0, 0.5, -0.36, 0.18, 0.16, 0.2, '#20162c'); s.box(0, 0.7, 0.24, 0.1, 0.4, 0.1, '#20162c', { lean: 0.1 }); s.box(0, 1.05, 0.36, 0.14, 0.14, 0.18, '#20162c'); s.quad([-0.03, 1.12, 0.44], [0.03, 1.12, 0.44], [0.02, 0.72, 0.82], [-0.02, 0.72, 0.82], '#20162c'); for (const x of [-0.08, 0.08]) s.box(x, 0, 0, 0.04, 0.42, 0.04, '#c8506a'); });
  // Ten metres of roadside at a time
  const strip = (s, x0, x1, y0, y1, colour, tile) => { for (let i = 0; i < 2; i++) s.quad([x0, y0, i * 5], [x1, y1, i * 5], [x1, y1, i * 5 + 5], [x0, y0, i * 5 + 5], colour, tile ?? t.white); };
  const wall = (s, x, y0, y1, colour, tile) => { for (let i = 0; i < 2; i++) s.quad([x, y0, i * 5], [x, y0, i * 5 + 5], [x, y1, i * 5 + 5], [x, y1, i * 5], colour, tile ?? t.white); };
  const kerb = (s, x) => { strip(s, x * 3.75, x * 4, 0, 0.18, '#d8ccd8'); };
  m.trench = S((s) => { s.inward = true; for (const x of [-1, 1]) { kerb(s, x); strip(s, x * 4, x * 6.9, 0.18, 0.18, '#c4a6a0'); wall(s, x * 6.9, 0.18, 2.4, '#ffffff', t.brick); wall(s, x * 6.88, 2.3, 3.3, '#ffffff', t.hedge); strip(s, x * 6.88, x * 9, 3.3, 3.2, '#4f9a44'); strip(s, x * 9, x * 40, 3.2, 3.2, '#7a5aa8'); s.box(x * 6.9, 2.3, 5, 0.3, 0.14, 10, '#f0d0a0'); } });
  m.verge = S((s) => { s.inward = true; for (const x of [-1, 1]) { kerb(s, x); strip(s, x * 4, x * 5.6, 0.18, 0.18, '#e0b8a0'); strip(s, x * 5.6, x * 45, 0.16, 0.5, '#6ab04a'); s.box(x * 6.6, 0.16, 5, 0.1, 0.7, 10, '#fff'); s.box(x * 6.6, 0.2, 5, 0.14, 0.1, 10, '#d8c6d0'); } });
  m.street = S((s) => { s.inward = true; for (const x of [-1, 1]) { kerb(s, x); strip(s, x * 4, x * 6.6, 0.18, 0.18, '#6a5a8e'); strip(s, x * 6.6, x * 45, 0.18, 0.18, '#2a2248'); } });
  m.river = S((s) => { s.inward = true; kerb(s, -1); strip(s, -4, -5.6, 0.18, 0.18, '#e0b8a0'); strip(s, -5.6, -45, 0.16, 0.6, '#6ab04a'); kerb(s, 1); strip(s, 4, 6.2, 0.18, 0.18, '#e8a08a'); wall(s, 6.2, 0.18, -2, '#8a5a6a'); for (const z of [0, 2.5, 5, 7.5]) s.box(6.05, 0.18, z, 0.16, 1, 0.16, '#5a3a6a'); s.box(6.05, 1.1, 5, 0.12, 0.12, 10, '#8a5a9a'); s.box(6.05, 0.65, 5, 0.08, 0.08, 10, '#8a5a9a'); });
  m.deck = S((s) => { s.inward = true; for (const x of [-1, 1]) { kerb(s, x); strip(s, x * 4, x * 5, 0.18, 0.18, '#a89ac4'); s.box(x * 5.1, 0.1, 5, 0.3, 0.9, 10, '#7a6ab8'); s.box(x * 5.1, 5.2, 5, 0.36, 0.4, 10, '#6a7ae0'); for (const [z, l] of [[0, 1], [5, -1]]) s.quad([x * 5.1, 0.9, z + (l > 0 ? 0 : 5)], [x * 5.1, 0.9, z + (l > 0 ? 0.5 : 4.5)], [x * 5.1, 5.3, z + (l > 0 ? 5 : 0.5)], [x * 5.1, 5.3, z + (l > 0 ? 4.5 : 0)], '#5a6ad0'); s.box(x * 5.1, 0.9, 0, 0.4, 4.6, 0.4, '#8a9af0'); } });
  m.girder = S((s) => { s.box(0, 7.4, 0, 10.6, 0.5, 0.4, '#6a7ae0'); for (const x of [-1, 1]) s.box(x * 5.1, 5, 0, 0.4, 2.6, 0.4, '#8a9af0'); s.glow = 1; s.box(0, 7.25, 0, 1.4, 0.14, 0.44, '#fff3b0'); });
  m.tube = S((s) => { s.inward = true; for (const x of [-1, 1]) { kerb(s, x); strip(s, x * 4, x * 5.4, 0.18, 0.18, '#5a5078'); wall(s, x * 5.4, 0.18, 1.5, '#3f8a9a'); wall(s, x * 5.4, 1.5, 1.8, '#ffcf6a'); wall(s, x * 5.4, 1.8, 4.6, '#8a7aa8'); s.glow = 1; s.box(x * 5.3, 4.2, 2.5, 0.12, 0.2, 3.4, '#ffd98a'); s.glow = 0; } });
  m.rib = S((s) => { for (const x of [-1, 1]) s.box(x * 5.3, 0, 0, 0.5, 5.2, 0.6, '#6a5a8a'); s.glow = 0.8; s.box(-5.02, 2.2, 0, 0.1, 0.5, 0.5, '#5aff9a'); });
  m.water = S((s) => { for (let i = 0; i < 8; i++) for (const [x0, x1] of [[6.2, 20], [20, 70]]) { s.quad([x0, -1.4, i * 20], [x1, -1.4, i * 20], [x1, -1.4, i * 20 + 20], [x0, -1.4, i * 20 + 20], '#ffffff', t.white); } });
  m.sea = S((s) => { for (let i = 0; i < 8; i++) for (const [x0, x1] of [[-60, -5], [5, 60]]) s.quad([x0, -9, i * 20], [x1, -9, i * 20], [x1, -9, i * 20 + 20], [x0, -9, i * 20 + 20], '#ffffff', t.white); });
  m.glint = S((s) => { s.glow = 1; s.quad([-1, 0, 0], [1, 0, 0], [0.7, 0, 0.25], [-0.7, 0, 0.25], '#ffffff'); });

  // A stop, and the end of the line
  m.shelter = S((s) => { s.box(-0.6, 0, 0, 4.2, 0.2, 13, '#f0d8c0'); s.box(1.45, 0, 0, 0.14, 0.22, 13, '#ffe45c'); s.box(-1.3, 3, 0, 3, 0.18, 8, '#7a3ad0'); s.box(-1.3, 3.18, 0, 2.2, 0.16, 7.4, '#ff8a1f'); for (const z of [-3.6, 3.6]) s.box(-2.4, 0.2, z, 0.14, 2.9, 0.14, '#3a1d66'); s.quad([-2.5, 0.5, -3.6], [-2.5, 0.5, 3.6], [-2.5, 2.8, 3.6], [-2.5, 2.8, -3.6], '#ffffff', t.glassStop); s.box(-2, 0.2, 0, 0.6, 0.5, 4, '#ffcf2a'); s.quad([-2.42, 0.7, -3.3], [-2.42, 0.7, -2], [-2.42, 2.5, -2], [-2.42, 2.5, -3.3], '#ffffff', t.poster[0]); s.quad([-2.42, 0.7, 2.2], [-2.42, 0.7, 3.5], [-2.42, 2.5, 3.5], [-2.42, 2.5, 2.2], '#ffffff', t.poster[2]); });
  m.gantry = S((s) => { for (const x of [-4.6, 4.6]) s.box(x, 0, 0, 0.5, 6, 0.5, '#7a3ad0'); s.box(0, 5.2, 0, 9.8, 1.7, 0.4, '#3a1d66'); s.glow = 1; for (let x = -4.4; x <= 4.4; x += 0.8) s.box(x, 6.9, 0, 0.3, 0.3, 0.3, '#ffe45c'); });
  // The cardboard bus: a nose, and as many boxes as it takes
  m.boxNose = S((s) => { s.box(0, 0.62, 0.62, 1.5, 1.05, 0.12, '#fff', { faces: { front: t.cardFront, back: t.card } }); for (const x of [-1, 1]) s.quad([x * 0.75, 0.62, -0.7], [x * 0.75, 0.62, 0.62], [x * 0.75, 1.67, 0.62], [x * 0.75, 1.67, -0.7], '#ffffff', t.cardSide); });
  m.boxBody = S((s) => { for (const x of [-1, 1]) s.quad([x * 0.75, 0.62, -0.92], [x * 0.75, 0.62, 0.92], [x * 0.75, 1.95, 0.92], [x * 0.75, 1.95, -0.92], '#ffffff', t.cardSide); s.quad([-0.75, 1.95, -0.92], [0.75, 1.95, -0.92], [0.75, 1.95, 0.92], [-0.75, 1.95, 0.92], '#ffffff', t.cardTop); });
  // Small change
  m.cross = S((s) => { s.glow = 1; const tint = { left: '#1c8f9a', right: '#1c8f9a', base: '#136a7a', top: '#d8fffa' }; s.box(0, 0, 0, 0.1, 0.32, 0.1, '#5affea', { tint }); for (const x of [-1, 1]) s.box(x * 0.105, 0.11, 0, 0.11, 0.1, 0.1, '#5affea', { tint }); });
  m.chip = S((s) => { s.glow = 0.4; s.box(0, 0, 0, 0.2, 0.2, 0.05, '#ffffff'); });
  // Eight-sided hoops: a flat one for a shockwave, and a thick one to stand over the road
  const hoop = (s, r, q, z = 0) => { for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((k) => ((k + 0.5) / 8) * Math.PI * 2), at = (n, k) => [Math.cos(n) * k, Math.sin(n) * k, z]; s.quad(at(a, q), at(b, q), at(b, r), at(a, r)); } };
  m.ring = S((s) => { s.glow = 1; hoop(s, 1, 0.8); });
  m.gate = S((s) => { s.glow = 1; hoop(s, 1, 0.9); hoop(s, 0.86, 0.82, 0.5); for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map((k) => ((k + 0.5) / 8) * Math.PI * 2); s.quad([Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b), Math.sin(b), 0.7], [Math.cos(a), Math.sin(a), 0.7], '#8fd8d0'); } });
  m.petal = S((s) => { s.quad([-0.08, 0, 0], [0, 0, 0.12], [0.08, 0.02, 0], [0, 0, -0.12], '#c08aff'); });
  m.rain = S((s) => { s.glow = 1; s.quad([-0.012, 0, 0], [0.012, 0, 0], [0.012, 1.3, 0.1], [-0.012, 1.3, 0.1], '#a8c0ff'); });
  m.shadow = S((s) => { s.glow = 1; const n = 8; for (let i = 0; i < n; i += 1) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; s.quad([0, 0, 0], [Math.cos(a), 0, Math.sin(a)], [Math.cos(b), 0, Math.sin(b)], [0, 0, 0], '#1a0a2a'); } });
  m.slab = S((s) => { s.glow = 1; s.quad([-1, 0, 0], [1, 0, 0], [1, 0, 1], [-1, 0, 1], '#1a0a2a'); });
  return m;
}

/** Everything, ready to send to the graphics card. */
export function buildAll(gfx, t, pic) {
  const load = (v) => (v instanceof Shape ? gfx.mesh(v, pic) : Array.isArray(v) ? v.map(load) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, load(x)])));
  return {
    ...load(pieces(t)), people: load(crowd(t)),
    bus: load([0, 1, 2, 3].map((i) => bus(t, false, i))), openBus: load(bus(t, true, 0)), roof: load(busRoof(t, false)), openRoof: load(busRoof(t, true)),
    hero: [1, 2, 3, 4].map((look) => load(hero(t, look))),
  };
}
