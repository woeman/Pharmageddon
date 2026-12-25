// Placeholder sound effects made with Web Audio, until real ones exist.
let ctx = null;
let muted = false;

export const sound = {
  get muted() { return muted; },
  set muted(v) { muted = v; },
  /** Browsers only allow sound after a tap, so call this from one. */
  unlock() {
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch { /* no audio here */ }
  },
  play(name, pitch = 0) { if (ctx && !muted) SOUNDS[name]?.(pitch); },
};

function note(type, from, to, at, length, volume) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length);
}

const SOUNDS = {
  dose: () => note('triangle', 520, 240, 0, 0.07, 0.16),
  cure: (combo) => { // climbs as the streak grows
    const f = 440 * 2 ** (Math.min(combo, 24) / 12);
    note('square', f, f, 0, 0.08, 0.05); note('square', f * 1.5, f * 1.5, 0.07, 0.13, 0.05);
  },
  sale: () => { note('sine', 1568, 1568, 0, 0.07, 0.1); note('sine', 2093, 2093, 0.06, 0.2, 0.1); },
  upsell: () => { note('sine', 1175, 1568, 0, 0.1, 0.1); note('sine', 2349, 2349, 0.09, 0.2, 0.1); },
  shoo: () => note('sawtooth', 700, 320, 0, 0.16, 0.08),
  raid: () => { note('sawtooth', 190, 50, 0, 0.45, 0.2); note('square', 90, 40, 0.05, 0.4, 0.12); },
  boss: () => { note('sawtooth', 70, 110, 0, 0.7, 0.18); note('sawtooth', 74, 60, 0.5, 0.8, 0.18); },
  slam: () => { note('sawtooth', 900, 60, 0, 0.35, 0.18); note('square', 120, 30, 0.3, 0.6, 0.25); },
  buy: () => { note('square', 660, 660, 0, 0.07, 0.06); note('square', 990, 990, 0.08, 0.14, 0.06); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => note('square', f, f, i * 0.13, 0.22, 0.06)),
  closed: () => [392, 330, 262, 196].forEach((f, i) => note('triangle', f, f * 0.97, i * 0.2, 0.32, 0.14)),
};
