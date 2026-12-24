// Reúne en src/tierlist.json el puesto que dan a cada personaje las tier lists publicadas.
// Uso: node scripts/update-tierlist.mjs   (tres páginas; unos segundos)
import { writeFileSync } from 'node:fs';
import { text, who } from './names.mjs';
const ROLE = { 'on-field dps': 'main', 'damage support': 'sub', 'pure support / sustain': 'support', maindps: 'main', subdps: 'sub', support: 'support', 'main dps': 'main', dps: 'main', 'sub dps': 'sub' };
const get = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
  return (await r.text()).replace(/<script[\s\S]*?<\/script>/g, '');
};
const SITES = {
  Prydwen: { url: 'https://www.prydwen.gg/genshin-impact/tier-list', version: /Tier List \((\d\.\d)\)/, order: ['T0', 'T0.5', 'T1', 'T1.5', 'T2', 'T3', 'T4', 'T5'],
    count: (h) => h.split('class="emp-name"').length - 1,
    read: (h) => h.split(/class="custom-tier tier-/).slice(1).flatMap((row) => {
      const tier = text(row.match(/class="tier-rating[^"]*">(.*?)<\/div>/)?.[1] ?? '');
      return row.split(/class="custom-tier-burst /).slice(1).flatMap((part) => {
        const role = { dps: 'main', 'sub-dps': 'sub', support: 'support' }[part.match(/^[a-z-]+/)[0]];
        return part.split('avatar-card').slice(1).map((c) => ({ tier, role, name: text(c.match(/emp-name">(.*?)<\/span>/)[1]), cons: +c.match(/dupes[^>]*>C(\d)/)[1] }));
      });
    }) },
  'Genshin-Builds': { url: 'https://genshin-builds.com/en/tier-list', version: /Tier List v(\d\.\d)/, order: ['SS', 'S', 'A', 'B', 'C', 'D'],
    count: (h) => h.split('id="tier-panel-all"')[1].split('id="tier-panel-c')[0].split('/en/character/').length - 1,
    read: (h) => h.split('id="tier-panel-all"')[1].split('id="tier-panel-c')[0].split('class="tier-row"').slice(1).flatMap((row, i) => row.split('data-role="').slice(1).flatMap((part) =>
      [...part.matchAll(/<a\b[^>]*href="\/en\/character\/[^"]+"[^>]*>(.*?)<\/a>/gs)].map((m) => ({ tier: ['SS', 'S', 'A', 'B', 'C', 'D'][i], role: ROLE[part.match(/^\w+/)[0]], name: text(m[1].replace(/<b>.*?<\/b>/, '')), cons: +(m[1].match(/<b>C(\d)/)?.[1] ?? 0) })))) },
  // Ordena por cuánto se usa cada personaje, no por rendimiento: se guarda como dato y no cuenta para el puesto
  'Genshin.gg': { usage: true, url: 'https://genshin.gg/tier-list/', version: /Version (?:<!-- -->)?(\d\.\d)/, order: ['S', 'A', 'B', 'C', 'D'],
    count: (h) => h.split('class="tierlist-portrait lg"').length - 1,
    read: (h) => [...h.matchAll(/class="tierlist-portrait lg"[^>]*tier="(\w)">(.*?)<\/a>/gs)].map(([, tier, c]) => ({ tier, role: ROLE[text(c.match(/tierlist-role">(.*?)</)[1]).toLowerCase()], name: text(c.match(/tierlist-name">(.*?)</)[1]), cons: +(c.match(/constellation">C(\d)/)?.[1] ?? 0) })) }
};

const found = new Map(), sites = [], used = {};
let usage;
for (const [site, { url, version, order, read, count, usage: isUsage }] of Object.entries(SITES)) {
  const html = await get(url), rows = new Map(), entries = read(html);
  if (entries.length !== count(html)) throw new Error(`${site}: leídos ${entries.length} de ${count(html)} puestos`);
  for (const r of entries) {
    const p = who(r.name.replace(/[()]/g, ' '));
    if (!p || !r.role || !order.includes(r.tier)) throw new Error(`${site}: no se entiende ${JSON.stringify(r)}`);
    const id = p.id === 'traveler' ? `traveler:${p.el}` : p.id, k = `${id}|${r.role}`, old = rows.get(k);
    // Si sale dos veces en el mismo papel (con distintas constelaciones), cuenta su mejor puesto
    if (!old || order.indexOf(r.tier) < order.indexOf(old.tier)) rows.set(k, { id, ...r });
  }
  const all = [...rows.values()];
  if (all.length < 100) throw new Error(`${site}: solo ${all.length} puestos; puede haber cambiado la página`);
  const info = { site, url, version: html.replace(/<!-- -->/g, '').match(version)[1] };
  console.log(site, info.version, all.length);
  if (isUsage) { usage = info; for (const { id, tier } of all) used[id.replace(':', '')] ??= tier; continue; }
  // Cada página usa su escala: se traduce a qué parte de su lista queda por debajo (0 a 100), contando la mitad de su propio escalón
  const share = Object.fromEntries(order.map((t, i) => [t, (100 * (all.filter((x) => order.indexOf(x.tier) > i).length + all.filter((x) => x.tier === t).length / 2)) / all.length]));
  for (const { id, role, tier, cons } of all) {
    const k = `${id}|${role}`;
    (found.get(k) ?? found.set(k, []).get(k)).push({ site, tier, cons, share: share[tier] });
  }
  sites.push(info);
}
const list = [...found].map(([k, votes]) => {
  const [id, role] = k.split('|');
  return { id: id.split(':')[0], ...(id.includes(':') && { el: id.split(':')[1][0].toUpperCase() + id.split(':')[1].slice(1) }), role, score: Math.round(votes.reduce((a, v) => a + v.share, 0) / votes.length), votes: votes.map(({ share, ...v }) => v) };
}).filter((e, _, all) => e.votes.length > 1 || !all.some((o) => o.id === e.id && o.el === e.el && o.votes.length > 1)) // un papel que solo ve una página no cuenta si hay otro con más acuerdo
  .sort((a, b) => b.score - a.score || b.votes.length - a.votes.length || a.id.localeCompare(b.id));
writeFileSync('src/tierlist.json', `${JSON.stringify({ date: new Date().toLocaleDateString('sv'), sites, usage: { ...usage, tiers: used }, list })}\n`);
