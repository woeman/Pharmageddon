// Exact Change: the nights, the coins, the staff room and every number worth
// tuning. Distances are in floor tiles, times in seconds, money in cents.
//
// Maps:  # wall   . floor   S shelf   = counter   T table   P palm   R ferns   V vending machine
//        [] car   M mannequin   O empty plinth   Q desk   U trolley   X change machine   ~ wet floor
//        1-9 supplies   @ start   > way out   $ loose coin   * bin chicken
//        A-L and a-l are marks on the floor that the people below walk between

export const COINS = [5, 10, 20, 50, 100, 200];
/** How far a thrown coin is heard. It goes by size, and a $2 coin is a small one. */
export const LOUD = { 5: 2.6, 10: 3.3, 20: 4.2, 50: 5.4, 100: 4.6, 200: 3.8 };
/** What the change machine gives for each coin. */
export const CHANGE = { 200: [100, 50, 50], 100: [50, 20, 20, 10], 50: [20, 20, 10], 20: [10, 5, 5], 10: [5, 5] };
/** Cents, as a price tag. */
export const money = (cents) => (cents < 100 ? `${cents}c` : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`);

export const RULES = {
  walk: 3.1, sneak: 1.6, radius: 0.27,
  steps: 1.5, jingle: 0.1, // how far walking is heard, and how much each coin in his pocket adds
  wetWalk: 4.4, wetSneak: 2.1,
  reach: 1.15, throwRange: 5.5,
  pickUp: 0.6,
  notice: 1.15, noticeClose: 2.6, forget: 0.55, // how fast someone is sure they saw him
  chase: 2.75, lose: 2.6, // tiles a second, and seconds out of sight before they give up
  look: 3.4, // how long they poke about for a noise
  stun: 2.4, safe: 1.8,
  composure: 3,
  poseSeen: 2.6, // nobody is fooled if they watch him climb up from this close
  slow: 0.1, // how fast the world goes while he counts coins or takes aim
  count: 0.42, // seconds a coin when he counts it out by himself
  alarm: 4, alarmLoud: 7,
  dry: 13, hum: 3.6, // seconds a wet floor lasts, and how far the scrubber covers other sounds
  stock: 16, mark: 0.2, // dollars each supply is worth to the business, and what each mark adds
};

/** What people see: their light's reach in tiles, and half its width in radians. */
export const FOLK = {
  guard: { range: 4.9, wide: 0.42, speed: 1.15 },
  browser: { range: 3, wide: 0.6, speed: 0.85 },
  influencer: { range: 2.35, wide: Math.PI, speed: 0.75, on: 5, off: 2.8 },
  cleaner: { range: 3.6, wide: 0.45, speed: 1.9, rides: true },
  intern: { range: 2.4, wide: 0.6, speed: 0.7 },
  manager: { range: 5.6, wide: 0.5, speed: 1.35, doses: 3 },
  camera: { range: 5.4, wide: 0.27, speed: 0 },
};

export const MEET = {
  guard: 'Walks a round with a torch. Come up behind and one dose does it.',
  browser: 'Just browwwsing, by the light of a phone. Short-sighted, and often asleep.',
  influencer: 'The ring light sees all the way round. It goes off now and then, while they check the footage.',
  cleaner: 'The scrubber leaves the floor wet, and wet floors squeak. Its hum also covers any noise you make close by.',
  camera: 'Swings back and forth and tells everybody. A coin at its foot jams it for a while.',
  ibis: 'Takes any coin left on the floor. Get close and shoo it, and it drops the lot.',
  intern: 'That is Bao, of the car park. One dose from behind and they will never leave your side.',
  manager: 'Runs the whole plaza and wants a word. Three doses from behind, and he moves on after each one.',
};

export const LOOKS = {
  1: { name: 'All in white', line: 'Impossible to see, provided nobody looks.' },
  2: { name: 'The fedora', line: 'Belted coat, roll-neck, gloves. It rains when he goes outside.' },
  3: { name: 'Gold trim', line: 'For sneaking past people who ought to be impressed.' },
  4: { name: 'The Legend', line: 'On fire, and still nobody has noticed.' },
};

/** Things to buy once and keep, with the money the business has. */
export const STAFFROOM = {
  soles: { name: 'Soft soles', blurb: 'His steps carry a quarter less far.', cost: [180, 420], max: 2 },
  purse: { name: 'Coin purse', blurb: 'Coins in his pocket make half the noise.', cost: [260], max: 1 },
  bag: { name: 'Deeper pockets', blurb: 'One more dose each night.', cost: [220, 520, 900], max: 3 },
  arm: { name: 'Pestle practice', blurb: 'Throws coins two tiles further.', cost: [160], max: 1 },
  collar: { name: 'Stiffer collar', blurb: 'One more chance to straighten it after being grabbed.', cost: [600], max: 1 },
};

const G = (path, more) => ({ type: 'guard', path, ...more });
const Z = (type, at, face = 90) => ({ type, path: at, asleep: true, face });

// `needs` is the shopping list, `coins` which ones his money comes in, `spare`
// how many he has over, `doses` how many cures he carries.
export const NIGHTS = [
  {
    id: 'n1', title: 'After hours', place: 'The main hall', doses: 2, spare: 2, coins: [20, 50, 100], needs: ['Cotton balls', 'Paper bags'],
    tip: 'If there is light on you, they can see you. Drag a little way to sneak, and further to walk.',
    keysTip: 'If there is light on you, they can see you. Hold Shift to sneak, which is slower and makes no noise.',
    map: [
      '#################',
      '#SS1SS#####SS2SS#',
      '#.....#####.....#',
      '#..T.........T..#',
      '###.###...###.###',
      '###.###.P.###.###',
      '#...............#',
      '#.A...........B.#',
      '#..P.==...==.P..#',
      '#........C......#',
      '#..R.==...==.R..#',
      '#...............#',
      '#......RRR......#',
      '#...............#',
      '#V..P.......P..V#',
      '#.......@.......#',
      '#######>>>#######'],
    folk: [G('AB', { wait: 1.6 }), Z('browser', 'C', 45)],
  },
  {
    id: 'n2', title: 'Loose change', place: 'The long arcade', doses: 3, spare: 4, coins: [10, 20, 50, 100], needs: ['Sticky tape', 'The good biscuits', 'Batteries'],
    tip: 'Pick a coin, then tap where to throw it. They go and look. Bigger coins are louder, and you will want them back.',
    map: [
      '#################',
      '#SSS1SSSSSS2SSSS#',
      '#...............#',
      '#..T....T....T..#',
      '#.......B.......#',
      '######..A..######',
      '######.....######',
      '#V....P...P....V#',
      '#.C.....$.....D.#',
      '#...RR.....RR...#',
      '###.###...###.###',
      '#...###...###...#',
      '#.S.........$.S.#',
      '#.S...P...P...S.#',
      '#3S...........S.#',
      '#.......@.......#',
      '#######>>>#######'],
    folk: [{ type: 'guard', path: 'A', look: [90, 200, 340] }, G('CD', { wait: 2 }), Z('browser', 'B', 90)],
  },
  {
    id: 'n3', title: 'Menswear', place: 'The department store', doses: 3, spare: 3, coins: [20, 50, 100, 200], needs: ['Tape measures', 'Coat hangers', 'White thread'],
    tip: 'Step onto an empty plinth and strike a pose. To a zombie, he is a very good mannequin.',
    map: [
      '#################',
      '#SSSS1SSSSSS2SSS#',
      '#...............#',
      '#.A...........B.#',
      '#..M..O...M..O..#',
      '#...............#',
      '#..==.......==..#',
      '#.......P.......#',
      '#.C.M...O...M.D.#',
      '#...............#',
      '#..S..S...S..S..#',
      '#..S..S.E.S..S..#',
      '#..S..S...S..3..#',
      '#...............#',
      '#..M..O.F.O..M..#',
      '#...............#',
      '#...R...@...R...#',
      '#######>>>#######'],
    folk: [G('ABDC', { wait: 0.6 }), G('DCAB', { wait: 0.6 }), G('EF', { wait: 1.8 })],
  },
  {
    id: 'n4', title: 'Food court', place: 'The food court', doses: 5, spare: 4, coins: [10, 20, 50, 100, 200], needs: ['Paper cups', 'Teaspoons', 'Napkins', 'A clean tray'],
    tip: 'The bin chicken takes any coin left on the floor. Get close, then shoo it to get them back.',
    map: [
      '#################',
      '#==1====2====3==#',
      '#...............#',
      '#.A...........B.#',
      '#..T.T.T.T.T.T..#',
      '#.......E.......#',
      '#..T.TG.*.HT.T..#',
      '#...............#',
      '#P.T.T.T.T.T.T.P#',
      '#.......F.......#',
      '#..T.T.....T.T..#',
      '#.C...........D.#',
      '#V..R..R.R..R..V#',
      '#...............#',
      '#=4=.........===#',
      '#......$.$......#',
      '#..P....@....P..#',
      '#######>>>#######'],
    folk: [G('AB', { wait: 2.2 }), G('CD', { wait: 2.2 }), Z('browser', 'G', 45), Z('browser', 'H', 135), Z('browser', 'F', 90)],
  },
  {
    id: 'n5', title: 'Level 3, or possibly 4', place: 'The car park', doses: 4, spare: 5, coins: [20, 50, 100, 200], needs: ['Jumper leads', 'A windscreen shade', 'Someone\'s umbrella'],
    tip: 'Hit a car with a coin and its alarm goes off. Everyone nearby goes to look. An intern is lost up here somewhere.',
    map: [
      '#################',
      '#1.............2#',
      '#.A...........B.#',
      '#..[].[]..[].[].#',
      '#...............#',
      '#..[].[]..[].[].#',
      '#.......G.......#',
      '##.###.....###.##',
      '#.......H.......#',
      '#..[].[]..[].[].#',
      '#.C...........D.#',
      '#..[].[]..[].[].#',
      '#...............#',
      '##.###..P..###.##',
      '#.E...........F.#',
      '#..[].[]..[]..3.#',
      '#...............#',
      '#U.....R@R.....U#',
      '#######>>>#######'],
    folk: [G('AB', { wait: 1 }), G('DC', { wait: 1 }), G('EF', { wait: 1.6 }), { type: 'intern', path: 'GH', wait: 2.4 }],
  },
  {
    id: 'n6', title: 'Wet floor', place: 'The west wing', doses: 4, spare: 4, coins: [5, 10, 20, 50, 100], needs: ['Mop heads', 'Hand soap', 'Sponges', 'A yellow sign'],
    tip: 'The scrubber leaves the floor wet, and wet floors squeak even when you sneak. Close behind it, nobody can hear a thing.',
    map: [
      '#################',
      '#S1SS#.....#SS2S#',
      '#....#..P..#....#',
      '#....#.....#....#',
      '##.###.....###.##',
      '#.A...........B.#',
      '#...S.S.S.S.S...#',
      '#...S.S.S.S.S...#',
      '#.E.S.S.S.S.S.F.#',
      '#...S.S.S.S.S...#',
      '#.D...........C.#',
      '##.###.....###.##',
      '#....#.....#....#',
      '#.G..#..R..#..H.#',
      '#3.....I.J.....4#',
      '######.....######',
      '######.$@..######',
      '#######>>>#######'],
    folk: [{ type: 'cleaner', path: 'ABCD', wait: 0 }, G('EF', { wait: 1.4 }), Z('guard', 'G', 45), Z('browser', 'H', 135)],
  },
  {
    id: 'n7', title: 'Grand reopening', place: 'The atrium', doses: 5, spare: 2, coins: [50, 100, 200], needs: ['Ribbon', 'Giant scissors', 'Gift bags', 'Balloons'],
    tip: 'All he has is big coins. The change machine breaks them up, loudly.',
    map: [
      '#################',
      '#SS1S..X.X..S2SS#',
      '#...............#',
      '#.A...R...R...B.#',
      '#...R.......R...#',
      '###....E.F....###',
      '#.....R...R.....#',
      '#..M....P....M..#',
      '#.....R...R.....#',
      '#.G....O.O....H.#',
      '#...R.......R...#',
      '#V..............#',
      '###..===.===..###',
      '#..........$....#',
      '#.C....P.P....D.#',
      '#3S...........S4#',
      '#S......@......S#',
      '#######>>>#######'],
    folk: [{ type: 'influencer', path: 'EF', wait: 3 }, { type: 'influencer', path: 'GH', wait: 1 }, G('AB', { wait: 1.2 }), G('CD', { wait: 1.4 }), G('BA', { wait: 1.2 })],
  },
  {
    id: 'n8', title: 'Smile, please', place: 'Home and electrical', doses: 4, spare: 4, coins: [10, 20, 50, 100, 200], needs: ['A desk fan', 'Light globes', 'Extension leads', 'A kettle'],
    tip: 'A camera tells everybody at once. A coin landing at its foot jams it for a while.',
    map: [
      '#################',
      '#S1S#S.....S#S2S#',
      '#...#...K...#...#',
      '#...#.......#...#',
      '#.......A.......#',
      '##.##..S.S..##.##',
      '#......S.S......#',
      '#.C....S.S....D.#',
      '#...==..B..==...#',
      '#...............#',
      '#PO..S.....S..OP#',
      '#....S..L..S....#',
      '##.###.....###.##',
      '#...#..E.F..#...#',
      '#...............#',
      '#3S.#.R...R.#.S4#',
      '#####...@...#####',
      '#######>>>#######'],
    folk: [{ type: 'camera', path: 'K', look: [35, 145] }, { type: 'camera', path: 'L', look: [215, 325] }, G('AB', { wait: 1.6 }), G('CD', { wait: 1 }), Z('browser', 'E', 90)],
  },
  {
    id: 'n9', title: 'Stocktake', place: 'The loading dock', doses: 6, spare: 3, coins: [5, 10, 20, 50, 100, 200], needs: ['Laminating pouches', 'Packing tape', 'A label maker', 'Bubble wrap', 'A new clipboard'],
    tip: 'The storeroom is all corners. He has wanted that clipboard for a long time.',
    map: [
      '#################',
      '#1....S...S....2#',
      '#.A...S...S...B.#',
      '#.SSS.S.O.S.SSS.#',
      '#.S....I.......S#',
      '#.S.SSSS.SSSS.S.#',
      '#.............S.#',
      '#.SS.S.....S.SS.#',
      '#.S..S.E.F.S..S.#',
      '#....S..3..S....#',
      '#.S..S.....S..S.#',
      '#.SS.SSS.SSS.SS.#',
      '#.C...........D.#',
      '#.SSS.S...S.SSS.#',
      '#.....S.K.S.....#',
      '#4.G..S...S..H.5#',
      '#$....R.*.R.....#',
      '#U......@......U#',
      '#######>>>#######'],
    folk: [G('AB', { wait: 1 }), { type: 'cleaner', path: 'CDBA', wait: 0 }, G('EF', { wait: 1.4 }), { type: 'camera', path: 'K', look: [200, 340] }, G('GH', { wait: 1.2 }), Z('browser', 'I', 90)],
  },
  {
    id: 'n10', title: 'Centre Management', place: 'The top floor', doses: 8, spare: 5, coins: [10, 20, 50, 100, 200], needs: ['The master key', 'A strongly worded letter'], mustCure: 'manager',
    tip: 'The Centre Manager would like to see you in his office. He would, that is, if you were careless.',
    map: [
      '#################',
      '#SSS#SQ.1.QS#SSS#',
      '#...#...A...#...#',
      '#.......a.......#',
      '#.G.#.......#.H.#',
      '##.###.....###.##',
      '#......P.P......#',
      '#.C...........D.#',
      '#..==..O.O..==..#',
      '#.......B.......#',
      '#..==..b....==..#',
      '#.E...........F.#',
      '##.###.....###.##',
      '#...#..R.R..#...#',
      '#.I.....c.....J.#',
      '#...#...d...#...#',
      '#S2S#.......#SSS#',
      '#####...@...#####',
      '#######>>>#######'],
    folk: [{ type: 'manager', path: 'Aa', posts: ['Aa', 'Bb', 'IJ'], wait: 1.8 }, G('CD', { wait: 1 }), G('FE', { wait: 1 }), Z('guard', 'H', 90), { type: 'camera', path: 'G', look: [10, 80] }],
  },
];

/** Late night shopping: the same floors, a new list, quicker people. Never ends. */
export function lateNight(n) {
  const from = NIGHTS[(n * 3 + 2) % (NIGHTS.length - 1)], hard = Math.min(1, n / 14);
  return {
    ...from, id: 'late', title: `Late night ${n + 1}`, tip: null, spare: Math.max(1, from.spare - Math.floor(n / 4)),
    quick: 1.06 + hard * 0.3, keen: 1 + hard * 0.5, needs: from.needs.map((_, i) => EXTRAS[(n * 5 + i) % EXTRAS.length]),
  };
}
const EXTRAS = ['Highlighters', 'Rubber bands', 'A spare lanyard', 'Tea bags', 'Bulldog clips', 'Wall putty', 'Hand cream', 'A quieter stapler', 'Gauze', 'Decaf', 'Bin liners', 'Receipt rolls', 'A step stool'];
