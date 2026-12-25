// Every number worth tuning in Pecking Order. Names and lines are in
// data/world.json under "battler", with the same ids.

export const ATTITUDES = ['brash', 'sly', 'cute'];
/** Brash steamrolls cute, cute melts sly, sly outsmarts brash. */
export const BEATS = { brash: 'cute', cute: 'sly', sly: 'brash' };

export const RULES = {
  grit: 5,        // a full row lets a pet use its signature
  stale: 1,       // power lost each time an attitude is repeated
  onCallPuff: 0.5, // how fresh the second pet is when it steps in
  comfort: 2,     // puff a pet gets back when its cute move wins
};

// How well a tap was timed, as the ring closes. Seconds either side.
export const TIMING = { perfect: 0.065, good: 0.16 };
export const BONUS = { perfect: 2, good: 1, miss: 0 };

// puff: how much a pet can take. The rest is damage for each attitude.
export const PETS = {
  repeat: { puff: 20, brash: 5, sly: 4, cute: 3, signature: 9, faces: 1 },
  possum: { puff: 18, brash: 3, sly: 5, cute: 4, signature: 9, faces: -1 },
  alpaca: { puff: 22, brash: 3, sly: 4, cute: 4, signature: 8, faces: -1 },
  guineapig: { puff: 17, brash: 6, sly: 3, cute: 4, signature: 10, faces: -1 },
  frogmouth: { puff: 21, brash: 4, sly: 5, cute: 3, signature: 9, faces: -1 },
  tortoise: { puff: 27, brash: 3, sly: 4, cute: 3, signature: 10, faces: -1 },
  cassowary: { puff: 24, brash: 6, sly: 4, cute: 3, signature: 11, faces: -1 },
  // Earned in the staff room, so no rival brings them.
  quokka: { puff: 19, brash: 3, sly: 4, cute: 6, signature: 9, faces: -1 },
  platypus: { puff: 20, brash: 4, sly: 4, cute: 4, signature: 10, faces: -1 },
  echidna: { puff: 18, brash: 6, sly: 4, cute: 3, signature: 10, faces: -1 },
  wombat: { puff: 28, brash: 4, sly: 3, cute: 3, signature: 9, faces: -1 },
  bluetongue: { puff: 20, brash: 5, sly: 5, cute: 3, signature: 9, faces: -1 },
};

// blank: how often the pet gives nothing away. bluff: how often it shows the
// wrong tell. shuffles: at these fractions of its puff, every tell changes
// meaning. ring: seconds the timing ring takes to close.
export const RIVALS = {
  bulk: { pet: 'possum', level: 1, puff: 26, brash: 5, sly: 4, cute: 4, signature: 7, blank: 0.1, bluff: 0, ring: 0.95, queue: 6, prize: 120, xp: 3 },
  wellness: { pet: 'alpaca', level: 2, puff: 38, brash: 6, sly: 9, cute: 7, signature: 11, blank: 0.18, bluff: 0.06, ring: 0.9, queue: 7, prize: 170, xp: 4 },
  app: { pet: 'guineapig', level: 3, puff: 42, brash: 11, sly: 7, cute: 8, signature: 14, blank: 0.18, bluff: 0.1, ring: 0.62, queue: 8, prize: 230, xp: 5 },
  night: { pet: 'frogmouth', level: 4, puff: 48, brash: 9, sly: 11, cute: 8, signature: 15, blank: 0.34, bluff: 0.08, ring: 0.8, queue: 9, prize: 300, xp: 6 },
  heritage: { pet: 'tortoise', level: 5, puff: 54, brash: 8, sly: 10, cute: 8, signature: 15, blank: 0.2, bluff: 0.08, shuffles: [0.5], ring: 1.15, queue: 10, prize: 380, xp: 7 },
  franchise: { pet: 'cassowary', level: 6, puff: 64, brash: 12, sly: 10, cute: 8, signature: 18, blank: 0.2, bluff: 0.1, shuffles: [0.67, 0.34], ring: 0.72, queue: 12, prize: 900, xp: 10 },
};
export const FINAL = 'franchise';

/** The final rival only takes meetings once everyone else has been beaten. */
export const isOpen = (id, beaten) => id !== FINAL || Object.keys(RIVALS).every((r) => r === FINAL || beaten(r) > 0);

/** Rivals come back harder each time they lose, for half the prize. */
export function rivalFor(id, beaten = 0) {
  const r = RIVALS[id], hard = Math.min(beaten, 6);
  return {
    ...r, id,
    puff: r.puff + hard * 4,
    ...Object.fromEntries(ATTITUDES.map((a) => [a, r[a] + Math.floor((hard + 1) / 2)])),
    signature: r.signature + hard,
    bluff: Math.min(0.3, r.bluff + hard * 0.05),
    prize: beaten ? Math.round(r.prize / 2) : r.prize,
  };
}

// Grades, by experience. Each one adds puff and a choice of training.
export const GRADES = [
  { xp: 0, title: 'Work experience' },
  { xp: 3, title: 'Intern' },
  { xp: 7, title: 'Senior intern' },
  { xp: 12, title: 'Locum' },
  { xp: 18, title: 'Acting manager' },
  { xp: 25, title: 'Manager' },
  { xp: 35, title: 'Regional manager' },
  { xp: 48, title: 'Regional menace' },
];
export const PUFF_PER_GRADE = 2;
export const gradeOf = (xp) => GRADES.findLastIndex((g) => xp >= g.xp);

export const TRAINING = {
  brash: { name: 'Shouting at clouds', blurb: 'Brash moves hit 1 harder.', max: 2, icon: 'brash' },
  sly: { name: 'Reading upside down', blurb: 'Sly moves hit 1 harder.', max: 2, icon: 'sly' },
  cute: { name: 'Mirror practice', blurb: 'Cute moves hit 1 harder.', max: 2, icon: 'cute' },
  puff: { name: 'Stairs, not lifts', blurb: '4 more puff.', max: 2, icon: 'nozombitol' },
  grit: { name: 'Early start', blurb: 'Begin each battle with 2 grit.', max: 1, icon: 'signature' },
  timing: { name: 'Slow blinking', blurb: 'More time to tap for a perfect hit.', max: 1, icon: 'signature' },
  brace: { name: 'Customer service', blurb: 'Take 1 less from every lost clash.', max: 1, icon: 'factor5000' },
  comfort: { name: 'Self care', blurb: 'Winning with cute gives back 2 more puff.', max: 1, icon: 'cute' },
  stale: { name: 'New material', blurb: 'Repeating a move no longer weakens it.', max: 1, icon: 'sly' },
};

// One of each per battle, one a turn, and taking one doesn't use up the turn.
export const BAG = {
  calmadownadol: { puff: 6, blurb: '6 puff back. A tie goes to them this turn.' },
  grrrglex: { blurb: 'Shows what they are about to do.' },
  placebolol: { chance: 1 / 3, puff: 6, grit: 5, blurb: 'One time in three: 6 puff and full grit. Otherwise nothing.' },
  factor5000: { blurb: 'Blocks the next clash you lose.' },
};
