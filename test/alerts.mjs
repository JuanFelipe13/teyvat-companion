import assert from 'node:assert/strict';
import { charMap, CHARACTERS, evaluate, PIECES } from '../src/logic.js';
import { allAlerts } from '../src/alerts.js';

const id = 'kamisatoayaka', g = charMap[id].guide;
const MAIN = { Flor: 'Vida plana', Pluma: 'ATQ plano', Reloj: 'ATQ%', 'Cáliz': 'Bono Daño Cryo', Corona: 'Daño CRIT' };
const SUBS = [['Daño CRIT', 21.8], ['Prob. CRIT', 7], ['ATQ%', 9.9], ['Recarga de Energía', 11], ['Maestría Elemental', 40]];
const art = (piece, patch = {}) => ({ piece, set: g.sets[0], level: 20, mainStat: MAIN[piece], substats: SUBS.filter(([n]) => n !== MAIN[piece]).slice(0, 4).map(([name, value]) => ({ name, value })), ...patch });
const perfect = () => ({ level: 90, asc: 6, cons: 0, talents: [10, 9, 10], stats: { er: 130, cr: 60, cd: 200 }, weapon: { name: g.weapons[0], level: 90, refine: 1 }, artifacts: PIECES.map((p) => art(p)) });
const guides = { [id]: { level: { goal: 90, worth: 'alto', why: 'Escala.' }, builds: [] } };
const run = (b, more = {}) => allAlerts({ builds: { [id]: b }, ownedIds: [id], guides, ...more });
const kinds = (b, more) => run(b, more).map((a) => a.kind).sort();
const change = (piece, patch) => { const b = perfect(); b.artifacts = b.artifacts.map((a) => (a.piece === piece ? { ...a, ...patch } : a)); return b; };

// Personaje perfecto: nada que decir, también sin builds.json
assert.deepEqual(run(perfect()), []);
assert.deepEqual(run(perfect(), { guides: undefined }), []);

// Lo desconocido no es un problema
const manual = { ...perfect(), manual: true, level: 0, cons: null, talents: [], stats: {}, weapon: { name: g.weapons[0], level: 0, refine: null } };
manual.artifacts = manual.artifacts.map((a) => ({ ...a, level: null }));
assert.deepEqual(run(manual), []);
assert.deepEqual(kinds({ ...perfect(), weapon: { name: 'Arma', level: 90 } }), []);
assert.deepEqual(kinds(change('Reloj', { mainStat: '' })), []);
assert.deepEqual(kinds(change('Flor', { level: null, substats: [{ name: 'DEF%', value: 6 }] })), []);
// Una pieza corregida a mano deja anticuadas la recarga y el CRIT de la ficha
assert.deepEqual(kinds({ ...change('Flor', { level: null }), stats: { er: 100, cr: 10, cd: 300 } }), []);

// Cada problema, una sola alerta
assert.deepEqual(kinds(change('Reloj', { mainStat: 'DEF%', level: 0 })), ['stat-principal']);
assert.deepEqual(kinds(change('Flor', { substats: [{ name: 'DEF%', value: 7 }, { name: 'DEF plana', value: 23 }, { name: 'Vida%', value: 5 }, { name: 'Maestría Elemental', value: 23 }] })), ['pieza-floja']);
assert.deepEqual(kinds(change('Flor', { level: 8 })), ['pieza-sin-subir']);
assert.deepEqual(kinds(change('Flor', { set: null })), ['set-desconocido']);
const mixed = perfect(); mixed.artifacts.forEach((a, i) => { if (i > 1) a.set = 'Corazón del Guerrero'; });
assert.deepEqual(kinds(mixed), ['set-incompleto']);
assert.deepEqual(kinds({ ...perfect(), weapon: { name: 'Hoja Desafilada', level: 1 } }), ['arma']);
assert.deepEqual(kinds({ ...perfect(), weapon: { name: g.weapons[0], level: 60 } }), ['nivel-arma']);
assert.deepEqual(kinds({ ...manual, weapon: null }), ['arma-sin-indicar']);
assert.deepEqual(kinds({ ...perfect(), stats: { er: 100, cr: 60, cd: 200 } }), ['recarga']);
assert.deepEqual(kinds({ ...perfect(), stats: { er: 130, cr: 90, cd: 80 } }), ['crit']);
assert.deepEqual(kinds({ ...perfect(), level: 80 }), ['nivel']);
assert.deepEqual(kinds({ ...perfect(), talents: [1, 1, 1] }), ['talentos']);
assert.deepEqual(kinds({ ...perfect(), asc: 4, talents: [6, 1, 6] }), []); // no se pide más de lo que deja la ascensión
const four = { ...perfect(), artifacts: perfect().artifacts.slice(1) };
assert.deepEqual(run(four).map((a) => [a.kind, a.severity]), [['falta-pieza', 'grave']]);
assert.deepEqual(run({ ...manual, artifacts: manual.artifacts.slice(1) }).map((a) => [a.kind, a.severity]), [['falta-pieza', 'aviso']]);

// Las builds por equipo amplían lo que se da por bueno
const alt = { name: 'Alt', sets: [{ name: '2 Corazón del Guerrero + 2 Nómada del Invierno' }], weapons: [{ name: 'Hoja Desafilada' }], main: { ...g.main, Reloj: ['DEF%'] }, subs: g.subs, er: null, talents: g.talents };
const more = { guides: { [id]: { level: guides[id].level, builds: [alt] } } };
assert.deepEqual(kinds(mixed, more), []);
assert.deepEqual(kinds(change('Reloj', { mainStat: 'DEF%' }), more), []);
assert.deepEqual(kinds({ ...perfect(), weapon: { name: 'Hoja Desafilada', level: 90 }, stats: { er: 100, cr: 60, cd: 200 } }, more), []);

// Una pieza de Ayaka en manos de quien no la aprovecha: un único cambio, y aparece una vez
const junk = change('Corona', { substats: [{ name: 'DEF%', value: 7 }, { name: 'DEF plana', value: 23 }, { name: 'Vida%', value: 5 }, { name: 'Vida plana', value: 290 }] });
const good = art('Corona'), other = CHARACTERS.find((c) => c.guide && evaluate(good, c).score < 30).id;
const holder = { manual: true, level: 0, talents: [], stats: {}, weapon: null, artifacts: [{ ...good, level: null }] };
const swapped = allAlerts({ builds: { [id]: junk, [other]: holder }, ownedIds: [id, other], guides });
assert.equal(swapped.filter((a) => a.detail.includes(`${charMap[id].name} la aprovecharía`)).length, 1);
assert.equal(new Set(swapped.map((a) => a.id)).size, swapped.length);

// Sin datos: un aviso agrupado; los equipos propios van primero; lo que no tienes no cuenta
assert.deepEqual(allAlerts({}).map((a) => a.kind), ['sin-datos']);
assert.deepEqual(allAlerts({ ownedIds: [id, 'xingqiu'] }).map((a) => a.kind), ['sin-datos']);
assert.deepEqual(kinds(perfect(), { ownedIds: [id, 'xingqiu', 'albedo'] }), ['faltan-datos']);
assert.deepEqual(allAlerts({ builds: { [id]: four }, ownedIds: ['xingqiu'] }).map((a) => a.kind), ['sin-datos']);
const sorted = allAlerts({ builds: { xingqiu: { ...four, weapon: null }, [id]: { ...perfect(), level: 80 } }, ownedIds: ['xingqiu', id], guides, teams: [{ id: 1, name: 'Hielo', members: [id] }] });
assert.equal(sorted[0].charId, id);
assert.equal(sorted[0].team, 'Hielo');

// Un roster completo se revisa rápido
const all = Object.fromEntries(CHARACTERS.map((c) => [c.id, junk])), t = performance.now();
allAlerts({ builds: all, ownedIds: Object.keys(all), guides });
const ms = Math.round(performance.now() - t);
assert(ms < 1500, `${ms} ms`);
console.log(`Alertas: todo correcto (${CHARACTERS.length} personajes en ${ms} ms)`);
