// How people move and look when they talk, for the story scenes and the town.
// A line names a gesture; one that doesn't gets a sensible guess from its words.
// Each gesture has a movement, sometimes a manga mark by the head, and a list of
// pictures to try, best first, as not everybody has been drawn doing everything.

// Movement, as [when 0 to 1, across, up, tilt, wide, tall]: across and up are
// hundredths of the person's height, tilt is degrees, and forward is positive.
const still = [0, 0, 0, 1, 1];
const move = (time, ...frames) => ({ time, frames: [[0, ...still], ...frames, ...(frames.at(-1)[0] === 1 ? [] : [[1, ...still]])] });

export const GESTURES = {
  calm: { looks: ['calm'], ...move(420, [0.5, 0, 0.8, 0, 1, 1.012]) },
  nod: { looks: ['calm'], ...move(620, [0.25, 1, -2, 3, 1.01, 0.97], [0.5, 0, 0.5, 0, 1, 1], [0.72, 0.6, -1.4, 2, 1.01, 0.98]) },
  shake: { looks: ['calm'], mark: 'ticks', ...move(640, [0.2, -2, 0, -2.4, 1, 1], [0.45, 2, 0, 2.4, 1, 1], [0.7, -1.2, 0, -1.4, 1, 1]) },
  lean: { looks: ['point', 'calm'], mark: 'dots', ...move(520, [1, 4, -1, 5, 1.04, 1.02]) },
  think: { looks: ['think', 'calm'], mark: 'dots', ...move(760, [1, -1.5, 0, -3.5, 1, 1]) },
  shrug: { looks: ['shrug', 'calm'], mark: 'query', ...move(620, [0.3, 0, 4, -1.5, 0.97, 1.05], [0.62, 0, 4, -1.5, 0.97, 1.05]) },
  point: { looks: ['point', 'calm'], mark: 'ticks', ...move(380, [0.3, -2.5, 0, -3, 0.98, 1.01], [0.6, 5, 0, 4, 1.05, 1], [1, 2.5, 0, 2, 1.02, 1]) },
  show: { looks: ['show', 'point', 'calm'], mark: 'spark', ...move(520, [0.35, 0, -2, 0, 1.02, 0.97], [0.7, 2, 3, 1.5, 1, 1.03], [1, 1.5, 1, 1, 1, 1]) },
  laugh: { looks: ['laugh', 'calm'], mark: 'spark', ...move(900, [0.12, 0, 2, -3, 1, 1.03], [0.26, 0, -1.5, -3, 1.02, 0.97], [0.4, 0, 2, -4, 1, 1.03], [0.54, 0, -1.5, -4, 1.02, 0.97], [0.7, 0, 1.5, -3, 1, 1.02], [0.85, 0, -1, -1.5, 1.01, 0.98]) },
  cheer: { looks: ['cheer', 'laugh', 'shout'], loud: true, mark: 'spark', ...move(760, [0.14, 0, -3, 0, 1.05, 0.93], [0.36, 0, 8, 2, 0.96, 1.06], [0.56, 0, -2, 0, 1.03, 0.96], [0.76, 0, 4, -2, 0.98, 1.03]) },
  proud: { looks: ['proud', 'calm'], mark: 'star', ...move(560, [1, -1.5, 1.5, -4, 1.03, 1.03]) },
  shout: { looks: ['shout'], loud: true, mark: 'bang', ...move(420, [0.2, -3, -2, -4, 1.04, 0.95], [0.45, 6, 2, 5, 1.03, 1.06], [0.6, 4, 1, 3, 1.02, 1.03], [0.74, 5, 1.5, 4, 1.03, 1.04], [1, 3, 0.5, 2, 1.01, 1.02]) },
  gasp: { looks: ['gasp', 'shout'], mark: 'bang', ...move(520, [0.16, -3, 5, -4, 0.94, 1.08], [0.4, -4, 0, -5, 1.03, 0.97], [1, -2.5, 0, -3, 1, 1]) },
  bow: { looks: ['bow', 'calm'], ...move(1100, [0.35, 4, -5, 11, 1, 0.95], [0.68, 4, -5, 11, 1, 0.95]) },
  wave: { looks: ['wave', 'point', 'calm'], mark: 'ticks', ...move(900, [0.2, 0, 1, -4, 1, 1], [0.4, 0, 1, 4, 1, 1], [0.6, 0, 1, -4, 1, 1], [0.8, 0, 1, 3, 1, 1]) },
  warm: { looks: ['warm', 'calm'], mark: 'heart', ...move(900, [1, 1.5, 0, 2.5, 1.01, 1.01]) },
  sorry: { looks: ['sorry'], soft: true, mark: 'drop', ...move(900, [1, -1, -2.5, -3, 1, 0.97]) },
  plead: { looks: ['warm', 'sorry'], soft: true, mark: 'drop', ...move(760, [0.4, 4, -2, 5, 1, 0.98], [1, 3, -1, 3, 1, 0.99]) },
  cry: { looks: ['sorry'], soft: true, mark: 'drop', ...move(1000, [0.15, 0.8, -2, -2, 1, 0.97], [0.3, -0.8, -2, -2, 1, 0.98], [0.45, 0.8, -2.5, -2, 1, 0.96], [0.6, -0.8, -2, -2, 1, 0.98], [0.75, 0.6, -2.5, -2, 1, 0.97], [1, 0, -2, -2, 1, 0.98]) },
};
export const isGesture = (name) => Object.hasOwn(GESTURES, name);

/** A gesture for a line nobody chose one for. The same line always gets the same one. */
export function guess(text) {
  const letters = text.replace(/[^a-z]/gi, ''), of = (...list) => list[[...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
  if (letters.length > 3 && letters === letters.toUpperCase()) return of('shout', 'cheer');
  if (/\b(sorry|lost|scared|alone|miss(ed)? (you|him|her))\b/i.test(text)) return 'sorry';
  if (/\b(thank|thanks|love|lovely|welcome)\b/i.test(text)) return of('warm', 'nod');
  if (/^(no|never|can't|don't|not)\b/i.test(text)) return of('shake', 'shrug');
  if (/^(hi|hello|morning|g'day)\b/i.test(text)) return 'wave';
  if (/!/.test(text)) return of('cheer', 'gasp', 'laugh', 'point');
  if (/\?/.test(text)) return of('think', 'shrug', 'lean');
  if (/\.\.\./.test(text)) return 'think';
  return of('nod', 'lean', 'point', 'shrug', 'proud', 'think', 'calm');
}

/** Where someone is `t` seconds into a gesture: { x, y, tilt, wide, tall }. */
export function sample(name, t) {
  const { time, frames } = GESTURES[name], at = Math.min(1, Math.max(0, (t * 1000) / time)), n = Math.max(1, frames.findIndex((f) => f[0] >= at));
  const a = frames[n - 1], b = frames[n], k = (at - a[0]) / (b[0] - a[0]), ease = k * k * (3 - 2 * k), v = a.map((from, i) => from + (b[i] - from) * ease);
  return { x: v[1], y: v[2], tilt: v[3], wide: v[4], tall: v[5] };
}
/** The same movement for a page element. `way` is 1 if forward is to the right, -1 to the left. */
export function act(el, name, way = 1) {
  const { time, frames } = GESTURES[name];
  return el.animate(frames.map(([offset, x, y, tilt, wide, tall]) => ({ offset, easing: 'ease-in-out', transform: `translate(${x * way * 0.8}%, ${-y}%) rotate(${tilt * way}deg) scale(${wide}, ${tall})` })), { duration: time, fill: 'forwards' });
}

/** Manga marks, each drawn in a 24 by 24 box: [path, colour]. */
export const MARKS = {
  bang: ['M4 1h6l-1 14H5zM5 18h4v4H5zM15 1h6l-1 14h-4zM16 18h4v4h-4z', '#ff4b3e'],
  query: ['M5 8c0-9 15-9 15 0 0 5-6 5-6 9h-4c0-7 5-6 5-9 0-3-6-3-6 0zM10 19h4v4h-4z', '#ffd23c'],
  dots: ['M1 10h5v5H1zM9.500 10h5v5h-5zM18 10h5v5h-5z', '#fff6e6'],
  drop: ['M12 1c5 8 8 11 8 15a8 7 0 0 1-16 0c0-4 3-7 8-15z', '#7fd4ff'],
  heart: ['M12 22C2 14 1 10 1 7c0-6 8-7 11-1 3-6 11-5 11 1 0 3-1 7-11 15z', '#ff6fa3'],
  spark: ['M9 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 0l1.200 3.800L24 5l-3.800 1.200L19 10l-1.200-3.800L14 5l3.800-1.200z', '#ffd23c'],
  star: ['M12 1l3 8 8 .500-6.300 5L19 23l-7-4.800L5 23l2.300-8.500L1 9.500 9 9z', '#5effe2'],
  ticks: ['M2 9l6 4-1 2-6-3zM8 1l4 9-2 1-5-8zM18 1l1 9h-3l-1-9z', '#fff6e6'],
};
export const markArt = (name) => `<svg viewBox="-2 -2 28 28" aria-hidden="true"><path d="${MARKS[name][0]}" fill="${MARKS[name][1]}" stroke="#1d1026" stroke-width="3" stroke-linejoin="round" paint-order="stroke"/></svg>`;
