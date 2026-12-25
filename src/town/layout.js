// The map of the town, in art pixels. Nothing here draws or moves.
// x runs east and y runs south. A building's (x, y) is the middle of its front
// step, which is also what decides who stands in front of whom.

export const WORLD = { w: 1920, h: 1760 };
export const START = { x: 880, y: 694 };

export const RIVER = {
  half: 62,
  line: [[-80, 905], [160, 862], [380, 850], [600, 888], [760, 935], [900, 1008], [1050, 1052], [1175, 1002], [1250, 890], [1256, 760], [1300, 655], [1420, 592], [1580, 600], [1760, 590], [2000, 520]],
};
export const BAY = { x: 1862, from: 560 }; // open water east of here, south of the river mouth
export const SAND = { x: 1796, from: 640 };

// Streets, as [half width, points].
export const ROADS = [
  [19, [[232, 600], [320, 590], [372, 520], [400, 420], [440, 400], [1640, 400]]],
  [19, [[480, 400], [480, 690]]],
  [19, [[1112, 400], [1112, 760], [1400, 760]]],
  [19, [[480, 690], [1112, 690]]],
  [16, [[740, 690], [740, 1190]]],
  [19, [[150, 1190], [1240, 1190], [1330, 1130], [1770, 1130]]],
  [19, [[1400, 760], [1400, 1130]]],
  [19, [[180, 1190], [180, 1450], [800, 1450]]],
  [19, [[800, 1190], [800, 1640], [1330, 1640], [1330, 1370]]],
  [19, [[800, 1370], [1330, 1370]]],
];
// Footpaths, the same way.
export const PATHS = [
  [13, [[1000, 700], [990, 800], [980, 960]]],
  [10, [[880, 930], [980, 922], [1090, 930]]],
  [11, [[1400, 925], [1560, 925]]],
  [11, [[1330, 1395], [1520, 1395]]],
  [26, [[560, 1040], [600, 1015], [700, 1032], [860, 1090], [1040, 1132], [1190, 1096]]],
  [12, [[1600, 400], [1660, 470], [1700, 482]]],
  [10, [[230, 575], [230, 600]]],
];
export const PLAZAS = [[790, 655, 1000, 712], [600, 655, 780, 712], [492, 1150, 720, 1180], [1000, 1605, 1220, 1660], [1040, 372, 1240, 408]];

// Decks that cross the river. The big one has girders along both sides, as long as
// the deck, so keep streets and tall trees clear of its ends.
export const BRIDGES = [
  { id: 'big', x0: 1136, x1: 1376, y0: 740, y1: 780, across: true },
  { id: 'foot', x0: 722, x1: 758, y0: 850, y1: 1010, across: false },
];

// Buildings. `solid` is how far back from the front step you can't walk.
export const BUILDINGS = [
  { id: 'coottha', x: 230, y: 566, solid: 120 },
  { id: 'house1', x: 398, y: 370 },
  { id: 'paddington', x: 602, y: 374, solid: 74 },
  { id: 'house3', x: 810, y: 370 },
  { id: 'house2', x: 966, y: 370 },
  { id: 'valley', x: 1136, y: 374 },
  { id: 'cafe', x: 1312, y: 370 },
  { id: 'house1', x: 1480, y: 370 },
  { id: 'tower', x: 556, y: 662 },
  { id: 'hall', x: 690, y: 662 },
  { id: 'city', x: 890, y: 662, solid: 80 },
  { id: 'tower', x: 1040, y: 662 },
  { id: 'gate', x: 980, y: 896, solid: 26 },
  { id: 'wheel', x: 600, y: 1160, solid: 60 },
  { id: 'scrubs', x: 330, y: 1160 },
  { id: 'cafe', x: 130, y: 1160 },
  { id: 'lookout', x: 1540, y: 908, solid: 130 },
  { id: 'wynnum', x: 1690, y: 1102, solid: 70 },
  { id: 'house3', x: 1500, y: 1100 },
  { id: 'herbs', x: 1520, y: 1378, solid: 150 },
  { id: 'busstop', x: 960, y: 1344, solid: 20 },
  { id: 'carpark', x: 1100, y: 1610 },
  { id: 'house2', x: 310, y: 1420 },
  { id: 'house3', x: 470, y: 1420 },
  { id: 'cafe', x: 640, y: 1420 },
];

// Smaller things: [sprite, x, y]. Trees are scattered by scatterTrees below.
export const PROPS = [
  ['lamp', 780, 668], ['lamp', 994, 668], ['lamp', 1080, 724], ['lamp', 1084, 1132], ['lamp', 506, 428], ['lamp', 726, 430], ['lamp', 1240, 374], ['lamp', 1400, 372],
  ['lamp', 510, 1160], ['lamp', 700, 1160], ['lamp', 866, 1078], ['lamp', 430, 1162], ['lamp', 1426, 900], ['lamp', 1590, 1100], ['lamp', 1780, 1100], ['lamp', 1230, 1608], ['lamp', 1060, 1344], ['lamp', 220, 1162],
  ['fountain', 620, 780], ['bench', 560, 790], ['bench', 684, 790],
  ['stall', 420, 1282], ['stall', 552, 1286], ['table', 1370, 372], ['table', 60, 1168], ['table', 720, 1424], ['table', 1246, 374],
  ['van', 1024, 726], ['bins', 1220, 374], ['bins', 1180, 1610], ['bins', 1000, 1344], ['bins', 750, 372], ['bins', 1586, 1160], ['postbox', 770, 664], ['postbox', 540, 374], ['postbox', 1772, 1100],
  ['crates', 420, 1164], ['crates', 1230, 432], ['crates', 1660, 1162], ['crates', 980, 1672], ['crates', 762, 1330],
  ['bus', 1180, 1390], ['cone', 1300, 1346], ['cone', 1316, 1352], ['barrier', 1276, 1340], ['cone', 520, 430], ['barrier', 1370, 1100],
  ['picnic', 900, 860], ['picnic', 1060, 868], ['picnic', 1530, 480], ['picnic', 300, 700], ['bench', 820, 1068], ['bench', 1132, 1112], ['bench', 1700, 470],
  ['pot', 806, 660], ['pot', 974, 660], ['pot', 516, 372], ['pot', 690, 372], ['pot', 1612, 1100], ['pot', 250, 1160], ['pot', 410, 1160],
  ['rock', 120, 640], ['rock', 356, 640], ['rock', 1650, 860], ['rock', 1448, 862], ['rock', 1740, 1330], ['rock', 1470, 690],
  ['reeds', 1780, 900], ['reeds', 1790, 990], ['reeds', 1776, 1240], ['reeds', 1786, 1400], ['reeds', 1770, 1520], ['reeds', 330, 930], ['reeds', 90, 956], ['reeds', 470, 936],
  ['jaca', 1660, 452], ['jaca', 1800, 470], ['jaca2', 1580, 470], ['jaca', 850, 850], ['jaca2', 906, 806], ['bougain', 1068, 902], ['bougain', 894, 902],
  ['jaca2', 470, 1100], ['palm', 780, 1130], ['palm', 900, 1160], ['palm', 1010, 1166], ['jaca2', 1120, 1160], ['palm', 1650, 1210], ['palm', 1740, 1230], ['palm', 1500, 1200],
  ['jaca', 686, 838], ['jaca2', 486, 790], ['fig', 330, 780], ['banana', 420, 700],
];

// Doors and points of interest. Walk to (x, y) and act.
export const PLACES = [
  { id: 'city', x: 890, y: 676, kind: 'pharmacy', modes: ['siege'] },
  { id: 'paddington', x: 602, y: 390, kind: 'pharmacy', modes: ['tower', 'match'] },
  { id: 'wynnum', x: 1690, y: 1116, kind: 'pharmacy', modes: [] },
  { id: 'wynnum-garden', x: 1520, y: 1392, kind: 'mode', modes: ['garden'] },
  { id: 'coot-tha', x: 230, y: 582, kind: 'mode', modes: ['glide'] },
  { id: 'kangaroo-point', x: 1540, y: 922, kind: 'mode', modes: ['fling'] },
  { id: 'south-bank', x: 600, y: 1174, kind: 'mode', modes: ['swipe'] },
  { id: 'gardens', x: 980, y: 912, kind: 'mode', modes: ['chase'] },
  { id: 'bridge', x: 1150, y: 760, kind: 'mode', modes: ['platform'] },
  { id: 'busway', x: 960, y: 1358, kind: 'mode', modes: ['runner'] },
  { id: 'valley', x: 1136, y: 388, kind: 'mode', modes: ['autochess'] },
  { id: 'carpark', x: 1100, y: 1624, kind: 'mode', modes: ['stealth'] },
  { id: 'west-end', x: 330, y: 1174, kind: 'shop' },
  { id: 'new-farm', x: 1700, y: 480, kind: 'bench' },
];

// Named areas, for the banner. The nearest one within reach wins.
export const AREAS = [
  ['coot-tha', 240, 560], ['paddington', 610, 400], ['valley', 1150, 400], ['new-farm', 1620, 430], ['city', 860, 680], ['gardens', 980, 890],
  ['bridge', 1256, 760], ['kangaroo-point', 1480, 900], ['south-bank', 620, 1140], ['west-end', 260, 1200], ['wynnum', 1700, 1130], ['busway', 960, 1380], ['carpark', 1100, 1640],
];

// Where each rival waits, by the ids in data/world.json.
export const RIVAL_SPOTS = { bulk: [500, 1206], wellness: [246, 1176], heritage: [1560, 432], app: [820, 700], night: [1206, 392], franchise: [1076, 776] };

// Interns to rescue, by name, each hemmed in by a few zombies.
export const INTERN_SPOTS = { Priya: [1420, 796], Mack: [1630, 940], Bao: [1240, 1650], Tilly: [1016, 432], Sione: [1770, 1160], Fergus: [700, 430] };

// Joke signs, matched in order with town.signs in data/world.json.
export const SIGN_SPOTS = [[846, 730], [486, 1240], [760, 1030], [1040, 910], [1010, 1610], [440, 440], [900, 790], [640, 436], [1610, 480], [890, 1346], [1170, 1664], [766, 1300]];

/** A repeatable random number source, so the trees are always the same. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
