import { jobRate } from './economy.js';
import { howToButton, sticker } from './howto.js';

// Which page each playable mode lives on. The town opens them, so adding a
// mode here is all it takes to open its door on the map.
export const TOWN = './';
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

/** The way back to town, as HTML for any screen. */
export const townLink = () => `<nav class="modes"><a class="go quiet" href="${TOWN}">Back to town</a></nav>`;

/** For a mode's end screen: what the job is worth to the three pharmacies. */
export const payLine = (business, id) => `<p>This job brings the three pharmacies $${jobRate(business.best(id), id)} an hour. Empty the till in town.</p>`;

/** How to play, and the way out of a mode, as HTML for its title screen. */
export const modeLinks = (id) => `${sticker(id)}${howToButton(id)}${townLink()}`;
