import { CHARACTERS, charMap, TEAMS, WEAPONS } from './logic.js';

// ---------- Lectura de los avisos del juego ----------
const plain = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byName = new Map([...CHARACTERS.map((c) => [fold(c.name), { id: c.id, rarity: c.rarity }]), ...WEAPONS.map((w) => [fold(w.name), { weapon: w.name, rarity: w.rarity }])]);
// Los avisos escriben «Laila, "la Estrella de la Noche" (Cryo)» y «Alba Argéntea (arco)». Los nombres largos van
// primero para no confundir «Gran Espada de Favonius» con «Espada de Favonius».
const NAMES = new RegExp(`(?<![\\p{L}\\p{N}])(${[...byName.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})(?=\\s*(?:,\\s*["“”«]|\\())`, 'gu');
const findNames = (text) => [...new Set([...fold(text).matchAll(NAMES)].map((m) => byName.get(m[1])))];
const key = (x) => x.id ?? x.weapon;

// Fechas en milisegundos; `start` es null si el aviso solo dice «después de la actualización». `unread` = 5★ del título que la app no conoce.
export function parseBanners(data, now = Date.now()) {
  const list = data?.list?.data, tz = Number(list?.timezone ?? 0);
  const texts = new Map((data?.content?.data?.list ?? []).map((a) => [a.ann_id, a.content]));
  const time = (s) => { const m = String(s).match(/(\d{4})[-/](\d\d)[-/](\d\d) (\d\d:\d\d)/); return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:00Z`) - tz * 3600000 : null; };
  const out = [];
  for (const a of (list?.list ?? []).flatMap((g) => g.list ?? [])) {
    const title = plain(a.title);
    if (!/^gachap/i.test(title)) continue;
    // La tabla de detalles va antes del primer «●»; lo de después son condiciones
    const table = plain(texts.get(a.ann_id)).split('●')[0];
    const promoted = title.split(/obtenci[oó]n de/i)[1] ?? '';
    const named = findNames(promoted).filter((x) => x.rarity === 5), inTable = findNames(table);
    const all = inTable.filter((x) => x.rarity === 5);
    const chronicled = all.length > 2 || (all.some((x) => x.id) && all.some((x) => x.weapon));
    const five = chronicled ? all : named;
    if (!five.length) continue;

    // Solo se usan las fechas del contenido si están en hora del servidor (t_lc) y cuadran
    const dates = /t_gl/.test(table) ? [] : (table.match(/\d{4}\/\d\d\/\d\d \d\d:\d\d/g) ?? []).map(time);
    const single = dates.length === 1 && /actualizaci[oó]n/i.test(table);
    const range = dates.length === 2 && dates[0] < dates[1];
    const start = range ? dates[0] : single ? null : time(a.start_time);
    const end = range ? dates[1] : single && dates[0] > time(a.start_time) ? dates[0] : time(a.end_time);
    if (!end || end <= now) continue;
    out.push({
      kind: chronicled ? 'chronicled' : five[0].id ? 'character' : 'weapon',
      title: title.match(/«(.+?)»/)?.[1] ?? title,
      five: five.map(key), four: inTable.filter((x) => x.rarity === 4).map(key),
      start, end, unread: chronicled ? 0 : Math.max(0, (promoted.match(/\(/g) ?? []).length - five.length)
    });
  }
  return out.sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
}

// ---------- Consejo ----------
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const names = (ids) => new Intl.ListFormat('es').format(ids.map((id) => charMap[id].name));
const ROLES = [['daño principal', /^dps (?!secundario)|en campo|dps principal/i], ['curación', /sanador|curaci|curander|\bcura\b/i], ['escudo', /escud/i]];
const rolesOf = (c) => ROLES.filter(([, re]) => re.test(c.guide?.role ?? '')).map(([r]) => r);

function pulls(kind, wishes) {
  const w = kind === 'character' ? wishes?.character : kind === 'weapon' ? wishes?.weapon : null, cap = kind === 'weapon' ? 80 : 90;
  if (!Number.isInteger(w?.pity) || w.pity < 0 || w.pity >= cap) return [];
  if (kind === 'weapon') return [`Según tu registro, te faltan como máximo ${plural(cap - w.pity, 'tirada', 'tiradas')} para un arma de 5★, que puede no ser esta.`];
  return [w.guaranteed
    ? `Según tu registro, el próximo 5★ es el promocional: te faltan como máximo ${plural(cap - w.pity, 'tirada', 'tiradas')}.`
    : `Según tu registro, te faltan como máximo ${plural(cap - w.pity, 'tirada', 'tiradas')} para un 5★ y ${2 * cap - w.pity} para asegurar el promocional.`];
}

// Los seis últimos en salir: las páginas aún publican pocos equipos suyos, así que no se les puede pedir tantos como al resto
const RECENT = new Set(CHARACTERS.map((c) => c.avatarId).sort((a, b) => b - a).slice(0, 6));

// ponytail: puntos por reglas (equipos nuevos, páginas que los publican y huecos del roster), no un cálculo de daño
function adviseCharacter(id, kind, { ownedIds, wishes }) {
  if (ownedIds.includes(id)) return { id, verdict: 'ahorrar', reasons: ['Ya lo tienes: sería un repetido. Suele convenir más ahorrar para alguien que no tengas.'] };
  const c = charMap[id], recent = RECENT.has(c.avatarId), owned = new Set([...ownedIds, 'traveler']), mine = ownedIds.map((o) => charMap[o]).filter(Boolean), reasons = [];
  const missing = (t) => t.members.filter((m) => m !== id && !owned.has(m));
  const mates = TEAMS.filter((t) => t.members.includes(id)), ready = mates.filter((t) => !missing(t).length); // TEAMS va de más a menos páginas
  let score = 0;
  if (ready.length) {
    const best = ready[0], pages = best.sources.length;
    const current = Math.max(0, ...TEAMS.filter((t) => t.members.every((m) => owned.has(m))).map((t) => t.sources.length));
    const top = ready.filter((t) => t.tier === 'SS').length, [some, many] = recent ? [1, 3] : [3, 10];
    score += (ready.length >= many ? 2 : ready.length >= some ? 1 : 0) + (pages >= 4 ? 2 : pages >= 2 || (recent && top) ? 1 : 0);
    reasons.push(`Podrías armar ${plural(ready.length, 'equipo publicado', 'equipos publicados')} que ahora no puedes. El más recomendado, con ${names(best.members.filter((m) => m !== id))}, sale en ${plural(pages, 'página', 'páginas')}.`);
    if (recent && top) reasons.push(`${ready.length === 1 ? 'Tiene' : top === 1 ? 'Uno de ellos tiene' : `${top} de ellos tienen`} la nota más alta (SS) en Genshin-Builds.`);
    if (pages > current) { score++; reasons.push('Ese equipo lo recomiendan más páginas que cualquiera de los que ya puedes armar.'); }
  } else {
    const near = mates.reduce((a, t) => (!a || missing(t).length < missing(a).length ? t : a), null);
    const almost = mates.filter((t) => missing(t).length === 1);
    score += (almost.length >= 10 ? 1 : 0) + (almost[0]?.sources.length >= 3 ? 1 : 0);
    reasons.push(near ? `Aún no podrías completar ningún equipo publicado con ${c.name}. Para el más cercano necesitarías también a ${names(missing(near))}.` : `No hay equipos publicados con ${c.name}.`);
    if (almost.length) reasons.push(`Te quedarías a un solo personaje de ${plural(almost.length, 'equipo publicado', 'equipos publicados')}.`);
  }
  if (recent && mates.length) reasons.push('Es un personaje reciente: todavía hay pocos equipos publicados con él y pueden salir más.');
  const gaps = rolesOf(c).filter((r) => !mine.some((o) => rolesOf(o).includes(r)));
  if (!mine.some((o) => o.element === c.element)) gaps.unshift(`personaje ${c.element}`);
  else if (rolesOf(c).includes('daño principal') && !gaps.length && !mine.some((o) => o.element === c.element && rolesOf(o).includes('daño principal'))) gaps.push(`daño principal ${c.element}`);
  if (gaps.length) { score++; reasons.push(`Cubre algo que te falta: ${new Intl.ListFormat('es').format(gaps)}.`); }
  else reasons.push(`Ya tienes personajes ${c.element} y otros que hacen un papel parecido.`);
  const verdict = ready.length && score >= 4 ? 'tirar' : score >= 2 ? 'opcional' : 'ahorrar';
  return { id, verdict, reasons: [...reasons, ...pulls(kind, wishes)] };
}

const stars = (name) => WEAPONS.find((w) => w.name === name)?.rarity ?? null;
function adviseWeapon(weapon, kind, { ownedIds, builds, wishes }) {
  const first = CHARACTERS.filter((c) => c.guide?.weapons[0] === weapon), mine = first.filter((c) => ownedIds.includes(c.id)), reasons = [];
  let verdict = 'ahorrar';
  const holder = Object.keys(builds).find((id) => charMap[id] && builds[id]?.weapon?.name === weapon);
  if (holder) reasons.push(`Ya la tienes: la lleva ${charMap[holder].name}.`);
  else if (mine.length) {
    for (const c of mine) {
      const b = builds[c.id], now = stars(b?.weapon?.name), used = !!(b?.weapon || b?.artifacts?.length);
      const best = `Es la primera opción de ${c.name}`;
      if (!used) reasons.push(`${best}, pero no consta que lo uses: no has añadido su equipo.`);
      else if (now === 5) reasons.push(`${best}, pero ya lleva una de 5★ (${b.weapon.name}).`);
      else if (now) { verdict = 'tirar'; reasons.push(`${best}, que ahora lleva ${b.weapon.name} (${now}★).`); }
      else { if (verdict === 'ahorrar') verdict = 'opcional'; reasons.push(`${best}, que ya usas. Indica qué arma lleva para afinar el consejo.`); }
    }
  } else {
    const alt = CHARACTERS.filter((c) => ownedIds.includes(c.id) && c.guide?.weapons.includes(weapon)).slice(0, 3).map((c) => c.id);
    if (alt.length) reasons.push(`Le sirve a ${names(alt)}, pero no es la primera opción de ninguno de tus personajes.`);
    else reasons.push('No está entre las armas recomendadas de tus personajes.');
    if (first.length) reasons.push(`Es la primera opción de ${names(first.slice(0, 3).map((c) => c.id))}, que no tienes.`);
  }
  if (verdict === 'ahorrar') reasons.push('Las armas salen caras: suele rendir más guardar para un personaje.');
  return { weapon, verdict, reasons: [...reasons, ...pulls(kind, wishes)] };
}

export function advise(banner, { ownedIds = [], builds = {}, wishes = null }) {
  const ctx = { ownedIds, builds: builds ?? {}, wishes };
  const out = banner.five.map((x) => (charMap[x] ? adviseCharacter(x, banner.kind, ctx) : adviseWeapon(x, banner.kind, ctx)));
  // En el banner de armas puede salir la otra promocional: si esa no sirve, no se recomienda sin reservas
  if (banner.kind === 'weapon' && (banner.unread || out.some((a) => a.verdict === 'ahorrar')) && out.some((a) => a.verdict === 'tirar')) {
    return out.map((a) => (a.verdict === 'tirar' ? { ...a, verdict: 'opcional', reasons: [...a.reasons, 'Cuidado: también puede salirte la otra arma promocional, que no te hace falta o la app no conoce.'] } : a));
  }
  return out;
}
