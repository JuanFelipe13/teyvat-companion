import { charMap, evaluate, findAlerts, PIECES, setCounts, WEAPONS } from './logic.js';

const RANK = { grave: 0, mejorable: 1, aviso: 2 };
const TALENT_CAP = [1, 1, 2, 4, 6, 8, 10]; // nivel máximo de talento según la ascensión
const TALENTS = ['Básicos', 'Elemental', 'Definitiva']; // mismo orden que build.talents
const SET_CRIT = { 'Cazador Fantasmal': 36, 'Nómada del Invierno': 40 }; // Prob. CRIT que dan en combate y no sale en la ficha

// "2 X + 2 Y" -> { X: 2, Y: 2 }
const parseSet = (text) => Object.fromEntries(text.split(' + ').map((p) => p.match(/^(\d) (.+)$/)).filter(Boolean).map(([, n, s]) => [s, +n]));

// Todas las formas válidas de llevar al personaje: su guía y las builds por equipo que haya.
// Algo solo es un problema si no encaja en ninguna.
function profile(c, extra) {
  const g = c.guide, builds = extra?.builds ?? [];
  const guideSets = g.mix ? [{ [g.sets[0]]: 2, [g.sets[1]]: 2 }] : g.sets.map((s) => ({ [s]: 4 }));
  const buildSets = builds.flatMap((b) => (b.sets ?? []).map((s) => parseSet(s.name))).filter((s) => Object.keys(s).length);
  const setNames = [...new Set([...g.sets, ...buildSets.flatMap(Object.keys)])];
  return {
    chars: [c, ...builds.filter((b) => b.main && b.subs?.length).map((b) => ({ ...c, guide: { ...g, main: b.main, subs: b.subs, sets: setNames } }))],
    sets: [...guideSets, ...buildSets], setNames,
    weapons: [...new Set([...g.weapons, ...builds.flatMap((b) => (b.weapons ?? []).map((w) => w.name))])],
    // Si alguna build no pide recarga, no se exige. Sin builds se usa la orientativa de la guía, con margen
    er: builds.length ? (builds.every((b) => b.er?.min) ? Math.min(...builds.map((b) => b.er.min)) : null) : g.ideal?.er ? Math.round(g.ideal.er * 0.85) : null,
    talents: builds[0]?.talents ?? g.talents, level: extra?.level
  };
}
const bestFit = (a, p) => p.chars.map((c) => evaluate(a, c)).reduce((x, y) => (y.score > x.score ? y : x));
const wearsSet = (artifacts, p, spare = 0) => {
  const n = setCounts({ artifacts });
  return p.sets.some((s) => Object.entries(s).reduce((lack, [name, need]) => lack + Math.max(0, need - (n[name] ?? 0)), 0) <= spare);
};
const list = (names, type = 'conjunction') => new Intl.ListFormat('es', { type }).format(names);

function lowTalents(b, text) {
  const cap = TALENT_CAP[b.asc] ?? 10, order = (text ?? '').replace(/\(.*?\)/g, '').split('>').map((x) => x.trim()).filter(Boolean);
  return order.slice(0, 2).flatMap((group, i) => TALENTS.map((name, t) => ({ name, have: b.talents?.[t] ?? 0, want: Math.min(cap, i ? 6 : 8) }))
    .filter((t) => group.includes(t.name) && t.have > 0 && t.have < t.want));
}

export function allAlerts({ builds = {}, ownedIds = [], guides = {}, teams = [] }) {
  const out = [], ids = ownedIds.filter((id) => charMap[id]?.guide);
  const teamOf = (id) => teams?.find((t) => t.members?.includes(id));
  const add = (charId, severity, kind, title, detail, action = 'gear', artifact = null) => {
    const alert = { id: [charId ?? 'general', kind, artifact?.piece].filter(Boolean).join('-'), charId, severity, kind, title, detail, action, artifact };
    out.push(alert);
    return alert;
  };
  const known = ids.filter((id) => builds[id]), prof = Object.fromEntries(known.map((id) => [id, profile(charMap[id], guides?.[id])]));
  const base = findAlerts(Object.fromEntries(known.map((id) => [id, builds[id]])));

  for (const id of known) {
    const b = builds[id], c = charMap[id], p = prof[id], arts = b.artifacts ?? [], mine = base.filter((x) => x.charId === id);

    // Piezas que faltan
    const missing = PIECES.filter((x) => !arts.some((a) => a.piece === x));
    if (missing.length && !b.manual) add(id, 'grave', 'falta-pieza', `Sin artefacto en ${list(missing)}`, 'Equípale algo en ese hueco, aunque sea provisional: cada pieza vacía le quita muchas estadísticas.');
    else if (missing.length && arts.length) add(id, 'aviso', 'falta-pieza', `Por añadir: ${list(missing)}`, 'Aún no has añadido esas piezas, así que la revisión de este personaje está incompleta.');

    // Stat principal y calidad de cada pieza
    const bad = new Set();
    for (const { artifact: a } of mine) {
      if (!a?.mainStat) continue;
      const fit = bestFit(a, p);
      if (fit.tier !== 'C') continue;
      if (!fit.mainOk) {
        const good = [...new Set(p.chars.flatMap((x) => x.guide.main[a.piece] ?? []))];
        add(id, 'grave', 'stat-principal', `${a.piece} con ${a.mainStat}`, `Esa stat principal no le sirve. Busca ${list(good, 'disjunction')}.`, 'evaluator', a);
      } else if ((a.substats?.length ?? 0) >= (a.level == null ? 4 : 1)) add(id, 'mejorable', 'pieza-floja', `${a.piece} floja (${fit.score} de 100)`, 'Sus substats le aportan poco. Cámbiala cuando consigas otra mejor.', 'evaluator', a);
      else continue; // faltan substats por leer: no se puede juzgar
      bad.add(a.piece);
    }
    const low = arts.filter((a) => a.level != null && a.level < 20 && !bad.has(a.piece));
    if (low.length) add(id, low.some((a) => a.level < 16) ? 'mejorable' : 'aviso', 'pieza-sin-subir', `Sin subir a +20: ${list(low.map((a) => `${a.piece} (+${a.level})`))}`, `Sube primero ${low.some((a) => a.piece === 'Reloj' || a.piece === 'Cáliz' || a.piece === 'Corona') ? 'Reloj, Cáliz y Corona' : 'las que tengan mejores substats'}. Las piezas de 4★ solo llegan a +16.`);

    // Sets
    const blank = arts.filter((a) => !a.set);
    if (blank.length) add(id, 'aviso', 'set-desconocido', `Set sin identificar en ${list(blank.map((a) => a.piece))}`, 'Pulsa Corregir en esa pieza y elige su set para poder comprobar los bonos.');
    if (arts.length === 5 && !wearsSet(arts, p, blank.length)) {
      const now = Object.entries(setCounts(b)).filter(([, n]) => n > 1).map(([s, n]) => `${n} de ${s}`);
      const want = p.sets.slice(0, 2).map((s) => Object.entries(s).map(([n, k]) => `${k} de ${n}`).join(' + ')).join(' o ');
      add(id, 'mejorable', 'set-incompleto', 'No completa ningún set recomendado', `Lleva ${now.length ? list(now) : 'piezas sueltas'}. Le conviene ${want}.`);
    }

    // Arma
    const w = b.weapon, info = w && WEAPONS.find((x) => x.name === w.name);
    if (!w) add(id, 'aviso', 'arma-sin-indicar', 'Arma sin indicar', `Indica qué arma lleva. Entre las recomendadas están ${list(p.weapons.slice(0, 3))}.`);
    else if (info && !p.weapons.includes(w.name)) add(id, info.rarity < 3 ? 'grave' : info.rarity === 5 ? 'aviso' : 'mejorable', 'arma', `${w.name} no está entre sus armas recomendadas`, `Mira si tienes alguna de estas: ${list(p.weapons.slice(0, 4))}.`, 'guides');
    else if (w.level > 0 && w.level < 80) add(id, w.level < 70 ? 'mejorable' : 'aviso', 'nivel-arma', `Arma a nivel ${w.level}`, 'Subir el arma aumenta el ATQ base y su estadística secundaria. Intenta llegar al menos a 80.', 'guides');

    // Estadísticas de la ficha: dejan de valer si después se cambió algo a mano
    const fresh = !b.manual && arts.length === 5 && arts.every((a) => a.level != null) && w?.level > 0, s = b.stats ?? {};
    if (fresh && p.er && s.er > 0 && s.er < p.er) add(id, p.er - s.er > 20 ? 'mejorable' : 'aviso', 'recarga', `Recarga de Energía baja: ${s.er}%`, `Suele necesitar al menos ${p.er}% para tener la Definitiva a tiempo. Depende también de tu equipo.`, 'guides');
    if (fresh && s.cr > 0 && s.cd > 0 && p.chars.every(({ guide: { subs } }) => subs.includes('Prob. CRIT') && subs.includes('Daño CRIT') && subs.slice(0, 2).some((k) => k.includes('CRIT')))) {
      const n = setCounts(b), cr = s.cr + Object.entries(SET_CRIT).reduce((t, [k, v]) => t + (n[k] >= 4 ? v : 0), 0);
      const say = (severity, need) => add(id, severity, 'crit', `CRIT descompensado: ${s.cr}% de probabilidad y ${s.cd}% de daño`, need, 'guides');
      if (s.cr > 100) say('mejorable', 'Pasar de 100% de Prob. CRIT no sirve de nada. Cambia lo que sobra por Daño CRIT.');
      else if (cr < 50 && s.cd > cr * 3.5 && !(s.cr >= c.guide.ideal?.cr - 10)) say('mejorable', 'Golpea fuerte, pero pocas veces. Busca más Prob. CRIT; lo habitual es 1 de probabilidad por cada 2 de daño.');
      else if (s.cr >= 70 && s.cd < s.cr * 1.2) say('mejorable', 'Acierta muchos críticos, pero pegan poco. Busca más Daño CRIT; lo habitual es el doble que la probabilidad.');
    }

    // Nivel y talentos
    const goal = p.level?.goal;
    if (goal && b.level > 0 && b.level < goal) add(id, p.level.worth === 'alto' || goal - b.level >= 20 ? 'mejorable' : 'aviso', 'nivel', `Nivel ${b.level}: le conviene llegar a ${goal}`, `${p.level.why ?? ''}${p.level.estimated ? ' (Es una estimación.)' : ''}`.trim() || 'Es el nivel aconsejado en su guía.', 'guides');
    const talents = lowTalents(b, p.talents);
    if (talents.length) add(id, talents.some((t) => t.want - t.have > 2) ? 'mejorable' : 'aviso', 'talentos', `Talentos por subir: ${list(talents.map((t) => `${t.name} (${t.have})`))}`, `Orden recomendado: ${p.talents}. Para empezar, ${list(talents.map((t) => `${t.name} a ${t.want}`))}.`, 'guides');
  }

  // Piezas que otro personaje aprovecharía mucho mejor, sin romper el set de ninguno de los dos
  const swaps = [], swap = (arts, a) => [...arts.filter((x) => x.piece !== a.piece), a];
  const keeps = (id, a) => { const arts = builds[id].artifacts; return !wearsSet(arts, prof[id]) || wearsSet(swap(arts, a), prof[id]); };
  const slots = known.flatMap((id) => (builds[id].artifacts ?? []).filter((a) => a.mainStat && a.substats?.length >= 4).map((a) => ({ id, a, score: bestFit(a, prof[id]).score })));
  for (const from of slots) for (const to of slots) {
    if (from.id === to.id || from.a.piece !== to.a.piece || !prof[to.id].setNames.includes(from.a.set) || from.score > 60 || to.score > 60) continue;
    const { score } = evaluate(from.a, charMap[to.id]);
    if (score >= 65 && score - to.score >= 25 && score - from.score >= 25 && keeps(to.id, from.a) && keeps(from.id, to.a)) swaps.push({ from, to, score, gain: score - to.score });
  }
  const used = new Set();
  for (const { from, to, score } of swaps.sort((x, y) => y.gain - x.gain)) {
    if (used.has(from.a) || used.has(to.a)) continue;
    used.add(from.a).add(to.a);
    const text = `${charMap[to.id].name} la aprovecharía mucho mejor: ${score} de 100, frente a ${to.score} de la que lleva.`;
    const same = out.find((x) => x.artifact === from.a);
    if (same) same.detail += ` ${text}`;
    else add(from.id, 'aviso', 'mejor-en-otro', `${from.a.piece}: le iría mejor a ${charMap[to.id].name}`, text, 'evaluator', from.a);
  }

  // Personajes sin artefactos: un solo aviso para todos
  const byTeam = (a, b) => !!teamOf(b) - !!teamOf(a);
  const empty = ids.filter((id) => !builds[id] || (builds[id].manual && !builds[id].artifacts?.length)).sort(byTeam);
  if (empty.length || !ids.length) {
    const none = empty.length === ids.length, names = empty.slice(0, 5).map((id) => charMap[id].name);
    const text = empty.length > 5 ? `${names.join(', ')} y ${empty.length - 5} más` : list(names);
    const alert = add(null, 'aviso', none ? 'sin-datos' : 'faltan-datos', none ? 'Aún no hay artefactos que revisar' : `Personajes sin artefactos añadidos: ${empty.length}`, `${names.length ? `${text}. ` : ''}Añádelos con tu UID o con capturas para poder revisarlos.`);
    alert.charIds = empty;
  }
  for (const a of out) a.team = (a.charId && teamOf(a.charId)?.name) || null;
  const inTeam = (a) => !!(a.charId && teamOf(a.charId));
  return out.sort((a, b) => !a.charId - !b.charId || inTeam(b) - inTeam(a) || RANK[a.severity] - RANK[b.severity]);
}
