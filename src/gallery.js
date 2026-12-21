// Reconoce los personajes de una captura de la galería del juego: por el nombre escrito y por el retrato.
import { CHARACTERS, norm, lev } from './logic.js';

const KEYS = CHARACTERS.filter((c) => c.id !== 'traveler').map((c) => ({ id: c.id, keys: [norm(c.name), c.id] }));

function nameToId(text) {
  const t = norm(text), cut = /[.…]\s*$/.test(text.trim()); // "Yumemizu.."
  if (t.length < 3) return null;
  const hits = KEYS.filter(({ keys }) => keys.some((k) => k === t || (cut && t.length >= 5 && k.startsWith(t)) || (t.length >= 6 && Math.abs(k.length - t.length) < 2 && lev(t, k) <= 1)));
  const exact = hits.filter(({ keys }) => keys.includes(t));
  return exact.length === 1 ? exact[0].id : hits.length === 1 ? hits[0].id : null;
}

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
// Agrupa valores cercanos y devuelve el centro de cada grupo
const cluster = (vals, tol) => {
  const out = [];
  for (const v of [...vals].sort((a, b) => a - b)) { const g = out.at(-1); if (g && v - g.at(-1) < tol) g.push(v); else out.push([v]); }
  return out.map((g) => g.reduce((a, b) => a + b) / g.length);
};

// Devuelve los nombres leídos y los recuadros donde buscar retratos, o null si no parece la galería.
// Medidas de la tarjeta con el juego a 1080p: 149 px entre columnas, 177,7 entre filas, retrato de 133.
export function findGallery(lines) {
  let names = lines.map((l) => ({ id: nameToId(l.text), x: l.x + l.w / 2, y: l.y + l.h / 2, h: l.h })).filter((n) => n.id);
  const h = median(names.map((n) => n.h)) ?? 0;
  names = names.filter((n) => n.h < h * 1.5 && n.h > h / 1.5); // fuera el nombre grande de la derecha
  if (names.length < 4) return null;
  const cols = cluster(names.map((n) => n.x), h), gaps = cols.slice(1).map((c, i) => c - cols[i]);
  if (!gaps.length) return null;
  const pitch = Math.min(...gaps), u = pitch / 149, rowPitch = 177.7 * u;
  const rows = cluster(names.map((n) => n.y), rowPitch / 3);
  // Una galería es una cuadrícula: todas las columnas y filas caen en múltiplos del mismo paso
  const onGrid = (v, step) => Math.abs(v / step - Math.round(v / step)) < 0.12;
  if (rows.length < 2 || !cols.every((c) => onGrid(c - cols[0], pitch)) || !rows.every((r) => onGrid(r - rows[0], rowPitch))) return null;
  const cells = [], nx = Math.round((cols.at(-1) - cols[0]) / pitch), ny = Math.round((rows.at(-1) - rows[0]) / rowPitch);
  // Una fila y una columna de más por cada lado: los retratos cortados no muestran su nombre
  for (let r = -1; r <= ny + 1; r++) for (let c = -1; c <= nx + 1; c++) cells.push({ id: names.find((n) => Math.abs(n.x - cols[0] - c * pitch) < pitch / 3 && Math.abs(n.y - rows[0] - r * rowPitch) < rowPitch / 3)?.id, x: cols[0] + c * pitch - 66.5 * u, y: rows[0] + r * rowPitch - 148 * u, size: 133 * u });
  return { cells, step: 4 * u };
}

export const N = 32; // los retratos se comparan reducidos a 32x32

// Parecido (-1 a 1) entre un recorte y un retrato oficial, solo donde el retrato es opaco y sin el icono del elemento
export function likeness(crop, avatar) {
  const idx = [];
  for (let i = 0; i < N * N; i++) if (avatar[i * 4 + 3] > 200 && !(i % N < 9 && i < 9 * N)) idx.push(i * 4, i * 4 + 1, i * 4 + 2);
  let mx = 0, my = 0, xy = 0, xx = 0, yy = 0;
  for (const i of idx) { mx += crop[i]; my += avatar[i]; }
  mx /= idx.length; my /= idx.length;
  for (const i of idx) { const a = crop[i] - mx, b = avatar[i] - my; xy += a * b; xx += a * a; yy += b * b; }
  return xy / Math.sqrt(xx * yy || 1);
}

// Brillo del recorte respecto al retrato oficial. El juego oscurece a los que no tienes:
// medido en capturas reales, 0,93-1,16 los obtenidos y 0,50-0,62 los demás.
export function isOwned(crop, avatar) {
  let c = 0, a = 0;
  for (let i = 0; i < N * N * 4; i += 4) if (avatar[i + 3] > 200) for (let j = 0; j < 3; j++) { c += crop[i + j]; a += avatar[i + j]; }
  return c / a > 0.78;
}

const ctx2d = () => new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
const pixels = (ctx, ...draw) => {
  ctx.clearRect(0, 0, N, N);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(...draw, 0, 0, N, N);
  return ctx.getImageData(0, 0, N, N).data;
};
// Sin img.decode(): espera a que la ventana se redibuje y se queda colgado si el juego la tapa
export const loadImage = (src) => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('No se pudo abrir la imagen.'));
  img.src = src;
});
let avatars;
const loadAvatars = () => (avatars ??= Promise.all(CHARACTERS.map(async (c) => {
  return { id: c.id, data: pixels(ctx2d(), await loadImage(`./avatars/${c.id}.png`)) };
})).catch((e) => { avatars = null; throw e; }));

// Devuelve los que tienes y los que salen oscurecidos.
// bmp: la captura; ocrWidth: ancho de la imagen que se pasó al lector, para convertir sus coordenadas
export async function readGallery(lines, bmp, ocrWidth) {
  const g = findGallery(lines);
  if (!g) return null;
  const k = bmp.width / ocrWidth, ctx = ctx2d(), owned = new Set(), missing = new Set(), list = await loadAvatars();
  for (const c of g.cells) {
    const best = new Map(); let mid;
    for (const dy of [-1, 0, 1]) {
      const x = c.x * k, y = (c.y + dy * g.step) * k, s = c.size * k;
      if (x < 0 || y < 0 || x + s > bmp.width || y + s > bmp.height) continue;
      const crop = pixels(ctx, bmp, x, y, s, s);
      if (!dy) mid = crop;
      for (const a of list) best.set(a.id, Math.max(best.get(a.id) ?? -1, likeness(crop, a.data)));
    }
    const [first, second] = [...best].sort((a, b) => b[1] - a[1]);
    const id = c.id ?? (first && first[1] > 0.8 && first[1] - second[1] > 0.15 ? first[0] : null);
    if (id && mid) (isOwned(mid, list.find((a) => a.id === id).data) ? owned : missing).add(id);
  }
  owned.add('traveler'); // toda cuenta lo tiene, y en la galería sale con el apodo del jugador
  return { owned: [...owned], missing: [...missing] };
}
