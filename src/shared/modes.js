// Which page each playable mode lives on. The town opens them, so adding a
// mode here is all it takes to open its door on the map.
export const TOWN = './';
export const PAGES = [
  { id: 'siege', page: 'siege.html' },
  { id: 'fling', page: 'fling.html' },
  { id: 'swipe', page: 'swipe.html' },
];

/** The page for a mode, or undefined if it isn't built yet. */
export const pageFor = (id) => PAGES.find((m) => m.id === id)?.page;

/** The way back to town, as HTML for any screen. */
export const townLink = () => `<nav class="modes"><a class="go quiet" href="${TOWN}">Back to town</a></nav>`;

/** The way out of a mode, as HTML for its title screen. */
export const modeLinks = () => townLink();
