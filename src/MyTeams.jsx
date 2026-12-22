import { useMemo, useState } from 'react';
import { BookmarkPlus, ChevronDown, ChevronUp, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { CHARACTERS, charMap, norm } from './logic.js';
import { addTeam, reviewTeam, SCORE_PARTS, teamId } from './myteams.js';
import { TIER_CLASS } from './tiers.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import BuildDetails from './BuildDetails.jsx';

export { addTeam };

const scoreColor = (s) => (s === null ? 'text-slate-400' : s >= 75 ? 'text-emerald-300' : s >= 50 ? 'text-amber-300' : 'text-rose-300');
const MARK = { true: ['✓', 'text-emerald-300', 'Bien'], false: ['✗', 'text-rose-300', 'Por mejorar'], null: ['?', 'text-amber-300', 'Sin leer'] };
const button = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold';

// Para "Guardar en Mis Teams" desde Equipos Recomendados
export function SaveTeamButton({ teams, setTeams, members, name }) {
  const saved = teams.some((t) => t.id === teamId(members));
  return (
    <button disabled={saved} onClick={() => setTeams((all) => addTeam(all, members, name))} className={`${button} bg-slate-800 border border-slate-700 text-sky-300 enabled:hover:bg-slate-700 disabled:text-slate-400`}>
      <BookmarkPlus className="w-4 h-4" /> {saved ? 'Guardado en Mis Teams' : 'Guardar en Mis Teams'}
    </button>
  );
}

function NewTeam({ ownedIds, teams, setTeams, onDone }) {
  const [picked, setPicked] = useState([]), [query, setQuery] = useState(''), [name, setName] = useState(''), [all, setAll] = useState(!ownedIds.length);
  const q = norm(query), repeated = picked.length === 4 && teams.find((t) => t.id === teamId(picked));
  const list = CHARACTERS.filter((c) => (all || ownedIds.includes(c.id)) && (norm(c.name).includes(q) || norm(c.element ?? '').startsWith(q))).sort((a, b) => a.name.localeCompare(b.name));
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 4 ? [...p, id] : p));
  const save = (e) => {
    e.preventDefault();
    if (picked.length !== 4 || repeated) return;
    setTeams((t) => addTeam(t, picked, name));
    onDone(teamId(picked));
  };
  return (
    <form onSubmit={save} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
      <h3 className="font-bold text-white">Nuevo equipo</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => picked[i] ? (
          <button type="button" key={i} onClick={() => toggle(picked[i])} aria-label={`Quitar a ${charMap[picked[i]].name}`} className="flex items-center gap-2 p-2 rounded-xl bg-amber-400/15 border border-amber-400/60 text-left">
            <CharacterAvatar character={charMap[picked[i]]} size="xs" rounded="rounded-lg" />
            <span className="flex-1 text-xs font-bold text-white truncate">{charMap[picked[i]].name}</span><X className="w-4 h-4 text-slate-300" />
          </button>
        ) : <div key={i} className="p-2 h-14 rounded-xl border border-dashed border-slate-700 text-xs text-slate-400 flex items-center justify-center">Personaje {i + 1}</div>)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="text-xs text-slate-400 space-y-1">
          <span className="flex items-center gap-1"><Search className="w-3 h-3" /> Buscar por nombre o elemento</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); const c = list.find((x) => !picked.includes(x.id)); if (q && c && picked.length < 4) { toggle(c.id); setQuery(''); } } }}
            autoFocus placeholder="Escribe y pulsa Enter para añadir el primero" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </label>
        <label className="text-xs text-slate-400 space-y-1">
          <span className="block">Nombre del equipo (opcional)</span>
          <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="accent-amber-400" /> Mostrar también los personajes que no tengo</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 max-h-72 overflow-y-auto pr-1">
        {list.map((c) => (
          <button type="button" key={c.id} onClick={() => toggle(c.id)} aria-pressed={picked.includes(c.id)} disabled={picked.length === 4 && !picked.includes(c.id)}
            className={`flex items-center gap-2 p-1.5 rounded-xl border text-left disabled:opacity-40 ${picked.includes(c.id) ? 'bg-amber-400/15 border-amber-400/60' : 'bg-slate-950/60 border-slate-800 enabled:hover:bg-slate-800'}`}>
            <CharacterAvatar character={c} size="xs" rounded="rounded-lg" /><span className="text-xs font-bold text-white truncate">{c.name}</span>
          </button>
        ))}
        {!list.length && <p className="col-span-full text-sm text-slate-400">{q ? `Ningún personaje coincide con "${query}".` : 'Aún no has marcado personajes en Mi Roster.'}{!all && ' Prueba a mostrar también los que no tienes.'}</p>}
      </div>
      {repeated && <p role="alert" className="text-xs text-amber-200">Ya tienes este equipo guardado como "{repeated.name}".</p>}
      <div className="flex gap-2">
        <button disabled={picked.length !== 4 || !!repeated} className={`${button} bg-amber-400 text-slate-950 disabled:opacity-40`}>Guardar equipo</button>
        <button type="button" onClick={() => onDone(null)} className={`${button} bg-slate-800 text-slate-200`}>Cancelar</button>
      </div>
    </form>
  );
}

function Check({ ok, label, children }) {
  const [sign, color, title] = MARK[ok];
  return <p><span role="img" aria-label={title} title={title} className={`font-black ${color}`}>{sign}</span> <b className="text-slate-200">{label}:</b> {children}</p>;
}

function Member({ m, guide, published, onAddGear }) {
  const [open, setOpen] = useState(false);
  const { er, weapon, level, setInfo } = m, worn = setInfo.parts.map((s) => `${s.have} de ${s.need} ${s.set}`).join(' y ');
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 text-xs text-slate-300">
      <div className="flex items-center gap-3">
        <CharacterAvatar character={charMap[m.id]} size="sm" />
        <div className="flex-1 min-w-0">
          <h4 className="text-base font-bold text-white">{m.name}</h4>
          <p className="text-slate-400">{charMap[m.id].guide.role}</p>
        </div>
        <p className={`text-xl font-black ${scoreColor(m.score)}`}>{m.score ?? '?'}<span className="text-[11px] font-normal text-slate-400"> / 100</span></p>
      </div>
      <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1">
        <p className="font-bold text-amber-300">En este equipo: {m.build.name}</p>
        <p>{m.why}</p>
        <p><b className="text-slate-200">Debería llevar:</b> {m.set.name}{m.set.why && `. ${m.set.why}`}</p>
        {m.swap && <p className="text-sky-300">{m.swap}</p>}
        {(published?.w || published?.s) && <p className="text-slate-400">En la versión publicada lleva: {[published.w, published.s].filter(Boolean).join(' • ')}</p>}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {m.pieces.map((p) => (
          <div key={p.piece} title={p.artifact ? [`${p.piece}: ${p.artifact.mainStat}`, p.artifact.set, ...p.tips].filter(Boolean).join('\n') : undefined} className={`rounded-lg border p-1.5 text-center ${p.artifact ? 'border-slate-700 bg-slate-950/60' : 'border-dashed border-slate-700'}`}>
            <p className="text-slate-400">{p.piece}</p>
            <p><span className={`inline-block px-1.5 rounded border font-black ${TIER_CLASS[p.tier]}`}>{p.status === 'empty' ? 'Vacío' : p.tier}</span></p>
            {p.artifact && <p className={`text-[10px] leading-tight mt-0.5 ${p.mainOk ? 'text-slate-300' : 'text-rose-300'}`}>{p.artifact.mainStat}{!p.mainOk && ' ✗'}</p>}
          </div>
        ))}
      </div>
      <div className="space-y-1">
        <Check ok={setInfo.ok} label="Set">{setInfo.ok ? `${setInfo.name} completo` : setInfo.ok === null ? `sin datos suficientes${worn && `; leído: ${worn}`}` : worn}</Check>
        <Check ok={er.ok} label="Recarga">{er.min === null ? 'esta build no pide una cifra' : `${er.now ? `${er.now}%` : 'sin leer'}, pide ${er.min === er.max ? `${er.min}%` : `de ${er.min}% a ${er.max}%`}`}</Check>
        <Check ok={weapon.ok} label="Arma">{weapon.name ? (weapon.rank ? `${weapon.name}, opción ${weapon.rank} de ${weapon.options.length}` : `${weapon.name}, fuera de las recomendadas`) : `sin leer; la mejor es ${weapon.best}`}</Check>
        <Check ok={level.up === null ? null : !level.up} label="Nivel">{level.text} {level.why && <span className="text-slate-400">{level.why}{level.estimated && ' (estimación nuestra)'}</span>}</Check>
      </div>
      <div className="flex flex-wrap gap-4">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="text-sky-400 font-bold hover:underline">{open ? 'Ocultar la build' : 'Ver la build completa'}</button>
        <button onClick={() => onAddGear(m.id)} className="text-sky-400 font-bold hover:underline">{m.pieces.some((p) => p.status === 'unknown') ? 'Añadir artefactos' : 'Ver sus artefactos'}</button>
      </div>
      {open && (
        <div className="border-t border-slate-800 pt-3 space-y-3">
          <BuildDetails charId={m.id} build={m.build} level={guide?.level} />
          {guide?.tips?.length > 0 && <ul className="list-disc pl-4 space-y-1">{guide.tips.map((t) => <li key={t}>{t}</li>)}</ul>}
          {guide?.sources?.length > 0 && <p className="text-slate-400">Fuentes: {guide.sources.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline mr-3">{new URL(u).hostname.replace('www.', '')}</a>)}</p>}
        </div>
      )}
    </div>
  );
}

function Detail({ review, guides, onAddGear }) {
  const { match, members } = review, [all, setAll] = useState(false);
  const shown = all ? review.priorities : review.priorities.slice(0, 5);
  return (
    <div className="p-4 border-t border-slate-800 bg-slate-950/40 space-y-5 text-sm text-slate-300">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-amber-400">Lo primero que cambiaría</h4>
          {shown.length > 0 && <ol className="space-y-1.5 list-decimal pl-5">{shown.map((p) => <li key={p.text}>{p.text}</li>)}</ol>}
          {review.priorities.length > 5 && <button onClick={() => setAll(!all)} aria-expanded={all} className="text-xs font-bold text-sky-400 hover:underline">{all ? 'Ver menos' : `Ver las ${review.priorities.length}`}</button>}
          {!review.priorities.length && <p>{review.scored ? 'Nada urgente con lo que se ha leído.' : 'Primero hay que leer sus artefactos: sin ellos no se puede juzgar el equipo.'}</p>}
          {review.missing.length > 0 && (
            <div className="text-xs bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 space-y-1">
              <p className="font-bold text-amber-200">Datos que faltan (no bajan la nota)</p>
              {review.missing.map((x) => <p key={x.charId}>{x.text}. {x.gear && <button onClick={() => onAddGear(x.charId)} className="text-sky-400 font-bold hover:underline">Añadir</button>}</p>)}
              <p className="text-slate-300">Los artefactos, el arma y el nivel se añaden en Mis Artefactos. La recarga solo se lee al sincronizar tu UID con el personaje en la vitrina.</p>
            </div>
          )}
        </section>
        <section className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-sky-400">El equipo en general</h4>
          {review.resonances.map((r) => <p key={r.name}><b className="text-white">{r.name}.</b> {r.effect}</p>)}
          {!review.resonances.length && <p>Sin resonancia elemental.</p>}
          {review.notes.map((n) => <p key={n}>{n}</p>)}
          {match ? (
            <p>Es un equipo publicado{match.dps && <>, de unos <b className="text-white">{(Math.round(match.dps.value / 1000) * 1000).toLocaleString('es')} DPS</b> según {match.dps.site}{match.dps.beta && ' (beta)'}. No es tu daño</>}. Ver en: {match.sources.map((s) => <a key={s.site} href={s.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline mr-3">{s.site}</a>)}</p>
          ) : <p>Ninguna de las páginas que consultamos publica este equipo exacto.</p>}
          <p className="text-xs text-slate-400">La nota mide tu equipamiento, no el daño: {Object.values(SCORE_PARTS).map(([n, w]) => `${n.toLowerCase()} ${w}%`).join(', ')}. Se ha podido leer el {review.coverage}% de esos datos.</p>
        </section>
      </div>
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {members.map((m) => <Member key={m.id} m={m} guide={guides?.[m.id]} published={match?.gear?.[match.members.indexOf(m.id)]} onAddGear={onAddGear} />)}
      </section>
      <section className="space-y-2">
        <h4 className="text-xs font-bold uppercase text-sky-400">{review.estimated ? 'Rotación orientativa' : 'Rotación publicada'}</h4>
        {review.estimated && <p className="text-xs text-slate-400">Nadie ha publicado la rotación de este equipo: este orden sale de los roles de cada uno. Ajústalo a lo que duren sus habilidades.</p>}
        <ol className="space-y-1.5">
          {review.rotation.map((s, i) => (
            <li key={i} className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-lg p-2.5">
              <span className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 flex items-center justify-center shrink-0">{i + 1}</span>
              <CharacterAvatar character={charMap[s.member]} size="xs" rounded="rounded-lg" />
              <div className="min-w-0"><p className="text-xs font-bold text-white">{charMap[s.member].name} <span className="font-mono text-sky-400">• {s.action}</span></p>{s.note && <p className="text-[11px] text-slate-400">{s.note}</p>}</div>
            </li>
          ))}
        </ol>
        <p className="text-[11px] text-slate-400">E = Habilidad Elemental, Q = Definitiva, N = ataque básico, C = ataque cargado.</p>
      </section>
    </div>
  );
}

function TeamRow({ team, ownedIds, builds, guides, setTeams, onAddGear, open, onToggle }) {
  const review = useMemo(() => reviewTeam(team, { builds, guides }), [team, builds, guides]);
  const [mode, setMode] = useState(null), [name, setName] = useState(team.name);
  const rename = (e) => { e.preventDefault(); const n = name.trim(); if (n) setTeams((all) => all.map((t) => (t.id === team.id ? { ...t, name: n } : t))); setMode(null); };
  return (
    <li className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-4 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-52">
          {mode === 'rename' ? (
            <form onSubmit={rename} className="flex gap-2">
              <input autoFocus aria-label="Nombre del equipo" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setMode(null)} className="min-w-0 flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-sm text-white" />
              <button className={`${button} bg-amber-400 text-slate-950`}>Guardar</button>
            </form>
          ) : <h3 className="text-lg font-bold text-white break-words">{team.name}</h3>}
          <p className="text-xs text-slate-400"><b className={`text-sm ${scoreColor(review.score)}`}>{review.score === null ? 'Sin nota todavía' : `Nota ${review.score} de 100`}</b>{review.score !== null && review.scored < 4 && ` (solo ${review.scored} de 4 personajes con artefactos leídos)`}</p>
        </div>
        <div className="flex gap-1.5">
          {team.members.map((id) => <span key={id} title={ownedIds.includes(id) ? charMap[id].name : `${charMap[id].name} (te falta)`} className={ownedIds.includes(id) ? '' : 'opacity-40'}><CharacterAvatar character={charMap[id]} size="sm" rounded="rounded-xl" /></span>)}
        </div>
        <div className="flex gap-1">
          <button onClick={() => { setName(team.name); setMode('rename'); }} aria-label={`Cambiar el nombre de ${team.name}`} className="p-2 rounded-lg text-slate-300 hover:bg-slate-800"><Pencil className="w-4 h-4" /></button>
          <button onClick={() => setMode('delete')} aria-label={`Borrar ${team.name}`} className="p-2 rounded-lg text-rose-300 hover:bg-slate-800"><Trash2 className="w-4 h-4" /></button>
          <button onClick={onToggle} aria-expanded={open} className={`${button} bg-slate-800 text-white hover:bg-slate-700`}>{open ? 'Cerrar' : 'Analizar'} {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</button>
        </div>
      </div>
      {team.members.some((id) => !ownedIds.includes(id)) && <p className="px-4 pb-3 text-xs text-rose-300">Te falta: {team.members.filter((id) => !ownedIds.includes(id)).map((id) => charMap[id].name).join(', ')}</p>}
      {mode === 'delete' && (
        <div role="alertdialog" aria-label={`Borrar ${team.name}`} className="px-4 pb-4 flex flex-wrap items-center gap-2 text-sm text-slate-200">
          <p>¿Borrar "{team.name}"? Tus personajes y artefactos no se tocan.</p>
          <button onClick={() => setTeams((all) => all.filter((t) => t.id !== team.id))} className={`${button} bg-rose-500 text-white`}>Sí, borrar</button>
          <button autoFocus onClick={() => setMode(null)} className={`${button} bg-slate-800 text-slate-200`}>Cancelar</button>
        </div>
      )}
      {open && <Detail review={review} guides={guides} onAddGear={onAddGear} />}
    </li>
  );
}

export default function MyTeams({ ownedIds, builds, guides, teams, setTeams, onAddGear }) {
  const [creating, setCreating] = useState(false), [openId, setOpenId] = useState(null);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold text-white">Mis Teams</h2>
          <p className="text-sm text-slate-400 mt-1">Guarda los equipos que juegas y mira qué debería llevar cada personaje en ese equipo, hasta qué nivel subirlo y qué cambiar primero.</p>
        </div>
        {!creating && <button onClick={() => setCreating(true)} className={`${button} bg-amber-400 text-slate-950`}><Plus className="w-4 h-4" /> Nuevo equipo</button>}
      </div>
      {creating && <NewTeam ownedIds={ownedIds} teams={teams} setTeams={setTeams} onDone={(id) => { setCreating(false); if (id) setOpenId(id); }} />}
      {!teams.length && !creating && (
        <div className="border border-dashed border-slate-700 rounded-2xl p-8 text-center text-sm text-slate-300 space-y-1">
          <p className="font-bold text-white">Aún no has guardado ningún equipo</p>
          <p>{ownedIds.length ? 'Pulsa "Nuevo equipo" y elige los 4 personajes que sueles jugar.' : 'Marca primero tus personajes en Mi Roster. También puedes crear un equipo con personajes que no tienes para ver qué necesitaría.'}</p>
        </div>
      )}
      <ul className="space-y-3">
        {teams.map((t) => <TeamRow key={t.id} team={t} ownedIds={ownedIds} builds={builds} guides={guides} setTeams={setTeams} onAddGear={onAddGear} open={openId === t.id} onToggle={() => setOpenId(openId === t.id ? null : t.id)} />)}
      </ul>
    </div>
  );
}
