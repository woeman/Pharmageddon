import test from 'node:test';
import assert from 'node:assert/strict';
import { createFight, step, retry, askForHelp, useSpecial, setWidth, target, giant, badge, patience, fieldWidth } from '../src/modes/finale/sim.js';
import { FIELD, HERO, PHASES, RIVALS } from '../src/modes/finale/config.js';
import { play, TICK } from '../tools/finale.js';

/** Let time pass, and hand back what happened. */
function run(g, seconds, each) {
  const told = [];
  for (let t = 0; t < seconds; t += TICK) { each?.(g); step(g, TICK); told.push(...g.events.splice(0)); }
  return told;
}
const immortal = (g) => { g.hero.safe = 9; };
const until = (g, done, most = 90, each = immortal) => { const told = []; for (let t = 0; t < most && !done(g); t += TICK) told.push(...run(g, TICK / 2, each)); assert.ok(done(g), `still ${g.stage} in phase ${g.phase}`); return told; };
const fighting = (options) => { const g = createFight(options); until(g, () => g.stage === 'fight'); g.hero.safe = 0; return g; };

test('the field fits narrow phones and wide windows', () => {
  assert.equal(fieldWidth(300, 900), FIELD.narrow);
  assert.equal(fieldWidth(3000, 900), FIELD.wide);
  assert.equal(Math.round(fieldWidth(390, 844)), 462);
});

test('nothing is thrown until the phase has been introduced', () => {
  const g = createFight({});
  run(g, 3);
  assert.equal(g.stage, 'intro');
  assert.equal(g.stuff.length, 0);
  assert.equal(g.shots.length, 0);
});

test('while his bottle has a label he drinks himself better, and can\'t be finished', () => {
  const g = fighting({ seed: 3 });
  g.health = 5; g.aim = { x: 40, y: 868 }; g.hero.x = 40;
  g.drink = { state: 'idle', t: 0 };
  const told = run(g, 3, immortal);
  assert.ok(told.some((e) => e.type === 'glug'));
  assert.ok(g.health > 15);
  for (let i = 0; i < 60; i++) useSpecialOn(g);
  assert.equal(g.stage, 'fight');
});
function useSpecialOn(g) { g.charge = 1; g.strips = g.strips.map((s) => Math.max(s, 40)); g.health = 1; useSpecial(g); }

test('doses go for the bottle from underneath it, and for him once it is peeled', () => {
  const g = fighting({ width: 900 });
  g.hero.x = giant(g).bottle.x;
  assert.equal(target(g).what, 'bottle');
  g.strips = [0, 0, 0];
  assert.equal(target(g).what, 'him');
});

test('only the badge can be hit, and then not again for a moment', () => {
  const g = fighting({});
  const at = badge(g), hearts = g.hearts;
  g.stuff = [{ kind: 'cup', id: 1, t: 0, x: at.x, y: at.y + 70, vx: 0, vy: 0, r: 15 }];
  step(g, TICK);
  assert.equal(g.hearts, hearts, 'his boots don\'t count');
  g.stuff = [1, 2].map((id) => ({ kind: 'cup', id, t: 0, x: at.x, y: at.y, vx: 0, vy: 0, r: 15 }));
  step(g, TICK);
  assert.equal(g.hearts, hearts - 1);
  assert.ok(g.hero.safe > 1);
});

test('every line of print leaves gaps he fits through', () => {
  for (const width of [430, 562, 1000, 1500]) {
    const g = fighting({ width, phase: 2, seed: width });
    let lines = 0;
    run(g, 25, () => {
      immortal(g);
      for (const y of new Set(g.stuff.filter((s) => s.kind === 'strip').map((s) => s.y))) {
        const row = g.stuff.filter((s) => s.kind === 'strip' && s.y === y).sort((a, b) => a.x - b.x);
        const edges = [0, ...row.flatMap((s) => [s.x - s.wide / 2, s.x + s.wide / 2]), width];
        let widest = 0;
        for (let i = 0; i < edges.length; i += 2) widest = Math.max(widest, edges[i + 1] - edges[i]);
        assert.ok(widest > HERO.radius * 2 + 50, `${width}: ${widest}`);
        lines++;
      }
    });
    assert.ok(lines > 100);
  }
});

test('catching the clause costs him, and is never wasted', () => {
  const g = fighting({ phase: 2 }), at = badge(g), health = g.health;
  g.stuff = [{ kind: 'clause', id: 1, t: 0, x: at.x, y: at.y, vx: 0, vy: 0, r: 15, wide: 112, legal: true, text: 'VOID IF READ' }];
  g.charge = 0;
  step(g, TICK);
  assert.equal(g.health, health - PHASES[2].clause);
  assert.ok(g.charge > 0);
});

test('shopfronts stop what is thrown, and the cured help', () => {
  const g = fighting({ phase: 3 });
  g.shops = [{ id: 9, x: 200, y: 818, t: 5, land: 1, life: 8, hits: 14, no: 1 }];
  g.stuff = [{ kind: 'cup', id: 1, t: 0, x: 200, y: 690, vx: 0, vy: 200, r: 15 }];
  g.hero.x = 400; g.aim = null;
  run(g, 0.3, immortal);
  assert.ok(!g.stuff.some((s) => s.id === 1));
  const told = until(g, () => g.helpers > 0, 40);
  assert.ok(told.some((e) => e.type === 'cure' && e.pay > 0));
  assert.ok(g.cures > 0 && g.takings > 0);
});

test('nobody comes until he asks, and then everybody does', () => {
  const g = createFight({ phase: 4 });
  until(g, () => g.stage === 'ask');
  run(g, 20);
  assert.equal(g.stage, 'ask', 'it waits as long as he does');
  assert.equal(g.here.length, 0);
  assert.ok(askForHelp(g));
  assert.ok(!askForHelp(g));
  const told = until(g, () => g.here.length === 6 && !g.cut, 80, () => { immortal(g); g.health = g.full; });
  assert.deepEqual(told.filter((e) => e.type === 'arrives').map((e) => e.id), RIVALS.map((r) => r.id));
});

test('he isn\'t cured before everybody has arrived', () => {
  const g = createFight({ phase: 4 });
  until(g, () => g.stage === 'ask'); askForHelp(g);
  until(g, () => g.here.length === 5, 80, () => { immortal(g); g.health = Math.min(g.health, 1); });
  assert.equal(g.stage, 'fight');
  assert.ok(g.health > 0);
});

test('a sworn ally does more', () => {
  const shield = (allies) => { const g = createFight({ phase: 4, allies }); until(g, () => g.stage === 'ask'); askForHelp(g); until(g, () => g.shield > 0, 60); return g.shield; };
  assert.ok(shield({ wellness: true }) > shield({}));
});

test('he spits on the second go, only while the button is held', () => {
  const g = fighting({ phase: 5 });
  const fill = () => until(g, () => g.stage === 'hold', 90, () => { immortal(g); g.aim = { x: giant(g).x, y: 868 }; });
  fill();
  run(g, 5);
  assert.equal(g.stage, 'hold');
  g.holding = true;
  until(g, () => g.stage === 'swallow', 5);
  g.holding = false;
  fill();
  g.holding = true;
  const told = until(g, () => g.stage === 'won', 30);
  for (const type of ['spit', 'shrink', 'won']) assert.ok(told.some((e) => e.type === type), type);
  const { takings } = g;
  run(g, 2);
  assert.equal(g.takings, takings, 'paid once');
});

test('losing goes back to the start of the phase, with what was earned', () => {
  const g = fighting({ phase: 3 });
  g.cures = 5; g.takings = 80; g.hearts = 1; g.time = 100;
  const at = badge(g);
  g.stuff = [{ kind: 'cup', id: 1, t: 0, x: at.x, y: at.y, vx: 0, vy: 0, r: 15 }];
  step(g, TICK);
  assert.equal(g.stage, 'lost');
  retry(g, true);
  assert.deepEqual([g.phase, g.stage, g.cures, g.takings, g.losses], [3, 'intro', 5, 80, 1]);
  assert.equal(g.hearts, patience(g));
  assert.ok(g.hearts > HERO.patience);
  assert.ok(g.full < PHASES[3].health);
});

test('turning the phone keeps him on the roof', () => {
  const g = fighting({ width: 1500 });
  g.hero.x = 1400;
  setWidth(g, 460);
  assert.ok(g.hero.x > 300 && g.hero.x < 460);
});

test('the same seed plays the same fight', () => {
  const once = () => play({ seed: 5, width: 462 });
  assert.deepEqual(once(), once());
});

test('an average player gets through, on a phone and a computer', () => {
  for (const width of [462, 1500]) for (const seed of [1, 2]) {
    const r = play({ player: 'average', width, seed });
    assert.ok(r.won);
    for (const n of Object.values(r.tries)) assert.ok(n <= 4, `${n} tries`);
  }
});
