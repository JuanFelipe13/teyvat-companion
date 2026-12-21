// Para los equipos con rotación en español, trae de la base de KQM el DPS y el tiempo en campo reales de cada personaje.
import { readFileSync, writeFileSync } from 'node:fs';
const J = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const headers = { 'User-Agent': 'TeyvatCompanion/1.0' }, signal = () => AbortSignal.timeout(20000);
const teams = new Map(J('src/teams.json').map((t) => [t.db, t])), out = J('src/details.json', {});
const queue = Object.keys(J('src/guides.json').rotations).filter((db) => teams.has(db) && !out[db]);
const ALIAS = { raidenshogun: 'raiden', kukishinobu: 'kuki', kaedeharakazuha: 'kazuha' };
const idOf = (n) => (/^(lumine|aether)/.test(n) ? 'traveler' : ALIAS[n] ?? n);
let bad = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let db; (db = queue.shift()); ) try {
    const r = await fetch(`https://db.kqm.gg/api/share/db/${db}`, { headers, signal: signal() });
    const { statistics: s, character_details } = await r.json(), order = character_details.map((c) => c.name), sum = s.character_dps.reduce((a, c) => a + c.mean, 0);
    // Debe ser la misma simulación que la de la base
    if (Math.abs(sum / teams.get(db).dps - 1) > 0.05) throw new Error(`no cuadra: ${Math.round(sum)} / ${teams.get(db).dps}`);
    // y listar a los personajes en el mismo orden
    if (order.some((n, i) => idOf(n) !== teams.get(db).members[i])) throw new Error(`orden distinto: ${order}`);
    const time = s.field_time.reduce((a, c) => a + c.mean, 0);
    out[db] = { dps: s.character_dps.map((c) => Math.round(c.mean)), field: s.field_time.map((c) => Math.round((c.mean / time) * 100)) };
  } catch (e) { bad++; console.log(db, e.message); }
}));
writeFileSync('src/details.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'desgloses,', bad, 'fallidos');
