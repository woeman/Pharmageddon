// For watch me play, and only then: every page loads this before anything else when
// its address says ?watch. It keeps the player's own saves out of reach, and gives
// the page a frame loop that can be paused, hurried for tests, and played by a leg.
(() => {
  const asked = new URLSearchParams(location.search), here = location.pathname.split('/').pop().replace('.html', '');

  // ---- Saves: a visit that is only for watching keeps its own, in memory -------
  const far = { 'pharmageddon.muted': '1', 'pharmageddon.voices-off': '1', 'pharmageddon.calm': '0', 'pharmageddon.legend': '{"charge":0.7}' };
  const all = (ids, n) => Object.fromEntries(ids.map((id) => [id, n])), run = (letter, n, v) => all(Array.from({ length: n }, (_, i) => `${letter}${i + 1}`), v);
  const games = ['siege', 'fling', 'swipe', 'garden', 'battle', 'match', 'chase', 'tower', 'stealth', 'autochess', 'runner', 'platform', 'glide'];
  const put = (key, value) => { far[`pharmageddon.${key}`] = JSON.stringify(value); };
  put('howto.v1', all([...games, 'league', 'finale', 'town'], 1));
  // Somebody who has played a lot, so he looks his most epic
  put('business.v1', { cash: 4200, cures: 2400, best: all(games, 900), levels: { city: 2, paddington: 2, wynnum: 2 }, tillFrom: null, shifts: 0 });
  put('town.v1', { x: null, y: null, interns: { Bao: 3, Tilly: 3, Fergus: 3 }, outfits: ['town'], wearing: 'town', stage: 4, met: true, look: asked.get('look') || 'pixel' });
  put('battle.v1', { active: 'repeat', beaten: all(['bulk', 'wellness'], 1), pets: { repeat: { xp: 40, training: ['brash', 'sly', 'puff', 'grit', 'timing', 'brace', 'cute'] } } });
  put('garden.v1', { nights: run('n', 10, 1), shed: { compost: 3, worms: 3, paling: 2, labels: 2 }, sione: true, overtime: 5 });
  put('match.v1', { shifts: run('s', 12, 1), stock: { hinge: 2, pocket: 2, wax: 1, jar: 2 }, fergus: true, late: 9, met: [] });
  put('tower.v1', { shifts: run('t', 10, 1), shed: { stilt: 2, baking: 3, boots: 2, grip: 2 }, noor: true, closure: 6, met: ['shuffler', 'jogger', 'tradie', 'sunburnt', 'backpacker', 'council', 'influencer', 'peloton', 'frontrower', 'piano', 'ibis', 'intern', 'cone'] });
  put('chase.v1', { scenes: run('c', 7, 1), deli: {}, best: 0 });
  put('fling.v1', { marks: all(['food', 'shade', 'overboard', 'keg', 'smoko', 'mack', 'bins', 'placebo', 'twoboats', 'binnight', 'openhome', 'agm'], 2), mack: true });
  put('runner.v1', { routes: run('r', 7, 1), depot: {}, best: 0, gus: true });
  put('glide.v1', { rounds: run('g', 7, { dry: false, whole: false }), shop: {}, best: 0, juno: true });
  put('platform.v1', { sheets: run('s', 10, {}), gear: { reach: 2, tips: 2, chorus: 2 }, priya: true, extra: 1 });
  put('stealth.v1', { nights: run('n', 10, {}), gear: { soles: 2, purse: 1, bag: 3, arm: 1, collar: 1 }, met: ['guard', 'browser', 'influencer', 'cleaner', 'camera', 'ibis', 'intern', 'manager'], bao: true, late: 3 });
  put('league.v1', { won: [true, true, false], best: [12, 12, 5], tilly: true, met: ['ibis'], cloakroom: { float: 3, couch: 1, queue: 1, mortar: 2 } });
  put('story.v1', { done: [...games, 'finale'], scraps: Array.from({ length: 12 }, (_, i) => i), secret: true, allies: all(['bulk', 'wellness', 'heritage', 'app', 'night', 'franchise'], true) }); // all told, so no scene stops him in the street
  if (here === 'index') { put('fling.v1', {}); put('garden.v1', {}); put('platform.v1', {}); } // so there is still somebody to rescue in town
  if (asked.get('art')) far['pharmageddon.style'] = asked.get('art');
  for (const name of ['localStorage', 'sessionStorage']) {
    const kept = new Map(name === 'localStorage' ? Object.entries(far) : []);
    Object.defineProperty(window, name, { value: { getItem: (k) => kept.get(String(k)) ?? null, setItem: (k, v) => { kept.set(String(k), String(v)); }, removeItem: (k) => { kept.delete(String(k)); }, clear: () => kept.clear(), key: (i) => [...kept.keys()][i] ?? null, get length() { return kept.size; } } });
  }

  // ---- The front door: any page of the game with ?watch=1 goes to the show -----
  if (!asked.has('leg')) {
    if (here && here !== 'index' && !asked.has('style')) asked.set('style', here);
    location.replace(`watch.html?${asked}`);
    return;
  }

  document.documentElement.dataset.watching = here || 'town';
  document.write('<link rel="stylesheet" href="src/watch/leg.css">');
  try { Object.defineProperty(navigator, 'serviceWorker', { value: undefined }); } catch { /* it only means more downloading */ }
  // Going behind another tab stops the frames, so nothing has to pause itself
  document.addEventListener('visibilitychange', (e) => e.stopImmediatePropagation(), true);

  // In a sandbox the page counts as a stranger to its own pictures, and may only draw with the ones it asks for by name.
  if (self.origin === 'null') {
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { if (!/^(data|blob):/.test(v)) this.crossOrigin = 'anonymous'; src.set.call(this, v); } });
  }

  // ---- Time ----------------------------------------------------------------------
  const real = window.requestAnimationFrame.bind(window), STEP = 25, fast = Number(asked.get('fast')) || 0;
  const watch = window.watching = { held: false, now: 0, before: new Set(), fast };
  let waiting = [], ids = 0, last = null, shift = 0, clock = performance.now();
  const realNow = performance.now.bind(performance);
  window.requestAnimationFrame = (run) => { waiting.push({ id: ++ids, run }); return ids; };
  window.cancelAnimationFrame = (id) => { waiting = waiting.filter((w) => w.id !== id); };
  function turn(at) {
    const dt = last === null ? 0 : Math.min(0.05, (at - last) / 1000);
    last = at;
    watch.now += dt;
    for (const run of [...watch.before]) run(dt);
    for (const { run } of waiting.splice(0)) try { run(at); } catch (e) { setTimeout(() => { throw e; }); }
  }
  if (fast) {
    // Many small turns for each real frame, with a clock and timers to match
    let timers = [], n = 1e6;
    const add = (run, ms = 0, every = 0, more = []) => { timers.push({ id: ++n, at: clock + Math.max(1, ms), run, every, more }); return n; };
    const clear = (id) => { timers = timers.filter((t) => t.id !== id); };
    performance.now = () => clock;
    window.setTimeout = (run, ms, ...more) => add(run, ms, 0, more);
    window.setInterval = (run, ms, ...more) => add(run, ms, Math.max(1, ms), more);
    window.clearTimeout = window.clearInterval = clear;
    const loop = () => {
      for (let i = 0; i < fast && !watch.held; i++) {
        clock += STEP;
        for (const t of timers.filter((t) => t.at <= clock).sort((a, b) => a.at - b.at)) { if (t.every) t.at += t.every; else clear(t.id); if (typeof t.run === 'function') t.run(...t.more); }
        turn(clock);
      }
      real(loop);
    };
    real(loop);
  } else {
    const loop = (t) => { if (!watch.held) turn(t - shift); else if (last !== null) shift = t - last; real(loop); };
    performance.now = () => realNow() - shift;
    real(loop);
  }

  // ---- Hands off -------------------------------------------------------------------
  // The leg's own taps aren't trusted by the browser, which is how to tell them from a person's.
  for (const type of ['pointerdown', 'keydown', 'wheel', 'pointermove', 'pointerup', 'click', 'mousemove', 'touchstart']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      if (type === 'pointerdown' || type === 'keydown') parent.postMessage({ app: 'dose', event: 'touch' }, self.origin === 'null' ? '*' : self.origin);
    }, { capture: true, passive: true });
  }
  addEventListener('DOMContentLoaded', () => { document.body.append(Object.assign(document.createElement('script'), { type: 'module', src: 'src/watch/leg.js' })); });
})();
