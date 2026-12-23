import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, CircleAlert, Info, Users } from 'lucide-react';
import { charMap } from './logic.js';
import CharacterAvatar from './CharacterAvatar.jsx';

const SEVERITY = {
  grave: { one: 'Grave', many: 'Graves', icon: CircleAlert, color: 'text-rose-300', box: 'bg-rose-500/10 border-rose-500/40' },
  mejorable: { one: 'Mejorable', many: 'Mejorables', icon: AlertTriangle, color: 'text-amber-300', box: 'bg-amber-500/10 border-amber-500/40' },
  aviso: { one: 'Aviso', many: 'Avisos', icon: Info, color: 'text-sky-300', box: 'bg-sky-500/10 border-sky-500/40' }
};

function Empty({ icon: Icon, color, title, children }) {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-8 text-center space-y-3">
      <Icon aria-hidden className={`w-10 h-10 mx-auto ${color}`} />
      <h3 className="text-lg font-bold text-white">{title}</h3>
      {children}
    </div>
  );
}

export function AlertLine({ alert: a, onReview }) {
  const s = SEVERITY[a.severity], Icon = s.icon;
  return (
    <li className={`rounded-xl border p-3 flex items-center justify-between gap-3 ${s.box}`}>
      <div className="flex gap-2.5 min-w-0">
        <Icon aria-label={s.one} className={`w-5 h-5 mt-0.5 shrink-0 ${s.color}`} />
        <div><p className="text-sm font-bold text-white">{a.title}</p><p className="text-xs text-slate-300 mt-0.5">{a.detail}</p></div>
      </div>
      <button onClick={() => onReview(a)} aria-label={`Revisar: ${a.title}${a.charId ? `, ${charMap[a.charId].name}` : ''}`} className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 px-3 py-2 rounded-lg whitespace-nowrap">Revisar <ArrowRight aria-hidden className="w-3.5 h-3.5" /></button>
    </li>
  );
}

// Un personaje por fila; al abrirlo salen sus alertas
export default function Alerts({ alerts, onReview }) {
  const groups = [...Map.groupBy(alerts, (a) => a.charId)];
  const count = (items) => Object.entries(SEVERITY).map(([k, s]) => [k, s, items.filter((a) => a.severity === k).length]).filter(([, , n]) => n);
  return (
    <section className="space-y-3">
      <h3 className="text-xl font-bold text-white">Qué puedes mejorar</h3>
      {!groups.length && <Empty icon={CheckCircle2} color="text-emerald-400" title="Sin problemas"><p className="text-sm text-slate-400">No he encontrado nada que mejorar en los personajes que has añadido.</p></Empty>}
      {groups.map(([id, items], i) => (
        <details key={id ?? 'general'} open={!i} className="group bg-slate-900/80 border border-slate-800 rounded-2xl">
          <summary className="flex flex-wrap items-center gap-3 p-4 cursor-pointer list-none rounded-2xl hover:bg-slate-800/40">
            {id ? <CharacterAvatar character={charMap[id]} size="sm" /> : <span className="w-11 h-11 inline-flex items-center justify-center"><Users aria-hidden className="w-6 h-6 text-sky-400" /></span>}
            <span className="flex-1 min-w-32"><b className="block text-white">{id ? charMap[id].name : 'Otros personajes'}</b>{items[0].team && <span className="text-xs text-slate-400">En tu equipo {items[0].team}</span>}</span>
            <span className="flex flex-wrap gap-1.5">{count(items).map(([k, s, n]) => <span key={k} className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${s.box} ${s.color}`}>{n} {(n === 1 ? s.one : s.many).toLowerCase()}</span>)}</span>
            <ChevronDown aria-hidden className="w-5 h-5 text-slate-400 group-open:rotate-180" />
          </summary>
          <ul className="space-y-2 px-4 pb-4">{items.map((a) => <AlertLine key={a.id} alert={a} onReview={onReview} />)}</ul>
        </details>
      ))}
    </section>
  );
}
