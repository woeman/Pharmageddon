// The Ibis Has Landed: every number worth tuning, the zombies and the scenes.
// Distances are in metres and times in seconds.

export const RULES = {
  half: 3,            // the path runs from -half to half
  layers: 4,          // what is in the sandwich at the start
  most: 10,           // "the lot"
  steer: 11,          // how fast he can cross the path
  jump: 6.7, gravity: 18, slide: 0.62,
  clears: 0.5,        // feet above this are over a low thing
  reach: 27, tooClose: 1.5, // how far off a zombie can be thrown a bite
  early: 13,          // a bite thrown from further than this pays extra
  mercy: 1.3,         // after a knock, nothing else can touch him for this long
  peckWidth: 1.05,    // this close to the beak is a hit
  nearMiss: 1.75,     // and this close is a near miss, which pays
  stalk: 0.95, lock: 0.5, // her shadow follows him, then stops, then she strikes
  decoyNeeds: 15,     // cures to earn a decoy
  decoyTime: 6,
  perLayer: 6,        // what each layer left at the end is worth
};

/** The more in the sandwich, the more every sale is worth: double with the lot. */
export const stackBonus = (layers) => 1 + layers / RULES.most;

// Who is about. `type` is their entry in shared/zombies.js, `walk` how fast they
// come at him, `lean` how fast they drift across to him.
export const FOLK = {
  scarf: { type: 'shuffler', walk: 0.9, lean: 0.5 },
  gardener: { type: 'shuffler', walk: 0, lean: 0, wide: 1.15, edge: true },
  jogger: { type: 'jogger', walk: 4.2, lean: 0.7 },
  hat: { type: 'sunburnt', walk: 1.1, lean: 1.1 },
  lady: { type: 'influencer', walk: 1.2, lean: 1.4 },
};

export const FILLINGS = ['lettuce', 'tomato', 'beetroot', 'cheese', 'pineapple', 'egg'];

// Things in the way. `how` is what gets him past: over, under or around.
export const THINGS = {
  hedge: { how: 'over', w: 6.4 }, trunk: { how: 'over', w: 6.4 }, esky: { how: 'over', w: 1.3 }, rug: { how: 'over', w: 2.6 },
  gap: { how: 'over', w: 6.4, long: 2.6 },
  limb: { how: 'under', w: 6.4 }, sprinkler: { how: 'under', w: 6.4 },
  bin: { how: 'around', w: 1.1 }, urn: { how: 'around', w: 1.2 }, stall: { how: 'around', w: 2.5 },
};

// A scene is a list of parts. A run is { secs, pace, rows }: `pace` is the time
// between rows, and `rows` weighs what they can be (see ROWS in sim.js).
// A close-up is { face: [...] }: the camera turns round and she attacks.
// `peck` is how often she strikes from behind, 0 for not yet.
export const SCENES = [
  { id: 'c1', title: 'Lunch', place: 'rose walk', speed: [10, 12], peck: 0, folk: ['scarf'],
    tip: 'Drag left and right to steer. Fillings make the sandwich taller. Tap to throw a medicated bite to a zombie.',
    parts: [{ secs: 13, pace: 1.5, rows: { trail: 3, folk: 4 } }, { face: ['roar'] }, { secs: 14, pace: 1.35, rows: { trail: 2, folk: 3, posts: 2 } }] },
  { id: 'c2', title: 'She knows', place: 'rose walk', speed: [10.5, 12.5], peck: 7, folk: ['scarf', 'hat'],
    tip: 'When her shadow stops moving, be somewhere else.',
    parts: [{ secs: 16, pace: 1.45, rows: { trail: 2, folk: 3, posts: 2 } }, { face: ['roar', 'peck', 'peck', 'gulp', 'peck'] }, { secs: 15, pace: 1.35, rows: { trail: 1, folk: 3, posts: 2, crowd: 1 } }] },
  { id: 'c3', title: 'Keep off the grass', place: 'fig lawn', speed: [11, 13], peck: 7, folk: ['scarf', 'hat', 'gardener'],
    tip: 'Swipe up to jump, and swipe down to slide. Swiping down in the air drops him fast.',
    parts: [{ secs: 16, pace: 1.5, rows: { hedge: 4, trail: 1, folk: 2 } }, { secs: 16, pace: 1.4, rows: { limb: 4, hedge: 2, folk: 2 } }, { face: ['roar', 'wingLow', 'peck', 'gulp', 'wingLow'] }, { secs: 10, pace: 1.3, rows: { hedge: 2, limb: 2, folk: 3 } }] },
  { id: 'c4', title: 'Mostly mangrove', place: 'boardwalk', speed: [11.5, 13.5], peck: 6.5, folk: ['jogger', 'scarf'], half: 2.4,
    tip: 'The council is aware of the missing boards.',
    parts: [{ secs: 18, pace: 1.4, rows: { gap: 3, folk: 3, trail: 1 } }, { face: ['roar', 'wingHigh', 'peck', 'wingLow', 'gulp', 'peck'] }, { secs: 20, pace: 1.3, rows: { gap: 3, folk: 3, limb: 1, posts: 1 } }] },
  { id: 'c5', title: 'By order of the council', place: 'fig lawn', speed: [12, 14], peck: 6.5, folk: ['scarf', 'hat', 'gardener'],
    tip: 'A shut gate only opens for a beak. Stand in line with the timber and let her at it.',
    parts: [{ secs: 9, pace: 1.35, rows: { gate: 1, folk: 1 }, first: 'gate' }, { secs: 17, pace: 1.35, rows: { gate: 2, folk: 3, hedge: 2, posts: 1 } }, { face: ['roar', 'stomp', 'stomp', 'peck', 'gulp', 'stomp'] }, { secs: 12, pace: 1.25, rows: { gate: 1, folk: 2, limb: 1, split: 2 } }] },
  // Joggers are on the list twice so that the lady, who spends the most, is rarer.
  { id: 'c6', title: 'Golden hour', place: 'rose walk', speed: [12.5, 14.5], peck: 6, folk: ['scarf', 'lady', 'hat', 'jogger', 'jogger'],
    tip: 'A taller sandwich makes every sale bigger. It also makes her hungrier.',
    parts: [{ secs: 20, pace: 1.3, rows: { crowd: 1, trail: 1, folk: 3, split: 2 } }, { face: ['roar', 'gulp', 'peck', 'wingHigh', 'stomp', 'gulp', 'wingLow'] }, { secs: 20, pace: 1.2, rows: { crowd: 1, folk: 3, hedge: 2, limb: 2, split: 2 } }] },
  { id: 'c7', title: 'Night of the living lunch', place: 'boardwalk', speed: [13, 15], peck: 5.5, folk: ['jogger', 'lady', 'scarf'], half: 2.4, night: true,
    tip: 'Now showing after dark, for some reason.',
    parts: [{ secs: 20, pace: 1.25, rows: { gap: 3, folk: 3, crowd: 1, limb: 2 } }, { face: ['roar', 'wingLow', 'wingHigh', 'peck', 'gulp', 'stomp', 'peck', 'peck'] }, { secs: 22, pace: 1.15, rows: { gap: 3, folk: 3, posts: 2, limb: 2, trail: 1 } }] },
  { id: 'c8', title: 'The ibis has landed', place: 'fig lawn', speed: [13, 15.5], peck: 5, folk: ['jogger', 'lady', 'hat', 'gardener'], finale: true,
    tip: 'She has seen the menu.',
    parts: [{ secs: 16, pace: 1.2, rows: { split: 2, folk: 3, hedge: 1, limb: 1, crowd: 1 } }, { face: ['roar', 'peck', 'wingLow', 'gulp', 'stomp', 'wingHigh'] }, { secs: 18, pace: 1.12, rows: { gate: 2, folk: 3, split: 2, hedge: 1, limb: 1, trail: 1 } }, { face: ['stomp', 'wingLow', 'wingHigh', 'gulp', 'peck', 'peck', 'stomp', 'gulp', 'wingLow', 'gulp'] }] },
];

/** The director's cut: no end, and a little worse every reel. */
export const ENDLESS = { id: 'endless', title: 'Director\'s cut', speed: [11.5, 19], peck: 6, folk: Object.keys(FOLK), endless: true };
const ATTACKS = ['peck', 'wingLow', 'wingHigh', 'stomp'];
export function reel(n, rng) {
  const face = ['roar'];
  for (let i = 0; i < Math.min(9, 3 + n); i++) face.push(i % 3 === 2 ? 'gulp' : ATTACKS[Math.floor(rng() * ATTACKS.length)]);
  return [
    { secs: 20 + Math.min(10, n * 2), pace: Math.max(0.78, 1.42 - n * 0.11), rows: { folk: 4, trail: Math.max(0.5, 3 - n), hedge: 2, limb: 2, posts: 2, crowd: n > 0 ? 1 : 0, split: n > 0 ? 2 : 0, gate: n > 1 ? 1 : 0 } },
    { face },
  ];
}

export const DELI = {
  lunch: { name: 'Packed lunch', blurb: 'Start with one more filling in the sandwich.', cost: [70, 160, 300], max: 3 },
  tongs: { name: 'Long tongs', blurb: 'Pick up fillings from further away.', cost: [90, 210], max: 2 },
  toothpick: { name: 'Toothpick', blurb: 'Her beak knocks off one filling, not two.', cost: [260], max: 1 },
  decoy: { name: 'Second lunchbox', blurb: 'Decoys are ready a fifth sooner.', cost: [120, 280], max: 2 },
};

/** Said when he changes into a grander look at the end of a scene. */
export const LOOKS = {
  2: { name: 'Wardrobe has been in', line: 'Burnt orange, with amber glasses. He says it is what the scene needed.' },
  3: { name: 'He has a costume budget now', line: 'Gold trim, and a waistcoat with its own pocket watch. The watch is stopped at lunch.' },
  4: { name: 'His name is above the title', line: 'The special effects are not effects. The crew has stopped asking.' },
};

/** Subtitles, as on a monster film nobody dubbed properly. */
export const SUBTITLES = {
  turn: ['[the ground shakes, but in a hungry way]', '[he does not look back. We do]', '[enormous flapping]'],
  roar: ['[ominous honking]', '[a honk you can smell]', '[honks in lunch]'],
  peck: ['[a beak the size of a bus arrives]', '[council property is damaged]', '[near-sandwich experience]'],
  pecked: ['[the pharmacist loses some salad]', '[a personal attack on the beetroot]'],
  bitten: ['“Bruuuunch.”', '“Is this gluuuuten freeee?”'],
  wing: ['[slapped by an entire wing]', '[feathers in the mayonnaise]'],
  stomped: ['[footwork]', '[the lawn will need reseeding]'],
  gate: ['[a gate, met in person]'],
  tripped: ['[he meant to do that]', '[dignity, briefly lost]'],
  fed: ['[suspicious swallowing]', '[she takes it with food]'],
  lot: ['[the sandwich is now structurally significant]'],
  decoy: ['[distant rummaging]', '[a second lunchbox has entered the bushes]'],
};
