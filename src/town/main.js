// Runs the town in the page: loading, input, conversations and screens.
import { HOURS_KEPT, jobRate, openBusiness, RENOVATIONS } from '../shared/economy.js';
import { heroStage, readSave, reputation, staff, STAGES } from '../shared/progress.js';
import { loadWorld } from '../shared/world.js';
import { feel } from '../shared/epic.js';
import { sound } from '../shared/sound.js';
import { voice, HERO_VOICES } from '../shared/voice.js';
import { PAGES, pageFor } from '../shared/modes.js';
import { caution, howToButton, openHowTo, sticker } from '../shared/howto.js';
import { offerInstall, saveAfter } from '../shared/install.js';
import { START, PLACES, AREAS, BUILDINGS, PROPS, RIVAL_SPOTS, INTERN_SPOTS, SIGN_SPOTS, WORLD } from './layout.js';
import { buildGrid, scatterTrees, route, move, nearestFree } from './walk.js';
import { createFolk } from './folk.js';
import { createGround } from './ground.js';
import { createView, facing } from './view.js';
import { createTalk } from './talk.js';
import { guess } from '../shared/gesture.js';
import { createManners, RIVAL_MANNERS } from './manners.js';
import { heroFace, heroWalks } from '../shared/look/hero.js';
import { ownHero } from '../story/own.js';
import { openTown, OUTFITS } from './save.js';
import { createTownStory } from './story.js';
import { createCollection, STAFF_ROOM } from './collection.js';
import { canStyle, setStyle, STYLES, styleCard, styleFor, styleNow } from '../shared/style.js';
import { BASE, LOOKS, lookFor, loadLook, folder, picture } from './looks.js';

const $ = (id) => document.getElementById(id);
const panel = $('panel');
let storage = null, visit = null;
try { storage = window.localStorage; visit = window.sessionStorage; } catch { /* blocked: play unsaved */ }

// ---- Loading ------------------------------------------------------------
const business = openBusiness(storage);
const town = openTown(storage);
const fetched = (path) => fetch(new URL(`../../${path}`, import.meta.url)).then((r) => r.json());
const [world, atlas, script] = await Promise.all([loadWorld(), fetched('assets/town/atlas.json'), fetched('data/story.json')]);

const size = (name) => atlas.things[name].slice(2);
const trees = scatterTrees(size), grid = buildGrid(size, trees);
const view = createView($('town'), { atlas, trees });
const rescued = (name) => staff(storage).includes(name);
const folk = createFolk(grid, { rescued });

const from = nearestFree(grid, town.data.x ?? START.x, town.data.y ?? START.y) ?? START;
const hero = { x: from.x, y: from.y, face: Math.PI / 2, going: false, running: false, sheet: null, pace: 0, stride: 0 };

const battle = () => readSave(storage, 'pharmageddon.battle.v1');
const beaten = (id) => battle().beaten?.[id] ?? 0;
const petId = battle().active ?? 'repeat';
const petInfo = world.battler.pets.find((p) => p.id === petId) ?? world.battler.pets[0];
const pet = { id: petInfo.id, flies: ['repeat', 'frogmouth'].includes(petInfo.id), x: hero.x - 22, y: hero.y - 2, left: false, going: false, shout: 0 };

sound.names = ['dose', 'cure', 'sale', 'buy', 'shoo', 'pop', 'groan-1', 'groan-2', 'groan-3', 'groan-hungry', 'sting-cured', 'sting-wave-clear', 'town']; // the indoor tune comes the first time he goes in
const collection = createCollection({ storage, button: $('today-open'), news: $('news'), sound });
const petFace = petInfo.id === 'repeat' ? 'repeat-shout' : null; // only Repeat has a portrait
const manners = createManners();
let speaker = null;
const talk = createTalk($('talk'), {
  spots: atlas.faces, stage: () => heroStage(storage),
  speaking(line, gesture) {
    manners.stop(speaker);
    speaker = !line ? null : line.voice === petInfo.id || line.face === 'repeat-shout' ? pet : line.face === 'hero' ? hero : line.face ?? null;
    manners.start(speaker, gesture, 60);
  },
});

// ---- Art styles ---------------------------------------------------------
/** A style over the whole game is drawn from the plainest town. */
const underneath = () => (styleNow() ? BASE : town.data.look);
const lookName = () => (styleFor(styleNow()) ?? lookFor(look.id)).name;
let look = { id: underneath() }, ground = null, mapPicture = null, turn = 0;
const clothes = (id) => `${folder(look.id)}/hero-${id === 'town' ? `stage${heroStage(storage)}` : id}`;
/** The hero's clothes. His work clothes change by themselves as he gets more epic. */
async function dress() { talk.own = null; ownHero(storage).then((own) => { talk.own = own; }); hero.sheet = await outfit(town.data.wearing); talk.hero = await heroFace(storage, look.id === 'pixel' ? 72 : 216).catch(() => null); }
/** A walking sheet: the painted one, or one drawn from what he chose in the staff room's mirror. */
async function outfit(id) {
  const own = await heroWalks(storage, look.id, id, `${clothes(id).replace('assets/', '')}.webp`)?.catch(() => null);
  return own ?? picture(clothes(id === 'made' ? 'town' : id)); // no mirror clothes when offline and never worn
}
/** Letters, colours and the title picture. */
function theme(id) {
  document.documentElement.dataset.look = id;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--plum').trim();
}
/** Repaint the town. Nothing changes until every picture is here. */
async function wearLook(id) {
  const mine = ++turn, next = await loadLook(id, { atlas, trees, calm: feel.calm }), old = look;
  if (mine !== turn && ground) return; // another was picked while this one was coming
  look = next;
  try { await dress(); } catch (e) { look = old; throw e; }
  ground = createGround(look.paint);
  view.wear(look, ground);
  talk.faces = look.faces;
  theme(id);
  mapPicture = null;
  ground.prepare(hero.x, hero.y);
}

const isOpen = (place) => place.kind !== 'mode' || place.modes.some(pageFor);
const franchiseOut = () => Object.keys(RIVAL_SPOTS).every((id) => id === 'franchise' || beaten(id));
const rivalOut = (id) => id !== 'franchise' || franchiseOut() || tale.sterling();

// ---- Leaving and coming back --------------------------------------------
function remember() { town.data.x = Math.round(hero.x); town.data.y = Math.round(hero.y); town.save(); }
function go(page) { remember(); sound.hush(); location.href = page; }
addEventListener('pagehide', remember);
// The Back button can bring back this page as it was left. Start it again, so it
// shows what the game in between earned.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

// ---- Screens ------------------------------------------------------------
let screen = null, shownAt = 0;
function show(name, html, actions = {}, kind = '') {
  shownAt = performance.now();
  screen = name;
  panel.className = kind;
  panel.innerHTML = html;
  for (const [id, run] of Object.entries(actions)) $(id)?.addEventListener('click', () => {
    if (name !== 'title' && performance.now() - shownAt < 300) return; // a double tap must not buy twice
    sound.unlock(); run();
  });
  panel.scrollTop = 0;
  (panel.querySelector('.close') ?? panel.querySelector('button'))?.focus({ preventScroll: true });
}
function hide() { screen = null; panel.innerHTML = ''; panel.className = ''; $('town').focus({ preventScroll: true }); }
const card = (title, body, wide = '') => `<div class="card ${wide}"><button class="chip close" id="close">Close</button><h2>${title}</h2>${body}</div>`;
const dollars = (n) => `$${Math.floor(n).toLocaleString('en-AU')}`;

function titleScreen() {
  $('hud').hidden = true;
  const stats = business.cures ? `<p>${business.cures.toLocaleString('en-AU')} cured. ${dollars(business.cash)} in the bank.</p>` : '<p>Golden hour. Brisbane. Everyone is groaning about brunch.</p>';
  show('title', `<div class="front"><h1>Pharmageddon</h1><div class="doors">
    <button class="go" id="start">${town.data.met ? 'Back to work' : 'Start the shift'}</button>
    <button class="go quiet" id="looks">Art style: ${lookName()}</button>${stats}</div></div>`, { start: open, looks: () => looksScreen(titleScreen) }, 'title');
  offerInstall(panel.querySelector('.doors'));
}

/** The title is up before the town has arrived. Start pressed early opens it as soon as it can. */
async function open() {
  const b = $('start');
  if (!ground) {
    b.textContent = 'Painting the town…';
    try { await ready.catch(() => { ready = arrive(); return ready; }); } catch { b.textContent = 'No internet. Try again'; return; }
  }
  if (screen === 'title') start();
}

function start() {
  try { visit?.setItem('pharmageddon.town.open', '1'); } catch { /* fine */ }
  hide();
  $('hud').hidden = false;
  if (!town.data.met) {
    tale.tell();
    collection.check();
  } else welcome();
}

/** News since last time: a battle's result, or a more epic hero. */
function welcome() {
  const asked = new URLSearchParams(location.search), lines = [];
  const rival = world.battler.rivals.find((r) => r.id === asked.get('rival'));
  if (asked.get('from') === 'battle' && rival && ['won', 'lost'].includes(asked.get('result'))) {
    lines.push({ who: rival.name, face: `r-${rival.id}`, ...rivalSays(rival, asked.get('result') === 'won' ? 'lose' : 'win') });
    if (asked.get('result') === 'won' && franchiseOut() && !beaten('franchise')) lines.push({ text: `Someone very well dressed is waiting on ${world.placeName('bridge')}.` });
  }
  if (location.search) history.replaceState(null, '', location.pathname);
  const stage = heroStage(storage);
  if (stage > town.data.stage) {
    town.data.stage = stage; town.save();
    sound.play('sting-wave-clear');
    view.burst(hero.x, hero.y - 30, ['#ffd23c', '#fff6e6', '#5effe2'], 60);
    lines.push({ text: `Word is getting around. He is now, officially, ${STAGE_NAMES[stage - 1]}.` }, { who: petInfo.name, face: petFace, voice: petInfo.id, text: 'TALLER.', gesture: 'cheer' });
  }
  const then = () => { if (tale.waiting) tale.tell(); else tale.secret(); };
  if (lines.length) talk.say(lines, then); else then();
  collection.check();
}
const STAGE_NAMES = ['a Pharmacist', 'a Pharmacist of Note', 'a Local Hero', 'a Legend of the Counter'];

// ---- Places -------------------------------------------------------------
const PERKS = {
  city: { name: 'Stronger stock', does: (n) => `The pestle starts ${n * 30}% charged in Last Counter Standing, Bitter Pill, Steep Dose and Locum League, and he takes ${n} more ${n === 1 ? 'dose' : 'doses'} into Exact Change. In A Bridge Too Pharm the steel rings ${n} ${n === 1 ? 'metre' : 'metres'} further.` },
  paddington: { name: 'Shelf braces', does: (n) => `The first ${n === 1 ? 'raid' : `${n} raids`} in Last Counter Standing, Bitter Pill and Steep Dose, and the first ${n === 1 ? 'grab' : `${n} grabs`} in Exact Change, ${n === 1 ? 'does' : 'do'} no harm. Locum League gets ${n} more licence, and A Bridge Too Pharm ${n} more harness ${n === 1 ? 'clip' : 'clips'}.` },
  wynnum: { name: 'Longer opening hours', does: (n) => `All three pharmacies earn ${n * 25}% more.` },
};
const door = (id) => {
  const mode = world.mode(id), page = pageFor(id);
  return page ? `<button class="button" data-page="${page}">Play ${mode.name}</button>${sticker(id)}<p>${mode.setup}. ${howToButton(id, 'how')}</p>` : `<button class="button quiet" disabled>${mode.name}: opening soon</button>`;
};
function openDoors() { for (const b of panel.querySelectorAll('[data-page]')) b.addEventListener('click', () => go(b.dataset.page)); }

function pharmacyScreen(place) {
  const id = place.id, shop = world.pharmacies.find((p) => p.location === id), level = business.level(id), cost = RENOVATIONS[level], perk = PERKS[id];
  const crew = staff(storage).length, till = business.till(Date.now(), crew);
  const buy = cost ? `<button class="button" id="renovate" ${business.cash < cost ? 'disabled' : ''}>${dollars(cost)}</button>` : '<b>All done</b>';
  show('pharmacy', card(`Dose & Sons, ${world.placeName(id)}`, `
    <p>${shop.character}.</p>
    <img class="room" src="${folder(look.id)}/room-${id}.webp" alt="Inside the ${world.placeName(id)} pharmacy">
    ${place.modes.map(door).join('')}
    <div class="upgrade"><div><h3>The till, all three shops</h3><p>${dollars(business.income(crew))} an hour from the shops, your jobs and your interns. A good game adds an hour's trade. It holds ${HOURS_KEPT} hours.</p></div><button class="button" id="till" ${till ? '' : 'disabled'}>${till ? `Take ${dollars(till)}` : 'Empty'}</button></div>
    <div class="upgrade"><div><h3>${perk.name} <span class="pips" aria-label="Level ${level} of 3">${[1, 2, 3].map((n) => `<i class="${n <= level ? 'on' : ''}"></i>`).join('')}</span></h3>
    <p>${cost ? `Next: ${perk.does(level + 1)}` : perk.does(level)}</p></div>${buy}</div>
    <p>You have ${dollars(business.cash)}. ${shop.regular_problem}.</p>`), {
    close: hide,
    till: () => { business.collect(Date.now(), crew); sound.play('sale'); pharmacyScreen(place); },
    renovate: () => { if (business.renovate(id)) { sound.play('buy'); pharmacyScreen(place); } },
  });
  openDoors();
}

function modeScreen(place) {
  const mode = world.mode(place.modes[0]), page = pageFor(mode.id), name = world.placeName(place.id === 'wynnum-garden' ? 'wynnum' : place.id);
  talk.say([page
    ? { who: name, text: `${mode.setup}.${caution(mode.id) ? ` Caution: ${caution(mode.id)}` : ''}`, choices: [[`Play ${mode.name}`, () => go(page)], ['How to play', () => openHowTo(mode.id)], ['Not now', null]] }
    : { who: name, text: `${mode.setup}. ${mode.name} opens soon. The paint is still wet.` }]);
}

function drawHero(canvas, sheet, angle = Math.PI / 2, frame = 0) {
  const c = canvas.getContext('2d'), { row } = facing(angle);
  const w = canvas.width = sheet.width / 8, h = canvas.height = (w * 4) / 3;
  c.drawImage(sheet, frame * w, row * h, w, h, 0, 0, w, h);
}
async function shopScreen() {
  const racks = Object.entries(OUTFITS).filter(([id, o]) => o.cost || id === 'town').map(([id, o]) => {
    const own = town.owns(id), on = town.data.wearing === id;
    return `<button class="rack ${on ? 'on' : ''}" data-outfit="${id}" ${!own && business.cash < o.cost ? 'disabled' : ''}><canvas width="48" height="64"></canvas><b>${o.name}</b><span>${o.blurb}</span><em>${on ? 'Wearing' : own ? 'Put on' : dollars(o.cost)}</em></button>`;
  }).join('');
  show('shop', card('Secondhand Scrubs', `<p>One careful owner. The coat stays white. The rest is up to you. You have ${dollars(business.cash)}.</p><div class="racks">${racks}</div><button class="button" id="mirror">Change his hair, face and clothes</button><button class="button quiet" id="dressing">Outfits he has earned</button>`), { close: hide, dressing: () => go(`${STAFF_ROOM}#wardrobe`), mirror: () => go(`${STAFF_ROOM}#wardrobe/face`) });
  let queue = Promise.resolve(); // one at a time: a changed face is painted on to each
  for (const b of panel.querySelectorAll('[data-outfit]')) {
    const id = b.dataset.outfit;
    queue = queue.then(() => (b.isConnected ? outfit(id) : null)).then((img) => { if (img) drawHero(b.querySelector('canvas'), img); }, () => { b.disabled = true; }); // offline, and not worn before
    b.addEventListener('click', async () => {
      if (town.owns(id)) town.wear(id); else if (town.buy(id, business)) sound.play('buy'); else return;
      await dress().catch(() => {}); // offline, and not worn before: keep the old clothes on for now
      shopScreen();
    });
  }
}

function benchScreen() {
  const rep = reputation(storage), stage = heroStage(storage), next = STAGES[stage];
  const best = business.played().map((id) => `<dt>${world.mode(id)?.name ?? world.battler.name}</dt><dd>${dollars(business.best(id))}</dd>`).join('');
  show('bench', card('The Brooding Bench', `<p>“${world.pick('hero')}”</p>
    <p>The city knows him as <b>${STAGE_NAMES[stage - 1]}</b>.${next ? ` ${next - rep.total} more reputation and he gets more epic.` : ' It does not get more epic than this.'}</p>
    <div class="bar"><i style="width:${next ? Math.round(((rep.total - STAGES[stage - 1]) / (next - STAGES[stage - 1])) * 100) : 100}%"></i></div>
    <dl><dt>Zombies cured</dt><dd>${business.cures.toLocaleString('en-AU')}</dd><dt>Interns rescued</dt><dd>${Object.keys(INTERN_SPOTS).filter(rescued).length} of 6</dd>
    <dt>Rivals beaten</dt><dd>${Object.keys(RIVAL_SPOTS).filter(beaten).length} of 6</dd>${best ? `<dt><b>Best takings</b></dt><dd></dd>${best}` : ''}</dl>`), { close: hide }, 'bench');
}

function mapScreen() {
  mapPicture ??= view.map();
  const pins = [...PLACES].map((p) => {
    const name = p.kind === 'shop' ? 'Clothes' : p.kind === 'bench' ? 'Bench' : p.id === 'wynnum-garden' ? 'Garden' : world.placeName(p.id).replace('Kangaroo Point cliffs', 'Cliffs').replace('Fortitude ', '').replace('Mount Carpark Plaza', 'Plaza').replace('Botanic ', '').replace('The Big ', '');
    return `<button class="pin ${isOpen(p) ? 'open' : ''} ${p.id === tale.goalPlace() ? 'goal' : ''} ${p.kind === 'shop' ? 'under' : ''}" data-place="${p.id}" style="left:${(p.x / WORLD.w) * 100}%;top:${((p.y - 10) / WORLD.h) * 100}%">${name}</button>`;
  }).join('');
  show('map', card('Brisbane, more or less', `<p>Tap a place and he'll walk there. Gold places are open.</p><div class="map">${pins}<i class="me" style="left:${(hero.x / WORLD.w) * 100}%;top:${(hero.y / WORLD.h) * 100}%"></i></div>`, 'wide'), { close: hide });
  mapPicture.id = 'map';
  panel.querySelector('.map').prepend(mapPicture);
  for (const b of panel.querySelectorAll('[data-place]')) b.addEventListener('click', () => { const p = PLACES.find((q) => q.id === b.dataset.place); hide(); walkTo(p, () => visitPlace(p)); });
}

/** Every open game in one list, to start from anywhere in town. */
function jobsScreen() {
  const rival = world.battler.rivals.find((r) => rivalOut(r.id) && !beaten(r.id)) ?? world.battler.rivals[0];
  const row = ({ id, page }) => {
    const mode = world.mode(id), rate = jobRate(business.best(id), id);
    return `<div class="job-row"><button class="job" data-page="${id === 'battle' ? `${page}?rival=${rival.id}&from=town` : page}"><b>${mode.name}</b><span>${mode.setup}.</span><em>${rate ? `${dollars(rate)} an hour` : 'New job'}</em></button>${howToButton(id, 'how')}${sticker(id)}</div>`;
  };
  show('jobs', card('Pick a job', `<p>Start any game from right here. Each one adds to what the three pharmacies earn: ${dollars(business.income(staff(storage).length))} an hour so far.</p><div class="jobs">${[...PAGES, ...(tale.lastBoss() ? [{ id: 'finale', page: 'finale.html' }] : [])].map(row).join('')}</div>`), { close: hide }, 'jobs-open');
  openDoors();
}

/** Every art style, to swap at any time. `back` is the screen to return to. */
function looksScreen(back = hide) {
  const on = styleNow() ?? look.id;
  const row = (l) => `<button class="look ${l.id === on ? 'on' : ''}" data-look="${l.id}" aria-pressed="${l.id === on}">${styleCard(l, l.id === on)}</button>`;
  const whole = canStyle() ? `<h3>The whole game</h3><p>The town and every game, all in one style.</p><div class="looks">${STYLES.map(row).join('')}</div>` : '';
  show('looks', card('Art styles', `<p id="look-news" role="status">Swap whenever you like.</p>${whole}<h3>Just the town</h3><p>Every game keeps the look it was drawn in.</p><div class="looks">${LOOKS.map(row).join('')}</div>`), { close: back });
  for (const b of panel.querySelectorAll('[data-look]')) b.addEventListener('click', async () => {
    const id = b.dataset.look, style = styleFor(id);
    if (panel.classList.contains('busy')) return;
    if (id === on) { back(); return; }
    sound.unlock();
    panel.classList.add('busy');
    b.querySelector('em').textContent = 'Painting…';
    try {
      const under = style ? BASE : id;
      if (under !== look.id) await wearLook(under);
      await setStyle(style?.id ?? null);
      if (!style) { town.data.look = id; town.save(); }
      sound.play('buy');
      back();
    } catch {
      panel.classList.remove('busy');
      b.querySelector('em').textContent = 'Not saved yet';
      $('look-news').textContent = `${(style ?? lookFor(id)).name} has to download once before it can be used. Try again when you're online.`;
      if (look.id !== underneath()) wearLook(underneath()).catch(() => {});
    }
  });
}

function menuScreen() {
  show('menu', card('Gone to lunch', `<p>“${world.pick('speaker')}”</p>
    <button class="button" id="resume">Back to work</button><button class="button quiet" id="case">Case file</button><button class="button quiet" id="staff">Staff room and trophies</button><button class="button quiet" id="sound">${sound.muted ? 'Sound is off' : 'Sound is on'}</button><button class="button quiet" id="voice">${voiceLabel()}</button>${feel.only('button quiet')}<button class="button quiet" id="looks">Art style: ${lookName()}</button><button class="button quiet" id="quit">Title screen</button>`), {
    close: hide, resume: hide, case: tale.caseFile, staff: () => go(STAFF_ROOM), looks: () => looksScreen(), feel: () => { feel.toggle(); wearLook(look.id).catch(() => {}); }, sound: () => { sound.muted = !sound.muted; $('sound').textContent = sound.muted ? 'Sound is off' : 'Sound is on'; }, voice: nextVoice, quit: () => { remember(); titleScreen(); },
  });
}
/** One button goes through every voice he can have, then no talking at all. */
const voiceLabel = () => (voice.off ? 'Talking is off' : `His voice: ${HERO_VOICES.find((v) => v.id === voice.mine).name}`);
function nextVoice() {
  const at = voice.off ? -1 : HERO_VOICES.findIndex((v) => v.id === voice.mine), next = HERO_VOICES[at + 1];
  voice.off = !next;
  if (next) { voice.mine = next.id; voice.preview(next.id); }
  $('voice').textContent = voiceLabel();
}

function visitPlace(p, told = false) {
  if (!told && tale.wants(p)) tale.tell();
  else if (p.kind === 'pharmacy') pharmacyScreen(p);
  else if (p.kind === 'shop') shopScreen();
  else if (p.kind === 'bench') benchScreen();
  else modeScreen(p);
}

// ---- The story ----------------------------------------------------------
const tips = [
  { text: matchMedia('(pointer: coarse)').matches ? 'Drag anywhere to walk, or tap where you want to go. The big button does whatever it says.' : 'Walk with the arrow keys or WASD, or click where you want to go. Hold Shift to sprint. Space does whatever the button says.' },
  { text: 'In a hurry? The Games button starts any open game from wherever you are. The Style button repaints the whole town. Today has three little jobs, and prizes.' },
];
const tale = createTownStory({
  storage, data: script, world, business, talk, grid, hero, tips,
  go, show, hide, card, busy: () => busy(), walkTo, visitPlace, heroStage: () => heroStage(storage),
  nextRival: () => (world.battler.rivals.find((r) => rivalOut(r.id) && !beaten(r.id)) ?? world.battler.rivals[0]).id,
  met: () => town.data.met, welcomed: () => { town.data.met = true; town.save(); }, changed: () => { tale.weather(); wake(); collection.check(); },
});
// Two people the town has no sprite for: a very large man in the river, and the same man with a broom.
const still = (path) => { const i = new Image(); i.src = new URL(`../../assets/story/${path}.webp`, import.meta.url).href; return i; };
let giant = null, founder = null;
function wake() { if (tale.giant()) giant ??= still('founder'); if (tale.story.finished) founder ??= still('founder'); }
wake();

// ---- People -------------------------------------------------------------
const BOSS = { Priya: 'show', Mack: 'proud', Bao: 'wave', Tilly: 'cheer', Sione: 'warm', Fergus: 'bow' }; // six ways to say good morning
function meetIntern(name) {
  const i = world.interns.find((n) => n.name === name), face = name.toLowerCase();
  if (folk.guarded(name)) { talk.say([{ who: 'Someone in scrubs', face, text: 'Little help? They keep asking me if the kitchen is open.', gesture: 'plead' }]); return; }
  if (!rescued(name)) {
    town.rescue(name);
    sound.play('sting-cured');
    view.burst(...INTERN_SPOTS[name], ['#ff8ac0', '#ffd23c', '#fff6e6'], 40);
    talk.say([
      { who: `${name}, ${i.age}`, face, text: 'You saved me! I mean. Thank you. I mean. Hello.', gesture: 'wave' },
      { text: `${name} is smitten. Cause: ${i.smitten_by[0].toLowerCase()}${i.smitten_by.slice(1)}.` },
      { who: 'The pharmacist', face: 'hero', text: world.lines.hero_to_smitten_intern[0], gesture: 'show' },
      { text: `${name} joins Dose & Sons. The pharmacies earn ${dollars(15)} more an hour.` },
    ]);
    return;
  }
  if (!town.rescued(name)) town.rescue(name); // a game got there first
  const chats = town.chat(name);
  talk.say(chats < 2 ? [{ who: name, face, text: 'Is it warm? It feels warm. Is that your real jaw?', gesture: 'warm' }, { who: 'The pharmacist', face: 'hero', text: 'Take five minutes in the cool room. Label the insulin while you are there.', gesture: 'point' }]
    : [{ text: `${name} has recovered. Cure: ${i.cured_by[0].toLowerCase()}${i.cured_by.slice(1)}.` }, { who: name, face, text: 'Morning, boss.', gesture: BOSS[name] ?? 'nod' }, { text: 'Condition: Mild Professional Respect.' }]);
}

const rivalSays = (r, when) => ({ text: r.lines[when], gesture: RIVAL_MANNERS[r.id][when] });
function meetRival(id) {
  const r = world.battler.rivals.find((q) => q.id === id), face = `r-${id}`, wins = beaten(id), page = pageFor('battle');
  const animal = world.battler.pets.find((p) => p.id === r.pet);
  if (id === 'bulk' && tale.wants({ id: 'west-end' })) { tale.tell(); return; }
  const favour = tale.rivalChoices(id);
  if (!favour) return; // they had something to say
  const lines = [{ who: `${r.name}, ${r.shop}`, face, ...(tale.rivalLine(id) ?? rivalSays(r, wins ? 'after' : 'greeting')) }];
  if (page) lines.push({ who: r.name, face, ...rivalSays(r, wins ? 'rematch' : 'challenge'), choices: [[`Send in ${petInfo.name}`, () => go(`${page}?rival=${id}&from=town`)], ...favour, ['Not today', null]] });
  else lines.push({ text: `${animal.name} the ${animal.species} is limbering up. Battles open soon.` }, { who: petInfo.name, face: petFace, voice: petInfo.id, text: petInfo.enter_line });
  talk.say(lines);
}

function readSign(i) { const text = tale.sign(i) ?? world.town.signs[i % world.town.signs.length]; talk.say([{ who: 'Sign', text }]); }
function chatTo(p) { const gossip = tale.gossip(p.id) ?? world.town.gossip[(p.id * 7) % world.town.gossip.length]; say(p, gossip); voice.say(`local-${p.id}`, gossip); if (p.kind === 'customer') tale.chatted(); if (p.kind === 'customer') manners.start(hero, p.id % 3 ? 'nod' : 'bow', 1.4); p.chatted = true; p.wait = 2.5; p.goal = null; p.face = Math.atan2(hero.y - p.y, hero.x - p.x); }

let reload = 0;
function cure(z) {
  if (reload > 0 || z.kind !== 'zombie') return;
  reload = 0.28;
  hero.face = Math.atan2(z.y - hero.y, z.x - hero.x);
  sound.play('dose');
  view.throwDose(hero, z, () => {
    const pays = folk.dose(z);
    view.burst(z.x, z.y - 28, ['#5effe2', '#c8fff4', '#ffffff'], pays ? 26 : 8);
    if (!pays) return;
    business.earn(pays, 1);
    collection.check();
    sound.play('cure', Math.random() * 5);
    setTimeout(() => sound.play('sale'), 260);
    say(z, world.curedLine(z.type), '', 3.4);
    say({ x: z.x, y: z.y - 34, still: true }, `+$${pays}`, 'money', 1.3);
  });
}

// ---- What the button does -----------------------------------------------
function nearby() {
  const far = (x, y) => Math.hypot(x - hero.x, (y - hero.y) * 1.25);
  let best = null, score = 1e9;
  const offer = (d, reach, item) => { if (d < reach && d / reach < score) { score = d / reach; best = item; } };
  for (const [name, [x, y]] of Object.entries(INTERN_SPOTS)) if (!folk.guarded(name)) offer(far(x, y), 34, { type: 'talk', label: 'Talk', mark: { x, y, r: 14 }, run: () => meetIntern(name) });
  for (const [id, [x, y]] of Object.entries(RIVAL_SPOTS)) if (rivalOut(id)) offer(far(x, y), 34, { type: 'talk', label: 'Talk', mark: { x, y, r: 15 }, run: () => meetRival(id) });
  for (const p of PLACES) offer(far(p.x, p.y), 30, { type: 'place', label: p.kind === 'pharmacy' || p.kind === 'shop' ? 'Go in' : p.kind === 'bench' ? 'Brood' : isOpen(p) ? 'Play' : 'Look', mark: { x: p.x, y: p.y, r: 14 }, run: () => visitPlace(p) });
  tale.nearby(offer, far);
  if (best) return best;
  SIGN_SPOTS.forEach(([x, y], i) => offer(far(x, y), 24, { type: 'sign', label: 'Read', mark: { x, y, r: 12 }, run: () => readSign(i) }));
  if (best) return best;
  const z = folk.target(hero);
  if (z) return { type: 'cure', label: 'Cure', mark: { x: z.x, y: z.y, r: 14 }, run: () => cure(z) };
  for (const p of folk.folk) if (p.kind === 'customer') offer(far(p.x, p.y), 28, { type: 'talk', label: 'Chat', mark: { x: p.x, y: p.y, r: 13 }, run: () => chatTo(p) });
  return best;
}

// ---- Speech bubbles -----------------------------------------------------
const bubbles = [];
function say(who, text, kind = '', time = 2.8) {
  if (!text) return;
  const old = bubbles.findIndex((b) => b.who === who);
  if (old >= 0) bubbles.splice(old, 1)[0].el.remove();
  const el = document.createElement('div');
  el.className = `bubble ${kind}`;
  el.textContent = text;
  $('bubbles').append(el);
  if (!who.still) manners.start(who, guess(text), Math.min(time, 2.4));
  bubbles.push({ who, el, left: time, age: 0, w: el.offsetWidth, h: el.offsetHeight });
}
function placeBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.left -= dt; b.age += dt;
    if (b.left <= 0 || b.who.gone) { b.el.remove(); bubbles.splice(i, 1); continue; }
    const high = b.who === pet ? (pet.flies ? 52 : 34) : 58;
    const { x, y } = view.toScreen(b.who.x, b.who.y - high - (b.who.still ? b.age * 18 : 0));
    const off = x < -60 || x > innerWidth + 60 || y < -40 || y > innerHeight + 40;
    b.el.style.visibility = off ? 'hidden' : '';
    b.el.style.transform = `translate(${Math.round(Math.max(6, Math.min(innerWidth - b.w - 6, x - b.w / 2)))}px, ${Math.round(y - b.h)}px)`;
  }
}

// ---- Input --------------------------------------------------------------
const keys = new Set();
let sprint = false;
const MOVES = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
let stick = null, trip = null, near = null;
const busy = () => talk.open || screen !== null || tale.busy;

function walkTo(spot, then = null) {
  const steps = route(grid, hero, spot);
  trip = steps ? { steps, then, stuck: 0 } : null;
}
function act() { if (busy()) return; trip = null; near = nearby(); near?.run(); }

$('town').addEventListener('pointerdown', (e) => {
  if (e.button > 0 || busy() || stick) return;
  e.preventDefault();
  $('town').focus({ preventScroll: true });
  sound.unlock();
  stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, drag: false };
  try { $('town').setPointerCapture(e.pointerId); } catch { /* already gone */ }
});
$('town').addEventListener('pointermove', (e) => {
  if (stick?.id !== e.pointerId) return;
  const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy);
  if (!stick.drag && d < 12) return;
  if (!stick.drag) { stick.drag = true; trip = null; $('stick').hidden = false; $('stick').style.left = `${stick.x}px`; $('stick').style.top = `${stick.y}px`; }
  const k = Math.min(1, d / 46);
  stick.dx = (dx / d) * k; stick.dy = (dy / d) * k;
  $('stick').firstElementChild.style.transform = `translate(${stick.dx * 40}px, ${stick.dy * 40}px)`;
});
function letGo(e) {
  if (stick?.id !== e.pointerId) return;
  const tapped = !stick.drag && e.type === 'pointerup';
  stick = null;
  $('stick').hidden = true;
  if (tapped && !busy()) tapAt(view.toWorld(e.clientX, e.clientY));
}
$('town').addEventListener('pointerup', letGo);
$('town').addEventListener('pointercancel', letGo);

/** A tap means "deal with that": a person, a door, or just a spot to walk to. */
function tapAt({ x, y }) {
  const on = (px, py, w = 15, h = 56) => Math.abs(x - px) < w && y < py + 8 && y > py - h;
  const z = folk.folk.filter((p) => on(p.x, p.y)).sort((a, b) => b.y - a.y)[0];
  if (z?.kind === 'zombie') { if (Math.hypot(z.x - hero.x, z.y - hero.y) < 100) cure(z); else walkTo(z, () => cure(z)); return; }
  if (z) { walkTo(z, () => chatTo(z)); return; }
  for (const [name, [px, py]] of Object.entries(INTERN_SPOTS)) if (on(px, py)) { walkTo({ x: px, y: py + 14 }, () => meetIntern(name)); return; }
  for (const [id, [px, py]] of Object.entries(RIVAL_SPOTS)) if (rivalOut(id) && on(px, py)) { walkTo({ x: px, y: py + 14 }, () => meetRival(id)); return; }
  const sign = SIGN_SPOTS.findIndex(([px, py]) => on(px, py, 13, 28));
  if (sign >= 0) { walkTo({ x: SIGN_SPOTS[sign][0], y: SIGN_SPOTS[sign][1] + 10 }, () => readSign(sign)); return; }
  for (const p of PLACES) {
    const b = BUILDINGS.find((q) => Math.abs(q.x - p.x) < 4 && Math.abs(q.y - p.y) < 30);
    const [w, h] = b ? size(b.id) : [40, 40];
    if (on(p.x, b?.y ?? p.y, w * 0.45, h) || on(p.x, p.y, 16, 52)) { walkTo(p, () => visitPlace(p)); return; }
  }
  walkTo({ x, y });
}

$('act').addEventListener('click', () => { sound.unlock(); act(); });
$('map-open').addEventListener('click', () => { if (!busy()) { sound.unlock(); mapScreen(); } });
$('jobs-open').addEventListener('click', () => { if (!busy()) { sound.unlock(); jobsScreen(); } });
for (const id of ['today-open', 'news']) $(id).addEventListener('click', () => { if (!busy()) go(STAFF_ROOM); });
$('looks-open').addEventListener('click', () => { if (!busy()) { sound.unlock(); looksScreen(); } });
$('menu-open').addEventListener('click', () => { if (!busy()) { sound.unlock(); menuScreen(); } });
addEventListener('keydown', (e) => {
  sprint = e.shiftKey;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const press = e.code === 'Space' || e.key === 'Enter' || e.code === 'KeyE';
  if (screen) { if (e.key === 'Escape') panel.querySelector('#close')?.click(); return; }
  if (talk.open && e.key === 'Escape') { $('talk').querySelector('.choices button:last-child')?.click(); return; } // the last choice is always no
  if (e.target instanceof HTMLButtonElement && e.key !== 'Escape' && !MOVES[e.code]) return; // let buttons be buttons
  if (talk.open) { if (press && !e.repeat) { e.preventDefault(); talk.tap(); } return; }
  if (MOVES[e.code]) { e.preventDefault(); keys.add(e.code); trip = null; sound.unlock(); } else if (press && !e.repeat) { e.preventDefault(); act(); } else if (e.code === 'KeyM') mapScreen(); else if (e.code === 'KeyG') jobsScreen(); else if (e.code === 'KeyL') looksScreen(); else if (e.key === 'Escape' || e.code === 'KeyP') menuScreen();
});
addEventListener('keyup', (e) => { sprint = e.shiftKey; keys.delete(e.code); });
addEventListener('blur', () => { sprint = false; keys.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { sprint = false; keys.clear(); sound.hush(); remember(); } else if (!$('hud').hidden) sound.unlock(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => { if (ground) view.resize(); });

// ---- Each frame ---------------------------------------------------------
const WALK = 58, RUN = 118, SPRINT = 205; // sprinting is for as long as Shift is held
function stepHero(dt) {
  let dx = 0, dy = 0, push = 1;
  if (stick?.drag) { dx = stick.dx; dy = stick.dy; push = Math.hypot(dx, dy); }
  for (const k of keys) { dx += MOVES[k][0]; dy += MOVES[k][1]; }
  let last = false;
  if (!dx && !dy && trip) {
    while (trip.steps.length && Math.hypot(trip.steps[0].x - hero.x, trip.steps[0].y - hero.y) < 3) trip.steps.shift();
    if (!trip.steps.length) { const { then } = trip; trip = null; hero.going = hero.running = false; hero.pace = 0; then?.(); return; }
    dx = trip.steps[0].x - hero.x; dy = trip.steps[0].y - hero.y;
    last = trip.steps.length === 1 && Math.hypot(dx, dy) < 26;
  }
  const d = Math.hypot(dx, dy);
  if (!d) { hero.going = hero.running = false; hero.pace = 0; return; }
  // He sets off at a stride and breaks into a run.
  hero.pace = last || push < 0.7 ? WALK : Math.min(sprint ? SPRINT : RUN, Math.max(WALK, hero.pace) + (sprint ? 320 : 130) * dt);
  hero.running = hero.pace > 88;
  hero.stride += dt * (hero.pace > RUN ? 19 : hero.running ? 13 : 9);
  hero.face = Math.atan2(dy, dx);
  const go = Math.min(hero.pace * dt, trip ? d : 1e9);
  hero.going = move(grid, hero, (dx / d) * go, (dy / d) * go);
  if (!hero.going) { hero.pace = 0; hero.running = false; if (trip && (trip.stuck += dt) > 0.6) trip = null; }
}
function stepPet(dt) {
  const behind = Math.cos(hero.face) >= 0 ? -1 : 1;
  const tx = hero.x + behind * 24, ty = hero.y - 3, dx = tx - pet.x, dy = ty - pet.y, d = Math.hypot(dx, dy);
  pet.going = d > 5;
  if (pet.going) { const k = Math.min(1, dt * (hero.pace > RUN ? 6 : 3.4)); pet.x += dx * k; pet.y += dy * k; }
  pet.left = d > 9 ? dx < 0 : behind > 0;
  pet.shout = Math.max(0, pet.shout - dt);
}

let area = null, areaTimer = 0;
function stepArea() {
  let best = null, close = 330;
  for (const [id, x, y] of AREAS) { const d = Math.hypot(x - hero.x, y - hero.y); if (d < close) { close = d; best = id; } }
  if (!best || best === area) return;
  area = best;
  $('area').textContent = world.placeName(best);
  $('area').classList.add('on');
  clearTimeout(areaTimer);
  areaTimer = setTimeout(() => $('area').classList.remove('on'), 1900);
}

let groanIn = 4, squawkIn = 14, lookIn = 0;
const shown = {};
const set = (key, value, apply) => { if (shown[key] !== value) { shown[key] = value; apply(value); } };
function chatter(dt) {
  if ((groanIn -= dt) <= 0) {
    groanIn = 3 + Math.random() * 4;
    const z = folk.folk.filter((p) => p.kind === 'zombie' && Math.hypot(p.x - hero.x, p.y - hero.y) < 130);
    if (z.length) { say(z[Math.floor(Math.random() * z.length)], world.pick('zombie'), 'zombie', 2.2); sound.play(`groan-${1 + Math.floor(Math.random() * 3)}`, Math.random() * 4 - 2); }
  }
  if ((squawkIn -= dt) <= 0) {
    squawkIn = 22 + Math.random() * 26;
    const lines = [petInfo.enter_line, petInfo.win_line, petInfo.signing_line, petInfo.smoko_line].filter((l) => l && l.length < 34);
    if (lines.length) { say(pet, lines[Math.floor(Math.random() * lines.length)], 'pet', 2.2); pet.shout = 0.9; }
  }
  for (const e of folk.events.splice(0)) {
    if (e.type === 'freed') { const [x, y] = INTERN_SPOTS[e.name]; say({ x, y }, 'Over here!', '', 4); }
    if (e.type === 'shoo' && Math.hypot(e.b.x - hero.x, e.b.y - hero.y) < 150) sound.play('shoo');
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen !== 'title') {
    if (!busy()) {
      reload = Math.max(0, reload - dt);
      stepHero(dt);
      folk.step(dt, hero, hero.running);
      stepArea();
      chatter(dt);
      if ((lookIn -= dt) <= 0) { lookIn = 0.08; near = nearby(); }
    }
    stepPet(dt);
    view.draw({ hero, folk, heroSheet: hero.sheet, pet, near: busy() ? null : near, things: tale.things(), giant: tale.giant() && giant, founder, acting: manners.of, rescued, rivalOut, open: isOpen }, dt);
    ground.prepare(hero.x, hero.y);
    placeBubbles(dt);
    tale.draw(view, busy());
    set('cash', dollars(business.cash), (v) => { $('cash').textContent = v; });
    set('act', busy() ? '' : near ? `${near.type}|${near.label}` : '', (v) => { $('act').hidden = !v; const [type, label] = v.split('|'); $('act').className = type === 'cure' ? 'cure' : ''; $('act').textContent = label ?? ''; });
    sound.music(tale.tune ? tale.tune : screen === 'pharmacy' || screen === 'shop' ? 'town-indoors' : 'town');
  }
  requestAnimationFrame(frame);
}
/** If the chosen look can't be fetched, play in the first one, which is always here. */
async function arrive() {
  try { await wearLook(underneath()); } catch { await wearLook('pixel'); }
  if (screen === 'title') $('looks').textContent = `Art style: ${lookName()}`;
  last = performance.now();
  requestAnimationFrame(frame);
}
theme(underneath());
let ready = arrive();
ready.catch(() => {}); // open() deals with it
saveAfter(ready);
// Coming back from a game skips the title.
let back = false;
try { back = visit?.getItem('pharmageddon.town.open') === '1'; } catch { /* fine */ }
if (back && town.data.met) back = await ready.then(() => true, () => false);
if (back && town.data.met) { hide(); $('hud').hidden = false; welcome(); } else titleScreen();

// For the browser test and for poking at in the console.
window.town = { hero, folk, grid, view, business, town, walkTo, PROPS };
