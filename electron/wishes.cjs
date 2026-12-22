// Importa el historial de deseos. Solo lee archivos del juego, nunca escribe en ellos.
// La clave temporal (authkey) no sale de este archivo salvo hacia los servidores de HoYoverse, por https:
// no se guarda, no se registra, no aparece en los errores y no se devuelve a la ventana.
const { readFile, readdir, stat } = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const API = {
  global: 'https://public-operation-hk4e-sg.hoyoverse.com/gacha_info/api/getGachaLog',
  china: 'https://public-operation-hk4e.mihoyo.com/gacha_info/api/getGachaLog'
};
// 301 y 400 comparten historial: al pedir 400 después de 301 basta una página para ver que ya está todo
const BANKS = [['301', 'Personaje'], ['400', 'Personaje'], ['302', 'Armas'], ['200', 'Permanente'], ['500', 'Crónicas'], ['100', 'Principiantes']];
const groupOf = (type) => (type === '400' ? '301' : type);
const SIZE = 20;

const MSG = {
  noGame: 'No se encontró Genshin Impact en este ordenador. Abre el juego al menos una vez y vuelve a intentarlo.',
  busy: 'No se pudo leer el historial porque el juego está usando el archivo. Cierra el juego y vuelve a pulsar Importar.',
  noLink: 'Abre el historial de deseos dentro del juego (Deseos > Historial), espera a que cargue y vuelve a pulsar Importar.',
  expired: 'El acceso al historial ha caducado. Vuelve a abrir el historial de deseos dentro del juego y pulsa Importar otra vez.',
  tooMany: 'Demasiadas consultas seguidas. Espera unos minutos y vuelve a intentarlo.',
  offline: 'No se pudo conectar con los servidores de HoYoverse. Revisa tu internet.',
  odd: 'Los servidores del juego respondieron algo inesperado. Inténtalo más tarde.',
  empty: 'Tu historial de deseos está vacío. El juego solo muestra los del último año y los nuevos pueden tardar alrededor de una hora en aparecer.'
};
// Los únicos textos que llegan a la ventana son los de MSG
class WishError extends Error { constructor(code) { super(MSG[code]); this.code = code; } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Archivos del juego ----------
async function gameFolders(home) {
  const logs = [];
  for (const game of ['Genshin Impact', '原神']) for (const name of ['output_log.txt', 'output_log.txt.last']) {
    const file = path.join(home, 'AppData', 'LocalLow', 'miHoYo', game, name);
    try { logs.push({ file, when: (await stat(file)).mtimeMs }); } catch { /* no existe */ }
  }
  const found = new Set();
  for (const { file } of logs.sort((a, b) => b.when - a.when)) {
    const text = await readFile(file, 'utf8').catch(() => '');
    const last = text.match(/\b[a-z]:[\\/][^\r\n:"*?<>|]*?(?:GenshinImpact_Data|YuanShen_Data)/gi)?.at(-1);
    if (last) found.add(path.normalize(last));
  }
  return [...found];
}

// Archivos data_2 del navegador del juego, primero el de la versión más nueva
async function cacheFiles(folder) {
  const root = path.join(folder, 'webCaches');
  const versions = (await readdir(root).catch(() => [])).filter((n) => /^\d+(\.\d+)*$/.test(n))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return [...versions.map((v) => path.join(root, v)), root].map((d) => path.join(d, 'Cache', 'Cache_Data', 'data_2'));
}

// El enlace leído no es de fiar: solo se aprovechan sus datos, ya comprobados, para construir otro propio
function parseLink(raw) {
  let url;
  try { url = new URL(raw); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !/\.(hoyoverse|mihoyo)\.com$/.test(url.hostname)) return null;
  const get = (k) => url.searchParams.get(k) ?? '';
  const authkey = get('authkey').replaceAll(' ', '+'), biz = get('game_biz');
  if (get('auth_appid') !== 'webview_gacha' || !/^[\w+/=.-]{1,4096}$/.test(authkey) || !/^hk4e_(global|cn|bilibili)$/.test(biz)) return null;
  const params = { authkey_ver: '1', sign_type: '2', auth_appid: 'webview_gacha', lang: 'es-es', game_biz: biz, authkey };
  for (const k of ['authkey_ver', 'sign_type', 'region']) if (/^\w{1,20}$/.test(get(k))) params[k] = get(k);
  return { api: biz === 'hk4e_global' ? API.global : API.china, params };
}

async function findLinks(home) {
  const folders = await gameFolders(home);
  if (!folders.length) throw new WishError('noGame');
  let locked = false;
  for (const folder of folders) for (const file of await cacheFiles(folder)) {
    let text;
    // Node abre en Windows con uso compartido: no molesta al juego aunque esté abierto
    try { text = (await readFile(file)).toString('latin1'); } catch (e) { locked ||= e.code !== 'ENOENT'; continue; }
    const links = (text.match(/https:\/\/[\x21-\x7e]+/g) ?? []).reverse().map(parseLink).filter(Boolean);
    // El juego reutiliza huecos del archivo, así que el último enlace puede ser viejo: se prueban como mucho 3 distintos
    if (links.length) return links.filter((l, i) => links.findIndex((x) => x.params.authkey === l.params.authkey) === i).slice(0, 3);
  }
  throw new WishError(locked ? 'busy' : 'noLink');
}

// ---------- Consultas ----------
async function getPage(link, query, { fetch, retryPause }) {
  for (let attempt = 0; ; attempt++) {
    let body;
    try {
      const res = await fetch(`${link.api}?${new URLSearchParams({ ...link.params, ...query })}`, {
        headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, redirect: 'error', signal: AbortSignal.timeout(20000)
      });
      body = res.ok ? await res.json().catch(() => null) : { retcode: res.status === 429 ? -110 : res.status };
    } catch { throw new WishError('offline'); }
    if (body?.retcode === 0 && Array.isArray(body.data?.list)) return body.data.list;
    if (body?.retcode === -110) {
      if (attempt) throw new WishError('tooMany');
      await sleep(retryPause);
      continue;
    }
    throw new WishError(body?.retcode === -100 || body?.retcode === -101 ? 'expired' : 'odd');
  }
}

function readItem(x) {
  const item = { id: String(x?.id), type: String(x?.gacha_type), name: String(x?.name).slice(0, 100), itemType: String(x?.item_type).slice(0, 40), rarity: Number(x?.rank_type), time: String(x?.time) };
  const ok = /^\d{1,30}$/.test(item.id) && /^\d{3}$/.test(item.type) && x.name && [3, 4, 5].includes(item.rarity) && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(item.time) && /^\d{9,10}$/.test(x.uid);
  if (!ok) throw new WishError('odd'); // mejor no importar nada que dejar huecos en el recuento
  return item;
}

async function readAll(link, { since, onProgress, pause, ...net }) {
  const items = new Map();
  let uid = null, first = true;
  for (const [type, bank] of BANKS) {
    let endId = '0';
    for (let page = 1; ; page++) {
      if (!first) await sleep(pause);
      first = false;
      const raw = await getPage(link, { gacha_type: type, page, size: SIZE, end_id: endId }, net);
      const list = raw.map(readItem);
      if (raw.some((x) => String(x.uid) !== (uid ??= String(x.uid)))) throw new WishError('odd');
      const saved = since?.[uid]?.[groupOf(type)], limit = /^\d+$/.test(saved) ? BigInt(saved) : -1n;
      const fresh = list.filter((i) => BigInt(i.id) > limit && !items.has(i.id));
      fresh.forEach((i) => items.set(i.id, i));
      onProgress({ bank, page, count: items.size });
      if (list.length < SIZE || fresh.length < list.length) break; // última página, o se llegó a lo ya guardado
      const next = list.at(-1).id;
      if (endId !== '0' && BigInt(next) >= BigInt(endId)) throw new WishError('odd');
      endId = next;
    }
  }
  if (!uid) throw new WishError('empty');
  return { uid, items: [...items.values()] };
}

// since: { [uid]: { [banco]: id del deseo guardado más nuevo } }. Todo o nada: si falla a medias no devuelve deseos, para no dejar huecos.
async function importWishes({ since = {}, onProgress = () => {}, home = os.homedir(), fetch = globalThis.fetch, pause = 400, retryPause = 5000 } = {}) {
  try {
    const links = await findLinks(home);
    for (let i = 0; ; i++) {
      try { return await readAll(links[i], { since, onProgress, pause, fetch, retryPause }); } catch (e) {
        if (e.code !== 'expired' || i === links.length - 1) throw e;
        await sleep(pause);
      }
    }
  } catch (e) { return { error: e instanceof WishError ? e.message : MSG.odd }; }
}

module.exports = { importWishes };
