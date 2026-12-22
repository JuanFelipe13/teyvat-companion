// Descarga nombres oficiales (español/inglés) y retratos. Ejecutar tras cada versión nueva del juego.
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
const STORE = 'https://raw.githubusercontent.com/EnkaNetwork/API-docs/master/store/gi/';
const headers = { 'User-Agent': 'TeyvatCompanion/1.0' };
const get = async (n) => {
  const r = await fetch(STORE + n + '.json', { headers });
  if (!r.ok) throw new Error(`${n}: ${r.status}`);
  return r.json();
};
const [avatars, locs, relics, weapons] = await Promise.all(['avatars', 'locs', 'relics', 'weapons'].map(get));
const name = (h, l = 'es') => locs[l][String(h)] ?? '';
const ELEMENT = { Ice: 'Cryo', Fire: 'Pyro', Water: 'Hydro', Electric: 'Electro', Wind: 'Anemo', Rock: 'Geo', Grass: 'Dendro' };
const WTYPE = { 1: 'Espada Ligera', 2: 'Mandoble', 3: 'Arco', 4: 'Lanza', 5: 'Catalizador' };
const WEAPON = { SWORD_ONE_HAND: WTYPE[1], CLAYMORE: WTYPE[2], BOW: WTYPE[3], POLE: WTYPE[4], CATALYST: WTYPE[5] };
const SLUG = { 'Raiden Shogun': 'raiden', 'Kuki Shinobu': 'kuki', 'Kaedehara Kazuha': 'kazuha' };

const characters = Object.entries(avatars)
  .filter(([k]) => /^\d+$/.test(k) && !/^(1000011[78]|10000005)$/.test(k)) // sin variantes ni maniquíes; el Viajero es uno solo
  .map(([k, a]) => {
    const en = name(a.NameTextMapHash, 'en');
    return {
      avatarId: +k,
      id: en === 'Traveler' ? 'traveler' : SLUG[en] ?? en.toLowerCase().replace(/[^a-z]/g, ''),
      name: en === 'Traveler' ? 'Viajera / Viajero' : name(a.NameTextMapHash),
      element: ELEMENT[a.Element] ?? null,
      rarity: a.QualityType.includes('ORANGE') ? 5 : 4,
      weapon: WEAPON[a.WeaponType?.replace('WEAPON_', '')] ?? WTYPE[1],
      skills: a.SkillOrder,
      icon: (a.SideIconName ?? '').split('/').pop().replace('_Side_', '_')
    };
  })
  .filter((c) => c.name && c.id);
const data = {
  characters,
  sets: Object.entries(relics.Sets).map(([k, s]) => ({ id: +k, es: name(s.Name), en: name(s.Name, 'en') })).filter((s) => s.es),
  weapons: Object.entries(weapons).map(([k, w]) => ({ id: +k, name: name(w.NameTextMapHash), en: name(w.NameTextMapHash, 'en'), type: WTYPE[w.WeaponType], rarity: w.Rarity })).filter((w) => w.name)
};
// Nombres de las 5 piezas de cada set, para el lector de capturas. Solo se piden los que falten; si la web falla, se conserva lo que hubiera.
const SLOTS = { EQUIP_BRACER: 'Flor', EQUIP_NECKLACE: 'Pluma', EQUIP_SHOES: 'Reloj', EQUIP_RING: 'Cáliz', EQUIP_DRESS: 'Corona' };
const old = await readFile('src/gamedata.json', 'utf8').then(JSON.parse, () => ({}));
const suit = async (id, lang) => {
  const r = await fetch(`https://gi.yatta.moe/api/v2/${lang}/reliquary/${id}`, { headers, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).data.suit;
};
for (const s of data.sets) {
  s.pieces = old.sets?.find((o) => o.id === s.id)?.pieces;
  if (s.pieces) continue;
  try {
    const [es, en] = await Promise.all([suit(s.id, 'es'), suit(s.id, 'en')]);
    s.pieces = Object.fromEntries(Object.entries(SLOTS).filter(([k]) => es[k]?.name && en[k]?.name).map(([k, slot]) => [slot, [es[k].name, en[k].name]]));
    await new Promise((ok) => setTimeout(ok, 200));
  } catch (e) { console.log('sin nombres de piezas:', s.es, e.message); }
}
await writeFile('src/gamedata.json', JSON.stringify(data));
await mkdir('public/avatars', { recursive: true });
const queue = [...characters];
let failed = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let c; (c = queue.shift()); ) {
    const file = `public/avatars/${c.id}.png`;
    if (await access(file).then(() => true, () => false)) continue;
    const r = await fetch(`https://enka.network/ui/${c.icon}`, { headers });
    if (r.ok) await writeFile(file, Buffer.from(await r.arrayBuffer()));
    else { failed++; console.log('sin retrato:', c.name, r.status); }
  }
}));
console.log(`${characters.length} personajes, ${data.sets.length} sets, ${data.weapons.length} armas, ${failed} retratos fallidos`);
