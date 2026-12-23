import { useEffect, useMemo, useState } from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { charMap } from './logic.js';
import { advise, parseBanners } from './banners.js';
import { WikiImage, WikiLink } from './Wiki.jsx';
import { weaponIcon } from './wiki.js';
import CharacterAvatar from './CharacterAvatar.jsx';

const VERDICT = {
  tirar: ['Te conviene', 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'],
  opcional: ['Opcional', 'bg-amber-500/15 border-amber-500/50 text-amber-300'],
  ahorrar: ['Mejor ahorra', 'bg-slate-800 border-slate-600 text-slate-300']
};
const ORDER = Object.keys(VERDICT);
const KIND = { character: 'Personaje', weapon: 'Armas', chronicled: 'Crónicas: personajes y armas' };
const days = (ms) => { const h = Math.ceil(ms / 3600000); return h < 48 ? `${h} ${h === 1 ? 'hora' : 'horas'}` : `${Math.floor(h / 24)} días`; };
const date = (ms) => new Date(ms).toLocaleDateString('es', { day: 'numeric', month: 'long' });

function Item({ item, hasRoster, onOpenCharacter }) {
  const char = charMap[item.id], [label, color] = VERDICT[item.verdict];
  return (
    <li className="flex gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
      {char ? <CharacterAvatar character={char} size="md" /> : <WikiImage name={weaponIcon(item.weapon)} rarity={5} />}
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-white"><WikiLink kind={char ? 'character' : 'weapon'} id={char?.id ?? item.weapon} /> <span className="text-xs font-normal text-slate-400">5★{char && ` • ${char.element}`}</span></h4>
          {hasRoster && <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${color}`}>{label}</span>}
        </div>
        {hasRoster && <div className="space-y-1 text-sm text-slate-300"><p>{item.reasons[0]}</p>{item.reasons.length > 1 && <details className="text-xs"><summary className="cursor-pointer font-bold text-sky-400">Ver {item.reasons.length - 1} motivos más</summary><ul className="list-disc pl-4 pt-1.5 space-y-1">{item.reasons.slice(1).map((r) => <li key={r}>{r}</li>)}</ul></details>}</div>}
        {char && onOpenCharacter && <button onClick={() => onOpenCharacter(char.id)} className="text-xs text-sky-400 hover:underline">Ver su build<span className="sr-only"> de {char.name}</span></button>}
      </div>
    </li>
  );
}

export default function Banners({ ownedIds, builds, wishes, load, onOpenCharacter }) {
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ loading: true });
    Promise.resolve().then(load).catch(() => null).then((r) => {
      if (alive) setState(r?.data ? { data: r.data } : { error: r?.error ?? 'No se pudieron leer los banners.' });
    });
    return () => { alive = false; };
  }, [attempt]);
  const now = Date.now(), hasRoster = ownedIds.length > 0;
  const banners = useMemo(() => (state.data ? parseBanners(state.data).map((b) => ({ ...b, items: advise(b, { ownedIds, builds, wishes }).sort((x, y) => ORDER.indexOf(x.verdict) - ORDER.indexOf(y.verdict)) })) : []), [state.data, ownedIds, builds, wishes]);
  const retry = <button onClick={() => setAttempt((n) => n + 1)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold"><RefreshCw className="w-4 h-4" aria-hidden="true" /> Reintentar</button>;
  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-bold text-white">Banners</h2>
        <p className="text-sm text-slate-400 mt-1">Qué hay ahora en el gachapón y si te conviene según los personajes que tienes. Es una orientación basada en equipos publicados: no calcula daño ni predice los próximos banners.</p>
      </div>
      {!hasRoster && <p className="text-sm text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">Marca primero tus personajes en Personajes para saber si te convienen.</p>}
      {state.loading && <p role="status" className="text-sm text-slate-400">Leyendo los avisos del juego...</p>}
      {state.error && <div role="alert" className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3 text-sm text-slate-300"><p>{state.error}</p>{retry}</div>}
      {state.data && !banners.length && <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-3 text-sm text-slate-300"><p>Los avisos del juego no muestran ahora ningún banner que la app reconozca.</p>{retry}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {banners.map((b) => (
          <section key={`${b.title}-${b.end}`} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-sky-400">{KIND[b.kind]}</p>
                <h3 className="text-lg font-bold text-white">{b.title}</h3>
              </div>
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-300"><Clock className="w-4 h-4 text-amber-400" aria-hidden="true" /> {b.start > now ? `Empieza en ${days(b.start - now)} (${date(b.start)})` : `Quedan ${days(b.end - now)} (hasta el ${date(b.end)})`}</p>
            </div>
            <ul className={`space-y-3 ${b.kind === 'chronicled' ? 'max-h-[640px] overflow-y-auto pr-1' : ''}`} tabIndex={b.kind === 'chronicled' ? 0 : undefined} aria-label={`5★ de ${b.title}`}>
              {b.items.map((i) => <Item key={i.id ?? i.weapon} item={i} hasRoster={hasRoster} onOpenCharacter={onOpenCharacter} />)}
            </ul>
            {b.unread > 0 && <p className="text-xs text-amber-200">Hay otro 5★ en este banner que la app todavía no conoce.</p>}
            {b.four.length > 0 && b.kind !== 'chronicled' && (
              <p className="text-xs text-slate-400"><b className="text-slate-300">4★ con más probabilidad:</b> {b.four.map((x, i) => <span key={x}>{i > 0 && ', '}<WikiLink kind={charMap[x] ? 'character' : 'weapon'} id={x} />{charMap[x] && hasRoster && !ownedIds.includes(x) && ' (no lo tienes)'}</span>)}</p>
            )}
          </section>
        ))}
      </div>
      {banners.length > 0 && <p className="text-xs text-slate-400">Fuente: avisos oficiales del juego. Las fechas son las del servidor de América; en Europa y Asia los banners pueden terminar unas horas antes.</p>}
    </div>
  );
}
