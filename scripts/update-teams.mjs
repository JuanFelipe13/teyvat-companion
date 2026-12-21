// Descarga los equipos simulados de la base pública de KQM (gcsim) y guarda la mejor simulación de cada combinación.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseRotation } from './rotation.mjs';
const game = JSON.parse(readFileSync('src/gamedata.json', 'utf8'));
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const chars = Object.fromEntries(game.characters.map((c) => [c.id, c]));
const weapons = Object.fromEntries(game.weapons.map((w) => [key(w.en), w]));
const sets = Object.fromEntries(game.sets.map((s) => [key(s.en), s]));
const ALIAS = { raidenshogun: 'raiden', kukishinobu: 'kuki', kaedeharakazuha: 'kazuha' };
const idOf = (n) => (/^(lumine|aether)/.test(n) ? 'traveler' : ALIAS[n] ?? n);

const entries = [];
if (process.argv[2]) entries.push(...JSON.parse(readFileSync(process.argv[2], 'utf8')));
else for (let skip = 0; ; skip += 100) {
  const q = encodeURIComponent(JSON.stringify({ query: {}, limit: 100, skip, sort: { _id: 1 } }));
  const r = await fetch(`https://db.kqm.gg/api/db?q=${q}`, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`KQM respondió ${r.status}`);
  const { data } = await r.json();
  if (!data?.length) break;
  entries.push(...data);
}
const best = new Map(), withCons = new Map(), stats = {};
// Posiciones de cada stat final en los datos de gcsim
const STAT = { def: [2, 1], hp: [3, 1], atk: [5, 1], er: [7, 100], em: [8, 1], cr: [9, 100], cd: [10, 100] };
for (const e of entries) {
  const s = e.summary, ids = s.team.map((t) => idOf(t.name));
  // Solo equipos verificados, 4 personajes y un objetivo
  if (s.target_count !== 1 || !e.accepted_tags?.includes(1) || ids.length !== 4 || new Set(ids).size !== 4 || ids.some((i) => !chars[i])) continue;
  // Se prefieren los 5★ sin constelaciones; con C1 o C2 solo valen si no hay otra simulación de ese equipo
  const cons = Math.max(...s.team.map((t, i) => (chars[ids[i]].rarity === 5 && ids[i] !== 'traveler' ? t.cons ?? 0 : 0)));
  if (cons > 2) continue;
  const into = cons ? withCons : best;
  if (!cons) s.team.forEach((t, i) => t.snapshot && (stats[ids[i]] ??= []).push({ dps: s.mean_dps_per_target, v: t.snapshot }));
  const k = [...ids].sort().join();
  if (into.get(k)?.dps >= s.mean_dps_per_target) continue;
  into.set(k, {
    db: e._id, dps: Math.round(s.mean_dps_per_target), members: ids, year: new Date(+e.create_date * 1000).getUTCFullYear() || null, desc: (e.description ?? '').replace(/\s+/g, ' ').slice(0, 240),
    rot: parseRotation(e.config ?? '', s.team.map((t) => t.name)),
    gear: s.team.map((t) => ({
      c: t.cons ?? 0, w: weapons[t.weapon.name]?.name ?? t.weapon.name, r: t.weapon.refine ?? 1,
      s: Object.entries(t.sets ?? {}).filter(([, n]) => n >= 2).map(([n, q]) => `${q >= 4 ? 4 : 2} ${sets[n]?.es ?? n}`).join(' + '),
      ...(/^(lumine|aether)/.test(t.name) && { el: t.element })
    }))
  });
}
for (const [k, t] of withCons) if (!best.has(k)) best.set(k, t);
const teams = [...best.values()].sort((a, b) => b.dps - a.dps);
if (teams.length < 1000) throw new Error('Llegaron muy pocos equipos; no se guarda nada.');
writeFileSync('src/teams.json', JSON.stringify(teams));
// Stats de referencia: mediana de la mitad de simulaciones con más DPS de cada personaje
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];
writeFileSync('src/simstats.json', JSON.stringify(Object.fromEntries(Object.entries(stats).filter(([, l]) => l.length >= 5).map(([id, l]) => {
  const top = l.sort((a, b) => b.dps - a.dps).slice(0, Math.max(5, l.length >> 1));
  return [id, Object.fromEntries(Object.entries(STAT).map(([k, [i, m]]) => [k, Math.round(median(top.map((t) => t.v[i])) * m)]))];
}))));
console.log(`${entries.length} simulaciones, ${teams.length} equipos distintos, ${teams.filter((t) => t.rot).length} con rotación traducida`);
