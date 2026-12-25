// The how-to-play card: what to do in a game, for the device in hand. It opens
// by itself the first time each game is opened, and from any How to play button.
import { LEGEND_NAME } from './epic.js';
import { HOWTO, warning } from './howto-text.js';

const KEY = 'pharmageddon.howto.v1';
const isTouch = () => Boolean(globalThis.matchMedia?.('(pointer: coarse)').matches);
/** Which of the three screens in `fit` this is. */
const screenNow = () => (isTouch() ? (innerWidth > innerHeight ? 'sideways' : 'upright') : 'computer');

/** A caution for this device before a game opens, or ''. */
export const caution = (id) => warning(id, screenNow());

/** For title and pause screens, and the town. */
export const howToButton = (id, kind = 'go quiet') => HOWTO[id] ? `<button type="button" class="${kind}" data-howto="${id}">How to play</button>` : ''; // the last boss explains himself

/** The same caution as a yellow sticker, as HTML. */
export const sticker = (id) => { const why = caution(id); return why ? `<p class="caution"><b>Caution</b> ${why}</p>` : ''; };

// ---- Pictures of the controls ---------------------------------------------
const ARROWS = { up: 'M32 40V10m-9 9 9-9 9 9', down: 'M32 8v30m-9-9 9 9 9-9', sideways: 'M14 24h36M22 16l-8 8 8 8m20-16 8 8-8 8', swipe: 'M10 36 50 12m-13-1 13 1-5 12', drag: 'M12 30h38m-9-9 9 9-9 9', pull: 'M52 14 16 34m13 2-13-2 4-13' };
const finger = (move) => `<circle class="finger ${move}" cx="32" cy="24" r="10"/>`;
const touch = (move, arrow) => `<svg viewBox="0 0 64 48" aria-hidden="true">${arrow ? `<path d="${ARROWS[arrow]}"/>` : `<circle class="ripple ${move}" cx="32" cy="24" r="12"/>`}${finger(move)}</svg>`;
const mouse = (move, arrow, press = true) => `<svg viewBox="0 0 64 48" aria-hidden="true">${arrow ? `<path d="${ARROWS[arrow]}" class="faint"/>` : ''}<g class="mouse ${move}"><rect x="21" y="7" width="22" height="34" rx="11"/>${press ? '<path class="press" d="M32 7v14H21v-3A11 11 0 0 1 32 7z"/>' : ''}<path d="M32 7v14M21 21h22"/></g></svg>`;
const PICTURES = {
  tap: () => touch('tap'), hold: () => touch('hold'), lift: () => touch('lift'),
  up: () => touch('up', 'up'), down: () => touch('down', 'down'), sideways: () => touch('sideways', 'sideways'),
  swipe: () => touch('swipe', 'swipe'), drag: () => touch('drag', 'drag'), pull: () => touch('pull', 'pull'),
  ring: () => '<svg viewBox="0 0 64 48" aria-hidden="true"><circle class="dashed" cx="32" cy="24" r="11"/><circle class="closing" cx="32" cy="24" r="11"/></svg>',
  pad: () => '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="4" y="10" width="56" height="28" rx="6"/><path d="M32 10v28"/><path class="solid" d="M22 17v14l-9-7zM42 17v14l9-7z"/></svg>',
  click: () => mouse('tap'), 'm-hold': () => mouse('hold'), 'm-swipe': () => mouse('swipe', 'swipe'), 'm-flick': () => mouse('swipe', 'swipe', false), 'm-drag': () => mouse('drag', 'drag'), 'm-pull': () => mouse('pull', 'pull'),
};
export const pictured = (name) => name.startsWith('keys ') || Object.hasOwn(PICTURES, name);
const picture = (name) => (name.startsWith('keys ') ? `<span class="keys">${name.slice(5).split(' ').map((k) => (k === '–' ? 'to' : `<kbd>${k}</kbd>`)).join('')}</span>` : PICTURES[name]());

// ---- The card ---------------------------------------------------------------
let card = null, close = null;
const controls = (rows) => rows.map(([name, text]) => `<li>${picture(name)}<span>${text}</span></li>`).join('');

/** Open the card for a game. */
export function openHowTo(id) {
  if (card) return;
  const how = HOWTO[id], here = isTouch() ? 'touch' : 'mouse';
  card = document.createElement('dialog');
  card.className = 'howto';
  card.setAttribute('aria-labelledby', 'howto-title');
  card.innerHTML = `<div class="leaflet">
    <header><h2 id="howto-title">How to play</h2><button type="button" class="shut" aria-label="Close">×</button></header>
    ${sticker(id)}
    <p class="goal">${how.goal}</p>
    <div class="columns"><section><div class="shot"><img src="assets/howto/${id}.webp" width="640" height="480" alt="">${how.spots.map(([x, y], i) => `<i style="left:${x}%;top:${y}%">${i + 1}</i>`).join('')}</div>
    <ol>${how.spots.map(([, , text]) => `<li>${text}</li>`).join('')}</ol></section>
    <section><div class="devices" role="group" aria-label="Controls for">
      <button type="button" data-device="touch">Phone or tablet</button><button type="button" data-device="mouse">Computer</button>
    </div>
    <ul></ul></section></div>
    <div class="columns"><p class="lose"><b>How it ends</b> ${how.lose}</p>
    <p class="tip"><b>Worth knowing</b> ${how.tip}</p></div>
    <footer><button type="button" class="got">Got it</button></footer>
  </div>`;
  const pick = (device) => {
    card.querySelector('ul').innerHTML = controls([...how[device], [device === 'touch' ? 'tap' : 'keys U', `<b>${LEGEND_NAME}</b>, once a game, when the flask is full. Cures in any game fill it. ${how.dose}`]]);
    for (const b of card.querySelectorAll('[data-device]')) b.setAttribute('aria-pressed', b.dataset.device === device);
  };
  pick(here);
  const back = document.activeElement;
  close = () => { const c = card; card = close = null; c.close(); c.remove(); back?.focus?.({ preventScroll: true }); };
  card.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.device) pick(b.dataset.device);
    else if (b || e.target === card) close();
  });
  card.addEventListener('cancel', (e) => { e.preventDefault(); close?.(); }); // Android's back button
  document.body.append(card);
  card.showModal();
  card.querySelector('.got').focus({ preventScroll: true });
  card.scrollTop = 0;
}

/** Call once when a game's page is ready. Opens the card on a first visit. */
export function firstTime(id) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* unreadable: show it again */ }
  if (seen[id]) return;
  openHowTo(id);
  try { localStorage.setItem(KEY, JSON.stringify({ ...seen, [id]: 1 })); } catch { /* blocked: it shows next time too */ }
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-howto]'); if (b) openHowTo(b.dataset.howto); });
  // The game underneath mustn't hear keys meant for the card.
  addEventListener('keydown', (e) => {
    if (!card) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, true);
}
