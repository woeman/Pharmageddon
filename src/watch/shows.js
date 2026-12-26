// What Pharmageddon shows when it plays itself: whole programmes, each a list of legs.
//
// leg     which file in legs/ plays it. `page` is the page it is played on
// secs    about how long. A leg stops at the next good moment after that
// name    the words over its first picture
// art     one of the styles over the whole game (shared/style.js). look: one of the town's own (town/looks.js)
// opts    for the leg itself: see the top of its file
export const PAGES = { town: 'index.html' };
export const NAMES = {
  town: 'Brisbane', siege: 'Last Counter Standing', fling: 'Take Two and Fling', swipe: 'Pop Goes the Blister', garden: 'Herbs & Spite', battle: 'Pecking Order', match: 'Bitter Pill',
  chase: 'The Ibis Has Landed', tower: 'Steep Dose', stealth: 'Exact Change', league: 'Locum League', runner: 'Replacement Bus Service', platform: 'A Bridge Too Pharm', glide: 'Coat Tails', finale: 'The Last Dose',
};
/** A game, or a walk through town. `name: ''` says nothing. */
const leg = (id, secs, opts = {}, more = {}) => ({ leg: id, page: PAGES[id] ?? `${id}.html`, secs, name: NAMES[id], opts, ...more });

/** A walk through town, which ends at the door of a game. The town says where he is by itself. */
const walk = (secs, where, more = {}, manner = 'stroll') => leg('town', secs, { walk: where, manner }, { name: '', ...more });

export const SHOWS = {
  // The long one, about half an hour: through town and in at every door, with the last boss at the end.
  grand: [
    walk(60, 'orders', { name: 'Pharmageddon' }),
    leg('siege', 75, { shift: 7, manner: 'crowd' }),
    walk(60, 'river'),
    leg('swipe', 60, { session: 7, manner: 'blade' }),
    leg('battle', 80, { rivals: ['franchise'], pets: ['repeat', 'platypus'], manner: 'sharp' }),
    walk(60, 'markets', { look: 'paper' }),
    leg('stealth', 90, { nights: [2, 8], manner: 'showy' }),
    leg('runner', 80, { route: 3 }),
    walk(65, 'bay'),
    leg('garden', 90, { night: 21, manner: 'wild' }),
    leg('match', 80, { shift: 11, manner: 'showy', from: 3 }),
    walk(60, 'cliffs', {}, 'rounds'),
    leg('fling', 70, { level: 3, manner: 'high' }),
    walk(60, 'bridge', { look: 'woodblock' }),
    leg('platform', 80, { sheets: [6, 9, 3], manner: 'oops' }),
    walk(55, 'gardens', { look: 'watercolour' }),
    leg('chase', 90, { scene: 5 }),
    leg('tower', 95, { shift: 8, manner: 'backyard' }),
    leg('glide', 90, { round: 5 }),
    walk(45, 'valley', { look: 'neon' }, 'dash'),
    leg('league', 70, { night: 12, manner: 'dancers', track: 'conga' }),
    leg('finale', 260, { manner: 'showy' }),
  ],
  // Nothing but Brisbane, in each of the ways it has been painted.
  stroll: [
    walk(60, 'river', { name: 'Golden Hour' }), walk(60, 'bridge', { look: 'woodblock', name: 'Moonlit Woodblock' }), walk(55, 'gardens', { look: 'watercolour', name: 'Watercolour Morning' }),
    walk(65, 'bay', { look: 'paper', name: 'Paper Cut-Outs' }), walk(45, 'valley', { look: 'neon', name: 'Neon After Dark' }, 'dash'),
  ],
  // The styles that go over the whole game at once.
  styles: [
    leg('siege', 50, { shift: 5, manner: 'crowd' }, { art: 'hanji', name: 'Hanji Ink' }), leg('chase', 50, { scene: 5 }, { art: 'riso', name: 'Corner Store Riso' }),
    leg('garden', 55, { night: 17, manner: 'lemons' }, { art: 'china', name: 'Blue Willow China' }), leg('stealth', 60, { nights: [5, 3], manner: 'brazen' }, { art: 'engraving', name: 'Old Apothecary' }),
    leg('glide', 50, { round: 0 }, { art: 'hanji', name: 'Hanji Ink' }), leg('swipe', 45, { session: 4, manner: 'blade' }, { art: 'riso', name: 'Corner Store Riso' }),
  ],
  // Every game for half a minute.
  quick: [
    leg('chase', 30, { scene: 7 }), leg('swipe', 28, { session: 4, manner: 'blade' }), leg('garden', 32, { night: 20, manner: 'neighbours' }), leg('runner', 28, { route: 7 }), leg('stealth', 32, { nights: [2], manner: 'showy' }),
    leg('siege', 28, { shift: 8, manner: 'crowd' }), leg('match', 28, { shift: 10, manner: 'showy' }), leg('glide', 28, { round: 6 }), leg('tower', 30, { shift: 5, manner: 'gunner' }), leg('battle', 40, { rivals: ['night'], pets: ['platypus', 'tortoise'], manner: 'sharp' }),
    leg('fling', 28, { level: 2, manner: 'high' }), leg('platform', 25, { sheets: [8], manner: 'neat' }), leg('league', 45, { night: 10, manner: 'scholars', track: 'zigzag' }),
  ],

  // One game at a time, played in different ways.
  siege: [leg('siege', 75, { shift: 7, manner: 'crowd' }), leg('siege', 50, { shift: 3, manner: 'steady' }), leg('siege', 60, { shift: 8, manner: 'crowd' })],
  fling: [leg('fling', 75, { level: 3, manner: 'high' }), leg('fling', 60, { level: 2, manner: 'high' }), leg('fling', 80, { level: 7, manner: 'flat' })],
  swipe: [leg('swipe', 60, { session: 7, manner: 'blade' }), leg('swipe', 60, { session: 4, manner: 'blade' }), leg('swipe', 40, { session: 2, manner: 'quick' })],
  garden: [leg('garden', 90, { night: 21, manner: 'wild' }), leg('garden', 75, { night: 17, manner: 'lemons' }), leg('garden', 80, { night: 20, manner: 'neighbours' })],
  battle: [leg('battle', 80, { rivals: ['franchise'], pets: ['repeat', 'platypus'], manner: 'sharp' }), leg('battle', 75, { rivals: ['heritage'], pets: ['quokka', 'repeat'], manner: 'charmer' }), leg('battle', 100, { rivals: ['bulk', 'app'], pets: ['wombat', 'quokka'], manner: 'hothead' })],
  match: [leg('match', 90, { shift: 11, manner: 'showy', from: 3 }), leg('match', 65, { shift: 8, manner: 'bowler' }), leg('match', 90, { shift: 16, manner: 'tidy' })],
  chase: [leg('chase', 60, { scene: 5 }), leg('chase', 70, { scene: 6 }), leg('chase', 80, { scene: 7 })],
  tower: [leg('tower', 95, { shift: 8, manner: 'backyard' }), leg('tower', 90, { shift: 5, manner: 'gunner' }), leg('tower', 70, { shift: 'park', manner: 'plumber' })],
  stealth: [leg('stealth', 90, { nights: [2, 8], manner: 'showy' }), leg('stealth', 60, { nights: [5, 3], manner: 'brazen' }), leg('stealth', 80, { nights: [6], manner: 'ghost' })],
  league: [leg('league', 70, { night: 12, manner: 'dancers', track: 'conga' }), leg('league', 60, { night: 10, manner: 'scholars', track: 'zigzag' }), leg('league', 70, { night: 11, manner: 'scholars', deals: 1 })],
  runner: [leg('runner', 60, { route: 3 }), leg('runner', 60, { route: 5 }), leg('runner', 80, { route: 7 })],
  platform: [leg('platform', 80, { sheets: [6, 9, 3], manner: 'oops' }), leg('platform', 75, { sheets: [2, 7, 8], manner: 'neat' }), leg('platform', 60, { sheets: [4, 1, 5], manner: 'neat' })],
  glide: [leg('glide', 60, { round: 0 }), leg('glide', 60, { round: 6 }), leg('glide', 90, { round: 7 })],
  finale: [leg('finale', 210, { manner: 'careful' })],
};
/** The ones to pick from when nobody asks for one by name. */
export const PICKS = ['grand', 'stroll', 'styles', 'quick'];
