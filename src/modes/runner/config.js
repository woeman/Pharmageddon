// Replacement Bus Service: every number worth tuning, the routes and the jokes.
// Distances are in metres and times in seconds.

export const RULES = {
  lane: 2.3,           // from the middle of one lane to the next
  across: 12.5,        // how fast he changes lanes
  jump: 7.4, gravity: 21, kneel: 0.62,
  clears: 0.55,        // feet above this are over a low thing
  speed: 11.5, perGear: 1.35, gears: 4, gearTime: 5, // a clean run builds speed
  gap: 1.05, first: 0.75, // between one passenger and the next, and extra behind him
  fare: 0.25,          // of what each customer would spend in the shop
  perHead: 0.07,        // what each passenger aboard adds to every fare
  headMost: 30,        // and where that stops
  loses: 1 / 3, losesLeast: 2, // of the line, in a crash
  mercy: 1.4,          // after a crash, nothing else can touch him for this long
  late: 2,             // seconds a crash costs, on top of the lost speed
  platform: 13, pullIn: 0.62, // a stop's length, and his speed through it
  tip: 0.25,           // for kneeling at a stop
  grace: 7,            // extra seconds to begin with, as he starts from a standstill
  tighten: 0.07,       // how much less slack each leg has than the one before
  spare: 1,            // dollars for each second in hand at the end
  expressNeeds: 14, expressTime: 5.5, expressSpeed: 7,
  climb: 2.1,          // how fast a fare evader climbs up the line, in passengers a second
  shake: 1.1,          // two lane changes within this shake him off
  penalty: 25,         // what he pays
  ahead: 95,           // how far ahead the road is laid out
};

/** What the line is worth: the more aboard, the more every one of them pays. */
export const fareBonus = (aboard) => 1 + Math.min(RULES.headMost, aboard) * RULES.perHead;

// Who is waiting. `type` is their entry in shared/zombies.js, `walk` how fast
// they come towards him (less than zero is away), `drift` how often they change
// lanes, and `needs` how many must be aboard before he can be picked up.
export const FOLK = {
  commuter: { type: 'shuffler', walk: 0.5 },
  tourist: { type: 'sunburnt', walk: 0.7 },
  tradie: { type: 'tradie', walk: 0.4 },
  jogger: { type: 'jogger', walk: -6.5, drift: 1.3 },
  poser: { type: 'influencer', walk: 0 },
  worker: { type: 'council', walk: 0 },
  packer: { type: 'backpacker', walk: 0.3 },
  forward: { type: 'frontrower', walk: 2.6, needs: 5 },
  evader: { type: 'evader', walk: 0 },
  driver: { type: 'busdriver', walk: 0 },
  gus: { type: 'busdriver', walk: 0 },
};

// Things in the way. `how` is what gets him past: over, under or around.
export const THINGS = {
  cones: { how: 'over' }, barrier: { how: 'over' }, hole: { how: 'over', long: 2.2 },
  scooter: { how: 'over', v: -5.5 },
  boom: { how: 'under' },
  hoarding: { how: 'around', long: 0.5 },
  bus: { how: 'around', long: 11 },
};

// A route is a list of legs, with a stop at the end of each and the terminus at
// the end of the last. A leg is { long, pace, rows }: metres, seconds between
// rows, and what the rows can be (see ROWS in sim.js), by weight.
// `slack` is how generous the timetable is: 1 is a perfect run in second gear.
// `quick` is added to his speed.
export const ROUTES = [
  { id: 'r1', no: '1', title: 'All stops', place: 'busway', slack: 1.45, quick: 0, folk: ['commuter', 'tourist'],
    tip: '',
    legs: [
      { long: 190, pace: 1.45, rows: { folk: 4, queue: 2 }, first: ['folk', 'folk'] },
      { long: 230, pace: 1.45, rows: { folk: 2, queue: 1, cones: 3 }, first: ['cones'] },
      { long: 260, pace: 1.4, rows: { queue: 2, cones: 3, slalom: 1, wall: 1 } }] },
  { id: 'r2', no: '12', title: 'Via roadworks', place: 'hills', slack: 1.3, quick: 0, folk: ['commuter', 'tradie', 'worker'],
    tip: 'Swipe down to kneel. It gets him under boom gates, and passengers tip a bus that kneels at the stop.',
    legs: [
      { long: 240, pace: 1.45, rows: { boom: 3, folk: 2, queue: 1 }, first: ['boom'] },
      { long: 270, pace: 1.4, rows: { works: 2, cones: 2, boom: 2, queue: 1 } },
      { long: 290, pace: 1.35, rows: { works: 2, wall: 1, boom: 2, hoarding: 2, slalom: 1 } }] },
  { id: 'r3', no: '47', title: 'Through service', place: 'busway', slack: 1.08, quick: 0.4, folk: ['commuter', 'tourist', 'jogger'],
    tip: 'If a broken-down bus has its back door open, go in. Everyone on board is waiting for a bus.',
    legs: [
      { long: 260, pace: 1.45, rows: { thru: 3, folk: 2, cones: 1 }, first: ['thru'] },
      { long: 290, pace: 1.4, rows: { thru: 2, bus: 2, queue: 1, jog: 1 } },
      { long: 310, pace: 1.35, rows: { thru: 2, bus: 2, boom: 1, wall: 1, slalom: 1, jog: 1 } }] },
  { id: 'r4', no: '88', title: 'Group booking', place: 'river', slack: 1.08, quick: 0.6, folk: ['tourist', 'commuter', 'poser', 'jogger'],
    tip: 'The big fella only gets on if there are five aboard to help him up. With fewer, he gets on you.',
    legs: [
      { long: 270, pace: 1.4, rows: { queue: 2, slalom: 1, heavy: 2, cones: 1 }, first: ['queue', 'queue', 'heavy'] },
      { long: 300, pace: 1.35, rows: { heavy: 2, hole: 2, folk: 1, bus: 1, jog: 1 } },
      { long: 320, pace: 1.3, rows: { heavy: 2, thru: 2, hole: 1, boom: 1, slalom: 1, wall: 1 } }] },
  { id: 'r5', no: '101', title: 'Fare enough', place: 'hills', slack: 1.05, quick: 0.8, folk: ['commuter', 'tradie', 'packer', 'poser'], gus: true,
    tip: 'Fare evaders climb up the line from the back. Change lanes twice, quickly, to shake one off.',
    legs: [
      { long: 280, pace: 1.35, rows: { queue: 2, slalom: 2, cones: 1, folk: 1 }, first: ['queue', 'queue', 'evader'] },
      { long: 310, pace: 1.3, rows: { evader: 1, works: 2, bus: 1, queue: 1, boom: 1 } },
      { long: 330, pace: 1.3, rows: { evader: 1, thru: 1, wall: 1, hoarding: 2, heavy: 1, slalom: 1 } }] },
  { id: 'r6', no: '3½', title: 'Hire and hire', place: 'tunnel', slack: 1.12, quick: 1, folk: ['tourist', 'jogger', 'packer', 'commuter'],
    tip: 'The hire scooters have gone feral. They come at you with their lights on, so at least they are considerate.',
    legs: [
      { long: 290, pace: 1.3, rows: { scooter: 3, queue: 1, folk: 1 }, first: ['scooter'] },
      { long: 320, pace: 1.28, rows: { scooter: 2, thru: 1, boom: 1, jog: 1, hole: 1 } },
      { long: 340, pace: 1.25, rows: { scooter: 2, evader: 1, bus: 1, heavy: 1, slalom: 1, wall: 1 } }] },
  { id: 'r7', no: '404', title: 'Stop not found', place: 'storm', slack: 1.06, quick: 1.3, folk: ['commuter', 'tradie', 'packer', 'jogger', 'poser'],
    tip: 'Driving past a stop saves time and keeps a long line together. They will never forgive you.',
    legs: [
      { long: 300, pace: 1.25, rows: { hole: 2, bus: 1, queue: 2, cones: 1, scooter: 1 } },
      { long: 330, pace: 1.22, rows: { works: 2, thru: 1, boom: 1, evader: 1, heavy: 1 } },
      { long: 330, pace: 1.2, rows: { scooter: 2, hole: 1, wall: 1, slalom: 1, bus: 1, evader: 1 } },
      { long: 340, pace: 1.18, rows: { thru: 1, heavy: 1, hoarding: 2, boom: 1, queue: 1, scooter: 1 } }] },
  { id: 'r8', no: '1, 2 and 3', title: 'Three at once', place: 'bridge', slack: 0.98, quick: 1.5, folk: ['commuter', 'tourist', 'tradie', 'jogger', 'packer'], finale: true,
    tip: 'Nothing for an hour, and then three come at once. One of them has lost its windscreen. That is your way through.',
    legs: [
      { long: 300, pace: 1.25, rows: { queue: 2, cones: 1, bus: 1, slalom: 1, boom: 1 } },
      { long: 330, pace: 1.6, rows: { three: 3, queue: 1, folk: 1 }, first: ['folk', 'three'] },
      { long: 340, pace: 1.2, rows: { thru: 1, evader: 1, scooter: 1, works: 1, heavy: 1 } },
      { long: 380, pace: 1.6, rows: { three: 4, wall: 1, queue: 1 }, first: ['three'], last: ['three', 'three'] }] },
];

/** No terminus. The legs get longer and the timetable gets meaner. */
export const ENDLESS = { id: 'endless', no: '24/7', title: 'Last bus, allegedly', endless: true, slack: 1.5, quick: 0, folk: ['commuter', 'tourist', 'tradie', 'jogger', 'packer', 'poser'], place: 'busway' };
export const PLACES = ['busway', 'hills', 'river', 'tunnel', 'storm', 'bridge'];
export function endlessLeg(n) {
  const from = (at, w) => (n >= at ? w : 0);
  return {
    long: 220 + Math.min(140, n * 18), pace: Math.max(1.02, 1.42 - n * 0.03), slack: Math.max(0.3, 1.3 - n * 0.085),
    rows: { folk: 2, queue: 2, cones: 2, slalom: 1, wall: 1, boom: from(1, 2), bus: from(1, 1), thru: from(1, 2), hoarding: from(2, 1), works: from(2, 1), jog: from(1, 1), hole: from(2, 1), heavy: from(3, 1), scooter: from(3, 2), evader: from(3, 1), three: from(6, 1) },
  };
}

export const DEPOT = {
  shoes: { name: 'Sensible shoes', blurb: 'Change lanes and get up to speed faster.', cost: [80, 190], max: 2 },
  timetable: { name: 'Laminated timetable', blurb: 'Two more seconds at every stop.', cost: [90, 200, 340], max: 3 },
  rope: { name: 'A longer rope', blurb: 'Fewer people let go when you crash.', cost: [120, 260], max: 2 },
  box: { name: 'Bigger cardboard box', blurb: 'Express is ready a fifth sooner.', cost: [150, 300], max: 2 },
};

export const STOPS = [
  'Opposite the Other Stop', 'Stop B (there is no Stop A)', 'Temporary Stop (since 1987)', 'Hospital (the wrong one)', 'Near the Shops, Not At Them',
  'Stop Closed, Use Stop', 'Somewhere Past Buranda', 'Dave\'s Place', 'The Big Roundabout', 'The Same Roundabout', 'Change Here for Regret',
  'Mt Gravatt, But Lower', 'Top of the Hill (sorry)', 'Uphill Both Ways', 'Park and Hide', 'Nobody Gets Off Here', 'University of Parking', 'You Missed It',
];
export const TERMINI = ['Mount Carpark Plaza', 'Sunnybank, Probably', 'The Depot', 'End of the Line', 'Eight Mile Plains and Counting', 'Bottom of the Garden City', 'Error Street', 'Home'];

/** Announcements, in the voice of a bus that has given up. */
export const LINES = {
  skip: ['“That was my stop.”', '“I pressed the button and everything.”', 'This service is now express, out of spite.'],
  crash: ['We apologise for the pharmacist.', 'Please hold on. Somebody should have said.', 'This is not a scheduled stop.'],
  kneel: ['This bus kneels.', 'He would kneel for any passenger.'],
  thru: ['Move down inside the bus, please.', 'Please exit through the windscreen.'],
  evader: ['Someone hasn\'t paid. Swerve twice!', 'Fare evader! Shake him off!'],
  shaken: ['Penalty fare: $25.', 'He has found his wallet.'],
  heavy: ['Room for a big one.', 'Everybody push.'],
  bowled: ['He needed five of you.'],
  late: ['Running late.', 'The timetable is a guide only.'],
  express: ['All stops to nowhere.', 'This is a bus now.'],
  three: ['Three at once!', 'Typical.'],
};

/** Said when he changes into a grander look at the end of a route. */
export const LOOKS = {
  2: { name: 'The good shell suit', line: 'Teal, purple and yellow, under the coat. It rustles with authority.' },
  3: { name: 'Promoted to articulated', line: 'A longer coat with gold trim. It takes corners separately.' },
  4: { name: 'He is the network', line: 'Teal flames, gold bumbag. Timetables are now set by him.' },
};

/** Gus joins on route 101 and nowhere else. Same shape as the interns in data/world.json. */
export const GUS = {
  name: 'Gus', age: 61, ability: 'Three more seconds at every stop',
  smitten_by: 'He said he would be there in four minutes, and he was',
  cured_by: 'He explained the four minutes, one at a time',
};
