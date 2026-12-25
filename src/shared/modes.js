// Which page each playable mode lives on, until the town hub joins them up.
export const PAGES = [
  { id: 'siege', page: './' },
  { id: 'fling', page: 'fling.html' },
  { id: 'swipe', page: 'swipe.html' },
  { id: 'battle', page: 'battle.html' },
  { id: 'garden', page: 'garden.html' },
];

/** Buttons to every other mode, as HTML for a title screen. */
export function modeLinks(world, current) {
  return `<nav class="modes" aria-label="Other games">${PAGES.filter((m) => m.id !== current)
    .map((m) => `<a class="go quiet" href="${m.page}">${world.mode(m.id).name}</a>`).join('')}</nav>`;
}
