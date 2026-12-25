// How he looks right now, for any screen that shows him: the town, the staff room and
// the story. With nothing changed in the mirror, everyone keeps the original paintings.
import { heroStage, readSave } from '../progress.js';
import { openCloset } from './closet.js';
import { closeUp, figure } from './portrait.js';
import { drawHead } from './head.js';
import { headed, walks } from './walker.js';

const wearing = (storage) => readSave(storage, 'pharmageddon.town.v1').wearing;
const painting = (storage, id) => (!id || id === 'town' || id === 'made' ? `stage${heroStage(storage)}` : id);
/** Has the player changed him, so that he has to be drawn? */
export function changed(storage) { return wearing(storage) === 'made' || !openCloset(storage).plain; }

// The faces he pulls. Anything not here is calm.
const MOODS = {
  point: { brows: 'sharp', mouth: 'stern' }, shout: { eyes: 'round', brows: 'sharp', mouth: 'shout' }, think: { eyes: 'sleepy', mouth: 'stern' }, shrug: { brows: 'soft', mouth: 'smirk' },
  plead: { eyes: 'round', brows: 'soft', mouth: 'stern' }, laugh: { eyes: 'shut', brows: 'soft', mouth: 'laugh' }, proud: { mouth: 'smirk' }, bow: { eyes: 'shut', mouth: 'calm' },
};
/** Him for a talking scene, as two pictures that stack: { body, head, neck }, 720 by 1080. The head tilts about `neck`. */
export async function heroPortrait(storage, pose = 'calm') {
  const closet = openCloset(storage), id = wearing(storage), fig = await figure(closet.face, id === 'made' ? closet.data.clothes : painting(storage, id));
  const head = document.createElement('canvas'), { x, y, s } = fig.head; head.width = 720; head.height = 1080;
  const g = head.getContext('2d'); g.setTransform(s, 0, 0, s, x, y); drawHead(g, { ...closet.face, ...MOODS[pose] });
  return { body: fig.body, head, neck: [x + 509 * s, y + 186 * s] };
}

// The last few pictures painted, as each takes a moment.
const kept = new Map();
function keep(key, make) {
  if (!kept.has(key)) { kept.set(key, make().catch((e) => { kept.delete(key); throw e; })); if (kept.size > 4) kept.delete(kept.keys().next().value); }
  return kept.get(key);
}
/** His walking sheet in one of the town's styles, or null if the painted one will do. `file` finds the painted one. */
export function heroWalks(storage, look, id, file) {
  const closet = openCloset(storage), { face, data } = closet;
  if (id === 'made') return keep(JSON.stringify([look, face, data.clothes]), () => walks(look, face, data.clothes));
  return closet.plain ? null : keep(JSON.stringify([look, face, file]), () => headed(look, face, painting(storage, id), file));
}
/** His face for the town's talk box, or null if the painted one will do. */
export async function heroFace(storage, size) {
  if (!changed(storage)) return null;
  const closet = openCloset(storage), id = wearing(storage);
  return closeUp(await figure(closet.face, id === 'made' ? closet.data.clothes : painting(storage, id)), closet.face, size);
}
