// Plays one game for one stretch of the show, inside the page of that game.
// guard.js loads this. The game itself is untouched: a file in legs/ plays it.
//
// A leg is `export default async (watch) => { ... }`. It starts a level, calls
// watch.ready() once there is something to see, plays, and returns at a good
// moment once watch.left() has run down. What it gets:
//
//   opts          whatever the programme (shows.js) says about this leg
//   left()        seconds left. Below 0, look for a good place to stop
//   rng           a random number from 0 to 1, the same ones for the same seed
//   each(fn)      fn(dt) just before every frame of the game. Returns a way to stop it
//   wait(s)       seconds of game time
//   until(f, s)   waits until f() is so, or s seconds. Says whether it was
//   hand          a finger people can see: to(x, y, s), tap(x, y, s), press(x, y), lift(), drag([[x, y], ...], s), hide().
//                 It sends real pointer events to whatever is there
//   key(k, s)     holds a key down for s seconds; keyDown(k) and keyUp(k) by themselves
//   $             document.querySelector
const asked = new URLSearchParams(location.search), time = window.watching;
const tell = (event, more = {}) => parent.postMessage({ app: 'dose', event, ...more }, self.origin === 'null' ? '*' : self.origin);
const $ = (s) => document.querySelector(s);

let seed = Number(asked.get('seed')) || (Math.random() * 1e9) | 0;
const rng = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const each = (fn) => { time.before.add(fn); return () => time.before.delete(fn); };
const until = (test, most = 30) => new Promise((done, fail) => {
  const end = time.now + most;
  const stop = each(() => { try { const yes = test(); if (yes || time.now >= end) { stop(); done(Boolean(yes)); } } catch (e) { stop(); fail(e); } });
});
const wait = (s) => { const end = time.now + s; return until(() => time.now >= end, s + 1); };

// ---- The hand ---------------------------------------------------------------------
const dot = Object.assign(document.createElement('div'), { id: 'watch-hand', innerHTML: '<i></i>' });
document.body.append(dot);
const at = { x: innerWidth * 0.5, y: innerHeight * 0.8, down: null };
const place = () => { dot.style.transform = `translate(${at.x}px,${at.y}px)`; };
const send = (type, el) => el?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at.x, clientY: at.y }));
const ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const hand = {
  /** Slides there, with a little bow in the way, as a hand does. */
  async to(x, y, s = 0.35) {
    dot.classList.add('on');
    const from = { x: at.x, y: at.y }, far = Math.hypot(x - from.x, y - from.y), bow = (rng() - 0.5) * far * 0.16, began = time.now;
    await until(() => {
      const k = Math.min(1, (time.now - began) / s), e = ease(k), b = Math.sin(e * Math.PI) * bow;
      at.x = from.x + (x - from.x) * e - ((y - from.y) / (far || 1)) * b; at.y = from.y + (y - from.y) * e + ((x - from.x) / (far || 1)) * b;
      place();
      if (at.down) send('pointermove', at.down);
      return k >= 1;
    }, s + 1);
  },
  press(x = at.x, y = at.y) { at.x = x; at.y = y; place(); dot.classList.add('on', 'down'); at.down = document.elementFromPoint(x, y) ?? document.body; send('pointerdown', at.down); },
  lift() { const el = at.down; at.down = null; dot.classList.remove('down'); if (el) { send('pointerup', el); if (document.elementFromPoint(at.x, at.y) === el) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, detail: 1 })); } },
  async tap(x, y, s = 0.25) { if (s) await hand.to(x, y, s); hand.press(x, y); dot.classList.remove('tap'); void dot.offsetWidth; dot.classList.add('tap'); await wait(0.05); hand.lift(); },
  async drag(points, s = 0.5) { const [first, ...rest] = points; await hand.to(...first, 0.25); hand.press(...first); for (const p of rest) await hand.to(...p, s / rest.length); hand.lift(); },
  hide() { dot.classList.remove('on'); },
};
const stroke = (type, k) => { const el = document.activeElement ?? document.body; el.dispatchEvent(new KeyboardEvent(type, { key: k, code: k === ' ' ? 'Space' : k.length === 1 ? `Key${k.toUpperCase()}` : k, bubbles: true, cancelable: true })); };
const keyDown = (k) => stroke('keydown', k), keyUp = (k) => stroke('keyup', k);
const key = async (k, s = 0.06) => { keyDown(k); await wait(s); keyUp(k); };

// ---- Running it ---------------------------------------------------------------------
addEventListener('message', ({ origin, data, source }) => {
  if (origin !== self.origin || source !== parent || data?.app !== 'dose') return;
  if (data.do === 'go') { go(); time.held = false; }
  if (data.do === 'hold') time.held = true;
  if (data.do === 'play') time.held = false;
});
let go, going = new Promise((done) => { go = done; });
let began = Infinity;
const secs = Number(asked.get('secs')) || 60;
try {
  const { default: play, loaded } = await import(`./legs/${asked.get('leg')}.js`);
  await until(() => !loaded || loaded(), 60);
  tell('loaded');
  if (parent !== window) { time.held = true; await going; }
  await play({
    opts: JSON.parse(asked.get('opts') || '{}'), rng, each, until, wait, hand, key, keyDown, keyUp, $,
    left: () => secs - (time.now - began), ready() { if (began === Infinity) { began = time.now; tell('ready'); document.documentElement.dataset.leg = 'on'; } },
  });
  document.documentElement.dataset.leg = 'over';
  tell('over');
} catch (error) {
  console.error('This leg stopped:', error);
  document.documentElement.dataset.leg = 'failed';
  tell('failed', { reason: String(error) });
}
