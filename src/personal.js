// Sustituye, en la simulación publicada de un equipo, el equipamiento estándar por el del jugador.
const ALIAS = { childe: 'tartaglia', shogun: 'raidenshogun', ei: 'raidenshogun', xl: 'xiangling', xq: 'xingqiu', amy: 'fischl', fish: 'fischl' };

// Relaciona cada apodo del código con la posición de su personaje; el último que quede suelto sale por descarte
export function resolveNames(tokens, names) {
  const map = {};
  for (const t of tokens) {
    const n = ALIAS[t] ?? t, hit = names.includes(n) ? [names.indexOf(n)] : names.flatMap((x, i) => (n.length > 1 && x.includes(n) ? [i] : []));
    if (hit.length === 1) map[t] = hit[0];
  }
  const loose = [...new Set(tokens)].filter((t) => !(t in map)), free = names.map((_, i) => i).filter((i) => !Object.values(map).includes(i));
  if (loose.length === 1 && free.length === 1) map[loose[0]] = free[0];
  return map;
}

const KEY = {
  'Vida plana': 'hp', 'ATQ plano': 'atk', 'DEF plana': 'def', 'Vida%': 'hp%', 'ATQ%': 'atk%', 'DEF%': 'def%', 'Maestría Elemental': 'em',
  'Recarga de Energía': 'er', 'Prob. CRIT': 'cr', 'Daño CRIT': 'cd', 'Bono Curación': 'heal', 'Bono Daño Físico': 'phys%',
  ...Object.fromEntries(['Pyro', 'Hydro', 'Electro', 'Cryo', 'Anemo', 'Geo', 'Dendro'].map((e) => [`Bono Daño ${e}`, `${e.toLowerCase()}%`]))
};
const FLAT = new Set(['hp', 'atk', 'def', 'em']);
const cap = (level, asc) => (level > 90 ? 100 : [20, 40, 50, 60, 70, 80, 90][asc] ?? 90);
export const simKey = (en) => en.toLowerCase().replace(/[^a-z0-9]/g, '');

// ponytail: el Viajero se queda con el equipo estándar (sus talentos dependen del elemento que lleve puesto)
export const usable = (id, b) => id !== 'traveler' && !!b?.weapon?.key && b.cons != null && b.artifacts.every((a) => a.mainValue != null);

// Con potential se conservan los artefactos estándar y solo cambian constelaciones y arma, todo a nivel 90 y talentos 9 o más.
// ids, names y std (arma y set estándar: {weapon, sets}) van en el orden del equipo; builds es lo leído del UID
export function personalConfig(config, ids, names, builds, std = [], { potential = false, iterations = 300 } = {}) {
  let cfg = config.replace(/(#|\/\/).*/g, '');
  const map = resolveNames([...cfg.matchAll(/(?:^|[;{}])\s*(\w+)\s+(?:char\b|add\s+\w+)/g)].map((m) => m[1]), names), mine = ids.map((id) => usable(id, builds[id])), done = new Set(), params = (s) => s?.match(/\+params\s*=\s*\[[^\]]*\]/)?.[0] ?? '';
  // Cargas iniciales y similares: se conservan si el jugador lleva la misma arma o el mismo set
  const kept = {};
  for (const m of cfg.matchAll(/(?:^|[;{}])\s*(\w+)\s+add\s+(weapon|set)\b([^;]*)(?=;)/g)) kept[`${map[m[1]]}${m[2]}`] ||= params(m[3]);
  const level = (o) => (potential ? `${Math.max(90, o.level)}/${cap(Math.max(90, o.level), 6)}` : `${o.level}/${cap(o.level, o.asc)}`);
  const own = (i) => {
    const b = builds[ids[i]], n = names[i], total = {}, sets = {};
    const weapon = `${n} add weapon="${b.weapon.key}" refine=${b.weapon.refine} lvl=${level(b.weapon)} ${std[i]?.weapon === b.weapon.key ? kept[`${i}weapon`] ?? '' : ''};`;
    if (potential) return weapon;
    for (const a of b.artifacts) {
      if (a.setKey) sets[a.setKey] = (sets[a.setKey] ?? 0) + 1;
      for (const [name, value] of [[a.mainStat, a.mainValue], ...a.substats.map((s) => [s.name, s.value])]) {
        const k = KEY[name];
        if (!k) throw new Error(`stat desconocida: ${name}`);
        total[k] = (total[k] ?? 0) + (FLAT.has(k) ? value : value / 100);
      }
    }
    return [weapon,
      ...Object.entries(sets).map(([k, c]) => `${n} add set="${k}" count=${c} ${c >= 4 && std[i]?.sets?.[k] >= 4 ? kept[`${i}set`] ?? '' : ''};`),
      `${n} add stats ${Object.entries(total).map(([k, v]) => `${k}=${+v.toFixed(5)}`).join(' ') || 'hp=0'};`].join('\n');
  };
  cfg = cfg.split(/(?<=;)/).map((s) => {
    const m = s.match(/^((?:[^;]*[{}])?\s*)(\w+)\s+(char\b|add\s+\w+)([^;]*);$/);
    if (!m) return s;
    const i = map[m[2]];
    if (i == null) throw new Error(`personaje desconocido: ${m[2]}`);
    if (!mine[i]) return s;
    if (m[3] !== 'char') return potential && !/weapon/.test(m[3]) ? s : m[1];
    const b = builds[ids[i]], extra = params(m[4]);
    done.add(i);
    return `${m[1]}\n${names[i]} char lvl=${level(b)} cons=${b.cons} talent=${b.talents.map((t) => Math.max(potential ? 9 : 1, t)).join(',')} ${extra};\n${own(i)}`;
  }).join('');
  if (mine.some((m, i) => m && !done.has(i))) throw new Error('faltan personajes en la simulación');
  return /\biteration\s*=\s*\d+/.test(cfg) ? cfg.replace(/\biteration\s*=\s*\d+/, `iteration=${iterations}`) : `options iteration=${iterations};\n${cfg}`;
}
