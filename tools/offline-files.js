// Lists every file the game needs, so the installed game can save them all for
// playing offline. Run `npm run offline` after adding or changing game files.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const FOLDERS = ['assets', 'data', 'src'];
// Icons are saved by the phone itself when it installs the game.
// The town's other art styles are big, so each is saved the first time it is worn.
const SKIP = /\.(md|txt)$|(^|\/)\.|^assets\/icons\/(?!favicon)|^assets\/town\/looks\/[^/]+\//;

export function build() {
  const files = readdirSync(ROOT).filter((f) => /\.(html|webmanifest)$/.test(f));
  for (const folder of FOLDERS) {
    for (const entry of readdirSync(ROOT + folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) files.push(`${entry.parentPath}/${entry.name}`.slice(ROOT.length).replaceAll('\\', '/'));
    }
  }
  const list = files.filter((f) => !SKIP.test(f)).sort();
  // The fingerprint changes with any file, which tells installed copies to update.
  const hash = createHash('sha256');
  for (const f of list) hash.update(f).update(readFileSync(ROOT + f));
  return `// Made by \`npm run offline\`. Do not edit by hand.
// Fingerprint: ${hash.digest('hex').slice(0, 16)}
self.OFFLINE_FILES = ${JSON.stringify(['./', ...list], null, 2)};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(`${ROOT}offline-files.js`, build());
