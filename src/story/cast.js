// Who and where: which picture each person and place in the story uses. Every
// place borrows the look of the game it belongs to.
const url = (path) => new URL(`../../assets/${path}.webp`, import.meta.url).href;

/** Backdrops. Two names are for wide and tall screens. */
const PLACES = {
  vista: 'town/vista', street: ['siege/street-wide', 'siege/street-tall'], southbank: ['swipe/south-bank-wide', 'swipe/south-bank-tall'], river: 'fling/river', marsh: 'garden/sky',
  ibis: 'chase/poster', hill: 'match/scene', club: 'league/club', storm: ['finale/sky-wide', 'finale/sky-tall'],
  bridge: 'story/bridge', busway: 'story/busway', summit: 'story/summit', rain: 'story/rain', label: 'story/label', oldshop: 'story/oldshop',
  sign: 'story/sign-before', 'sign-after': 'story/sign-after', flood: 'story/flood', team: 'story/finaleteam',
  bulk: 'battle/place-bulk', wellness: 'battle/place-wellness', heritage: 'battle/place-heritage', app: 'battle/place-app', night: 'battle/place-night', franchise: 'battle/place-franchise',
};
export const PLACE_NAMES = Object.keys(PLACES);
export const backdrop = (id, tall) => url([PLACES[id]].flat().at(tall ? -1 : 0));

/** People. `cells` across a strip, `w` by `h` each; `poses` picks a cell for calm, loud and sorry. */
const strip = (path, w, h, cells, poses = [0, 1, 2]) => ({ path, w, h, cells, poses });
const single = (path, w, h, more = {}) => ({ path, w, h, cells: 1, poses: [0, 0, 0], ...more });
const PEOPLE = {
  founder: strip('story/founder', 580, 660, 3),
  repeat: { ...strip('battle/pet-repeat', 560, 500, 6, [0, 1, 4]), small: true, flip: true },
  ibis: single('chase/ibis-head', 529, 346, { small: true }),
  shuffler: single('characters/zombie-bowls', 221, 440), jogger: single('characters/zombie-gym', 237, 440),
  tradie: single('characters/cured-tradie', 247, 440),
  gus: single('story/gus', 384, 384, { photo: true }), juno: single('story/juno', 384, 384, { photo: true }),
};
for (const id of ['bulk', 'wellness', 'heritage', 'app', 'night', 'franchise']) PEOPLE[id] = strip(`battle/rival-${id}`, 580, 660, 3);
/** Interns are drawn in the town's own faces, on their staff cards. */
export const CARDS = ['priya', 'mack', 'bao', 'tilly', 'sione', 'fergus'];

export function portrait(id, stage) {
  if (id === 'hero') return { ...strip(`battle/hero-${stage}`, 680, 660, 2, [0, 1, 0]), url: url(`battle/hero-${stage}`) };
  const p = PEOPLE[id];
  return p && { ...p, url: url(p.path) };
}
export const known = (id) => id === 'hero' || id === 'mum' || id === '' || CARDS.includes(id) || id in PEOPLE;
