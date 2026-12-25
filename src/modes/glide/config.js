// Coat Tails: every number worth tuning, the rounds and the jokes.
// Distances are in metres, more or less, and times in seconds.

export const RULES = {
  open: 12.5,           // gravity with his coat spread
  tucked: 37,          // and with it pulled in
  dragOpen: 0.0031, dragTucked: 0.0010, // of speed squared, a second
  rub: 0.35,           // speed lost a second along the ground
  scuff: 9,            // and going uphill with the coat bunched up under him
  trot: 8,             // he runs, so he is never slower than this
  most: 46,
  crisp: 0.31,         // a landing this close to the slope (as a sine) is crisp
  crispSlope: -0.12, crispSpeed: 12, crispPush: 1.6,
  crumple: 15.5,         // hitting the ground harder than this crumples him
  crumpleKeeps: 0.7,
  stiffDrag: 0.12, stiffCrumple: 1.1, // what a coat of starch takes off the drag, and adds to that landing
  torn: 0.4,           // of the chain, lost in a crumple
  reach: 1.7, reachSpeed: 0.11, // how far the draught from his coat carries, at rest and for each m/s
  handReach: 1.5,      // how far the people in the chain can pass medicine
  link: 0.95,          // from one pair of hands to the next
  most_chain: 60,
  weight: 20,          // a chain this long is half as heavy as a chain can feel
  heavyTucked: 0.3, heavyDrag: 0.35, heavyCrumple: 3,
  pays: 0.3,           // of what each customer would spend, when they join
  toll: 0.1,           // and again at every suburb they are still holding on for
  perHead: 0.03, headMost: 40, // what each person in the chain adds to every toll
  tablet: 1,           // dollars
  crispPays: 2,        // for a crisp landing, and as much again for each one in a row, up to five
  early: 0.12,         // for each metre between him and the storm, at every suburb
  soak: 0.17, dry: 0.1, soggy: 0.75, // wetness a second in the rain and out of it, and how much gravity it adds
  stormMost: 210,      // the storm is never further back than this
  foldNeeds: 14, tabletCharge: 0.02, foldTime: 4.2, foldSpeed: 34, foldReach: 7.5,
  barbieWide: 5, barbieHigh: 20, barbieLift: 52, barbieMost: 15,
  maggieSees: 16, maggieWarns: 0.95, maggieTears: 3, maggieKeeps: 0.78,
  frontRow: 19,        // he has to be going this fast to shift a front rower
};

/** What everyone pays at each suburb: the longer the chain, the more each. */
export const viewBonus = (chain) => 1 + Math.min(RULES.headMost, chain) * RULES.perHead;

// Who is out on the hills. `type` is their entry in shared/zombies.js, `heft`
// how many people they weigh.
export const FOLK = {
  lounger: { type: 'shuffler', pose: 'lie' },
  sunny: { type: 'sunburnt', pose: 'lie' },
  packer: { type: 'backpacker', pose: 'sit' },
  poser: { type: 'influencer', pose: 'stand' },
  jogger: { type: 'jogger', pose: 'run', walk: 3.4 },
  rider: { type: 'peloton', pose: 'ride', walk: 2.4 },
  queuer: { type: 'shuffler', pose: 'stand' },
  tradie: { type: 'tradie', pose: 'stand' },
  kiter: { type: 'sunburnt', pose: 'hang' },
  forward: { type: 'frontrower', pose: 'stand', heft: 4, needs: RULES.frontRow },
  juno: { type: 'forecaster', pose: 'hang' },
  guru: { type: 'retreat', pose: 'hang', heft: 2 },
};

// The rounds. `wide` and `tall` are how far apart and how high the hills are,
// `storm` how fast it comes and `start` how far back it begins. `mix` is what
// turns up on each hill, by weight (see PLACE in sim.js), and `first` what
// turns up before that, in order. `sky` picks the paper it is cut from.
export const ROUNDS = [
  { id: 'g1', title: 'The morning run', to: 'Toowong', sky: 'morning', long: 1050, wide: [15, 18], tall: [5.5, 7], storm: 11.5, start: 170,
    suburbs: ['Mt Coot-tha', 'Auchenflower', 'Toowong'], tip: '',
    first: ['tablets', 'loungers', 'loungers', 'tablets', 'loungers'], mix: { loungers: 5, tablets: 3, joggers: 1 } },
  { id: 'g2', title: 'Repeats for the ridge', to: 'Paddington', sky: 'noon', long: 1300, wide: [14, 18], tall: [5.5, 8], storm: 12.8, start: 165,
    suburbs: ['Bardon', 'Rosalie', 'Red Hill', 'Paddington'],
    tip: 'Everyone in the chain passes medicine along, so let the tail sweep the hills he misses. A bad landing tears it.',
    first: ['loungers', 'riders', 'tablets', 'riders'], mix: { loungers: 4, riders: 2, tablets: 2, joggers: 2 } },
  { id: 'g3', title: 'Sausages at altitude', to: 'New Farm', sky: 'lilac', long: 1450, wide: [15, 20], tall: [6, 8.5], storm: 13.6, start: 160,
    suburbs: ['Kelvin Grove', 'Spring Hill', 'Fortitude Valley', 'New Farm'],
    tip: 'Hot air goes up, and nothing is hotter than a free council barbecue. Glide over one with the coat open. Some of the customers are up there already.',
    first: ['barbie', 'kiter', 'loungers', 'barbie', 'kiter'], mix: { barbie: 3, kiter: 3, loungers: 3, tablets: 2, joggers: 1 } },
  { id: 'g4', title: 'Swooping season', to: 'The Gap', sky: 'spring', long: 1550, wide: [14, 19], tall: [6, 9], storm: 14.2, start: 160,
    suburbs: ['Ashgrove', 'Enoggera', 'Ferny Grove', 'The Gap'],
    tip: 'Magpies only swoop a man with his arms out. When one calls, tuck in until it has gone past.',
    first: ['maggie', 'loungers', 'riders', 'maggie'], mix: { maggie: 3, loungers: 3, riders: 2, kiter: 1, tablets: 2 } },
  { id: 'g5', title: 'Outlook: Juno', to: 'Indooroopilly', sky: 'haze', long: 1650, wide: [16, 22], tall: [7, 10], storm: 14.8, start: 160, juno: true,
    suburbs: ['Taringa', 'St Lucia', 'Chelmer', 'Indooroopilly'],
    tip: 'Someone from the weather report is stuck up there on her own balloon. She says it might rain.',
    first: ['barbie', 'loungers', 'juno'], mix: { loungers: 3, kiter: 2, barbie: 2, forward: 1, tablets: 2, riders: 1 } },
  { id: 'g6', title: 'Heavy traffic', to: 'Mt Gravatt', sky: 'golden', long: 1800, wide: [15, 21], tall: [7, 10.5], storm: 15.2, start: 155,
    suburbs: ['Greenslopes', 'Holland Park', 'Tarragindi', 'Mt Gravatt'],
    tip: 'A front rower only shifts for somebody going faster than he is. Hit him at full tilt, and then enjoy the weight.',
    first: ['forward', 'loungers', 'tablets', 'forward'], mix: { forward: 3, riders: 2, maggie: 1, barbie: 1, loungers: 2, tradies: 2, tablets: 1 } },
  { id: 'g7', title: 'Four o\'clock, February', to: 'Wynnum', sky: 'storm', long: 1950, wide: [14, 23], tall: [6, 11], storm: 15.8, start: 125,
    suburbs: ['Cannon Hill', 'Tingalpa', 'Manly West', 'Wynnum'],
    tip: 'It is already raining behind him. A little damp dries off in the wind. Soggy is another matter.',
    first: ['tablets', 'loungers'], mix: { loungers: 3, riders: 2, maggie: 2, barbie: 2, kiter: 2, forward: 1, joggers: 1, tablets: 2 } },
  { id: 'g8', title: 'The wellness retreat', to: 'wherever they land', sky: 'dusk', long: Infinity, wide: [16, 22], tall: [7, 10.5], storm: 14.6, start: 185, retreat: 3,
    suburbs: ['Upper Brookfield', 'Lower Brookfield', 'Middle Brookfield', 'Brookfield', 'More Brookfield', 'Outer Brookfield'],
    tip: 'A hot air balloon full of people on a VivaGlug cleanse, and they won\'t come down. Go up. Three times ought to do it.',
    first: ['loungers', 'barbie', 'tablets'], mix: { barbie: 4, loungers: 3, kiter: 2, riders: 1, tablets: 3, maggie: 1 } },
];
export const ENDLESS = { id: 'endless', title: 'Until it rains', to: 'the horizon', sky: 'golden', long: Infinity, endless: true, wide: [14, 22], tall: [6, 10.5], storm: 13.5, start: 170,
  tip: 'No address on this one. Every suburb the storm gets a bit quicker, and so do you.',
  suburbs: ['Mt Coot-tha', 'Bardon', 'Milton', 'Highgate Hill', 'Dutton Park', 'Woolloongabba', 'Coorparoo', 'Camp Hill', 'Carina', 'Carindale', 'Belmont', 'Gumdale', 'Wakerley', 'Wynnum', 'the sea', 'the rest of the sea'],
  first: ['loungers', 'tablets'], mix: { loungers: 4, riders: 2, maggie: 2, barbie: 2, kiter: 2, forward: 1, joggers: 1, tradies: 1, tablets: 2 } };

// What the haberdasher sells. The numbers are used in sim.js.
export const SHOP = {
  starch: { name: 'Spray starch', blurb: 'The coat holds its shape, so he glides further and lands softer.', cost: [180, 520, 1100], max: 3 },
  buttons: { name: 'Brass buttons', blurb: 'Heavier. He drops into a valley like a dropped tray.', cost: [200, 560, 1200], max: 3 },
  stitching: { name: 'Double stitching', blurb: 'Fewer people come off the chain in a bad landing.', cost: [220, 640], max: 2 },
  wax: { name: 'Oilskin wax', blurb: 'Rain takes longer to soak in. Smells of boat.', cost: [240, 700, 1500], max: 3 },
  lining: { name: 'Billowing lining', blurb: 'A bigger draught, so he cures people from further off.', cost: [260, 720, 1400], max: 3 },
};

export const JUNO = { name: 'Juno', age: 34, ability: 'The storm gives you a head start', smitten_by: 'He looked straight at the sun', cured_by: 'He then told it to reapply every four minutes' };

export const LOOKS = {
  1: { name: 'Plain white', line: 'Standard issue. Eighty per cent cotton, twenty per cent lift.' },
  2: { name: 'The aviator', line: 'Leather jacket, mustard scarf, goggles. The coat goes over the top. The coat always goes over the top.' },
  3: { name: 'First class', line: 'A longer coat with gold trim. It has been cleared for take-off by a tailor.' },
  4: { name: 'The legend', line: 'Gold, jacaranda, teal fire. Air traffic control has asked for a word.' },
};

export const LINES = {
  crisp: ['Crisp.', 'Pressed.', 'Not a wrinkle.', 'Immaculate.', 'Dry clean only.'],
  crumple: ['Crumpled.', 'That will need an iron.', 'He meant to do that.', 'Warm wash. Lay flat.'],
  toll: ['Everyone pays for the view.', 'Scenic surcharge applied.', 'They can see their house from here.'],
  wet: ['He is getting damp.', 'Paper and rain. A poor match.', 'The weather has opinions.'],
  dry: ['Drip dried.'],
  fold: ['He folds himself along the dotted line.', 'Eleven creases. He counted.', 'This is not in the pharmacy guild handbook.'],
  forward: ['The big fella is on board. Mind the descent.'],
  bounced: ['He didn\'t budge. More speed.'],
  maggie: ['Missed him. Cable ties on the hat next time.'],
  swooped: ['Swooped. In uniform.'],
  barbie: ['Rising on a smell of onions.', 'Free lift, courtesy of the council.'],
  guru: ['"We\'d like our deposit back."', '"Is this still the breathing part?"', '"I paid for five nights."'],
};
