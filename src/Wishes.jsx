import { useState } from 'react';
import { Download, ShieldCheck, Sparkles } from 'lucide-react';
import { charByName, setOffset, wishStats } from './wishes.js';
import { WikiLink } from './Wiki.jsx';
import CharacterAvatar from './CharacterAvatar.jsx';

const n1 = (x) => x.toLocaleString('es', { maximumFractionDigits: 1 });
const plural = (n) => `${n.toLocaleString('es')} ${n === 1 ? 'tirada' : 'tiradas'}`;
const monthName = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString('es', { month: 'short', year: '2-digit' });
const RESULT = {
  ganado: ['50/50 ganado', 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'],
  perdido: ['50/50 perdido', 'text-rose-300 border-rose-500/40 bg-rose-500/10'],
  garantizado: ['Garantizado', 'text-sky-300 border-sky-500/40 bg-sky-500/10'],
  desconocido: ['50/50 sin saber', 'text-slate-300 border-slate-600 bg-slate-800']
};
const CARD = 'bg-slate-900/80 border border-slate-800 rounded-2xl';

function Banner({ b, offset, onOffset }) {
  const [all, setAll] = useState(false);
  const max = b.max ?? b.limit, value = b.max ? b.pity5 : b.total;
  const label = b.max ? 'Tiradas desde el último 5★' : 'Tiradas usadas';
  return (
    <section aria-label={`Banner: ${b.name}`} className={`${CARD} p-5 space-y-4`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-bold text-white">{b.name}</h3>
        <span className="text-xs text-slate-400">{plural(b.total)}</span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between text-xs text-slate-400">
          <span>{label}</span>
          <span><b className="text-lg text-amber-300">{b.max && !b.known5 ? `${value} o más` : value}</b> de {max}</span>
        </div>
        <div role="progressbar" aria-label={`${label}, ${b.name}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
        </div>
        {b.max && <p className="text-xs text-slate-400">Desde el último 4★: {b.known4 ? b.pity4 : `${b.pity4} o más`} de 10</p>}
      </div>
      {b.id === '301' && (
        <p className="text-xs text-slate-300">
          {b.guaranteed === true && <><b className="text-sky-300">Garantizado:</b> tu próximo 5★ será el promocional.</>}
          {b.guaranteed === false && <><b className="text-amber-300">Sin garantizar:</b> tu próximo 5★ va a 50/50.</>}
          {b.guaranteed === null && <><b className="text-white">Garantizado:</b> no se puede saber con este historial.</>}
        </p>
      )}
      {b.average !== null && (
        <p className="text-xs text-slate-300">
          Media: <b className="text-white">{n1(b.average)}</b> tiradas por 5★ (lo normal es {n1(b.mean)}).{' '}
          {Math.abs(b.luck) < 1 ? 'Suerte normal.' : <b className={b.luck > 0 ? 'text-emerald-300' : 'text-rose-300'}>{b.luck > 0 ? 'Mejor' : 'Peor'} suerte que la media.</b>}
          {b.counted < 5 && ' Con tan pocos 5★ dice poco.'}
        </p>
      )}
      {b.won + b.lost > 0 && <p className="text-xs text-slate-300">50/50: <b className="text-emerald-300">{b.won} {b.won === 1 ? 'ganado' : 'ganados'}</b> y <b className="text-rose-300">{b.lost} {b.lost === 1 ? 'perdido' : 'perdidos'}</b>.</p>}
      {b.fives.length > 0 && (
        <ul className="space-y-2">
          {(all ? b.fives : b.fives.slice(0, 6)).map((f) => {
            const char = charByName(f.name);
            return (
              <li key={f.id} className="flex items-center gap-2.5 text-xs">
                {char ? <CharacterAvatar character={char} size="xs" rounded="rounded-lg" /> : <span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-lg bg-slate-800 border-2 border-amber-400/70 text-amber-300 flex items-center justify-center">★</span>}
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-white truncate"><WikiLink kind={char ? 'character' : 'weapon'} id={char?.id ?? f.name}>{f.name}</WikiLink></span>
                  <span className="text-slate-400">{f.time.slice(0, 10).split('-').reverse().join('/')}</span>
                </span>
                {f.result && <span className={`px-2 py-0.5 rounded border whitespace-nowrap ${RESULT[f.result][1]}`}>{RESULT[f.result][0]}</span>}
                <span className="text-slate-300 whitespace-nowrap">{f.known ? plural(f.pity) : `${plural(f.pity)} o más`}</span>
              </li>
            );
          })}
        </ul>
      )}
      {b.fives.length > 6 && <button onClick={() => setAll(!all)} aria-expanded={all} className="text-xs text-sky-400 hover:underline">{all ? 'Ver menos' : `Ver los ${b.fives.length}`}</button>}
      {b.max && b.total > 0 && (
        <label className="block text-xs text-slate-400 space-y-1 border-t border-slate-800 pt-3">
          <span className="block">Tiradas previas (opcional): las que llevabas sin 5★ antes del primer deseo guardado</span>
          <input type="number" min={0} max={b.max - 1} value={offset ?? ''} placeholder="Sin indicar" onChange={(e) => onOffset(e.target.value === '' ? null : Number(e.target.value))} className="w-32 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
        </label>
      )}
    </section>
  );
}

// onImport devuelve { error } o { uid, added }
export default function Wishes({ uid, wishes, setWishes, onImport, importing, progress }) {
  const [picked, setPicked] = useState(null);
  const [message, setMessage] = useState(null);
  const uids = Object.keys(wishes);
  const current = [picked, uid].find((u) => wishes[u]) ?? uids[0];
  const stats = current && wishStats(wishes[current]);
  const top = stats && Math.max(...stats.months.map((m) => m.count));
  const start = async () => {
    setMessage(null);
    const res = await onImport();
    if (!res) return;
    if (res.uid) setPicked(res.uid);
    setMessage(res.error ? { error: true, text: res.error } : { text: res.added ? `Deseos nuevos: ${res.added}.` : 'Ya lo tenías todo al día.' });
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold text-white">Mis Deseos</h2>
          <p className="text-sm text-slate-400 mt-1">Guarda tus tiradas en este ordenador y mira cuánto te falta para el próximo 5★.</p>
        </div>
        {uids.length > 1 && (
          <label className="text-xs text-slate-400 space-y-1">
            <span className="block">Cuenta (UID)</span>
            <select value={current} onChange={(e) => setPicked(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
              {uids.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="space-y-3 text-sm text-slate-300">
        <div className={`${CARD} p-4 space-y-3`}>
          <h3 className="font-bold text-white flex items-center gap-2"><Download className="w-4 h-4 text-amber-400" /> Cómo importar</h3>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Abre Genshin Impact en este ordenador.</li>
            <li>Entra en Deseos, pulsa Historial y espera a que cargue.</li>
            <li>Vuelve aquí y pulsa Importar.</li>
          </ol>
          <button onClick={start} disabled={importing} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-60">
            <Download className="w-4 h-4" /> {importing ? 'Importando...' : 'Importar'}
          </button>
          <p role="status" className="text-xs text-slate-400">
            {importing ? (progress ? `${progress.bank}, página ${progress.page}. Deseos nuevos: ${progress.count}.` : 'Buscando el historial...') : message && !message.error ? message.text : ''}
          </p>
          {!importing && message?.error && <p role="alert" className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">{message.text}</p>}
        </div>
        <details className={`${CARD} p-4`}>
          <summary className="cursor-pointer font-bold text-white"><ShieldCheck className="inline w-4 h-4 text-sky-400" /> Qué lee la app al importar</summary>
          <div className="pt-3 space-y-2">
          <p>No es un método oficial de HoYoverse: es el mismo que usan otros contadores de deseos y puede dejar de funcionar con una actualización del juego.</p>
          <p>La app lee el registro del juego para saber dónde está instalado, y ahí busca el enlace temporal que se crea al abrir el historial. Con él pide tus deseos solo a HoYoverse. No guarda ni muestra ese enlace, y no modifica nada del juego.</p>
          <p className="text-xs text-slate-400">El juego solo enseña el último año. Importa de vez en cuando para no perder los más antiguos.</p>
          </div>
        </details>
      </div>

      {!stats?.total ? (
        <div className="border border-dashed border-slate-700 rounded-2xl p-8 text-center text-sm text-slate-400">
          <Sparkles className="w-6 h-6 mx-auto mb-2 text-amber-400" />
          Todavía no hay deseos guardados. Sigue los pasos de arriba para traer los tuyos.
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[['Tiradas guardadas', stats.total], ['Protogemas que suponen', stats.primogems], ['5★ conseguidos', stats.banners.reduce((a, b) => a + b.fives.length, 0)]].map(([k, v]) => (
              <div key={k} className={`${CARD} p-4`}>
                <dt className="text-xs text-slate-400">{k}</dt>
                <dd className="text-2xl font-bold text-white">{v.toLocaleString('es')}</dd>
              </div>
            ))}
          </dl>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {stats.banners.filter((b) => b.total).map((b) => (
              <Banner key={`${current}-${b.id}`} b={b} offset={wishes[current].offset?.[b.id]} onOffset={(v) => setWishes((w) => setOffset(w, current, b.id, v))} />
            ))}
          </div>
          <p className="text-xs text-slate-400">"O más" significa que tu historial empieza a medias y no se sabe cuántas tiradas llevabas antes. Un 50/50 ganado puede deberse a la Captación de Luz: el historial no lo distingue. En armas no se puede saber si tienes el garantizado, porque algunas permanentes también han sido promocionales.</p>
          <section aria-labelledby="wish-months" className={`${CARD} p-5 space-y-3`}>
            <h3 id="wish-months" className="font-bold text-white">Tiradas por mes</h3>
            <ul className="space-y-1.5">
              {stats.months.slice(-12).map((m) => (
                <li key={m.month} className="flex items-center gap-3 text-xs">
                  <span className="w-16 shrink-0 text-slate-400">{monthName(m.month)}</span>
                  <span aria-hidden="true" className="flex-1"><span className="block h-3 rounded-r bg-sky-500" style={{ width: `${(m.count / top) * 100}%` }} /></span>
                  <span className="w-20 text-right text-white">{plural(m.count)}</span>
                </li>
              ))}
            </ul>
            {stats.months.length > 12 && <p className="text-xs text-slate-400">Se muestran los últimos 12 meses.</p>}
          </section>
        </>
      )}
    </div>
  );
}
