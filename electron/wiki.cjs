// Fichas e imágenes públicas de gi.yatta.moe. Se piden al abrirlas y se guardan en el ordenador.
const path = require('node:path');
const { mkdir, readFile, writeFile, stat } = require('node:fs/promises');
const BASE = 'https://gi.yatta.moe/', headers = { 'User-Agent': 'TeyvatCompanion/1.0' }, MONTH = 30 * 24 * 3600000;
const KINDS = ['avatar', 'weapon', 'reliquary', 'material'];

function createWiki(dir, fetchImpl = fetch) {
  const running = new Map();
  // Si la copia es reciente se usa; si es vieja se renueva, y sin internet vale la vieja
  const cached = (file, url, check) => {
    if (running.has(file)) return running.get(file);
    const job = (async () => {
      const full = path.join(dir, file), age = await stat(full).then((s) => Date.now() - s.mtimeMs, () => Infinity);
      if (age < MONTH) return readFile(full);
      try {
        const r = await fetchImpl(url, { headers, signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw Object.assign(new Error(), { status: r.status });
        const body = Buffer.from(await r.arrayBuffer());
        check(body);
        await mkdir(dir, { recursive: true });
        await writeFile(full, body);
        return body;
      } catch (e) {
        if (age !== Infinity) return readFile(full);
        throw e;
      }
    })().finally(() => running.delete(file));
    running.set(file, job);
    return job;
  };
  return {
    async page(kind, id) {
      if (!KINDS.includes(kind) || !/^\d{3,9}(-[a-z]+)?$/.test(String(id))) return { error: 'Esa ficha no existe.' };
      try {
        const body = await cached(`${kind}_${id}.json`, `${BASE}api/v2/es/${kind}/${id}`, (b) => { if (!JSON.parse(b).data) throw new Error('vacía'); });
        return { data: JSON.parse(body).data };
      } catch (e) {
        return { error: e.status === 404 ? 'Esta ficha todavía no está publicada.' : 'No se pudo descargar la ficha. Comprueba tu conexión e inténtalo de nuevo.' };
      }
    },
    async image(name) {
      if (!/^(reliquary\/)?\w{3,80}$/.test(name)) return null;
      return cached(`${name.replace('/', '_')}.png`, `${BASE}assets/UI/${name}.png`, (b) => { if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('no es una imagen'); }).catch(() => null);
    }
  };
}
module.exports = { createWiki };
