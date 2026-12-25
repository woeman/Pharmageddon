// Plays a story scene over whatever is on the page: a backdrop, people sliding
// in like manga panels, big lettering, and one line at a time. Tap to go on,
// Skip to leave at once.
import { feel } from '../shared/epic.js';
import { GESTURES, isGesture } from '../shared/gesture.js';
import { sound } from '../shared/sound.js';
import { paintAhead } from '../shared/style.js';
import { voice } from '../shared/voice.js';
import { backdrop } from './cast.js';
import { pictureFor, pose } from './figure.js';

const LETTER = 18; // ms a letter
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** [who, text] or [who, gesture, text], tidied up. `pose` is 1 for loud, 2 for sorry and 0 for the rest. */
export function readLine(b) {
  const gesture = b.length > 2 && isGesture(b[1]) ? b[1] : 'calm', { loud, soft } = GESTURES[gesture];
  return { who: b[0], gesture, pose: loud ? 1 : soft ? 2 : 0, text: b.at(-1) };
}

/** The beats with their conditions settled, so nothing is asked twice. */
export function settle(beats, holds) {
  return beats.flatMap((b) => (b.when ? (holds(b.when) ? settle(b.beats, holds) : []) : [b]));
}

let playing = null;
export const scenePlaying = () => Boolean(playing);

/** Every gesture someone makes in some beats, whichever way they go. */
export const gesturesOf = (beats, who) => beats.flatMap((b) => (Array.isArray(b) ? (b[0] === who ? [readLine(b).gesture] : []) : gesturesOf([...(b.beats ?? []), ...(b.options ?? []).flatMap((o) => o[2])], who)));

/** Play a scene. Resolves with 'end', or 'skip' if the player left early.
 *  `holds` tests a condition, `choose` keeps an answer, `own`
 *  is the player's version of the hero, and `music` is called with each new tune. */
export function playScene(beats, { cast, stage = 1, heading = null, holds = () => false, choose = () => {}, answers = {}, own = null, music = () => {} }) {
  playing?.finish('skip');
  const queue = settle(beats, holds), total = queue.length;
  const el = document.createElement('section');
  el.id = 'scene';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', heading ? heading.title : 'Story');
  el.innerHTML = `<div class="backs"></div><canvas class="lines"></canvas>
    <div class="who hero" hidden><i></i><span class="mark"></span></div><div class="who other" hidden><i></i><span class="mark"></span></div>
    <div class="big" hidden></div>
    <div class="say"><b></b><p aria-live="polite"></p><div class="answers"></div><span class="more" aria-hidden="true"></span></div>
    <button type="button" class="skip">Skip</button><div class="far"><i></i></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s);
  const backs = $('.backs'), say = $('.say'), name = $('.say b'), text = $('.say p'), ask = $('.answers'), big = $('.big');
  const people = { hero: $('.who.hero'), other: $('.who.other') };
  let line = null, shown = 0, timer = 0, ready = false, place = null, done, since = performance.now(), rush = 0, raf = 0;
  const after = new Promise((r) => { done = r; });
  const before = document.activeElement;

  // ---- The picture ----------------------------------------------------------
  function goTo(id) {
    if (id === place) return;
    place = id;
    const i = document.createElement('i');
    i.className = `back at-${id}`;
    i.style.backgroundImage = `url("${backdrop(id, innerHeight > innerWidth)}")`;
    backs.append(i);
    while (backs.childElementCount > 2) backs.firstElementChild.remove();
    for (const p of Object.values(people)) p.hidden = true;
  }
  function show(id, gesture) {
    if (!id) return; // the narrator leaves everyone where they are
    const side = id === 'hero' ? 'hero' : 'other', at = people[side], { loud } = GESTURES[gesture];
    for (const p of Object.values(people)) p.classList.toggle('quiet', p !== at);
    if (id === 'mum') { at.className = 'who other phone'; at.firstElementChild.style.cssText = ''; at.lastElementChild.innerHTML = ''; } else {
      // The hero looks to the right, and everyone else back at him.
      const p = pose(at, id, stage, gesture, side === 'hero' ? 1 : -1, own);
      if (!p) { at.hidden = true; return; }
      at.className = `who ${side}${p.small ? ' small' : p.w < 300 ? ' slim' : ''}${loud ? ' loud' : ''}`;
    }
    if (at.hidden || at.dataset.id !== id) { at.hidden = false; at.dataset.id = id; at.style.animation = 'none'; void at.offsetWidth; at.style.animation = ''; }
    if (loud) { rush = 1; run(); }
  }

  // ---- Speed lines ----------------------------------------------------------
  const canvas = $('.lines'), c = canvas.getContext('2d');
  function run() { if (!raf && !feel.calm) raf = requestAnimationFrame(draw); }
  function draw() {
    raf = 0;
    const w = canvas.width = Math.ceil(innerWidth / 2), h = canvas.height = Math.ceil(innerHeight / 2);
    if (rush <= 0) return;
    // Wedges from the edges towards the middle, redrawn a few times a second like a flick book.
    const step = Math.floor(performance.now() / 70);
    c.globalAlpha = Math.min(1, rush * 1.4) * 0.5; c.fillStyle = '#fff8ea';
    for (let n = 0; n < 46; n++) {
      const a = (n + ((n * 7919 + step * 31) % 17) / 17) / 46 * Math.PI * 2, r = Math.hypot(w, h) / 2, near = r * (0.62 + ((n * 104729 + step * 13) % 29) / 90), wide = 0.008 + ((n * 31 + step) % 7) / 420;
      c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * near, h * 0.42 + Math.sin(a) * near);
      c.lineTo(w / 2 + Math.cos(a - wide) * r * 1.5, h * 0.42 + Math.sin(a - wide) * r * 1.5); c.lineTo(w / 2 + Math.cos(a + wide) * r * 1.5, h * 0.42 + Math.sin(a + wide) * r * 1.5); c.fill();
    }
    rush -= 0.022;
    raf = requestAnimationFrame(draw);
  }

  // ---- Going through the beats ------------------------------------------------
  function letter(title, sub, paper) {
    big.innerHTML = `${sub ? `<small>${esc(sub)}</small>` : ''}<strong>${esc(title)}</strong>${paper ? `<q>${esc(paper)}</q>` : ''}`;
    big.hidden = false;
    big.style.animation = 'none'; void big.offsetWidth; big.style.animation = '';
  }
  function next() {
    clearInterval(timer); voice.stop();
    ready = false; since = performance.now();
    big.hidden = true;
    ask.replaceChildren();
    if (!queue.length) { finish('end'); return; }
    const b = queue.shift();
    $('.far i').style.width = `${(1 - queue.length / total) * 100}%`;
    if (Array.isArray(b)) { speak(readLine(b)); return; }
    if (b.bg) goTo(b.bg);
    if (b.music) music(b.music);
    if (b.sfx) sound.play(b.sfx);
    if (b.fx === 'speed') { rush = 1.2; run(); }
    if (b.fx === 'shake' && !feel.calm) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    if (b.splash) { say.hidden = true; for (const p of Object.values(people)) p.hidden = true; letter(b.splash, b.sub); ready = true; return; }
    if (b.ask) { speak({ who: '', pose: 0, text: b.text, ask: b }); return; }
    next();
  }
  function speak(l) {
    line = l; shown = feel.calm ? l.text.length : 0;
    say.hidden = false;
    say.classList.toggle('told', !l.who);
    say.classList.toggle('mine', l.who === 'hero');
    say.classList.toggle('loud', l.pose === 1);
    name.textContent = l.who ? cast[l.who] ?? '' : '';
    name.hidden = !l.who;
    // The whole line is there from the start, unseen, so the box never jumps.
    text.innerHTML = '<span></span><span class="rest"></span>';
    if (l.who) voice.say(l.who, l.text, { loud: l.pose === 1 });
    show(l.who, l.gesture ?? 'calm');
    timer = setInterval(type, LETTER);
    type();
  }
  function type() {
    shown = Math.min(line.text.length, shown + 1);
    text.firstChild.textContent = line.text.slice(0, shown);
    text.lastChild.textContent = line.text.slice(shown);
    if (shown === line.text.length) spoken();
  }
  function spoken() {
    clearInterval(timer);
    shown = line.text.length;
    text.firstChild.textContent = line.text; text.lastChild.textContent = '';
    if (!line.ask) { ready = true; return; }
    if (ask.childElementCount) return;
    for (const [label, value, reply] of line.ask.options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (answers[line.ask.ask] === value) b.className = 'before';
      b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() - since < 300) return; choose(line.ask.ask, value); queue.unshift(...reply); next(); });
      ask.append(b);
    }
    ask.firstElementChild.focus({ preventScroll: true });
  }
  function tap() {
    if (performance.now() - since < 120) return; // one tap, one line
    if (ready) next(); else if (line && shown < line.text.length) spoken();
  }
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { finish('skip'); return; }
    if (e.key === 'Tab' || e.target instanceof HTMLButtonElement) return;
    if (['Space', 'Enter', 'KeyE', 'ArrowRight'].includes(e.code)) { e.preventDefault(); if (!e.repeat) tap(); }
  }
  function finish(how) {
    if (!playing) return;
    playing = null;
    clearInterval(timer); voice.stop(); cancelAnimationFrame(raf);
    removeEventListener('keydown', key, true);
    music(null);
    el.classList.add('out');
    setTimeout(() => el.remove(), feel.calm ? 0 : 260);
    before?.focus?.({ preventScroll: true });
    done(how);
  }
  el.addEventListener('click', () => { sound.unlock(); tap(); });
  $('.skip').addEventListener('click', (e) => { e.stopPropagation(); finish('skip'); });
  addEventListener('keydown', key, true);
  playing = { finish };

  // Fetch the pictures ahead of time, so nobody pops in late.
  const wanted = (list) => list.flatMap((b) => (Array.isArray(b) ? [pictureFor(b[0], stage, readLine(b).gesture)?.url] : [b.bg && backdrop(b.bg, innerHeight > innerWidth), ...wanted((b.options ?? []).flatMap((o) => o[2]))])).filter(Boolean);
  const pictures = [...new Set(wanted(queue))];
  paintAhead(pictures);
  const early = pictures.map((src) => { const i = new Image(); i.src = src; i.decode?.().catch(() => {}); return i; });
  after.then(() => { early.length = 0; });
  if (queue[0]?.bg) goTo(queue[0].bg);
  if (heading) { say.hidden = true; letter(heading.title, heading.sub, heading.paper); ready = true; sound.play('epic-heavy'); } else next();
  return after;
}
