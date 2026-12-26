// Out and about in Brisbane. opts: walk (one of players/walks.js: orders, river,
// markets, busway, bay, cliffs, bridge, gardens, hills, mountain, valley), manner:
// 'stroll' takes it slowly and stops to look and chat, 'rounds' goes after every
// zombie he sees, 'dash' is late for something. quiet: true leaves out the talking
import { PLACES, INTERN_SPOTS, RIVAL_SPOTS } from '../../town/layout.js';
import { nearestFree, route } from '../../town/walk.js';
import { WALKS } from '../players/walks.js';

export const loaded = () => window.town && document.getElementById('start');
const WAYS = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };
const REACH = 84, STROLL = 58;

export default async function play({ opts, rng, each, until, wait, key, left, ready, $ }) {
  const { hero, folk, grid, view, walkTo } = window.town, walk = WALKS[opts.walk] ?? WALKS.river;
  const manner = opts.manner ?? 'stroll', door = PLACES.find((p) => p.id === walk.to);
  const canvas = $('#town'), talk = $('#talk'), far = (p, q = hero) => Math.hypot(p.x - q.x, p.y - q.y);

  // ---- Getting there ------------------------------------------------------------
  await wait(0.2);
  $('#start').click();
  await until(() => !$('#hud').hidden, 20);
  Object.assign(hero, nearestFree(grid, ...walk.from), { face: Math.PI / 2 });
  const line = [{ x: walk.from[0], y: walk.from[1] }, ...walk.steps.map(({ at: [x, y] }) => ({ x, y })), door];
  crowd();
  await wait(1.6); // the ground is painted as he gets to it, and Repeat has to catch up
  ready();

  /** The town only has so many zombies. Half of them happen to be out along his way today. */
  function crowd() {
    const way = line.flatMap((p, i) => (i ? route(grid, line[i - 1], p) ?? [] : []));
    const spots = [];
    let since = 0, was = line[0];
    for (const p of way) {
      const d = far(p, was);
      for (let at = 0; at < d; at += 10) { since += 10; if (since > 230) { since = rng() * 90; spots.push({ x: was.x + ((p.x - was.x) * at) / d, y: was.y + ((p.y - was.y) * at) / d }); } }
      was = p;
    }
    const about = folk.folk.filter((z) => !z.guards && z.kind === 'zombie');
    for (const s of spots.slice(0, 13)) {
      const z = about.shift(), at = nearestFree(grid, s.x + (rng() - 0.5) * 150, s.y + (rng() - 0.5) * 90);
      if (z && at && far(at) > 90) Object.assign(z, at, { home: { ...at }, goal: null });
    }
  }

  // ---- His feet -------------------------------------------------------------------
  let pace = 'run';
  each(() => { if (pace === 'walk') hero.pace = Math.min(hero.pace, STROLL); });
  let shifted = false;
  function shift(down) {
    if (down === shifted) return;
    shifted = down;
    canvas.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: 'Shift', code: 'ShiftLeft', shiftKey: down, bubbles: true }));
  }
  function gait(how = 'run') {
    if (left() < 0) how = 'sprint';
    else if (manner === 'dash') how = how === 'walk' ? 'run' : 'sprint';
    else if (manner === 'rounds' && how === 'walk') how = 'run';
    else if (manner === 'stroll' && how === 'sprint' && left() > 45 && rng() < 0.5) how = 'run';
    pace = how;
    shift(how === 'sprint');
  }
  const still = () => !hero.going;
  /** A tap on the street, with nothing to see. The game does the rest. */
  function tap(x, y) {
    const at = view.toScreen(x, y);
    for (const [type, buttons] of [['pointerdown', 1], ['pointerup', 0]]) canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 78, pointerType: 'touch', isPrimary: true, button: 0, buttons, clientX: at.x, clientY: at.y }));
  }
  let reload = 0;
  each((dt) => { reload -= dt; });
  /** Doses someone in reach, on the move or not. */
  function cure(only = () => true) {
    if (reload > 0 || !talk.hidden) return false;
    const under = (x, y) => folk.folk.filter((p) => Math.abs(x - p.x) < 15 && y < p.y + 8 && y > p.y - 56).sort((a, b) => b.y - a.y)[0];
    const z = folk.folk.filter((p) => p.kind === 'zombie' && only(p) && Math.hypot(p.x - hero.x, (p.y - hero.y) * 1.2) < REACH && under(p.x, p.y - 20) === p).sort((a, b) => far(a) - far(b))[0];
    if (!z) return false;
    reload = 0.34 + rng() * 0.16;
    tap(z.x, z.y - 20);
    return true;
  }
  /** Goes there, dosing whoever he passes. */
  async function go(x, y, how) {
    if (!talk.hidden) await chat();
    const to = nearestFree(grid, x, y) ?? { x, y };
    for (let tries = 0; tries < 4; tries++) {
      let there = false, moved = window.watching.now, was = { x: hero.x, y: hero.y };
      const now = () => window.watching.now;
      gait(how);
      walkTo(to, () => { there = true; });
      await until(() => {
        if (far(was) > 5) { was = { x: hero.x, y: hero.y }; moved = now(); }
        if (left() < 0 && pace !== 'sprint') gait('sprint');
        cure();
        return there || !talk.hidden || now() - moved > 0.45;
      }, 25);
      if (!talk.hidden) await chat();
      if (there || far(to) < 8) return true;
      // Caught on a corner: a step to one side, and on
      const a = rng() * 6.28, by = nearestFree(grid, hero.x + Math.cos(a) * 26, hero.y + Math.sin(a) * 26);
      if (by) { walkTo(by); await wait(0.3); }
    }
    return false;
  }

  // ---- Stopping for people -----------------------------------------------------------
  /** Reads what is said, at the speed people read, and says no to a fight. */
  async function chat() {
    if (!await until(() => !talk.hidden, 0.5)) return false;
    shift(false);
    const began = window.watching.now;
    while (!talk.hidden) {
      const said = talk.querySelector('p');
      const long = said.textContent;
      if (window.watching.now - began > 5) talk.click(); // the whole line at once
      await until(() => talk.hidden || !talk.querySelector('.more').hidden || talk.querySelector('.choices').firstChild, 6);
      if (talk.hidden) break;
      // Nobody came to watch him talk all day
      await wait(window.watching.now - began > 5 ? 1.1 : Math.min(2.4, 0.75 + said.textContent.length * 0.022));
      const no = talk.querySelector('.choices button:last-child');
      if (no) no.click(); else talk.click();
      await until(() => talk.hidden || said.textContent !== long, 0.3);
    }
    return true;
  }
  const act = () => key(' ', 0.05);
  async function meet(who) {
    const [x, y] = INTERN_SPOTS[who] ?? RIVAL_SPOTS[who];
    // Anybody hanging about is seen to first
    await until(() => !cure() && reload < 0, 4);
    if (Math.hypot(hero.x - x, hero.y - y) > 26) await go(x, y + 14, 'walk');
    hero.face = Math.atan2(y - hero.y, x - hero.x);
    await wait(0.25);
    await act();
    await chat();
  }
  /** Hemmed in by zombies. Round them he goes, one after another. */
  async function save(who) {
    const [x, y] = INTERN_SPOTS[who];
    for (let n = 0; n < 30 && folk.guarded(who); n++) {
      const z = folk.folk.filter((p) => p.guards === who && p.kind === 'zombie').sort((a, b) => far(a) - far(b))[0];
      if (far(z) > 66) { gait('run'); walkTo({ x: z.x + (hero.x - z.x) * 0.5, y: z.y + (hero.y - z.y) * 0.5 }); await until(() => far(z) < 60 || still(), 1.2); }
      if (!cure((p) => p.guards === who)) cure();
      await until(() => reload < 0, 1);
      // Never stand in one place for long
      if (n % 3 === 2) { const a = Math.atan2(hero.y - y, hero.x - x) + 0.9; gait('run'); walkTo(nearestFree(grid, x + Math.cos(a) * 58, y + Math.sin(a) * 40) ?? hero); }
    }
    await wait(0.4);
    await meet(who);
    hero.face = Math.PI / 2;
    await wait(0.5);
  }
  async function look([way, s]) {
    shift(false);
    hero.face = WAYS[way];
    const end = window.watching.now + s * (manner === 'dash' ? 0.5 : manner === 'rounds' ? 0.7 : 1);
    await until(() => { if (cure()) hero.face = WAYS[way]; return window.watching.now > end; }, 5);
  }
  /** The nearest one worth crossing the road for. */
  const patient = (most, near = 1e9) => folk.folk.filter((z) => z.kind === 'zombie' && !z.guards && far(z) < most && far(z, door) < near && far(z) > REACH && Math.abs(z.y - hero.y) < 120).sort((a, b) => far(a) - far(b))[0];
  async function rounds(most, near) {
    const z = patient(most, near);
    if (!z) return false;
    await go(z.x + (hero.x - z.x) * 0.3, z.y + (hero.y - z.y) * 0.3, manner === 'stroll' ? 'run' : 'sprint');
    await until(() => { cure(); return z.kind !== 'zombie' || far(z) > REACH + 30; }, 3);
    // They're much better company now
    if (z.kind === 'customer' && !z.gone && manner !== 'dash' && rng() < 0.6) { await go(z.x, z.y + 6, 'walk'); if (far(z) < 26 && !folk.target(hero)) { await act(); if (!await chat()) await wait(1.5); } }
    return true;
  }

  // ---- The walk ------------------------------------------------------------------------
  /** Roughly how long the rest would take, to know what to leave out. */
  const rest = (i) => line.slice(i + 1).reduce((n, p, k) => n + far(p, line[i + k]) / 105, 0) + walk.steps.slice(i).reduce((n, s) => n + (s.save ? 13 : s.talk ? 7 : s.look ? 1.8 : s.sign ? 3 : 0), 0);
  for (const [i, step] of walk.steps.entries()) {
    const late = left() < rest(i);
    if (late && step.spare) continue;
    await go(...step.at, step.how);
    if (left() < 2 && !step.save) continue;
    if (step.look && !(late && manner === 'dash')) await look(step.look);
    if (step.save && folk.guarded(step.save)) await save(step.save);
    else if (step.save || (step.talk && !opts.quiet && !(late && rng() < 0.5))) await meet(step.save ?? step.talk);
    if (step.sign && !opts.quiet && !late) { await until(() => !cure() && reload < 0, 3); await act(); await chat(); }
    if (manner !== 'dash' && left() > rest(i) + (manner === 'rounds' ? 4 : 9)) await rounds(manner === 'rounds' ? 260 : 170);
  }
  // Time to spare: whoever still needs him nearby
  for (let n = 0; n < 8 && left() > 7; n++) {
    if (await rounds(420, 330)) continue;
    const a = rng() * 6.28, to = nearestFree(grid, door.x + Math.cos(a) * 190, door.y + 60 + Math.sin(a) * 90);
    if (to) await go(to.x, to.y, 'run');
    await look([['up', 'down', 'left', 'right'][Math.floor(rng() * 4)], 0.9]);
  }
  await go(door.x, door.y + 4, 'run');
  shift(false);
  hero.face = WAYS.up;
  await wait(0.9);
}
