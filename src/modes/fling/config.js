// Every number and level worth fiddling with in Take Two and Fling.
//
// Distances are in metres, y points up and the river's surface is y = 0. The
// stage is 10 wide. He stands on the cliff at the left, 8 above the water.

export const RULES = {
  gravity: 10,
  launch: { x: 2.1, y: 9.7 }, // where the pestle meets the tablet
  maxSpeed: 13,
  mackSpeed: 1.12,       // Mack's longer throws, once he has been rescued
  guide: 0.5,            // seconds of flight shown while aiming
  mackGuide: 0.95,
  blobDose: 0.25,        // medicine in one blob of foam
  fuse: 0.8,             // seconds from first landing to fizzing
  wetFuse: 0.3,          // the same, once it is in the river
  spare: 20,             // paid for each tablet left over
  bulk: 3,               // cures from one fling before the rest pay 1.5x
};

// radius/density: how it flies and hits     touch: doses given by a direct hit
// foam: blobs of foam when it fizzes        burst: how fast the foam spreads
// push: how hard the fizz shoves things     lift: the same for a boat, from the river
// smash: extra damage to boxes and planks
export const MEDICINES = {
  nozombitol: { radius: 0.34, density: 1.1, bounce: 0.25, touch: 2, foam: 30, burst: 4.6, push: 2.4, lift: 1.6, smash: 1.3, tip: 'Tap while it flies to fizz early.' },
  shufflease: { radius: 0.42, density: 0.7, bounce: 0.2, touch: 1, foam: 52, burst: 6, push: 3.6, lift: 3.4, smash: 1, tip: 'Huge fizz. Best dropped in the river, right beside a boat.' },
  rigormortisnt: { radius: 0.4, density: 4.2, bounce: 0.1, touch: 5, foam: 14, burst: 3, push: 1.6, lift: 1.2, smash: 3, tip: 'Heavy. Goes straight through timber and hard hats.' },
  undeadine: { radius: 0.33, density: 0.9, bounce: 0, touch: 1, foam: 44, burst: 2.6, push: 0.4, lift: 0.4, smash: 0.8, shower: true, tip: 'Tap above them to rain it down.' },
  placebolol: { radius: 0.3, density: 1, bounce: 0.86, touch: 2, foam: 0, burst: 0, push: 0, lift: 0, smash: 0.7, bounces: 7, tip: 'No foam. Bounces, and cures by sheer confidence.' },
};

// density: under 1 floats     hp: how much hitting it takes, Infinity never breaks
export const MATERIALS = {
  timber: { density: 0.45, friction: 0.6, hp: 3.2 },
  crate: { density: 0.35, friction: 0.6, hp: 4 },
  glass: { density: 0.7, friction: 0.4, hp: 0.9 },
  tin: { density: 0.6, friction: 0.5, hp: Infinity },
  steel: { density: 1.5, friction: 0.6, hp: Infinity },
  drum: { density: 0.7, friction: 0.5, hp: Infinity },
  cooler: { density: 0.25, friction: 0.5, hp: 3 },
  keg: { density: 0.8, friction: 0.6, hp: Infinity, foam: 34, push: 3 }, // VivaGlug: fizz sets it off
};

// Boats list what they carry as [what, x from the boat's middle, height of its
// base above the deck, width, height]. Drums, crates and so on have usual
// sizes, so width and height can be left out.
export const SIZES = { crate: [0.85, 0.78], drum: [0.62, 0.92], cooler: [0.8, 0.54], keg: [0.68, 0.86] };

const post = (x, y, h = 1.7) => ['timber', x, y, 0.22, h];
const plank = (x, y, w) => ['timber', x, y, w, 0.2];
const roof = (x, y, w) => ['tin', x, y, w, 0.12];

export const LEVELS = [
  {
    id: 'food', title: 'Take with food', par: 1,
    tip: 'Drag back anywhere, then let go. The fizz does the curing.',
    tray: ['nozombitol', 'nozombitol', 'nozombitol'],
    boats: [{ x: 6.6, w: 4.6, name: 'Brunch Barge', load: [['cooler', -0.2, 0]], folk: [['shuffler', 0.9, 0], ['shuffler', -1.3, 0]] }],
  },
  {
    id: 'shade', title: 'Some shade', par: 2,
    tip: 'Tap while it flies to fizz early.',
    tray: ['nozombitol', 'nozombitol', 'nozombitol'],
    boats: [{ x: 6.7, w: 5, name: 'Reapply Often', load: [post(-1.3, 0), post(1.3, 0), plank(0, 1.7, 3.1)], folk: [['sunburnt', -0.45, 0], ['shuffler', 0.45, 0], ['jogger', 0.9, 1.9]] }],
  },
  {
    id: 'overboard', title: 'Man overboard', par: 2,
    tip: 'Shufflease is new. Try the water beside the boat.',
    tray: ['shufflease', 'shufflease', 'shufflease'],
    boats: [
      { x: 4.9, w: 2.7, name: 'Dinghy', load: [['tin', -0.95, 0, 0.16, 1.5], ['tin', 0.95, 0, 0.16, 1.5]], folk: [['jogger', -0.35, 0], ['jogger', 0.35, 0]] },
      { x: 8.2, w: 2.7, name: 'Thinghy', load: [['crate', 0.5, 0]], folk: [['sunburnt', -0.5, 0], ['jogger', 0.5, 0.78]] },
    ],
  },
  {
    id: 'keg', title: 'Keg stand', par: 2,
    tip: 'VivaGlug and medicine do not mix. Good.',
    tray: ['nozombitol', 'nozombitol', 'nozombitol', 'nozombitol'],
    boats: [{ x: 6.7, w: 5.6, name: 'Party Boat', load: [['keg', -0.75, 0], ['keg', 0.75, 0], post(-2.4, 0, 1.6), post(-1.15, 0, 1.6), post(1.15, 0, 1.6), post(2.4, 0, 1.6), roof(-1.78, 1.6, 1.5), roof(1.78, 1.6, 1.5)], folk: [['shuffler', -1.75, 0], ['jogger', 0, 0], ['shuffler', 1.75, 0]] }],
  },
  {
    id: 'smoko', title: 'Smoko', par: 2,
    tip: 'Rigormortisn\'t is new. It ignores hard hats.',
    tray: ['rigormortisnt', 'rigormortisnt', 'nozombitol'],
    boats: [{ x: 6.7, w: 5, name: 'Back In Ten', load: [post(-1.7, 0), post(0, 0), post(1.7, 0), plank(-0.86, 1.7, 1.68), plank(0.86, 1.7, 1.68), ['crate', 1.2, 1.9]], folk: [['tradie', -0.85, 0], ['tradie', 0.85, 0], ['tradie', -0.8, 1.9]] }],
  },
  {
    id: 'mack', title: 'Work experience', par: 2,
    tip: 'There is an intern up there. Undeadine rains when you tap.',
    tray: ['undeadine', 'undeadine', 'nozombitol'],
    boats: [{ x: 6.7, w: 5.2, name: 'Placement Student', load: [['crate', -0.45, 0], ['crate', 0.45, 0], ['crate', 0, 0.78], ['drum', -1.4, 0], ['drum', 1.4, 0]], folk: [['intern', 0, 1.56], ['jogger', -1.4, 0.92], ['jogger', 1.4, 0.92], ['shuffler', -2.1, 0], ['ibis', 2.2, 0]] }],
  },
  {
    id: 'bins', title: 'Open top', par: 2,
    tip: 'High walls, no lid. Bring rain.',
    tray: ['undeadine', 'undeadine', 'shufflease'],
    boats: [{ x: 6.8, w: 5.4, name: 'Council Pickup', load: [['steel', -2.3, 0, 0.2, 2.1], ['steel', -0.1, 0, 0.2, 2.1], ['steel', 2.1, 0, 0.2, 2.1], ['cooler', 1, 0]], folk: [['shuffler', -1.6, 0], ['shuffler', -0.8, 0], ['sunburnt', 1, 0.54], ['jogger', 1.7, 0], ['ibis', 0.35, 0]] }],
  },
  {
    id: 'placebo', title: 'The placebo effect', par: 2,
    tip: 'Placebolol has nothing in it. Bounce it around.',
    tray: ['placebolol', 'placebolol', 'nozombitol'],
    boats: [{ x: 6.8, w: 5.4, name: 'Control Group', load: [['steel', 2.4, 0, 0.24, 3], ['drum', -2.2, 0], ['drum', 0.2, 0]], folk: [['jogger', -1.5, 0], ['jogger', -0.8, 0], ['jogger', 1, 0], ['shuffler', 1.7, 0], ['jogger', 0.2, 0.92]] }],
  },
  {
    id: 'twoboats', title: 'Two-boat policy', par: 3,
    tip: 'Small boats tip. Aim for the gap.',
    tray: ['shufflease', 'rigormortisnt', 'nozombitol', 'nozombitol', 'nozombitol'],
    boats: [
      { x: 4.9, w: 2.9, name: 'Yours', load: [post(-0.9, 0), post(0.9, 0), roof(0, 1.7, 2.2), ['keg', 0, 1.82]], folk: [['shuffler', -0.35, 0], ['jogger', 0.35, 0]] },
      { x: 8.2, w: 2.9, name: 'Mine', load: [post(-0.9, 0), post(0.9, 0), plank(0, 1.7, 2.2)], folk: [['tradie', 0, 0], ['sunburnt', 0, 1.9]] },
    ],
  },
  {
    id: 'binnight', title: 'Bin night', par: 2,
    tip: 'Any bin chicken left aboard helps itself to $25.',
    tray: ['nozombitol', 'rigormortisnt', 'undeadine'],
    boats: [{ x: 6.8, w: 5.6, name: 'Recycling Only', load: [['drum', -2.2, 0], ['drum', -1.5, 0], ['drum', -1.85, 0.92], ['keg', 0, 0], ['crate', 1.6, 0], ['crate', 1.6, 0.78]], folk: [['ibis', -1.85, 1.84], ['ibis', 0, 0.86], ['ibis', 1.6, 1.56], ['shuffler', -0.8, 0], ['tradie', 0.75, 0], ['sunburnt', 2.35, 0]] }],
  },
  {
    id: 'openhome', title: 'Floating open home', par: 3,
    tip: 'Water views from every room.',
    tray: ['rigormortisnt', 'nozombitol', 'rigormortisnt', 'undeadine', 'nozombitol'],
    boats: [{ x: 6.8, w: 5.4, name: 'Renovators Dream', load: [
      ['glass', -2, 0, 0.14, 1.7], post(-0.1, 0), ['glass', 1.9, 0, 0.14, 1.7], plank(-1.06, 1.7, 2.06), plank(0.98, 1.7, 1.98),
      ['glass', -1.7, 1.9, 0.14, 1.7], ['glass', 1.6, 1.9, 0.14, 1.7], roof(-0.05, 3.6, 3.9), ['cooler', 0.7, 1.9]],
    folk: [['shuffler', -1.2, 0], ['sunburnt', 0.7, 0], ['jogger', 1.35, 0], ['tradie', -0.8, 1.9], ['jogger', 0, 3.72]] }],
  },
  {
    id: 'agm', title: 'Annual general meeting', par: 3,
    tip: 'The Body Corporate objects to the fizzing.',
    tray: ['nozombitol', 'rigormortisnt', 'shufflease', 'undeadine', 'nozombitol'],
    doses: { bodycorp: 16 },
    boats: [{ x: 6.8, w: 5.8, name: 'Strata Various', load: [['keg', -1.5, 0], ['keg', 1.5, 0], post(-2.3, 0, 2.5), post(2.3, 0, 2.5), plank(-1.2, 2.5, 2.36), plank(1.2, 2.5, 2.36), post(0, 2.7, 0.7), ['crate', 0.9, 2.7]], folk: [['bodycorp', 0, 0], ['shuffler', -1.2, 2.7], ['tradie', 2, 2.7]] }],
  },
];

/** Marks for a cleared level: at most three, one lost for each fling over par. */
export const marksFor = (level, flings) => Math.max(1, 3 - Math.max(0, flings - level.par));
