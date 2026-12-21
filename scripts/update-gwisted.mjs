// Segunda fuente de DPS: equipos calculados que publica gwisted.com, para personajes que la base de KQM aún no cubre.
// Uso: node scripts/update-gwisted.mjs [carpeta con las páginas ya descargadas]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(f, 'utf8')), game = J('src/gamedata.json'), key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const chars = Object.fromEntries(game.characters.map((c) => [c.id, c])), weapons = Object.fromEntries(game.weapons.map((w) => [key(w.en), w.name])), sets = Object.fromEntries(game.sets.map((s) => [key(s.en), s.es]));
const BASE = 'https://gwisted.com', ALIAS = { tsaritsa: 'anastasya', mizuki: 'yumemizukimizuki' };
const idOf = (raw) => { const slug = raw.replace('genshin-impact-', ''), k = key(slug); return /traveler|aether|lumine/.test(k) ? 'traveler' : [ALIAS[k], k, slug.split('-').at(-1), slug.split('-')[0]].find((x) => chars[x]); };
const get = async (url) => {
  for (let i = 0; ; i++) try { const r = await fetch(url, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${url} respondió ${r.status}`); return await r.text(); } catch (e) { if (i === 2) throw e; }
};
// Los datos van dentro de la página, en trozos de texto JSON
function calculations(html) {
  let s = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) s += JSON.parse(m[1]);
  const start = s.indexOf('"calculations":{') + 15;
  if (start < 15) return [];
  let depth = 0, quoted = false, end = start;
  for (; end < s.length; end++) {
    const c = s[end];
    if (quoted) { if (c === '\\') end++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{') depth++; else if (c === '}' && !--depth) break;
  }
  return JSON.parse(s.slice(start, end + 1)).teams ?? [];
}
// "Odette EE > Faru QE > ..." -> pasos; si algún nombre no se reconoce, null
function rotation(text, members) {
  const line = text?.match(/Rotation:?\s*([^\n]+(?:>|→)[^\n]+)/)?.[1];
  if (!line) return null;
  const NICK = { nastya: 'anastasya', tsaritsa: 'anastasya', nitsa: 'vodyanitsa', trav: 'traveler', sand: 'sandrone' };
  let last;
  const steps = line.split(/->|>|→/).map((p) => {
    const step = p.trim(), clean = /^\([A-Z][a-z]+ /.test(step) || !step.includes('(') ? step.replace(/^\(|\)$/g, '') : step;
    const [, name, action] = clean.match(/^([A-Z][a-z]{2,})\s+(.+)$/) ?? [], n = name?.toLowerCase();
    if (!name) return last && { member: last, action: clean }; // sigue el mismo personaje
    last = members.find((m) => NICK[n] === m || m.includes(n));
    return last && { member: last, action: action.trim() };
  });
  return steps.every(Boolean) ? steps : null;
}
const pages = process.argv[2] ? readdirSync(process.argv[2]).filter((f) => f.endsWith('.html')).map((f) => [f.slice(0, -5), () => readFileSync(`${process.argv[2]}/${f}`, 'utf8')])
  : [...new Set([...(await get(`${BASE}/sitemap.xml`)).matchAll(/genshin-impact\/characters\/([a-z-]+)</g)].map((m) => m[1]))].map((n) => [n, () => get(`${BASE}/games/genshin-impact/characters/${n}`)]);
const raw = new Map(), odd = new Set();
for (let i = 0; i < pages.length; i += 4) await Promise.all(pages.slice(i, i + 4).map(async ([slug, load]) => { for (const t of calculations(await load())) raw.has(t.id) || raw.set(t.id, { ...t, slug }); }));
const FIX = { sacrificialfragement: 'sacrificialfragments', favoniousbow: 'favoniuswarbow', favouniouscodex: 'favoniuscodex', thrillingtalesofdraginslayer: 'thrillingtalesofdragonslayers' };
const OTHER = { battlepasspolearmunspecified: 'Lanza del pase de batalla', craftable: 'Arma forjable', staredge: 'Staredge' };
const name = (table, s) => { const k = key(s ?? '').replace(/r\d$/, ''), j = FIX[k] ?? k; return s ? table[j] ?? OTHER[j] ?? (odd.add(s), s) : null; };
const setNames = Object.fromEntries([...raw.values()].flatMap((t) => t.members).flatMap((m) => m.artifacts?.sets ?? []).map((s) => [s.id, s.name]));
const best = new Map();
for (const t of raw.values()) {
  const members = t.members.map((m) => idOf(m.character_id)), text = `${t.note ?? ''}\n${t.team_name}\n${JSON.stringify(t.details ?? {})}`;
  if (new Set(members).size !== 4 || members.includes(undefined) || !(t.team_dps > 1000) || /private sheet/i.test(text)) continue;
  const gear = t.members.map((m) => {
    const c = m.character_name.match(/\bC(\d)\b/)?.[1] ?? m.details?.constellation, load = m.details?.artifact_loadout ?? m.artifacts, list = [load?.set1Id, load?.set2Id].map((id) => setNames[id]).filter(Boolean);
    return { c: c == null ? null : +c, w: name(weapons, m.weapon_name), r: m.refinement ?? (+m.weapon_name?.match(/ R(\d)$/)?.[1] || null), s: list.map((x) => `${list.length > 1 ? 2 : 4} ${name(sets, x)}`).join(' + ') };
  });
  const cons = Math.max(...gear.map((g, i) => (chars[members[i]].rarity === 5 && members[i] !== 'traveler' ? g.c ?? 0 : 0)));
  if (cons > 2) continue;
  const share = t.members.map((m) => m.damage_share), field = t.members.map((m) => m.details?.field_time_seconds), sum = share.reduce((a, b) => a + b, 0);
  const team = {
    src: t.id, dps: Math.round(t.team_dps), members, beta: /beta/i.test(text), url: `${BASE}/games/genshin-impact/characters/${t.slug}#calculations`, gear, rotation: rotation(t.note ?? t.details?.note, members),
    split: Math.abs(sum - 100) < 2 ? { dps: share.map((x) => Math.round((x / 100) * t.team_dps)), field: field.every((x) => x > 0) ? field.map((x) => Math.round((x / field.reduce((a, b) => a + b)) * 100)) : null } : null
  };
  // De un mismo equipo: primero datos que no sean de la beta, luego menos constelaciones, luego más DPS
  const k = [...members].sort().join(), old = best.get(k), rank = [team.beta ? 1 : 0, cons, -team.dps];
  const diff = old ? rank.map((x, i) => x - old.rank[i]).find((d) => d) ?? 0 : -1;
  if (diff < 0) best.set(k, { rank, team });
}
if (best.size < 50) throw new Error('Llegaron muy pocos equipos; no se guarda nada.');
writeFileSync('src/gwisted.json', JSON.stringify([...best.values()].map((b) => b.team)));
console.log(`${raw.size} cálculos, ${best.size} equipos; con rotación ${[...best.values()].filter((b) => b.team.rotation).length}, beta ${[...best.values()].filter((b) => b.team.beta).length}${odd.size ? `; nombres sin traducir: ${[...odd].join(', ')}` : ''}`);
