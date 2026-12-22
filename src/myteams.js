import { charMap, evaluate, PIECES, setCounts, TEAMS, WEAPONS } from './logic.js';
import { estimateRotation, fieldScore, heals, isMainDps, shields } from './rotation.js';

// Sets de apoyo cuya mejora no se suma si la llevan dos personajes
export const NO_STACK = ['Sombra Verde Esmeralda', 'Instructor', 'Ritual Antiguo de la Nobleza', 'Recuerdos del Bosque', 'Tenacidad de la Geoarmada',
  'Petra Arcaica', 'Pergamino del Héroe de la Ciudad de las Cenizas', 'Serenata de la Luna Tejida', 'Corazón Forjado', 'Dádiva Celestial'];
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

function bestFit(id, members, guides) {
  const mates = members.filter((m) => m !== id), all = buildsOf(id, guides);
  // Solo pega uno en el campo: si ya hay un DPS más claro, fuera las builds de "en campo" de los demás
  const busy = mates.some((m) => isMainDps(m) && fieldScore(m) > fieldScore(id));
  const support = all.filter((b) => !/en campo|conductor|principal/i.test(b.name)), builds = busy && support.length ? support : all;
  const ranked = builds.map((build) => {
    const w = mates.filter((m) => build.fits.with.includes(m)), els = build.fits.elements.filter((e) => mates.some((m) => charMap[m].element === e));
    return { build, w, els, score: w.length * 10 + els.length };
  });
  const top = ranked.reduce((a, b) => (b.score > a.score ? b : a));
  // Si nada encaja, la general: la que no pide compañeros o, si todas los piden, la primera
  const { build, w, els } = top.score ? top : ranked.find((r) => !r.build.fits.with.length && !r.build.fits.elements.length) ?? ranked[0];
  const why = w.length ? `Elegida porque juega con ${list(w)}.` : els.length ? `Elegida porque llevas ${els.join(' y ')} en el equipo.`
    : all.length > 1 ? 'Ninguna de sus builds pide a estos compañeros: se usa la general.' : 'Es la única build que tenemos para este personaje.';
  return { build, why };
}

// Build y set de cada miembro, sin repetir sets de apoyo que no se acumulan
function assign(members, guides, builds = {}) {
  const wears = (id, s) => (setCounts(builds[id] ?? { artifacts: [] })[s] ?? 0) >= 4;
  const picks = members.map((id) => ({ id, ...bestFit(id, members, guides) }));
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
  return { picks, taken };
}

// `members` es el equipo entero. set = el que debería llevar aquí; swap = por qué no es el primero de la build
export function pickBuild(charId, members, guides, builds) {
  const { build, why, set, swap = null } = assign(members.includes(charId) ? members : [...members, charId], guides, builds).picks.find((p) => p.id === charId);
  return { build, why, set, swap };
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
  return out;
}

// Peso de cada apartado en la nota. Lo que no se ha leído no cuenta ni a favor ni en contra.
export const SCORE_PARTS = { artifacts: ['Artefactos', 45], set: ['Set completo', 20], er: ['Recarga de Energía', 15], level: ['Nivel', 10], weapon: ['Arma', 10] };

function reviewMember(p, b, guides, taken) {
  const { id, build, set } = p, c = charMap[id], g = c.guide;
  const char = { ...c, guide: { ...g, main: build.main, subs: build.subs.length > 1 ? build.subs : g.subs, sets: build.sets.flatMap((s) => s.name.split(' + ').map((x) => x.slice(2))) } };
  const pieces = PIECES.map((piece) => {
    const a = b?.artifacts.find((x) => x.piece === piece), main = build.main[piece] ?? null;
    // En los añadidos con capturas un hueco es "sin leer"; en los del UID es que no lleva nada
    return a ? { piece, status: 'ok', artifact: a, main, ...evaluate(a, char) } : { piece, status: b && !b.manual ? 'empty' : 'unknown', artifact: null, main, score: null, tier: '?', mainOk: null };
  });
  // Vale cualquier set de la build, salvo el de apoyo que ya lleva otro del equipo
  const usable = [set, ...build.sets.filter((s) => s !== set && [undefined, id].includes(taken[support(s.name)]))];
  const states = b ? usable.map((s) => ({ name: s.name, ...setState(s.name, b) })) : [];
  const setInfo = states.find((s) => s.ok) ?? { ...(states[0] ?? { name: set.name, parts: [] }), ok: states.some((s) => s.ok === null) || !b ? null : false };
  const erNow = b?.stats?.er || null, need = build.er;
  const er = { now: erNow, min: need?.min ?? null, max: need?.max ?? null, note: need?.note ?? null, ok: erNow && need ? erNow >= need.min : null };
  const w = b?.weapon ?? null, rank = w ? build.weapons.findIndex((x) => x.name === w.name) : -1;
  const weapon = { name: w?.name ?? null, level: w?.level || null, refine: w?.refine ?? null, ok: w ? rank >= 0 : null, rank: rank < 0 ? null : rank + 1, best: build.weapons[0].name, options: build.weapons };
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
  const { members } = team, { picks, taken } = assign(members, guides, builds);
  const people = picks.map((p) => reviewMember(p, builds[p.id], guides, taken));
  const priorities = [], missing = [];
  for (const m of people) {
    const b = builds[m.id], boost = isMainDps(m.id) ? 10 : 0; // lo del DPS principal, antes
    const add = (impact, text) => priorities.push({ charId: m.id, impact: impact + boost, text });
    const unread = m.pieces.filter((x) => x.status === 'unknown').map((x) => x.piece);
    const lacks = [
      unread.length === 5 ? 'artefactos' : unread.length > 0 && `artefactos (${unread.join(', ')})`,
      b?.artifacts.some((a) => !a.set) && 'el set de alguna pieza',
      !m.weapon.name && 'arma', !m.level.now && 'nivel', m.er.min && !m.er.now && 'Recarga de Energía'
    ].filter(Boolean);
    if (lacks.length) missing.push({ charId: m.id, text: `${m.name}: ${lacks.join(', ')}`, gear: unread.length > 0 });
    for (const x of m.pieces) {
      if (x.status === 'empty') add(100, `Ponle ${x.piece} a ${m.name}: no lleva ninguna pieza en ese hueco.`);
      else if (x.mainOk === false) add(90, `Cambia ${x.piece} de ${m.name}: lleva ${x.artifact.mainStat} y necesita ${x.main.join(' o ')}.`);
      else if (x.tier === 'C') add(50, `Busca otra pieza de ${x.piece} para ${m.name}: sus substats le aportan poco (nota ${x.score} de 100).`);
    }
    if (m.er.ok === false) add(60 + Math.min(20, m.er.min - m.er.now), `Sube la Recarga de Energía de ${m.name}: tiene ${m.er.now}% y necesita al menos ${m.er.min}%.`);
    if (m.setInfo.ok === false) add(65, `Completa ${m.set.name} en ${m.name}${m.setInfo.parts.length ? ` (lleva ${m.setInfo.parts.map((s) => `${s.have} de ${s.need}`).join(' y ')})` : ''}.`);
    if (m.level.up) add(Math.max({ alto: 55, medio: 30, bajo: 10 }[m.level.worth], m.level.now < 70 ? 45 : 0), `Sube a ${m.name} de nivel ${m.level.now} a ${m.level.goal}. ${m.level.why}`);
    if (m.weapon.ok === false) add(25, `${m.weapon.name} no está entre las armas recomendadas de ${m.name} para este equipo. Prueba ${m.weapon.options.slice(0, 3).map((w) => w.name).join(', ')}.`);
  }
  for (const s of NO_STACK) {
    const who = members.filter((id) => (setCounts(builds[id] ?? { artifacts: [] })[s] ?? 0) >= 4);
    if (who.length > 1) priorities.push({ charId: who.find((id) => id !== taken[s]), impact: 70, text: `${list(who)} llevan 4 ${s} y el efecto no se suma: cambia el de uno de los dos.` });
  }
  priorities.sort((a, b) => b.impact - a.impact);

  const notes = [];
  if (!members.some(heals)) notes.push(members.some(shields) ? 'Según sus roles, nadie cura: dependes del escudo.' : 'Según sus roles, nadie cura ni pone escudo: tendrás que esquivar bien o cambiar a un apoyo.');
  if (!members.some(isMainDps)) notes.push('Según sus roles, no hay un DPS principal claro: el daño saldrá sobre todo desde fuera del campo.');
  if (members.includes('traveler')) notes.push('El Viajero cambia de elemento, así que no se cuenta en la resonancia: puede activar otra según el que lleve.');
  const scores = people.map((m) => m.score).filter((s) => s !== null);
  // Datos leídos frente a los que se pueden juzgar (sin recarga pedida o sin consejo de nivel no hay nada que leer)
  const sum = (test) => people.reduce((a, m) => a + Object.entries(SCORE_PARTS).reduce((x, [k, [, w]]) => x + (test(m, k) ? w : 0), 0), 0);
  const usable = (m, k) => (k === 'er' ? m.er.min !== null : k === 'level' ? m.level.goal !== null : true);
  const match = TEAMS.find((t) => t.id === teamId(members)) ?? null;
  return {
    members: people, score: scores.length ? Math.round(avg(scores)) : null, scored: scores.length,
    coverage: Math.round((100 * sum((m, k) => m.parts[k] !== null)) / sum(usable)),
    resonances: resonances(members), notes, priorities, missing, match,
    rotation: match?.rotation ?? estimateRotation(members), estimated: !match?.rotation
  };
}

export const weaponStars = (n) => WEAPONS.find((w) => w.name === n)?.rarity ?? null;
