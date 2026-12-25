// The staff room's part of the town: a button that counts today's scripts, and
// a line of news when a walk earns something. The rules are in shared/collection.js.
import { headlines, settle, tally } from '../shared/collection.js';

export const STAFF_ROOM = 'collection.html';

export function createCollection({ storage, button, news, sound }) {
  let timer = 0;
  function count() {
    const [done, all] = tally(storage);
    button.textContent = `Today ${done}/${all}`;
    button.setAttribute('aria-label', `Staff room. ${done} of ${all} of today's scripts filled.`);
    button.classList.toggle('gold', done === all);
  }
  return {
    /** Hand over anything earned since last time, and say so. */
    check() {
      const lines = headlines(settle(storage));
      count();
      if (!lines.length) return;
      news.replaceChildren(...lines.map((l) => Object.assign(document.createElement('span'), { textContent: l })));
      news.hidden = false;
      sound.play('sting-cured');
      clearTimeout(timer);
      timer = setTimeout(() => { news.hidden = true; }, 7000);
    },
  };
}
