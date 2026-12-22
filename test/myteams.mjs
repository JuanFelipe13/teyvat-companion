import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { addTeam, NO_STACK, pickBuild, resonances, reviewTeam } from '../src/myteams.js';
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

// Quien ya lleva el set puesto se lo queda aunque tenga alternativas
const art = (piece, mainStat, set) => ({ piece, set, mainStat, level: 20, mainValue: null, substats: [{ name: EM, value: 60 }, { name: ER, value: 12 }, { name: 'ATQ plano', value: 19 }, { name: 'DEF plana', value: 20 }] });
const five = (set, reloj = ER) => [art('Flor', 'Vida plana', set), art('Pluma', 'ATQ plano', set), art('Reloj', reloj, set), art('Cáliz', EM, set), art('Corona', EM, set)];
const build = (patch) => ({ level: 90, cons: 0, talents: [], stats: { er: 170 }, weapon: { name: 'Espada del Alba', level: 90, refine: 1 }, artifacts: five(VV), ...patch });
const swapped = { ...guides, kazuha: { ...guides.kazuha, builds: [mk('General', [`4 ${VV}`, '4 Instructor'])] } };
assert.equal(reviewTeam({ members: two }, { guides: swapped, builds: { sucrose: build() } }).members[0].set.name, '4 Instructor');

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
assert(bad.priorities[0].text.includes('Reloj') && ['Recarga', 'nivel 80 a 90', 'no se suma'].every((t) => bad.priorities.some((p) => p.text.includes(t))));
assert(bad.members[0].score < k.score && bad.members[1].level.up === false && bad.members[1].level.text.includes('no compensa'));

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
