// The staff room: today's scripts, the wardrobe, the pets and the trophies.
import { CARD, headlines, openCollection, PAY, scriptText, settle, shelf } from '../shared/collection.js';
import { feel } from '../shared/epic.js';
import { openBusiness } from '../shared/economy.js';
import { earnText, GRADE_NAMES, OUTFITS, PET_PRIZES, TROPHIES } from '../shared/prizes.js';
import { heroStage } from '../shared/progress.js';
import { pageFor } from '../shared/pages.js';
import { openRoster } from '../shared/roster.js';
import { sound } from '../shared/sound.js';
import { inStyle } from '../shared/style.js';
import { loadWorld } from '../shared/world.js';
import { openTown } from '../town/save.js';
import { GRADES, gradeOf, PETS } from '../modes/battle/config.js';
import { createMirror } from './mirror.js';
import '../shared/install.js';

const $ = (id) => document.getElementById(id);
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: look, but nothing is kept */ }

const world = await loadWorld();
const petText = Object.fromEntries(world.battler.pets.map((p) => [p.id, p]));
const news = settle(storage);
const business = openBusiness(storage), town = openTown(storage), roster = openRoster(storage);
let box = openCollection(storage);
sound.names = ['buy', 'sale', 'pop', 'squawk', 'sting-cured', 'town-indoors'];

const dollars = (n) => `$${Math.floor(n).toLocaleString('en-AU')}`;
const percent = (have, need) => Math.round(Math.min(1, have / need) * 100);
const bar = (have, need) => `<span class="bar"><i style="width:${percent(have, need)}%"></i></span>`;
const isNew = (key) => !['outfit:town', 'pet:repeat'].includes(key) && box.isNew(key); // he starts with these
const fresh = (key) => (isNew(key) ? '<em class="new">New</em>' : '');
/** How a locked prize is going, in figures. */
function towards(earn) { const { have, need } = box.towards(earn); return `${bar(have, need)}<small>${Math.min(have, need).toLocaleString('en-AU')} of ${need.toLocaleString('en-AU')}</small>`; }

// ---- Today --------------------------------------------------------------------
const STAMP_PRIZES = [...Object.entries(OUTFITS).filter(([, o]) => o.earn?.stamps).map(([, o]) => [o.earn.stamps, o.name]), ...Object.entries(PET_PRIZES).filter(([, e]) => e.stamps).map(([id, e]) => [e.stamps, `${petText[id].name} the ${petText[id].species}`])].sort((a, b) => a[0] - b[0]);
const DIRECTIONS = ['Take with food.', 'Do not operate heavy machinery. Except the bus.', 'May cause a sense of achievement.', 'Finish the full course.', 'Shake well. Not the zombies.', 'Keep out of reach of ibises.', 'If symptoms persist, good.'];
function today() {
  const scripts = box.scripts, left = scripts.filter((s) => s.done < s.need).length, day = new Date();
  const full = Math.floor((box.stamps - 1) / CARD), onCard = box.stamps ? box.stamps - full * CARD : 0;
  const next = STAMP_PRIZES.find(([n]) => n > box.stamps);
  $('room').innerHTML = `<h2>Today’s scripts</h2>
    <p class="lead">${left ? `Fill all three for a stamp and ${dollars(PAY.day)}. New ones at midnight.` : 'All filled. Go and have a sandwich. New ones at midnight.'}</p>
    <div class="scripts">${scripts.map((s, i) => {
      const done = s.done >= s.need, page = s.game && pageFor(s.game);
      return `<article class="script ${done ? 'done' : ''}"><header><b>Dose &amp; Sons</b><span>${day.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</span></header>
        <h3>${scriptText(s, (id) => world.mode(id).name)}</h3><p>${DIRECTIONS[(day.getDate() + i * 3) % DIRECTIONS.length]}</p>
        <footer>${bar(s.done, s.need)}<span>${s.kind === 'takings' || s.kind === 'earn' ? `${dollars(s.done)} of ${dollars(s.need)}` : `${s.done} of ${s.need}`}</span><b>${dollars(PAY.script)}</b></footer>
        ${done ? '<i class="filled">Filled</i>' : page ? `<a class="go" href="${page}">Play</a>` : ''}</article>`;
    }).join('')}</div>
    <section class="card"><h3>Loyalty card</h3><p>${box.stamps ? `${box.stamps} ${box.stamps === 1 ? 'stamp' : 'stamps'} so far.` : 'No stamps yet.'} Miss a day and you keep them all.${next ? ` Stamp ${next[0]} gets you ${next[1]}.` : ''} A full card pays ${dollars(PAY.card)}.</p>
      <ol aria-label="${onCard} of ${CARD} stamps on this card">${Array.from({ length: CARD }, (_, i) => `<li class="${i < onCard ? 'on' : ''}" style="--r:${((i * 37) % 30) - 15}deg">${i + 1}</li>`).join('')}</ol></section>`;
}

// ---- Wardrobe -------------------------------------------------------------------
const RACK = ['stage1', 'stage2', 'stage3', 'stage4', 'siege', 'office', 'tower', 'fling', 'chase', 'runner', 'autochess', 'pyjamas', 'hivis', 'brunch', 'reef', 'jacaranda', 'guernsey', 'tartan', 'storm', 'curtain', 'opal', 'hanbok', 'gold'];
const picture = (id) => (id === 'town' ? `stage${heroStage(storage)}` : id);
const portrait = (id) => `assets/collection/hero/${picture(id)}.webp`;
const line = Object.keys(OUTFITS);
let shown = Object.hasOwn(OUTFITS, town.data.wearing) ? town.data.wearing : 'town', part = 'outfits', drawing = 0;
const PARTS = { outfits: ['Outfits', () => `${line.filter(town.owns).length} of ${line.length} earned or bought.`], sets: ['Ready-made', () => 'Forty whole outfits, off the peg.'], make: ['Make your own', () => 'Every piece, print and colour.'], face: ['Hair and face', () => 'All free. Changes stick as you make them.'] };
const mirror = createMirror({
  storage, business, town, dollars, calm: () => feel.calm, painting: () => picture(town.data.wearing),
  stage: (pic, near, way) => hang(pic, way, near), bought: dressed, say, go: (to) => { location.hash = `wardrobe/${to}`; },
  noise: (kind) => { sound.unlock(); sound.play(kind, -6); },
});
function wardrobe(to) {
  part = Object.hasOwn(PARTS, to) ? to : 'outfits';
  mirror.close();
  $('room').innerHTML = `<div class="top"><h2>The wardrobe</h2><nav class="parts" aria-label="Parts of the wardrobe">${Object.entries(PARTS).map(([id, [name]]) => `<a href="#wardrobe/${id}" aria-current="${id === part ? 'page' : 'false'}">${name}</a>`).join('')}</nav><p class="lead">${PARTS[part][1]()} He wears your pick around town.</p></div>
    <div class="stage" id="stage"><img class="who" alt="" width="720" height="1080">${['outfits', 'sets'].includes(part) ? '<button class="turn" data-step="-1" aria-label="Previous outfit">‹</button><button class="turn" data-step="1" aria-label="Next outfit">›</button>' : ''}</div>
    <div class="panel" id="panel">${part === 'outfits' ? `<div class="label" id="label" aria-live="polite"></div>
    <div class="rail">${line.map((id) => `<button data-outfit="${id}" class="${town.owns(id) ? '' : 'locked'}" aria-label="${OUTFITS[id].name}"><i style="background-position-x:${(RACK.indexOf(picture(id)) / (RACK.length - 1)) * 100}%"></i>${town.owns(id) ? fresh(`outfit:${id}`) : ''}</button>`).join('')}</div>` : ''}</div>`;
  for (const b of $('room').querySelectorAll('[data-outfit]')) b.addEventListener('click', () => tryOn(b.dataset.outfit));
  for (const b of $('room').querySelectorAll('[data-step]')) b.addEventListener('click', () => step(Number(b.dataset.step)));
  let from = null;
  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => { from = e.clientX; });
  stage.addEventListener('pointerup', (e) => { if (from !== null && Math.abs(e.clientX - from) > 40) step(e.clientX < from ? 1 : -1); from = null; });
  stage.addEventListener('pointercancel', () => { from = null; });
  if (part !== 'outfits') { mirror.open(part, $('panel')); return; }
  tryOn(shown, false);
  box.look(line.filter(town.owns).map((id) => `outfit:${id}`));
}
/** Bring a new picture on to the stage. */
function hang(pic, way = 0, near = false) {
  const old = $('stage')?.querySelector('.who'); if (!old) return;
  pic.classList.add('who'); pic.classList.toggle('near', near); old.replaceWith(pic);
  if (way && !feel.calm) pic.animate([{ transform: `translateX(${way * 34}%) rotate(${way * 3}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
}
function step(by) { if (part !== 'outfits') { mirror.step(by); return; } tryOn(line[(line.indexOf(shown) + by + line.length) % line.length]); }
async function tryOn(id, noisy = true) {
  const way = Math.sign(line.indexOf(id) - line.indexOf(shown)) || 1;
  shown = id;
  if (noisy) { sound.unlock(); sound.play('pop', -6); }
  tag();
  const mine = ++drawing;
  let next = await mirror.wearing(picture(id)).catch(() => null);
  if (next) { next = inStyle(next); next.setAttribute('role', 'img'); next.setAttribute('aria-label', `The pharmacist wearing ${OUTFITS[id].name}`); } else { next = new Image(720, 1080); next.src = portrait(id); next.alt = `The pharmacist wearing ${OUTFITS[id].name}`; await next.decode().catch(() => {}); }
  if (mine !== drawing || part !== 'outfits' || !$('stage')) return; // moved on while it loaded
  hang(next, noisy ? way : 0);
  for (const n of [1, line.length - 1]) new Image().src = portrait(line[(line.indexOf(id) + n) % line.length]); // so the next swipe is instant
}
/** The name, and what to do about it. */
function tag() {
  const id = shown, o = OUTFITS[id], own = town.owns(id), on = town.data.wearing === id;
  $('stage').classList.toggle('locked', !own);
  $('label').innerHTML = `<h3>${o.name}</h3><p>${o.blurb}</p>${on ? '<button class="go" disabled>Wearing it</button>' : own ? '<button class="go" id="wear">Put it on</button>'
    : o.cost ? `<button class="go" id="buy" ${business.cash < o.cost ? 'disabled' : ''}>${business.cash < o.cost ? `Costs ${dollars(o.cost)}` : `Buy for ${dollars(o.cost)}`}</button>` : `<div class="how"><b>${earnText(o.earn)}</b>${towards(o.earn)}</div>`}`;
  for (const b of $('room').querySelectorAll('[data-outfit]')) {
    b.setAttribute('aria-pressed', b.dataset.outfit === id);
    b.classList.toggle('locked', !town.owns(b.dataset.outfit));
    if (b.dataset.outfit === id) b.parentElement.scrollTo({ left: b.offsetLeft - (b.parentElement.clientWidth - b.clientWidth) / 2, behavior: feel.calm ? 'auto' : 'smooth' });
  }
  $('wear')?.addEventListener('click', () => { town.wear(id); dressed(); });
  $('buy')?.addEventListener('click', () => { if (town.buy(id, business)) dressed(); });
}
function dressed() {
  sound.unlock(); sound.play('buy');
  till(); earned(settle(storage)); if (part === 'outfits') tag();
  $('stage').classList.remove('lit'); void $('stage').offsetWidth; $('stage').classList.add('lit');
}

// ---- Pets -------------------------------------------------------------------------
const mug = (id, pose) => `background-image:url(assets/battle/pet-${id}.webp);background-position-x:${pose * 20}%`;
function pets() {
  const all = [...Object.keys(PETS)].sort((a, b) => roster.has(b) - roster.has(a));
  const badge = (id) => {
    const p = petText[id], have = roster.has(id), leads = roster.active === id, waits = roster.onCall === id, owner = world.battler.rivals.find((r) => r.pet === id);
    const xp = have ? roster.pet(id).xp : 0, g = gradeOf(xp), up = GRADES[g + 1];
    return `<article class="badge ${have ? '' : 'locked'} ${leads ? 'leads' : ''}"><div class="mug" style="${mug(id, leads ? 5 : 0)}"></div>${have ? fresh(`pet:${id}`) : ''}
      <h3>${p.name}</h3><p class="kind">${p.species}${have ? `, ${GRADES[g].title}` : ''}</p>
      ${have ? `<p>${p.bio}</p>${up ? `${bar(xp - GRADES[g].xp, up.xp - GRADES[g].xp)}<small>${up.xp - xp} experience to ${up.title}</small>` : '<small>Top of the ladder</small>'}
        <div class="jobs"><button data-lead="${id}" aria-pressed="${leads}">${leads ? 'Leading' : 'Lead'}</button>${leads ? '' : `<button data-call="${id}" aria-pressed="${waits}">${waits ? 'On call' : 'Put on call'}</button>`}</div>`
    : PET_PRIZES[id] ? `<div class="how"><b>${earnText(PET_PRIZES[id])}</b>${towards(PET_PRIZES[id])}</div>` : `<div class="how"><b>Beat ${owner.name} in ${world.battler.name}</b></div>`}</article>`;
  };
  $('room').innerHTML = `<h2>The pet interns</h2><p class="lead">${roster.pets.length} of ${all.length} hired. The leader follows him round town and goes first in ${world.battler.name}.</p><div class="badges">${all.map(badge).join('')}</div>`;
  for (const b of $('room').querySelectorAll('[data-lead]')) b.addEventListener('click', () => { roster.lead(b.dataset.lead); sound.unlock(); sound.play('squawk', b.dataset.lead === 'repeat' ? 2 : -5); again(`[data-lead="${b.dataset.lead}"]`); });
  for (const b of $('room').querySelectorAll('[data-call]')) b.addEventListener('click', () => { roster.standBy(roster.onCall === b.dataset.call ? null : b.dataset.call); sound.unlock(); sound.play('pop'); again(`[data-call="${b.dataset.call}"]`); });
  box.look(roster.pets.map((id) => `pet:${id}`));
}
function again(focus) { box = openCollection(storage); pets(); $('room').querySelector(focus)?.focus({ preventScroll: true }); }

// ---- Trophies -----------------------------------------------------------------------
const SPOT = Object.fromEntries(TROPHIES.map((t, i) => [t.id, i]));
/** Where a trophy is in the picture: nine across, three rows to a grade. */
const cup = (id, grade) => `background-position:${(SPOT[id] % 9) * 12.5}% ${(((Math.max(1, grade) - 1) * 3 + Math.floor(SPOT[id] / 9)) / 8) * 100}%`;
function trophies() {
  const all = shelf(storage), got = [1, 2, 3].map((g) => all.filter((t) => box.medals[t.id] >= g).length);
  const row = (list) => `<div class="shelf">${list.map((t) => { const g = box.medals[t.id]; return `<button class="cup ${g ? '' : 'locked'}" data-cup="${t.id}"><i style="${cup(t.id, g)}"></i><b>${t.name}</b><small>${g ? GRADE_NAMES[g] : 'Not yet'}</small>${g ? fresh(`cup:${t.id}:${g}`) : ''}</button>`; }).join('')}</div>`;
  $('room').innerHTML = `<h2>The good cabinet</h2><p class="lead">${box.medalCount} of ${all.length * 3} medals: ${got[2]} gold, ${got[1]} silver and ${got[0]} bronze.</p>
    <h3>The games</h3>${row(all.filter((t) => t.game))}<h3>The business</h3>${row(all.filter((t) => !t.game))}`;
  for (const b of $('room').querySelectorAll('[data-cup]')) b.addEventListener('click', () => inspect(b.dataset.cup));
  box.look(all.filter((t) => box.medals[t.id]).map((t) => `cup:${t.id}:${box.medals[t.id]}`));
}
function inspect(id) {
  const t = TROPHIES[SPOT[id]], g = box.medals[id], page = t.game && pageFor(t.game), card = document.createElement('dialog'), back = document.activeElement;
  sound.unlock(); sound.play('pop', g * 3);
  card.setAttribute('aria-label', t.name);
  card.innerHTML = `<div class="cup ${g ? '' : 'locked'}"><i style="${cup(id, g)}"></i></div><h3>${t.name}</h3><p>${t.game ? `${world.mode(t.game).name}. ` : ''}${g ? t.blurb : 'An empty space, dusted weekly.'}</p>
    <ul>${t.need.map((need, i) => `<li class="${g > i ? 'on' : ''}"><b>${GRADE_NAMES[i + 1]}</b><span>${t.ask[i]}</span>${g > i ? '<small>Done</small>' : `${bar(box.progress[id][i], need)}<small>${Math.min(box.progress[id][i], need).toLocaleString('en-AU')} of ${need.toLocaleString('en-AU')}</small>`}</li>`).join('')}</ul>
    <div class="ways">${page ? `<a class="go" href="${page}">Play ${world.mode(t.game).name}</a>` : ''}<button class="go quiet">Close</button></div>`;
  card.addEventListener('click', (e) => { if (e.target === card || e.target.closest('button')) card.close(); });
  card.addEventListener('close', () => { card.remove(); back?.focus?.({ preventScroll: true }); });
  document.body.append(card);
  card.showModal();
}

// ---- Getting about ------------------------------------------------------------------
const ROOMS = { today: ['Today', today], wardrobe: ['Wardrobe', wardrobe], pets: ['Pets', pets], trophies: ['Trophies', trophies] };
const NEWS_IN = { outfit: 'wardrobe', pet: 'pets', trophy: 'trophies' };
function till() { $('cash').textContent = dollars(business.cash); }
let timer = 0;
/** A short word at the foot of the screen, with a way to take it back. */
function say(text, action, run) {
  $('news').innerHTML = `<span>${text}</span>${action ? `<button>${action}</button>` : ''}`;
  $('news').className = 'on';
  $('news').querySelector('button')?.addEventListener('click', () => { $('news').className = ''; run(); });
  clearTimeout(timer);
  timer = setTimeout(() => { $('news').className = ''; }, 6000);
}
/** Say what has just been earned, and put a dot on the door it is behind. */
function earned(list) {
  if (!list.length) return;
  box = openCollection(storage);
  for (const n of list) if (NEWS_IN[n.type]) document.querySelector(`[data-room="${NEWS_IN[n.type]}"]`)?.classList.add('fresh');
  $('news').innerHTML = headlines(list).map((l) => `<span>${l}</span>`).join('');
  $('news').className = 'on';
  sound.play('sting-cured');
  clearTimeout(timer);
  timer = setTimeout(() => { $('news').className = ''; }, 6000);
}
function enter(hash, focus = true) {
  const [name, to] = hash.split('/'), was = document.body.dataset.room, at = Object.hasOwn(ROOMS, name) ? name : 'today';
  box = openCollection(storage);
  document.body.dataset.room = at;
  for (const b of document.querySelectorAll('[data-room]')) if (b !== document.body) { b.setAttribute('aria-current', b.dataset.room === at ? 'page' : 'false'); if (b.dataset.room === at) b.classList.remove('fresh'); }
  ROOMS[at][1](to);
  if (was === at && to) { $('room').querySelector(`.parts [href$="/${to}"]`)?.focus({ preventScroll: true }); return; }
  scrollTo(0, 0);
  if (focus) $('room').focus({ preventScroll: true });
}
$('doors').innerHTML = Object.entries(ROOMS).map(([id, [name]]) => `<a href="#${id}" data-room="${id}">${name}</a>`).join('');
addEventListener('hashchange', () => enter(location.hash.slice(1)));
addEventListener('pointerdown', () => { sound.unlock(); sound.music('town-indoors'); }, { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.hush(); else sound.unlock(); });
addEventListener('keydown', (e) => { if (document.body.dataset.room === 'wardrobe' && ['outfits', 'sets'].includes(part) && !document.querySelector('dialog') && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
// The Back button can bring back this page as it was left, before the last game.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

till();
for (const [type, room] of Object.entries(NEWS_IN)) {
  const keys = { outfit: line.filter(town.owns).map((id) => `outfit:${id}`), pet: roster.pets.map((id) => `pet:${id}`), trophy: shelf(storage).filter((t) => box.medals[t.id]).map((t) => `cup:${t.id}:${box.medals[t.id]}`) }[type];
  if (keys.some(isNew)) document.querySelector(`#doors [data-room="${room}"]`).classList.add('fresh');
}
enter(location.hash.slice(1), false);
earned(news);
