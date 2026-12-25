// Which page each playable mode lives on, until the town hub joins them up.
export const PAGES = [
  { id: 'siege', page: './' },
  { id: 'fling', page: 'fling.html' },
];

/** Links to every other mode, as HTML for a title screen. */
export function modeLinks(world, current) {
  return `<p class="modes">Also open: ${PAGES.filter((m) => m.id !== current)
    .map((m) => `<a href="${m.page}">${world.mode(m.id).name}</a>`).join(', ')}</p>`;
}
