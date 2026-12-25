// Runs A Bridge Too Pharm in the page: input, screens and the frame loop.
import { openBusiness } from '../../shared/economy.js';
import { heroStage } from '../../shared/progress.js';
import { modeLinks, payLine, townLink } from '../../shared/modes.js';
import { firstTime, howToButton } from '../../shared/howto.js';
import { loadWorld } from '../../shared/world.js';
import { sound } from '../../shared/sound.js';
import { EPIC_SOUNDS, createLegend, feel, impact } from '../../shared/epic.js';
import { offerInstall } from '../../shared/install.js';
import { createSheet, step, marks, pay, legend as strike } from './sim.js';
import { SHEETS, MEET, CAST, SHED, RULES, variation } from './config.js';
import { LOOKS, createHero } from './hero.js';
import { drawFolk, drawBird, drawBoss } from './folk.js';
import { openProgress } from './progress.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel'), canvas = $('street'), pad = $('pad');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: play unsaved */ }

const business = openBusiness(storage), progress = openProgress(storage), world = await loadWorld();
const mode = world.mode('platform'), priya = world.interns.find((p) => p.name === 'Priya');
const any = (list) => list[Math.floor(Math.random() * list.length)];
const view = createView(canvas, { look: heroStage(storage), line: (t) => (t === 'priya' ? 'Was that my break?' : world.curedLine(t)), groan: () => any(world.lines.zombie) });
const called = (type) => ({ priya: 'Priya', ibis: 'Bin chicken', rubber: 'The rubber' })[type] ?? world.zombieName(type);

const CALM = 'platform-calm', FRANTIC = 'platform-frantic', GROANS = ['groan-1', 'groan-2', 'groan-3', 'groan-hungry'];
sound.names = ['platform-clang', 'platform-bubble', 'platform-stamp', 'platform-rub', 'platform-snore', 'blister', 'squawk', 'dose', 'cure', 'sale', 'buy', 'raid', ...GROANS, 'sting-cured', 'sting-wave-clear', 'sting-game-over', CALM, FRANTIC, ...EPIC_SOUNDS];

let game = null, index = 0, paused = false, live = false, tense = 0, over = 0, spare = 0, snoreAt = 0;
let row = 0; // cures since he last lost a clip
const legend = createLegend({
  id: 'platform', worth: 1 / 24, line: 'This bridge will hold.',
  image: () => new URL(`../../../assets/platform/poster-${heroStage(storage)}.webp`, import.meta.url),
  live: () => climbing() && !(game.turning > 0),
  strike: () => strike(game),
});
const planFor = (i) => ({ ...(SHEETS[i] ?? variation(i - SHEETS.length)), no: i + 1 });

// ---- Screens ----------------------------------------------------------------
let shownAt = 0;
function show(html, actions = {}, dim = true) {
  shownAt = performance.now();
  panel.className = dim ? 'dim' : '';
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => { sound.unlock(); run(); });
  panel.scrollTop = 0;
}
// A double tap shouldn't press whatever turns up where the last button was.
panel.addEventListener('click', (e) => { if (performance.now() - shownAt < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
function hide() { panel.innerHTML = ''; panel.className = ''; }
const soundLabel = () => (sound.muted ? 'Sound is off' : 'Sound is on');
function toggleSound() { sound.muted = !sound.muted; $('sound').textContent = soundLabel(); }
function indoors() { live = false; $('hud').hidden = pad.hidden = true; $('banner').classList.remove('on'); $('hint').classList.remove('on'); letGo(); }

function titleScreen() {
  indoors();
  const begun = Boolean(progress.sheet('s1'));
  show(`<div class="title look-${heroStage(storage)}"><div class="card">
    <h1>Pharmageddon</h1>
    <h2>${mode.name}</h2>
    <p>The night crew fell asleep on The Big Bridge, and it is still only a drawing. He will climb it anyway. One slam of the pestle rings the steel, and the steel does the rounds.</p>
    <button class="go" id="start">${begun ? 'Back up the bridge' : 'Start climbing'}</button>
    ${modeLinks('platform')}
  </div></div>`, { start: begun ? sheetsScreen : () => introScreen(0) }, false);
  offerInstall($('start').parentElement);
}

const MARKS = { everyone: 'Everybody cured', scripts: 'All three stray scripts', steady: 'Never needed the harness' };
const badges = (m) => `<span class="badges" role="img" aria-label="${Object.keys(MARKS).filter((k) => m?.[k]).length} of 3 stamps">${Object.keys(MARKS).map((k) => `<i class="${m?.[k] ? 'on' : ''}"></i>`).join('')}</span>`;

function sheetsScreen() {
  indoors();
  const done = SHEETS.every((n) => progress.sheet(n.id));
  show(`<div class="card">
    <h2>The drawings</h2>
    <p>Three stamps a sheet: cure everybody, find the three stray scripts, and never need the harness.</p>
    <div class="sheets">${SHEETS.map((n, i) => `<button class="sheet" id="sheet-${i}" ${progress.open(SHEETS, i) ? '' : 'disabled'}><em>${i + 1}</em><span>${n.title}<small>${n.place}</small></span>${badges(progress.sheet(n.id))}</button>`).join('')}
    <button class="sheet" id="extra" ${done ? '' : 'disabled'}><em>+</em><span>Variations<small>${progress.extra ? `Best: variation ${progress.extra}` : 'After sheet 10. The client keeps having ideas.'}</small></span></button></div>
    <button class="go" id="shed">Tool shed, $${business.cash} to spend</button>
    <button class="go quiet" id="home">Back to the title</button>
  </div>`, { ...Object.fromEntries(SHEETS.map((_, i) => [`sheet-${i}`, () => introScreen(i)])), extra: () => introScreen(SHEETS.length + progress.extra), shed: shedScreen, home: titleScreen });
}

function shedScreen() {
  const wares = Object.entries(SHED).map(([key, u]) => {
    const have = progress.gear[key] ?? 0, cost = u.cost[have], full = have >= u.cost.length;
    return `<button class="ware" id="buy-${key}" ${full || cost > business.cash ? 'disabled' : ''}><b>${u.name}</b><span>${u.blurb}</span><em>${full ? 'All bought' : `$${cost}`}${u.cost.length > 1 ? ` (${have}/${u.cost.length})` : ''}</em></button>`;
  }).join('');
  show(`<div class="card">
    <h2>The tool shed</h2>
    <p>The business has <span class="cash">$${business.cash}</span>. Whatever you buy here stays bought.</p>
    <div class="wares">${wares}</div>
    <button class="go" id="back">Back to the drawings</button>
  </div>`, { back: sheetsScreen, ...Object.fromEntries(Object.entries(SHED).map(([key, u]) => [`buy-${key}`, () => { if (business.spend(u.cost[progress.gear[key] ?? 0])) { progress.buy(key); sound.play('buy'); shedScreen(); } }])) });
}

/** Everyone worth introducing before a sheet. */
function castOf(plan) {
  const text = (plan.revisions ?? [plan.map]).flat().join(''), cast = [...new Set([...text].map((c) => CAST[c]?.type).filter(Boolean))];
  if (plan.boss) cast.unshift('draughtsman');
  if (text.includes('I')) cast.push('ibis');
  if (plan.rubbers) cast.push('rubber');
  return cast.filter((t) => MEET[t]);
}
function portrait(id, type, cured = false) {
  const c = $(id); if (!c) return;
  const g = c.getContext('2d'); c.width = 252; c.height = 312; g.translate(116, 262);
  if (type === 'draughtsman') { g.scale(74, 74); g.translate(-0.2, 0.1); drawBoss(g, { doses: 3, hurt: 0 }, 1); return; }
  if (type === 'ibis') { g.scale(118, 118); g.translate(0, -1.1); drawBird(g, { load: 0, home: 1 }, 1.2); return; }
  if (type === 'rubber') { g.translate(10, -110); g.rotate(-0.15); g.lineWidth = 6; g.strokeStyle = '#0a1033'; g.fillStyle = '#ff9fb8'; g.beginPath(); g.roundRect(-92, -20, 184, 80, 18); g.fill(); g.stroke(); g.fillStyle = '#f4f8ff'; g.fillRect(-88, -76, 176, 84); g.strokeRect(-88, -76, 176, 84); return; }
  g.scale(158, 158); drawFolk(g, { type, state: cured ? 'cured' : type === 'sleepwalker' || type === 'jogger' ? 'pacing' : 'asleep', id: 0, t: 1.2, doses: 2, cured }, cured ? 0.4 : 1);
}
function introScreen(i) {
  indoors();
  index = i;
  const plan = planFor(i), fresh = castOf(plan).filter((t) => !progress.met(t)).slice(0, 2);
  show(`<div class="card">
    <p class="no">${i < SHEETS.length ? `Sheet ${i + 1} of ${SHEETS.length}` : 'Variation order'}. ${plan.place}</p>
    <h2>${plan.title}</h2>
    <p>${plan.tip ?? `“${world.lines.hero[i % world.lines.hero.length]}”`}</p>
    ${fresh.map((t) => `<div class="meet"><canvas id="face-${t}" aria-hidden="true"></canvas><div><b>${called(t)}</b><p>${MEET[t]}</p></div></div>`).join('')}
    <button class="go" id="go">Clip on</button>
    <button class="go quiet" id="all">All the drawings</button>
  </div>`, { go: () => { fresh.forEach(progress.meet); startSheet(i); }, all: sheetsScreen });
  fresh.forEach((t) => portrait(`face-${t}`, t));
}

function startSheet(i) {
  index = i; paused = false; over = 0; tense = 0; spare = 0; snoreAt = 3; hints.clear(); letGo();
  view.setLook(heroStage(storage));
  game = createSheet(planFor(i), { gear: progress.gear, perks: business.perks() });
  hide();
  $('hud').hidden = pad.hidden = false;
  live = true;
  for (const k of Object.keys(shown)) delete shown[k];
  hud();
  layout();
  view.reset(game);
  legend.fresh();
  row = 0;
  $('hint').classList.remove('on');
  banner(game.plan.title);
  if (i === 0) hint(touchy ? 'Hold an arrow to run. Jump is on the right.' : 'Arrow keys to run, space to jump.', 5);
}

/** Put the sheet on the books, once, however it ended. */
let settled = null;
function settle() {
  if (!game || settled === game) return false;
  settled = game;
  const won = game.phase === 'signed', total = pay(game);
  if (won && index < SHEETS.length) progress.clear(SHEETS[index].id, marks(game));
  if (won && index >= SHEETS.length) progress.extra = index - SHEETS.length + 1;
  if (game.hired && !progress.priya) progress.hirePriya();
  // Falling off without curing anybody isn't a day's work.
  return game.cures ? business.bank('platform', { cash: total, cures: game.cures, takings: total }) : false;
}
addEventListener('pagehide', () => { if (live) settle(); });
// The Back button can bring back a sheet that is already on the books.
addEventListener('pageshow', (e) => { if (e.persisted && live && settled === game) location.reload(); });

function endScreen(won) {
  legend.save();
  const done = game, m = marks(game), total = pay(game), extra = index >= SHEETS.length, last = index === SHEETS.length - 1;
  const first = won && last && !progress.sheet('s10'), hired = game.hired && !progress.priya;
  const before = heroStage(storage), banked = done.cures ? total : 0, record = settle(), look = heroStage(storage);
  indoors();
  show(`<div class="card">
    <h2>${won ? (last ? 'As built' : m.everyone ? 'Signed off' : 'Signed off, with notes') : 'Off the bridge'}</h2>
    <p>${won ? (last ? `The Draughtsman has put his pencil down. The pharmacist: “${world.lines.hero_win[0]}”` : m.everyone ? 'Everybody on this sheet is awake, well and asking about overtime.' : 'It will hold. Some people on it are still asleep.') : 'The harness is out of clips. He walked home along the riverbank, damp and magnificent.'}</p>
    ${hired ? `<div class="meet"><canvas id="face-hired" aria-hidden="true"></canvas><div><b>Priya, ${priya.age}, joins</b><p>She was up here checking the first aid kit. Smitten by: ${priya.smitten_by.replace(/^How/, 'how')}.</p></div></div>` : ''}
    ${won ? `<ul class="earned">${Object.entries(MARKS).map(([k, t]) => `<li class="${m[k] ? 'on' : ''}"><i></i>${t}${m[k] ? `, +${RULES.mark * 100}%` : ''}</li>`).join('')}</ul>` : ''}
    <dl>
      <dt>Zombies cured</dt><dd>${done.cures}/${done.total}</dd>
      <dt>Most on one ring</dt><dd>${done.best}</dd>
      <dt>Banked for the business${record ? ', a record' : ''}</dt><dd>$${banked}</dd>
    </dl>
    ${first ? '<p>Variations are open. Taller, sleepier, and there is no last one.</p>' : ''}
    ${look > before ? `<div class="meet look"><canvas id="face-look" aria-hidden="true"></canvas><div><b>${LOOKS[look].name}</b><p>${LOOKS[look].line}</p></div></div>` : ''}
    ${payLine(business, 'platform')}
    <button class="go" id="next">${won ? (last ? 'Variations' : extra ? 'Next variation' : 'Next sheet') : 'Try that again'}</button>
    <button class="go quiet" id="all">All the drawings, and the tool shed</button>
    ${townLink()}
  </div>`, { next: () => (won ? introScreen(index + 1) : startSheet(index)), all: sheetsScreen });
  if (hired) portrait('face-hired', 'priya', true);
  if (look > before) { const c = $('face-look'), g = c.getContext('2d'), h = createHero(look); c.width = 252; c.height = 312; g.translate(130, 288); g.scale(142, 142); for (let i = 0; i < 80; i++) h.step({ vx: 0, vy: 0, face: 1, ground: true, slam: 0, stun: 0, winch: 0, rebound: 0 }, 1 / 60); h.draw(g); }
}

function pause() {
  if (paused || !live || !panel.matches(':empty')) return;
  paused = true; letGo();
  sound.hush();
  show(`<div class="card">
    <h2>Smoko</h2>
    <p>“${world.pick('speaker')}”</p>
    <button class="go" id="resume">Carry on</button>
    ${howToButton('platform')}
    <button class="go quiet" id="sound">${soundLabel()}</button>
    ${feel.button()}
    <button class="go quiet" id="again">Start this sheet again</button>
    <button class="go quiet" id="quit">Climb down</button>
  </div>`, { resume, sound: toggleSound, feel: feel.toggle, again: () => { settle(); startSheet(index); }, quit: () => { settle(); paused = false; sheetsScreen(); } });
}
function resume() { paused = false; sound.unlock(); hide(); }

// ---- Moving about -----------------------------------------------------------------
const keys = new Set(), touches = new Map();
let touchy = matchMedia('(pointer: coarse)').matches;
const climbing = () => live && !paused && game?.phase === 'climbing' && panel.matches(':empty');
const playing = () => climbing() && !legend.busy;
function letGo() { keys.clear(); touches.clear(); lamps(); }
/** Which control a thumb is on. The two arrows are one strip, so a thumb can slide between them. */
function spot(e, was) {
  const run = $('run').getBoundingClientRect();
  if (was === 'left' || was === 'right') return e.clientX < run.left + run.width / 2 ? 'left' : 'right';
  if (was) return was;
  for (const id of ['jump', 'slam']) { const b = $(id).getBoundingClientRect(); if (Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width * 0.62) return id; }
  if (e.clientX < innerWidth / 2) return e.clientX < run.left + run.width / 2 ? 'left' : 'right';
  return 'jump'; // anywhere else on the right is a jump, so nobody misses the button
}
function lamps() { for (const id of ['left', 'right', 'jump', 'slam']) $(id).classList.toggle('on', [...touches.values()].includes(id)); }
document.addEventListener('pointerdown', (e) => {
  if (!playing() || e.target.closest?.('#pause, #legend-go') || e.button > 0) return;
  if (e.pointerType === 'mouse' && !e.target.closest?.('#pad button')) { canvas.focus?.(); return; }
  e.preventDefault(); sound.unlock(); touchy = true; document.body.classList.add('touch');
  touches.set(e.pointerId, spot(e)); lamps();
});
document.addEventListener('pointermove', (e) => { const was = touches.get(e.pointerId); if (!was) return; touches.set(e.pointerId, spot(e, was)); lamps(); });
for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, (e) => { if (touches.delete(e.pointerId)) lamps(); });
addEventListener('contextmenu', (e) => { if (live) e.preventDefault(); });
$('pause').addEventListener('click', pause);

const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ' ': 'jump', ArrowUp: 'jump', w: 'jump', z: 'jump', ArrowDown: 'slam', s: 'slam', x: 'slam', Shift: 'slam' };
const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener('keydown', (e) => {
  const k = keyOf(e);
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'Escape' || k === 'p') { if (!e.repeat && !legend.busy) paused ? resume() : pause(); return; }
  if (k === 'r' && playing() && !e.repeat) { settle(); startSheet(index); return; }
  if (!climbing() || !KEYS[k]) return; // keys pressed or held during the big scene count once it is over
  e.preventDefault(); sound.unlock(); if (!e.repeat) keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(keyOf(e)));
addEventListener('blur', () => { letGo(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
function input() {
  const on = new Set([...touches.values(), ...[...keys].map((k) => KEYS[k])]);
  return { x: (on.has('right') ? 1 : 0) - (on.has('left') ? 1 : 0), jump: on.has('jump'), slam: on.has('slam') };
}

// ---- What the page shows --------------------------------------------------------------
const shown = {};
const put = (id, html) => { if (shown[id] !== html) { shown[id] = html; $(id).innerHTML = html; } };
function hud() {
  put('till', `$${game.takings}`);
  const left = Math.max(0, game.clips);
  put('clips', Array.from({ length: game.maxClips }, (_, i) => `<i class="${i < left ? '' : 'gone'}"></i>`).join(''));
  if (shown.left !== left) { shown.left = left; $('clips').setAttribute('aria-label', `${left} harness clips left`); }
  put('tally', `<b>${game.cures}<small>/${game.total}</small></b><span>cured</span>`);
  put('scripts', game.scripts.map((p) => `<i class="${p.got ? 'on' : ''}"></i>`).join(''));
}
let bannerOff = 0, hintOff = 0;
const hints = new Set();
function banner(text, time = 1700) { $('banner').textContent = text; $('banner').classList.add('on'); clearTimeout(bannerOff); bannerOff = setTimeout(() => $('banner').classList.remove('on'), time); }
function hint(text, seconds = 5) { $('hint').textContent = text; $('hint').classList.add('on'); clearTimeout(hintOff); hintOff = setTimeout(() => $('hint').classList.remove('on'), seconds * 1000); }
/** Say something helpful the first time it matters on this sheet. */
function once(key, text, until = 4) { if (index > until || hints.has(key)) return; hints.add(key); hint(text); }

let rubbed = 0, clanged = 0;
function react(e) {
  if (e.type === 'cured') { legend.cure(); e.row = ++row; e.tier = impact.streak(row); }
  if (e.type === 'grabbed' || (e.type === 'caught' && !(game.turning > 0))) row = 0;
  view.hear(e);
  if (e.type === 'jump') sound.play('dose', -9);
  if (e.type === 'rebound') sound.play('platform-bubble', -5);
  if (e.type === 'ring') { sound.play('platform-clang', [0, 3, 5, 7, 10][clanged++ % 5] - 3); once('ring', 'The ring only travels along joined steel. Get close, or find a column.', 1); }
  if (e.type === 'slam' && !e.steel) sound.play('raid', 5);
  if (e.type === 'snap') sound.play('raid', 2);
  if (e.type === 'bounce') { sound.play('platform-bubble', Math.round(e.r * 8)); once('woke', 'That woke them. They will nod off again.', 5); }
  if (e.type === 'pop') sound.play('blister');
  if (e.type === 'woke' || e.type === 'winding') sound.play(any(GROANS));
  if (e.type === 'charge') { sound.play('raid', -3); banner('Jump', 700); }
  if (e.type === 'dosed') sound.play('dose');
  if (e.type === 'cured') { setTimeout(() => sound.play('cure', Math.min(12, e.count * 2 + 1)), e.count * 45); if (e.z === 'draughtsman' || e.z === 'priya') { sound.play('sting-cured'); if (e.z === 'priya') banner('Priya is awake'); } }
  if (e.type === 'approved') sound.play('platform-stamp', 3);
  if (e.type === 'script') { sound.play('sale', 5); if (!e.left) banner('All three scripts', 1200); }
  if (e.type === 'flask') sound.play('buy');
  if (e.type === 'bird') { sound.play('squawk'); once('bird', 'Bin chickens sink. Don\'t stand about.', 7); }
  if (e.type === 'rub' && game.time - rubbed > 0.9) { rubbed = game.time; sound.play('platform-rub'); }
  if (e.type === 'grabbed') { sound.play('raid'); once('grab', 'That cost a harness clip. Awake ones grab. Asleep ones only snore.', 9); }
  if (e.type === 'caught' && e.left >= 0) { sound.play('shoo'); once('fell', 'The harness caught him. Each catch uses up a clip.', 9); }
  if (e.type === 'boss' && e.left) { sound.play('epic-boss'); hint('He is turning over a new sheet. Hold on.', 3); }
  if (e.type === 'boss' && !e.left) sound.play('epic-boss', 2);
  if (e.type === 'revised') { sound.play('platform-rub'); banner(`Revision ${'ABC'[e.n]}`); }
  if (e.type === 'signed') { over = feel.calm ? 1.4 : 2.7; setTimeout(() => { sound.play('platform-stamp'); if (live) view.build(); }, 330); setTimeout(() => sound.play('sting-wave-clear'), 700); hush(); }
  if (e.type === 'lost') { over = 1.3; sound.play('sting-game-over'); banner('Out of clips'); hush(); }
}
function hush() { letGo(); pad.hidden = true; $('hint').classList.remove('on'); }

function layout() {
  const row = document.querySelector('#hud .row');
  view.insets.top = (row?.getBoundingClientRect().bottom || 56) + 4;
  // Keep his feet above the buttons, if there are any.
  view.insets.bottom = pad.offsetHeight ? Math.min(190, innerHeight * 0.24) : 0;
  view.resize();
}
addEventListener('resize', layout);

const TICK = 1 / 60;
let before = performance.now();
function frame(now) {
  const real = Math.min(0.1, (now - before) / 1000); before = now;
  legend.update();
  if (legend.busy) { view.warm(); requestAnimationFrame(frame); return; }
  const dt = live && !paused ? impact.time(real) : real;
  if (live && !paused && game) {
    // The rules run at a steady sixty a second whatever the screen does.
    spare = Math.min(spare + dt, 0.1);
    while (spare >= TICK) {
      spare -= TICK;
      step(game, TICK, playing() ? input() : {});
      view.ticked(game);
      for (const e of game.events.splice(0)) react(e);
    }
    view.blend = spare / TICK;
    const h = game.hero;
    if (index === 0 && game.cures === 0 && h.ground && game.folk.some((z) => Math.abs(z.x - h.x) < 5 && Math.abs(z.y - h.y) < 1)) once('slam', touchy ? 'Jump, then press Pestle. The steel does the rest.' : 'Jump, then press the down arrow. The steel does the rest.');
    if (index === 0 && game.time > 40 && !game.scripts.some((p) => p.got)) once('stamp', 'Get to the title block and stamp it to finish.');
    if (game.folk.some((z) => ['awake', 'winding', 'charging'].includes(z.state) && Math.abs(z.x - h.x) < 9 && Math.abs(z.y - h.y) < 5) || game.boss?.doses) tense = 2; else tense = Math.max(0, tense - dt);
    if (playing() && game.time > snoreAt && game.folk.some((z) => z.state === 'asleep' && Math.abs(z.x - h.x) < 6 && Math.abs(z.y - h.y) < 4)) { sound.play('platform-snore'); snoreAt = game.time + 7; }
    hud();
    if (over > 0 && (over -= real) <= 0) { view.draw(dt); endScreen(game.phase === 'signed'); }
  }
  if (live && game) view.draw(paused ? 0 : dt);
  sound.music(paused ? null : tense > 0 && live ? FRANTIC : CALM);
  requestAnimationFrame(frame);
}
titleScreen();
layout();
document.fonts?.load('20px "Saira Stencil One"').then(() => { if (live) layout(); }).catch(() => {});
requestAnimationFrame(frame);
firstTime('platform');

/** For tests and screenshots. */
if (new URLSearchParams(location.search).has('debug')) window.bridge = { get game() { return game; }, view, legend, start: startSheet, progress, business };
