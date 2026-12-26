// Watch me play: runs a programme from shows.js, one game after another.
//
//   watch.html?style=<id>   one of SHOWS, or any one of them without it      &tv=1       inside the TV channel, so no way out of it
//   &chapter=<n>            starts at a leg, counting from 1                 &only=1     and stops after it
//   &fast=<n>               n small turns for every real frame, for tests    &seed=<n>   the same play every time
//
// Each leg is the game's own page in a frame (guard.js and leg.js), so leaving a game frees everything
// it used. The next one loads behind the one on screen. Every page of the game sends ?watch=1 here.
import { NAMES, PICKS, SHOWS } from './shows.js';

const HOME = 'https://woeman.github.io', friends = [...new Set([HOME, location.origin])];
const asked = new URLSearchParams(location.search), tv = asked.has('tv'), fast = Number(asked.get('fast')) || 0;
const $ = (id) => document.getElementById(id), stage = $('stage'), cloth = $('cloth'), card = $('card'), title = $('name');
const style = SHOWS[asked.get('style')] ? asked.get('style') : PICKS[Math.floor(Math.random() * PICKS.length)];
const from = Math.max(0, (Number(asked.get('chapter')) || 1) - 1), legs = SHOWS[style].slice(from, asked.has('only') ? from + 1 : undefined);

function tell(event, more = {}) {
  if (parent !== window) for (const origin of friends) try { parent.postMessage({ app: 'watch', event, ...more }, origin); } catch { /* not a page that is listening */ }
}

// ---- Time, which stops when the channel pauses ----------------------------------
let playing = true, now = 0;
const waiting = new Set();
let before = performance.now();
setInterval(() => {
  const t = performance.now(), dt = Math.min(1, (t - before) / 1000);
  before = t;
  if (playing && !document.hidden) now += dt;
  for (const w of [...waiting]) if (w.test() || now >= w.end) { waiting.delete(w); w.done(w.test()); }
}, 50);
const until = (test, most) => new Promise((done) => { waiting.add({ test, end: now + most, done }); });
const wait = (s) => until(() => false, s);

// ---- The frames -------------------------------------------------------------------
const frames = new Map(); // window -> what is known about it
addEventListener('message', ({ data, origin, source }) => {
  const f = frames.get(source);
  if (f && origin === location.origin && data?.app === 'dose') {
    if (data.event === 'touch') { if (!tv) leave(f.leg.page); } else f[data.event] = data.reason ?? true;
    return;
  }
  if (!friends.includes(origin) || source !== parent || data?.app !== 'watch' || !['play', 'pause'].includes(data.do)) return;
  playing = data.do === 'play';
  for (const [win, f] of frames) if (f.gone) win.postMessage({ app: 'dose', do: playing ? 'play' : 'hold' }, location.origin);
});
/** Back to the game itself, at whatever is on. */
function leave(page) { location.replace(page); }
if (!tv) for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => leave(legs[0].page));

function load(leg, i) {
  const q = new URLSearchParams({ watch: 1, debug: 1, leg: leg.leg, secs: leg.secs, opts: JSON.stringify(leg.opts ?? {}) });
  for (const key of ['art', 'look']) if (leg[key]) q.set(key, leg[key]);
  if (asked.has('dpr')) q.set('dpr', asked.get('dpr'));
  if (fast) q.set('fast', fast);
  const seed = asked.get('seed') ?? leg.seed;
  if (seed) q.set('seed', seed);
  const el = Object.assign(document.createElement('iframe'), { src: `${leg.page}?${q}`, title: leg.name ?? leg.leg, tabIndex: -1 });
  stage.append(el);
  const f = { el, leg, i };
  frames.set(el.contentWindow, f);
  return f;
}
function drop(f) { frames.delete(f.el.contentWindow); f.el.src = 'about:blank'; f.el.remove(); }

let naming = 0;
function call(name) {
  const mine = ++naming;
  title.textContent = name;
  title.classList.add('on');
  wait(3.4).then(() => { if (mine === naming) title.classList.remove('on'); });
}
const PICTURES = { league: 'autochess' };
function glimpse(leg) {
  const id = PICTURES[leg.leg] ?? leg.leg;
  card.classList.remove('on');
  if (id === 'finale') return;
  card.src = leg.art || leg.look || id === 'town' ? `assets/town/looks/${leg.look ?? leg.art ?? 'pixel'}.webp` : `assets/howto/${id}.webp`;
  void card.offsetWidth;
  card.classList.add('on');
}

// ---- The programme ------------------------------------------------------------------
async function run() {
  document.body.dataset.style = style;
  glimpse(legs[0]);
  let next = load(legs[0], 0), shown = 0;
  for (let i = 0; i < legs.length; i++) {
    const f = next, { leg } = f;
    next = null;
    // A slow connection gets time. A game that can't run is left out.
    if (await until(() => f.loaded || f.failed, 60) && !f.failed) {
      f.gone = true;
      f.el.contentWindow.postMessage({ app: 'dose', do: 'go' }, location.origin);
      await until(() => f.ready || f.failed, 25);
    }
    if (!f.ready) { console.warn(`${leg.leg} did not start`, f.failed ?? ''); drop(f); if (i + 1 < legs.length) next = load(legs[i + 1], i + 1); continue; }
    f.el.classList.add('on');
    if (!playing) f.el.contentWindow.postMessage({ app: 'dose', do: 'hold' }, location.origin);
    if (!shown++) tell('ready', { game: 'pharmageddon', style, seconds: legs.reduce((sum, l) => sum + l.secs + 3, 0) });
    document.body.dataset.chapter = String(from + i + 1);
    tell('chapter', { title: leg.name ?? NAMES[leg.leg] });
    if (leg.name && legs[i - 1]?.name !== leg.name) call(leg.name);
    cloth.classList.add('up');
    const speed = fast ? 6 : 1;
    await until(() => f.over || f.failed, Math.max(1, (leg.secs - 14) / speed));
    if (legs[i + 1]) next = load(legs[i + 1], i + 1);
    await until(() => f.over || f.failed, leg.secs * (fast ? 5 : 0.7) + 60);
    if (!f.over) console.warn(`${leg.leg} ran over`, f.failed ?? '');
    if (i + 1 === legs.length) break; // the last picture stays
    glimpse(legs[i + 1]);
    title.classList.remove('on');
    cloth.classList.remove('up');
    await wait(0.65);
    f.el.classList.remove('on');
    drop(f);
  }
  document.body.dataset.chapter = 'done';
  if (shown) tell('ended'); else tell('failed', { reason: 'None of the games would start.' });
}
run().catch((error) => { console.error(error); tell('failed', { reason: String(error) }); });
