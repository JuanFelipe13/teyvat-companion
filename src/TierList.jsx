import { Fragment } from 'react';
import { charMap } from './logic.js';
import { TIER_CLASS } from './tiers.js';
import { TIER_DATE, TIER_ROLES, TIER_SITES, TIER_USAGE, TIERLIST, tierRows } from './tierlist.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import { ELEMENTS } from './ElementBadge.jsx';
import Tabs from './Tabs.jsx';

function Detail({ entry: e, owned, cons, onOpen }) {
  const mine = owned ? cons : null;
  const others = TIERLIST.filter((o) => o.key === e.key && o.role !== e.role);
  return (
    <div role="status" className="rounded-xl border border-slate-700 bg-slate-950/70 p-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-300">
      <p className="font-bold text-white text-base">{e.name} {!owned && <span className="text-xs font-normal text-slate-400">No lo tienes</span>}</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {e.votes.map((v) => <li key={v.site}>{v.site}: <b className="text-white">{v.tier}</b></li>)}
      </ul>
      {e.used && <p className="text-slate-400">Uso en el Abismo: <b className="text-slate-200">{e.used}</b></p>}
      {(e.cons > 0 || mine > 0) && <p>Puesto pensado para <b className="text-white">C{e.cons}</b>{mine != null && mine !== e.cons && <span className={mine < e.cons ? 'text-amber-200' : 'text-emerald-300'}>; el tuyo es C{mine} y rendirá {mine < e.cons ? 'menos' : 'más'}</span>}</p>}
      {others.length > 0 && <p>También: {others.map((o) => `${TIER_ROLES.find(([r]) => r === o.role)[1].toLowerCase()} (${o.tier})`).join(', ')}</p>}
      <button onClick={() => onOpen(e.id)} className="ml-auto px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold">Ver su build</button>
    </div>
  );
}

export default function TierList({ ownedIds, builds, ui, setUi, onOpen }) {
  const { role, mine, open } = ui, set = (x) => setUi({ ...ui, ...x });
  const rows = tierRows(role, mine ? ownedIds : null), empty = rows.every(([, list]) => !list.length);
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Tier list</h2>
        <p className="text-sm text-slate-400 mt-1">Los mejores personajes según {TIER_SITES.length} páginas. Pulsa uno para ver qué puesto le da cada una.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tabs label="Papel en el equipo" value={role} onChange={(r) => set({ role: r, open: null })} items={TIER_ROLES} />
        <Tabs label="Qué personajes ver" value={mine} onChange={(m) => set({ mine: m, open: null })} items={[[false, 'Todos'], [true, 'Los que tengo']]} />
      </div>
      {empty && <p className="text-sm text-slate-400">No tienes ningún personaje de este papel. Márcalos en Mis personajes.</p>}
      <div className="space-y-2">
        {rows.filter(([, list]) => list.length).map(([tier, list]) => {
          const picked = list.find((e) => e.key === open);
          return (
            <Fragment key={tier}>
              <section aria-label={`Puesto ${tier}`} className="flex rounded-2xl border border-slate-800 bg-slate-900/80 overflow-hidden">
                <h3 className={`w-16 shrink-0 flex items-center justify-center border-r text-2xl font-black ${TIER_CLASS[tier]}`}>{tier}</h3>
                <ul className="flex flex-wrap gap-1 p-2">
                  {list.map((e) => {
                    const owned = ownedIds.includes(e.id), el = ELEMENTS[e.element], Icon = el.icon;
                    return (
                      <li key={e.key}>
                        <button onClick={() => set({ open: open === e.key ? null : e.key })} aria-expanded={open === e.key} aria-label={`${e.name}, ${e.element}${e.cons ? `, C${e.cons}` : ''}${owned ? '' : ', no lo tienes'}`}
                          className={`w-[88px] px-0.5 py-1.5 rounded-xl flex flex-col items-center gap-1 ${open === e.key ? 'bg-slate-700' : 'hover:bg-slate-800'}`}>
                          <span className="relative">
                            <span className={owned ? '' : 'block opacity-45'}><CharacterAvatar character={charMap[e.id]} size="md" /></span>
                            <span className="absolute -top-1 -left-1 p-0.5 rounded-full bg-slate-950"><Icon className={`w-3.5 h-3.5 ${el.color}`} aria-hidden="true" /></span>
                            {e.cons > 0 && <span className="absolute -bottom-1 -right-1.5 px-1 rounded bg-slate-950 border border-slate-600 text-xs font-bold text-slate-200">C{e.cons}</span>}
                          </span>
                          <span className={`w-full text-center text-xs leading-tight line-clamp-2 ${owned ? 'text-white' : 'text-slate-400'}`}>{e.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
              {picked && <Detail entry={picked} owned={ownedIds.includes(picked.id)} cons={builds[picked.id]?.cons} onOpen={onOpen} />}
            </Fragment>
          );
        })}
      </div>
      <p className="text-xs text-slate-400 max-w-[80ch]">Atenuados, los que no tienes. C1, C6...: constelación con la que se valoró. El puesto es la media de {TIER_SITES.map((s, i) => <Fragment key={s.site}>{i > 0 && (i === TIER_SITES.length - 1 ? ' y ' : ', ')}<a href={s.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">{s.site}</a> ({s.version})</Fragment>)}. El uso en el Abismo y Stygian Onslaught es de <a href={TIER_USAGE.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">{TIER_USAGE.site}</a> ({TIER_USAGE.version}), de S (los más usados) a D, y no cambia el puesto. Leído el {new Date(`${TIER_DATE}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })}. Un buen equipo cuenta más que el puesto de cada uno.</p>
    </div>
  );
}
