// Locum League: every number worth tuning. The rules are in sim.js (one night)
// and run.js (the twelve nights around it).

export const W = 6, H = 7;       // the dance floor
export const HOME = 4;           // our rows start here; a rival's are 0 to 2
export const BAR = 7;            // beats to the bar, like the music
export const BPM = 132;
export const BARS = 13;          // last drinks
export const LAST_NIGHT = 12;

export const RULES = {
  tokens: 8, income: 5, incomeEvery: 4, // one more token every so many nights
  cleanTip: 1,                          // for a night with nobody left over
  prices: [2, 3, 4, 5, 6, 7],           // by place in the queue
  wave: 1,
  licence: 10,
  pay: 3,                               // dollars into the till for each one taken, as a season is a long shift
  levels: 6, perLevel: 0.6,             // each handover adds this much of the first level
  stamina: 9,
  dropCures: 9,                         // cures to charge the pestle
  dropBars: 1,
  creamBeats: 10, slowBeats: 6, fizzBeats: 7,
  biteGrowth: 0.4,                      // tougher crowds are also more tiring, by this power
  mostLost: 4,                          // licence points one bad night can cost
  crowdGrowth: [0.2, 0.05],              // how much tougher the crowd is each night, and how fast that speeds up
};

/** How many locums may stand on the floor, besides the pharmacist. */
export const wristbands = (night) => Math.min(8, 2 + Math.ceil(night / 2));

// What each medicine does. `tempo` is how much charge an act takes: a locum
// gains one a beat, and two on a lit tile.
export const MEDICINES = {
  nozombitol: { power: 3.4, tempo: 4, range: 4, stamina: 1, hue: '#ff4fb4', does: 'Long throws at whoever is closest.' },
  grrrglex: { power: 2.1, tempo: 4, range: 2, area: 1, stamina: 1.1, hue: '#2ff5d7', does: 'Short spray. Hits its target and everyone beside them.' },
  calmadownadol: { power: 2.3, tempo: 4, range: 3, slow: true, stamina: 1, hue: '#ff9a2a', does: 'Slows whoever it hits to half speed.' },
  shufflease: { power: 1.2, tempo: 6, range: 4, fizz: true, stamina: 0.9, hue: '#ffee48', does: 'Lobs a fizzing puddle that doses whoever stands in it.' },
  rigormortisnt: { power: 5, tempo: 4, range: 1, strip: true, stamina: 2, hue: '#b884ff', does: 'Up close and very tough. Strips hard hats.' },
  undeadine: { power: 2.6, tempo: 6, range: 3, area: 1, stamina: 0.9, hue: '#39f0ff', does: 'A big splash that hits a three by three patch.' },
  factor5000: { power: 1.8, tempo: 5, range: 3, shield: 2, stamina: 1.1, hue: '#ffe14a', does: 'Also shields whichever workmate is most tired.' },
  placebolol: { power: 10.5, tempo: 4, range: 4, luck: 1 / 3, stamina: 1, hue: '#ff7ad0', does: 'Does nothing two times in three. The third is a miracle.' },
  pestle: { power: 4.5, tempo: 4, range: 1, area: 1, stamina: 2.4, hue: '#ffc83c', does: 'Hits everyone around him. Wherever he stands is always lit.' },
};

// Counted across everyone on the floor. Steps are at 2, 4 and 6 people.
export const STEPS = [2, 4, 6];
export const HABITS = {
  caffeine: { name: 'Caffeinated', icon: '☕', at: [0.25, 0.55, 1], says: (n) => `They work ${Math.round(n * 100)}% faster.` },
  scholar: { name: 'Overqualified', icon: '🎓', at: [0.3, 0.7, 1.3], says: (n) => `Their medicine is ${Math.round(n * 100)}% stronger.` },
  union: { name: 'Unionised', icon: '✊', at: [0.45, 1, 1.8], says: (n) => `They have ${Math.round(n * 100)}% more stamina.` },
  dancer: { name: 'Dancer', icon: '🪩', at: [1, 2, 3], says: (n) => ['They hop to a lit tile beside them.', 'They hop to the light, and work three times as fast in it.', 'They hop to the light, and work four times as fast in it.'][n - 1] },
  chatty: { name: 'Small talk', icon: '💬', at: [0.25, 0.45, 0.7], says: (n) => `${Math.round(n * 100)}% of their doses stop a zombie to chat for two beats.` },
  owl: { name: 'Night owl', icon: '🦉', at: [0.07, 0.14, 0.24], says: (n) => `They get ${Math.round(n * 100)}% stronger every bar.` },
  hustle: { name: 'Side hustle', icon: '🕯️', at: [1, 3, 5], says: (n) => `They bring in ${n} extra token${n > 1 ? 's' : ''} a night.` },
};

// The locums. Each has one medicine and one habit; handovers pass habits on.
export const LOCUMS = {
  bev: { name: 'Bev', age: 61, medicine: 'nozombitol', habit: 'union', line: 'Has outlasted four owners and a flood.' },
  dougal: { name: 'Dougal', age: 35, medicine: 'rigormortisnt', habit: 'union', line: 'Applies cream like he\'s plastering a wall.' },
  olu: { name: 'Olu', age: 38, medicine: 'shufflease', habit: 'union', line: 'Read the award rates. All of them. Aloud.' },
  kit: { name: 'Kit', age: 28, medicine: 'grrrglex', habit: 'caffeine', line: 'On her fifth coffee. It is six o\'clock.' },
  shaz: { name: 'Shaz', age: 44, medicine: 'rigormortisnt', habit: 'caffeine', line: 'Business in the front, ointment in the back.' },
  anand: { name: 'Anand', age: 45, medicine: 'nozombitol', habit: 'scholar', line: 'Has three degrees, and will list them.' },
  marguerite: { name: 'Margot', age: 58, medicine: 'calmadownadol', habit: 'scholar', line: 'Wrote the textbook. Corrects your copy.' },
  zahra: { name: 'Zahra', age: 32, medicine: 'undeadine', habit: 'scholar', line: 'Wears the goggles on weekends too.' },
  col: { name: 'Big Col', age: 50, medicine: 'calmadownadol', habit: 'chatty', line: 'Asks about your mum. Knows your mum.' },
  rafferty: { name: 'Rafferty', age: 29, medicine: 'factor5000', habit: 'chatty', line: 'Has a story about this. It isn\'t about this.' },
  tevita: { name: 'Tevita', age: 26, medicine: 'shufflease', habit: 'dancer', line: 'Came for the floor. Stayed for the super.' },
  duc: { name: 'Duc', age: 33, medicine: 'grrrglex', habit: 'dancer', line: 'Never once dispensed standing still.' },
  pia: { name: 'Pia', age: 31, medicine: 'nozombitol', habit: 'dancer', line: 'State finalist. Won\'t say in what.' },
  wen: { name: 'Mr Wen', age: 67, medicine: 'placebolol', habit: 'owl', line: 'Awake since a conference in Cairns.' },
  ingrid: { name: 'Ingrid', age: 52, medicine: 'undeadine', habit: 'owl', line: 'Prefers the dark. Prefers the quiet. Is here anyway.' },
  carmen: { name: 'Carmen', age: 40, medicine: 'factor5000', habit: 'hustle', line: 'Sells candles on the side. And from the side.' },
  jonty: { name: 'Jonty', age: 24, medicine: 'placebolol', habit: 'hustle', line: 'Has a podcast. Please don\'t ask about it.' },
  // Joins the queue once she has been cured on night 5.
  tilly: { name: 'Tilly', age: 23, medicine: 'grrrglex', habit: 'chatty', line: 'Intern. Holds back crowds with one hand.', intern: true },
};

// The crowd. `step` is beats between steps, `bite` how much each pester tires a locum.
export const CROWD = {
  shuffler: { hp: 8, step: 2, bite: 1, pay: 4, weight: 1, does: 'Slow, and wearing one thong.' },
  jogger: { hp: 6, step: 1, bite: 1, pay: 4, weight: 1, does: 'Twice as quick on their feet.' },
  tradie: { hp: 13, step: 2, bite: 1, armour: 1.6, pay: 7, weight: 1, does: 'The hard hat blunts every dose. Cream takes it off.' },
  influencer: { hp: 10, step: 2, bite: 1, pay: 7, weight: 1, ring: true, does: 'Their ring light spoils the mood: nobody beside them stops to dance.' },
  sunburnt: { hp: 12, step: 2, bite: 1.5, pay: 6, weight: 1, hot: true, does: 'So hot that syrup and fizz boil off.' },
  hen: { hp: 6, step: 2, bite: 1, pay: 4, weight: 1, does: 'Arrives in fours. Cure one and the others stop to check on her.' },
  frontrower: { hp: 27, step: 1, bite: 3, pay: 12, weight: 2, does: 'Runs straight down the floor and hits hard.' },
  intern: { hp: 12, step: 2, bite: 1, pay: 0, weight: 0, joins: true, does: 'Someone from the pharmacy. Cure her and she joins.' },
  headliner: { hp: 118, step: 3, bite: 3, pay: 60, weight: 5, boss: true, does: 'Changes the track every two bars, and the lights with it.' },
};

const last = BAR - 1, noise = (x, y, b) => { const n = Math.sin(x * 127.1 + y * 311.7 + b * 74.7) * 43758.5453; return n - Math.floor(n); };
// Which tiles are lit on each beat of the bar. y 0 is the far edge.
export const TRACKS = {
  middle: { name: 'Middle Eight and a Half', hue: 312, lit: (x, y, b) => (x === 2 || x === 3 ? b % 2 === 0 : x === 1 || x === 4 ? b === 1 || b === 5 : b === 3) },
  wall: { name: 'Wallflower, Extended Mix', hue: 188, lit: (x, y, b) => (x === 0 || x === 5 ? b !== 2 && b !== 5 : (b === 2 || b === 5) && (x + y) % 2 === 0) },
  conga: { name: 'Conga Line to the Taxi Rank', hue: 84, lit: (x, y, b) => (x * 2 + y + BAR * 2 - b) % BAR < 3 },
  spots: { name: 'Two Spotlights, One Ladder', hue: 48, lit: (x, y, b) => (b <= 3 && x <= 1 && (y === 5 || y === 4)) || (b >= 3 && x >= 4 && y >= 5) || (b % 2 === 0 && y === 2) || (b === 5 && y === 6 && x < 4) },
  back: { name: 'Back Row, Bad Posture', hue: 272, lit: (x, y, b) => (y === 6 ? b < 5 : y === 4 ? b === 5 || (b === 2 && x % 2 === 0) : y === 5 ? b === last || (b === 3 && x % 2 === 1) : b % 3 === 0 && (x + y) % 2 === 0) },
  front: { name: 'Closest to the Speakers', hue: 340, lit: (x, y, b) => (y === 4 ? b !== 1 && b !== 4 : y === 5 ? b === 1 || (b === 4 && x % 3 === 0) : y === 6 ? b === last && x % 2 === 0 : b === 1 || b === 4) },
  zigzag: { name: 'Parallel Parking in 7/8', hue: 160, lit: (x, y, b) => (x + (y >> 1)) % 2 === b % 2 },
  corners: { name: 'Everybody Get in the Corner', hue: 24, lit: (x, y, b) => ((x < 2 || x > 3) && y >= 5 ? b % 3 !== 2 : y < 4 ? (x === 2 || x === 3) && b % 2 === 1 : b === 2) },
  broken: { name: 'Fault in the Wiring', hue: 206, lit: (x, y, b) => noise(x, y, b) < 0.08 + noise(x + 9, y, 3) * 0.72 },
};

// The nights. The crowd is read as type and count; `over` is how many beats they
// take to arrive. A derby has a rival's team on the far side, after the same crowd.
export const NIGHTS = [
  { name: 'Soft opening', crowd: 'shuffler6', over: 21 },
  { name: 'Two for one', crowd: 'shuffler5 jogger4', over: 26 },
  { name: 'Hi-vis night', crowd: 'shuffler4 tradie3 jogger2', over: 28 },
  { name: 'Derby', derby: true, crowd: 'shuffler8 jogger4', over: 34 },
  { name: 'Staff discount', crowd: 'intern1 shuffler5 influencer3 jogger3', over: 32 },
  { name: 'Hens night', crowd: 'hen8 jogger3 tradie2', over: 34 },
  { name: 'Pool party', crowd: 'sunburnt6 influencer2 shuffler5', over: 34 },
  { name: 'Derby', derby: true, crowd: 'shuffler6 tradie4 sunburnt4 jogger4', over: 40 },
  { name: 'After the footy', crowd: 'frontrower3 tradie4 jogger6', over: 38 },
  { name: 'Everyone\'s birthday', crowd: 'hen8 influencer3 sunburnt4 frontrower2', over: 40 },
  { name: 'Grand final', derby: true, crowd: 'frontrower3 tradie5 hen8 jogger6', over: 44 },
  { name: 'The Headliner', crowd: 'headliner1 shuffler6 jogger5 influencer3 tradie3', over: 42 },
];

// Grades of the league. Winning one opens the next.
export const GRADES = [
  { id: 'c', name: 'C Grade', tough: 1, blurb: 'Social. Someone brings oranges.' },
  { id: 'b', name: 'B Grade', tough: 1.4, blurb: 'People have opinions about your roster.' },
  { id: 'a', name: 'A Grade', tough: 2.8, blurb: 'There is a mascot, and he hates you.' },
];

// After each derby, pick one.
export const PRIZES = {
  encore: { name: 'Encore', icon: '🔁', does: 'The pestle can be slammed twice a night.' },
  badges: { name: 'Name badges', icon: '📛', does: 'Everyone has 25% more stamina. Being called by name helps.' },
  thermos: { name: 'The good thermos', icon: '🫖', does: 'Everyone starts the night ready to go.' },
  wristband: { name: 'Extra wristband', icon: '🎟️', does: 'One more locum can stand on the floor.' },
  tea: { name: 'Bottomless tea', icon: '♨️', does: 'The first two to sit down each night get back up.' },
  lamp: { name: 'Bar fridge light', icon: '💡', does: 'Your back row is always lit.' },
  tab: { name: 'Bar tab', icon: '🍹', does: 'Two more tokens every night.' },
  laminator: { name: 'The laminator', icon: '📋', does: 'Every handover gives you a token back.' },
  fog: { name: 'Fog machine', icon: '🌫️', does: 'The crowd gets lost, and arrives more slowly.' },
  speaker: { name: 'Bigger speaker', icon: '🔊', does: 'A slam also stops everyone for an extra bar.' },
};

// Bought once with the business's money, for every season after.
export const CLOAKROOM = {
  float: { name: 'Petty cash', blurb: 'Start each season with two more tokens.', cost: [150, 400, 900], max: 3 },
  couch: { name: 'Longer couch', blurb: 'One more seat for locums who aren\'t on the floor.', cost: [300, 700], max: 2 },
  queue: { name: 'Better rope', blurb: 'See one more person in the queue.', cost: [450], max: 1 },
  mortar: { name: 'Heavier pestle', blurb: 'The pharmacist hits 20% harder.', cost: [250, 600, 1200], max: 3 },
};
export const SEATS = 3;

export const LOOKS = {
  2: { name: 'He has dressed for it', line: 'A sequinned dinner jacket, under the coat. The bow tie is visible from space.' },
  3: { name: 'Gold trim', line: 'The coat got longer. Nobody saw it happen.' },
  4: { name: 'He is on fire', line: 'It\'s teal. The fire warden has been told.' },
};
