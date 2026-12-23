import { CHARACTERS, SETS, WEAPONS } from './logic.js';
import guides from './builds.json' with { type: 'json' };
import stats from './stats.json' with { type: 'json' };

export const weaponByName = Object.fromEntries(WEAPONS.map((w) => [w.name, w]));
export const setByName = Object.fromEntries(SETS.map((s) => [s.es, s]));
export const weaponIcon = (name) => stats.icons.weapons[name] ?? null;
export const setIcon = (name) => stats.icons.sets[name] ?? null;

const SLOT = { Flor: 4, Pluma: 2, Reloj: 5, 'Cáliz': 1, Corona: 3 };
export const pieceIcon = (set, piece) => (setIcon(set) ? `reliquary/${setIcon(set).replace(/_\d$/, `_${SLOT[piece]}`)}` : null);

// ---------- Textos ----------
// Los textos traen marcas de color, enlaces y variantes por consola. Devuelve trozos { text, strong }.
export function clean(raw) {
  const text = String(raw ?? '').replace(/^#/, '').replace(/\\n/g, '\n').replace(/\{NON_BREAK_SPACE\}/g, '\u00a0')
    .replace(/\{LAYOUT_PC#([^{}]*)\}/g, '$1').replace(/\{LAYOUT_\w+#[^{}]*\}/g, '')
    .replace(/\{F#([^{}]*)\}\{M#[^{}]*\}|\{M#[^{}]*\}\{F#([^{}]*)\}/g, (_, a, b) => a ?? b)
    .replace(/\{\/?LINK[^{}]*\}|\{SPRITE[^{}]*\}/g, '');
  const out = [];
  let strong = 0;
  for (const part of text.split(/(<[^>]*>)/)) {
    if (/^<color/.test(part)) strong++;
    else if (part === '</color>') strong = Math.max(0, strong - 1);
    else if (part && !/^<[^>]*>$/.test(part)) out.push({ text: part, strong: strong > 0 });
  }
  return out;
}
export const plainText = (raw) => clean(raw).map((x) => x.text).join('');

const num = (v, digits) => v.toLocaleString('es', { maximumFractionDigits: digits });
// "Daño de habilidad|{param1:F1P}" con sus valores a un nivel → ['Daño de habilidad', '140,3%']
export function talentRows(promote, level) {
  const p = promote?.[level];
  return (p?.description ?? []).filter(Boolean).map((line) => {
    const [label, value = ''] = plainText(line).split('|');
    return [label, value.replace(/\{param(\d+):(\w+)\}/g, (_, i, f) => {
      const v = p.params[i - 1] ?? 0, digits = +(f.match(/F(\d)/)?.[1] ?? 0);
      return /P$/.test(f) ? `${num(v * 100, digits)}%` : num(v, digits);
    })];
  });
}

// ---------- Materiales ----------
const sum = (steps) => {
  const total = {};
  for (const s of steps) {
    for (const [id, n] of Object.entries(s?.costItems ?? {})) total[id] = (total[id] ?? 0) + n;
    if (s?.coinCost) total[202] = (total[202] ?? 0) + s.coinCost;
  }
  return total;
};
const listed = (total, items) => Object.entries(total).map(([id, n]) => ({ id, n, name: items?.[id]?.name ?? 'Material', icon: items?.[id]?.icon ?? null, rank: items?.[id]?.rank ?? 1 })).sort((a, b) => (a.id === '202') - (b.id === '202') || b.rank - a.rank || b.n - a.n);
export const ascensionCost = (d) => listed(sum(d.upgrade?.promote ?? []), d.items);
export const talentCost = (d) => {
  const t = Object.values(d.talent ?? {}).find((x) => x.promote);
  return t ? listed(sum(Object.values(t.promote).filter((p) => p.level <= 10)), d.items) : [];
};
const DAYS = { monday: 'lunes', tuesday: 'martes', wednesday: 'miércoles', thursday: 'jueves', friday: 'viernes', saturday: 'sábado', sunday: 'domingo' };
export const sources = (d) => (d.source ?? []).filter((s) => !/\{\d/.test(s.name)).map((s) => ({ name: plainText(s.name), days: s.days?.length ? new Intl.ListFormat('es').format(s.days.map((x) => DAYS[x] ?? x)) : null }));

// ---------- Armas ----------
export function weaponStats(name, level) {
  const w = stats.weapons[name];
  if (!w) return null;
  const max = w.promote.at(-1)[0], l = Math.min(level, max), step = w.promote.find((p) => l <= p[0]), at = ([v, curve]) => v * stats.curves[curve][l - 1];
  return { level: l, max, atk: Math.round(at(w.base[1]) + step[2]), sub: w.sub ? [w.sub[0], at([w.sub[1], w.sub[2]])] : null };
}
// Texto del efecto en cada refinamiento, de R1 a R5
export const refinements = (d) => { const a = Object.values(d.affix ?? {})[0]; return a ? { name: a.name, texts: Object.values(a.upgrade) } : null; };

// ---------- A quién le sirve ----------
export const setNames = (label) => label.split(' + ').map((x) => x.replace(/^\d /, ''));
const rankIn = (id, match) => Math.min(...(guides[id]?.builds ?? []).map((b) => { const i = match(b); return i < 0 ? Infinity : i; }), Infinity);
const usersOf = (match) => CHARACTERS.map((c) => ({ id: c.id, rank: rankIn(c.id, match) + 1 })).filter((x) => x.rank < Infinity).sort((a, b) => a.rank - b.rank);
export const weaponUsers = (name) => usersOf((b) => b.weapons.findIndex((w) => w.name === name));
export const setUsers = (name) => usersOf((b) => b.sets.findIndex((s) => setNames(s.name).includes(name)));
