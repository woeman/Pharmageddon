// Every number worth fiddling with in Pop Goes the Blister.
//
// Distances are in units: the screen is always 160 units tall, and as wide as
// its shape makes it (about 74 on a phone held upright). x = 0 is the stall in
// the middle, y = 0 is the top.

export const WORLD = { tall: 160, ground: 142, stall: 10, hand: 106 };

/** How tall a character stands. Bosses are cut down a bit so they fit a phone. */
export const height = (kind) => 23 * Math.min(kind.size, 1.5);

export const RULES = {
  shelves: 5,          // raids survived before the stall closes
  gravity: 88,         // on packs, toads and tablets
  apex: [26, 54],      // how high packs fly
  spread: 75,          // furthest from the stall a pack comes down, or a wide screen is all travel
  pitch: 7,            // gap between blisters in a pack
  popRadius: 5,        // how close a swipe must pass. Down the spine gets both rows.
  strokeLength: 130,   // how far one swipe goes before it runs dry. Lift and swipe again.
  shove: 26,           // sideways push a swipe gives the tablets it pops
  seek: 13,            // zombies this near pull a falling tablet towards them
  floorSeconds: 5,     // the five second rule
  chewSeconds: 0.7,    // between tablets eaten off the ground. Falling ones go straight down.
  customerSpeed: 26,   // units per second, back to the stall to pay
  course: 4,           // dollars for finishing a pack
  oneStroke: 12,       // dollars for finishing it in a single swipe
  goldenCures: 22,     // cures before he reaches for the golden capsule
  goldenDoses: 6,
  goldenShove: 0.3,    // how far back up the path it knocks everyone
  washSeconds: 1.7,    // hand washing after touching a toad
  toadWarning: 0.7,
  toadReach: 15,       // how far a sitting toad's tongue goes for a tablet
  fizzSeconds: 5, fizzReach: 9, fizzSlow: 0.45,
  brolly: { up: 2.6, down: 3.6 }, // the boss's umbrella
  internEvery: 6.5,
};

// What comes out of the crate. Names and labels are in data/world.json.
export const MEDS = {
  nozombitol: { cols: 4, rows: 2 },
  shufflease: { cols: 5, rows: 1 }, // leaves a fizzy patch that slows a crowd
  placebolol: { cols: 5, rows: 2 }, // contains nothing, cures one in three anyway
  resurrectalol: { cols: 1, rows: 1 }, // the golden capsule: doses everyone
};

// One entry per session. `send` is how many of each arrive, `over` the seconds
// they arrive in, `pace` multiplies their speed and `tough` their doses.
// `every` is the seconds between throws, `crate` the odds of each medicine.
export const SESSIONS = [
  { title: 'Market day', over: 22, pace: 1, tough: 1, every: 2.1, crate: { nozombitol: 1 }, send: { shuffler: 11 } },
  { title: 'Something hopped', over: 26, pace: 1.05, tough: 1, every: 2, crate: { nozombitol: 1 }, send: { shuffler: 13, jogger: 6, toad: 6 } },
  { title: 'Free sugar pills', over: 28, pace: 1.1, tough: 1, every: 1.9, crate: { nozombitol: 3, placebolol: 1 }, send: { shuffler: 14, jogger: 8, sunburnt: 4, toad: 7, ibis: 3, intern: 1 } },
  { title: 'By-law 14', over: 32, pace: 1.1, tough: 1.1, every: 1.85, crate: { nozombitol: 3, shufflease: 1 }, send: { shuffler: 12, jogger: 8, bodycorp: 1, toad: 8, ibis: 2 } },
  { title: 'Knock-off time', over: 32, pace: 1.15, tough: 1.3, every: 1.8, crate: { nozombitol: 4, shufflease: 1, placebolol: 1 }, send: { shuffler: 11, sunburnt: 7, tradie: 5, jogger: 7, toad: 11 } },
  { title: 'Mating season', over: 34, pace: 1.15, tough: 1.5, every: 1.75, crate: { nozombitol: 4, shufflease: 1, placebolol: 1 }, send: { shuffler: 13, sunburnt: 8, jogger: 8, tradie: 3, toad: 22, ibis: 4, intern: 1 } },
  { title: 'Riverside fun run', over: 36, pace: 1.2, tough: 1.7, every: 1.7, crate: { nozombitol: 4, shufflease: 2, placebolol: 1 }, send: { jogger: 30, sunburnt: 6, tradie: 4, toad: 14, ibis: 8 } },
  { title: 'Fireworks night', over: 46, pace: 1.2, tough: 1.9, every: 1.6, crate: { nozombitol: 4, shufflease: 1, placebolol: 1 }, send: { shuffler: 14, sunburnt: 8, tradie: 6, jogger: 14, bodycorp: 1, toad: 18, ibis: 6 } },
];

/** Sessions past the last one: the final night again, a bit busier each time. */
export function sessionPlan(n) {
  if (n <= SESSIONS.length) return SESSIONS[n - 1];
  const extra = n - SESSIONS.length;
  const last = SESSIONS[SESSIONS.length - 1];
  const send = Object.fromEntries(Object.entries(last.send).map(([k, v]) => [k, Math.round(v * (1 + extra * 0.12))]));
  return { ...last, title: `Encore ${extra}`, tough: last.tough + extra * 0.35, send };
}

// Between sessions a sales rep leaves three free samples, and he keeps one.
export const SAMPLES = {
  strength: { name: 'Extra strength', blurb: 'Every tablet works half as hard again.', max: 3 },
  thumb: { name: 'Bigger thumbs', blurb: 'Swipes pop blisters from further away.', max: 2 },
  bulk: { name: 'Bulk buy', blurb: 'Packs come with two extra tablets.', max: 2 },
  hands: { name: 'Quicker hands', blurb: 'He throws packs 15% more often.', max: 3 },
  avo: { name: 'Avo flavour', blurb: 'Tablets drift further towards hungry mouths.', max: 2 },
  floor: { name: 'Fifteen second rule', blurb: 'Tablets stay good on the ground much longer.', max: 1 },
  gloves: { name: 'Rubber gloves', blurb: 'Washing off toad takes half the time.', max: 1 },
  loyalty: { name: 'Loyalty cards', blurb: 'Every customer spends 25% more.', max: 3 },
  golden: { name: 'Golden handshake', blurb: 'The golden capsule comes around sooner.', max: 2 },
  restock: { name: 'Restock a shelf', blurb: 'Repair one raided shelf.', max: Infinity },
};
