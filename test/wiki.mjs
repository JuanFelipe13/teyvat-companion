// Wiki: textos sin marcas, cálculos de armas y copia guardada (sin internet)
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import * as W from '../src/wiki.js';
const { createWiki } = createRequire(import.meta.url)('../electron/wiki.cjs');

assert.equal(W.plainText('#Dura 8{NON_BREAK_SPACE}s.\\n{LINK#N1}<color=#FFD780FF>Sello</color>{/LINK} al {LAYOUT_MOBILE#tocar}{LAYOUT_PC#pulsar}{LAYOUT_PS#pulsar}'), 'Dura 8\u00a0s.\nSello al pulsar');
assert.deepEqual(W.clean('Más <color=#FFF>daño</color> ya').map((x) => x.strong), [false, true, false]);
assert.deepEqual(W.talentRows({ 3: { description: ['Daño|{param1:F1P}/{param2:F1P}', '#TdE|{param3:F1}{NON_BREAK_SPACE}s', 'Energía|{param4:I}', ''], params: [1.4034, 0.5, 15, 60] } }, 3), [['Daño', '140,3%/50%'], ['TdE', '15\u00a0s'], ['Energía', '60']]);
const cost = { upgrade: { promote: [{}, { costItems: { 11: 1, 12: 3 }, coinCost: 20000 }, { costItems: { 11: 2 }, coinCost: 40000 }] }, items: { 11: { name: 'Gema', rank: 5 }, 12: { name: 'Flor', rank: 1 }, 202: { name: 'Mora', rank: 3 } } };
assert.deepEqual(W.ascensionCost(cost).map((x) => [x.name, x.n]), [['Gema', 3], ['Flor', 3], ['Mora', 60000]]);
assert.deepEqual(W.sources({ source: [{ name: 'Cantidad sintetizable: {0}' }, { name: 'Dominio', days: ['monday', 'thursday', 'sunday'] }] }), [{ name: 'Dominio', days: 'lunes, jueves y domingo' }]);
const mist = W.weaponStats('Reflejo de las Tinieblas', 90);
assert.equal(mist.atk, 674); assert.equal(mist.sub[0], 'Daño CRIT'); assert(Math.abs(mist.sub[1] - 44.1) < 0.1);
assert.equal(W.weaponStats('Arma inventada', 90), null);
assert.equal(W.weaponStats('Hoja Desafilada', 90).level, 70);
assert(W.weaponUsers('Luz del Segador').some((x) => x.id === 'raiden' && x.rank === 1));
assert(W.setUsers('Emblema del Destino').some((x) => x.id === 'raiden'));

const dir = await mkdtemp(path.join(tmpdir(), 'wiki-'));
try {
  let calls = 0, online = true;
  const net = async (url) => { calls++; if (!online) throw new Error('sin red'); assert(url.startsWith('https://gi.yatta.moe/')); return /404$/.test(url) ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => (url.endsWith('.png') ? Buffer.from('89504e470d0a', 'hex') : Buffer.from('{"data":{"name":"X"}}')) }; };
  const w = createWiki(dir, net);
  assert.deepEqual(await Promise.all([w.page('weapon', 11509), w.page('weapon', 11509)]), [{ data: { name: 'X' } }, { data: { name: 'X' } }]);
  assert.equal(calls, 1, 'dos a la vez, una descarga');
  await w.page('weapon', 11509); assert.equal(calls, 1, 'la segunda sale de la copia');
  const old = new Date(Date.now() - 40 * 86400000);
  await utimes(path.join(dir, 'weapon_11509.json'), old, old);
  online = false;
  assert.equal((await w.page('weapon', 11509)).data.name, 'X', 'sin internet vale la copia vieja');
  assert.match((await w.page('weapon', 11510)).error, /conexión/);
  online = true;
  assert.match((await w.page('weapon', 404)).error, /publicada/);
  for (const [k, id] of [['otra', 1000], ['weapon', '../../x'], ['avatar', '']]) assert((await w.page(k, id)).error);
  assert(await w.image('reliquary/UI_RelicIcon_15020_4')); assert.equal(await w.image('../secreto'), null);
  assert((await readdir(dir)).every((f) => /^[\w-]+\.(json|png)$/.test(f)));
} finally { await rm(dir, { recursive: true }); }
console.log('Wiki: todo correcto');
