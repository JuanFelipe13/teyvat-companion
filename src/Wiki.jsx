import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import { CHARACTERS, charMap, norm, SETS, WEAPONS } from './logic.js';
import { ascensionCost, clean, refinements, setByName, setIcon, setNames, setUsers, sources, talentCost, talentRows, weaponByName, weaponIcon, weaponStats, weaponUsers } from './wiki.js';
import stats from './stats.json' with { type: 'json' };
import CharacterAvatar from './CharacterAvatar.jsx';

// Cualquier parte de la app puede abrir una ficha: useWiki()('weapon', 'Luz del Segador')
export const WikiContext = createContext(() => {});
export const useWiki = () => useContext(WikiContext);
const known = { character: (id) => !!charMap[id], weapon: (n) => !!weaponByName[n], set: (n) => !!setByName[n], material: () => true };

// Nombre pulsable. Si no está en la wiki se queda en texto normal.
export function WikiLink({ kind, id, children, className = '' }) {
  const open = useWiki(), label = children ?? (kind === 'character' ? charMap[id]?.name : id);
  if (!known[kind](id)) return label;
  return <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(kind, id); }} title="Ver su ficha" className={`text-left underline decoration-dotted decoration-slate-500 underline-offset-4 hover:decoration-solid hover:decoration-current ${className}`}>{label}</button>;
}
// "4 Emblema del Destino" o "2 Final del Gladiador + 2 Deceso del Cinabrio"
export const SetLinks = ({ label }) => label.split(' + ').map((part, i) => {
  const [, , name = part] = part.match(/^(\d )(.*)$/) ?? [];
  return <span key={part}>{i > 0 && ' + '}{setByName[name] ? <WikiLink kind="set" id={name}>{part}</WikiLink> : part}</span>;
});

const RARITY = { 1: 'border-slate-600', 2: 'border-emerald-500/60', 3: 'border-sky-400/60', 4: 'border-purple-400/60', 5: 'border-amber-400/70' };
export function WikiImage({ name, rarity, size = 'w-14 h-14', alt = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`shrink-0 inline-flex items-center justify-center overflow-hidden rounded-xl bg-slate-800 border-2 ${RARITY[rarity] ?? 'border-slate-600'} ${size}`}>
      {name && !failed ? <img src={`wiki://img/${name}.png`} alt={alt} loading="lazy" onError={() => setFailed(true)} className="w-full h-full object-contain" /> : <span aria-hidden="true" className="text-slate-400 text-xs">—</span>}
    </span>
  );
}
export const WeaponImage = ({ name, size }) => <WikiImage name={weaponIcon(name)} rarity={weaponByName[name]?.rarity} size={size} />;
// Con dos sets a medias se ven los dos, uno sobre otro
export const SetImages = ({ label, size }) => { const names = setNames(label).slice(0, 2); return <span className="shrink-0 inline-flex">{names.map((n, i) => <span key={n} className={`inline-flex ${i ? '-ml-5' : ''}`}><WikiImage name={setIcon(n) && `reliquary/${setIcon(n)}`} rarity={5} size={size} /></span>)}</span>; };
const Rich = ({ children }) => <p className="whitespace-pre-line leading-relaxed">{clean(children).map((x, i) => (x.strong ? <b key={i} className="font-semibold text-amber-200">{x.text}</b> : x.text))}</p>;
const Title = ({ children }) => <h4 className="text-xs font-bold uppercase text-slate-400">{children}</h4>;
const pill = (on) => `px-3 py-1.5 rounded-xl border text-xs font-bold ${on ? 'bg-amber-400 border-amber-400 text-slate-950' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'}`;

function Costs({ title, list }) {
  if (!list.length) return null;
  return (
    <section className="space-y-2">
      <Title>{title}</Title>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {list.map((x) => (
          <li key={x.id} className="flex items-center gap-2.5 bg-slate-950/60 border border-slate-800 rounded-xl p-2">
            <WikiImage name={x.icon} rarity={x.rank} size="w-10 h-10" />
            <span className="flex-1 min-w-0 text-white"><WikiLink kind="material" id={x.id}>{x.name}</WikiLink></span>
            <b className="text-amber-300">{x.n.toLocaleString('es')}</b>
          </li>
        ))}
      </ul>
      <p className="text-slate-400">Pulsa un material para ver dónde se consigue. No incluye los libros ni minerales de experiencia.</p>
    </section>
  );
}

function Users({ title, users, ownedIds }) {
  const [all, setAll] = useState(false);
  const sorted = [...users].sort((a, b) => ownedIds.includes(b.id) - ownedIds.includes(a.id) || a.rank - b.rank), shown = all ? sorted : sorted.slice(0, 12);
  return (
    <section className="space-y-2">
      <Title>{title}</Title>
      {!users.length && <p className="text-slate-400">No sale entre las recomendaciones de ninguna de nuestras guías.</p>}
      <ul className="flex flex-wrap gap-2">
        {shown.map(({ id, rank }) => (
          <li key={id} className={`flex items-center gap-2 pr-3 rounded-xl border ${ownedIds.includes(id) ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-slate-950/60 border-slate-800'}`}>
            <CharacterAvatar character={charMap[id]} size="xs" rounded="rounded-lg" />
            <span><span className="font-bold text-white"><WikiLink kind="character" id={id} /></span><span className="block text-slate-400">{rank === 1 ? 'su mejor opción' : `opción ${rank}`}</span></span>
          </li>
        ))}
      </ul>
      {users.length > 12 && <button onClick={() => setAll(!all)} className="text-sky-400 font-bold hover:underline">{all ? 'Ver menos' : `Ver los ${users.length}`}</button>}
      {users.length > 0 && <p className="text-slate-400">En verde, los que ya tienes.</p>}
    </section>
  );
}

// Descarga una ficha y enseña cómo va
function usePage(kind, id) {
  const [state, setState] = useState({}), [attempt, setAttempt] = useState(0), key = `${kind}-${id}`;
  useEffect(() => {
    let alive = true;
    window.teyvat.wiki(kind, String(id)).catch(() => ({ error: 'No se pudo abrir la ficha.' })).then((r) => alive && setState({ key, ...r }));
    return () => { alive = false; };
  }, [key, attempt]);
  const mine = state.key === key ? state : {};
  const status = mine.data ? null : mine.error
    ? <div role="alert" className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-3"><p>{mine.error}</p><button onClick={() => { setState({}); setAttempt((n) => n + 1); }} className={pill(true)}>Reintentar</button></div>
    : <p role="status" className="text-slate-400">Cargando la ficha...</p>;
  return [mine.data, status];
}

const TALENT_KIND = ['Ataque Normal', 'Habilidad Elemental', 'Habilidad Definitiva'];
function Talent({ t, label }) {
  const [level, setLevel] = useState(t.promote ? 9 : null), rows = t.promote ? talentRows(t.promote, level) : [];
  return (
    <details open={!t.promote} className="bg-slate-950/60 border border-slate-800 rounded-xl p-3">
      <summary className="cursor-pointer text-sm font-bold text-white"><span className="inline-flex items-center gap-2.5 align-middle"><WikiImage name={t.icon} size="w-9 h-9" /><span>{t.name}<span className="block text-xs font-normal text-slate-400">{[label, t.cooldown > 0 && `espera ${t.cooldown} s`, t.cost > 0 && `cuesta ${t.cost} de energía`].filter(Boolean).join(' • ')}</span></span></span></summary>
      <div className="pt-3 space-y-3">
        <Rich>{t.description}</Rich>
        {rows.length > 0 && (
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-slate-400">Daño a nivel
              <select value={level} onChange={(e) => setLevel(+e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white">{Object.keys(t.promote).filter((n) => n <= 13).map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <dl className="divide-y divide-slate-800">{rows.map(([k, v], i) => <div key={i} className="flex justify-between gap-4 py-1"><dt>{k}</dt><dd className="font-bold text-white text-right">{v}</dd></div>)}</dl>
          </div>
        )}
      </div>
    </details>
  );
}

function CharacterCard({ id, builds, onOpenCharacter }) {
  const c = charMap[id];
  return (
    <>
      <Head image={<CharacterAvatar character={c} size="lg" />} title={c.name} text={[`${c.rarity}★`, c.element, c.weapon].filter(Boolean).join(' • ')} note={c.guide?.role}>
        <button onClick={() => onOpenCharacter(id)} className={`${pill(true)} inline-flex items-center gap-1.5`}>Ver su build <ArrowRight className="w-3.5 h-3.5" /></button>
      </Head>
      <CharacterInfo id={id} builds={builds} />
    </>
  );
}
// Habilidades, constelaciones y materiales: en la ficha y en la página del personaje
export function CharacterInfo({ id, builds }) {
  const c = charMap[id], traveler = id === 'traveler', [el, setEl] = useState('anemo'), [tab, setTab] = useState('talents');
  const [d, status] = usePage('avatar', traveler ? `10000007-${el}` : c.avatarId), cons = builds[id]?.cons;
  const talents = Object.values(d?.talent ?? {}), active = talents.filter((t) => t.type < 2), label = (t) => (t.type === 1 ? TALENT_KIND[2] : active.indexOf(t) === 0 ? TALENT_KIND[0] : active.indexOf(t) === 1 ? TALENT_KIND[1] : 'Movimiento especial');
  return (
    <>
      {traveler && <label className="flex items-center gap-2 text-slate-400">Elemento <select value={el} onChange={(e) => setEl(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white capitalize">{stats.travelers.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Partes de la ficha">{[['talents', 'Habilidades'], ['cons', 'Constelaciones'], ['costs', 'Con qué se mejora']].map(([k, t]) => <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={pill(tab === k)}>{t}</button>)}</div>
      {status}
      {d && tab === 'talents' && <div className="space-y-2">
        {active.map((t) => <Talent key={t.skillId} t={t} label={label(t)} />)}
        <Title>Talentos pasivos</Title>
        {talents.filter((t) => t.type >= 2 && t.name).map((t) => <Talent key={t.skillId} t={t} label="Pasivo" />)}
      </div>}
      {d && tab === 'cons' && <ol className="space-y-2">{Object.values(d.constellation ?? {}).map((k, i) => (
        <li key={k.id} className={`flex gap-3 rounded-xl border p-3 ${cons > i ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-slate-950/60 border-slate-800'}`}>
          <WikiImage name={k.icon} size="w-11 h-11" />
          <div className="min-w-0 space-y-1"><p className="text-sm font-bold text-white">C{i + 1}. {k.name}{cons > i && <span className="text-xs font-normal text-emerald-300"> • la tienes</span>}</p><Rich>{k.description}</Rich></div>
        </li>
      ))}</ol>}
      {d && tab === 'costs' && <div className="space-y-5"><Costs title="Ascender al personaje hasta 90" list={ascensionCost(d)} /><Costs title="Subir un talento de 1 a 10" list={talentCost(d)} /></div>}
    </>
  );
}

const LEVELS = [1, 20, 40, 50, 60, 70, 80, 90];
function WeaponCard({ id, builds, ownedIds }) {
  const w = weaponByName[id], [d, status] = usePage('weapon', w.id), holder = Object.keys(builds).find((k) => charMap[k] && builds[k].weapon?.name === id);
  const [level, setLevel] = useState(90), [refine, setRefine] = useState(builds[holder]?.weapon.refine ?? 1), s = weaponStats(id, level), affix = d && refinements(d), users = useMemo(() => weaponUsers(id), [id]);
  return (
    <>
      <Head image={<WikiImage name={weaponIcon(id)} rarity={w.rarity} size="w-20 h-20" alt={id} />} title={id} text={`${w.rarity}★ • ${w.type}`} note={holder && `La lleva ${charMap[holder].name}`} />
      {s && (
        <section className="space-y-2">
          <Title>Estadísticas</Title>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2 text-slate-400">Nivel <select value={s.level} onChange={(e) => setLevel(+e.target.value)} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white">{LEVELS.filter((n) => n <= s.max).map((n) => <option key={n}>{n}</option>)}</select></label>
            <p>ATQ base <b className="text-white">{s.atk}</b></p>
            {s.sub && <p>{s.sub[0].replace('%', '')} <b className="text-white">{s.sub[0] === 'Maestría Elemental' ? Math.round(s.sub[1]) : `${s.sub[1].toLocaleString('es', { maximumFractionDigits: 1 })}%`}</b></p>}
          </div>
        </section>
      )}
      {status}
      {d && (
        <section className="space-y-2">
          <Title>Qué hace{affix && `: ${affix.name}`}</Title>
          {affix ? <>
            {affix.texts.length > 1 && <div className="flex gap-1.5" role="group" aria-label="Refinamiento">{affix.texts.map((_, i) => <button key={i} onClick={() => setRefine(i + 1)} aria-pressed={refine === i + 1} className={pill(refine === i + 1)}>R{i + 1}</button>)}</div>}
            <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm"><Rich>{affix.texts[Math.min(refine, affix.texts.length) - 1]}</Rich></div>
          </> : <p>No tiene ningún efecto especial.</p>}
        </section>
      )}
      <Users title="A quién le sirve" users={users} ownedIds={ownedIds} />
      {d && <Costs title={`Con qué se mejora hasta ${s?.max ?? 90}`} list={ascensionCost(d)} />}
    </>
  );
}

const SourceList = ({ list }) => <ul className="space-y-1.5">{list.map((s) => <li key={s.name} className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-white">{s.name}{s.days && <span className="block text-amber-300">Solo {s.days}</span>}</li>)}</ul>;
function SetCard({ id, ownedIds }) {
  const s = setByName[id], [d, status] = usePage('reliquary', s.id), users = useMemo(() => setUsers(id), [id]);
  const effects = Object.values(d?.affixList ?? {}), pieces = Object.values(d?.suit ?? {});
  return (
    <>
      <Head image={<WikiImage name={setIcon(id) && `reliquary/${setIcon(id)}`} rarity={5} size="w-20 h-20" alt={id} />} title={id} text="Set de artefactos" />
      {status}
      {effects.map((t, i) => <section key={i} className="space-y-1.5"><Title>{effects.length === 1 ? 'Efecto' : `Con ${i ? 4 : 2} piezas`}</Title><div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-sm"><Rich>{t}</Rich></div></section>)}
      <Users title="Quién lo usa" users={users} ownedIds={ownedIds} />
      {pieces.length > 0 && <section className="space-y-2"><Title>Piezas</Title><ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">{pieces.map((p) => <li key={p.id} className="flex items-center gap-2.5"><WikiImage name={`reliquary/${p.icon}`} rarity={5} size="w-11 h-11" /><span className="text-white">{p.name}</span></li>)}</ul></section>}
    </>
  );
}

function MaterialCard({ id }) {
  const [d, status] = usePage('material', id), list = d ? sources(d) : [], need = d?.additions?.requiredBy ?? {};
  const people = [...new Set((need.avatar ?? []).map((a) => CHARACTERS.find((c) => String(a.id).startsWith(c.avatarId))?.id).filter(Boolean))], arms = (need.weapon ?? []).map((w) => w.name).filter((n) => weaponByName[n]);
  if (!d) return status;
  return (
    <>
      <Head image={<WikiImage name={d.icon ?? `UI_ItemIcon_${id}`} rarity={d.rank} size="w-20 h-20" alt={d.name} />} title={d.name} text={d.type} />
      <section className="space-y-2"><Title>Dónde se consigue</Title>{list.length ? <SourceList list={list} /> : <p>La ficha no lo dice.</p>}</section>
      {people.length > 0 && <section className="space-y-2"><Title>Personajes que lo usan</Title><p className="flex flex-wrap gap-x-4 gap-y-1.5 text-white">{people.map((x) => <WikiLink key={x} kind="character" id={x} />)}</p></section>}
      {arms.length > 0 && <section className="space-y-2"><Title>Armas que lo usan</Title><p className="flex flex-wrap gap-x-4 gap-y-1.5 text-white">{arms.map((x) => <WikiLink key={x} kind="weapon" id={x} />)}</p></section>}
    </>
  );
}

function Head({ image, title, text, note, children }) {
  return (
    <header className="flex flex-wrap items-center gap-4 pr-10">
      {image}
      <div className="flex-1 min-w-48"><h3 className="text-2xl font-bold text-white">{title}</h3><p className="text-sm text-slate-400">{text}</p>{note && <p className="text-sm text-sky-300">{note}</p>}</div>
      {children}
    </header>
  );
}

const CARDS = { character: CharacterCard, weapon: WeaponCard, set: SetCard, material: MaterialCard };
// Ficha encima de lo que se estuviera mirando. `stack` guarda las anteriores para poder volver.
export function WikiDialog({ stack, setStack, ...props }) {
  const ref = useRef(null), scrolls = useRef([]), top = stack.at(-1), depth = stack.length;
  useEffect(() => {
    if (top && !ref.current.open) ref.current.showModal();
    if (!top && ref.current.open) ref.current.close();
    scrolls.current.length = depth;
    ref.current.scrollTop = scrolls.current[depth - 1] ?? 0;
  }, [top]);
  return (
    <dialog ref={ref} onClickCapture={() => { scrolls.current[depth - 1] = ref.current.scrollTop; }} aria-label="Ficha de la wiki" onClose={() => setStack([])} onClick={(e) => e.target === ref.current && setStack([])} className="m-auto w-[min(760px,calc(100vw-2rem))] max-h-[88vh] overflow-y-auto overscroll-contain rounded-2xl border border-slate-700 bg-[#0d1322] text-slate-300 backdrop:bg-black/70 p-0">
      {top && (
        <div className="relative p-6 space-y-5 text-xs">
          <div className="absolute top-4 right-4 flex gap-1">
            {stack.length > 1 && <button onClick={() => setStack((s) => s.slice(0, -1))} aria-label="Volver a la ficha anterior" className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"><ArrowLeft className="w-4 h-4" /></button>}
            <button onClick={() => setStack([])} aria-label="Cerrar" className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"><X className="w-4 h-4" /></button>
          </div>
          {/* Las fichas anteriores siguen montadas para volver a ellas tal como estaban */}
          {stack.map((x, i) => { const Card = CARDS[x.kind]; return <div key={`${i}-${x.kind}-${x.id}`} hidden={i < depth - 1} className={i < depth - 1 ? '' : 'space-y-5'}><Card id={x.id} {...props} /></div>; })}
          <p className="text-slate-400">Textos e imágenes del juego: © HoYoverse, a través de <a href="https://gi.yatta.moe/es" target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">Project Amber</a>. Las recomendaciones son de nuestras guías.</p>
        </div>
      )}
    </dialog>
  );
}

const TABS = [['character', 'Personajes'], ['weapon', 'Armas'], ['set', 'Sets de artefactos']];
const TYPES = [...new Set(WEAPONS.map((w) => w.type))];
export default function Wiki() {
  const open = useWiki(), [kind, setKind] = useState('character'), [query, setQuery] = useState(''), [type, setType] = useState('');
  const q = norm(query);
  const lists = useMemo(() => {
    const has = (...names) => names.some((n) => norm(n ?? '').includes(q)), byName = (a, b) => a.name.localeCompare(b.name, 'es');
    return {
      character: CHARACTERS.filter((c) => has(c.name, c.element) && (!type || c.weapon === type)).sort(byName),
      weapon: WEAPONS.filter((w) => weaponIcon(w.name) && has(w.name, w.en) && (!type || w.type === type)).sort((a, b) => b.rarity - a.rarity || byName(a, b)),
      set: SETS.filter((s) => setIcon(s.es) && has(s.es, s.en)).map((s) => ({ ...s, name: s.es })).sort(byName)
    };
  }, [q, type]);
  const list = lists[kind];
  return (
    <div className="space-y-6">
      <div className="max-w-3xl"><h2 className="text-2xl font-bold text-white">Wiki</h2><p className="text-sm text-slate-400 mt-1">Qué hace cada personaje, arma y set, y con qué se mejora. También puedes pulsar sus nombres en cualquier otra parte de la app.</p></div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-60 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en la wiki..." aria-label="Buscar en la wiki" className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white" />
        </div>
        {kind !== 'set' && <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo de arma" className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"><option value="">Todas las armas</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Qué buscar">{TABS.map(([k, t]) => <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={pill(kind === k)}>{t} ({lists[k].length})</button>)}</div>
      {!list.length && <p className="text-sm text-slate-400">Nada coincide con "{query}" en este grupo. Mira los otros o prueba con menos letras.</p>}
      <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
        {list.map((x) => (
          <li key={x.id}>
            <button onClick={() => open(kind, kind === 'character' ? x.id : x.name)} className="w-full h-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-800 bg-slate-900/80 hover:bg-slate-800 text-left">
              {kind === 'character' ? <CharacterAvatar character={x} size="sm" rounded="rounded-xl" /> : <WikiImage name={kind === 'weapon' ? weaponIcon(x.name) : `reliquary/${setIcon(x.name)}`} rarity={x.rarity ?? 5} size="w-11 h-11" />}
              <span className="min-w-0"><span className="block text-sm font-bold text-white">{x.name}</span>{kind !== 'set' && <span className="block text-xs text-slate-400">{kind === 'weapon' ? `${x.rarity}★ • ${x.type}` : [x.element, x.weapon].filter(Boolean).join(' • ')}</span>}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
