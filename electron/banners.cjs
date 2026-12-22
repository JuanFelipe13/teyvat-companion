// Avisos públicos del juego. El uid es ficticio: nunca se envía el del jugador.
const BASE = 'https://sg-hk4e-api.hoyoverse.com/common/hk4e_global/announcement/api/';
const QUERY = '?game=hk4e&game_biz=hk4e_global&lang=es-es&bundle_id=hk4e_global&platform=pc&region=os_usa&level=60&uid=100000000';
const HOUR = 3600000;
let cache = null;

async function fetchBanners(fetchImpl = fetch) {
  if (cache && Date.now() - cache.when < HOUR) return cache;
  const get = async (name) => {
    const r = await fetchImpl(BASE + name + QUERY, { headers: { 'User-Agent': 'TeyvatCompanion/1.0' }, signal: AbortSignal.timeout(20000) });
    const json = r.ok ? await r.json() : null;
    if (json?.retcode !== 0 || !Array.isArray(json.data?.list)) throw new Error('respuesta no válida');
    return json;
  };
  try {
    const [list, content] = await Promise.all([get('getAnnList'), get('getAnnContent')]);
    cache = { data: { list, content }, when: Date.now() };
    return cache;
  } catch {
    return { error: 'No se pudieron leer los avisos del juego. Comprueba tu conexión e inténtalo de nuevo.' };
  }
}
module.exports = { fetchBanners };
