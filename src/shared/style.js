// Art styles for the whole game. By default the town and every game have a look
// of their own. A style from here goes over all of them at once, and stays on
// from page to page. The drawing is in styles/, fetched only when one is worn.
const KEY = 'pharmageddon.style';
/** In the order they are offered. `thumb` pictures are in assets/town/looks/. */
export const STYLES = [
  { id: 'hanji', name: 'Hanji Ink', blurb: 'Soft paint and a loose black brush on warm mulberry paper.', calm: true },
  { id: 'china', name: 'Blue Willow China', blurb: 'The good plates. Cobalt on glaze, medicine in teal.', calm: true },
  { id: 'engraving', name: 'Old Apothecary', blurb: 'Engraved and hand tinted, like a label on a brown bottle.', calm: false },
  { id: 'riso', name: 'Corner Store Riso', blurb: 'Three loud inks, printed slightly out of line.', calm: false },
];
export const styleFor = (id) => STYLES.find((s) => s.id === id) ?? null;

const page = globalThis.document, root = page?.documentElement;
let storage = null;
try { storage = globalThis.localStorage ?? null; } catch { /* blocked: this visit only */ }
let chosen = null;
try { chosen = styleFor(storage?.getItem(KEY))?.id ?? null; } catch { /* unreadable: no style */ }

let able = null;
/** Styles are drawn on the graphics chip, which very old devices can't do. */
export function canStyle() {
  if (able === null) { const gl = page?.createElement('canvas').getContext('webgl2'); able = Boolean(gl); gl?.getExtension('WEBGL_lose_context')?.loseContext(); }
  return able;
}

let on = null, turn = 0;
/** The style over the whole game, or null when each game has its own look. */
export const styleNow = () => chosen;

async function put(id) {
  const mine = ++turn;
  const [{ wear }, { default: style }, { feel }] = id ? await Promise.all([import('./styles/wear.js'), import(`./styles/${id}.js`), import('./epic.js')]) : [{}, {}, {}];
  if (mine !== turn) return; // another was picked while this one was coming
  on?.stop();
  on = id ? wear(style, { calm: () => feel.calm }) : null;
  await on?.ready;
}
/** Wear a style everywhere, or null to give each game its own look back. */
export async function setStyle(id) {
  await put(id); // if it can't be fetched, nothing changes
  chosen = id;
  try { if (id) storage?.setItem(KEY, id); else storage?.removeItem(KEY); } catch { /* this visit only */ }
  for (const b of page.querySelectorAll('[data-style-open]')) b.textContent = styleLabel();
}
/** Paint some pictures before they are needed, so they don't arrive late. */
export const paintAhead = (addresses) => on?.ahead(addresses) ?? wearing?.then(() => on?.ahead(addresses));

/** A canvas in the style that is on, or just as it is. For the player's own hero. */
export const inStyle = (canvas) => on?.canvas(canvas) ?? canvas;

export const styleLabel = () => `Art style: ${styleFor(chosen)?.name ?? 'Original'}`;
/** Opens the picker. For title and pause screens. */
export const styleButton = (kind = 'go quiet') => `<button type="button" class="${kind}" data-style-open>${styleLabel()}</button>`;

/** One style in a picker, as HTML. */
export const styleCard = (s, picked, thumb = `assets/town/looks/${s.id}.webp`) => `<img src="${thumb}" alt="" width="480" height="300"><b>${s.name}</b><em>${picked ? 'On now' : s.calm ? 'Calm' : 'Epic'}</em><span>${s.blurb}</span>`;

// ---- The picker, for the games. The town has its own. ----------------------
let card = null;
export function openStyles() {
  if (card) return;
  const id = location.pathname.split('/').pop().replace('.html', '');
  const own = { id: '', name: 'Original', blurb: 'Every game in the look it was drawn in.', calm: false }, back = page.activeElement;
  if (!page.querySelector('link[data-styles]')) { const link = page.createElement('link'); link.rel = 'stylesheet'; link.href = new URL('./style.css', import.meta.url).href; link.dataset.styles = ''; page.head.append(link); }
  card = page.createElement('dialog');
  card.className = 'styles';
  card.setAttribute('aria-labelledby', 'styles-title');
  const thumb = `assets/howto/${{ league: 'autochess' }[id] ?? id}.webp`;
  card.innerHTML = `<header><h2 id="styles-title">Art style</h2><button type="button" class="shut" aria-label="Close">×</button></header>
    <p role="status">${canStyle() ? 'Goes over the town and every game. Swap whenever you like.' : 'This device is too old to draw the other styles.'}</p>
    <div class="all">${[own, ...STYLES].map((s) => `<button type="button" data-wear="${s.id}" aria-pressed="${s.id === (chosen ?? '')}" ${canStyle() || !s.id ? '' : 'disabled'}>${styleCard(s, s.id === (chosen ?? ''), s.id ? undefined : thumb)}</button>`).join('')}</div>`;
  const close = () => { const c = card; card = null; c.close(); c.remove(); back?.focus?.({ preventScroll: true }); };
  card.addEventListener('click', async (e) => {
    const b = e.target.closest('button'), news = card.querySelector('p');
    if (!b) { if (e.target === card) close(); return; }
    if (b.className === 'shut' || b.dataset.wear === (chosen ?? '')) { close(); return; }
    if (card.classList.contains('busy')) return;
    card.classList.add('busy');
    b.querySelector('em').textContent = 'Painting…';
    try { await setStyle(b.dataset.wear || null); if (card) close(); } catch {
      if (!card) return;
      card.classList.remove('busy');
      b.querySelector('em').textContent = 'Not saved yet';
      news.textContent = 'That style has to download once before it can be used. Try again when you\'re online.';
    }
  });
  card.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); // Escape, and Android's back button
  card.addEventListener('keydown', (e) => { e.stopPropagation(); });
  page.body.append(card);
  card.showModal();
}

// ---- Starting up ------------------------------------------------------------
let wearing = null;
if (page) {
  page.addEventListener('click', (e) => { if (e.target.closest?.('[data-style-open]')) openStyles(); });
  if (chosen && canStyle()) {
    // Keep the page dark until it is dressed, so the old look doesn't flash past.
    root.style.background = '#1c1a1e';
    page.body.style.opacity = 0;
    const show = () => { page.body.style.opacity = ''; root.style.background = ''; };
    const patience = setTimeout(show, 5000);
    wearing = put(chosen).catch(() => {}).then(() => { clearTimeout(patience); show(); });
  }
}
