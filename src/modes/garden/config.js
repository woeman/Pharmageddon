// Every number worth tuning in Herbs & Spite, and the ten nights.
//
// The bed is a grid. Row 0 is out by the mudflats and the last row is against
// the pharmacy's back fence. Distances are in cells, times in seconds.

export const COLS = 5;
export const ROWS = 6;

export const RULES = {
  spite: 100,          // in hand at the start of a night
  trickle: 2.6,        // spite a second, before any grudgewort
  maxSpite: 999,
  palings: 5,          // break-ins the fence can take
  grudge: 30,          // spite each extra paling makes when somebody gets through
  stride: 2.1,         // turns a zombie's shared speed into cells a second
  strength: 5,         // turns a zombie's shared doses into doses here
  bite: 13,            // how fast a zombie grazes a herb, in health a second
  petalSpeed: 6.5,
  companion: 0.2,      // extra pace for each different neighbour
  maxCompanions: 3,
  trampled: 0.5,       // share of the price that comes back as spite
  pulled: 0.4,         // the same, when the player pulls the herb
  mintWorth: 8,        // spite for weeding mint that planted itself
  customerSpeed: 1.7,
  earlyRow: 2,         // cured above this row pays extra
  tip: 4,              // for tapping a cured customer
  charge: 1 / 25,      // golden capsule, for each cure
  golden: 15,          // doses it gives everyone
  hat: 10,             // doses a hard hat soaks up
  cone: 6,             // petals a traffic cone soaks up
  tideRows: 2,         // how far up the bed the tide comes
  wade: 0.5,           // pace through water
  salt: 1.6,           // health a second a flooded herb loses
  ibisPatience: 6.5,   // seconds before a bin chicken takes the money and goes
  sioneHolds: 9, sioneRests: 40,
  motionEvery: 13, motionVote: 4.5, motionLasts: 7,
};

/** The herbs, in the order they arrive.
 *  every: seconds between goes. rest: seconds before you can plant another. */
export const HERBS = {
  mint: { name: 'Rampant Mint', cost: 25, rest: 8, health: 45, every: 1, dose: 0.55, reach: 1.7, spread: 11, most: 8,
    blurb: 'Plants itself, everywhere. Weed the extras for spite.' },
  feverphew: { name: 'Feverphew', cost: 60, rest: 3, health: 60, every: 1.35, dose: 1,
    blurb: 'Throws healing petals straight up its row.' },
  teatree: { name: 'Tea Tree Tantrum', cost: 90, rest: 6, health: 70, every: 1.9, dose: 3.4, reach: 2.4,
    blurb: 'Lashes out up close. Whips hard hats clean off.' },
  grudgewort: { name: 'Grudgewort', cost: 40, rest: 4, health: 50, spite: 1.15,
    blurb: 'Remembers everything. Makes spite, which buys more herbs.' },
  chamomild: { name: 'Chamomild', cost: 70, rest: 7, health: 60, slow: 0.5,
    blurb: 'Its haze slows everyone within a step, on three rows.' },
  aloe: { name: 'Aloe There', cost: 50, rest: 11, health: 420, regrow: 5,
    blurb: 'Greets zombies, at length. Slow to chew, and grows back.' },
  hurtle: { name: 'Lemon Hurtle', cost: 150, rest: 8, health: 60, every: 3, dose: 3.4, splash: 1.15,
    blurb: 'Lobs lemons that splash across three rows.' },
  thyme: { name: 'Thyme Out', cost: 75, rest: 20, health: 60, fuse: 0.7, dose: 5, holds: 6, reach: 1.6,
    blurb: 'Used once. Everyone close by stops to think about it.' },
};

/** What the shed sells between nights, for money from the shared business. */
export const SHED = {
  compost: { name: 'Better compost', max: 3, cost: [120, 260, 480], blurb: 'Start each night with 25 more spite.' },
  worms: { name: 'Worm farm', max: 3, cost: [150, 320, 560], blurb: 'Spite trickles in 12% faster.' },
  paling: { name: 'Extra paling', max: 2, cost: [200, 450], blurb: 'The fence survives one more break-in, and every break-in makes 30 more spite.' },
  labels: { name: 'Plant labels', max: 2, cost: [180, 400], blurb: 'Good neighbours help each other a little more.' },
};

/** `over` is how long people keep arriving. `rush` is the share who turn up
 *  together at the end. `tide` lists when the water comes in and goes out. */
export const NIGHTS = [
  { id: 'n1', title: 'The night shift', herb: 'mint', over: 60, rush: 0.25, send: { shuffler: 6 },
    tip: 'Rampant Mint treats whoever is close, on three rows at once. It also plants itself. Weed the extras for spite.' },
  { id: 'n2', title: 'Straight and narrow', herb: 'feverphew', over: 80, rush: 0.3, send: { shuffler: 10 },
    tip: 'Feverphew treats the whole of its own row. Let the mint mind the ones in between.' },
  { id: 'n3', title: 'Smoko', herb: 'teatree', over: 90, rush: 0.3, send: { shuffler: 9, tradie: 2 },
    tip: 'Hard hats soak up petals. A Tea Tree Tantrum takes them off in one go.' },
  { id: 'n4', title: 'An old grudge', herb: 'grudgewort', over: 95, rush: 0.3, send: { shuffler: 11, jogger: 5 },
    tip: 'Herbs like different neighbours. Each one makes them work 20% faster.' },
  { id: 'n5', title: 'Quiet hours', herb: 'chamomild', over: 105, rush: 0.35, send: { shuffler: 11, jogger: 6, tradie: 2, sunburnt: 3 },
    tip: 'Sunburnt Tourists dry out the herbs beside them. Cure them early.' },
  { id: 'n6', title: 'High tide', herb: 'aloe', over: 110, rush: 0.35, send: { shuffler: 14, jogger: 8, tradie: 5, sunburnt: 3, ibis: 3 }, tide: [[30, 60], [80, 112]],
    tip: 'The tide slows zombies down, but salt water hurts herbs. An aloe grows back.' },
  { id: 'n7', title: 'Work experience', herb: 'hurtle', over: 115, rush: 0.4, send: { shuffler: 14, jogger: 7, tradie: 5, sunburnt: 5, ibis: 3, intern: 1 },
    tip: 'One of them is Sione, 31, our intern. Cure him and he will help.' },
  { id: 'n8', title: 'Works ahead', herb: 'thyme', over: 120, rush: 0.4, send: { shuffler: 12, jogger: 10, tradie: 5, council: 4, sunburnt: 4, ibis: 3 },
    tip: 'Council Blokes put out cones. Nothing gets past a cone, so tap it away.' },
  { id: 'n9', title: 'King tide', over: 130, rush: 0.45, send: { shuffler: 16, jogger: 12, tradie: 8, council: 4, sunburnt: 6, ibis: 4 }, tide: [[20, 55], [72, 134]],
    tip: 'Everyone is coming, and so is the bay.' },
  { id: 'n10', title: 'Annual general meeting', over: 125, rush: 0.3, send: { shuffler: 18, jogger: 8, tradie: 6, council: 2, sunburnt: 4, ibis: 2, bodycorp: 1 },
    tip: 'It can only ban a herb if another zombie seconds the motion.' },
];

/** After the last night they just keep coming. */
export function overtime(n) {
  const more = 1 + n * 0.1;
  const many = (count) => Math.round(count * more);
  return {
    id: 'overtime', title: `Overtime ${n + 1}`, over: 125, rush: 0.4, tough: 1 + n * 0.06, tide: n % 2 ? [[25, 60], [80, 115]] : undefined,
    send: { shuffler: many(14), jogger: many(9), tradie: many(6), council: many(3), sunburnt: many(5), ibis: 3, ...(n % 3 === 2 && { bodycorp: 1 }) },
  };
}

/** What the results say when the hero gets a grander look. He starts in look 1. */
export const LOOKS = {
  2: { name: 'He dressed for the garden', line: 'Gumboots, a good jacket and a hat he will not discuss.' },
  3: { name: 'The coat got longer', line: 'Nobody ordered it. It was simply on the hook one morning.' },
  4: { name: 'He has become the garden', line: 'The flames are teal. The dry cleaner has stopped asking.' },
};
