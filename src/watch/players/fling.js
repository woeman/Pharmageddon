// Throws he has practised, by boat: 'high' lobs and 'flat' ones. Each is [vx, vy,
// seconds to the tap that sets it fizzing, or 0 to let it land], in the order he
// makes them. Found by trying hundreds against each boat with src/modes/fling/sim.js.
export const PRACTISED = {
  food: { high: [[2.31, 3.43, 0]], flat: [[4.45, -4.94, 0]] },
  shade: { high: [[2.38, 6.65, 0]], flat: [[5.54, -4.94, 0]] },
  overboard: { high: [[2.53, 5.23, 1.73]], flat: [[0.68, -4.62, 0]] },
  keg: { high: [[3.89, 2.29, 0], [0.55, 3.26, 1.62]], flat: [[3.45, -3.68, 0], [6.32, -0.82, 0]] },
  smoko: { high: [[2.07, 6.29, 0]], flat: [[4.45, -2.66, 0]] },
  mack: { high: [[2.23, 6.99, 1.92], [1.82, 4.5, 1.63]], flat: [[3.49, 2.15, 1.22], [3.51, -2.85, 0.84]] },
  bins: { high: [[2.3, 6.34, 1.84]], flat: [[3.3, 1.46, 1.19], [5.4, 1.65, 1.25]] },
  placebo: { high: [[3.03, 5.19, 0]], flat: [[6.44, -4.33, 0]] },
  twoboats: { high: [[4.03, 3.12, 1.4]], flat: [[5.07, -1.26, 0], [1.98, -3.56, 0]] },
  binnight: { high: [[2.62, 7.52, 0]], flat: [[7.09, -4.72, 0.85], [3.54, -2.98, 1.01]] },
  openhome: { high: [[2.14, 7.18, 0]], flat: [[3.24, -0.66, 0], [5.68, -1.22, 0]] },
  agm: { high: [[2.29, 6.26, 0], [2.4, 5.16, 0]], flat: [[4.38, -0.66, 0], [3.82, -0.47, 0]] },
};
