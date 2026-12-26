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
const leg = (id, secs, opts = {}, more = {}) => ({ leg: id, page: PAGES[id] ?? `${id}.html`, secs, name: NAMES[id], opts, ...more });

export const SHOWS = {
  // The long one: a walk through town, and every game there is on the way.
  grand: [
    leg('chase', 90, { scene: 5 }),
    leg('runner', 90, { route: 3 }),
    leg('glide', 90, { round: 5 }),
  ],
  chase: [leg('chase', 60, { scene: 5 }), leg('chase', 70, { scene: 6 }), leg('chase', 80, { scene: 7 })],
  runner: [leg('runner', 60, { route: 3 }), leg('runner', 60, { route: 5 }), leg('runner', 80, { route: 7 })],
  glide: [leg('glide', 60, { round: 0 }), leg('glide', 60, { round: 6 }), leg('glide', 90, { round: 7 })],
};
/** The ones to pick from when nobody asks for one by name. */
export const PICKS = ['grand'];
