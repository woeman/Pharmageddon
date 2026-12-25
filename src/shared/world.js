// Names and jokes for every mode, from data/world.json. The rules never need
// this file, only the pages do. Game numbers live in zombies.js instead.
const HERO = 'the pharmacist'; // until he has a name

export async function loadWorld(url = 'data/world.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url}: ${res.status}`);
  return readWorld(await res.json());
}

export function readWorld(raw) {
  const data = JSON.parse(JSON.stringify(raw).replaceAll('{HERO}', HERO));
  const folk = Object.fromEntries([...data.zombies, ...data.bosses].map((z) => [z.id, z]));
  return {
    chain: data.chain,
    lines: data.lines,
    interns: data.interns,
    medicines: data.medicines,
    town: data.town,
    pharmacies: data.pharmacies,
    battler: data.battler,
    placeName: (id) => data.locations.find((l) => l.id === id)?.name ?? id,
    mode: (id) => (id === 'battle' ? { id, setup: 'Pet interns settle it for the rival pharmacy owners', ...data.battler, name: data.battler.name } : data.modes.find((m) => m.id === id)),
    zombieName: (type) => folk[type]?.name ?? type,
    curedLine: (type) => folk[type]?.cured_line ?? '',
    pick: (group) => data.lines[group][Math.floor(Math.random() * data.lines[group].length)],
  };
}
