// Walks about town, for legs/town.js. Each ends at a game's door, and most start
// where another one ends, so a show can go from game to game and never repeat a street.
//
// from    where it starts, and which game's door it is
// to      the door it ends at, by its id in src/town/layout.js, and the game there
// steps   in order. A place to go is [x, y]; `how` is 'walk', 'run' or 'sprint'. Then one thing to do there:
//         look: which way to stop and look, in seconds, 'up' 'down' 'left' 'right'
//         talk: a rival or an intern by name    save: an intern to rescue    sign: read the sign there
//         spare: true means leave it out when time is short
export const WALKS = {
  // New Farm's jacarandas, Fortitude Valley, and down to the shop in the city
  orders: { from: [1700, 494], to: 'city', game: 'siege', steps: [
    { at: [1700, 496], look: ['up', 1.6] }, { at: [1650, 470], how: 'walk' }, { at: [1566, 446], how: 'walk', talk: 'heritage' }, { at: [1300, 400] }, { at: [1206, 406], talk: 'night', spare: true },
    { at: [1112, 420], how: 'sprint' }, { at: [1112, 600], how: 'sprint' }, { at: [1060, 690] }, { at: [900, 804], how: 'run', look: ['down', 1.4] }, { at: [822, 716], talk: 'app' }] },
  // City Hall's fountain, over the footbridge, along the river to the wheel
  river: { from: [890, 690], to: 'south-bank', game: 'swipe', steps: [
    { at: [790, 690] }, { at: [606, 800], how: 'run', look: ['up', 1.6] }, { at: [736, 830], how: 'walk' }, { at: [740, 930], how: 'walk', look: ['left', 2.4] }, { at: [740, 1016], how: 'walk' }, { at: [860, 1090] },
    { at: [1040, 1134], how: 'run', look: ['up', 2.2] }, { at: [1180, 1100], how: 'run', look: ['right', 1.5], spare: true }, { at: [1000, 1190], how: 'sprint' }, { at: [760, 1190], how: 'sprint' }, { at: [506, 1220], talk: 'bulk' }] },
  // West End's market, the jacaranda forest in the south, and the car park
  markets: { from: [600, 1190], to: 'carpark', game: 'stealth', steps: [
    { at: [480, 1300], how: 'run', look: ['up', 1.4] }, { at: [340, 1190] }, { at: [250, 1192], how: 'walk', talk: 'wellness' }, { at: [180, 1300], how: 'sprint' }, { at: [180, 1440], how: 'run' }, { at: [330, 1494], how: 'walk', look: ['down', 1.8] },
    { at: [620, 1450], how: 'run' }, { at: [790, 1450], how: 'sprint' }, { at: [800, 1630], how: 'sprint' }, { at: [980, 1642] }, { at: [1240, 1664], talk: 'Bao' }] },
  // Up from the car park to a bus that is thinking about it
  busway: { from: [1100, 1640], to: 'busway', game: 'runner', steps: [
    { at: [1172, 1674], sign: true, spare: true }, { at: [1320, 1640] }, { at: [1330, 1480], how: 'sprint' }, { at: [1330, 1396], how: 'run' }, { at: [1180, 1406], how: 'walk', look: ['up', 1.5] }, { at: [900, 1470], how: 'run', look: ['down', 1.2] }, { at: [806, 1380], how: 'run' }, { at: [890, 1356], sign: true }] },
  // The bay: along the sand, an intern in trouble, and round to the garden
  bay: { from: [1330, 1140], to: 'wynnum-garden', game: 'garden', steps: [
    { at: [1500, 1130] }, { at: [1690, 1132], how: 'run', look: ['up', 1.4] }, { at: [1770, 1174], save: 'Sione' }, { at: [1822, 1200], how: 'run', look: ['right', 1.8] }, { at: [1826, 1380], how: 'walk' }, { at: [1824, 1560], how: 'run' },
    { at: [1700, 1560], how: 'run' }, { at: [1580, 1500], how: 'walk', look: ['down', 1.3], spare: true }, { at: [1540, 1430], how: 'run' }] },
  // Up to the cliffs, with Mack to rescue on the way
  cliffs: { from: [1520, 1406], to: 'kangaroo-point', game: 'fling', steps: [
    { at: [1400, 1300], how: 'run' }, { at: [1400, 1120], how: 'sprint' }, { at: [1400, 990], how: 'sprint' }, { at: [1370, 900], how: 'run', look: ['left', 1.8] }, { at: [1480, 926], how: 'run' }, { at: [1630, 954], save: 'Mack' }, { at: [1760, 830], how: 'run', look: ['right', 1.6], spare: true }, { at: [1660, 900], how: 'run' }] },
  // Over the big bridge
  bridge: { from: [1540, 936], to: 'bridge', game: 'platform', steps: [
    { at: [1420, 930] }, { at: [1420, 810], save: 'Priya' }, { at: [1392, 762], how: 'run' }, { at: [1300, 760], how: 'run' }, { at: [1256, 760], how: 'walk', look: ['up', 2.4] }, { at: [1160, 762], how: 'sprint' }, { at: [1076, 790], talk: 'franchise' }] },
  // The Botanic Gardens and the bend in the river
  gardens: { from: [1112, 690], to: 'gardens', game: 'chase', steps: [
    { at: [1000, 700], how: 'run' }, { at: [900, 802], how: 'walk', sign: true }, { at: [870, 900], how: 'run' }, { at: [890, 934], how: 'walk', look: ['down', 2.2] }, { at: [980, 962], how: 'walk' }, { at: [1090, 960], how: 'run', look: ['right', 1.8] }, { at: [1120, 850], how: 'run', spare: true }, { at: [1090, 930], how: 'run' }, { at: [1040, 922], how: 'walk' }] },
  // Queenslanders on stilts, from the city to Paddington
  hills: { from: [980, 926], to: 'paddington', game: 'tower', steps: [
    { at: [990, 800] }, { at: [820, 716], talk: 'app' }, { at: [620, 700], how: 'sprint' }, { at: [500, 740], how: 'run', look: ['down', 1.4] }, { at: [480, 560], how: 'sprint' }, { at: [480, 420], how: 'sprint' }, { at: [640, 446], how: 'run' }, { at: [700, 444], talk: 'Fergus' }] },
  // Out past the last house and up the mountain
  mountain: { from: [602, 404], to: 'coot-tha', game: 'glide', steps: [
    { at: [440, 412], how: 'run', sign: true }, { at: [398, 440], how: 'sprint' }, { at: [372, 540], how: 'sprint' }, { at: [330, 700], how: 'run', look: ['down', 1.4] }, { at: [240, 790], how: 'walk', look: ['down', 2] }, { at: [130, 700], how: 'run' }, { at: [170, 620], how: 'run', look: ['left', 1.2], spare: true }, { at: [250, 604], how: 'walk' }] },
  // Paddington to the neon in the Valley
  valley: { from: [602, 404], to: 'valley', game: 'league', steps: [
    { at: [760, 404], how: 'run' }, { at: [810, 392], how: 'walk', look: ['up', 1.2] }, { at: [960, 400], how: 'run' }, { at: [1016, 446], talk: 'Tilly' }, { at: [1112, 420], how: 'run' }, { at: [1240, 470], how: 'run', look: ['right', 1.5] }, { at: [1330, 404], how: 'run' }, { at: [1206, 406], how: 'walk', talk: 'night' }] },
};
