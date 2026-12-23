import data from './stats.json' with { type: 'json' };
import { isRead, PIECES, setCounts } from './logic.js';

// Estadística principal de una pieza de 5★ a +20; a +0 vale el 15 %
const MAIN = { 'Vida plana': 4780, 'ATQ plano': 311, 'Vida%': 46.6, 'ATQ%': 46.6, 'DEF%': 58.3, 'Maestría Elemental': 186.5, 'Recarga de Energía': 51.8, 'Prob. CRIT': 31.1, 'Daño CRIT': 62.2 };
const at = ([init, curve], level) => init * data.curves[curve][level - 1];
// Justo en el tope de un ascenso (por ejemplo 80) se supone ya ascendido, salvo que el UID diga otra cosa
const step = (promote, level, asc) => {
  const fits = (p, i) => p && level <= p[0] && (i === 0 || level >= promote[i - 1][0]);
  if (asc != null && fits(promote[asc], asc)) return promote[asc];
  return promote.findLast(fits) ?? promote.at(-1);
};

// Suma desde cero: personaje + arma + artefactos + bonos fijos de 2 piezas. No incluye efectos que se activan al combatir.
function compute(id, b) {
  const c = data.characters[id], w = b.weapon && data.weapons[b.weapon.name];
  if (!c) return null;
  const sum = { 'Prob. CRIT': 5, 'Daño CRIT': 50, 'Recarga de Energía': 100 }, add = (k, v) => { sum[k] = (sum[k] ?? 0) + (Number(v) || 0); };
  const level = b.level || 90, p = step(c.promote, level, b.level ? b.asc : null), base = c.base.map((x, i) => at(x, level) + p[i + 1]);
  if (p[4]) add(...p[4]);
  if (w) {
    const wl = b.weapon.level || Math.min(90, w.promote.at(-1)[0]), wp = step(w.promote, wl, b.weapon.level ? b.weapon.asc : null);
    base[1] += at(w.base[1], wl) + wp[2];
    if (w.sub) add(w.sub[0], at([w.sub[1], w.sub[2]], wl));
  }
  for (const a of b.artifacts) {
    add(a.mainStat, a.mainValue ?? (MAIN[a.mainStat] ?? 0) * (0.15 + 0.85 * ((a.level ?? 20) / 20)));
    for (const s of a.substats) add(s.name, s.value);
  }
  for (const [set, n] of Object.entries(setCounts(b))) if (n >= 2 && data.sets[set]) add(...data.sets[set]);
  const full = (i, k, flat) => base[i] * (1 + (sum[k] ?? 0) / 100) + (sum[flat] ?? 0);
  return { hp: full(0, 'Vida%', 'Vida plana'), atk: full(1, 'ATQ%', 'ATQ plano'), def: full(2, 'DEF%', 'DEF plana'), em: sum['Maestría Elemental'] ?? 0, cr: sum['Prob. CRIT'], cd: sum['Daño CRIT'], er: sum['Recarga de Energía'] };
}

// Totales de un personaje. `missing`: lo que falta o se ha supuesto; `sure`: no falta nada
export function totals(id, b) {
  if (!b) return null;
  const from = b.synced; // cómo estaba al leer el UID, si después se cambió algo
  let raw;
  if (!from && isRead(b)) raw = b.stats;
  else {
    raw = compute(id, b);
    const then = from && compute(id, from);
    // Los datos del juego incluyen también los efectos fijos del arma: se conserva esa diferencia si el arma sigue siendo la misma
    if (raw && then && from.weapon?.name === b.weapon?.name) raw = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v + (from.stats[k] ?? then[k]) - then[k]]));
  }
  if (!raw) return null;
  const missing = [], gone = PIECES.filter((p) => !b.artifacts.some((a) => a.piece === p));
  if (gone.length) missing.push(`sin contar ${gone.join(', ')}`);
  if (!b.weapon) missing.push('sin arma');
  else if (!data.weapons[b.weapon.name]) missing.push('sin datos de esta arma');
  else if (!b.weapon.level) missing.push('arma supuesta a nivel máximo');
  if (!b.level) missing.push('personaje supuesto a nivel 90');
  return { stats: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, ['cr', 'cd', 'er'].includes(k) ? +v.toFixed(1) : Math.round(v)])), missing, sure: !missing.length };
}
