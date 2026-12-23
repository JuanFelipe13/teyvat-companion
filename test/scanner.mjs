// Lector de artefactos: errores reales del OCR y casos normales, en español e inglés
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';

const at = (y, text, x = 100, h = 26) => ({ text, x, y, w: 300, h });
const rows = (texts) => texts.map((t, i) => at(100 + i * 40, t));
const read = (...texts) => L.parseArtifact(rows(texts.flat()));
const TOP = ['Tiara de Logos', 'Daño CRIT', '62.2%', '+20'], SET = 'Sombra Verde Esmeralda: (4)';
const SUBS = ['Prob. CRIT+10.5%', 'ATQ+33', 'Maestría Elemental+40', 'Recarga de Energía+5.8%'];
const good = { piece: 'Corona', mainStat: 'Daño CRIT', set: 'Sombra Verde Esmeralda', warnings: [], substats: [
  { name: 'Prob. CRIT', value: 10.5 }, { name: 'ATQ plano', value: 33 }, { name: 'Maestría Elemental', value: 40 }, { name: 'Recarga de Energía', value: 5.8 }] };
const swap = (i, ...t) => [...SUBS.slice(0, i), ...t, ...SUBS.slice(i + 1)];
const same = (texts, why) => assert.deepEqual(read(texts), good, why);

// Set
same([...TOP, ...SUBS, SET], 'normal');
same([...TOP, ...SUBS, 'Sombra Verde', 'Esmeralda: (4)'], 'set en dos líneas');
same([...TOP, ...SUBS, 'Sornbra Verde Esrneralda; (4)'], 'rn por m');
same([...TOP, ...SUBS, '(4) Sombra Verde Esmeralda'], 'cuenta delante');
same(['Sombrero de la Cazadora Verde Esmeralda', ...TOP, ...SUBS], 'set fuera de pantalla: lo dice la pieza');
same(['Sombrero de la Cazadora', 'Verde Esmeralda', ...TOP, ...SUBS], 'pieza en dos líneas');
same(['Sombrero de la Cazadora Verde Esmeralda', ...TOP.slice(1), ...SUBS, SET], 'sin tipo de pieza: lo dice el nombre');
same([...TOP, ...SUBS, SET, 'ATQ +18%', 'Vida +20%'], 'los efectos del set no son substats');
assert.equal(read(TOP, SUBS).set, null);
assert(read(TOP, SUBS).warnings.includes('No pude leer el set.'));
assert.equal(read(TOP, SUBS, 'Corazón del Gue').set, null, 'a medias entre sets parecidos');
assert.equal(read('Corona del Domador de Truenos', TOP, SUBS, SET).set, null, 'pieza y set se contradicen');
for (const s of L.SETS) {
  for (const n of [s.es, s.en]) assert.equal(read(TOP, SUBS, `${n}: (2)`).set, s.es, n);
  for (const [slot, names] of Object.entries(s.pieces ?? {})) for (const n of names) {
    const a = read(n, '4,780', '+20', SUBS);
    assert.deepEqual([a.set, a.piece], [s.es, slot], n);
  }
}
assert(L.SETS.filter((s) => s.pieces).length >= 65);

// Substats
same([...TOP, ...swap(0, 'Prob. CRIT+10.S%'), SET], 'S por 5');
same([...TOP, ...swap(3, 'Recarga de Energía+5.B%'), SET], 'B por 8');
same([...TOP, ...swap(0, 'Prob. CRIT+IO.5%'), SET], 'IO por 10');
assert.equal(read(TOP, swap(0, 'Daño CRIT+7%'), SET).substats[0].value, 7);
same([...TOP, ...swap(0, 'Prob. CRIT', '+10.5%'), SET], 'valor en la línea siguiente');
same([...TOP, 'Prob. CRIT+10.5% ATQ+33', ...SUBS.slice(2), SET], 'dos en una línea');
same([...TOP, ...swap(2, 'Maestría Elemental t40'), SET], 't por +');
same([...TOP, ...swap(1, 'e ATQ+33'), SET], 'viñeta leída como letra');
same([...TOP, ...swap(2, 'Maestría Elemental+40 (sin activar)'), SET], 'sin activar');
const split = rows([...TOP, ...SUBS, SET]).flatMap((l) => (/\w\+\d/.test(l.text) ? [{ ...l, text: l.text.split('+')[0] }, { ...l, x: 480, y: l.y - 2, text: '+' + l.text.split('+')[1] }] : [l]));
assert.deepEqual(L.parseArtifact(split), good, 'nombre y valor en la misma fila');

// Valores imposibles: se corrige si solo hay una lectura cercana; si no, se conserva y se pide revisar
const odd = read(TOP, swap(0, 'Prob. CRIT+16.6%'), SET);
assert.equal(odd.substats[0].value, 16.6);
assert(odd.warnings.length === 1 && /^Revisa Prob\. CRIT/.test(odd.warnings[0]));
const far = read(TOP, swap(0, 'Prob. CRIT+70.5%'), SET); // fuera de rango: se arregla o se avisa, nunca se pierde
assert.equal(far.substats[0].value, 10.5); assert(far.warnings[0].startsWith('Leí '));
assert(read(TOP, swap(1, 'ATQ+933'), SET).warnings[0].startsWith('Revisa ATQ plano'));
const fixed = read(TOP, swap(3, 'Recarga de Energía+5.6%'), SET); // solo 5.8 es posible
assert.equal(fixed.substats[3].value, 5.8);
assert(fixed.warnings.length === 1 && fixed.warnings[0].startsWith('Leí '));
// Todas las tiradas reales valen, de 5★ y de 4★ (tablas del juego, no calculadas)
const ROLLS = [
  { 'Prob. CRIT': [2.72, 3.11, 3.5, 3.89], 'Daño CRIT': [5.44, 6.22, 6.99, 7.77], 'DEF plana': [16.2, 18.52, 20.83, 23.15], 'Recarga de Energía': [4.53, 5.18, 5.83, 6.48] },
  { 'Prob. CRIT': [2.18, 2.49, 2.8, 3.11], 'Daño CRIT': [4.35, 4.97, 5.6, 6.22], 'DEF plana': [12.96, 14.82, 16.67, 18.52], 'Recarga de Energía': [3.63, 4.14, 4.66, 5.18] }];
const LINE = { 'DEF plana': 'DEF' };
ROLLS.forEach((table, four) => {
  for (let n = 1; n <= 6 - four; n++) for (let k = 0; k < 4 ** n; k += n > 4 ? 7 : 1) {
    const subs = Object.entries(table).map(([name, r]) => {
      let v = 0; for (let i = 0, c = k; i < n; i++, c = c >> 2) v += r[c & 3];
      return { name, value: L.isPercent(name) ? +v.toFixed(1) : Math.round(v) };
    });
    const a = read(TOP, subs.map((s) => `${LINE[s.name] ?? s.name}+${L.isPercent(s.name) ? s.value.toFixed(1) + '%' : s.value}`), SET);
    assert.deepEqual(a.substats, subs); assert.deepEqual(a.warnings, [], JSON.stringify(subs));
  }
});

// Inglés
const en = read('Viridescent Venerer\'s Vessel', 'Goblet of Eonothem', 'Anemo DMG Bonus', '46.6%', '+20', 'CRIT Rate+3.9%', '10+4.7%', 'HP+1,016', 'Elemental Mastery+4O', 'Viridescent Venerer: (4)');
assert.deepEqual(en, { piece: 'Cáliz', mainStat: 'Bono Daño Anemo', set: 'Sombra Verde Esmeralda', warnings: [], substats: [
  { name: 'Prob. CRIT', value: 3.9 }, { name: 'Vida%', value: 4.7 }, { name: 'Vida plana', value: 1016 }, { name: 'Maestría Elemental', value: 40 }] });
assert.equal(L.equippedBy([at(0, 'Equlpado: Xiangllng')]), 'xiangling');
assert.equal(read('Vida 20000', 'ATQ 2100', 'Prob. CRIT 65.0%', 'Daño CRIT 180.0%'), null, 'panel del personaje');
console.log('Lector: todo correcto');

// Captura real del juego: el 6 inicial sale como "¿" y la franja de los atributos recomendados añade letras delante
const REAL = ['Libación.de tu Sañgre y', 'Cáliz de Eonothem', 'Maestría Elemental', '+20', 'Vida + 299', 'DEF +21', "'DañQCRIT + ¿.2%", 'SProb. CRIT + 15.296.', 'Testimoñió Escarlata: (4)', 'CRIT aumentará en un 16% y'];
const real = { piece: 'Cáliz', mainStat: 'Maestría Elemental', set: 'Testimonio Escarlata', warnings: [], substats: [{ name: 'Vida plana', value: 299 }, { name: 'DEF plana', value: 21 }, { name: 'Daño CRIT', value: 6.2 }, { name: 'Prob. CRIT', value: 15.2 }] };
assert.deepEqual(read(REAL), real);
assert.deepEqual(read(REAL.with(6, 'ISDañQCRIT + ().20/0').with(7, 'CYProb,CRIT+ 15.296. •')), real);
// Dos lecturas incompletas se completan entre sí
const half = L.mergeReads(read(REAL.toSpliced(6, 1)), read(REAL.toSpliced(4, 1)));
assert.deepEqual([half.substats.length, half.warnings], [4, []]);
assert.equal(L.mergeReads(null, null), null);
