// Reúne en src/teams.json los equipos que recomiendan varias páginas; si coinciden, el equipo sale una vez con todas sus fuentes.
// Uso: node scripts/update-teams.mjs [carpeta de caché]   (tarda unos 25 min: Prydwen pide 10 s entre páginas)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(f, 'utf8')), game = J('src/gamedata.json'), research = J('src/guides.json');
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, ''), chars = Object.fromEntries(game.characters.map((c) => [c.id, c])), ids = Object.keys(chars);
const weapons = Object.fromEntries(game.weapons.map((w) => [key(w.en), w.name])), sets = Object.fromEntries(game.sets.map((s) => [key(s.en), s.es]));
const cache = process.argv[2], wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Descarga ----------
async function page(site, slug, url) {
  const file = cache && `${cache}/${site}/${slug}.html`;
  if (file && existsSync(file)) return readFileSync(file, 'utf8');
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(25000) });
    if (!r.ok && r.status !== 404) throw new Error(`${url} respondió ${r.status}`);
    const text = r.ok ? await r.text() : '';
    if (file) { mkdirSync(`${cache}/${site}`, { recursive: true }); writeFileSync(file, text); }
    return text;
  } catch (e) { if (i === 2) throw e; await wait(3000); }
}
async function each(list, size, fn) { for (let i = 0; i < list.length; i += size) await Promise.all(list.slice(i, i + size).map(fn)); }

// ---------- Nombres ----------
const ALIAS = { tsaritsa: 'anastasya', nastya: 'anastasya', childe: 'tartaglia', scaramouche: 'wanderer', ayaka: 'kamisatoayaka', ayato: 'kamisatoayato', kokomi: 'sangonomiyakokomi', heizou: 'shikanoinheizou', shinobu: 'kuki', kukishinobu: 'kuki', itto: 'aratakiitto', sara: 'kujousara', yae: 'yaemiko', yaemiko: 'yaemiko', mizuki: 'yumemizukimizuki', raidenshogun: 'raiden', shogun: 'raiden', kaedeharakazuha: 'kazuha', alhaitham: 'alhaitham', nitsa: 'vodyanitsa', trav: 'traveler', sand: 'sandrone', faru: 'faruzan' };
const EL = ['pyro', 'hydro', 'electro', 'dendro', 'anemo', 'cryo', 'geo'];
function who(raw) {
  const c = raw.match(/\bC([1-6])\b/i)?.[1], k = key(raw.replace(/\bC[0-6]\b|\(.*?\)/gi, ''));
  const el = EL.find((e) => k.includes(e));
  if (/traveler|aether|lumine/.test(k) || (el && k.endsWith('mc')) || (k.endsWith('cmc') || k.endsWith('pmc') || k.endsWith('dmc'))) return { id: 'traveler', c: null, el: el ?? { cmc: 'cryo', pmc: 'pyro', dmc: 'dendro' }[k] };
  const id = ALIAS[k] ?? (chars[k] ? k : null);
  return id && { id, c: c ? +c : null };
}
const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#8217;|&#x27;|&#39;/g, "'").replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#8212;/g, '—').replace(/&#8211;/g, '–').replace(/\s+/g, ' ').trim();

// "Odette EE > Faru QE" -> pasos; null si aparece algo que no se entiende
function rotation(line, members) {
  if (!line || !/>|→/.test(line)) return null;
  let last;
  const steps = line.split(/->|>|→/).map((p) => {
    const m = p.trim().match(/^\(?([A-Z][a-z]{2,})\s+(.+?)\)?$/), action = (m ? m[2] : p).trim();
    if (m) { const n = m[1].toLowerCase(), id = ALIAS[n] ?? n; last = members.find((x) => x === id || x.includes(n)); }
    if (!last || !action || action.length > 40 || /[a-z]{3,}/.test(action)) return null;
    return { member: last, action: (action.match(/\(/g)?.length ?? 0) > (action.match(/\)/g)?.length ?? 0) ? `${action})` : action };
  });
  return steps.every(Boolean) ? steps : null;
}

// ---------- Unión de fuentes ----------
const found = new Map(), count = {}, odd = new Set();
const RANK = { SS: 0, S: 1, A: 2, B: 3, C: 4, D: 5 };
function add(site, url, slots, extra = {}) {
  const members = slots.map((s) => s?.id);
  if (members.includes(undefined) || new Set(members).size !== 4) return;
  // Un 5★ con más de 2 constelaciones no es un equipo que se pueda recomendar en general
  if (slots.some((s) => chars[s.id].rarity === 5 && s.id !== 'traveler' && s.c > 2)) return;
  const k = [...members].sort().join(), t = found.get(k) ?? found.set(k, { members, sources: [] }).get(k);
  if (!t.sources.some((s) => s.site === site)) { t.sources.push({ site, url }); count[site] = (count[site] ?? 0) + 1; }
  const at = (id) => slots.find((s) => s.id === id);
  if (extra.gear && !t.gear) t.gear = t.members.map((id) => { const { c, w, r, s } = at(id); return { c: c ?? null, w: w ?? null, ...(r && { r }), s: s ?? '' }; });
  t.cons ??= {};
  for (const s of slots) if (s.c && !(s.id in t.cons)) t.cons[s.id] = s.c;
  t.el ??= at('traveler')?.el;
  t.rotation ??= rotation(extra.rotation, t.members) ?? undefined;
  if (extra.dps > 1000) {
    // De varias cifras del mismo equipo: antes las que no son de la beta, luego con menos constelaciones, luego la más alta
    const cons = Object.fromEntries(slots.filter((s) => s.c && s.id !== 'traveler' && chars[s.id].rarity === 5).map((s) => [s.id, s.c]));
    const rank = (d) => [d.beta ? 1 : 0, Object.values(d.cons ?? {}).reduce((a, b) => a + b, 0), -d.value];
    const dps = { value: Math.round(extra.dps), site, url: `${url}#calculations`, ...(extra.beta && { beta: true }), ...(Object.keys(cons).length && { cons }) };
    if (!t.dps || (rank(dps).map((x, i) => x - rank(t.dps)[i]).find((x) => x) ?? 0) < 0) t.dps = dps;
  }
  if (extra.tier && !(RANK[t.tier] <= RANK[extra.tier])) t.tier = extra.tier;
}
const setNames = (l) => l.map((x) => `${l.length > 1 ? 2 : 4} ${sets[key(x)] ?? (odd.add(x), x)}`).join(' + ');
const weaponName = (w) => (w ? weapons[key(w)] ?? (odd.add(w), null) : null);

// ---------- Fuentes ----------
async function prydwen() {
  const base = 'https://www.prydwen.gg/genshin-impact/characters', index = await page('.', 'pidx', base);
  for (const slug of new Set([...index.matchAll(/genshin-impact\/characters\/([a-z0-9-]+)/g)].map((m) => m[1]))) {
    const cached = cache && existsSync(`${cache}/prydwen/${slug}.html`);
    if (!cached) await wait(10000); // lo pide su robots.txt
    for (const row of (await page('prydwen', slug, `${base}/${slug}`)).split('team-chart-row source-team-row').slice(1)) {
      const html = row.split('</details>')[0], cards = html.split('team-member-card').slice(1, 5), loadouts = html.split('team-gear-card">').slice(1);
      const slots = cards.map((card, i) => {
        const p = who(text(card.match(/<strong>(.*?)<\/strong>/)?.[1] ?? '')), c = card.match(/member-constellation">C(\d)/)?.[1];
        const items = (kind) => [...(loadouts[i] ?? '').matchAll(new RegExp(`href="/genshin-impact/${kind}/[^"]+".*?<strong>(.*?)</strong>`, 'g'))].map((m) => text(m[1]));
        return p && { ...p, c: c ? +c : null, w: weaponName(items('weapons')[0]), s: setNames(items('artifacts').slice(0, 2)) };
      });
      add('Prydwen', `${base}/${slug}`, slots, { gear: loadouts.length === 4, rotation: text(html.match(/rotation-header"><span>.*?<\/span><strong>(.*?)<\/strong>/)?.[1] ?? '') });
    }
  }
}
async function kqm() { // guías escritas de KeqingMains, no su base de simulaciones
  await each(ids, 4, async (id) => {
    const short = Object.keys(ALIAS).find((a) => ALIAS[a] === id && a !== id && a.length < id.length) ?? id;
    const url = research.guides[id]?.sources.find((s) => /keqingmains\.com\/q\//.test(s))?.split('#')[0] ?? `https://keqingmains.com/q/${short}-quickguide/`;
    for (const m of (await page('kqm', id, url)).matchAll(/<(figcaption|h[2-6]|strong)\b[^>]*>(.*?)<\/\1>/gs)) {
      const parts = text(m[2]).split(/\s*[—–]\s*/);
      if (parts.length !== 4) continue;
      const options = parts.map((p) => p.split(/\s*\/\s*/).map(who).filter(Boolean));
      if (options.some((o) => !o.length || o.length > 4)) continue; // "Flex", "Cryo"...: no dice quién
      let teams = [[]];
      for (const o of options) teams = teams.flatMap((t) => o.map((x) => [...t, x]));
      for (const t of teams.slice(0, 16)) add('KQM', url, t);
    }
  });
}
async function genshinBuilds() {
  const base = 'https://genshin-builds.com/en/teams', index = await page('.', 'gb', base);
  await each([...new Set([...index.matchAll(/href="\/en\/teams\/([a-z_]+)"/g)].map((m) => m[1]))].filter((s) => s !== 'builder'), 4, async (slug) => {
    for (const block of (await page('gb', slug, `${base}/${slug}`)).split('id="goto-').slice(1)) {
      const [head] = block.split('role="button"');
      const slots = [...head.matchAll(/best team guide" href="\/en\/teams\/([a-z_]+)"/g)].slice(0, 4).map((m) => who(m[1].replaceAll('_', ' ')) ?? (odd.add(m[1]), undefined));
      add('Genshin-Builds', `${base}/${slug}`, slots, { tier: head.match(/Team Rating:\s*(?:<!--.*?-->)?\s*([SABCD]+)/)?.[1] });
    }
  });
}
async function genshinGG() {
  const url = 'https://genshin.gg/teams/', html = await page('.', 'gg', url);
  for (const item of html.split('class="teams-item"').slice(1)) {
    const slots = item.split('class="team-slot"').slice(1, 5).map((s) => {
      const [main, alts = ''] = s.split('team-slot-alts'), names = (h) => [...h.matchAll(/alt="([^"]+)" class="character-icon/g)].map((m) => who(m[1]) ?? (odd.add(m[1]), undefined));
      const el = main.match(/alt="(\w+)" class="character-type/)?.[1].toLowerCase(), [first] = names(main);
      return { first: first?.id === 'traveler' ? { ...first, el } : first, alts: names(alts).filter(Boolean) };
    });
    if (slots.length !== 4) continue;
    add('Genshin.gg', url, slots.map((s) => s.first));
    // Sus suplentes: se cambia un solo puesto cada vez
    slots.forEach((s, i) => s.alts.forEach((a) => add('Genshin.gg', url, slots.map((x, j) => (j === i ? a : x.first)))));
  }
}
async function gwisted() {
  const base = 'https://gwisted.com/games/genshin-impact/characters', map = await page('.', 'gwmap', 'https://gwisted.com/sitemap.xml');
  await each([...new Set([...map.matchAll(/genshin-impact\/characters\/([a-z-]+)</g)].map((m) => m[1]))], 4, async (slug) => {
    const s = [...(await page('gwisted', slug, `${base}/${slug}`)).matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1])).join('');
    const name = (m) => { const p = who((m.character_name ?? m.characterName)) ?? who((m.character_id ?? m.characterId).replace('genshin-impact-', '')); if (!p) odd.add(m.character_name ?? m.characterName); return p && { ...p, c: +(m.character_name?.match(/\bC(\d)\b/)?.[1] ?? m.details?.constellation ?? NaN) || p.c }; };
    for (const m of s.matchAll(/"teams":\[/g)) {
      let list; try { list = JSON.parse(array(s, m.index + 8)); } catch { continue; }
      for (const t of list) {
        if (t.members?.length !== 4 || /private sheet/i.test(JSON.stringify(t.note ?? ''))) continue;
        const load = (x) => { const l = x.artifacts?.sets ?? []; return { w: weaponName(x.weapon_name?.replace(/\s*R\d$/, '')), r: x.refinement ?? null, s: setNames(l.map((y) => y.name)) }; };
        add('Gwisted', `${base}/${slug}`, t.members.map((x) => { const p = name(x); return p && { ...p, ...(x.weapon_name && load(x)) }; }), { dps: t.team_dps, beta: /beta/i.test(JSON.stringify(t)), gear: t.members.every((x) => x.weapon_name), rotation: (t.note ?? '').match(/Rotation:?\s*([^\n]+)/)?.[1] });
      }
    }
  });
}
function array(s, start) {
  let depth = 0, quoted = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '[') depth++; else if (c === ']' && !--depth) return s.slice(start, i + 1);
  }
  return '';
}

const only = process.argv[3]?.split(',');
for (const [n, f] of Object.entries({ prydwen, kqm, genshinBuilds, genshinGG, gwisted })) if (!only || only.includes(n)) { await f(); console.log(n, count); }
if (found.size < 500 || ['Prydwen', 'KQM', 'Genshin-Builds', 'Genshin.gg', 'Gwisted'].some((s) => !(count[s] > 30))) { if (!only) throw new Error(`Llegaron muy pocos equipos: ${JSON.stringify(count)}`); }
for (const t of found.values()) if (!Object.keys(t.cons).length) delete t.cons;
writeFileSync('src/teams.json', JSON.stringify([...found.values()]));
console.log(found.size, 'equipos distintos;', count, 'sin traducir:', [...odd].join(', '));
