import { totals } from './totals.js';
import { charMap, evaluate, PIECES, setCounts, TEAMS, WEAPONS } from './logic.js';
import { estimateRotation, fieldScore, heals, isMainDps, shields } from './rotation.js';

// Sets de apoyo cuya mejora no se suma si la llevan dos personajes
export const NO_STACK = ['Sombra Verde Esmeralda', 'Instructor', 'Ritual Antiguo de la Nobleza', 'Recuerdos del Bosque', 'Tenacidad de la Geoarmada',
  'Petra Arcaica', 'Pergamino del Héroe de la Ciudad de las Cenizas', 'Serenata de la Luna Tejida', 'Corazón Forjado', 'Dádiva Celestial'];
// Según las guías de cada uno: con dos o más en el equipo se activan sus bonos
const HEXEREI = ['venti', 'durin', 'nicole', 'mona', 'fischl', 'sucrose', 'klee', 'albedo', 'razor', 'varka', 'lohen', 'prune'];
const support = (name) => NO_STACK.find((s) => name === `4 ${s}`);
const name = (id) => charMap[id].name;
const list = (ids) => ids.map(name).join(' y ');
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const teamId = (members) => [...members].sort().join();

// Añade un equipo a los guardados. Devuelve la misma lista si no es válido o ya estaba.
export function addTeam(teams, members, title) {
  const id = teamId(members);
  if (members.length !== 4 || new Set(members).size !== 4 || !members.every((m) => charMap[m]) || teams.some((t) => t.id === id)) return teams;
  return [...teams, { id, name: title?.trim() || `Equipo de ${name(members.find(isMainDps) ?? members[0])}`, members: [...members] }];
}

// Sin builds detalladas se usa la guía general del personaje
function buildsOf(id, guides) {
  if (guides?.[id]?.builds?.length) return guides[id].builds;
  const g = charMap[id].guide, why = 'Recomendado en su guía general';
  return [{
    name: 'Build general', when: 'La de su guía general: no hay una específica para este equipo.', fits: { with: [], elements: [], reaction: null },
    sets: g.mix ? [{ name: `2 ${g.sets[0]} + 2 ${g.sets[1]}`, why }] : g.sets.map((s) => ({ name: `4 ${s}`, why })),
    weapons: g.weapons.map((w) => ({ name: w, why })), main: g.main, subs: g.subs, talents: g.talents,
    er: g.ideal.er ? { min: g.ideal.er, max: g.ideal.er, note: 'Referencia de su guía general' } : null
  }];
}

const FIELD = /en (el )?campo|\bconductora?\b|principal/i, DAMAGE = /^(dps|daño|más daño|atacante)(?!.*(secundari|fuera))/i, SUPPORT = /^(apoyo|sanador|curander|escudo)/i;
// "Con Furina" o "con Nilou" no valen sin ella, ni "Único Dendro" si hay otro
function possible({ name: n }, mates, id) {
  // Sin Dendro no hay estas reacciones (el Viajero puede serlo)
  if (/florecimiento|crepitar|aceleraci|propagaci|quemadura/i.test(n) && !/sobrecarga/i.test(n) && ![id, ...mates].some((m) => m === 'traveler' || charMap[m].element === 'Dendro')) return false;
  if (/no es hexerei/i.test(n) && mates.some((m) => HEXEREI.includes(m))) return false;
  const only = /^únic[oa] (\p{L}+)/iu.exec(n)?.[1];
  return !['furina', 'nilou'].some((m) => new RegExp(`con .*${m}`, 'i').test(n) && !mates.includes(m)) && !mates.some((m) => charMap[m].element === only);
}
// Cuánto encaja una build con sus compañeros
function fit(build, mates, id, guides) {
  if (!possible(build, mates, id)) return { build, w: [], els: [], score: 0 };
  // Las reacciones lunares y estelares las activan personajes concretos: el elemento solo no basta. Vale que lo pida la guía de cualquiera de los dos
  const reaction = /lunar|estelar/i.test(build.name) || /estelar/i.test(build.fits.reaction) ? build.fits.reaction : null;
  const asked = (m) => reaction && buildsOf(m, guides).some((b) => b.fits.reaction === reaction && b.fits.with.includes(id));
  const w = mates.filter((m) => build.fits.with.includes(m) || asked(m));
  const els = reaction && !w.length ? [] : build.fits.elements.filter((e) => mates.some((m) => charMap[m].element === e));
  return { build, w, els, score: w.length * 10 + els.length };
}

// Quién pega en el campo: el DPS más claro por su rol o, si no hay, quien tenga una build de DPS en campo para estos compañeros (Venti con otro Hexerei)
function findLead(members, guides) {
  const top = members.reduce((a, m) => (fieldScore(m) > fieldScore(a) ? m : a));
  if (isMainDps(top)) return { id: top };
  const options = members.flatMap((id) => buildsOf(id, guides).filter((b) => FIELD.test(b.name) || (fieldScore(id) && DAMAGE.test(b.name))).map((b) => ({ id, ...fit(b, members.filter((m) => m !== id), id, guides) })))
    // Solo si es, o empata con, la que mejor le va aquí
    .filter((x) => x.w.length && buildsOf(x.id, guides).every((b) => fit(b, members.filter((m) => m !== x.id), x.id, guides).score <= x.score));
  return options.sort((a, b) => DAMAGE.test(b.build.name) - DAMAGE.test(a.build.name) || b.score - a.score)[0] ?? null;
}

// Todas las armas que alguna de sus guías recomienda
export const goodWeapons = (id, guides) => [...charMap[id].guide.weapons, ...buildsOf(id, guides).flatMap((b) => b.weapons.map((w) => w.name))];

// Reacciones de las que vive el equipo entero: no se cambian por lo que uno lleve puesto
const CORE = /florecimiento|crepitar|lunar|estelar|aceleraci|intensifica|propagaci|quemadura/i, core = (b) => CORE.test(`${b.name} ${b.fits.reaction}`);
// De 0 a 5: cuánto se parece lo que lleva a una build (set, arma y las 3 stats principales que se eligen)
const wears = (build, b) => build.sets.some((s) => setState(s.name, b).ok) + build.weapons.some((w) => w.name === b.weapon?.name)
  + Object.entries(build.main).filter(([piece, stats]) => stats.includes(b.artifacts.find((a) => a.piece === piece)?.mainStat)).length;

function bestFit(id, members, guides, lead, b) {
  const mates = members.filter((m) => m !== id);
  let all = buildsOf(id, guides), builds = all;
  const general = all.length > 1 ? 'Es su build general.' : 'Es la única build que tenemos para este personaje.';
  if (lead?.id === id && lead.build) return { build: lead.build, why: `Es el DPS gracias a ${list(lead.w)}.` };
  // Solo pega uno en el campo: los demás dejan sus builds de "en campo" y, si tienen una de apoyo, también las de daño que no nombran a ese DPS
  if (lead && lead.id !== id) {
    const rest = all.filter((b) => !FIELD.test(b.name)), help = rest.filter((b) => !DAMAGE.test(b.name) || b.fits.with.includes(lead.id));
    if (help.some((b) => SUPPORT.test(b.name))) all = builds = help;
    else if (rest.length) builds = rest;
  }
  const ranked = builds.map((b) => fit(b, mates, id, guides)), top = ranked.reduce((a, b) => (b.score > a.score ? b : a));
  // Si nada encaja, la general: la que no pide compañeros o, si todas los piden, la primera
  const { build, w, els } = top.score ? top : { build: all.find((b) => !b.fits.with.length && !b.fits.elements.length && possible(b, mates, id)) ?? all.find((b) => possible(b, mates, id)) ?? all[0], w: [], els: [] };
  // Entre las que también valen aquí (encajan con alguien o no dependen de una reacción), gana la que ya lleva montada si se nota la diferencia
  if (b?.artifacts.length === 5) {
    const worn = ranked.filter((r) => r.score || (!r.build.fits.reaction && possible(r.build, mates, id))).filter((r) => (!core(build) && !core(r.build)) || r.score >= top.score).map((r) => ({ ...r, n: wears(r.build, b) })).reduce((x, y) => (y.n > x.n || (y.n === x.n && y.score > x.score) ? y : x), { n: 0 });
    if (worn.n >= wears(build, b) + 2) return { build: worn.build, why: 'También vale en este equipo y es la que mejor encaja con lo que ya lleva.' };
  }
  return { build, why: w.length ? `Encaja con ${list(w)}.` : els.length ? `Encaja con ${els.join(' y ')}.` : lead && lead.id !== id && SUPPORT.test(build.name) ? `Apoya a ${name(lead.id)}, que es el DPS.` : general };
}

// Build y set de cada miembro, sin repetir sets de apoyo que no se acumulan
function assign(members, guides, builds = {}) {
  const wears = (id, s) => (setCounts(builds[id] ?? { artifacts: [] })[s] ?? 0) >= 4;
  const lead = findLead(members, guides), picks = members.map((id) => ({ id, ...bestFit(id, members, guides, lead, builds[id]) }));
  const options = (p) => p.build.sets.length;
  const taken = {}; // set de apoyo -> quién lo lleva
  // Se lo queda quien ya lo tiene puesto; si no, quien menos alternativas tiene
  const claim = (p) => { const s = support(p.build.sets[0].name); return s && wears(p.id, s) ? -1 : options(p); };
  for (const p of [...picks].sort((a, b) => claim(a) - claim(b))) {
    const free = (sets) => sets.find((s) => !taken[support(s.name)]);
    const wanted = p.build.sets[0];
    let set = free(p.build.sets);
    if (!set) {
      const other = buildsOf(p.id, guides).filter((b) => b !== p.build).find((b) => free(b.sets));
      if (other) { p.build = other; p.why = 'Es su siguiente build: la que mejor encajaba repetía un set de apoyo.'; set = free(other.sets); }
    }
    if (set !== wanted) {
      const s = support(wanted.name), who = name(taken[s]);
      p.swap = set ? `${who} ya lleva 4 ${s} y su efecto no se suma: mejor ${set.name}.` : `${who} ya lleva 4 ${s} y su efecto no se suma, pero no tenemos una alternativa para ${name(p.id)}.`;
    }
    p.set = set ?? wanted;
    if (support(p.set.name)) taken[support(p.set.name)] ??= p.id;
  }
  return { picks, taken, lead: lead?.id ?? null };
}

// `members` es el equipo entero. set = el que debería llevar aquí; swap = por qué no es el primero de la build
export function pickBuild(charId, members, guides, builds) {
  const { picks, lead } = assign(members.includes(charId) ? members : [...members, charId], guides, builds), { build, why, set, swap = null } = picks.find((p) => p.id === charId);
  return { build, why, set, swap, lead };
}

// Piezas de un set "4 X" o "2 X + 2 Y": true, false o null si aún faltan piezas por leer
function setState(setName, build) {
  const n = setCounts(build), unknown = 5 - build.artifacts.length + build.artifacts.filter((a) => !a.set).length;
  const parts = setName.split(' + ').map((p) => ({ set: p.slice(2), need: +p[0], have: n[p.slice(2)] ?? 0 }));
  const lack = parts.reduce((a, p) => a + Math.max(0, p.need - p.have), 0);
  return { parts, ok: !lack ? true : lack > (build.manual ? unknown : build.artifacts.filter((a) => !a.set).length) ? false : null };
}

function levelAdvice(guide, build) {
  const now = build?.level || null, l = guide?.level;
  if (!l) return { now, goal: null, worth: null, why: null, estimated: false, up: null, text: 'No tenemos consejo de nivel para este personaje.' };
  const { goal, worth, why, estimated = false } = l, up = now == null ? null : now < goal;
  const text = now == null ? goal < 90 ? `Basta con ${goal}: no hace falta llegar a 90.` : 'Conviene llevarlo a 90.'
    : !up ? (now >= 90 ? 'Ya está al 90.' : goal === 90 ? 'Ya está.' : `Está bien a ${now}: no compensa gastar en llevarlo a 90.`)
    : `${{ alto: 'Sí compensa', medio: 'Compensa cuando te sobren recursos', bajo: `Llega a ${goal} y para ahí` }[worth]}: súbelo de ${now} a ${goal}.`;
  return { now, goal, worth, why, estimated, up, text };
}

// Resonancias con 4 personajes en el equipo (valores de gamewith.net, noviembre de 2026)
const RESONANCE = {
  Pyro: 'ATQ +25%.', Hydro: 'Vida máxima +25%.', Anemo: 'Gastas un 15% menos de aguante, te mueves un 10% más rápido y las habilidades se recargan un 5% antes.',
  Electro: 'Las reacciones con Electro generan partículas de energía (cada 5 s como mucho).', Dendro: 'Maestría Elemental +50, y más al provocar reacciones Dendro.',
  Cryo: 'Prob. CRIT +15% contra enemigos congelados o afectados por Cryo.', Geo: 'Escudos un 15% más fuertes; con escudo, +15% de daño y -20% de resistencia Geo al enemigo.'
};
export function resonances(members) {
  const n = {};
  for (const m of members) if (charMap[m].element) n[charMap[m].element] = (n[charMap[m].element] ?? 0) + 1;
  const out = Object.keys(n).filter((e) => n[e] >= 2).map((e) => ({ name: `Resonancia ${e}`, effect: RESONANCE[e] }));
  if (Object.keys(n).length === 4) out.push({ name: 'Cuatro elementos distintos', effect: 'Resistencia a todos los elementos y al daño físico +15%.' });
  const hex = members.filter((m) => HEXEREI.includes(m));
  if (hex.length > 1) out.push({ name: 'Hexerei', effect: `${hex.map(name).join(', ')} activan sus mejoras.` });
  return out;
}

// Peso de cada apartado en la nota. Lo que no se ha leído no cuenta ni a favor ni en contra.
export const SCORE_PARTS = { artifacts: ['Artefactos', 45], set: ['Set completo', 20], er: ['Recarga de Energía', 15], level: ['Nivel', 10], weapon: ['Arma', 10] };

// El personaje con lo que pide una build concreta, para puntuar sus piezas
export const charWith = (id, build) => { const c = charMap[id], g = c.guide; return { ...c, guide: { ...g, main: build.main, subs: build.subs.length > 1 ? build.subs : g.subs, sets: build.sets.flatMap((s) => s.name.split(' + ').map((x) => x.slice(2))) } }; };
// La build que ya lleva montada, si se nota la diferencia con la primera
export const wornPlan = (list, b) => {
  if (b?.artifacts.length !== 5) return 0;
  const n = list.map((x) => wears(x, b)), top = Math.max(...n);
  return top >= n[0] + 2 ? n.indexOf(top) : 0;
};

function reviewMember(p, b, guides, taken) {
  const { id, build, set } = p, c = charMap[id], g = c.guide, char = charWith(id, build);
  const pieces = PIECES.map((piece) => {
    const a = b?.artifacts.find((x) => x.piece === piece), main = build.main[piece] ?? null;
    // En los añadidos con capturas un hueco es "sin leer"; en los del UID es que no lleva nada
    return a ? { piece, status: 'ok', artifact: a, main, ...evaluate(a, char) } : { piece, status: b && !b.manual ? 'empty' : 'unknown', artifact: null, main, score: null, tier: '?', mainOk: null };
  });
  // Vale cualquier set de la build, salvo el de apoyo que ya lleva otro del equipo
  const usable = [set, ...build.sets.filter((s) => s !== set && [undefined, id].includes(taken[support(s.name)]))];
  const states = b ? usable.map((s) => ({ name: s.name, ...setState(s.name, b) })) : [];
  const setInfo = states.find((s) => s.ok) ?? { ...(states[0] ?? { name: set.name, parts: [] }), ok: states.some((s) => s.ok === null) || !b ? null : false };
  const sum = totals(id, b), erNow = (sum?.sure && sum.stats.er) || null, need = build.er;
  const er = { now: erNow, min: need?.min ?? null, max: need?.max ?? null, note: need?.note ?? null, ok: erNow && need ? erNow >= need.min : null };
  const w = b?.weapon ?? null, rank = w ? build.weapons.findIndex((x) => x.name === w.name) : -1;
  const weapon = { name: w?.name ?? null, level: w?.level || null, refine: w?.refine ?? null, ok: w ? rank >= 0 || goodWeapons(id, guides).includes(w.name) : null, rank: rank < 0 ? null : rank + 1, best: build.weapons[0].name, options: build.weapons };
  const level = levelAdvice(guides?.[id], b);
  const parts = {
    artifacts: avg(pieces.filter((x) => x.status !== 'unknown').map((x) => x.score ?? 0)),
    set: setInfo.ok === null ? null : setInfo.ok ? 100 : 0,
    er: er.ok === null ? null : Math.max(0, Math.min(100, 100 - (er.min - er.now) * 2)),
    level: level.up === null ? null : level.up ? Math.max(0, 100 - (level.goal - level.now) * 2) : 100,
    weapon: weapon.ok === null ? null : weapon.ok ? 100 : 40
  };
  const known = Object.keys(parts).filter((k) => parts[k] !== null), total = known.reduce((a, k) => a + SCORE_PARTS[k][1], 0);
  // Con menos de 3 huecos leídos no hay base para una nota
  const score = pieces.filter((x) => x.status !== 'unknown').length < 3 ? null : Math.round(known.reduce((a, k) => a + parts[k] * SCORE_PARTS[k][1], 0) / total);
  return { id, name: c.name, build, why: p.why, set, swap: p.swap ?? null, pieces, setInfo, er, weapon, level, parts, score };
}

export function reviewTeam(team, { builds = {}, guides = {} } = {}) {
  const { members } = team, { picks, taken, lead } = assign(members, guides, builds);
  const people = picks.map((p) => reviewMember(p, builds[p.id], guides, taken));
  const priorities = [], missing = [];
  for (const m of people) {
    const b = builds[m.id], boost = m.id === lead ? 10 : 0, poor = []; // lo del DPS principal, antes
    const add = (impact, text) => priorities.push({ charId: m.id, impact: impact + boost, text });
    const unread = m.pieces.filter((x) => x.status === 'unknown').map((x) => x.piece);
    const lacks = [
      unread.length === 5 ? 'artefactos' : unread.length > 0 && `artefactos (${unread.join(', ')})`,
      b?.artifacts.some((a) => !a.set) && 'el set de alguna pieza',
      !m.weapon.name && 'arma', !m.level.now && 'nivel', m.er.min && !m.er.now && 'Recarga de Energía'
    ].filter(Boolean);
    if (lacks.length) missing.push({ charId: m.id, text: lacks.join(', ') });
    for (const x of m.pieces) {
      if (x.status === 'empty') add(100, `Falta ${x.piece}`);
      else if (x.mainOk === false && x.main) add(90, `${x.piece} con ${x.main.join(' o ')} (lleva ${x.artifact.mainStat})`);
      else if (x.tier === 'C') poor.push(x.piece);
    }
    if (poor.length) add(50, `Mejores substats en ${poor.join(', ').replace(/, (?=[^,]*$)/, ' y ')}`);
    if (m.er.ok === false) add(60 + Math.min(20, m.er.min - m.er.now), `Recarga: ${m.er.now}% → ${m.er.min}%`);
    if (m.setInfo.ok === false) add(65, `Completar ${m.set.name}`);
    if (m.level.up) add(Math.max({ alto: 55, medio: 30, bajo: 10 }[m.level.worth], m.level.now < 70 ? 45 : 0), `Nivel ${m.level.now} → ${m.level.goal}`);
    if (m.weapon.ok === false) add(25, `Otra arma, como ${m.weapon.best}`);
  }
  for (const s of NO_STACK) {
    const who = members.filter((id) => (setCounts(builds[id] ?? { artifacts: [] })[s] ?? 0) >= 4);
    if (who.length > 1) priorities.push({ charId: who.find((id) => id !== taken[s]), impact: 70, text: `Otro set: 4 ${s} ya lo lleva ${name(taken[s] ?? who[0])} y no se suma` });
  }
  priorities.sort((a, b) => b.impact - a.impact);

  const notes = [];
  if (!members.some(heals)) notes.push(members.some(shields) ? 'Nadie cura: dependes del escudo.' : 'Nadie cura ni pone escudo.');
  if (!lead) notes.push('No hay un DPS claro: el daño saldrá desde fuera del campo.');
  if (members.includes('traveler')) notes.push('El Viajero no cuenta para la resonancia: depende de su elemento.');
  const scores = people.map((m) => m.score).filter((s) => s !== null);
  // Datos leídos frente a los que se pueden juzgar (sin recarga pedida o sin consejo de nivel no hay nada que leer)
  const sum = (test) => people.reduce((a, m) => a + Object.entries(SCORE_PARTS).reduce((x, [k, [, w]]) => x + (test(m, k) ? w : 0), 0), 0);
  const usable = (m, k) => (k === 'er' ? m.er.min !== null : k === 'level' ? m.level.goal !== null : true);
  const match = TEAMS.find((t) => t.id === teamId(members)) ?? null;
  return {
    members: people, score: scores.length ? Math.round(avg(scores)) : null, scored: scores.length,
    coverage: Math.round((100 * sum((m, k) => m.parts[k] !== null)) / sum(usable)),
    resonances: resonances(members), notes, priorities, missing, match,
    rotation: match?.rotation ?? estimateRotation(members, lead), lead, estimated: !match?.rotation
  };
}

export const weaponStars = (n) => WEAPONS.find((w) => w.name === n)?.rarity ?? null;
