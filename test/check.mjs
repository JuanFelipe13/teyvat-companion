import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { findGallery, isOwned } from '../src/gallery.js';
import { personalConfig } from '../src/personal.js';
import { parseRotation } from '../scripts/rotation.mjs';

// Guías: los personajes del juego tienen todos una, con nombres que existen, arma del tipo correcto y fuentes
for (const c of L.CHARACTERS) {
  const g = c.guide, id = c.id;
  assert(g, `sin guía: ${id}`);
  for (const s of g.sets) assert(L.SETS.some((x) => x.es === s), `${id}: set ${s}`);
  for (const w of g.weapons) assert(L.WEAPONS.some((x) => x.name === w && x.type === c.weapon), `${id}: arma ${w}`);
  for (const s of g.subs) assert(L.ROLL[s], `${id}: substat ${s}`);
  for (const [p, ms] of Object.entries(g.main)) for (const m of ms) assert(L.MAIN_STATS[p].includes(m), `${id}: ${p} ${m}`);
  assert(Object.values(g.ideal).every((v) => v > 0), `${id}: stats`);
  assert(g.sources.length && g.sources.every((u) => u.startsWith('https://')), `${id}: fuentes`);
}
// Equipos: 4 personajes distintos, fuente enlazada; el desglose real cuadra con el DPS publicado
for (const t of L.TEAMS) {
  assert.equal(new Set(t.members).size, 4, t.id);
  assert(t.members.every((m) => L.charMap[m]) && t.url.startsWith('https://'), t.id);
  assert(t.dps > 1000 && t.gear?.length === 4 && t.gear.every((g) => g.w), `${t.id}: ${t.dps}`);
  for (const s of t.rotation ?? []) assert(t.members.includes(s.member) && s.action && (s.note || !t.explained), `${t.id}: ${s.member}`);
  if (t.split) assert(Math.abs(t.split.dps.reduce((a, b) => a + b) / t.dps - 1) < 0.06, `${t.id}: desglose`);
}
const own = ['raiden', 'xiangling', 'bennett', 'xingqiu', 'nahida'];
// Kachina: nadie ha publicado aún un DPS
assert.deepEqual(L.CHARACTERS.filter((c) => !L.TEAMS.some((t) => t.members.includes(c.id))).map((c) => c.id), ['kachina']);
assert.equal(new Set(L.TEAMS.map((t) => [...t.members].sort().join())).size, L.TEAMS.length, 'equipos repetidos');
assert(L.TEAMS.every((t) => !t.gear || t.gear.every((g, i) => g.c <= 2 || L.charMap[t.members[i]].rarity === 4 || t.members[i] === 'traveler')));
const fresh = L.recommendTeams(['vesna', 'odette', 'vodyanitsa', 'anastasya', 'danica', 'alyosha']);
assert(fresh.full.some((t) => t.src && t.members.includes('vesna')));
const rec = L.recommendTeams(own);
assert(rec.full.length && rec.full.every((t) => t.members.every((m) => own.includes(m))));
assert(rec.near.every((t) => t.members.filter((m) => !own.includes(m)).join() === t.missing.join()));
const od = L.recommendTeams(['odette', ...own], 'odette');
assert(od.far.length && od.far.every((t) => t.members.includes('odette') && t.missing.length > 1 && !t.missing.includes('odette')) && !L.recommendTeams(own).far.length);
assert(L.recommendTeams(own, 'nahida').full.every((t) => t.members.includes('nahida')));

// Rotaciones de gcsim: segunda vuelta del bucle; lo que no se entiende da null
const rot = `active nahida;\nnahida skill;\nfor let i=0; i<4; i=i+1 {\n if i != 0 { nahida attack, charge; } else { kuki burst; }\n kuki skill[hold=1], dash, attack:2; # nota\n yelan burst;\n wait(2);\n}`;
assert.deepEqual(parseRotation(rot, ['nahida', 'kukishinobu', 'yelan', 'furina']), [[0, 'N1C'], [1, 'E (mantener), esquivar, N2'], [2, 'Q']]);
assert.equal(parseRotation(rot.replace('i != 0', '.kuki.energy > 3'), ['nahida', 'kukishinobu', 'yelan', 'furina']), null);

// Galería de personajes: texto devuelto por el OCR de Windows en una captura real
const gal = [["Galería de personajes", 287, 74, 528, 53], ["Anastasia", 136, 496, 185, 32], ["Dánica", 463, 496, 130, 32], ["Illuga", 176, 852, 107, 40], ["Lauma", 167, 1207, 125, 31], ["Varesa", 163, 1562, 134, 32], ["Colombina", 424, 851, 207, 32], ["Aino", 484, 1206, 86, 32], ["Iansán", 465, 1562, 124, 32], ["Valeri", 766, 496, 119, 32], ["Néfer", 769, 851, 115, 32], ["Ineffa", 765, 1206, 120, 32], ["Yumemizu..", 714, 1561, 222, 33], ["Odette", 1055, 496, 135, 32], ["Manekín fe..", 1012, 852, 219, 32], ["Dahlia", 1059, 1212, 129, 34], ["Lan Yan", 1048, 1562, 150, 32], ["Aliosha", 1348, 496, 142, 32], ["Flins", 1376, 851, 90, 32], ["Ifá", 1394, 1206, 54, 32], ["Mavuika", 1340, 1562, 160, 31], ["Ordenar por personaje obtenido", 279, 2019, 784, 51], ["Anastasia", 3318, 1766, 427, 76], ["Sé unió al equipo el 15/12/2026", 3082, 1888, 662, 49], ["Detalles", 3434, 2019, 204, 40]].map(([text, x, y, w, h]) => ({ text, x, y, w, h }));
const found = findGallery(gal);
assert.deepEqual(found.cells.map((c) => c.id).filter(Boolean).sort(), 'aino alyosha anastasya columbina dahlia danica flins iansan ifa illuga ineffa lanyan lauma mavuika nefer odette valeriy varesa yumemizukimizuki'.split(' '));
assert(found.cells.some((c) => Math.abs(c.x - 98) < 16 && Math.abs(c.y - 1640) < 16), 'fila sin nombres'); // Ororon
assert.equal(findGallery(gal.slice(0, 3)), null);
const face = Uint8Array.from({ length: 4096 }, (_, i) => (i % 4 === 3 ? 255 : (i * 7) % 200)), dim = (k) => face.map((v, i) => (i % 4 === 3 ? 255 : v * k));
assert(isOwned(dim(0.93), face) && !isOwned(dim(0.62), face), 'oscurecidos = no obtenidos');
assert.equal(findGallery(['Raiden', 'Nahida', 'Bennett', 'Aino', 'Lauma'].map((text, i) => ({ text, x: 90 + i * 37, y: 100 + i * i * 41, w: 80, h: 20 }))), null);

// Lector: español con errores típicos (tilde perdida, punto perdido) y panel de personaje al lado
const at = (x, y, text) => ({ x, y, w: 200, h: 20, text });
const a = L.parseArtifact([
  at(100, 200, 'ATQ 2100'), at(100, 230, 'Prob. CRIT 65.0%'),
  at(1400, 100, 'Copa de la tormenta'), at(1400, 130, 'Cáliz de Eonothem'), at(1400, 180, 'Bono de Dano Electro'), at(1400, 205, '46.6%'), at(1405, 260, '+20'),
  at(1410, 300, '· Prob. CRIT+10.1%'), at(1410, 330, '• Daho CRIT+194%'), at(1410, 360, 'Recarga de Energia+11,0%'), at(1410, 390, 'ATQ+5.3%'),
  at(1400, 430, 'Emblema del Destino: (2)')]);
assert.deepEqual(a, { piece: 'Cáliz', mainStat: 'Bono Daño Electro', set: 'Emblema del Destino', warnings: [],
  substats: [{ name: 'Prob. CRIT', value: 10.1 }, { name: 'Daño CRIT', value: 19.4 }, { name: 'Recarga de Energía', value: 11 }, { name: 'ATQ%', value: 5.3 }] });
// Inglés, planas con miles, "+" perdido
const b = L.parseArtifact([at(10, 10, 'Flower of Life'), at(10, 40, 'HP'), at(10, 60, '4,780'), at(10, 100, 'ATK+19'), at(10, 130, 'CRIT DMG+7.8%'), at(10, 160, 'DEF 23'), at(10, 190, 'Elemental Mastery+40'), at(10, 220, 'Golden Troupe: (4)')]);
assert.equal(b.piece, 'Flor'); assert.equal(b.mainStat, 'Vida plana'); assert.equal(b.set, 'Compañía Dorada');
assert.deepEqual(Object.fromEntries(b.substats.map((s) => [s.name, s.value])), { 'ATQ plano': 19, 'Daño CRIT': 7.8, 'DEF plana': 23, 'Maestría Elemental': 40 });
assert.equal(L.parseArtifact([at(0, 0, 'Bloc de notas'), at(0, 30, 'Hola')]), null);

// Texto devuelto tal cual por el OCR de Windows
const c = L.parseArtifact([at(1395, 163, 'Cáliz de Eonothem'), at(1395, 234, 'Bono de Daño Electro'), at(1406, 424, 'Prob. CRIT+IO.I%'), at(1406, 459, 'Daño CRIT+19.496'), at(1395, 492, '• Recarga de Energía+11.096'), at(1405, 527, 'ATQ+5.396'), at(1396, 568, 'Emblema del Destino: (2)')]);
assert.deepEqual(c, a);
const hp = L.parseArtifact([at(0, 0, 'Arenas del Tiempo'), at(0, 40, 'Vida'), at(0, 100, 'Vida+1,016'), at(0, 130, 'DEF+13.196')]);
assert.deepEqual(hp.substats, [{ name: 'Vida plana', value: 1016 }, { name: 'DEF%', value: 13.1 }]);

// Evaluador
const raiden = L.charMap.raiden;
assert.equal(L.evaluate(a, raiden).tier, 'S');
assert.equal(L.evaluate(a, raiden).cv, 39.6);
assert.equal(L.evaluate({ ...a, mainStat: 'DEF%' }, raiden).tier, 'C');
assert.equal(L.evaluate({ piece: 'Flor', mainStat: 'Vida plana', set: null, substats: [{ name: 'DEF%', value: 21 }, { name: 'DEF plana', value: 37 }, { name: 'ATQ plano', value: 33 }, { name: 'ATQ%', value: 5 }] }, raiden).tier, 'C');
assert.equal(L.rankOwners(a, ['nahida', 'raiden', 'zhongli'])[0].id, 'raiden');
assert.equal(L.evaluate(a, { ...raiden, guide: null }).score, null);

// UID
const reliq = (equipType, icon, main, subs) => ({ itemId: 1, reliquary: { level: 21 }, flat: { equipType, icon, reliquaryMainstat: { mainPropId: `FIGHT_PROP_${main}`, statValue: 58.3 }, reliquarySubstats: subs.map(([k, statValue]) => ({ appendPropId: `FIGHT_PROP_${k}`, statValue })) } });
const { nickname, builds } = L.mapEnka({ playerInfo: { nickname: 'Prueba' }, avatarInfoList: [{ avatarId: 10000052, propMap: { 4001: { val: '90' }, 1002: { val: '6' } }, talentIdList: [521, 522], fightPropMap: { 20: 0.655, 22: 1.4, 23: 2.4, 2000: 20000.4 }, skillLevelMap: Object.fromEntries(raiden.skills.map((s, i) => [s, [1, 9, 10][i]])),
  equipList: [reliq('EQUIP_SHOES', 'UI_RelicIcon_15020_5', 'DEFENSE_PERCENT', [['CRITICAL', 3.1], ['HP', 508]]), { itemId: 13407, weapon: { level: 90, promoteLevel: 6, affixMap: { 113407: 4 } }, flat: {} }] }, { avatarId: 99 }] });
assert.equal(nickname, 'Prueba'); assert.deepEqual(Object.keys(builds), ['raiden']);
assert.equal(builds.raiden.stats.cr, 65.5); assert.equal(builds.raiden.weapon.name, 'Lanza de Favonius');
assert.deepEqual(builds.raiden.artifacts[0], { piece: 'Reloj', set: 'Emblema del Destino', setKey: 'emblemofseveredfate', level: 20, mainStat: 'DEF%', mainValue: 58.3, substats: [{ name: 'Prob. CRIT', value: 3.1 }, { name: 'Vida plana', value: 508 }] });
const alerts = L.findAlerts(builds);
assert.equal(alerts.length, 5); assert(alerts.some((x) => x.issue === 'Reloj: DEF%' && x.critical));
assert.deepEqual(L.autoChecklist('raiden', builds.raiden), { level: true, weapon: true, talents: true, set: false });
assert.deepEqual(L.mapEnka({}).builds, {});

// Simulación personal: se cambia solo el personaje leído del UID y se conserva lo demás
const base = `raiden char lvl=90/90 cons=0 talent=9,9,9 +params=[start_energy=5]; raiden add weapon="x" refine=1 lvl=90/90; #raiden add set="y" count=4;\nraiden add stats hp=4780 cr=0.0331*8;\nxl char lvl=90/90 cons=6 talent=9,9,9;\nxl add weapon="z" refine=5 lvl=90/90;\noptions iteration=1000;\nactive raiden;\nraiden skill;`;
const mineCfg = personalConfig(base, ['raiden', 'xiangling'], ['raidenshogun', 'xiangling'], builds);
assert.match(mineCfg, /raidenshogun char lvl=90\/90 cons=2 talent=1,9,10 \+params=\[start_energy=5\];/);
assert.match(mineCfg, /raidenshogun add weapon="favoniuslance" refine=5 lvl=90\/90 ;/);
assert.match(mineCfg, /add stats def%=0.583 cr=0.031 hp=508;/);
assert(!mineCfg.includes('"x"') && !mineCfg.includes('0.0331') && mineCfg.includes('xl add weapon="z"') && mineCfg.includes('iteration=300') && mineCfg.includes('raiden skill;'));
assert.throws(() => personalConfig(base.replaceAll('xl ', 'nadie ').replace('raiden char', 'otro char'), ['raiden', 'xiangling'], ['raidenshogun', 'xiangling'], builds));
// Aviso por constelaciones y arma
const gearTeam = { members: ['raiden', 'xiangling'], gear: [{ c: 0, w: 'La Captura', r: 5 }, { c: 6, w: 'La Captura', r: 5 }] };
const who = (cons, name, refine) => ({ cons, weapon: { name, refine } });
assert.equal(L.compareGear(gearTeam, { raiden: who(2, 'Luz del Segador', 1) }).verdict, 'more');
assert.equal(L.compareGear(gearTeam, { raiden: who(2, 'Luz del Segador', 1) }).better.length, 2);
assert.equal(L.compareGear(gearTeam, { raiden: who(0, 'La Captura', 1) }).verdict, 'less');
assert.equal(L.compareGear(gearTeam, { raiden: who(1, 'La Captura', 5), xiangling: who(4, 'La Captura', 5) }).verdict, 'mixed');
assert.equal(L.compareGear(gearTeam, { raiden: who(0, 'La Captura', 5) }).verdict, null);
assert.equal(L.compareGear(gearTeam, undefined).verdict, null);
// Potencial: conserva artefactos estándar, cambia constelación y arma, y sube niveles
const pot = personalConfig(base, ['raiden', 'xiangling'], ['raidenshogun', 'xiangling'], builds, [], { potential: true });
assert(pot.includes('cr=0.0331*8') && pot.includes('talent=9,9,10') && pot.includes('cons=2') && pot.includes('weapon="favoniuslance" refine=5') && !pot.includes('"x"') && !pot.includes('def%=0.583'));
// Rangos por equipo
assert.deepEqual([0, 30, 40, 52, 64, 76, 88, 100, 115, 135, 160, 300].map((p) => L.teamRank(p * 1000 || 1, 100000).name),
  ['Hierro', 'Hierro', 'Bronce', 'Plata', 'Oro', 'Platino', 'Esmeralda', 'Diamante', 'Maestro', 'Gran Maestro', 'Retador', 'Retador']);
assert.deepEqual(L.teamRank(70000, 100000).next, { name: 'Platino', dps: 6000 });
assert.equal(L.teamRank(70000, null), null); assert.equal(L.teamRank(undefined, 5), null);
console.log('Todo correcto');
