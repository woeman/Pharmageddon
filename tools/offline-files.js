// Lists every file the game needs, so the installed game can save them all for
// playing offline, and the code each page should fetch early. Run `npm run
// offline` after adding or changing game files.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FOLDERS = ['assets', 'data', 'src'];
// Icons are saved by the phone itself when it installs the game.
// The town's other art styles are big, so each is saved the first time it is worn.
const SKIP = /\.(md|txt)$|(^|\/)\.|^assets\/icons\/(?!favicon)|^assets\/town\/looks\/[^/]+\//;

// Saved straight away: the town, the code, the lettering and the small sounds.
const CORE = /^(?!assets\/|src\/watch\/|watch\.html)|^assets\/(town|fonts|icons)\//;
const size = (f) => statSync(ROOT + f).size;
const isCore = (f) => CORE.test(f) || (f.startsWith('assets/audio/') && size(f) < 100e3);

// ---- Preloading -----------------------------------------------------------
// A page's code is many small files, each naming the next. Listing them all in the
// page lets the browser fetch them together, instead of one round trip at a time.
const LIST = /\n<!-- Made by npm run offline -->\n(?:<link rel="(?:module)?preload"[^\n]*\n)*/;
/** Everything a file imports, and everything those import. Not `import()`, which waits its turn. */
function imports(file, found = new Set()) {
  for (const [, to] of readFileSync(ROOT + file, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*'(\.[^']+)'/gm)) {
    const next = posix.join(posix.dirname(file), to);
    if (!found.has(next)) { found.add(next); imports(next, found); }
  }
  return found;
}
/** A page with its list brought up to date. */
export function preloads(page) {
  const html = readFileSync(ROOT + page, 'utf8').replace(LIST, '\n'), main = html.match(/<script type="module" src="([^"]+)"/)?.[1];
  if (!main) return html;
  const needs = imports(main);
  const data = needs.has('src/shared/world.js') ? ['data/world.json'] : [];
  if (page === 'index.html') data.push('assets/town/atlas.json', 'data/story.json');
  const links = [...data.map((f) => `<link rel="preload" href="${f}" as="fetch" crossorigin>`), ...[...needs].sort().map((f) => `<link rel="modulepreload" href="${f}">`)];
  return html.replace('\n</head>', () => `\n<!-- Made by npm run offline -->\n${links.join('\n')}\n</head>`);
}
export const pages = () => readdirSync(ROOT).filter((f) => f.endsWith('.html'));

export function build() {
  const files = readdirSync(ROOT).filter((f) => /\.(html|webmanifest)$/.test(f));
  for (const folder of FOLDERS) {
    for (const entry of readdirSync(ROOT + folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) files.push(`${entry.parentPath}/${entry.name}`.slice(ROOT.length).replaceAll('\\', '/'));
    }
  }
  const list = files.filter((f) => !SKIP.test(f)).sort();
  // A file's stamp changes when it does, which tells installed copies what to fetch again.
  const stamp = (f) => createHash('sha256').update(readFileSync(ROOT + f)).digest('hex').slice(0, 10);
  const stamped = (some) => JSON.stringify(Object.fromEntries(some.map((f) => [f, stamp(f === './' ? 'index.html' : f)])), null, 2);
  // Games' pictures first and music last: a game can be played without its music.
  const music = (f) => f.endsWith('.mp3'), rest = list.filter((f) => !isCore(f));
  return `// Made by \`npm run offline\`. Do not edit by hand.
self.OFFLINE_CORE = ${stamped(['./', ...list.filter(isCore)])};
self.OFFLINE_REST = ${stamped([...rest.filter((f) => !music(f)), ...rest.filter(music)])};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const page of pages()) writeFileSync(ROOT + page, preloads(page));
  writeFileSync(`${ROOT}offline-files.js`, build());
}
