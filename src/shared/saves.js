/** A saved object, or an empty one if it is missing or damaged. */
export function readSave(storage, key) {
  try { const saved = JSON.parse(storage?.getItem(key) ?? 'null'); return saved && typeof saved === 'object' ? saved : {}; } catch { return {}; }
}
