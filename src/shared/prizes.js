// Everything there is to collect, and what earns it. The rules that hand prizes
// out are in collection.js.

// `cost` is bought in town. `earn` is a number of daily stamps, a total of
// trophy grades, or a trophy at bronze (1), silver (2) or gold (3).
export const OUTFITS = {
  town: { name: 'Work clothes', blurb: 'All white, as issued. They get better as he does.', cost: 0 },
  siege: { name: 'The Closing Shift', blurb: 'Charcoal on charcoal. Smells of victory and hand sanitiser.', cost: 150 },
  office: { name: 'Queensland Formal', blurb: 'Navy shorts. Long white socks. No further questions.', cost: 250 },
  tower: { name: 'Hill Person', blurb: 'Teal jumper and mustard cords. It is 34 degrees.', cost: 300 },
  fling: { name: 'Cruise Director', blurb: 'Coral shirt, cream slacks. Boards last. Tips well.', cost: 400 },
  chase: { name: 'Nineteen Seventy-Heaven', blurb: 'Rust from collar to cuff. The flares have their own postcode.', cost: 500 },
  runner: { name: 'Personal Best', blurb: 'A tracksuit so loud it needs a permit.', cost: 650 },
  autochess: { name: 'Lights On at Three', blurb: 'Glows under blacklight. Glows a bit without it.', cost: 900 },
  pyjamas: { name: 'On Call', blurb: 'Silk pyjamas. He was asleep. He was also ready.', earn: { stamps: 1 } },
  brunch: { name: 'Smashed', blurb: 'Avocado three-piece. The pocket square is toast. It cost him a house deposit.', earn: { trophy: 'allgames', grade: 1 } },
  reef: { name: 'Great Barrier Chic', blurb: 'Hand-printed coral. The fish are all looking at you.', earn: { stamps: 5 } },
  guernsey: { name: 'State of Emergency', blurb: 'Maroon, one hoop, both knees strapped. He has never played.', earn: { trophy: 'battle', grade: 2 } },
  hivis: { name: 'Safety Couture', blurb: 'Visible from space. Tailored on Earth.', earn: { trophy: 'shops', grade: 2 } },
  jacaranda: { name: 'Jacaranda Season', blurb: 'Lilac suit, embroidered hem. It means exams are coming.', earn: { trophy: 'cures', grade: 2 } },
  hanbok: { name: 'Best Behaviour', blurb: 'His grandmother made it. His grandmother is watching.', earn: { trophy: 'interns', grade: 2 } },
  storm: { name: 'Storm Season', blurb: 'Lightning on the shirt, weather in the lining. Bring the washing in.', earn: { trophy: 'super', grade: 2 } },
  tartan: { name: 'Highland Fling Risk', blurb: 'Heather, moss and oxblood. The clan is Dose. There are two members.', earn: { stamps: 10 } },
  curtain: { name: 'Curtain Call', blurb: 'Midnight sequins and wine velvet. He does not do encores. He does refills.', earn: { trophy: 'allgames', grade: 3 } },
  opal: { name: 'Lightning Ridge', blurb: 'A waistcoat of black opal. Do not ask what it weighs.', earn: { grades: 30 } },
  gold: { name: 'Twenty-Four Carat', blurb: 'The coat is still white. Everything else gave up and became gold.', earn: { grades: 60 } },
};

/** Pets that no rival brings with them. The rest are hired by beating their owners. */
export const PET_PRIZES = {
  quokka: { stamps: 2 },
  platypus: { trophy: 'training', grade: 1 },
  echidna: { grades: 15 },
  wombat: { stamps: 7 },
  bluetongue: { trophy: 'bigday', grade: 2 },
};

/** Their names, as in data/world.json, for pages that don't load it. */
export const PET_NAMES = { quokka: 'Generic', platypus: 'Bulk Bill', echidna: 'Sharps', wombat: 'Sickie', bluetongue: 'Say Aah' };

export const GRADE_NAMES = ['', 'Bronze', 'Silver', 'Gold'];

// How many levels each game has, so the town needn't load every game to count
// them. A test keeps these honest. `save` and `part` are where a game notes what
// is cleared, and `full` says whether a level was done perfectly.
const every = (marks) => Boolean(marks) && Object.values(marks).length > 0 && Object.values(marks).every(Boolean);
export const LEVELS = {
  fling: { of: 12, part: 'marks', what: 'boats', full: (n) => n === 3, perfect: 'three marks' },
  garden: { of: 10, part: 'nights', what: 'nights', full: (n) => n === 2, perfect: 'every paling standing' },
  match: { of: 12, part: 'shifts', what: 'shifts', full: (n) => n === 2, perfect: 'nobody through the door' },
  chase: { of: 8, part: 'scenes', what: 'scenes', full: (n) => n === 2, perfect: 'nothing landed on him' },
  tower: { of: 10, part: 'shifts', what: 'shifts', full: (n) => n === 2, perfect: 'every stilt standing' },
  stealth: { of: 10, part: 'nights', what: 'nights', full: every, perfect: 'every mark' },
  runner: { of: 8, part: 'routes', what: 'routes', full: (n) => n === 2, perfect: 'every stop made and nobody lost' },
  platform: { of: 10, part: 'sheets', what: 'sheets', full: every, perfect: 'every stamp' },
  glide: { of: 8, part: 'rounds', what: 'rounds', full: every, perfect: 'both stamps' },
};
/** Gold in a game asks for this many perfect levels. */
export const perfects = (id) => Math.ceil(LEVELS[id].of * 0.6);

// The trophy cabinet, in the order of the pictures in trophies.webp. `need` is
// what each grade takes, and `ask` says it in words. For the games with levels
// these are filled in below.
const levelled = (id, name, blurb) => ({
  id, name, blurb, game: id, need: [1, LEVELS[id].of, perfects(id)],
  ask: ['Finish a go', `Clear all ${LEVELS[id].of} ${LEVELS[id].what}`, `Clear ${perfects(id)} ${LEVELS[id].what} with ${LEVELS[id].perfect}`],
});
const takings = (id, name, blurb, silver, gold) => ({ id, name, blurb, game: id, need: [1, silver, gold], ask: ['Finish a go', `Take $${silver.toLocaleString('en-AU')} in one go`, `Take $${gold.toLocaleString('en-AU')} in one go`] });
export const TROPHIES = [
  takings('siege', 'Service, Please', 'Rung once. Never again.', 3000, 9000),
  levelled('fling', 'Projectile Medicine', 'Not covered by the usual insurance.'),
  takings('swipe', 'Pop Star', 'Foil under every fingernail.', 2000, 5500),
  levelled('garden', 'Mint Condition', 'It grew this trophy itself.'),
  { id: 'battle', name: 'Best in Show-Off', blurb: 'He made them engrave it twice.', game: 'battle', need: [1, 4, 6], ask: ['Beat a rival owner', 'Beat 4 rival owners', 'Beat all 6 rival owners'] },
  levelled('match', 'Neat Freak', 'Alphabetical, then by mood.'),
  levelled('chase', 'And the Loser Is', 'Best Supporting Sandwich.'),
  levelled('tower', 'Hung Out to Dry', 'Nobody has claimed the sock.'),
  levelled('stealth', 'Quiet Achiever', 'He left the right money for this, too.'),
  { id: 'autochess', name: 'Coach of the Year', blurb: 'The whistle works. Please do not.', game: 'autochess', need: [1, 1, 3], ask: ['Finish a season', 'Win a grade', 'Win all 3 grades'] },
  levelled('runner', 'Employee of the Route', 'Still quicker than the bus.'),
  levelled('platform', 'Hard Hat, Soft Landing', 'Must be worn while holding this trophy.'),
  levelled('glide', 'Best Dressed Aircraft', 'Dry clean only.'),
  { id: 'cures', name: 'Repeat Business', blurb: 'They keep coming back. As people.', need: [100, 1000, 5000], ask: ['Cure 100 zombies', 'Cure 1,000 zombies', 'Cure 5,000 zombies'] },
  { id: 'interns', name: 'Heartthrob, Unwilling', blurb: 'He has asked them all to stop.', need: [3, 6, 9], ask: ['Rescue 3 interns', 'Rescue 6 interns', 'Rescue all 9 interns'] },
  { id: 'shops', name: 'Under New Management', blurb: 'It is the same management.', need: [1, 5, 9], ask: ['Do up a pharmacy', 'Do up the pharmacies 5 times', 'Do up all three pharmacies in full'] },
  { id: 'allgames', name: 'Jack of All Trades', blurb: 'Thirteen jobs. One lunch break.', need: [4, 8, 13], ask: ['Play 4 different games', 'Play 8 different games', 'Play all 13 games'] },
  { id: 'pets', name: 'Animal House', blurb: 'The staff room smells of ambition.', need: [2, 6, 12], ask: ['Have 2 pet interns', 'Have 6 pet interns', 'Have all 12 pet interns'] },
  { id: 'outfits', name: 'Coat of Many Occasions', blurb: 'Technically it is one coat.', need: [4, 10, 20], ask: ['Own 4 outfits', 'Own 10 outfits', 'Own all 20 outfits'] },
  { id: 'dailies', name: 'Signed, Dated, Stamped', blurb: 'In triplicate.', need: [3, 10, 30], ask: ['Earn 3 daily stamps', 'Earn 10 daily stamps', 'Earn 30 daily stamps'] },
  { id: 'money', name: 'Keep the Change', blurb: 'The drawer no longer shuts.', need: [300, 900, 1800], ask: ['Earn $300 an hour', 'Earn $900 an hour', 'Earn $1,800 an hour'] },
  { id: 'look', name: 'The Jaw', blurb: 'Life size.', need: [2, 3, 4], ask: ['Reach his second look', 'Reach his third look', 'Become a Legend of the Counter'] },
  { id: 'super', name: 'Do Not Exceed', blurb: 'He exceeded.', need: [1, 5, 13], ask: ['Use Maximum Daily Dose', 'Use Maximum Daily Dose in 5 different games', 'Use Maximum Daily Dose in all 13 games'] },
  { id: 'story', name: 'Read the Leaflet', blurb: 'Nobody reads the leaflet. He read the leaflet.', need: [4, 9, 14], ask: ['Finish 4 chapters of the story', 'Finish 9 chapters of the story', 'Finish the story'] },
  { id: 'training', name: 'World’s Okayest Boss', blurb: 'The mug was a gift. From himself.', need: [2, 4, 7], ask: ['Train a pet to Senior intern', 'Train a pet to Acting manager', 'Train a pet to Regional menace'] },
  { id: 'bignight', name: 'Cash Positive', blurb: 'Do not shake.', need: [500, 2000, 6000], ask: ['Take $500 in one go of any game', 'Take $2,000 in one go of any game', 'Take $6,000 in one go of any game'] },
  { id: 'bigday', name: 'Early Opener', blurb: 'It has been going off since Tuesday.', need: [60, 200, 500], ask: ['Cure 60 zombies in a day', 'Cure 200 zombies in a day', 'Cure 500 zombies in a day'] },
];
export const trophyFor = (id) => TROPHIES.find((t) => t.id === id);

/** What a prize takes, in words. */
export function earnText(earn) {
  if (earn.stamps) return `Earn ${earn.stamps} daily ${earn.stamps === 1 ? 'stamp' : 'stamps'}`;
  if (earn.grades) return `Win ${earn.grades} trophy medals`;
  return trophyFor(earn.trophy).ask[earn.grade - 1];
}
