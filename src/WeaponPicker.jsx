import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { norm, WEAPONS } from './logic.js';

const collator = (a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name, 'es');

// Buscador de armas. La lista usa la capa superior del navegador (popover), así que ningún contenedor con scroll la corta.
export default function WeaponPicker({ char, value, onChange }) {
  const id = useId(), anchor = `--arma-${id.replace(/\W/g, '')}`;
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [stars, setStars] = useState(null), [active, setActive] = useState(0);
  const input = useRef(null), pop = useRef(null);
  const best = char.guide?.weapons ?? [];
  const list = useMemo(() => {
    const q = norm(query), all = WEAPONS.filter((w) => w.type === char.weapon && w.rarity > 2 && (!stars || w.rarity === stars) && (norm(w.name).includes(q) || norm(w.en ?? '').includes(q)));
    return [...best.map((n) => all.find((w) => w.name === n)).filter(Boolean), ...all.filter((w) => !best.includes(w.name)).sort(collator)];
  }, [char, query, stars]);
  const at = Math.min(active, list.length - 1);

  useEffect(() => { if (open) pop.current.showPopover(); else pop.current.hidePopover(); }, [open]);
  useEffect(() => { if (open) pop.current.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [open, at, list]);

  const show = () => { if (!open) { setQuery(''); setActive(0); setOpen(true); } };
  const pick = (name) => { onChange(name); setOpen(false); };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) show();
      else if (list.length) setActive((at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length);
    } else if (e.key === 'Enter' && open) { e.preventDefault(); if (list[at]) pick(list[at].name); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };

  return (
    <div className="text-xs text-slate-400 space-y-1" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="block">Arma</label>
      <div className="relative" style={{ anchorName: anchor }}>
        <input ref={input} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-lista`} aria-autocomplete="list" aria-activedescendant={open && list.length ? `${id}-${list[at].id}` : undefined}
          autoComplete="off" spellCheck={false} placeholder={value || 'Escribe para buscar un arma'} value={open ? query : value ?? ''}
          onClick={show} onKeyDown={onKeyDown} onChange={(e) => { setQuery(open ? e.target.value : e.nativeEvent.data ?? ''); setActive(0); setOpen(true); }}
          className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3 pr-16 py-2 text-sm text-white placeholder:text-slate-400" />
        {value && <button type="button" aria-label="Quitar arma" title="Quitar arma" onClick={() => { pick(null); input.current.focus(); }} className="absolute right-8 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>}
        <ChevronDown aria-hidden className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" />
      </div>
      <div role="group" aria-label="Filtrar armas por rareza" className="flex gap-1.5 pt-1">
        {[5, 4, 3].map((n) => (
          <button key={n} type="button" aria-pressed={stars === n} aria-label={`Solo armas de ${n} estrellas`} onClick={() => { show(); setStars(stars === n ? null : n); setActive(0); input.current.focus(); }}
            className={`px-2 py-0.5 rounded-lg border font-bold ${stars === n ? 'bg-amber-400/20 border-amber-400/60 text-amber-300' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}>{n}★</button>
        ))}
      </div>
      <div ref={pop} popover="manual" onMouseDown={(e) => e.preventDefault()}
        style={{ positionAnchor: anchor, positionArea: 'bottom span-right', positionTryFallbacks: 'flip-block', width: 'anchor-size(width)', minWidth: 260, inset: 'auto', margin: '4px 0' }}
        className="max-h-72 overflow-y-auto bg-slate-950 border border-slate-700 rounded-xl p-1 text-sm text-white shadow-xl">
        <ul id={`${id}-lista`} role="listbox" aria-label={`Armas para ${char.name}`}>
          {open && list.map((w, i) => (
            <li key={w.id} id={`${id}-${w.id}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setActive(i)} onClick={() => pick(w.name)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer ${i === at ? 'bg-slate-800' : ''}`}>
              <span className={`text-xs font-bold ${w.rarity === 5 ? 'text-amber-300' : w.rarity === 4 ? 'text-purple-300' : 'text-sky-300'}`}>{w.rarity}★</span>
              <span className="flex-1">{w.name}{w.name === value && <span className="text-xs text-slate-400"> (la que lleva)</span>}</span>
              {best.includes(w.name) && <span className="text-[11px] font-bold text-emerald-300">Recomendada</span>}
            </li>
          ))}
        </ul>
        {open && !list.length && <p role="status" className="px-2.5 py-2 text-slate-400">Ningún arma coincide. Prueba con otro nombre o quita el filtro de estrellas.</p>}
      </div>
    </div>
  );
}
