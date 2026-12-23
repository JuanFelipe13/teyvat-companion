import data from './gamedata.json' with { type: 'json' };
import research from './guides.json' with { type: 'json' };
import teams from './teams.json' with { type: 'json' };

export const CHARACTERS = data.characters.map((c) => ({ ...c, guide: research.guides[c.id] ?? null }));
export const charMap = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const SETS = data.sets, WEAPONS = data.weapons;
const TIERS = ['SS', 'S', 'A', 'B', 'C', 'D'];
const newest = (t) => Math.max(...t.members.map((m) => (m === 'traveler' ? 0 : charMap[m].avatarId)));
// Primero los que recomiendan más páginas; a igualdad, los mejor valorados y los de personajes más nuevos
export const TEAMS = teams.map((t) => {
  const id = [...t.members].sort().join(), told = research.rotations[id];
  return { ...t, id, rotation: told ?? t.rotation ?? null, explained: !!told, newest: newest(t) };
}).sort((a, b) => b.sources.length - a.sources.length || TIERS.indexOf(a.tier ?? 'B') - TIERS.indexOf(b.tier ?? 'B') || b.newest - a.newest);
export const PIECES = ['Flor', 'Pluma', 'Reloj', 'Cáliz', 'Corona'];

// Tirada máxima de cada substat en 5★
export const ROLL = {
  'Vida plana': 298.75, 'ATQ plano': 19.45, 'DEF plana': 23.15, 'Vida%': 5.83, 'ATQ%': 5.83, 'DEF%': 7.29,
  'Maestría Elemental': 23.31, 'Recarga de Energía': 6.48, 'Prob. CRIT': 3.89, 'Daño CRIT': 7.77
};
export const SUB_STATS = Object.keys(ROLL);
const ELEMENTS = ['Pyro', 'Hydro', 'Electro', 'Dendro', 'Anemo', 'Cryo', 'Geo'];
const BASE = ['Vida%', 'ATQ%', 'DEF%', 'Maestría Elemental'];
export const MAIN_STATS = {
  Flor: ['Vida plana'], Pluma: ['ATQ plano'], Reloj: [...BASE, 'Recarga de Energía'],
  Cáliz: [...BASE, ...ELEMENTS.map((e) => `Bono Daño ${e}`), 'Bono Daño Físico'],
  Corona: [...BASE, 'Prob. CRIT', 'Daño CRIT', 'Bono Curación']
};
export const isPercent = (s) => !['Vida plana', 'ATQ plano', 'DEF plana', 'Maestría Elemental'].includes(s);

// ---------- Evaluador ----------
const WEIGHTS = [1, 1, 0.7, 0.5];
const VERDICT = {
  S: 'Pieza excelente. Equípala y súbela a +20 sin dudarlo.',
  A: 'Muy buena pieza. Solo la cambiarías por algo excepcional.',
  B: 'Sirve por ahora, pero conviene buscar una mejor.',
  C: 'No recomendable para este personaje.'
};

export function evaluate(artifact, char) {
  const { piece, mainStat, set } = artifact;
  const subs = artifact.substats.filter((s) => ROLL[s.name] && Number(s.value) > 0).map((s) => ({ name: s.name, value: Number(s.value) }));
  const val = (n) => subs.find((s) => s.name === n)?.value ?? 0;
  const cv = +(val('Prob. CRIT') * 2 + val('Daño CRIT')).toFixed(1);
  const guide = char?.guide;
  if (!guide) return { cv, score: null, tier: '?', verdict: 'Todavía no hay guía para este personaje; solo se muestra el Valor Crítico.', tips: [], mainOk: null };

  const accepted = guide.main[piece] ?? MAIN_STATS[piece];
  const mainOk = accepted.includes(mainStat);
  const weight = (n) => WEIGHTS[guide.subs.indexOf(n)] ?? 0;
  // Se compara con la pieza ideal que tuviera las mismas tiradas, así una pieza +0 se juzga por su potencial.
  const got = subs.reduce((a, s) => a + (weight(s.name) * s.value) / ROLL[s.name], 0);
  const rolls = subs.reduce((a, s) => a + Math.max(1, Math.round(s.value / (ROLL[s.name] * 0.85))), 0);
  const best = guide.subs.filter((s) => s !== mainStat).map(weight);
  const ideal = best.reduce((a, b) => a + b, 0) + Math.min(5, Math.max(0, rolls - 4)) * best[0];
  const quality = Math.min(1, got / ideal);
  const score = Math.round(mainOk ? 30 + 70 * quality : 45 * quality);
  const tier = score >= 80 ? 'S' : score >= 65 ? 'A' : score >= 50 ? 'B' : 'C';

  const tips = [];
  if (!mainOk) tips.push(`La stat principal (${mainStat}) no le sirve a ${char.name} en ${piece}. Busca ${accepted.join(' o ')}.`);
  else if (piece !== 'Flor' && piece !== 'Pluma') tips.push(mainStat === accepted[0] ? `Stat principal ideal: ${mainStat}.` : `${mainStat} sirve; lo ideal suele ser ${accepted[0]}.`);
  const good = subs.filter((s) => weight(s.name)), bad = subs.filter((s) => !weight(s.name));
  if (good.length) tips.push(`Substats que aprovecha: ${good.map((s) => s.name).join(', ')}.`);
  if (bad.length) tips.push(`Substats desperdiciadas: ${bad.map((s) => s.name).join(', ')}.`);
  if (guide.subs.slice(0, 2).includes('Prob. CRIT') && mainOk && cv < 20) tips.push(`Valor Crítico bajo (${cv}). A +20, una buena pieza ronda 25-30.`);
  const setOk = set ? guide.sets.includes(set) : null;
  if (setOk === false) tips.push(`${set} no es de sus sets recomendados: úsala solo como pieza suelta.`);
  return { cv, score, tier, verdict: VERDICT[tier], tips, mainOk, setOk };
}

// Por qué una pieza tiene esa nota y qué debería llevar en su lugar
export function explain(artifact, char) {
  const { piece, mainStat, substats } = artifact, { guide } = char, now = evaluate(artifact, char), list = (x, type = 'conjunction') => new Intl.ListFormat('es', { type }).format(x);
  const accepted = guide.main[piece] ?? MAIN_STATS[piece], has = (n) => substats.some((s) => s.name === n);
  const main = now.mainOk ? mainStat : accepted.find((m) => !has(m)) ?? accepted[0];
  const subs = substats.map((s) => { const i = guide.subs.indexOf(s.name); return { ...s, worth: i < 0 ? 0 : i < 2 ? 3 : i < 4 ? 2 : 1 }; }); // 3 muy útil, 2 útil, 1 aporta poco, 0 no le sirve
  const wanted = guide.subs.slice(0, 4).filter((n) => n !== main), missing = wanted.filter((n) => !has(n));
  const bad = subs.filter((s) => s.worth < 2 || s.name === main).sort((a, b) => a.worth - b.worth), n = Math.min(bad.length, missing.length);
  // La misma pieza con las mejoras repartidas igual, pero en substats que sí quiere
  const swapped = substats.map((s) => { const i = bad.findIndex((x) => x.name === s.name); return i < 0 || i >= n ? s : { name: missing[i], value: Math.max(1, Math.round(s.value / (ROLL[s.name] * 0.85))) * ROLL[missing[i]] * 0.85 }; });
  const after = evaluate({ ...artifact, mainStat: main, substats: swapped }, char), advice = [];
  if (!now.mainOk) advice.push(`${piece} con ${list(accepted, 'disjunction')} como stat principal, en lugar de ${mainStat}.`);
  if (n) advice.push(`${list(missing, n < missing.length ? 'disjunction' : 'conjunction')} en lugar de ${list(bad.slice(0, n).map((s) => s.name))}.`);
  else if (now.mainOk && now.tier !== 'S' && substats.length) advice.push(`Las mismas substats, pero con más mejoras en ${list(wanted.slice(0, 2), 'disjunction')}.`);
  const useless = subs.filter((s) => s.worth < 2).length;
  const reason = !now.mainOk ? `Su stat principal, ${mainStat}, no le sirve.`
    : !substats.length ? 'Faltan sus substats por leer.'
    : now.tier === 'S' ? 'Casi todo lo que lleva le sirve. No la cambies.'
    : useless ? `${useless} de sus ${subs.length} substats ${useless > 1 ? 'le aportan' : 'le aporta'} poco o nada.`
    : 'Sus substats son buenas, pero las mejoras no cayeron en las que más le importan.';
  return { ...now, reason, subs, advice, after: after.score > now.score && (n || !now.mainOk) && !swapped.some((s) => s.name === main) ? after : null }; // una stat no puede ser principal y substat a la vez
}

// Mejores dueños para una pieza, entre los personajes que tienes
export function rankOwners(artifact, ownedIds) {
  return ownedIds.map((id) => charMap[id]).filter((c) => c?.guide)
    .map((c) => ({ id: c.id, name: c.name, ...evaluate(artifact, c) }))
    .sort((a, b) => b.score + (b.setOk ? 8 : 0) - a.score - (a.setOk ? 8 : 0));
}

// ---------- Lector de capturas (recibe líneas de texto con posición) ----------
export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function lev(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
// Iguala las letras que el lector confunde (rn/m, l/I/1, O/0, S/5, B/8, G/6, Z/2): se aplica a los dos textos que se comparan
const SAME = { l: 'i', 1: 'i', 0: 'o', 5: 's', 8: 'b', 6: 'g', 2: 'z' };
const fold = (s) => norm(s.replace(/\|/g, 'l')).replace(/[l105862]/g, (c) => SAME[c]).replace(/rn/g, 'm');
// "10" es como lee a veces el OCR de Windows un "HP" pequeño
const LABELS = [
  ['Prob. CRIT', 'probcrit', 'critrate'], ['Daño CRIT', 'danocrit', 'critdmg'],
  ['Recarga de Energía', 'recargadeenergia', 'energyrecharge'], ['Maestría Elemental', 'maestriaelemental', 'elementalmastery'],
  ['Bono Curación', 'bonodecuracion', 'healingbonus'], ['Vida', 'vida', 'hp', '10'], ['ATQ', 'atq', 'atk', 'ato', 'atg'], ['DEF', 'def']
].map(([stat, ...keys]) => [stat, ...keys.map(fold)]);
function matchLabel(text) {
  const t = fold(text.replace(/^\S\s+/, '')); // sin la viñeta, que a veces se lee como una letra
  if (t.length < 2 || t.length > 28) return null;
  const el = /(bon|dmg|dano)/.test(t) && t.match(/pyro|hydro|eiectro|dendro|anemo|cryo|geo|fisico|physicai/)?.[0];
  if (el) return `Bono Daño ${/fis|phy/.test(el) ? 'Físico' : ELEMENTS.find((e) => fold(e) === el)}`;
  for (const [stat, ...keys] of LABELS) if (keys.some((k) => t === k || (k.length > 6 && lev(t, k) <= 2))) return stat;
  // El juego resalta los atributos recomendados con una franja clara, y su borde se lee como letras sueltas delante ("CYProb. CRIT")
  for (const [stat, ...keys] of LABELS) if (keys.some((k) => k.length > 2 && t.length > k.length && t.length - k.length <= (k.length > 6 ? 3 : 2) && lev(t.slice(-k.length), k) <= (k.length > 6 ? 1 : 0))) return stat;
  return null;
}
const FLAT = { Vida: 'Vida plana', ATQ: 'ATQ plano', DEF: 'DEF plana' };

// ¿Puede salir ese valor sumando tiradas? Cada una vale el 70, 80, 90 o 100 % de la máxima (en 4★, 0,8 veces la de 5★ y una tirada menos).
function possible({ name, value }, stars = 5) {
  const step = (ROLL[name] * (stars === 5 ? 1 : 0.8)) / 10, half = isPercent(name) ? 0.05 : 0.5;
  for (let n = 1; n <= stars + 1; n++) for (let t = 7 * n; t <= 10 * n; t++) if (Math.abs(value - t * step) <= half + 0.0065 * n) return true;
  return false;
}
// Cifras que el lector cambia por otras parecidas
const TWINS = { 0: '68', 1: '7', 3: '8', 5: '6', 6: '058', 7: '1', 8: '036' };
function rereadings({ name, value }) {
  const text = isPercent(name) ? value.toFixed(1) : String(value), out = new Set();
  [...text].forEach((c, i) => { for (const d of TWINS[c] ?? '') out.add(+(text.slice(0, i) + d + text.slice(i + 1))); });
  return [...out];
}

// Un número con las letras que el lector pone en lugar de cifras: "IO.I", "10.S", "5.B". Con la letra del juego, un 6 al principio sale como "¿" o "()"
const D = '[\\dIilOoSsBGZz|¿]', NUM = `${D}+(?:\\s?[.,\\s]\\s?${D}{1,3})?(?![A-Za-z])`;
const DIGIT = { I: 1, i: 1, l: 1, '|': 1, O: 0, o: 0, S: 5, s: 5, B: 8, G: 6, '¿': 6, Z: 2, z: 2 };
const WITH_PLUS = new RegExp(`^(.{2,}?)\\s*\\+\\s*(${NUM})(.*)$`), NO_PLUS = /^(\D{2,}?)\s*(\d[\d.,\s]*)(.*)$/;
const ONLY_VALUE = new RegExp(`^\\+\\s*${NUM}\\s*(%|$)`);
function parseSub(text, needPlus = true, anyValue = false) {
  const m = text.match(needPlus ? WITH_PLUS : NO_PLUS);
  const label = m && matchLabel(m[1]);
  if (!label) return null;
  const num = m[2].replace(/\s*([.,])\s*/, '$1').trim().replace(/[^\d.,\s]/g, (c) => DIGIT[c]);
  const dec = num.match(/^(\d{1,2})[.,](\d)/);
  const thousands = /^1[.,]\d{3}$/.test(num); // solo la Vida plana llega a miles, y ningún porcentaje baja de 2
  const always = ['Prob. CRIT', 'Daño CRIT', 'Recarga de Energía'].includes(label);
  const pct = always || (label in FLAT && !thousands && (!!dec || /^\s*[%°]/.test(m[3])));
  const name = label in FLAT ? (pct ? `${label}%` : FLAT[label]) : label;
  if (!ROLL[name]) return null;
  // Los porcentajes siempre llevan un decimal: si el lector perdió el punto, se recupera. El "%" a veces se lee "96".
  const digits = num.replace(/\D/g, '');
  const value = !pct ? +digits : dec ? +`${dec[1]}.${dec[2]}` : digits.length === 1 ? +digits : +(digits.length > 3 ? digits.replace(/96$/, '') : digits) / 10;
  return anyValue || (value >= ROLL[name] * 0.5 && value <= ROLL[name] * 6 * 1.02) ? { name, value } : null;
}

// Deja una substat por línea: separa "Prob. CRIT+10.5% ATQ+33" y junta el nombre con su valor si salieron por separado
function tidy(rawLines) {
  const lines = rawLines.flatMap((l) => {
    const words = l.text.trim().replace(/†|\s[tT]\s?(?=\d)/g, '+').replace(/\+\s*\(\)(?=[\d.,])/g, '+6').split(/\s+/), parts = [[]];
    words.forEach((w, i) => {
      const rest = words.slice(i).join(' ');
      if (/\+\s*\S/.test(parts.at(-1).join(' ')) && /^[^\d+(]/.test(w) && matchLabel(rest.split('+')[0]) && rest.includes('+')) parts.push([]);
      parts.at(-1).push(w);
    });
    return parts.map((p) => ({ ...l, text: p.join(' ') }));
  }).sort((a, b) => a.y - b.y);
  const used = new Set();
  const joined = lines.map((v) => {
    if (!ONLY_VALUE.test(v.text)) return v;
    const names = lines.filter((n) => !used.has(n) && !n.text.includes('+') && matchLabel(n.text));
    const row = names.filter((n) => Math.abs(n.y + n.h / 2 - v.y - v.h / 2) < 0.6 * v.h && n.x < v.x && v.x - n.x < 25 * v.h).sort((a, b) => b.x - a.x)[0];
    const n = row ?? names.filter((n) => v.y > n.y && v.y - n.y < 2 * n.h && Math.abs(n.x - v.x) < 4 * n.h).at(-1);
    const sub = n && parseSub(n.text + v.text);
    if (!sub || (/^\+\s*\d+$/.test(v.text) && sub.value <= 20 && !possible(sub))) return v; // el nivel ("+20") no es el valor de la stat principal
    used.add(n);
    return { ...n, text: `${n.text}${v.text}` };
  });
  return joined.filter((l) => !used.has(l)).sort((a, b) => a.y - b.y);
}

const SET_KEYS = SETS.flatMap((s) => [s.es, s.en].map((k) => ({ set: s.es, key: fold(k) })));
const PIECE_KEYS = SETS.flatMap((s) => Object.entries(s.pieces ?? {}).flatMap(([slot, names]) => names.map((k) => ({ set: s.es, slot, key: fold(k) }))));
// Parecido (0 a 1) de cada nombre con lo que hay en esas líneas, solas o de dos en dos por si el nombre salió partido
function matchNames(lines, keys) {
  const texts = lines.flatMap((l, i) => {
    const next = lines[i + 1], one = [{ l, text: l.text }];
    return next && next.y - l.y < 2.5 * l.h ? [...one, { l, text: `${l.text} ${next.text}` }] : one;
  }).map(({ l, text }) => ({ l, t: fold(text.replace(/^\W*\(?\d\)\s*/, '').replace(/\s*[:;(].*$/, '')) }));
  const hits = [];
  for (const k of keys) for (const { l, t } of texts) {
    const max = Math.max(t.length, k.key.length);
    if (Math.abs(t.length - k.key.length) > 0.22 * max) continue;
    const d = lev(t, k.key) / max;
    if (d <= 0.22) hits.push({ ...k, l, score: 1 - d });
  }
  return hits.sort((a, b) => b.score - a.score);
}
// El mejor, salvo que otro distinto quede casi empatado
function clear(hits, field) {
  const second = hits.find((h) => h[field] !== hits[0][field]);
  return hits.length && (!second || hits[0].score - second.score >= 0.08) ? hits[0][field] : null;
}
const SLOT = [[/^(fior|fiower)/, 'Flor'], [/^(piuma|piume)/, 'Pluma'], [/^(arenas|sands)/, 'Reloj'], [/^(caiiz|gobiet)/, 'Cáliz'], [/^(tiara|corona|circiet)/, 'Corona']];

const NO_SET = 'No pude leer el set.', fewSubs = (n) => `Leí ${n} substats: si tiene más, complétalas a mano.`;
export function parseArtifact(rawLines) {
  const lines = tidy(rawLines);
  const near = (a, b) => Math.abs(a.x - b.x) < 4 * a.h;
  // Agrupa las substats por columna; si hay dos fichas en pantalla gana la más completa y, a igualdad, la de la derecha.
  const groups = [];
  const add = (l, sub) => {
    const g = groups.find((g) => near(g[0], l) && l.y - g.at(-1).y < 5 * l.h);
    if (g) { if (g.length < 4 && !g.some((s) => s.sub.name === sub.name)) g.push({ ...l, sub }); }
    else groups.push([{ ...l, sub }]);
  };
  for (const l of lines) { const sub = parseSub(l.text); if (sub) add(l, sub); }
  groups.sort((a, b) => b.length - a.length || b[0].x - a[0].x);
  let group = groups[0];
  if (!group || group.length < 2) return null;
  const column = lines.filter((l) => Math.abs(l.x - group[0].x) < 12 * group[0].h);
  // Debajo del nombre del set van sus efectos ("ATQ +18%"), que no son substats
  const setHits = matchNames(column.filter((l) => l.y > group[0].y), SET_KEYS);
  if (setHits.length) group = group.filter((g) => g.y < setHits[0].l.y);
  if (group.length < 2) return null;
  // Líneas donde el lector perdió el "+" o leyó una cifra disparatada, solo entre las que rodean a las ya encontradas
  const top = group[0];
  for (const l of lines) {
    if (group.length >= 4 || !near(top, l) || (setHits.length && l.y >= setHits[0].l.y)) continue;
    if (l.y < top.y ? top.y - l.y > 2.2 * l.h : l.y - Math.max(...group.map((g) => g.y)) > 3 * l.h) continue;
    const plus = l.text.includes('+'), sub = parseSub(l.text, plus, plus);
    if (sub && (plus || l.y > top.y || possible(sub)) && !group.some((s) => s.sub.name === sub.name)) group.push({ ...l, sub });
  }
  group.sort((a, b) => a.y - b.y);
  const first = group[0];
  const above = column.filter((l) => l.y < first.y - first.h / 2).reverse();

  let mainLine, label;
  for (const l of above) {
    label = !l.text.includes('+') && matchLabel(l.text.replace(/\s*\d[\d.,\s]*%?\s*$/, ''));
    if (label) { mainLine = l; break; }
  }
  const warnings = [];
  // El nombre de la pieza, arriba de la ficha, dice a la vez el set y el hueco
  const pieceHits = matchNames([...above].reverse(), PIECE_KEYS);
  const named = clear(pieceHits, 'slot');
  let piece = null;
  for (const l of above) { piece = SLOT.find(([re]) => re.test(fold(l.text)))?.[1]; if (piece && (!mainLine || l.y <= mainLine.y + l.h)) break; piece = null; }
  if (piece && named && piece !== named) warnings.push('El tipo de pieza no está claro: revísalo.');
  piece ??= named;
  if (!piece) {
    piece = label?.startsWith('Bono Daño') ? 'Cáliz' : ['Prob. CRIT', 'Daño CRIT', 'Bono Curación'].includes(label) ? 'Corona' : null;
    if (!piece) { piece = 'Reloj'; warnings.push('No pude leer el tipo de pieza: revísalo.'); }
  }
  let mainStat = piece === 'Flor' ? 'Vida plana' : piece === 'Pluma' ? 'ATQ plano' : label in FLAT ? `${label}%` : label;
  if (!MAIN_STATS[piece].includes(mainStat)) { mainStat = MAIN_STATS[piece][0]; warnings.push('No pude leer la stat principal: revísala.'); }
  // Nombre del set y nombre de la pieza se suman como pruebas del mismo set
  const best = (hits, set) => hits.find((h) => h.set === set)?.score ?? 0;
  const proof = [...new Set([...setHits, ...pieceHits].map((h) => h.set))]
    .map((name) => ({ set: name, score: best(setHits, name) + best(pieceHits, name) })).sort((a, b) => b.score - a.score);
  const set = proof[0]?.score >= 0.84 ? clear(proof, 'set') : null; // con una sola prueba, y floja, mejor preguntar
  if (!set) warnings.push(NO_SET);

  const subs = group.map((g) => g.sub);
  const stars = subs.filter((s) => possible(s, 4)).length > subs.filter((s) => possible(s)).length ? 4 : 5;
  const substats = subs.map((s) => {
    if (possible(s, stars)) return s;
    const unit = isPercent(s.name) ? '%' : '', options = rereadings(s).filter((value) => possible({ name: s.name, value }, stars));
    if (options.length !== 1) { warnings.push(`Revisa ${s.name}: ${s.value}${unit} no es un valor posible.`); return s; }
    warnings.push(`Leí ${s.name} ${s.value}${unit}, que no es posible, y puse ${options[0]}${unit}: compruébalo.`);
    return { ...s, value: options[0] };
  });
  if (group.length < 4) warnings.push(fewSubs(group.length));
  return { piece, mainStat, set, substats, warnings };
}

// Junta dos lecturas de la misma ficha: manda la más completa y la otra rellena lo que falte, si es un valor posible
export function mergeReads(...reads) {
  const [best, ...rest] = reads.filter(Boolean).sort((a, b) => b.substats.length - a.substats.length || a.warnings.length - b.warnings.length);
  if (!best) return null;
  const out = { ...best, substats: [...best.substats] };
  for (const o of rest) {
    for (const s of o.substats) if (out.substats.length < 4 && possible(s) && !out.substats.some((x) => x.name === s.name)) out.substats.push(s);
    const doubt = (w) => /tipo de pieza|stat principal/.test(w);
    if (out.warnings.some(doubt) && !o.warnings.some(doubt)) { out.piece = o.piece; out.mainStat = o.mainStat; out.warnings = out.warnings.filter((w) => !doubt(w)); }
    if (!out.set && o.set) { out.set = o.set; out.warnings = out.warnings.filter((w) => w !== NO_SET); }
  }
  if (out.substats.length !== best.substats.length) out.warnings = out.warnings.filter((w) => !/^Leí \d substats/.test(w));
  if (out.substats.length < 4 && !out.warnings.some((w) => /^Leí \d substats/.test(w))) out.warnings = [...out.warnings, fewSubs(out.substats.length)];
  return out;
}

// ---------- Datos públicos del UID (Enka.Network) ----------
const PROP = {
  HP: 'Vida plana', ATTACK: 'ATQ plano', DEFENSE: 'DEF plana', HP_PERCENT: 'Vida%', ATTACK_PERCENT: 'ATQ%', DEFENSE_PERCENT: 'DEF%',
  CRITICAL: 'Prob. CRIT', CRITICAL_HURT: 'Daño CRIT', CHARGE_EFFICIENCY: 'Recarga de Energía', HEAL_ADD: 'Bono Curación',
  ELEMENT_MASTERY: 'Maestría Elemental', PHYSICAL_ADD_HURT: 'Bono Daño Físico', FIRE_ADD_HURT: 'Bono Daño Pyro', ELEC_ADD_HURT: 'Bono Daño Electro',
  WATER_ADD_HURT: 'Bono Daño Hydro', WIND_ADD_HURT: 'Bono Daño Anemo', ICE_ADD_HURT: 'Bono Daño Cryo', ROCK_ADD_HURT: 'Bono Daño Geo', GRASS_ADD_HURT: 'Bono Daño Dendro'
};
const prop = (id) => PROP[String(id).replace('FIGHT_PROP_', '')] ?? '';
const EQUIP = { EQUIP_BRACER: 'Flor', EQUIP_NECKLACE: 'Pluma', EQUIP_SHOES: 'Reloj', EQUIP_RING: 'Cáliz', EQUIP_DRESS: 'Corona' };

export function mapEnka(json) {
  const byAvatar = Object.fromEntries(CHARACTERS.map((c) => [c.avatarId, c]));
  byAvatar[10000005] = byAvatar[10000007]; // el Viajero y la Viajera son el mismo personaje
  const builds = {};
  for (const a of json.avatarInfoList ?? []) {
    const c = byAvatar[a.avatarId];
    if (!c) continue;
    const f = a.fightPropMap ?? {}, pct = (k) => +((f[k] ?? 0) * 100).toFixed(1);
    const equips = a.equipList ?? [], w = equips.find((e) => e.weapon), info = w && WEAPONS.find((x) => x.id === w.itemId);
    builds[c.id] = {
      level: +(a.propMap?.[4001]?.val ?? 0), asc: +(a.propMap?.[1002]?.val ?? 0), cons: a.talentIdList?.length ?? 0,
      talents: (c.skills ?? []).map((s) => a.skillLevelMap?.[s] ?? 0),
      stats: { hp: Math.round(f[2000] ?? 0), atk: Math.round(f[2001] ?? 0), def: Math.round(f[2002] ?? 0), em: Math.round(f[28] ?? 0), cr: pct(20), cd: pct(22), er: pct(23) },
      weapon: w ? { name: info?.name ?? 'Arma', level: w.weapon.level ?? 1, asc: w.weapon.promoteLevel ?? 0, refine: (Object.values(w.weapon.affixMap ?? {})[0] ?? 0) + 1 } : null,
      artifacts: equips.filter((e) => e.reliquary && EQUIP[e.flat?.equipType]).map((e) => { const set = SETS.find((s) => s.id === +(e.flat.icon?.match(/RelicIcon_(\d+)_/)?.[1])); return {
        piece: EQUIP[e.flat.equipType],
        set: set?.es ?? null,
        level: (e.reliquary.level ?? 1) - 1,
        mainStat: prop(e.flat.reliquaryMainstat?.mainPropId), mainValue: e.flat.reliquaryMainstat?.statValue ?? null,
        substats: (e.flat.reliquarySubstats ?? []).map((s) => ({ name: prop(s.appendPropId), value: s.statValue }))
      }; })
    };
  }
  return { nickname: json.playerInfo?.nickname ?? '', builds };
}

export function setCounts(build) {
  const n = {};
  for (const a of build.artifacts) if (a.set) n[a.set] = (n[a.set] ?? 0) + 1;
  return n;
}

export function findAlerts(builds) {
  const out = [];
  for (const [id, b] of Object.entries(builds)) {
    const c = charMap[id];
    if (!c?.guide) continue;
    // De los añadidos con capturas aún pueden faltar piezas por leer
    if (!b.manual) for (const p of PIECES) if (!b.artifacts.some((a) => a.piece === p)) out.push({ id: `${id}-${p}`, charId: id, score: 0, critical: true, issue: `Sin ${p}`, advice: `No tiene ningún artefacto en ${p}.`, artifact: null });
    for (const a of b.artifacts) {
      const e = evaluate(a, c);
      if (e.tier === 'C') out.push({ id: `${id}-${a.piece}`, charId: id, score: e.score, critical: !e.mainOk, issue: `${a.piece}: ${a.mainStat}`, advice: e.mainOk ? 'Sus substats le aportan poco. Busca un reemplazo.' : e.tips[0], artifact: a });
    }
  }
  return out.sort((x, y) => y.critical - x.critical || x.score - y.score);
}

// Lo que ya se sabe del progreso gracias al UID
export function autoChecklist(id, build) {
  if (!build) return {};
  const n = setCounts(build), g = charMap[id].guide, [first, second] = g.sets;
  return {
    level: build.level >= 90, weapon: (build.weapon?.level ?? 0) >= 90, talents: build.talents.filter((t) => t >= 9).length >= 2,
    set: g.mix ? n[first] >= 2 && n[second] >= 2 : g.sets.some((s) => n[s] >= 4)
  };
}

// ---------- Equipos ----------
// Descarta variantes casi iguales: solo entra un equipo si comparte como mucho 2 personajes con los ya elegidos
function varied(list, max) {
  const out = [];
  for (const t of list) {
    if (out.length >= max) break;
    if (!out.some((o) => o.members.filter((m) => t.members.includes(m)).length > 2)) out.push(t);
  }
  return out;
}

export function recommendTeams(ownedIds, withId = null, { sort = 'sources', builds = {}, limit = 20 } = {}) {
  const owned = new Set(ownedIds), full = [], near = [], far = [];
  for (const t of TEAMS) {
    if (withId && !t.members.includes(withId)) continue;
    const missing = t.members.filter((m) => !owned.has(m));
    if (missing.length === 0) full.push(t);
    else if (missing.length === 1 && missing[0] !== withId) near.push({ ...t, missing });
    else if (withId && !missing.includes(withId)) far.push({ ...t, missing }); // solo al buscar un personaje concreto
  }
  const score = (t) => { if (sort === 'new') return t.newest; if (sort === 'dps') return t.dps?.value ?? 0; const g = compareGear(t, builds); return g.better.length - g.worse.length; };
  const pick = (l, max) => { // sin elegir personaje, primero unos cuantos variados y luego el resto
    const list = sort === 'sources' ? l : l.map((t) => [score(t), t]).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
    const first = withId ? [] : varied(list, max);
    return [...first, ...(withId || limit > 20 ? list.filter((t) => !first.includes(t)) : [])].slice(0, limit > 20 ? limit : max);
  };
  return { total: full.length, totals: { full: full.length, near: near.length, far: far.length }, full: pick(full, 20), near: pick(near, withId ? 15 : 8), far: pick(far, 20).sort((a, b) => a.missing.length - b.missing.length) };
}

const hasSet = (part, b) => (setCounts(b)[part.slice(2)] ?? 0) >= +part[0]; // "4 X" completo
// Orienta sobre si el jugador hará más o menos daño que con el equipamiento habitual: el que indica la página o, si no lo dice, el de la guía del personaje.
// ponytail: es una comparación por reglas (constelación, arma y nota de los artefactos), no un cálculo de daño
export function compareGear(team, builds, guides) {
  const better = [], worse = [];
  team.members.forEach((id, i) => {
    const b = builds?.[id], c = charMap[id], ref = team.gear?.[i], guide = c.guide, all = guides?.[id]?.builds ?? []; // vale lo que recomiende cualquiera de sus builds
    if (!b) return;
    const usual = ref?.c ?? team.cons?.[id] ?? (c.rarity === 5 ? 0 : null);
    if (id !== 'traveler' && b.cons != null && usual != null && b.cons !== usual) (b.cons > usual ? better : worse).push(`${c.name}: C${b.cons} en vez de C${usual}`);
    const stars = (n) => WEAPONS.find((w) => w.name === n)?.rarity ?? 0, w = b.weapon;
    if (w && stars(w.name)) {
      if (stars(ref?.w)) {
        const diff = w.name === ref.w ? (w.refine && ref.r ? w.refine - ref.r : 0) : stars(w.name) - stars(ref.w);
        if (diff) (diff > 0 ? better : worse).push(`${c.name}: ${w.name} (${stars(w.name)}★${w.refine ? ` R${w.refine}` : ''}) en vez de ${ref.w} (${stars(ref.w)}★${ref.r ? ` R${ref.r}` : ''})`);
      } else if (guide?.weapons[0] === w.name) better.push(`${c.name}: lleva su mejor arma, ${w.name}`);
      else if (guide && ![...guide.weapons, ...all.flatMap((x) => x.weapons.map((y) => y.name))].includes(w.name)) worse.push(`${c.name}: ${w.name} no está entre sus armas recomendadas`);
    }
    if (guide && b.artifacts.length === 5) {
      const fits = all.some((x) => x.sets.some((s) => s.name.split(' + ').every((p) => hasSet(p, b)))), mean = b.artifacts.reduce((a, x) => a + evaluate(x, c).score, 0) / 5, n = setCounts(b);
      if (!fits && !(guide.mix ? guide.sets.slice(0, 2).every((s) => n[s] >= 2) : [...guide.sets, ref?.s?.replace(/^4 /, '')].some((s) => n[s] >= 4))) worse.push(`${c.name}: no lleva completo ninguno de sus sets recomendados`);
      if (mean >= 65) better.push(`${c.name}: artefactos muy buenos (nota media ${Math.round(mean)} de 100)`);
      else if (mean < 50) worse.push(`${c.name}: artefactos flojos (nota media ${Math.round(mean)} de 100)`);
    }
  });
  return { better, worse, verdict: better.length && worse.length ? 'mixed' : better.length ? 'more' : worse.length ? 'less' : null };
}

// ---------- Artefactos añadidos con capturas ----------
const EMPTY_BUILD = { manual: true, level: 0, cons: null, talents: [], stats: {}, weapon: null, artifacts: [] };
// La primera vez que se toca algo leído del UID se guarda cómo estaba: totals.js suma los cambios encima
const asRead = ({ level, asc, stats, weapon, artifacts }) => ({ level, asc, stats, weapon, artifacts });
export const isRead = (b) => b?.stats?.er > 0 && !b.manual && b.weapon?.level !== 0 && b.artifacts.every((a) => a.level != null);
export const editBuild = (builds, id, patch) => {
  const b = builds[id] ?? EMPTY_BUILD;
  return { ...builds, [id]: { ...b, ...(!b.synced && isRead(b) && { synced: asRead(b) }), ...patch } };
};
export function withPiece(builds, id, { piece, set, mainStat, substats }) {
  const rest = (builds[id]?.artifacts ?? []).filter((a) => a.piece !== piece);
  return editBuild(builds, id, { artifacts: [...rest, { piece, set, mainStat, level: null, mainValue: null, substats }] });
}
// "Equipado: Xiangling" en la ficha del artefacto -> xiangling
export function equippedBy(lines) {
  for (const l of lines) {
    const t = fold(l.text).match(/equip(?:adopor|adoa|ado|adapor|ada|pedby|ped)(.{2,})$/)?.[1];
    const best = t && CHARACTERS.map((c) => [lev(t, fold(c.name)) / fold(c.name).length, c.id]).sort((a, b) => a[0] - b[0])[0];
    if (best && best[0] <= 0.2) return best[1];
  }
  return null;
}
