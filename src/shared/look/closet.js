// What the mirror remembers: his face, the clothes put together by hand, the hangers
// they are kept on, and which dearer pieces are paid for.
import { readSave } from '../saves.js';
import { costOf, goodClothes, goodFace, isPlain, priced } from './options.js';

const KEY = 'pharmageddon.mirror.v1';
export const HANGERS = 12;

export function openCloset(storage) {
  const saved = readSave(storage, KEY);
  const data = {
    face: goodFace(saved.face), clothes: goodClothes(saved.clothes),
    owned: [...new Set((Array.isArray(saved.owned) ? saved.owned : []).filter((k) => typeof k === 'string' && k.includes(':') && costOf(k)))],
    hangers: (Array.isArray(saved.hangers) ? saved.hangers : []).slice(0, HANGERS).filter((h) => h && typeof h === 'object').map((h) => ({ face: goodFace(h.face), clothes: goodClothes(h.clothes) })),
  };
  const save = () => { try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* play on unsaved */ } };
  const owing = (clothes) => priced(clothes).filter(([k]) => !data.owned.includes(k));
  const due = (clothes) => owing(clothes).reduce((n, [, cost]) => n + cost, 0);
  return {
    data, owing, due,
    get face() { return data.face; },
    get plain() { return isPlain(data.face); },
    has: (key) => !costOf(key) || data.owned.includes(key),
    setFace(face) { data.face = goodFace(face); save(); },
    /** Put these on, paying for any piece that isn't his yet. Says whether he could. */
    wear(clothes, business) {
      const good = goodClothes(clothes), list = owing(good), cost = due(good);
      if (cost && !business?.spend(cost)) return false;
      data.owned.push(...list.map(([k]) => k)); data.clothes = good; save();
      return true;
    },
    hang(face, clothes) { if (data.hangers.length >= HANGERS) return false; data.hangers.push({ face: goodFace(face), clothes: goodClothes(clothes) }); save(); return true; },
    unhang(i) { const [gone] = data.hangers.splice(i, 1); save(); return gone; },
    rehang(i, hanger) { data.hangers.splice(i, 0, hanger); save(); },
  };
}
