// Which page each playable mode lives on. The town opens them, so adding a
// mode here is all it takes to open its door on the map.
export const PAGES = [
  { id: 'siege', page: 'siege.html' },
  { id: 'fling', page: 'fling.html' },
  { id: 'swipe', page: 'swipe.html' },
  { id: 'garden', page: 'garden.html' },
  { id: 'battle', page: 'battle.html' },
  { id: 'match', page: 'match.html' },
  { id: 'chase', page: 'chase.html' },
  { id: 'tower', page: 'tower.html' },
  { id: 'stealth', page: 'stealth.html' },
  { id: 'autochess', page: 'league.html' },
  { id: 'runner', page: 'runner.html' },
  { id: 'platform', page: 'platform.html' },
  { id: 'glide', page: 'glide.html' },
];

/** The page for a mode, or undefined if it isn't built yet. */
export const pageFor = (id) => PAGES.find((m) => m.id === id)?.page;
