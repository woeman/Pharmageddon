// The town's art styles. Each one redraws everything: streets, buildings, trees,
// people, faces, rooms and the title. The map underneath never changes.
export const LOOKS = [
  { id: 'pixel', name: 'Golden Hour', blurb: 'Sunset in chunky pixels. The town as it opened.', calm: false },
  { id: 'watercolour', name: 'Watercolour Morning', blurb: 'Soft washes on good paper. Nobody has raised their voice yet.', calm: true },
  { id: 'woodblock', name: 'Moonlit Woodblock', blurb: 'Quiet indigo ink and one patient moon.', calm: true },
  { id: 'paper', name: 'Paper Cut-Outs', blurb: 'Plain shapes, soft shadows, safe scissors.', calm: true },
  { id: 'neon', name: 'Neon After Dark', blurb: 'Every light in Brisbane at once. Sunglasses advised.', calm: false },
];
/** The look that a style over the whole game is drawn from. */
export const BASE = 'paper';
export const lookFor = (id) => LOOKS.find((l) => l.id === id) ?? LOOKS[0];
/** Where a look keeps its pictures. */
export const folder = (id) => (id === 'pixel' ? 'assets/town' : `assets/town/looks/${id}`);

const url = (path) => new URL(`../../${path}`, import.meta.url);
const kept = new Map();
export function picture(path) {
  if (!kept.has(path)) {
    kept.set(path, new Promise((done, fail) => {
      const i = new Image();
      i.onload = () => i.decode().then(() => done(i), () => done(i));
      i.onerror = () => { kept.delete(path); fail(new Error(`Could not load ${path}`)); };
      i.src = url(`${path}.webp`);
    }));
  }
  return kept.get(path);
}
/** Let go of a look's pictures, so a phone only holds one town at a time. */
function forget(keep) { for (const path of kept.keys()) if (!path.startsWith(`${keep}/`) && path.includes('/looks/')) kept.delete(path); }

/** Fetch everything a look needs before it goes on. */
export async function loadLook(id, { atlas, trees, calm }) {
  const at = folder(id), own = id !== 'pixel';
  const [brush, things, folk, faces, pets, ground, sheet] = await Promise.all([
    import(`./looks/${id}.js`), picture(`${at}/things`), picture(`${at}/folk`), picture(`${at}/faces`), picture(`${at}/pets`),
    own ? null : picture(`${at}/ground`), own ? fetch(url(`${at}/sheet.json`)).then((r) => { if (!r.ok) throw new Error(`Could not load ${id}`); return r.json(); }) : null,
  ]);
  // Only a sprite this look has no picture of needs the first look's sheet.
  const plain = own && Object.keys(atlas.things).every((name) => sheet.things[name]) ? null : await picture('assets/town/things');
  forget(at);
  return {
    id, plain, things, folk, faces, pets,
    res: sheet?.res ?? 1, pad: sheet?.pad ?? 0, spots: sheet?.things ?? atlas.things,
    paint: brush.create({ atlas, trees, calm, pictures: { ground } }),
  };
}
