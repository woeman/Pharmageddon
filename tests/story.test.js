import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHAPTERS, FINALE, noteStory, openStory, RIVALS, SCRAPS, STORY, storyProgress } from '../src/shared/story.js';
import { openBusiness } from '../src/shared/economy.js';
import { storyDoors } from '../src/shared/modes.js';
import { settle, readLine } from '../src/story/scene.js';
import { GESTURES, guess, isGesture, sample } from '../src/shared/gesture.js';
import { pictureFor } from '../src/story/figure.js';
import { isMood } from '../src/story/own.js';
import { createManners, RIVAL_MANNERS } from '../src/town/manners.js';
import { backdrop, known, PLACE_NAMES, portrait, POSES } from '../src/story/cast.js';
import { INTERN_SPOTS, PLACES, SIGN_SPOTS, START } from '../src/town/layout.js';
import { buildGrid, nearestFree, route, scatterTrees } from '../src/town/walk.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const script = json('data/story.json'), audio = json('assets/audio/audio.json'), atlas = json('assets/town/atlas.json'), world = json('data/world.json');
const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const beatIt = (storage) => storage.setItem('pharmageddon.battle.v1', JSON.stringify({ beaten: { bulk: 1 } }));

test('the whole story can be played in order, from the first scene to the last', () => {
  const storage = memory(), story = openStory(storage), business = openBusiness(storage);
  beatIt(storage);
  for (const [i, id] of CHAPTERS.entries()) {
    assert.equal(story.chapter, id);
    assert.equal(story.beat, 'open', id);
    business.bank(id, { cash: 5, cures: 5, takings: 5 });
    story.refresh();
    assert.equal(story.beat, 'open', `${id}: a game played before its scene doesn't count yet`);
    story.opened();
    assert.equal(story.beat, 'play', id);
    business.bank(id, { cash: 5, cures: 5, takings: 5 });
    if (id === 'finale') { story.refresh(); assert.equal(story.beat, 'play', 'he has to be cured'); storage.setItem(FINALE, '{"won":true}'); }
    story.refresh();
    assert.equal(story.beat, 'close', id);
    story.closed();
    assert.equal(storyProgress(storage).done.length, i + 1);
  }
  assert.ok(story.finished);
  assert.equal(story.beat, 'over');
  assert.equal(story.part, 4);
  noteStory(storage, 'siege');
  assert.ok(openStory(storage).finished);
});

test('walking straight out of a game does not finish its chapter', () => {
  const storage = memory(), story = openStory(storage);
  story.opened();
  openBusiness(storage).bank('siege', { cash: 0, cures: 0, takings: 0 });
  story.refresh();
  assert.equal(story.beat, 'play');
});

test('the battle chapter waits for a win', () => {
  const storage = memory({ [STORY]: JSON.stringify({ done: CHAPTERS.slice(0, 3), seen: true, played: true }) });
  assert.equal(openStory(storage).beat, 'play');
  beatIt(storage);
  assert.equal(openStory(storage).beat, 'close');
});

test('a damaged save is mended and never breaks the town', () => {
  for (const bad of ['', 'null', '[]', '7', '{', '{"done":7,"flags":[],"allies":"x","errands":{"bulk":-1,"nobody":2},"scraps":[99,"a",3,3],"read":{}}', '{"done":["finale","siege"]}']) {
    const story = openStory(memory({ [STORY]: bad }));
    assert.ok(CHAPTERS.includes(story.chapter), bad);
    assert.ok(story.scraps.every((n) => n < SCRAPS));
    assert.deepEqual(story.allies, []);
  }
  assert.deepEqual(openStory(memory({ [STORY]: '{"done":["siege","fling"]}' })).done, ['siege'], 'chapters come in order');
  assert.equal(openStory(null).beat, 'open', 'and without storage');
});

const scenes = [...script.chapters.flatMap((c) => [[`${c.id} open`, c.open], [`${c.id} close`, c.close]]), ['secret', script.secret],
  ...Object.entries(script.errands).flatMap(([id, e]) => [[`${id} end`, e.end], ...e.steps.filter((s) => s.beats).map((s) => [`${id} step`, s.beats])])];
const every = (beats) => beats.flatMap((b) => [b, ...every(b.beats ?? []), ...(b.options ?? []).flatMap((o) => every(o[2]))]);
const onDisk = (href) => existsSync(fileURLToPath(href));

test('every person, place and sound in the script exists', () => {
  for (const id of PLACE_NAMES) for (const tall of [true, false]) assert.ok(onDisk(backdrop(id, tall)), id);
  for (const [name, beats] of scenes) {
    for (const b of every(beats)) {
      if (!Array.isArray(b)) {
        if (b.bg) assert.ok(PLACE_NAMES.includes(b.bg), `${name}: ${b.bg}`);
        for (const s of [b.music, b.sfx]) if (s) assert.ok(audio[s], `${name}: ${s}`);
        continue;
      }
      const { who, text } = readLine(b);
      assert.ok(known(who) && (!who || script.cast[who]), `${name}: ${who}`);
      assert.ok((b.length === 2 || isGesture(b[1])) && typeof text === 'string' && text.length < 260, `${name}: ${text}`);
      for (const stage of [1, 2, 3, 4]) { const p = who && portrait(who, stage); if (p) assert.ok(onDisk(p.url), `${name}: ${who}`); }
    }
  }
});

test('there is a chapter for every step, at a real place, with a game behind it', () => {
  assert.deepEqual(script.chapters.map((c) => c.id), CHAPTERS);
  for (const c of script.chapters) {
    assert.ok(PLACES.some((p) => p.id === c.place), c.place);
    assert.ok(existsSync(new URL(`../${storyDoors(c.id)}`, import.meta.url)), c.id);
    assert.ok(c.id === 'battle' || world.modes.some((m) => m.id === c.id), c.id);
  }
  for (const m of [...script.voicemails, ...script.chat, ...script.letters]) assert.ok(CHAPTERS.includes(m.after), m.after);
  assert.deepEqual(Object.keys(script.errands).sort(), [...RIVALS].sort());
  assert.equal(script.scraps.length, SCRAPS);
  assert.equal(script.gossip.length, 5);
  assert.equal(script.signs.length, 5);
});

test("nobody says the hero's name before he does", () => {
  const last = script.chapters.at(-1);
  const early = { ...script, chapters: [...script.chapters.slice(0, -1), { ...last, close: [] }], gossip: script.gossip.slice(0, 4), signs: script.signs.slice(0, 4) };
  for (const list of ['voicemails', 'chat', 'letters']) early[list] = script[list].filter((m) => m.after !== 'finale');
  early.rivals = Object.values(script.rivals).flat().filter(([after]) => after !== 'finale');
  assert.equal(/.{30}se-on.{20}/i.exec(JSON.stringify(early))?.[0], undefined);
  assert.match(JSON.stringify(last.close), /Do Se-on/);
});

test('conditions are settled before a scene starts', () => {
  const story = openStory(memory());
  story.befriend('heritage'); story.choose('dazza', 'kind');
  const beats = [['', 'a'], { when: 'ally.heritage', beats: [['', 'b'], { when: '!ally.heritage', beats: [['', 'c']] }] }, { when: 'dazza=kind', beats: [['', 'd']] }, { when: 'dazza=stern', beats: [['', 'e']] }];
  assert.equal(settle(beats, story.holds).map((b) => b[1]).join(''), 'abd');
});

test('every scrap and favour can be walked to', () => {
  const size = (n) => atlas.things[n].slice(2), grid = buildGrid(size, scatterTrees(size));
  const spots = [...script.scraps.map((s) => s.at), ...Object.values(script.errands).flatMap((e) => e.steps.filter((s) => s.at).map((s) => s.at)), [942, 690]];
  for (const at of spots) {
    const free = nearestFree(grid, ...at);
    assert.ok(free && Math.hypot(free.x - at[0], free.y - at[1]) < 40, `${at} has room to stand`);
    assert.ok(route(grid, START, free), `${at} can be reached`);
  }
  for (const s of script.scraps) for (const [x, y] of [...SIGN_SPOTS, ...Object.values(INTERN_SPOTS)]) assert.ok(Math.hypot(x - s.at[0], y - s.at[1]) > 20, `${s.at} isn't on top of something else`);
});

test('everyone who talks has been drawn doing it', () => {
  const there = (p) => existsSync(fileURLToPath(p.url));
  for (const [who, [, looks]] of Object.entries(POSES)) for (const look of looks) assert.ok(existsSync(new URL(`../assets/story/poses/${who}-${look}.webp`, import.meta.url)), `${who} ${look}`);
  for (const id of ['hero', 'founder', 'repeat', 'gus', 'juno', ...RIVALS, ...Object.keys(INTERN_SPOTS).map((n) => n.toLowerCase())]) {
    const seen = new Set();
    for (const gesture of Object.keys(GESTURES)) for (let stage = 1; stage <= 4; stage++) { const p = pictureFor(id, stage, gesture); assert.ok(there(p), `${id} ${gesture}`); if (stage === 1) seen.add(p.look); }
    assert.ok(seen.size >= (id === 'repeat' ? 6 : 8), `${id} only has ${seen.size} poses`);
  }
});

test('the founder stays green until he is cured', () => {
  const tan = ['proud', 'think', 'shrug', 'warm', 'show', 'sorry'];
  const scene = (id, half) => settle(script.chapters.find((c) => c.id === id)[half], () => true);
  const said = [...scene('match', 'open'), ...scene('glide', 'close'), ...scene('finale', 'open')].filter((b) => Array.isArray(b) && b[0] === 'founder');
  assert.ok(said.length >= 6);
  for (const b of said) assert.ok(!tan.includes(pictureFor('founder', 1, readLine(b).gesture).look), b.at(-1));
});

test('gestures suit the words, start and end standing up, and wear off', () => {
  assert.equal(guess('Hello there.'), 'wave');
  assert.equal(guess('Sorry about the arm.'), 'sorry');
  for (const line of [...world.town.gossip, ...Object.values(script.gossip).flat(), '', 'WHY']) { assert.ok(isGesture(guess(line)), line); assert.equal(guess(line), guess(line)); }
  assert.ok(new Set(world.town.gossip.map(guess)).size >= 4, 'the street has some variety');
  for (const name of Object.keys(GESTURES)) assert.ok(isMood(name), `the player's own hero can't ${name}`);
  for (const name of Object.keys(GESTURES)) for (const t of [0, 0.1, 0.5, 9]) for (const v of Object.values(sample(name, t))) assert.ok(Number.isFinite(v), name);
  for (const r of world.battler.rivals) for (const when of Object.keys(r.lines)) assert.ok(isGesture(RIVAL_MANNERS[r.id][when]), `${r.id} ${when}`);
  let now = 0;
  const manners = createManners(() => now);
  manners.start('priya', 'wave', 2);
  now = 0.2;
  assert.ok(manners.of('priya').mark);
  assert.equal(manners.of('mack'), null);
  now = 2.1;
  assert.equal(manners.of('priya'), null);
});
