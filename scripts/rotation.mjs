// Traduce el código de rotación de gcsim a pasos [posición en el equipo, acciones]. Devuelve null ante cualquier cosa que no entienda.
import { resolveNames } from '../src/personal.js';
const SKIP = /^(wait|delay|sleep|walk|swap|set_|print|energy|target|options|pick_up_crystallize|let\b|\w+\s*=)/;

export function parseRotation(config, names) {
  const code = config.replace(/(#|\/\/).*/g, '').split(/^\s*active\s+/mi).at(-1).replace(/^[^;]*;/, '')
    .replace(/\bfor\s+(?:let\s+)?(\w+)\s*=[^{]*\{/g, 'for $1 = {'); // la cabecera del bucle lleva ';' dentro
  const known = resolveNames([...config.replace(/(#|\/\/).*/g, '').matchAll(/(?:^|;)\s*(\w+)\s+char\b/g)].map((m) => m[1]).concat(names), names);
  const who = (t) => known[t] ?? resolveNames([t], names)[t] ?? -1;
  const tokens = code.match(/[{}]|[^{};]+[;]?/g)?.map((t) => t.trim()).filter((t) => t && t !== ';') ?? [];
  let pos = 0;
  const block = (vars, out, active) => {
    let last = true;
    while (pos < tokens.length && tokens[pos] !== '}') {
      const t = tokens[pos++];
      if (tokens[pos] !== '{') { if (active) statement(t.replace(/;$/, '').trim(), out); continue; }
      pos++; // entra en el bloque
      const loop = t.match(/^for\s+(?:let\s+)?(\w+)\s*=/) , cond = t.match(/^(else\s+)?if\s+(.+)$/s);
      let inner = [], run = active, v = vars;
      if (loop) v = { ...vars, [loop[1]]: 1 }; // la segunda vuelta: rotación ya estabilizada
      else if (cond) { const c = test(cond[2], vars); run = active && c && !(cond[1] && last); last = cond[1] ? last || c : c; }
      else if (t === 'else') { run = active && !last; last = true; }
      else if (/^while\b/.test(t)) inner.wait = true;
      else throw new Error(t);
      const isLoop = !!loop && !vars.inLoop;
      block(isLoop ? { ...v, inLoop: true } : v, isLoop || inner.wait ? inner : out, run);
      if (tokens[pos++] !== '}') throw new Error('llaves');
      if (inner.wait && inner.length) throw new Error('while');
      if (loop && vars.inLoop) throw new Error('bucle anidado');
      if (isLoop) loops.push(inner);
    }
  };
  const test = (c, vars) => {
    const m = c.replace(/[()\s]/g, '').replace(/^!(\w+)$/, '$1==0').match(/^(\w+)(?:(==|!=|>=|<=|>|<)(\d+))?$/);
    if (!m || typeof vars[m[1]] !== 'number') throw new Error(c);
    const a = vars[m[1]], b = +m[3];
    return { undefined: !!a, '==': a === b, '!=': a !== b, '>=': a >= b, '<=': a <= b, '>': a > b, '<': a < b }[m[2]];
  };
  const statement = (s, out) => {
    if (!s || SKIP.test(s)) return;
    const [, name, rest] = s.match(/^(\w+)\s+(.+)$/s) ?? [], i = name ? who(name) : -1;
    if (i < 0) throw new Error(s);
    const acts = [];
    for (const raw of rest.split(/,(?![^[]*\])/)) {
      const [, a, opt, n] = raw.trim().match(/^(\w+)\s*(\[[^\]]*\])?\s*(?::\s*(\d+))?$/) ?? [], k = +(n ?? 1);
      const prev = acts.at(-1);
      if (a === 'attack') { if (prev && /^N\d+$/.test(prev)) acts[acts.length - 1] = `N${+prev.slice(1) + k}`; else acts.push(`N${k}`); }
      else if (a === 'charge') { if (prev && /^N\d+$/.test(prev) && k === 1) acts[acts.length - 1] += 'C'; else acts.push(k > 1 ? `${k} × C` : 'C'); }
      else if (a === 'skill') acts.push((/hold=[1-9]/.test(opt ?? '') ? 'E (mantener)' : 'E') + (k > 1 ? ` × ${k}` : ''));
      else if (a === 'burst') acts.push('Q');
      else if (a === 'dash') acts.push('esquivar');
      else if (a === 'jump') acts.push('saltar');
      else if (/^(high|low)_plunge$/.test(a)) acts.push('ataque en picado');
      else if (a === 'aim') acts.push(k > 1 ? `${k} × disparo cargado` : 'disparo cargado');
      else if (a !== 'walk') throw new Error(raw);
    }
    if (!acts.length) return;
    if (out.at(-1)?.[0] === i) out.at(-1)[1] += `, ${acts.join(', ')}`; else out.push([i, acts.join(', ')]);
  };
  const loops = [], flat = [];
  try { block({}, flat, true); if (pos !== tokens.length) return null; } catch { return null; }
  const real = loops.filter((l) => new Set(l.map((x) => x[0])).size >= 3);
  const out = real.length === 1 ? real[0] : null;
  return out && out.length <= 24 ? out : null;
}
