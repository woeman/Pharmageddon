// Sound for every mode. Effects and music are MP3s listed in
// assets/audio/audio.json; until one has loaded, or if there are none, effects
// fall back to simple Web Audio beeps.
const BASE = new URL('../../assets/audio/', import.meta.url);
const GAIN = { dose: 0.5, cure: 0.45, sale: 0.5, raid: 0.9, slam: 1, pop: 0.45, foil: 0.4, croak: 0.5, toad: 0.8, blister: 0.4, squawk: 0.5, 'match-clear': 0.4, 'match-roll': 0.35, 'match-bottle': 0.7, 'chase-honk': 0.5, 'chase-peck': 0.7, 'tower-spray': 0.32, 'tower-place': 0.6, 'tower-tumble': 0.35, 'tower-bin': 0.5, 'tower-piano': 0.9, 'stealth-coin': 0.6, 'stealth-pay': 0.6, 'stealth-spotted': 0.8, 'stealth-step-wet': 0.3, 'stealth-alarm': 0.45, 'league-drop': 0.9, 'league-hire': 0.45, 'league-handover': 0.45, 'league-tired': 0.5, 'runner-bell': 0.4, 'runner-kneel': 0.4, 'runner-horn': 0.4, 'runner-glass': 0.7, 'runner-crash': 0.5, 'platform-clang': 0.45, 'platform-bubble': 0.4, 'platform-stamp': 0.7, 'platform-rub': 0.4, 'platform-snore': 0.35, 'glide-swoop': 0.4, 'glide-land': 0.5, 'glide-lift': 0.5, 'glide-dusk': 0.45, 'glide-snip': 0.35, 'epic-ready': 0.6, 'epic-wind': 0.7, 'epic-strike': 1, 'epic-heavy': 0.45, 'epic-combo': 0.55, 'epic-boss': 0.9 };
const MUSIC_GAIN = 0.4;

let ctx = null, out = null, band = null; // everything goes through `out`, and the music through `band` first
const KEY = 'pharmageddon.muted';
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* blocked: sound on */ }
let list = null;
const buffers = {};
let playing = null; // { name, source, gain, level, startedAt }
let wanted = null;

async function load(name) {
  const res = await fetch(new URL(list[name].file, BASE));
  if (res.ok) buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
}
async function loadAll(names) {
  try {
    const res = await fetch(new URL('audio.json', BASE));
    if (!res.ok) return;
    list = await res.json();
  } catch { return; }
  // Small effects first, so the first taps sound right on a slow phone.
  const order = names.filter((n) => list[n]).sort((a, b) => list[a].seconds - list[b].seconds);
  for (const name of order) {
    try { await load(name); } catch { continue; }
    if (name === wanted) startMusic(name);
  }
  if (wanted) late(wanted);
}
/** Fetch a track that wasn't in `names` when it is first asked for. What is playing carries on until then. */
async function late(name) {
  if (!list?.[name] || buffers[name] || sound.names.includes(name) || late.coming === name) return;
  late.coming = name;
  try { await load(name); if (name === wanted) startMusic(name); } catch { /* no internet: ask again next time */ }
  late.coming = null;
}

export const sound = {
  /** What this mode wants loaded. Set before the first unlock(). */
  names: [],
  get muted() { return muted; },
  set muted(v) {
    muted = v;
    if (out) out.gain.value = v ? 0 : 1;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* this visit only */ }
  },
  /** Browsers only allow sound after a tap, so call this from one. */
  unlock() {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createGain();
        out.gain.value = muted ? 0 : 1;
        out.connect(ctx.destination);
        band = ctx.createGain();
        band.connect(out);
        loadAll(this.names);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch { /* no audio here */ }
  },
  /** Fetch more effects ahead of a scene that wants them. */
  async also(names) {
    for (const name of names) if (list?.[name] && !buffers[name] && !this.names.includes(name)) { try { await load(name); } catch { /* beep, or nothing */ } }
  },
  /** For anything that makes its own sound, such as voices. Null if there is none to be made. */
  desk() { return ctx && !muted ? { ctx, out } : null; },
  /** Turn the music down for so many seconds while someone talks. 0 brings it back now. */
  duck(seconds) {
    if (!band) return;
    const now = ctx.currentTime;
    band.gain.cancelScheduledValues(now);
    if (seconds) band.gain.setTargetAtTime(0.5, now, 0.08);
    band.gain.setTargetAtTime(1, now + seconds, 0.25);
  },
  /** Silence everything while paused. unlock() brings it back. */
  hush() { ctx?.suspend().catch(() => {}); },
  /** `pitch` is in semitones. */
  play(name, pitch = 0) {
    if (!ctx || muted) return;
    if (buffers[name]) shot(name, pitch);
    else BEEPS[name]?.(pitch);
  },
  /** Loop a track, or stop with null. Calling it every frame is fine. */
  music(name) {
    if (name === wanted) return;
    wanted = name;
    if (!ctx) return;
    if (!name) stopMusic(ctx.currentTime, 0.5);
    else if (buffers[name]) startMusic(name);
    else late(name);
  },
  /** How many beats into the music we are, or null with none playing. For rules that keep time. */
  beat() {
    const bpm = playing && list[playing.name].bpm;
    return bpm && ctx.state === 'running' ? Math.max(0, ((ctx.currentTime - playing.startedAt) * bpm) / 60) : null;
  },
};

function shot(name, pitch) {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffers[name];
  source.playbackRate.value = 2 ** (pitch / 12);
  gain.gain.value = GAIN[name] ?? 0.6;
  source.connect(gain).connect(out);
  source.start();
}

function stopMusic(at, fade) {
  if (!playing) return;
  playing.gain.gain.setValueAtTime(playing.level, at);
  playing.gain.gain.linearRampToValueAtTime(0, at + fade);
  playing.source.stop(at + fade);
  playing = null;
}

function startMusic(name) {
  const track = list[name], from = playing && list[playing.name];
  let at = ctx.currentTime + 0.02, offset = 0;
  // Two versions of one song (same tempo and length) swap on a bar line, or
  // sooner if the track says so: every so many beats, or on listed beats of the bar.
  if (from && from.bpm === track.bpm && from.seconds === track.seconds) {
    const every = track.swapBeats ?? track.beatsPerBar, beat = 60 / track.bpm;
    const [span, marks] = Array.isArray(every) ? [track.beatsPerBar, every] : [every, [0]];
    const into = at - playing.startedAt, start = Math.floor(into / (span * beat)) * span;
    const swap = Math.min(...[...marks, span].map((b) => (start + b) * beat).filter((t) => t >= into));
    at = playing.startedAt + swap;
    offset = swap % track.seconds;
  }
  stopMusic(at, 0.04);
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffers[name];
  source.loop = true;
  source.loopStart = track.loopStart;
  source.loopEnd = track.loopEnd;
  const level = MUSIC_GAIN * (track.gain ?? 1); // a track can ask to be quieter
  gain.gain.value = level;
  source.connect(gain).connect(band);
  source.start(at, track.loopStart + offset);
  playing = { name, source, gain, level, startedAt: at - offset };
}

function note(type, from, to, at, length, volume) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + length);
}

/** Filtered hiss that sweeps from one pitch to another: fizz, splashes, breakage. */
function hiss(from, to, at, length, volume) {
  const start = ctx.currentTime + at;
  if (!hiss.buffer) {
    hiss.buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = hiss.buffer;
  source.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(start);
  source.stop(start + length);
}

const BEEPS = {
  'epic-ready': () => [294, 349, 440, 392].forEach((f, i) => note('triangle', f * 2, f * 2, i * 0.12, 0.4, 0.12)),
  'epic-wind': () => { note('sawtooth', 55, 220, 0, 1.2, 0.08); hiss(300, 5000, 0, 1.25, 0.14); },
  'epic-strike': () => { note('sine', 150, 30, 0, 1.4, 0.5); for (const f of [147, 220, 294]) note('sawtooth', f, f * 0.99, 0, 1.3, 0.07); hiss(3000, 150, 0, 0.7, 0.35); note('triangle', 880, 880, 0.12, 1.5, 0.1); },
  'epic-heavy': (pitch) => note('sine', 130 * 2 ** (pitch / 12), 42, 0, 0.2, 0.3),
  'epic-combo': (pitch) => [587, 880, 1175].forEach((f, i) => note('triangle', f * 2 ** (pitch / 12), f * 2 ** (pitch / 12), i * 0.06, 0.2, 0.09)),
  'epic-boss': () => { for (const f of [147, 220, 294, 440]) note('sawtooth', f, f, 0, 1.6, 0.05); [587, 698, 880, 1175].forEach((f, i) => note('triangle', f, f, 0.1 + i * 0.1, 0.5, 0.1)); },
  'chase-honk': (pitch) => { const f = 2 ** (pitch / 12); note('sawtooth', 210 * f, 120 * f, 0, 0.42, 0.14); note('sawtooth', 214 * f, 96 * f, 0.36, 0.8, 0.16); hiss(700, 300, 0, 1, 0.12); },
  'chase-peck': () => { note('sine', 190, 38, 0, 0.34, 0.5); hiss(900, 160, 0, 0.3, 0.5); note('square', 95, 50, 0, 0.1, 0.12); },
  'league-drop': () => { note('sine', 220, 32, 0, 1.4, 0.5); note('sawtooth', 880, 55, 0, 0.5, 0.12); hiss(6000, 200, 0, 0.9, 0.3); },
  'league-hire': () => { note('square', 440, 440, 0, 0.07, 0.05); note('square', 660, 660, 0.07, 0.07, 0.05); note('triangle', 880, 880, 0.14, 0.18, 0.1); },
  'league-handover': () => [523, 659, 784, 1047, 1319].forEach((f, i) => note('triangle', f, f, i * 0.07, 0.24, 0.11)),
  'league-tired': () => { note('triangle', 330, 180, 0, 0.35, 0.14); note('sine', 2200, 2150, 0.36, 0.25, 0.06); },
  'match-clear': (pitch) => { const f = 1175 * 2 ** (pitch / 12); note('sine', f, f, 0, 0.35, 0.12); note('sine', f * 2.7, f * 2.7, 0, 0.15, 0.04); },
  'match-roll': () => hiss(500, 300, 0, 0.35, 0.12),
  'match-bottle': () => [0, 0.2, 0.38, 0.54].forEach((t) => note('triangle', 320, 180, t, 0.12, 0.2)),
  'tower-spray': (pitch) => { const k = 2 ** (pitch / 12); hiss(2600 * k, 1500 * k, 0, 0.1, 0.06); },
  'tower-place': (pitch) => { const f = 170 * 2 ** (pitch / 12); note('sine', f, f * 0.4, 0, 0.14, 0.25); hiss(500, 200, 0.02, 0.1, 0.15); },
  'tower-tumble': (pitch) => [0, 0.14, 0.27, 0.42].forEach((t, i) => note('triangle', (230 - i * 30) * 2 ** (pitch / 12), 90, t, 0.1, 0.1)),
  'tower-bin': () => { hiss(180, 420, 0, 1, 0.2); [0, 0.2, 0.42, 0.7].forEach((t) => note('square', 95, 60, t, 0.07, 0.06)); },
  'tower-piano': () => { hiss(140, 320, 0, 2, 0.3); [0, 0.25, 0.5, 0.8, 1.15, 1.5, 2].forEach((t, i) => { for (const k of [1, 1.19, 1.41]) note('triangle', (330 - i * 28) * k, (320 - i * 28) * k, t, 0.5, 0.06); }); hiss(700, 120, 2, 0.6, 0.5); },
  'platform-clang': (pitch) => { const f = 294 * 2 ** (pitch / 12); [1, 2.76, 5.4].forEach((k, i) => note('triangle', f * k, f * k * 0.995, 0, 1.8 / (1 + i), 0.16 / (1 + i))); hiss(1400, 500, 0, 0.08, 0.3); },
  'platform-bubble': (pitch) => note('sine', 180 * 2 ** (pitch / 12), 620 * 2 ** (pitch / 12), 0, 0.22, 0.2),
  'platform-stamp': () => { note('sine', 130, 45, 0, 0.2, 0.4); hiss(700, 200, 0, 0.09, 0.3); },
  'platform-rub': () => [0, 0.18, 0.36, 0.54].forEach((t, i) => hiss(i % 2 ? 900 : 1300, i % 2 ? 1300 : 900, t, 0.16, 0.14)),
  'platform-snore': () => { note('sawtooth', 70, 95, 0, 0.6, 0.04); hiss(500, 260, 0.6, 0.6, 0.05); },
  'stealth-coin': (pitch) => { const f = 2300 * 2 ** (pitch / 12); [0, 0.16, 0.28, 0.37, 0.43, 0.48].forEach((t, i) => { note('sine', f, f * 0.99, t, 0.22, 0.12 / (1 + i * 0.6)); note('sine', f * 1.52, f * 1.5, t, 0.12, 0.05 / (1 + i)); }); },
  'stealth-pay': () => { [0, 0.09, 0.18].forEach((t, i) => note('sine', 1900 + i * 260, 1880 + i * 260, t, 0.12, 0.1)); note('sine', 3136, 3136, 0.3, 0.5, 0.09); },
  'stealth-spotted': () => { note('sawtooth', 110, 74, 0, 0.7, 0.2); note('sawtooth', 165, 110, 0, 0.7, 0.12); note('square', 880, 830, 0, 0.18, 0.06); },
  'stealth-step-wet': (pitch) => { const f = 900 * 2 ** (pitch / 12); note('sine', f, f * 1.9, 0, 0.09, 0.05); },
  'stealth-alarm': () => [0, 0.25, 0.5, 0.75].forEach((t) => { note('square', 1250, 1250, t, 0.1, 0.05); note('square', 940, 940, t + 0.12, 0.1, 0.05); }),
  'runner-bell': (pitch) => { const f = 1660 * 2 ** (pitch / 12); note('sine', f, f, 0, 0.6, 0.14); note('sine', f * 2.4, f * 2.4, 0, 0.25, 0.05); },
  'runner-kneel': () => { hiss(3800, 900, 0, 0.5, 0.22); note('sine', 140, 70, 0, 0.3, 0.12); },
  'runner-horn': (pitch) => { for (const k of [1, 1.26, 1.5]) { const f = 233 * k * 2 ** (pitch / 12); note('sawtooth', f, f * 0.98, 0, 0.7, 0.07); } },
  'runner-glass': () => { hiss(5200, 2400, 0, 0.35, 0.4); [0, 0.05, 0.11, 0.2, 0.31, 0.45].forEach((t, i) => note('sine', 3800 - i * 260, 3000 - i * 200, t, 0.16, 0.05)); note('triangle', 160, 60, 0, 0.2, 0.25); },
  'runner-crash': (pitch) => { hiss(900 * 2 ** (pitch / 12), 220, 0, 0.3, 0.45); note('triangle', 210 * 2 ** (pitch / 12), 70, 0, 0.2, 0.3); note('square', 420, 260, 0.08, 0.07, 0.05); },
  'glide-swoop': (pitch) => { const f = 440 * 2 ** (pitch / 12); hiss(900, 3600, 0, 0.45, 0.16); note('triangle', f, f * 2, 0, 0.5, 0.1); },
  'glide-land': (pitch) => [0, 0.06, 0.13, 0.22].forEach((t, i) => hiss((2600 - i * 420) * 2 ** (pitch / 12), 700, t, 0.12, 0.24)),
  'glide-lift': (pitch) => { hiss(500 * 2 ** (pitch / 12), 2400, 0, 0.12, 0.3); hiss(1500, 600, 0.1, 0.5, 0.1); },
  'glide-dusk': () => { note('sine', 294, 290, 0, 1.4, 0.1); note('sine', 220, 217, 0.45, 1.2, 0.1); },
  'glide-snip': () => { hiss(6000, 3000, 0, 0.07, 0.25); hiss(7000, 3400, 0.18, 0.07, 0.25); note('sine', 3200, 3000, 0.18, 0.08, 0.04); },
  pop: (pitch) => { const f = 700 * 2 ** (pitch / 12); note('triangle', f * 1.6, f, 0, 0.05, 0.14); },
  toad: () => note('sawtooth', 150, 60, 0, 0.5, 0.2),
  whack: () => { hiss(300, 1400, 0, 0.14, 0.3); note('triangle', 330, 90, 0.06, 0.16, 0.35); note('sine', 1760, 1700, 0.06, 0.5, 0.05); },
  fizz: () => { hiss(900, 6000, 0, 0.9, 0.35); note('sine', 180, 620, 0, 0.14, 0.12); },
  splash: () => hiss(1600, 300, 0, 0.45, 0.35),
  smash: () => { hiss(700, 200, 0, 0.2, 0.5); note('square', 160, 60, 0, 0.12, 0.08); },
  clink: () => { hiss(5000, 7000, 0, 0.18, 0.2); note('sine', 2600, 2100, 0, 0.2, 0.06); note('sine', 3300, 2900, 0.05, 0.2, 0.05); },
  thud: () => note('sine', 150, 55, 0, 0.12, 0.25),
  boing: (pitch) => note('sine', 240 * 2 ** (pitch / 12), 520 * 2 ** (pitch / 12), 0, 0.16, 0.18),
  eruption: () => { note('sawtooth', 70, 240, 0, 0.3, 0.16); hiss(400, 5000, 0.05, 1.1, 0.5); },
  dose: () => note('triangle', 520, 240, 0, 0.07, 0.16),
  cure: (pitch) => {
    const f = 440 * 2 ** (pitch / 12);
    note('square', f, f, 0, 0.08, 0.05); note('square', f * 1.5, f * 1.5, 0.07, 0.13, 0.05);
  },
  sale: () => { note('sine', 1568, 1568, 0, 0.07, 0.1); note('sine', 2093, 2093, 0.06, 0.2, 0.1); },
  upsell: () => { note('sine', 1175, 1568, 0, 0.1, 0.1); note('sine', 2349, 2349, 0.09, 0.2, 0.1); },
  shoo: () => note('sawtooth', 700, 320, 0, 0.16, 0.08),
  raid: () => { note('sawtooth', 190, 50, 0, 0.45, 0.2); note('square', 90, 40, 0.05, 0.4, 0.12); },
  slam: () => { note('sawtooth', 900, 60, 0, 0.35, 0.18); note('square', 120, 30, 0.3, 0.6, 0.25); },
  buy: () => { note('square', 660, 660, 0, 0.07, 0.06); note('square', 990, 990, 0.08, 0.14, 0.06); },
  'sting-cured': () => [523, 784].forEach((f, i) => note('square', f, f, i * 0.13, 0.22, 0.06)),
  'sting-wave-clear': () => [523, 659, 784, 1047].forEach((f, i) => note('square', f, f, i * 0.13, 0.22, 0.06)),
  'sting-game-over': () => [392, 330, 262, 196].forEach((f, i) => note('triangle', f, f * 0.97, i * 0.2, 0.32, 0.14)),
};
