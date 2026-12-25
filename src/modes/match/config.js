// Every number and level worth tuning in Bitter Pill.

/** The five medicines on the shelf. Names and labels are in data/world.json. */
export const MEDS = ['nozombitol', 'calmadownadol', 'factor5000', 'grrrglex', 'rigormortisnt'];

export const RULES = {
  steps: 6,          // how many steps up to the porch
  hinges: 3,         // zombies the screen door can take
  sugarDoses: 2,     // what a sugar pill gives everyone on the steps
  splashReach: 2,    // how far an Undeadine splash goes
  bowlBack: 2,       // steps a runaway bottle knocks everyone down
  pestlePills: 90,   // pills to clear before the pestle is ready
  coneEvery: 4,      // moves between a council bloke's cones
  throwEvery: 3,     // moves between the Founder's bottles
  mostBottles: 5,    // on the shelf at once
  mostCones: 6,
  loosePill: 0.5,    // dollars for a pill nobody on the steps needed
  fergusCut: 1.1,    // takings with Fergus on the books
};

// needs: doses of each medicine, taken in order (the Founder takes his in any
//        order). The medicines are random unless `likes` names one.
// every: moves it takes to climb one step
// The rest of each zombie is in src/shared/zombies.js.
export const FOLK = {
  shuffler: { needs: [8], every: 2 },
  jogger: { needs: [6], every: 1 },
  sunburnt: { needs: [13], every: 2, likes: 'factor5000' },
  tradie: { needs: [5, 10], every: 2 },
  council: { needs: [11], every: 3, cones: true },
  influencer: { needs: [9], every: 3, hurries: true },
  intern: { needs: [8, 8], every: 3, fergus: true },
  founder: { needs: [20, 20, 20], every: 7, anyOrder: true, throws: true },
};

/** What each new thing does, said the first time it turns up. */
export const MEET = {
  shuffler: 'Slow. Climbs a step every second move.',
  jogger: 'Quick. Climbs a step every single move.',
  sunburnt: 'Only ever wants sunscreen, and plenty of it.',
  tradie: 'Wants two medicines, one after the other. The first is for the hard hat.',
  council: 'Leaves traffic cones on your shelf. Clear pills beside a cone to be rid of it.',
  influencer: 'Everyone climbs every move while she is filming. Cure her first.',
  intern: 'Fergus, 52, does the books. Cure him before he reaches the door and he will do yours.',
  founder: 'He invented VivaGlug. He drinks from every bottle on your shelf, so roll them out the door.',
};

const FULL = ['#######', '#######', '#######', '#######', '#######', '#######', '#######'];
const ARCH = ['..###..', '.#####.', '#######', '#######', '#######', '#######', '#######'];
const PILLAR = ['#######', '#######', '#######', '###.###', '#######', '#######', '#######'];
const ROSE = ['.#####.', '#######', '#######', '###.###', '#######', '#######', '.#####.'];
const CROSS = ['.#####.', '#######', '#######', '#######', '#######', '#######', '.#####.'];
const PANES = ['#######', '#######', '##.#.##', '#######', '##.#.##', '#######', '#######'];
const HOUSE = ['...#...', '..###..', '.#####.', '#######', '#######', '#######', '#######'];

// send: [who, moves after the one before]. If the steps are empty the next one
// comes straight up, so nobody waits around.
export const SHIFTS = [
  {
    id: 's1', title: 'Everything rolls', shape: FULL, meds: 4,
    tip: 'Line up three. The shop leans whichever way you swipe, and the pills roll that way.',
    send: [['shuffler', 0], ['shuffler', 5], ['shuffler', 5], ['shuffler', 4], ['shuffler', 4], ['shuffler', 4], ['shuffler', 3], ['shuffler', 3]],
  },
  {
    id: 's2', title: 'Personal best', shape: ARCH, meds: 4,
    tip: 'Four in a line makes a Shufflease tablet. Swipe it any way you like to fizz that whole line.',
    send: [['shuffler', 0], ['jogger', 4], ['shuffler', 4], ['jogger', 4], ['shuffler', 3], ['jogger', 3], ['shuffler', 4], ['shuffler', 3], ['jogger', 3], ['jogger', 4]],
  },
  {
    id: 's3', title: 'Bottle shop', shape: FULL, meds: 4, bottles: 2,
    tip: 'VivaGlug matches nothing. Lean the shop left until it rolls out the door and bowls down the steps.',
    send: [['shuffler', 0], ['shuffler', 3], ['jogger', 4], ['shuffler', 3], ['shuffler', 3], ['jogger', 3], ['shuffler', 3], ['shuffler', 2]],
  },
  {
    id: 's4', title: 'It was overcast', shape: PILLAR, meds: 5,
    tip: 'Pills matched in an L or a T make a splash of Undeadine. Swipe it to set it off.',
    send: [['shuffler', 0], ['sunburnt', 4], ['jogger', 4], ['shuffler', 4], ['sunburnt', 4], ['shuffler', 4], ['jogger', 3]],
  },
  {
    id: 's5', title: 'The books don\'t balance', shape: CROSS, meds: 5, bottles: 1,
    tip: 'Five in a line makes a sugar pill. It goes with anything, and everyone on the steps feels better.',
    send: [['shuffler', 0], ['jogger', 4], ['intern', 4], ['shuffler', 5], ['jogger', 4], ['shuffler', 4], ['jogger', 3]],
  },
  {
    id: 's6', title: 'Hard hats', shape: ARCH, meds: 5, bottles: 1,
    send: [['shuffler', 0], ['tradie', 4], ['jogger', 6], ['shuffler', 4], ['tradie', 5], ['shuffler', 6], ['jogger', 3]],
  },
  {
    id: 's7', title: 'Lane closed', shape: ROSE, meds: 5, cones: 2,
    send: [['shuffler', 0], ['council', 3], ['jogger', 5], ['shuffler', 4], ['council', 5], ['sunburnt', 5], ['jogger', 4], ['shuffler', 3]],
  },
  {
    id: 's8', title: 'Good light', shape: PANES, meds: 5, bottles: 1,
    send: [['shuffler', 0], ['influencer', 4], ['shuffler', 3], ['jogger', 6], ['tradie', 4], ['influencer', 7], ['shuffler', 3], ['jogger', 5]],
  },
  {
    id: 's9', title: 'Rolling stock', shape: HOUSE, meds: 5, bottles: 4,
    send: [['jogger', 0], ['shuffler', 3], ['jogger', 4], ['tradie', 4], ['jogger', 5], ['sunburnt', 4], ['shuffler', 5], ['jogger', 3], ['jogger', 3]],
  },
  {
    id: 's10', title: 'Road works', shape: PILLAR, meds: 5, bottles: 2, cones: 3,
    send: [['council', 0], ['shuffler', 4], ['tradie', 4], ['council', 6], ['jogger', 4], ['sunburnt', 4], ['tradie', 6], ['shuffler', 5]],
  },
  {
    id: 's11', title: 'Saturday', shape: ROSE, meds: 5, bottles: 2, cones: 1,
    send: [['shuffler', 0], ['jogger', 3], ['influencer', 4], ['tradie', 4], ['jogger', 6], ['sunburnt', 4], ['council', 5], ['shuffler', 4], ['influencer', 4], ['jogger', 4], ['tradie', 4]],
  },
  {
    id: 's12', title: 'The Founder', shape: CROSS, meds: 5, bottles: 2,
    send: [['shuffler', 0], ['jogger', 3], ['founder', 5], ['shuffler', 8], ['jogger', 8], ['shuffler', 8], ['jogger', 8], ['shuffler', 8]],
  },
];

const SHAPES = [FULL, ARCH, PILLAR, CROSS, ROSE, PANES, HOUSE];
/** Late night trading: nights that get longer and quicker without end. */
export function lateNight(n) {
  const kinds = ['shuffler', 'jogger', 'tradie', 'shuffler', 'sunburnt', 'council', 'jogger', 'influencer'];
  const send = Array.from({ length: 8 + n }, (_, i) => [kinds[(i * 3 + n) % kinds.length], i ? Math.max(3, 5 - Math.floor(n / 4) + (i % 2)) : 0]);
  // Nobody can rush the Founder, so the rest hang back while he is about.
  if (n % 5 === 4) { for (const next of send.slice(4)) next[1] += 3; send.splice(4, 0, ['founder', 4]); }
  // A shelf full of holes has no room to roll more than one bottle.
  const shape = SHAPES[n % SHAPES.length];
  return { id: 'late', title: `Late night ${n + 1}`, shape, meds: 5, bottles: shape === PANES ? 1 : 1 + (n % 4), cones: n % 3, send };
}

/** Things to buy between shifts. They stay bought. */
export const STOCKROOM = {
  hinge: { name: 'Another hinge', blurb: 'The screen door takes one more zombie.', cost: [160, 380], max: 2 },
  pocket: { name: 'Deeper pockets', blurb: 'The golden pestle is ready 20% sooner.', cost: [140, 320], max: 2 },
  wax: { name: 'Waxed steps', blurb: 'Runaway bottles bowl everyone one step further.', cost: [160], max: 1 },
  jar: { name: 'Jar on the counter', blurb: 'Every shift starts with a Shufflease tablet on the shelf.', cost: [220, 450], max: 2 },
};

/** Said when the hero changes into a grander look at the end of a shift. */
export const LOOKS = {
  2: { name: 'A waistcoat has appeared', line: 'Emerald. He says it came with the building.' },
  3: { name: 'The lining is ruby now', line: 'The coat has its own weather. Nobody has raised it with him.' },
  4: { name: 'He has a halo', line: 'It is structural, he says, and it is up to code.' },
};
