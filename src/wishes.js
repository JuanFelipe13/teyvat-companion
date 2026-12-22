// Registro de deseos: unir importaciones y sacar estadísticas. wishes = { [uid]: { items: [], offset: { [banco]: tiradas previas } } }
import { CHARACTERS, norm } from './logic.js';

// max: tirada en la que el 5★ está asegurado; mean: tiradas de media por 5★ según la probabilidad total que publica el juego (1,6 % y 1,85 %)
export const BANNERS = [
  { id: '301', name: 'Personaje', max: 90, mean: 1 / 0.016 },
  { id: '302', name: 'Armas', max: 80, mean: 1 / 0.0185 },
  { id: '500', name: 'Crónicas', max: 90, mean: 1 / 0.016 },
  { id: '200', name: 'Permanente', max: 90, mean: 1 / 0.016 },
  { id: '100', name: 'Principiantes', limit: 20 } // solo 20 tiradas en total
];
// 5★ que pueden salir al perder el 50/50. Grupo desde la versión 5.5; hay que añadir aquí los que el juego sume al banner permanente.
const STANDARD = ['jean', 'diluc', 'qiqi', 'mona', 'keqing', 'tighnari', 'dehya', 'yumemizukimizuki'];
// Fechas en las que uno de ellos fue el promocional: conseguirlo entonces no es perder
const PROMO = {
  keqing: ['2021-02-17', '2021-03-03'], tighnari: ['2022-08-24', '2022-09-10'],
  dehya: ['2023-03-01', '2023-03-22'], yumemizukimizuki: ['2025-02-12', '2025-03-05']
};
const byName = new Map(CHARACTERS.map((c) => [norm(c.name), c]));
export const charByName = (name) => byName.get(norm(name)) ?? null;

export const bankOf = (type) => (type === '400' ? '301' : type); // los dos banners de personaje comparten contador
// Los id tienen 19 cifras: como número perderían precisión, así que se comparan como texto
const byId = (a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// ponytail: si pasa más de un año sin importar, el juego ya no guarda los deseos intermedios y ese hueco no se detecta
export function mergeWishes(wishes, { uid, items }) {
  const old = wishes[uid] ?? { items: [], offset: {} };
  const all = new Map([...old.items, ...items].map((i) => [i.id, i]));
  return { ...wishes, [uid]: { ...old, items: [...all.values()].sort(byId) } };
}

// Lo que necesita importWishes para parar al llegar a lo ya guardado
export const newestIds = (wishes) => Object.fromEntries(Object.entries(wishes).map(([uid, { items }]) =>
  [uid, Object.fromEntries([...items].sort(byId).map((i) => [bankOf(i.type), i.id]))]));

// value: tiradas hechas desde el último 5★ antes del primer deseo guardado; null lo quita
export function setOffset(wishes, uid, bank, value) {
  const { [bank]: _, ...offset } = wishes[uid].offset ?? {};
  const max = (BANNERS.find((b) => b.id === bank)?.max ?? 1) - 1;
  if (value !== null && Number.isFinite(value)) offset[bank] = Math.min(max, Math.max(0, Math.round(value)));
  return { ...wishes, [uid]: { ...wishes[uid], offset } };
}

function bannerStats(banner, items, offset) {
  // known: se sabe desde dónde contar. guaranteed: true, false o null si no se puede saber
  let pity5 = offset ?? 0, pity4 = 0, known = offset !== undefined, known4 = false, guaranteed = null;
  const fives = [];
  for (const i of items) {
    pity5++; pity4++;
    if (i.rarity === 4) { pity4 = 0; known4 = true; }
    if (i.rarity !== 5) continue;
    let result = null;
    if (banner.id === '301') {
      const id = charByName(i.name)?.id, [from, to] = PROMO[id] ?? [], day = i.time.slice(0, 10);
      if (!id) { result = 'desconocido'; guaranteed = null; } // más nuevo que los datos de la app
      else if (STANDARD.includes(id) && !(day >= from && day < to)) { result = 'perdido'; guaranteed = true; }
      else { result = guaranteed === null ? 'desconocido' : guaranteed ? 'garantizado' : 'ganado'; guaranteed = false; }
    }
    fives.push({ ...i, pity: pity5, known, result });
    pity5 = 0; known = true;
  }
  const counted = fives.filter((f) => f.known);
  const average = banner.mean && counted.length ? counted.reduce((a, f) => a + f.pity, 0) / counted.length : null;
  const won = fives.filter((f) => f.result === 'ganado').length, lost = fives.filter((f) => f.result === 'perdido').length;
  return {
    ...banner, total: items.length, pity5, known5: known, pity4, known4, guaranteed, average, counted: counted.length,
    luck: average === null ? null : banner.mean - average, // positivo: menos tiradas de lo normal
    won, lost, fives: fives.reverse()
  };
}

function monthly(items) {
  const count = {};
  for (const i of items) count[i.time.slice(0, 7)] = (count[i.time.slice(0, 7)] ?? 0) + 1;
  const keys = Object.keys(count).sort(), out = [];
  if (!keys.length) return out;
  for (let [y, m] = keys[0].split('-').map(Number); ;) {
    const month = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ month, count: count[month] ?? 0 });
    if (month >= keys.at(-1)) return out;
    if (++m > 12) { m = 1; y++; }
  }
}

export function wishStats({ items = [], offset = {} } = {}) {
  const sorted = [...items].sort(byId), beginner = items.filter((i) => i.type === '100').length;
  return {
    total: items.length,
    primogems: (items.length - beginner) * 160 + beginner * 128, // el de principiantes cuesta 8 destinos por cada 10 tiradas
    banners: BANNERS.map((b) => bannerStats(b, sorted.filter((i) => bankOf(i.type) === b.id), offset?.[b.id])),
    months: monthly(items)
  };
}
