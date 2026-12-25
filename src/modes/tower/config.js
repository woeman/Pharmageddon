// Every number worth tuning in Steep Dose: the streets, the gear and the shifts.
//
// The board is WIDE by TALL. y = 0 is the top of the hill, where the pharmacy
// is, and y = TALL is the bottom. Distances are in board units, times in seconds.

export const WIDE = 9;
export const TALL = 14;

export const RULES = {
  favours: 12,        // in hand at the start of a shift
  waveFavours: 3,     // for getting through a lot
  earlyFavours: 3,    // most you can get for sending the next lot up early
  rest: 16,           // seconds before the next lot comes up by itself
  stilts: 8,          // raids the pharmacy can take before it comes down
  stride: 8.5,        // turns a zombie's shared speed into units a second
  strength: 4.5,      // turns a zombie's shared doses into doses here
  pressure: 0.35,     // how much faster gear works at the very bottom of the hill
  outlook: 0.3,       // how much further it reaches at the very top
  runoff: 0.35,       // share of each dose that runs off down the road
  flow: 1.5,          // how fast it runs, in units a second
  dries: 0.28,        // share of it that dries up each second
  soak: 2.6,          // how quickly it works on whoever walks through it
  tumbleSpeed: 4.5,   // how fast people roll down the hill
  refund: 0.7,        // share of the price for giving gear back
  packBlocks: 0.75,   // share of a dose a backpack stops, from behind
  glare: 0.5,         // the influencer's ring light: extra speed for everyone near
  glareReach: 1.7,
  coneEvery: 9, coneReach: 2.4, coneLasts: 14,
  chargeEvery: 6, chargeLasts: 1.6, // the front rower's
  ibisPatience: 7, ibisTakes: 2,
  customerSpeed: 3.2,
  hero: { speed: 3.4, reach: 2, every: 1, dose: 1.8 },
  slam: { reach: 1.9, tumble: 3, dose: 4, charge: 1 / 16 },
  noor: 0.12,         // extra pressure for all gear once Noor is on staff
  piano: { dose: 14, tumble: 2.5, speed: 6, slips: 1.6 },
};

/** The gear, in the order it turns up. `better` is what the first upgrade
 *  multiplies. `forks` are the two ways to finish it. */
export const GEAR = {
  sprinkler: {
    name: 'Sprinkler', cost: 5, reach: 1.9, every: 0.75, dose: 1,
    blurb: 'Quick, cheap squirts of Nozombitol.',
    upgrade: 5, better: { dose: 1.65, reach: 1.1 },
    forks: [
      { id: 'blast', name: 'Full Blast', cost: 9, better: { every: 0.5, dose: 1.1 }, blurb: 'Twice as quick. The council has rules about this.' },
      { id: 'soaker', name: 'Leaky Hose', cost: 9, better: { dose: 1.45, runoff: 3.4 }, blurb: 'Far more runs off down the hill.' },
    ],
  },
  clothesline: {
    name: 'Clothesline', cost: 8, reach: 1.45, every: 1.25, dose: 1.5, all: true,
    blurb: 'Spins, and flicks medicine over everyone close by.',
    upgrade: 7, better: { dose: 1.55, reach: 1.1 },
    forks: [
      { id: 'spin', name: 'Spin Cycle', cost: 12, better: { every: 0.6, reach: 1.15 }, blurb: 'Faster and wider. Hold on to your undies.' },
      { id: 'towels', name: 'Wet Towels', cost: 12, better: { dose: 1.25, tumble: 0.45 }, blurb: 'Every whack knocks them back down the hill.' },
    ],
  },
  washer: {
    name: 'Pressure Washer', cost: 9, reach: 3.1, every: 1.7, dose: 3.7, strips: 3,
    blurb: 'Long range. Rigormortisn\'t takes hard hats off three times as fast.',
    upgrade: 8, better: { dose: 1.65, reach: 1.08 },
    forks: [
      { id: 'lance', name: 'Straight Through', cost: 13, better: { pierce: true }, blurb: 'Goes through everyone in the line, and their washing.' },
      { id: 'overkill', name: 'Way Too Much', cost: 13, better: { dose: 2.1, tumble: 0.5 }, blurb: 'One person at a time, very thoroughly.' },
    ],
  },
  pool: {
    name: 'Paddling Pool', cost: 7, reach: 1.7, slow: 0.42, soaks: 0.35,
    blurb: 'Overflows with Shufflease. Everyone wades.',
    upgrade: 6, better: { slow: 1.2, soaks: 2, reach: 1.1 },
    forks: [
      { id: 'deep', name: 'The Deep End', cost: 10, better: { slow: 1.3, reach: 1.15 }, blurb: 'Wading becomes swimming. Nobody brought goggles.' },
      { id: 'bubbles', name: 'Bubble Bath', cost: 10, better: { soaks: 4.2 }, blurb: 'The foam does the curing. It also sings.' },
    ],
  },
  tank: {
    name: 'Water Tank', cost: 8, reach: 2.2, boost: 0.25, rain: 1,
    blurb: 'More pressure for all the gear around it, and a favour after every lot.',
    upgrade: 7, better: { boost: 1.6, reach: 1.1 },
    forks: [
      { id: 'header', name: 'Header Tank', cost: 11, better: { boost: 1.45, reach: 1.2 }, blurb: 'Taller, so everything squirts harder.' },
      { id: 'rebate', name: 'Water Rebate', cost: 11, better: { rain: 4 }, blurb: 'Four favours after every lot. The paperwork is done.' },
    ],
  },
  cannon: {
    name: 'Sunscreen Cannon', cost: 13, reach: 4.1, least: 1, every: 2.9, dose: 4.6, splash: 0.95,
    blurb: 'Lobs Factor 5000 across the hill. It lands on groups.',
    upgrade: 11, better: { dose: 1.6, reach: 1.08 },
    forks: [
      { id: 'family', name: 'Family Size', cost: 17, better: { splash: 1.5, dose: 1.15 }, blurb: 'A much bigger splat.' },
      { id: 'reapply', name: 'Reapply Often', cost: 17, better: { every: 0.52 }, blurb: 'Every four minutes, it says. He does every two seconds.' },
    ],
  },
  bins: {
    name: 'Bin Night', cost: 11, reach: 2, every: 8, dose: 4, tumble: 1.5, roll: 7,
    blurb: 'Lets a wheelie bin go. It bowls people all the way down.',
    upgrade: 9, better: { dose: 1.6, roll: 1.25 },
    forks: [
      { id: 'recycling', name: 'Both Bins', cost: 14, better: { every: 0.5 }, blurb: 'Twice as often. It is that week.' },
      { id: 'green', name: 'Green Waste', cost: 14, better: { dose: 2.2, tumble: 1.6 }, blurb: 'Very heavy. Mostly palm fronds and regret.' },
    ],
  },
};

/** What each zombie is worth in favours, and how they turn up. */
export const FOLK = {
  s: { type: 'shuffler', favours: 1, gap: 1.15 },
  j: { type: 'jogger', favours: 1, gap: 0.8, steps: true },
  t: { type: 'tradie', favours: 2, gap: 1.7, hat: 9 },
  u: { type: 'sunburnt', favours: 2, gap: 1.4 },
  b: { type: 'backpacker', favours: 2, gap: 1.7 },
  c: { type: 'council', favours: 2, gap: 2.4 },
  i: { type: 'influencer', favours: 2, gap: 2 },
  p: { type: 'peloton', favours: 1, gap: 0.42, steps: true },
  f: { type: 'frontrower', favours: 3, gap: 2.2, steps: true },
  n: { type: 'intern', favours: 3, gap: 1 },
  P: { type: 'piano', favours: 8, gap: 3 },
  x: { type: 'ibis', favours: 0, gap: 3 },
};

/** Said the first time each one turns up. */
export const MEET = {
  shuffler: 'Slow, and there are a lot of them.',
  jogger: 'Quick. Never stops the watch.',
  tradie: 'His hard hat soaks up medicine. A pressure washer has it off in no time.',
  sunburnt: 'So hot he dries the road as he walks. Runoff and paddling pools do nothing to him.',
  backpacker: 'That pack stops nearly everything from behind. Hit him from uphill.',
  council: 'Puts a traffic cone on your gear and it stops. Tap the cone to get rid of it.',
  influencer: 'Everyone near her ring light hurries. Cure her first.',
  peloton: 'They arrive together and they do not slow down. Clotheslines love them.',
  frontrower: 'Lowers his head and charges. Nothing knocks him over.',
  piano: 'Four removalists, one piano, wrong address. Cure them and the piano goes back down by itself.',
  ibis: 'Not a zombie. He wants your favours. Tap him.',
  intern: 'Under there is Noor, 38, who was a hydraulic engineer. Cure her and she will fix your pressure.',
};

/** Noor joins here and nowhere else. Same shape as the interns in data/world.json. */
export const NOOR = {
  name: 'Noor', age: 38, ability: 'More pressure for all your gear',
  smitten_by: 'He bled the pipes without being asked',
  cured_by: 'He then bled the neighbours\' pipes',
};

// Each street has one or more ways up, as corners that get rounded off, and the
// yards where the neighbours will let him put things.
const DOOR = [4.5, 1.75];
export const STREETS = {
  stilt: {
    name: 'Stilt Street',
    routes: [{ pts: [[1.5, 15], [1.5, 12.7], [7.5, 11.1], [7.5, 9.5], [1.5, 8], [1.5, 6.3], [7.4, 5], [7.2, 3.1], [4.5, 2.9], DOOR] }],
    yards: [[3.4, 13.3], [4.2, 10.5], [6.2, 12.6], [2.4, 10.4], [6, 9.9], [8.5, 12.4], [3.5, 7.2], [5.6, 7.4], [0.85, 9.5], [7.6, 7], [3.3, 4.7], [5.7, 4.1], [1.5, 4.4], [2.7, 2.7]],
  },
  gutter: {
    name: 'Gutter Lane',
    routes: [{ pts: [[4.5, 15], [4.5, 11.8], [1.4, 10.3], [1.4, 7], [4.6, 5.9], [6.3, 7.1], [7.8, 6.6], [7.6, 3.9], [4.5, 3.4], DOOR] }],
    yards: [[3.2, 13], [5.8, 12.9], [5.6, 11], [2.8, 9.4], [0.5, 12], [2.7, 7.9], [4.6, 7.5], [6.2, 8.6], [6.3, 5.4], [3.2, 5.1], [7.7, 8.3], [5, 4.7], [6.5, 2.6], [2.8, 2.9], [1, 5.2]],
  },
  mower: {
    name: 'Mower Rise',
    routes: [
      { pts: [[1.4, 15], [1.4, 11.2], [4.5, 9.6], [4.5, 7.5], [1.5, 6.4], [1.5, 4.2], [4.5, 3.4], DOOR] },
      { pts: [[7.6, 15], [7.6, 11.2], [4.5, 9.6], [4.5, 7.5], [1.5, 6.4], [1.5, 4.2], [4.5, 3.4], DOOR] },
    ],
    yards: [[2.7, 13], [6.3, 13], [4.5, 11.3], [2.7, 11.9], [6.3, 11.9], [3, 8.8], [6, 8.7], [5.7, 7.2], [2.9, 5.2], [4.6, 5.8], [0.75, 7.9], [5.8, 4.2], [2.7, 2.9], [6.2, 2.7]],
  },
  park: {
    name: 'Double Park Hill',
    routes: [
      { pts: [[4.5, 15], [4.5, 12.6], [1.4, 11.2], [1.4, 7.4], [4.5, 5.7], DOOR] },
      { pts: [[4.5, 15], [4.5, 12.6], [7.6, 11.2], [7.6, 7.4], [4.5, 5.7], DOOR] },
    ],
    yards: [[3.1, 13.4], [5.9, 13.4], [4.5, 11], [2.8, 9.9], [6.2, 9.9], [4.5, 9.4], [2.8, 8.2], [6.2, 8.2], [4.5, 7.5], [2.2, 5.5], [6.8, 5.5], [3.2, 4.4], [5.8, 4.4], [3.1, 2.7], [5.9, 2.7]],
  },
  drop: {
    name: 'The Big Drop',
    // The second way up is the public steps. Anyone in a hurry takes them.
    routes: [
      { pts: [[1.4, 15], [1.4, 12.9], [7.6, 12.3], [7.6, 9.8], [1.4, 9.2], [1.4, 6.5], [7.6, 5.9], [7.6, 3.6], [4.5, 3.2], DOOR] },
      { steps: true, pts: [[4.5, 15], DOOR] },
    ],
    yards: [[2.9, 14], [6.1, 13.7], [3.3, 11.4], [5.6, 11.15], [8.5, 13.6], [2.4, 10.7], [3.5, 7.95], [5.6, 7.9], [6.7, 10.9], [2.45, 7.55], [3.3, 4.7], [5.7, 4.6], [0.8, 10.8], [6.75, 7.6], [2.4, 3.2]],
  },
};

/** A lot is written like "s6 j3": six shufflers, then three joggers. A plus
 *  sends the next group up at the same time as the one before. */
// tough: how much medicine everyone needs. worth: roughly what a tidy shift
// takes at the counter, before any run of cures.
export const SHIFTS = [
  { id: 't1', street: 'stilt', title: 'House call', gear: 'sprinkler', tough: 1.0, worth: 220,
    tip: 'Medicine that misses isn\'t wasted. It runs off down the road and treats whoever is below.',
    lots: ['s4', 's6', 's5 j2', 's8', 's6 +j4'] },
  { id: 't2', street: 'stilt', title: 'Washing day', gear: 'clothesline', tough: 1.3, worth: 260,
    tip: 'Low yards have better pressure, so gear works faster. High yards have a better view, so it reaches further.',
    lots: ['s6', 'j5', 's6 +j3', 's10', 'j6 s4', 's10 +j6'] },
  { id: 't3', street: 'gutter', title: 'Quote on the day', gear: 'washer', tough: 1.5, worth: 290,
    lots: ['s6', 's5 t1', 'j6', 's6 +t2', 's6 j6', 't4 +s6', 's8 +j5 t2'] },
  { id: 't4', street: 'gutter', title: 'Heat advisory', gear: 'pool', tough: 1.6, worth: 310,
    lots: ['s8', 'j7', 's5 u2', 't3 +s5', 'j8 +x1', 'u4 +s6', 's10 +j8 u2'] },
  { id: 't5', street: 'mower', title: 'Under pressure', gear: 'tank', tough: 1.58, worth: 330, noor: true,
    lots: ['s8', 's6 +j4', 'b3 s4', 'n1 +s6', 't4 +j6', 'b4 +s8 +x1', 's12 +j8 t2'] },
  { id: 't6', street: 'mower', title: 'Group booking', gear: 'cannon', tough: 1.8, worth: 360,
    lots: ['s10', 'p4 s4', 't4 +s6', 'p4 +b3', 'u4 +s8', 'c1 +p8', 'j10 +t4 +x1', 's14 +p8 b2'] },
  { id: 't7', street: 'park', title: 'Bin night', gear: 'bins', tough: 1.75, worth: 380,
    lots: ['s10', 'j8 +t2', 'c2 +s8', 'i1 +s10', 'p8 +b3', 'f2 +s8 +x1', 'i2 +j10', 's16 +t5 c2'] },
  { id: 't8', street: 'park', title: 'Grand final', tough: 1.2, worth: 400,
    lots: ['s12', 'f2 +j6', 't5 +b3', 'i2 +p8', 'f3 +s10 +x1', 'u6 +c2', 'j12 +f3', 's16 +i2 f4'] },
  { id: 't9', street: 'drop', title: 'Stairs or ramp', tough: 1.65, worth: 350,
    tip: 'Anyone in a hurry takes the public steps, straight up the middle.',
    lots: ['s10', 'j8', 's10 +p4', 't5 +j6', 'c2 +b4 +x1', 'i2 +p8', 'f3 +s12', 'u6 +j10', 's16 +p8 f3'] },
  { id: 't10', street: 'drop', title: 'Delivery for Level One', tough: 1.75, worth: 380,
    tip: 'The Removalists have a piano for you. You did not order a piano.',
    lots: ['s12', 'j8 +t3', 'b5 +p4', 'i2 +s12', 'f4 +c2 +x1', 'u5 +j10', 't8 +p8', 's10 P1 +s8 +j6'] },
];

const LONG = ['s12 +j4', 't5 +s8', 'p8 +b3', 'i2 +s12', 'u6 +c2 +x1', 'f4 +j8', 'b6 +p8', 's16 +t6', 'i2 +f4 +x1', 'P1 +s10 +j8'];
/** The road closure: one long shift on any street, until the house comes down. */
export function closure(street) {
  return { id: 'closure', street, title: 'Until further notice', tough: 1, endless: true,
    lots: LONG, lot: (n) => ({ send: LONG[n % LONG.length], more: 1 + Math.floor(n / LONG.length) * 0.25, tough: 1.3 + n * 0.12 + Math.max(0, n - 7) ** 2 * 0.045 }) };
}

/** Things to buy between shifts. They stay bought. */
export const SHED = {
  stilt: { name: 'Spare stilt', max: 2, cost: [180, 420], blurb: 'The pharmacy survives one more raid.' },
  baking: { name: 'Lamingtons', max: 3, cost: [120, 280, 520], blurb: 'The neighbours start each shift owing you one more favour.' },
  boots: { name: 'Better boots', max: 2, cost: [150, 350], blurb: 'He throws a bit further and gets about faster.' },
  grip: { name: 'Pestle grip', max: 2, cost: [160, 360], blurb: 'The golden pestle is ready 20% sooner.' },
};

/** Said when the hero changes into a grander look at the end of a shift. */
export const LOOKS = {
  2: { name: 'He has a jumper now', line: 'Teal cable knit. It is 34 degrees. He has not mentioned it.' },
  3: { name: 'Gold on the coat', line: 'He says it is high visibility, for the traffic.' },
  4: { name: 'The hill looks up to him', line: 'It is flames now. They are up to code.' },
};
