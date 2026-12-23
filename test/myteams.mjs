import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import stats from '../src/stats.json' with { type: 'json' };
import { FOUR, TWO, setAbout, weaponAbout } from '../src/effects.js';
import * as L from '../src/logic.js';
import { charWith, wornPlan, addTeam, NO_STACK, pickBuild, resonances, reviewTeam } from '../src/myteams.js';
import { estimateRotation, isMainDps } from '../src/rotation.js';

for (const s of NO_STACK) assert(L.SETS.some((x) => x.es === s), s);

// Datos de muestra, no recomendaciones reales
const VV = 'Sombra Verde Esmeralda', NO = 'Ritual Antiguo de la Nobleza', EM = 'Maestría Elemental', ER = 'Recarga de Energía';
const mk = (name, sets, fits = {}, extra = {}) => ({
  name, when: 'x', fits: { with: [], elements: [], reaction: null, ...fits }, sets: sets.map((s) => ({ name: s, why: 'x' })), weapons: [{ name: 'Espada del Alba', why: 'x' }],
  main: { Reloj: [ER], Cáliz: [EM], Corona: [EM] }, subs: [EM, ER], er: { min: 160, max: 200, note: 'x' }, talents: 'x', ...extra
});
const level = (goal, worth) => ({ goal, worth, why: 'Porque sí.' });
const guides = {
  kazuha: { level: level(90, 'alto'), builds: [mk('General', [`4 ${VV}`]), mk('Con Pyro', [`4 ${VV}`], { elements: ['Pyro'] }), mk('Con Hu Tao', [`4 ${NO}`, `4 ${VV}`], { with: ['hutao'] })] },
  sucrose: { level: level(70, 'bajo'), builds: [mk('General', [`4 ${VV}`, '4 Instructor'])] },
  bennett: { level: level(80, 'medio'), builds: [mk('General', [`4 ${NO}`])] }
};
// with pesa más que elements; sin encaje, la general
assert.equal(pickBuild('kazuha', ['kazuha', 'hutao', 'bennett', 'xingqiu'], guides).build.name, 'Con Hu Tao');
const pyro = pickBuild('kazuha', ['kazuha', 'diluc', 'xingqiu', 'diona'], guides);
assert(pyro.build.name === 'Con Pyro' && pyro.why.includes('Pyro'));
assert.equal(pickBuild('kazuha', ['kazuha', 'neuvillette', 'fischl', 'diona'], guides).build.name, 'General');
// Bennett no tiene alternativa a Nobleza: la cede Kazuha
const swap = pickBuild('kazuha', ['kazuha', 'hutao', 'bennett', 'xingqiu'], guides);
assert(swap.set.name === `4 ${VV}` && swap.swap.includes('Bennett'));
const two = ['kazuha', 'sucrose', 'fischl', 'xingqiu'];
assert.equal(pickBuild('sucrose', two, guides).set.name, '4 Instructor');

// Con un DPS principal en el equipo, un apoyo no juega "en campo" aunque esa build nombre a un compañero
const field = { bennett: { level: level(80, 'medio'), builds: [mk('Apoyo', [`4 ${NO}`]), mk('En campo', [`4 ${NO}`], { with: ['xingqiu'] })] } };
assert.equal(pickBuild('bennett', ['hutao', 'bennett', 'xingqiu', 'kazuha'], field).build.name, 'Apoyo');
assert.equal(pickBuild('bennett', ['sucrose', 'bennett', 'xingqiu', 'kazuha'], field).build.name, 'En campo');

// El DPS del equipo manda: en un equipo Hexerei Venti pega y Durin apoya; con Lohen, Durin sí va de daño
const real = JSON.parse(readFileSync(new URL('../src/builds.json', import.meta.url)));
const roles = (members) => { const r = reviewTeam({ members }, { guides: real }); return [r.lead, r.rotation.at(-1).member, Object.fromEntries(r.members.map((m) => [m.id, m.build.name]))]; };
const [dps, last, hex] = roles(['durin', 'vodyanitsa', 'nicole', 'venti']);
assert(dps === 'venti' && last === 'venti' && hex.venti === 'DPS Anemo en campo' && hex.durin === 'Apoyo (forma blanca)' && hex.nicole === 'Apoyo Hexerei' && hex.vodyanitsa === 'Apoyo que baja resistencias', JSON.stringify(hex));
assert(resonances(['durin', 'vodyanitsa', 'nicole', 'venti']).some((r) => r.name === 'Hexerei'));
const lohen = roles(['lohen', 'durin', 'nicole', 'citlali']);
assert(lohen[0] === 'lohen' && lohen[2].durin === 'Daño (forma oscura)');
assert.equal(roles(['sandrone', 'yaemiko', 'odette', 'alyosha'])[2].yaemiko, 'Superconductor Estelar');
assert.equal(roles(['nilou', 'nahida', 'sangonomiyakokomi', 'xingqiu'])[2].sangonomiyakokomi, 'DPS de Florecimiento');

// Quien ya lleva el set puesto se lo queda aunque tenga alternativas
const art = (piece, mainStat, set) => ({ piece, set, mainStat, level: 20, mainValue: null, substats: [{ name: EM, value: 60 }, { name: ER, value: 12 }, { name: 'ATQ plano', value: 19 }, { name: 'DEF plana', value: 20 }] });
const five = (set, reloj = ER) => [art('Flor', 'Vida plana', set), art('Pluma', 'ATQ plano', set), art('Reloj', reloj, set), art('Cáliz', EM, set), art('Corona', EM, set)];
const build = (patch) => ({ level: 90, cons: 0, talents: [], stats: { er: 170 }, weapon: { name: 'Espada del Alba', level: 90, refine: 1 }, artifacts: five(VV), ...patch });
const swapped = { ...guides, kazuha: { ...guides.kazuha, builds: [mk('General', [`4 ${VV}`, '4 Instructor'])] } };
assert.equal(reviewTeam({ members: two }, { guides: swapped, builds: { sucrose: build() } }).members[0].set.name, '4 Instructor');

// Con Varka y Citlalí, Odette va de Torbellino Estelar, y un arma de cualquiera de sus builds vale
const team = { members: ['varka', 'odette', 'citlali', 'venti'] }, armed = (n) => reviewTeam(team, { guides: real, builds: { odette: build({ weapon: { name: n, level: 90, refine: 1 } }) } });
assert(armed('Expiadora').members[1].build.name === 'Torbellino Estelar');
for (const w of new Set(real.odette.builds.flatMap((b) => b.weapons.map((x) => x.name)))) assert(!armed(w).priorities.some((p) => p.text.includes('arma')), w);
assert(armed('Espada del Alba').priorities.some((p) => p.text.includes('Otra arma')));

// Entre builds válidas gana la que ya lleva montada; sin equipo leído o si no es válida aquí, manda el equipo
const five5 = (set, mains) => ['Vida plana', 'ATQ plano', ...mains].map((m, i) => art(L.PIECES[i], m, set));
const as = (id, members, weapon, set, mains) => reviewTeam({ members }, { guides: real, builds: { [id]: build({ weapon: { name: weapon, level: 90, refine: 1 }, artifacts: five5(set, mains) }) } }).members.find((m) => m.id === id);
const CRIT = ['ATQ%', 'Bono Daño Anemo', 'Prob. CRIT'], withVarka = ['varka', 'odette', 'citlali', 'venti'];
const crit = as('venti', withVarka, 'Albores de la Historia', VV, CRIT);
assert(crit.build.name === 'Apoyo de CRIT' && crit.pieces.every((p) => p.mainOk !== false), crit.build.name);
assert.equal(as('venti', withVarka, 'Elegía del Fin', VV, [EM, EM, EM]).build.name, 'Apoyo de Maestría');
assert.equal(reviewTeam({ members: withVarka }, { guides: real }).members[3].build.name, 'Apoyo de Maestría');
assert.equal(as('venti', ['durin', 'vodyanitsa', 'nicole', 'venti'], 'Elegía del Fin', VV, [EM, EM, EM]).build.name, 'DPS Anemo en campo');
assert.equal(as('durin', ['durin', 'vodyanitsa', 'nicole', 'venti'], 'Athame Artis', 'Emblema del Destino', ['ATQ%', 'Bono Daño Pyro', 'Prob. CRIT']).build.name, 'Apoyo (forma blanca)');
assert.equal(as('nicole', ['durin', 'vodyanitsa', 'nicole', 'venti'], 'Vigía de las Estrellas', 'Pergamino del Héroe de la Ciudad de las Cenizas', [ER, 'ATQ%', 'ATQ%']).build.name === 'Apoyo de DPS que no es Hexerei', false);
assert.equal(as('kuki', ['kuki', 'nahida', 'xingqiu', 'yelan'], 'Espada del Alba', 'Perla Oceánica', ['Vida%', 'Vida%', 'Bono Curación']).build.name, 'Sobreflorecimiento');
const needsDendro = (b) => /florecimiento|crepitar|aceleraci|propagaci|quemadura/i.test(b.name) && !/sobrecarga/i.test(b.name);
// Sin Dendro nadie sale con una build de Florecimiento, Aceleración o Crepitar
for (const t of L.TEAMS.filter((x) => !x.members.some((m) => m === 'traveler' || L.charMap[m].element === 'Dendro'))) for (const m of reviewTeam(t, { guides: real }).members)
  assert(!needsDendro(m.build) || real[m.id].builds.every(needsDendro), `${t.id}: ${m.id} ${m.build.name}`);
// La página se abre con la build que ya lleva, si se nota
const ventiOn = (weapon, mains) => ({ weapon: { name: weapon }, artifacts: five5(VV, mains) }), at = (b) => real.venti.builds[wornPlan(real.venti.builds, b)].name;
assert.equal(at(ventiOn('Albores de la Historia', CRIT)), 'Apoyo de CRIT'); assert.equal(at(null), real.venti.builds[0].name);

// Explicación de la nota: caso concreto y, con todas las builds, que lo aconsejado mejore la nota y no se contradiga
const why = (id, plan, a) => L.explain(a, charWith(id, real[id].builds[plan]));
const flor = (names) => ({ piece: 'Flor', mainStat: 'Vida plana', set: null, substats: names.map((name) => ({ name, value: L.ROLL[name] * 0.9 })) });
const c1 = why('venti', 1, flor(['DEF%', 'DEF plana', 'ATQ plano', 'Vida%']));
assert.equal(c1.tier, 'C'); assert.match(c1.reason, /^4 de sus 4/); assert.match(c1.advice[0], /en lugar de/); assert(c1.after.tier !== 'C');
let seed = 0;
for (const [id, g] of Object.entries(real)) g.builds.forEach((b, i) => {
  for (const piece of L.PIECES) for (const mainStat of L.MAIN_STATS[piece]) {
    const pool = L.SUB_STATS.filter((s) => s !== mainStat), names = [0, 1, 2, 3].map((j) => pool[(seed * 7 + j * (1 + 2 * (seed % 4))) % pool.length]); seed++;
    const a = { ...flor([...new Set(names)]), piece, mainStat }, e = why(id, i, a), said = e.advice.join(' ');
    assert(!/undefined|NaN/.test(said + e.reason), id);
    if (e.after) assert(e.after.score > e.score, `${id} ${b.name}`);
    if (!e.mainOk) assert(/como stat principal/.test(said) && (e.after?.mainOk || e.subs.some((s) => b.main[piece].includes(s.name))), `${id} ${b.name} ${piece} ${mainStat}`);
    if (e.tier === 'C') assert(e.advice.length, `${id} ${b.name}: C sin explicar`);
    for (const s of e.subs) if (s.worth >= 2 && said.includes(`en lugar de ${s.name}.`)) assert(s.name === (b.main[piece] ?? [])[0], `${id}: quita ${s.name}`);
  }
});

// Todo bien: nota alta y sin pegas; sin datos: sin nota y sin castigo
const good = reviewTeam({ members: two }, { guides, builds: { kazuha: build() } }), k = good.members[0];
assert(k.setInfo.ok && k.er.ok && k.weapon.rank === 1 && k.level.up === false && k.score >= 70 && good.score === k.score && good.scored === 1, JSON.stringify(k.parts));
assert(!good.priorities.length && good.missing.some((x) => x.charId === 'sucrose') && good.coverage < 50);
const blank = reviewTeam({ members: two }, { guides });
assert(blank.score === null && !blank.priorities.length && blank.missing.length === 4 && blank.coverage === 0);
// Capturas a medias: lo que falta no se da por malo; en el UID un hueco es un hueco vacío
const half = { manual: true, level: 0, stats: {}, weapon: null, artifacts: five(VV).slice(0, 2) };
const h = reviewTeam({ members: two }, { guides, builds: { kazuha: half } });
assert(h.members[0].setInfo.ok === null && h.members[0].er.ok === null && h.members[0].level.now === null && !h.priorities.length);
const gap = reviewTeam({ members: two }, { guides, builds: { kazuha: build({ artifacts: five(VV).slice(1) }) } });
assert(gap.priorities[0].text.includes('Flor') && gap.members[0].setInfo.ok);
// Fallos: principal mala, recarga baja, nivel y mismo set repetido
const bad = reviewTeam({ members: two }, { guides, builds: { kazuha: build({ level: 80, stats: { er: 110 }, artifacts: five(VV, 'DEF%') }), sucrose: build({ level: 70 }) } });
assert(bad.priorities[0].text.includes('Reloj') && ['Recarga', 'Nivel 80 → 90', 'no se suma'].every((t) => bad.priorities.some((p) => p.text.includes(t))));
assert(bad.members[0].score < k.score && bad.members[1].level.up === false && bad.members[1].level.text.includes('no compensa'));

// Cada set y arma que se recomienda explica qué hace, en corto
for (const [id, g] of Object.entries(real)) for (const b of g.builds) {
  for (const s of b.sets) { const t = setAbout(s.name); assert(t?.length <= 90 && (!s.name.includes(' + ') || s.name.split(' + ').every((p) => TWO[p.slice(2)] || stats.sets[p.slice(2)])), `${id}: ${s.name}`); }
  for (const w of b.weapons) assert(weaponAbout(w.name), `${id}: ${w.name}`);
}
for (const s of Object.keys(FOUR)) assert(L.SETS.some((x) => x.es === s), s);

// Resonancias, Viajero y equipo publicado
assert.deepEqual(resonances(['bennett', 'xiangling', 'xingqiu', 'yelan']).map((r) => r.name), ['Resonancia Pyro', 'Resonancia Hydro']);
assert.equal(resonances(['bennett', 'xingqiu', 'fischl', 'kazuha'])[0].name, 'Cuatro elementos distintos');
assert.deepEqual(resonances(['traveler', 'xingqiu', 'fischl', 'kazuha']), []);
const pub = L.TEAMS.find((t) => t.rotation && t.dps);
const seen = reviewTeam({ members: [...pub.members].reverse() }, {});
assert(seen.match === pub && !seen.estimated && seen.rotation === pub.rotation);

// Guardar: sin duplicados aunque cambie el orden, y solo equipos de 4 distintos
const saved = addTeam([], two);
assert(saved.length === 1 && saved[0].name && addTeam(saved, [...two].reverse()) === saved && addTeam(saved, two.slice(1)) === saved && addTeam(saved, ['x', ...two.slice(1)]) === saved);

// Todos los equipos publicados se pueden analizar, también sin builds detalladas
let same = 0, told = 0;
for (const t of L.TEAMS) {
  const r = reviewTeam(t, { guides }), steps = estimateRotation(t.members);
  assert(r.members.every((m) => m.set && m.build && m.why), t.id);
  const sets = r.members.map((m) => m.set.name).filter((s) => NO_STACK.includes(s.slice(2)));
  assert(new Set(sets).size === sets.length || r.members.some((m) => m.swap?.includes('no tenemos')), `${t.id}: set repetido`);
  assert(steps.length === 4 && new Set(steps.map((s) => s.member)).size === 4 && steps.every((s) => s.action && s.note), t.id);
  if (t.members.some(isMainDps)) assert(isMainDps(steps[3].member), t.id);
  if (t.rotation) { told++; same += steps[3].member === t.rotation.at(-1).member; }
}
assert(same / told > 0.85, `coincidencia ${same}/${told}`);
console.log(`Mis Teams: correcto. El último de la rotación orientativa coincide en ${same} de ${told} publicadas.`);
