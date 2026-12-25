// Plays a story scene over whatever is on the page: a backdrop, people sliding
// in like manga panels, big lettering, and one line at a time. Tap to go on,
// Skip to leave at once.
import { feel } from '../shared/epic.js';
import { sound } from '../shared/sound.js';
import { backdrop, portrait, CARDS } from './cast.js';

const LETTER = 18; // ms a letter
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
/** [who, text] or [who, pose, text], tidied up. */
export const readLine = (b) => (b.length === 2 ? { who: b[0], pose: 0, text: b[1] } : { who: b[0], pose: b[1], text: b[2] });

/** The beats with their conditions settled, so nothing is asked twice. */
export function settle(beats, holds) {
  return beats.flatMap((b) => (b.when ? (holds(b.when) ? settle(b.beats, holds) : []) : [b]));
}

let playing = null;
export const scenePlaying = () => Boolean(playing);

/** Play a scene. Resolves with 'end', or 'skip' if the player left early.
 *  `holds` tests a condition, `choose` keeps an answer, `faces` is the town's
 *  sheet of faces with their `spots`, and `music` is called with each new tune. */
export function playScene(beats, { cast, stage = 1, heading = null, holds = () => false, choose = () => {}, answers = {}, faces = null, spots = {}, music = () => {} }) {
  playing?.finish('skip');
  const queue = settle(beats, holds), total = queue.length;
  const el = document.createElement('section');
  el.id = 'scene';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', heading ? heading.title : 'Story');
  el.innerHTML = `<div class="backs"></div><canvas class="lines"></canvas>
    <div class="who hero" hidden><i></i></div><div class="who other" hidden><i></i></div>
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
  function show(id, pose) {
    const side = id === 'hero' ? 'hero' : 'other', at = people[side], i = at.firstElementChild;
    if (!id) return; // the narrator leaves everyone where they are
    for (const p of Object.values(people)) p.classList.toggle('quiet', p !== at);
    const card = CARDS.includes(id), p = !card && portrait(id, stage), key = `${id}`;
    if (id === 'mum') { at.className = 'who other phone'; i.style.cssText = ''; } else if (card && faces) {
      // The town's little faces, enlarged with hard edges, on a staff card.
      const [x, y, w] = spots[id], sheet = Math.max(...Object.values(spots).map(([a, , b]) => a + b)) + 1, high = sheet * (faces.height / faces.width);
      at.className = 'who other badge';
      i.style.cssText = `background-image:url("${faces.src}");background-size:${(sheet / w) * 100}% ${(high / w) * 100}%;background-position:${(x / (sheet - w)) * 100}% ${(y / (high - w)) * 100}%`;
    } else if (p?.photo) {
      at.className = 'who other badge photo';
      i.style.cssText = `background:url("${p.url}") center / cover`;
    } else if (p) {
      const cell = p.poses[pose] ?? 0;
      at.className = `who ${side}${p.small ? ' small' : ''}${pose === 1 ? ' loud' : ''}`;
      i.style.cssText = `background-image:url("${p.url}");aspect-ratio:${p.w}/${p.h};background-size:${p.cells * 100}% 100%;background-position:${p.cells > 1 ? (cell / (p.cells - 1)) * 100 : 50}% 50%;${p.flip ? 'scale:-1 1;' : ''}`;
    } else { at.hidden = true; return; }
    if (at.hidden || at.dataset.id !== key) { at.hidden = false; at.dataset.id = key; at.style.animation = 'none'; void at.offsetWidth; at.style.animation = ''; }
    if (pose === 1) { rush = 1; run(); }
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
    clearInterval(timer);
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
    show(l.who, l.pose);
    timer = setInterval(type, LETTER);
    type();
  }
  function type() {
    shown = Math.min(line.text.length, shown + 1);
    text.firstChild.textContent = line.text.slice(0, shown);
    text.lastChild.textContent = line.text.slice(shown);
    if (line.who && shown % 4 === 1 && shown < line.text.length) sound.play('pop', { hero: -9, repeat: 8, founder: -14, ibis: -5 }[line.who] ?? 0);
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
    clearInterval(timer); cancelAnimationFrame(raf);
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
  for (const b of queue) { const id = Array.isArray(b) ? readLine(b).who : null, src = b.bg ? backdrop(b.bg, innerHeight > innerWidth) : id ? portrait(id, stage)?.url : null; if (src) new Image().src = src; }
  if (queue[0]?.bg) goTo(queue[0].bg);
  if (heading) { say.hidden = true; letter(heading.title, heading.sub, heading.paper); ready = true; sound.play('epic-heavy'); } else next();
  return after;
}
