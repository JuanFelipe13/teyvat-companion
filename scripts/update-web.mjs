// Equipos recomendados en genshin-builds.com (sin DPS): cubre a los personajes nuevos que aún no tienen simulaciones.
import { readFileSync, writeFileSync } from 'node:fs';
const { characters } = JSON.parse(readFileSync('src/gamedata.json', 'utf8')), ids = new Set(characters.map((c) => c.id));
const BASE = 'https://genshin-builds.com/en/teams';
// arataki_itto -> aratakiitto, hu_tao -> hutao, traveler_cryo -> traveler
const idOf = (slug) => { const k = slug.replace(/[^a-z]/g, ''), short = slug.split('_').at(-1); return slug.startsWith('traveler') ? 'traveler' : [k, short, slug.split('_')[0]].find((x) => ids.has(x)); };
const get = async (url) => {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(20000) }); if (r.ok) return r.text(); if (r.status === 404) return ''; throw new Error(`${url} respondió ${r.status}`); } catch (e) { if (i === 2) throw e; }
  }
};
const slugs = [...new Set([...(await get(BASE)).matchAll(/href="\/en\/teams\/([a-z_]+)"/g)].map((m) => m[1]))].filter((s) => s !== 'builder');
const found = new Map(), unknown = new Set();
const read = async (slug) => {
  const html = await get(`${BASE}/${slug}`);
  for (const block of html.split('id="goto-').slice(1)) {
    const [head] = block.split('role="button"'), tier = head.match(/Team Rating:\s*(?:<!--.*?-->)?\s*([SABCD]+)/)?.[1] ?? null;
    const m = [...head.matchAll(/best team guide" href="\/en\/teams\/([a-z_]+)"/g)].map((x) => x[1]).slice(0, 4);
    const members = m.map((s) => idOf(s) ?? (unknown.add(s), null));
    if (new Set(members).size !== 4 || members.includes(null)) continue;
    const key = [...members].sort().join(), el = m.find((s) => s.startsWith('traveler_'))?.split('_')[1];
    if (!found.has(key)) found.set(key, { members, dps: null, tier, url: `${BASE}/${slug}`, ...(el && { el }) });
  }
};
for (let i = 0; i < slugs.length; i += 6) await Promise.all(slugs.slice(i, i + 6).map(read)); // de 6 en 6 para no saturar la web
if (found.size < 100) throw new Error('Llegaron muy pocos equipos; no se guarda nada.');
writeFileSync('src/webteams.json', JSON.stringify([...found.values()]));
console.log(`${slugs.length} páginas, ${found.size} equipos distintos${unknown.size ? `, sin reconocer: ${[...unknown].join(' ')}` : ''}`);
