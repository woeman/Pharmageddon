import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { babble, plan, voiceOf, VOICES, HERO_VOICES } from '../src/shared/voice.js';

const text = readFileSync(new URL('../data/world.json', import.meta.url), 'utf8');
const world = JSON.parse(text);
const words = [...new Set(text.match(/[a-z'’]+/gi).map((w) => w.toLowerCase().replace(/['’]/g, '')))].filter(Boolean);

test('a word always sounds the same, whoever says it', () => {
  assert.deepEqual(babble('Nozombitol'), babble('nozombitol'));
  assert.ok(babble('nozombitol').length > babble('no').length);
  const said = new Set(words.map((w) => babble(w).flat().join('')));
  assert.ok(said.size > words.length * 0.6, 'the language needs more words');
});

test('nothing in the game comes out as something rude', () => {
  for (const w of words) assert.doesNotMatch(babble(w).flat().join(''), /nig|neg|fag|fuk|kunt?$|kok|shit|sit$|tit|dik|penis|rape|wog/, w);
});

test('everyone with a name has a voice of their own', () => {
  const ids = [...world.battler.rivals, ...world.battler.pets].map((p) => p.id).concat(world.interns.map((i) => i.name.toLowerCase()));
  for (const id of ids) assert.ok(VOICES[id], `${id} has no voice`);
  const heard = Object.keys(VOICES).map((id) => { const v = voiceOf(id); return `${v.pitch}/${v.size}/${v.rate}`; });
  assert.equal(new Set(heard).size, heard.length);
  assert.deepEqual(voiceOf('r-bulk'), voiceOf('bulk'));
  assert.deepEqual(voiceOf('repeat-shout'), voiceOf('repeat'));
  assert.deepEqual(voiceOf('local-7'), voiceOf('local-7'));
  assert.notDeepEqual(voiceOf('local-7'), voiceOf('local-8'));
});

test('the pharmacist is smooth, and the player can change how', () => {
  assert.deepEqual(voiceOf('hero').id, 'velvet');
  assert.equal(voiceOf('hero', 'silk').id, 'silk');
  assert.equal(voiceOf('hero', 'gone').id, 'velvet');
  for (const v of HERO_VOICES.filter((h) => h.smooth === 1)) for (const s of plan('hero', 'Take this packet with proper food, twice.', { mine: v.id }).sounds) assert.ok(!'ptksf'.includes(s.start) || !s.start, `${v.id} spits a ${s.start}`);
});

test('long lines trail off, and silence stays silent', () => {
  const long = plan('app', 'I met a customer today. They had a face. I have so many questions about the face. Is it always there? Who looks after it?');
  assert.ok(long.length > 1 && long.length < 5, `${long.length}`);
  assert.equal(plan('hero', '...').length, 0);
  assert.equal(plan('hero', '').length, 0);
  for (const s of long.sounds) assert.ok(s.long > 0 && Number.isFinite(s.pitch) && s.middle);
});
