import { jobRate } from './economy.js';
import { howToButton, sticker } from './howto.js';
import { PAGES, pageFor } from './pages.js';
import { endNews } from './collection.js';

export { PAGES, pageFor };
export const TOWN = './';

/** The way back to town, as HTML for any screen. */
export const townLink = () => `<nav class="modes"><a class="go quiet" href="${TOWN}">Back to town</a></nav>`;

let storage = null;
try { storage = globalThis.localStorage ?? null; } catch { /* blocked: nothing is kept */ }

/** For a mode's end screen: what the job is worth to the three pharmacies, and
 *  any prizes. Call it after the go is banked. */
export const payLine = (business, id) => `<p>This job brings the three pharmacies $${jobRate(business.best(id), id)} an hour. Empty the till in town.</p>${endNews(storage)}`;

/** How to play, and the way out of a mode, as HTML for its title screen. */
export const modeLinks = (id) => `${sticker(id)}${howToButton(id)}${townLink()}`;
