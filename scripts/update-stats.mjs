// Descarga las estadísticas base de personajes, armas y sets para calcular los totales. Ejecutar después de update-data.mjs.
import { readFile, writeFile } from 'node:fs/promises';
const headers = { 'User-Agent': 'TeyvatCompanion/1.0' };
const get = async (path) => {
  for (let i = 0; ; i++) try {
    const r = await fetch(`https://gi.yatta.moe/api/v2/${path}`, { headers, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status);
    return (await r.json()).data;
  } catch (e) { if (i === 2) throw new Error(`${path}: ${e.message}`); }
};
const game = JSON.parse(await readFile('src/gamedata.json', 'utf8'));
const old = await readFile('src/stats.json', 'utf8').then(JSON.parse, () => ({ characters: {}, weapons: {} }));
const PROP = {
  HP_PERCENT: 'Vida%', ATTACK_PERCENT: 'ATQ%', DEFENSE_PERCENT: 'DEF%', CRITICAL: 'Prob. CRIT', CRITICAL_HURT: 'Daño CRIT',
  CHARGE_EFFICIENCY: 'Recarga de Energía', ELEMENT_MASTERY: 'Maestría Elemental'
};
const round = (n) => +n.toFixed(4), stat = (type, v) => { const k = PROP[type.replace('FIGHT_PROP_', '')]; return k && v ? [k, round(k === 'Maestría Elemental' ? v : v * 100)] : null; };
const KEYS = ['HP', 'ATTACK', 'DEFENSE'].map((k) => `FIGHT_PROP_BASE_${k}`);
// Cada ascenso: nivel máximo, lo que suma a Vida, ATQ y DEF base, y su estadística extra
const promote = (u) => u.promote.map((p) => [p.unlockMaxLevel, ...KEYS.map((k) => round(p.addProps?.[k] ?? 0)), Object.entries(p.addProps ?? {}).filter(([k]) => !KEYS.includes(k)).map(([k, v]) => stat(k, v)).find(Boolean) ?? null]);
const base = (u) => KEYS.map((k) => { const p = u.prop.find((x) => x.propType === k); return p ? [round(p.initValue), p.type] : null; });

const curve = async (n) => {
  const d = await get(`static/${n}`), names = Object.keys(d['1'].curveInfos);
  return Object.fromEntries(names.map((k) => [k, Array.from({ length: 100 }, (_, i) => d[i + 1]?.curveInfos[k] ?? null)]));
};
const [avatarCurve, weaponCurve, avatars, relics, arms] = [await curve('avatarCurve'), await curve('weaponCurve'), (await get('es/avatar')).items, (await get('es/reliquary')).items, (await get('es/weapon')).items];
const out = { curves: { ...avatarCurve, ...weaponCurve }, characters: {}, weapons: {}, sets: {}, icons: {} };
// Nombres de las imágenes para la wiki, y las variantes del Viajero
out.icons.weapons = Object.fromEntries(game.weapons.filter((w) => arms[w.id]?.icon).map((w) => [w.name, arms[w.id].icon]));
out.icons.sets = Object.fromEntries(game.sets.filter((s) => relics[s.id]?.icon).map((s) => [s.es, relics[s.id].icon]));
out.travelers = Object.keys(avatars).filter((k) => k.startsWith('10000007-')).map((k) => k.split('-')[1]);

const SET = [[/^Vida \+([\d.]+)%/, 'Vida%'], [/^ATQ \+([\d.]+)%/, 'ATQ%'], [/^DEF \+([\d.]+)%/, 'DEF%'], [/^DEF \+(\d+)\./, 'DEF plana'], [/^Vida Máx\. \+(\d+)/, 'Vida plana'], [/^Maestría Elemental \+(\d+)/, 'Maestría Elemental'], [/^Recarga de Energía \+([\d.]+)%/, 'Recarga de Energía'], [/^Prob\. CRIT \+([\d.]+)%/, 'Prob. CRIT']];
for (const s of game.sets) {
  const text = Object.values(relics[s.id]?.affixList ?? {})[0] ?? '', hit = SET.map(([re, k]) => [k, +text.match(re)?.[1]]).find(([, v]) => v);
  if (hit) out.sets[s.es] = hit;
}
const jobs = [
  ...game.characters.map((c) => async () => {
    const key = Object.keys(avatars).find((k) => k === String(c.avatarId)) ?? Object.keys(avatars).find((k) => k.startsWith(`${c.avatarId}-`));
    const u = (await get(`es/avatar/${key}`)).upgrade;
    out.characters[c.id] = { base: base(u), promote: promote(u) };
  }),
  ...game.weapons.map((w) => async () => {
    const u = (await get(`es/weapon/${w.id}`)).upgrade, sub = u.prop.find((p) => !KEYS.includes(p.propType)), s = sub && stat(sub.propType, sub.initValue);
    out.weapons[w.name] = { base: base(u), promote: promote(u), sub: s ? [...s, sub.type] : null };
  })
];
let failed = 0;
const names = [...game.characters.map((c) => ['characters', c.id]), ...game.weapons.map((w) => ['weapons', w.name])], queue = jobs.map((j, i) => [j, names[i]]);
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let x; (x = queue.shift()); ) try { await x[0](); } catch (e) {
    const [kind, k] = x[1], kept = old[kind][k];
    if (kept) out[kind][k] = kept; else { failed++; console.log('sin estadísticas:', k, e.message); }
  }
}));
// Solo las curvas que se usan
const used = new Set([...Object.values(out.characters), ...Object.values(out.weapons)].flatMap((x) => [...x.base.map((b) => b?.[1]), x.sub?.[2]]));
out.curves = Object.fromEntries(Object.entries(out.curves).filter(([k]) => used.has(k)));
for (const k of ['characters', 'weapons']) out[k] = Object.fromEntries(Object.entries(out[k]).sort(([a], [b]) => a.localeCompare(b)));
await writeFile('src/stats.json', JSON.stringify(out));
console.log(`${Object.keys(out.characters).length} personajes, ${Object.keys(out.weapons).length} armas, ${Object.keys(out.sets).length} sets con bono fijo, ${failed} sin datos`);
