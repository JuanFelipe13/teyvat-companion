// Todo inventado: carpeta de juego falsa en un temporal y servidor local. Nunca toca el Genshin del ordenador.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import W from '../electron/wishes.cjs';
import { bankOf, charByName, mergeWishes, newestIds, setOffset, wishStats } from '../src/wishes.js';

const UID = '600000001', KEY = 'CLAVE+secreta/123==', K = encodeURIComponent(KEY);
const id = (n) => String(1700000000000000000n + BigInt(n));
const wish = (n, type, name = 'Espada', rank_type = '3', time = '2026-01-05 10:00:00') => ({ uid: UID, id: id(n), gacha_type: type, name, item_type: 'Arma', rank_type, time });
let db = [...Array(45)].map((_, n) => wish(n + 1, n % 9 ? '301' : '400')).concat([...Array(3)].map((_, n) => wish(n + 100, '302')));
let reply = null, hits = [];
const server = createServer((req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  hits.push(q);
  if (reply === 'redirect') { res.writeHead(302, { location: '/otro' }); return res.end(); }
  const forced = typeof reply === 'function' ? reply(q) : reply;
  const list = db.filter((w) => bankOf(w.gacha_type) === bankOf(q.get('gacha_type')) && (q.get('end_id') === '0' || BigInt(w.id) < BigInt(q.get('end_id'))))
    .sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? 1 : -1)).slice(0, +q.get('size'));
  res.end(JSON.stringify(forced ?? { retcode: 0, message: 'OK', data: { list } }));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const home = await mkdtemp(path.join(os.tmpdir(), 'deseos-'));
let origins = [];
const fetchLocal = (url, opts) => { const u = new URL(url); origins.push(u.origin + u.pathname); return fetch(`http://127.0.0.1:${server.address().port}/${u.search}`, opts); };
const run = (extra) => { hits = []; origins = []; return W.importWishes({ home, fetch: fetchLocal, pause: 0, retryPause: 0, ...extra }); };
const LINK = (host, key = K, biz = 'hk4e_global') => `1/0/https://${host}/genshin/event/e20190909gacha-v3/index.html?authkey_ver=1&sign_type=2&auth_appid=webview_gacha&lang=en&region=os_euro&extra=x&authkey=${key}&game_biz=${biz}#/log\0\0`;

try {
  assert.match((await run()).error, /No se encontró Genshin/);
  const logs = path.join(home, 'AppData/LocalLow/miHoYo/Genshin Impact'), game = path.join(home, 'Juegos/Genshin Impact game/GenshinImpact_Data');
  const cache = (v) => path.join(game, 'webCaches', v, 'Cache/Cache_Data');
  for (const d of [logs, cache('2.9.0.0'), cache('2.10.0.0')]) await mkdir(d, { recursive: true });
  await writeFile(path.join(logs, 'output_log.txt.last'), `Warmup file ${game.replaceAll('\\', '/')}/StreamingAssets\n`);
  const data2 = path.join(cache('2.10.0.0'), 'data_2');
  await writeFile(path.join(cache('2.9.0.0'), 'data_2'), LINK('gs.hoyoverse.com', 'VIEJA'));

  // Dominios ajenos o disfrazados y otros usos de la clave: no se consulta nada
  await writeFile(path.join(cache('2.9.0.0'), 'data_2'), '');
  const bad = ['malo.example', 'hoyoverse.com.malo.example', 'malohoyoverse.com', 'gs.hoyoverse.com@malo.example', 'gs.hoyoverse.com:8443'].map((h) => LINK(h)).join('') + LINK('gs.hoyoverse.com').replace('https', 'http') + LINK('gs.hoyoverse.com').replace('webview_gacha', 'otra');
  await writeFile(data2, bad);
  assert.match((await run()).error, /Abre el historial/);
  assert.equal(hits.length, 0);

  // Importación completa: versión más nueva (2.10 > 2.9), último enlace, URL propia y paginación
  await writeFile(path.join(cache('2.9.0.0'), 'data_2'), LINK('gs.hoyoverse.com', 'VIEJA'));
  await writeFile(data2, LINK('gs.hoyoverse.com', 'ANTERIOR') + LINK('gs.hoyoverse.com') + bad);
  const progress = [], full = await run({ onProgress: (p) => progress.push(p) });
  assert.equal(full.uid, UID); assert.equal(full.items.length, 48);
  assert.deepEqual(Object.keys(full.items[0]), ['id', 'type', 'name', 'itemType', 'rarity', 'time']);
  assert(origins.every((o) => o === 'https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog'));
  assert(hits.every((q) => q.get('authkey') === KEY && q.get('lang') === 'es-es' && !q.has('extra')));
  assert.deepEqual(hits.filter((q) => q.get('gacha_type') === '301').map((q) => q.get('end_id')), ['0', id(26), id(6)]);
  assert.equal(hits.filter((q) => q.get('gacha_type') === '400').length, 1);
  assert(progress.length && !JSON.stringify([progress, full]).includes('secreta'));

  // Corte: con lo guardado solo pide una página por banner y devuelve lo nuevo
  let saved = mergeWishes({}, full);
  db.push(wish(200, '400'));
  const more = await run({ since: newestIds(saved) });
  assert.deepEqual(more.items.map((i) => i.id), [id(200)]); assert.equal(hits.length, 6);
  saved = mergeWishes(mergeWishes(saved, more), more);
  assert.equal(saved[UID].items.length, 49); assert.equal(saved[UID].items.at(-1).id, id(200));
  assert.equal(Object.keys(mergeWishes(saved, { uid: '700000001', items: [] })).length, 2);
  assert.deepEqual((await run({ since: newestIds(saved) })).items, []);

  // Errores claros y siempre sin la clave
  const errors = [];
  const fails = async (r, re, extra) => { reply = r; const e = await run(extra); assert.match(e.error, re); assert.deepEqual(Object.keys(e), ['error']); errors.push(e); };
  await fails({ retcode: -101, message: `authkey timeout ${KEY}` }, /caducado/);
  assert.equal(hits.length, 2); // probó también el enlace anterior
  await fails({ retcode: -110, message: 'visit too frequently' }, /Demasiadas/);
  await fails({ retcode: 0, data: { list: [{ ...wish(1, '301'), id: KEY }] } }, /inesperado/);
  await fails((q) => (q.get('gacha_type') === '302' ? { retcode: -1 } : null), /inesperado/);
  await fails({ retcode: 0, data: { list: [] } }, /vacío/);
  await fails('redirect', /conectar/);
  assert.equal(hits.length, 1); // no sigue la redirección
  await fails(null, /conectar/, { fetch: async (u) => { throw new Error(`fallo en ${u}`); } });
  assert(!/secreta|authkey/.test(JSON.stringify(errors)));
  reply = (q) => (q.get('authkey') === KEY ? { retcode: -101 } : null);
  assert.equal((await run()).items.length, 49); // el último caducó, el anterior vale
} finally {
  server.close();
  await rm(home, { recursive: true, force: true });
}

// Estadísticas
for (const n of ['Jean', 'Diluc', 'Qiqi', 'Mona', 'Keching', 'Tignari', 'Dehya', 'Yumemizuki Mizuki']) assert(charByName(n), n);
let n = 0;
const pulls = (count, name, type = '301', time = '2026-01-05 10:00:00') => [...Array(count)].map((_, i) => ({ id: id(++n), type, name: i === count - 1 ? name : 'x', itemType: '', rarity: i === count - 1 ? 5 : 3, time }));
const items = [...pulls(10, 'Skirk'), ...pulls(20, 'Varesa', '400'), ...pulls(70, 'Qiqi'), ...pulls(30, 'Lauma'), ...pulls(40, 'Flins', '301', '2026-03-01 10:00:00'), ...pulls(5, 'x').map((i) => ({ ...i, rarity: 3 }))];
const box = { u: { items: [...items].reverse(), offset: {} } };
let s = wishStats(box.u), c = s.banners[0];
assert.deepEqual(c.fives.map((f) => [f.pity, f.known, f.result]).reverse(), [[10, false, 'desconocido'], [20, true, 'ganado'], [70, true, 'perdido'], [30, true, 'garantizado'], [40, true, 'ganado']]);
assert.deepEqual([c.total, c.pity5, c.guaranteed, c.won, c.lost, c.average, c.luck, c.known4], [175, 5, false, 2, 1, 40, 22.5, false]);
assert.equal(s.primogems, 175 * 160);
assert.deepEqual(s.months, [{ month: '2026-01', count: 130 }, { month: '2026-02', count: 0 }, { month: '2026-03', count: 40 }].map((m) => m.month === '2026-01' ? { ...m, count: 135 } : m));
c = wishStats(setOffset(box, 'u', '301', 7).u).banners[0];
assert.deepEqual([c.fives.at(-1).pity, c.fives.at(-1).known, c.fives.at(-1).result], [17, true, 'desconocido']);
assert.equal(setOffset(box, 'u', '301', 500).u.offset[301], 89);
assert.deepEqual(setOffset(setOffset(box, 'u', '301', 7), 'u', '301', null).u.offset, {});
const one = (name, time) => wishStats({ items: pulls(3, name, '301', time) }).banners[0];
assert.equal(one('Yumemizuki Mizuki', '2025-02-20 10:00:00').fives[0].result, 'desconocido'); // era la promocional
assert.equal(one('Yumemizuki Mizuki', '2026-02-20 10:00:00').guaranteed, true);
assert.equal(one('Personaje Futuro').guaranteed, null);
assert.equal(wishStats({ items: pulls(20, 'x', '100') }).primogems, 20 * 128);
assert.deepEqual(wishStats().months, []);
console.log('Deseos: todo correcto');
