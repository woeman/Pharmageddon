// Every number worth fiddling with in siege defence.

export const RULES = {
  shelves: 5,          // raids survived before the pharmacy closes
  earlyLine: 0.38,     // cured before this far down the street pays 1.5x
  customerSpeed: 0.42, // cured customers hurry to the counter
  upsell: 6,           // extra dollars for tapping a cured customer
  slamCharge: 22,      // cures needed to fill the pestle
  slamDoses: 3,
  slamKnockback: 0.16,
  splashRadius: 0.2,
  splashTargets: 1,    // neighbours dosed per level of Mist nozzle
  internEvery: 2.4,    // seconds between an intern's doses
};

// One entry per shift. `send` is how many of each arrive, `over` the seconds
// they arrive in, `pace` multiplies their speed and `tough` their doses.
export const SHIFTS = [
  { title: 'Doors open', over: 15, pace: 1, tough: 1, send: { shuffler: 9 } },
  { title: 'The river path', over: 20, pace: 1.05, tough: 1, send: { shuffler: 11, jogger: 8 } },
  { title: 'Work experience', over: 24, pace: 1.1, tough: 1, send: { shuffler: 15, jogger: 8, intern: 1, ibis: 4, bruncher: 3 } },
  { title: 'Annual general meeting', over: 28, pace: 1.1, tough: 1.3, send: { shuffler: 17, jogger: 10, bodycorp: 1 } },
  { title: 'Smoko', over: 32, pace: 1.15, tough: 1.8, send: { shuffler: 12, bruncher: 8, tradie: 9, jogger: 9 } },
  { title: 'Bin night', over: 34, pace: 1.2, tough: 2.2, send: { shuffler: 12, bruncher: 10, ibis: 20, tradie: 7, intern: 1 } },
  { title: 'Fun run', over: 36, pace: 1.2, tough: 2.8, send: { jogger: 40, tradie: 12, ibis: 8 } },
  { title: 'Extraordinary general meeting', over: 44, pace: 1.25, tough: 2.8, send: { shuffler: 16, bruncher: 12, tradie: 12, jogger: 18, ibis: 10, bodycorp: 2 } },
];

/** Shifts past the last one: the final night again, a bit busier each time. */
export function shiftPlan(n) {
  if (n <= SHIFTS.length) return SHIFTS[n - 1];
  const extra = n - SHIFTS.length;
  const last = SHIFTS[SHIFTS.length - 1];
  const send = Object.fromEntries(Object.entries(last.send).map(([k, v]) => [k, Math.round(v * (1 + extra * 0.15))]));
  return { ...last, title: `Overtime ${extra}`, tough: last.tough + extra * 0.4, send };
}

export const UPGRADES = {
  strength: { name: 'Extra strength', blurb: 'Each tap gives one more dose.', cost: 380, grow: 3.5, max: 2 },
  splash: { name: 'Mist nozzle', blurb: 'Taps also dose a zombie standing close by.', cost: 420, grow: 3.5, max: 2 },
  loyalty: { name: 'Loyalty cards', blurb: 'Every customer spends 25% more.', cost: 180, grow: 2.5, max: 3 },
  pestle: { name: 'Heavier pestle', blurb: 'The slam charges faster and hits harder.', cost: 220, grow: 2.6, max: 3 },
  training: { name: 'Train the interns', blurb: 'Interns dose faster. They still stare at him.', cost: 220, grow: 2.6, max: 3, needsIntern: true },
  restock: { name: 'Restock a shelf', blurb: 'Repair one raided shelf.', cost: 100, grow: 1.6, max: Infinity },
};
