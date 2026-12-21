import data from './gamedata.json' with { type: 'json' };
import research from './guides.json' with { type: 'json' };
import simulated from './teams.json' with { type: 'json' };
import webTeams from './webteams.json' with { type: 'json' };

import { simKey } from './personal.js';
import details from './details.json' with { type: 'json' };
import simStats from './simstats.json' with { type: 'json' };

// Stats de referencia: medianas de las simulaciones; solo si no hay, los valores orientativos de la guía
function withRealStats(g, sim) {
  if (!g || !sim) return g;
  const ideal = Object.fromEntries(Object.keys(g.ideal).filter((k) => !(k === 'em' && sim.em < 80)).map((k) => [k, sim[k]]));
  return { ...g, ideal: Object.keys(ideal).length ? ideal : { er: sim.er }, simulated: true };
}
export const CHARACTERS = data.characters.map((c) => ({ ...c, guide: withRealStats(research.guides[c.id] ?? null, simStats[c.id]) }));
export const charMap = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
export const SETS = data.sets, WEAPONS = data.weapons;
const teamKey = (t) => [...t.members].sort().join();
const simKeys = new Set(simulated.map(teamKey));
// Las 5★ con constelaciones en la simulación: ese DPS no se alcanza sin ellas
const consOf = (t) => t.members.flatMap((id, i) => (t.gear[i].c && id !== 'traveler' && charMap[id].rarity === 5 ? `${charMap[id].name} C${t.gear[i].c}` : [])).join(' y ');
export const TEAMS = [
  ...simulated.map((t) => ({ ...t, id: t.db, url: `https://db.kqm.gg/db/${t.db}`, rotation: research.rotations[t.db] ?? t.rot?.map(([i, action]) => ({ member: t.members[i], action })) ?? null, needs: consOf(t), explained: !!research.rotations[t.db], split: details[t.db] ?? null })),
  ...[...research.webTeams, ...webTeams].filter((t, i, all) => !simKeys.has(teamKey(t)) && all.findIndex((x) => teamKey(x) === teamKey(t)) === i)
    .map((t) => ({ ...t, tier: t.tier ?? webTeams.find((w) => teamKey(w) === teamKey(t))?.tier, id: `web-${t.members.join('-')}` }))
].sort((a, b) => (b.dps ?? 0) - (a.dps ?? 0));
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
const LABELS = [
  ['Prob. CRIT', 'probcrit', 'critrate'], ['Daño CRIT', 'danocrit', 'critdmg'],
  ['Recarga de Energía', 'recargadeenergia', 'energyrecharge'], ['Maestría Elemental', 'maestriaelemental', 'elementalmastery'],
  ['Bono Curación', 'bonodecuracion', 'healingbonus'], ['Vida', 'vida', 'hp'], ['ATQ', 'atq', 'atk', 'ato', 'at0', 'atg'], ['DEF', 'def']
];
function matchLabel(text) {
  const t = norm(text);
  if (t.length < 2 || t.length > 28) return null;
  const el = /(bon|dmg|dano)/.test(t) && t.match(/pyro|hydro|electro|dendro|anemo|cryo|geo|fisico|physical/);
  if (el) return `Bono Daño ${/fis|phy/.test(el[0]) ? 'Físico' : el[0][0].toUpperCase() + el[0].slice(1)}`;
  for (const [stat, ...keys] of LABELS) if (keys.some((k) => t === k || (k.length > 6 && lev(t, k) <= 2))) return stat;
  return null;
}
const FLAT = { Vida: 'Vida plana', ATQ: 'ATQ plano', DEF: 'DEF plana' };

function parseSub(text, needPlus = true) {
  const m = text.match(needPlus ? /^(.{2,}?)\s*\+\s*([\dIlO|][\dIlO|.,\s]*)(.*)$/ : /^(\D{2,}?)\s*(\d[\d.,\s]*)(.*)$/);
  const label = m && matchLabel(m[1]);
  if (!label) return null;
  // Confusiones típicas del lector: "10.1" -> "IO.I" y "5.3%" -> "5.396"
  const num = m[2].replace(/\s/g, '').replace(/[Il|]/g, '1').replace(/O/g, '0');
  const dec = num.match(/^(\d{1,2})[.,](\d)/);
  const thousands = /^1[.,]\d{3}$/.test(num); // solo la Vida plana llega a miles, y ningún porcentaje baja de 2
  const always = ['Prob. CRIT', 'Daño CRIT', 'Recarga de Energía'].includes(label);
  const pct = always || (label in FLAT && !thousands && (!!dec || /^\s*[%°]/.test(m[3])));
  const name = label in FLAT ? (pct ? `${label}%` : FLAT[label]) : label;
  if (!ROLL[name]) return null;
  // Los porcentajes siempre llevan un decimal: si el lector perdió el punto, se recupera.
  const digits = num.replace(/\D/g, '');
  const value = !pct ? +digits : dec ? +`${dec[1]}.${dec[2]}` : +(digits.length > 3 ? digits.replace(/96$/, '') : digits) / 10;
  return value >= ROLL[name] * 0.5 && value <= ROLL[name] * 6 * 1.02 ? { name, value } : null;
}

function matchSet(text) {
  const t = norm(text);
  let best = null;
  for (const s of SETS) for (const k of [norm(s.es), norm(s.en)]) {
    if (t.length < k.length * 0.85) continue;
    const d = lev(t.slice(0, k.length), k) / k.length;
    if (d <= 0.2 && (!best || d < best.d)) best = { d, set: s.es };
  }
  return best?.set ?? null;
}
const SLOT = [[/^(flor|flower)/, 'Flor'], [/^(pluma|plume)/, 'Pluma'], [/^(arenas|sands)/, 'Reloj'], [/^(caliz|goblet)/, 'Cáliz'], [/^(tiara|corona|circlet)/, 'Corona']];

export function parseArtifact(rawLines) {
  const lines = rawLines.map((l) => ({ ...l, text: l.text.trim() })).sort((a, b) => a.y - b.y);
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
  const group = groups[0];
  if (!group || group.length < 2) return null;
  const first = group[0];
  // Líneas donde el lector perdió el "+", solo entre las que rodean a las ya encontradas
  for (const l of lines) {
    if (group.length >= 4 || !near(first, l) || l.y <= first.y || l.y - group.at(-1).y > 3 * l.h) continue;
    const sub = !l.text.includes('+') && parseSub(l.text, false);
    if (sub && !group.some((s) => s.sub.name === sub.name)) group.push({ ...l, sub });
  }
  const last = Math.max(...group.map((g) => g.y));
  const column = lines.filter((l) => Math.abs(l.x - first.x) < 12 * first.h);
  const above = column.filter((l) => l.y < first.y - first.h / 2).reverse();

  let mainLine, label;
  for (const l of above) {
    label = !l.text.includes('+') && matchLabel(l.text.replace(/\s*\d[\d.,\s]*%?\s*$/, ''));
    if (label) { mainLine = l; break; }
  }
  let piece = null;
  for (const l of above) { piece = SLOT.find(([re]) => re.test(norm(l.text)))?.[1]; if (piece && (!mainLine || l.y <= mainLine.y + l.h)) break; piece = null; }
  const warnings = [];
  if (!piece) {
    piece = label?.startsWith('Bono Daño') ? 'Cáliz' : ['Prob. CRIT', 'Daño CRIT', 'Bono Curación'].includes(label) ? 'Corona' : null;
    if (!piece) { piece = 'Reloj'; warnings.push('No pude leer el tipo de pieza: revísalo.'); }
  }
  let mainStat = piece === 'Flor' ? 'Vida plana' : piece === 'Pluma' ? 'ATQ plano' : label in FLAT ? `${label}%` : label;
  if (!MAIN_STATS[piece].includes(mainStat)) { mainStat = MAIN_STATS[piece][0]; warnings.push('No pude leer la stat principal: revísala.'); }
  const set = column.filter((l) => l.y > last).map((l) => matchSet(l.text)).find(Boolean) ?? null;
  if (!set) warnings.push('No pude leer el set.');
  if (group.length < 4) warnings.push(`Leí ${group.length} substats: si tiene más, complétalas a mano.`);
  return { piece, mainStat, set, substats: group.map((g) => g.sub), warnings };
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

// Sets antiguos de pocas estrellas que gcsim no incluye; sus piezas cuentan por stats
const NO_SIM_SETS = new Set(['Tiny Miracle', 'Adventurer', 'Lucky Dog', 'Traveling Doctor', 'Glacier and Snowfield', 'Prayers for Illumination', 'Prayers for Destiny', 'Prayers for Wisdom', 'Prayers to the Firmament', 'Prayers to Springtime', 'Epochal Advent', 'Empyrean Sojourn']);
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
      weapon: w ? { name: info?.name ?? 'Arma', key: info ? simKey(info.en) : null, level: w.weapon.level ?? 1, asc: w.weapon.promoteLevel ?? 0, refine: (Object.values(w.weapon.affixMap ?? {})[0] ?? 0) + 1 } : null,
      artifacts: equips.filter((e) => e.reliquary && EQUIP[e.flat?.equipType]).map((e) => { const set = SETS.find((s) => s.id === +(e.flat.icon?.match(/RelicIcon_(\d+)_/)?.[1])); return {
        piece: EQUIP[e.flat.equipType],
        set: set?.es ?? null, setKey: set && !NO_SIM_SETS.has(set.en) ? simKey(set.en) : null,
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
    for (const p of PIECES) if (!b.artifacts.some((a) => a.piece === p)) out.push({ id: `${id}-${p}`, charId: id, score: 0, critical: true, issue: `Sin ${p}`, advice: `No tiene ningún artefacto en ${p}.`, artifact: null });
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

const TIERS = ['SS', 'S', 'A', 'B', 'C', 'D'];
export function recommendTeams(ownedIds, withId = null) {
  const owned = new Set(ownedIds), full = [], near = [];
  for (const t of TEAMS) {
    if (withId && !t.members.includes(withId)) continue;
    const missing = t.members.filter((m) => !owned.has(m));
    if (missing.length === 0) full.push(t);
    else if (missing.length === 1 && missing[0] !== withId) near.push({ ...t, missing: missing[0] });
  }
  const pick = (l, max) => (withId ? l.slice(0, max) : varied(l, max));
  // Los de guías no tienen DPS comparable: van aparte, primero los mejor valorados y los de personajes más nuevos
  const newest = (t) => Math.max(...t.members.map((m) => (m === 'traveler' ? 0 : charMap[m].avatarId)));
  const web = (l) => l.filter((t) => !t.db).sort((a, b) => TIERS.indexOf(a.tier ?? 'B') - TIERS.indexOf(b.tier ?? 'B') || newest(b) - newest(a));
  const sim = (l) => l.filter((t) => t.db);
  return { total: full.length, simulated: sim(full).length, full: pick(sim(full), 15), near: pick(sim(near), 8), guides: [...pick(web(full), 12), ...pick(web(near), 8)] };
}

// Compara constelaciones y arma del jugador con las de la simulación publicada, para avisar cuando no hay cifra exacta.
// ponytail: un arma "mejor" es solo más estrellas, o la misma con más refinamiento; la cifra exacta la da el simulador
export function compareGear(team, builds) {
  const better = [], worse = [];
  team.gear?.forEach((g, i) => {
    const id = team.members[i], b = builds?.[id], name = CHARACTERS.find((c) => c.id === id)?.name;
    if (!b || b.cons == null || id === 'traveler') return;
    if (b.cons !== g.c) (b.cons > g.c ? better : worse).push(`${name}: C${b.cons} en vez de C${g.c}`);
    const stars = (n) => WEAPONS.find((w) => w.name === n)?.rarity ?? 0, w = b.weapon;
    if (!w || !stars(w.name) || !stars(g.w)) return;
    const diff = w.name === g.w ? w.refine - g.r : stars(w.name) - stars(g.w);
    if (diff) (diff > 0 ? better : worse).push(`${name}: ${w.name} (${stars(w.name)}★ R${w.refine}) en vez de ${g.w} (${stars(g.w)}★ R${g.r})`);
  });
  return { better, worse, verdict: better.length && worse.length ? 'mixed' : better.length ? 'more' : worse.length ? 'less' : null };
}

// ---------- Rangos por equipo ----------
// Comparan tu DPS con el de referencia de ESE equipo, no con otros equipos. 100% = igualar la simulación publicada = Diamante.
export const RANKS = [[0, 'Hierro'], [40, 'Bronce'], [52, 'Plata'], [64, 'Oro'], [76, 'Platino'], [88, 'Esmeralda'], [100, 'Diamante'], [115, 'Maestro'], [135, 'Gran Maestro'], [160, 'Retador']]
  .map(([min, name]) => ({ min, name }));
export function teamRank(dps, reference) {
  if (!dps || !reference) return null;
  const pct = (dps / reference) * 100 + 0.5; // medio punto de margen: el azar de la simulación
  const i = RANKS.findLastIndex((r) => pct >= r.min), next = RANKS[i + 1];
  return { ...RANKS[i], index: i, pct: Math.round(pct - 0.5), next: next && { name: next.name, dps: Math.max(0, Math.ceil((next.min / 100) * reference) - dps) } };
}
