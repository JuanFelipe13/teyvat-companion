// Totales: contra valores conocidos del juego, y que cambien al cambiar algo
import assert from 'node:assert/strict';
import { editBuild, PIECES, withPiece } from '../src/logic.js';
import { totals } from '../src/totals.js';
const near = (a, b, d = 1) => assert(Math.abs(a - b) <= d, `${a} no es ${b}`);
const none = { manual: true, level: 90, cons: null, talents: [], stats: {}, weapon: null, artifacts: [] };
// Shogun Raiden a 90 sin nada: 12907 de Vida, 337 de ATQ, 789 de DEF y 132 % de recarga
const bare = totals('raiden', none).stats;
near(bare.hp, 12907); near(bare.atk, 337); near(bare.def, 789); near(bare.er, 132, 0.1); near(bare.cr, 5, 0); near(bare.cd, 50, 0);
// Reflejo de las Tinieblas a 90: 674 de ATQ base y 44,1 % de Daño CRIT
const armed = totals('kamisatoayaka', { ...none, weapon: { name: 'Reflejo de las Tinieblas', level: 90 } }).stats;
near(armed.atk, 342 + 674); near(armed.cd, 50 + 38.4 + 44.1, 0.2);
// Artefactos: planas aparte, porcentajes sobre la base, y bono de 2 piezas
const EM = 'Emblema del Destino', flower = { piece: 'Flor', set: EM, mainStat: 'Vida plana', level: null, mainValue: null, substats: [{ name: 'Vida%', value: 10 }, { name: 'Prob. CRIT', value: '7' }] };
const sands = { piece: 'Reloj', set: EM, mainStat: 'Recarga de Energía', level: null, mainValue: null, substats: [{ name: 'ATQ plano', value: 33 }] };
const two = totals('raiden', { ...none, artifacts: [flower, sands] });
near(two.stats.hp, 12907 * 1.1 + 4780, 2); near(two.stats.er, 132 + 51.8 + 20, 0.1); near(two.stats.cr, 12, 0.01); near(two.stats.atk, 337 + 33);
assert(!two.sure && two.missing.some((m) => /Pluma/.test(m)));
near(totals('raiden', { ...none, artifacts: [{ ...flower, level: 0, substats: [] }] }).stats.hp, 12907 + 717, 2);

// El fallo: al cambiar algo leído del UID, el total se quedaba igual
const arts = PIECES.map((piece) => ({ piece, set: null, level: 20, mainStat: { Flor: 'Vida plana', Pluma: 'ATQ plano', Reloj: 'ATQ%', Cáliz: 'ATQ%', Corona: 'Prob. CRIT' }[piece], mainValue: null, substats: [] }));
const read = { level: 90, asc: 6, cons: 0, talents: [], weapon: { name: 'Luz del Segador', level: 90, asc: 6, refine: 1 }, artifacts: arts, stats: { hp: 17687, atk: 2000, def: 789, em: 0, cr: 36.1, cd: 50, er: 187.1 } };
assert.deepEqual(totals('raiden', read).stats, read.stats, 'recién leído: tal cual');
const crown = { piece: 'Corona', set: null, mainStat: 'Daño CRIT', substats: [{ name: 'Prob. CRIT', value: 10 }] };
let b = withPiece({ raiden: read }, 'raiden', crown);
near(totals('raiden', b.raiden).stats.cr, 36.1 - 31.1 + 10, 0.1); near(totals('raiden', b.raiden).stats.cd, 112.2, 0.1); near(totals('raiden', b.raiden).stats.atk, 2000);
b = editBuild(b, 'raiden', { weapon: { ...read.weapon, level: 80 } });
assert(totals('raiden', b.raiden).stats.atk < 2000 && totals('raiden', b.raiden).stats.er < 187);
b = withPiece(editBuild(b, 'raiden', { weapon: read.weapon }), 'raiden', arts[4]);
assert.deepEqual(totals('raiden', b.raiden).stats, read.stats, 'al deshacer vuelve al original');
assert.equal(totals('raiden', null), null);
for (const l of [1, 20, 80, 90, 95, 100]) assert(totals('raiden', { ...none, level: l }).stats.hp > 0);
console.log('Totales: todo correcto');
