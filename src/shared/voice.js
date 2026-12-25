// Everyone's talking voice: made-up speech, built live from a buzz, some hiss and
// four filters shaped like a mouth. There are no recordings and nothing to download.
// The language is our own. A word always comes out the same way, so names and
// medicines can be recognised after a while.
import { sound } from './sound.js';

// ---- Who sounds like what ---------------------------------------------------
// pitch in Hz; size of the mouth (over 1 is smaller and brighter); rate in
// syllables a second; range is how much the tune moves; breath, rasp and smooth from
// 0 to 1 (smooth voices slide from sound to sound and never spit a consonant).
// `end` is how many semitones every sentence finishes up or down by.
const PLAIN = { pitch: 150, size: 1.04, rate: 6.4, range: 1, breath: 0.12, rasp: 0, gain: 1, shake: 0, smooth: 0.4, end: -2.5 };
/** What the player can pick for the pharmacist. The first is what he starts with. */
export const HERO_VOICES = [
  { id: 'velvet', name: 'Velvet', blurb: 'Low, slow and completely sincere.', pitch: 92, size: 0.93, rate: 4.4, range: 0.6, breath: 0.32, smooth: 1, warm: 1 },
  { id: 'honey', name: 'Honey', blurb: 'Warm. You feel better already.', pitch: 124, size: 0.99, rate: 4.6, range: 0.8, breath: 0.24, smooth: 1, warm: 0.8 },
  { id: 'smoke', name: 'Smoke', blurb: 'Barely above a whisper. Everyone leans in.', pitch: 84, size: 0.92, rate: 3.9, range: 0.5, breath: 0.75, smooth: 1, warm: 1 },
  { id: 'silk', name: 'Silk', blurb: 'Higher, lighter, and just as serious.', pitch: 186, size: 1.1, rate: 4.6, range: 0.7, breath: 0.3, smooth: 1, warm: 0.6 },
  { id: 'counter', name: 'Counter service', blurb: 'Brisk. There is a queue.', pitch: 106, size: 0.95, rate: 5.6, range: 0.45, breath: 0.1, smooth: 0.6 },
];
export const VOICES = {
  // The counter
  priya: { pitch: 212, size: 1.14, rate: 7.2 }, mack: { pitch: 126, size: 1, rate: 6.2, range: 1.3 }, bao: { pitch: 168, size: 1.06, rate: 6.8 },
  tilly: { pitch: 228, size: 1.16, rate: 6.8, range: 1.2 }, sione: { pitch: 90, size: 0.9, rate: 5.2 }, fergus: { pitch: 116, size: 0.97, rate: 5.8, range: 1.2 },
  juno: { pitch: 192, size: 1.1, rate: 7, breath: 0.2 }, noor: { pitch: 204, size: 1.12, rate: 6 },
  // Rivals
  bulk: { pitch: 142, size: 0.92, rate: 6.8, range: 1.5, rasp: 0.12, gain: 1.05, end: 2 }, // every sentence is an advertisement
  wellness: { pitch: 184, size: 1.09, rate: 4.1, range: 0.8, breath: 0.5 },
  heritage: { pitch: 236, size: 1.13, rate: 4.8, range: 1.1, shake: 0.7 },
  app: { pitch: 222, size: 1.15, rate: 7.2, range: 1, end: 3 }, // everything is a question
  night: { pitch: 94, size: 0.97, rate: 3.8, range: 0.3, breath: 0.3, rasp: 0.2, end: -5 },
  franchise: { pitch: 104, size: 0.87, rate: 4.7, range: 1.5, end: -4 },
  // The story
  founder: { pitch: 80, size: 0.86, rate: 4.2, range: 0.9, breath: 0.25, rasp: 0.4, shake: 0.3 },
  mum: { pitch: 210, size: 1.12, rate: 6.6, range: 1.3, phone: true }, gus: { pitch: 86, size: 0.9, rate: 4.6, range: 0.7, rasp: 0.3 },
  ibis: { pitch: 150, size: 0.8, rate: 4, range: 1.3, rasp: 0.45, breath: 0.3, gain: 0.8 },
  shuffler: { pitch: 78, size: 0.92, rate: 2.9, range: 0.8, breath: 0.4, rasp: 0.6, groan: true }, jogger: { pitch: 118, size: 1.02, rate: 3.6, range: 1, breath: 0.6, rasp: 0.5, groan: true },
  tradie: { pitch: 112, size: 0.96, rate: 6, range: 1.1 },
  // Pets
  repeat: { pitch: 330, size: 1.4, rate: 6.6, range: 1.5, rasp: 0.25, gain: 0.6, end: 3 },
  possum: { pitch: 270, size: 1.3, rate: 6.4, rasp: 0.35, gain: 0.75 }, alpaca: { pitch: 168, size: 1, rate: 3, range: 0.6, groan: true }, tortoise: { pitch: 74, size: 0.9, rate: 2.4, range: 0.4, rasp: 0.3 },
  guineapig: { pitch: 370, size: 1.45, rate: 7.6, range: 1.3, gain: 0.55 }, frogmouth: { pitch: 72, size: 0.84, rate: 3.2, range: 0.3, breath: 0.3 }, cassowary: { pitch: 62, size: 0.8, rate: 3.6, rasp: 0.6 },
  quokka: { pitch: 310, size: 1.34, rate: 6.8, range: 1.2, gain: 0.65 }, platypus: { pitch: 236, size: 1.2, rate: 5.4, rasp: 0.3 }, echidna: { pitch: 280, size: 1.3, rate: 6, breath: 0.4, gain: 0.7 },
  wombat: { pitch: 84, size: 0.86, rate: 3.4, range: 0.5, breath: 0.3 }, bluetongue: { pitch: 138, size: 1, rate: 4.6, breath: 0.7 },
};
/** 'r-bulk' and 'repeat-shout' are faces in the town; the voice is the same. */
const tidy = (who) => String(who).replace(/^r-/, '').replace(/-shout$/, '');
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const dice = (seed) => { let s = seed || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function voiceOf(who, mine = voice.mine) {
  const id = tidy(who);
  if (id === 'hero') return { ...PLAIN, end: -3, ...(HERO_VOICES.find((v) => v.id === mine) ?? HERO_VOICES[0]) };
  if (VOICES[id]) return { ...PLAIN, ...VOICES[id] };
  // Strangers get a voice of their own, and keep it.
  const r = dice(hash(id)), high = r();
  return { ...PLAIN, pitch: 92 * 2 ** (high * 1.4), size: 0.92 + high * 0.24, rate: 5.4 + r() * 2, range: 0.7 + r() * 0.8, breath: r() * 0.3 };
}

// ---- The language -----------------------------------------------------------
const VOWELS = { a: [740, 1150, 2500], e: [520, 1800, 2500], i: [310, 2200, 2950], o: [480, 880, 2450], u: [340, 920, 2250], y: [560, 1450, 2450] };
// Where the mouth starts from (first and second filter), how long it takes, how
// much voice comes through on the way, and the hiss: [pitch, width, loudness].
const SOUNDS = {
  b: { from: [220, 800], time: 0.05, voice: 0.12 }, d: { from: [220, 1750], time: 0.045, voice: 0.12, hiss: [3400, 1.2, 0.25] }, g: { from: [220, 2050], time: 0.05, voice: 0.12, hiss: [2000, 2, 0.25] },
  p: { from: [300, 800], time: 0.07, voice: 0, hiss: [1100, 0.8, 0.35] }, t: { from: [300, 1750], time: 0.065, voice: 0, hiss: [4200, 1, 0.55] }, k: { from: [300, 2000], time: 0.07, voice: 0, hiss: [2100, 1.6, 0.5] },
  m: { from: [260, 950], time: 0.065, voice: 0.45 }, n: { from: [260, 1650], time: 0.06, voice: 0.45 }, l: { from: [360, 1200], time: 0.055, voice: 0.6 }, r: { from: [340, 1080], time: 0.06, voice: 0.55 },
  w: { from: [310, 680], time: 0.065, voice: 0.55 }, j: { from: [280, 2150], time: 0.06, voice: 0.55 }, s: { from: [320, 1700], time: 0.085, voice: 0, hiss: [6200, 1.4, 0.4] }, z: { from: [280, 1700], time: 0.07, voice: 0.3, hiss: [5600, 1.4, 0.25] },
  v: { from: [260, 1000], time: 0.055, voice: 0.35, hiss: [3000, 0.6, 0.1] }, f: { from: [320, 1000], time: 0.08, voice: 0, hiss: [3600, 0.5, 0.2] },
};
const STARTS = 'bbddgpttkkmmnnllrwjszvf', MIDDLES = 'aaaeeeiioouuy';
// How a smooth talker says the hard ones.
const MELT = { p: 'b', t: 'd', k: 'g', s: 'z', f: 'v' };
// Never by accident.
const RUDE = /n[iey]g|f[aeo]g|fu[kc]|f[ay]k|k[uo]n|kok|k[ou]m|d[iy]k|d[aiy]k|s[iy]t|tit|p[iu]s|po?n[aio]s|pen[iy]s|vag|j[aeiou]p|spi[kc]|slu|wo[pg]|pak[iy]|kak|gu[kn]|ko[ou]n|r[ae]p[ei]|naz|bi[td]?s/;
/** A real word in our language: a list of [consonant, vowel, hum at the end]. */
export function babble(word) {
  const w = word.toLowerCase(), count = Math.max(1, Math.min(4, (w.replace(/e$/, '').match(/[aeiouy]+|\d/g) ?? ['']).length));
  for (let go = 0; ; go++) {
    const r = dice(hash(`${w}:${go}`)), out = [];
    for (let i = 0; i < count; i++) out.push([i || r() > 0.14 ? STARTS[Math.floor(r() * STARTS.length)] : '', MIDDLES[Math.floor(r() * MIDDLES.length)], r() < 0.16 ? 'nml'[Math.floor(r() * 3)] : '']);
    if (!RUDE.test(out.flat().join('')) || go > 40) return out;
  }
}

const ENOUGH = 3.4; // seconds: slow talkers get fewer words in
/** A whole line, worked out ahead: { voice, length, sounds: [{ at, long, pitch, … }] }. */
export function plan(who, text, { loud = false, most = 16, mine } = {}) {
  const voice = voiceOf(who, mine), id = tidy(who), r = dice(hash(id + text));
  const letters = text.replace(/[^a-z]/gi, ''), shouting = loud || (letters.length > 3 && letters === letters.toUpperCase());
  if (shouting) { voice.pitch *= 1.14; voice.range *= 1.25; voice.gain *= 1.15; voice.breath *= 0.7; }
  const beat = 1 / voice.rate, sounds = [];
  let at = 0.02;
  for (const [, body, stop] of text.matchAll(/([^.!?…]+)([.!?…]*)/g)) {
    const words = body.match(/[\p{L}\p{N}'’$%]+[,;:]?/gu) ?? [];
    if (!words.length) continue;
    if (sounds.length >= most || at > ENOUGH) break;
    const spoken = words.map((w) => ({ said: babble(w.replace(/[^\p{L}\p{N}]/gu, '')), pause: /[,;:]$/.test(w) })), total = spoken.reduce((n, w) => n + w.said.length, 0);
    const end = stop.includes('?') ? 5 : stop.includes('!') ? -4 : voice.end;
    let n = 0;
    for (const { said, pause } of spoken) {
      if (sounds.length >= most || at > ENOUGH) break; // a very long line trails off between words
      const heavy = Math.floor(r() * said.length);
      said.forEach(([start, middle, close], i) => {
        const done = total > 1 ? n / (total - 1) : 1, last = n === total - 1, strong = i === heavy;
        // Start high, drift down, lean on one syllable a word, and finish the sentence off.
        const tune = (1.6 - 2.6 * done + (strong ? 1.8 : -0.5) + (r() - 0.5) * 2.4) * voice.range;
        const long = beat * (strong ? 1.12 : 0.88) * (last ? 1.5 : 1) * (0.92 + r() * 0.16);
        sounds.push({ at, long, pitch: tune, to: tune + (last ? end * Math.max(0.6, voice.range) : -0.6 * voice.range), start: voice.groan ? 'mmnw'[hash(start) % 4] : voice.smooth === 1 ? MELT[start] ?? start : start, middle: voice.groan && 'ei'.includes(middle) ? 'u' : middle, close: voice.groan ? 'm' : close, loud: strong ? 1 : 0.78 });
        at += long; n++;
      });
      at += pause ? beat * 0.9 : beat * 0.08;
    }
    at += beat * 1.3;
  }
  return { voice, sounds, length: sounds.length ? sounds.at(-1).at + sounds.at(-1).long + 0.08 : 0 };
}

// ---- Making it heard ----------------------------------------------------------
const LEVEL = 0.6;
const kept = new WeakMap(); // the buzz and hiss, made once for each audio context
function materials(ctx) {
  if (kept.has(ctx)) return kept.get(ctx);
  // Vocal cords: strong low notes, falling away quickly, not all in step.
  const n = 48, real = new Float32Array(n), imag = new Float32Array(n);
  for (let k = 1; k < n; k++) { const a = 1 / k ** 0.95, turn = k * k * 0.21; real[k] = a * Math.cos(turn); imag[k] = a * Math.sin(turn); }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const m = { cords: ctx.createPeriodicWave(real, imag), noise };
  kept.set(ctx, m);
  return m;
}
/** Say a plan through `out`, from now. Returns a function that hushes it. */
export function perform(ctx, out, { voice, sounds, length }) {
  const { cords, noise } = materials(ctx), t0 = ctx.currentTime + 0.01, end = t0 + length;
  const make = (kind, set = {}) => { const node = ctx[`create${kind}`](); for (const [k, v] of Object.entries(set)) if (node[k] instanceof AudioParam) node[k].value = v; else node[k] = v; return node; };
  const cord = make('Oscillator'), air = make('BufferSource', { buffer: noise, loop: true }), throat = make('Gain', { gain: 0 }), breath = make('Gain', { gain: 0 }), master = make('Gain', { gain: LEVEL * voice.gain }), slow = 1 + voice.smooth * 0.9;
  cord.setPeriodicWave(cords);
  const extra = [];
  const lfo = (type, frequency, amount, to) => { const o = make('Oscillator', { type, frequency }), g = make('Gain', { gain: amount }); o.connect(g).connect(to); extra.push(o); };
  // Nobody holds a note perfectly still, and some shake.
  lfo('sine', 5.3, 9 + voice.shake * 55, cord.detune);
  lfo('sine', 11.7, 7, cord.detune);
  // Rasp: the voice flutters at a little under half its own pitch.
  const gravel = make('Gain', { gain: 1 - voice.rasp * 0.45 });
  if (voice.rasp) lfo('square', voice.pitch * 0.47, voice.rasp * 0.45, gravel.gain);
  cord.connect(throat).connect(gravel);
  air.connect(breath).connect(gravel);
  // The mouth
  const mouth = [[1, 6], [0.9, 9], [0.5, 12], [0.24, 13]].map(([gain, Q], i) => { const f = make('BiquadFilter', { type: 'bandpass', Q }), g = make('Gain', { gain: i % 2 ? -gain : gain }); gravel.connect(f).connect(g).connect(master); return f; });
  mouth[3].frequency.value = 3500 * voice.size;
  const body = make('BiquadFilter', { type: 'lowpass', frequency: 420 }), low = make('Gain', { gain: 0.03 + (voice.warm ?? 0) * 0.05 });
  gravel.connect(body).connect(low).connect(master);
  // Hissed consonants go round the mouth filters
  const teeth = make('BiquadFilter', { type: 'bandpass' }), hiss = make('Gain', { gain: 0 });
  air.connect(teeth).connect(hiss).connect(master);
  // Take the edge off the very top, so nobody hisses at you all day.
  const soft = make('BiquadFilter', { type: 'lowpass', frequency: 6200 - 2000 * voice.smooth, Q: 0.5 });
  master.connect(soft);
  let last = soft;
  if (voice.phone) { const a = make('BiquadFilter', { type: 'highpass', frequency: 480 }), b = make('BiquadFilter', { type: 'lowpass', frequency: 2900 }); last.connect(a).connect(b); last = b; }
  last.connect(out);

  const hz = (semitones) => voice.pitch * 2 ** (semitones / 12), breathy = (v) => v * voice.breath * 0.5;
  for (const s of sounds) {
    const at = t0 + s.at, stop = at + s.long, c = SOUNDS[s.start], open = c ? at + Math.min(c.time, s.long * 0.5) : at + 0.02, vowel = VOWELS[s.middle];
    const shut = stop - Math.min(0.045, s.long * 0.28), closing = s.close && SOUNDS[s.close];
    cord.frequency.setTargetAtTime(hz(s.pitch), at, 0.018 * slow);
    cord.frequency.setTargetAtTime(hz(s.to), open + (stop - open) * 0.3, 0.05 * slow);
    for (let i = 0; i < 3; i++) {
      const p = mouth[i].frequency, wide = i ? voice.size : 0.5 + voice.size / 2;
      if (c && i < 2) p.setTargetAtTime(c.from[i] * wide, at, 0.012 * slow);
      p.setTargetAtTime(vowel[i] * wide, c ? open - 0.012 : at, 0.022 * slow);
      if (closing && i < 2) p.setTargetAtTime(closing.from[i] * wide, shut, 0.018);
    }
    const level = s.loud, through = level * (c?.voice ?? 0.4);
    for (const [g, k] of [[throat.gain, 1], [breath.gain, breathy(1)]]) {
      if (!k) continue;
      g.setTargetAtTime(Math.max(through, level * voice.smooth * 0.35) * k, at, 0.009 * slow);
      g.setTargetAtTime(level * k, open, 0.016 * slow);
      g.setTargetAtTime(level * k * (closing ? 0.45 : 0.6 + 0.2 * voice.smooth), shut, 0.02 * slow);
    }
    if (c?.hiss) {
      const [f, q, loud] = c.hiss, burst = c.time < 0.075 && !c.voice ? at + c.time * 0.45 : at;
      teeth.frequency.setValueAtTime(f * (0.6 + 0.4 * voice.size), at); teeth.Q.setValueAtTime(q, at);
      hiss.gain.setTargetAtTime(loud * level * (0.7 - 0.45 * voice.smooth), burst, 0.007 * slow);
      hiss.gain.setTargetAtTime(0, open - 0.012, 0.012);
    }
  }
  // Pauses between words and sentences
  sounds.forEach((s, i) => { const stop = s.at + s.long, next = sounds[i + 1]?.at ?? Infinity; if (next - stop > 0.03) for (const g of [throat.gain, breath.gain]) g.setTargetAtTime(0, t0 + stop, 0.022 * slow); });
  const all = [cord, air, ...extra];
  for (const node of all) { node.start(t0); node.stop(end + 0.15); }
  cord.onended = () => last.disconnect();
  return () => {
    const now = ctx.currentTime;
    if (now >= end) return;
    master.gain.setTargetAtTime(0, now, 0.012);
    for (const node of all) node.stop(now + 0.08);
  };
}

const KEY = 'pharmageddon.voice', OFF = 'pharmageddon.voices-off';
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* this visit only */ } };
let hush = null, chosen = read(KEY), quiet = read(OFF) === '1';
function start(who, text, options) {
  voice.stop();
  const desk = who && text && sound.desk();
  if (!desk) return;
  const said = plan(who, text, options);
  if (!said.length) return;
  hush = perform(desk.ctx, desk.out, said);
  sound.duck(said.length);
}
export const voice = {
  /** Speak a line in someone's voice, cutting off whoever was talking. No speaker, no sound. */
  say(who, text, options) { if (!quiet) start(who, text, options); },
  stop() { if (!hush) return; hush(); hush = null; sound.duck(0); },
  /** Which of HERO_VOICES the pharmacist has. */
  get mine() { return HERO_VOICES.some((v) => v.id === chosen) ? chosen : HERO_VOICES[0].id; },
  set mine(id) { chosen = id; write(KEY, id); },
  /** Try one on, from a tap. */
  preview(id) { sound.unlock(); start('hero', 'Take this with food.', { mine: id }); },
  /** Talking can be turned off without losing the other sounds. */
  get off() { return quiet; },
  set off(v) { quiet = v; write(OFF, v ? '1' : '0'); if (v) voice.stop(); },
};
