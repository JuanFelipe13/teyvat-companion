import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { advise, parseBanners } from '../src/banners.js';
import { CHARACTERS, TEAMS } from '../src/logic.js';
const { fetchBanners } = createRequire(import.meta.url)('../electron/banners.cjs');

// Avisos inventados con el mismo formato que los del juego
const cell = (t) => `<td><p><span>${t}</span></p></td>`, lc = (d) => `&lt;t class="t_lc" contenteditable="false"&gt;${d}&lt;/t&gt;`;
const anns = [
  [1, 'Gachapón «Uno»: ¡aumentada la probabilidad de obtención de Furina, "título" (Hydro)!', `${cell(`Después de la actualización de la versión 9.9 - ${lc('2030/01/20 17:59')}`)}${cell('Furina, "título" (Hydro)')}${cell('Laila, "título" (Cryo)')}${cell('Bennett, "título" (Pyro)')}<p>● Condiciones: Diona, "otra" (Cryo)</p>`],
  [2, 'Gachapón «Dos»: ¡aumentada la probabilidad de obtención de Alba Argéntea (arco) y Arma Inventada (mandoble)!', `${cell('Alba Argéntea (arco)')}${cell('Gran Espada de Favonius (mandoble)')}`],
  [3, 'Gachapón «Fase dos»: ¡aumentada la probabilidad de obtención de Nahida, "título" (Dendro)!', cell(`${lc('2030/01/20 18:00')} - ${lc('2030/02/10 14:59')}`)],
  [4, 'Gachapón «Crónicas»', `${cell('Jean, "t" (Anemo)')}${cell('Diluc, "t" (Pyro)')}${cell('Alas Celestiales (arco)')}`],
  [5, 'Gachapón «Desconocido»: ¡aumentada la probabilidad de obtención de Fulano, "título" (Geo)!', cell('Laila, "título" (Cryo)')],
  [6, 'Evento «Prueba»: consigue a Furina, "título" (Hydro)', ''],
  [7, 'Gachapón «Terminado»: ¡aumentada la probabilidad de obtención de Furina, "título" (Hydro)!', '', '2029-12-31 17:59:00']
];
const data = {
  list: { retcode: 0, data: { timezone: -5, list: [{ list: anns.map(([ann_id, title, , end]) => ({ ann_id, title, start_time: '2029-12-30 12:00:00', end_time: end ?? '2030-01-20 17:59:00' })) }] } },
  content: { retcode: 0, data: { list: anns.map(([ann_id, title, content]) => ({ ann_id, title, content })) } }
};
const now = Date.parse('2030-01-05T00:00:00Z'), found = parseBanners(data, now), of = (t) => found.find((b) => b.title === t);
assert.deepEqual(found.map((b) => b.title).sort(), ['Crónicas', 'Dos', 'Fase dos', 'Uno']);
assert.deepEqual(of('Uno'), { kind: 'character', title: 'Uno', five: ['furina'], four: ['layla', 'bennett'], start: null, end: Date.parse('2030-01-20T22:59:00Z'), unread: 0 });
assert.deepEqual([of('Dos').kind, of('Dos').five, of('Dos').four, of('Dos').unread], ['weapon', ['Alba Argéntea'], ['Gran Espada de Favonius'], 1]);
assert.equal(of('Fase dos').start, Date.parse('2030-01-20T23:00:00Z'));
assert.deepEqual([of('Crónicas').kind, of('Crónicas').five], ['chronicled', ['jean', 'diluc', 'Alas Celestiales']]);
assert.deepEqual(parseBanners(null, now), []);

// Personajes: repetido, y veredictos variados según el roster
const one = (five, ctx, kind = 'character') => advise({ kind, five: [five], four: [] }, ctx)[0];
assert.equal(one('furina', { ownedIds: ['furina'] }).verdict, 'ahorrar');
const rosters = {
  small: 'traveler amber kaeya lisa barbara noelle xiangling bennett'.split(' '),
  mid: 'traveler raiden nahida zhongli xiangling bennett xingqiu fischl sucrose diona kuki sangonomiyakokomi jean diluc layla alyosha kaeya rosaria'.split(' '),
  big: [...CHARACTERS.filter((c) => c.rarity === 4).map((c) => c.id), ...'traveler furina raiden nahida zhongli kazuha yelan neuvillette xilonen mavuika citlali arlecchino hutao ganyu escoffier skirk columbina ineffa odette jean mona'.split(' ')]
};
const tally = {};
for (const [name, ownedIds] of Object.entries(rosters)) {
  const n = tally[name] = { tirar: 0, opcional: 0, ahorrar: 0 };
  for (const c of CHARACTERS) if (c.rarity === 5 && !ownedIds.includes(c.id)) {
    const a = one(c.id, { ownedIds });
    n[a.verdict]++;
    assert(a.reasons.length >= 2, c.id);
    if (a.verdict === 'tirar') assert(TEAMS.some((t) => t.members.includes(c.id) && t.members.every((m) => m === c.id || ownedIds.includes(m))), c.id);
  }
  assert(Math.max(...Object.values(n)) < 0.9 * Object.values(n).reduce((x, y) => x + y), `${name}: siempre lo mismo`);
}
console.log(tally);
// Un personaje recién salido no se penaliza por tener pocos equipos publicados, pero tampoco se recomienda sin equipo
const cryo = 'odette alyosha layla sucrose ganyu raiden xiangling bennett zhongli'.split(' '), ana = one('anastasya', { ownedIds: cryo });
assert.notEqual(ana.verdict, 'ahorrar');
assert(ana.reasons.some((r) => /SS/.test(r)));
assert.equal(one('anastasya', { ownedIds: ['amber', 'ganyu', 'diluc'] }).verdict, 'ahorrar');
assert.equal(one('danica', { ownedIds: [...cryo, 'danica'] }).verdict, 'ahorrar');

// Armas: prudente salvo que sea la mejor de alguien que se usa y no lleve ya una de 5★
const W = 'Alba Argéntea', using = (weapon) => ({ ownedIds: ['anastasya'], builds: { anastasya: { weapon: weapon && { name: weapon }, artifacts: [{}] } } });
assert.equal(one(W, { ownedIds: [] }, 'weapon').verdict, 'ahorrar');
assert.equal(one(W, { ownedIds: ['anastasya'], builds: {} }, 'weapon').verdict, 'ahorrar');
assert.equal(one(W, using('Estribillo del Viento'), 'weapon').verdict, 'tirar');
assert.equal(one(W, using(null), 'weapon').verdict, 'opcional');
assert.equal(one(W, using('Alas Celestiales'), 'weapon').verdict, 'ahorrar');
assert.match(one(W, using(W), 'weapon').reasons[0], /Ya la tienes/);
assert.equal(advise(of('Dos'), using('Estribillo del Viento'))[0].verdict, 'opcional');

// Registro de deseos
const last = (character) => one('furina', { ownedIds: ['amber'], wishes: { character } }).reasons.at(-1);
assert.match(last({ pity: 40, guaranteed: true }), /máximo 50 tiradas\./);
assert.match(last({ pity: 40, guaranteed: false }), /50 tiradas .* 140 /);
assert.doesNotMatch(last({ pity: null }), /registro/);

// Descarga: errores sin guardar, y caché
assert((await fetchBanners(async () => { throw new Error('sin internet'); })).error);
assert((await fetchBanners(async () => ({ ok: true, json: async () => ({ retcode: -1 }) }))).error);
let calls = 0;
const ok = async (url) => { calls++; assert(url.includes('uid=100000000')); return { ok: true, json: async () => (url.includes('getAnnList') ? data.list : data.content) }; };
assert.deepEqual((await fetchBanners(ok)).data, data);
await fetchBanners(ok);
assert.equal(calls, 2);
console.log('banners: ok');
