import { useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, CircleAlert, Info, Users } from 'lucide-react';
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

export default function Alerts({ alerts, onReview }) {
  const [severity, setSeverity] = useState(null), [charId, setCharId] = useState('');
  const noData = alerts.find((a) => a.kind === 'sin-datos');
  const chars = [...new Set(alerts.map((a) => a.charId).filter(Boolean))].sort((a, b) => charMap[a].name.localeCompare(charMap[b].name, 'es'));
  const who = chars.includes(charId) ? charId : ''; // si ya no le quedan alertas, vuelve a "Todos"
  const shown = alerts.filter((a) => (!severity || a.severity === severity) && (!who || a.charId === who));
  const groups = Map.groupBy(shown, (a) => a.charId);
  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-bold text-white">Alertas</h2>
        <p className="text-sm text-slate-400 mt-1">Todo lo que se puede mejorar en tus personajes. Primero salen los de Mis Teams.</p>
      </div>
      {noData && alerts.length === 1 ? (
        <Empty icon={Users} color="text-sky-400" title={noData.title}>
          <p className="text-sm text-slate-400">{noData.detail}</p>
          <button onClick={() => onReview(noData)} className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold">Añadir artefactos</button>
        </Empty>
      ) : !alerts.length ? (
        <Empty icon={CheckCircle2} color="text-emerald-400" title="Sin problemas">
          <p className="text-sm text-slate-400">No he encontrado nada que mejorar en los personajes que has añadido.</p>
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div role="group" aria-label="Filtrar por gravedad" className="flex flex-wrap gap-2">
              {[[null, { many: 'Todas', color: 'text-white' }], ...Object.entries(SEVERITY)].map(([key, s]) => (
                <button key={key ?? 'todas'} onClick={() => setSeverity(key)} aria-pressed={severity === key} className={`px-4 py-2 rounded-xl border text-left ${severity === key ? 'bg-slate-800 border-amber-400/60' : 'bg-slate-900/80 border-slate-800 hover:bg-slate-800'}`}>
                  <span className={`block text-xl font-black ${s.color}`}>{key ? alerts.filter((a) => a.severity === key).length : alerts.length}</span>
                  <span className="text-xs text-slate-300">{s.many}</span>
                </button>
              ))}
            </div>
            <label className="text-xs text-slate-400 space-y-1">
              <span className="block">Personaje</span>
              <select value={who} onChange={(e) => setCharId(e.target.value)} className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="">Todos</option>
                {chars.map((id) => <option key={id} value={id}>{charMap[id].name}</option>)}
              </select>
            </label>
          </div>
          <p role="status" className="text-xs text-slate-400">{shown.length ? `Mostrando ${shown.length} de ${alerts.length}` : 'No hay alertas con estos filtros.'}</p>
          {[...groups].map(([id, items]) => (
            <section key={id ?? 'general'} aria-label={id ? charMap[id].name : 'General'} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                {id ? <CharacterAvatar character={charMap[id]} size="sm" /> : <Users aria-hidden className="w-6 h-6 text-sky-400" />}
                <div>
                  <h3 className="font-bold text-white">{id ? charMap[id].name : 'General'}</h3>
                  <p className="text-xs text-slate-400">{items.length === 1 ? '1 alerta' : `${items.length} alertas`}{items[0].team && ` • En tu equipo ${items[0].team}`}</p>
                </div>
              </div>
              <ul className="space-y-2">
                {items.map((a) => {
                  const s = SEVERITY[a.severity], Icon = s.icon;
                  return (
                    <li key={a.id} className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${s.box}`}>
                      <div className="flex gap-2.5 min-w-0">
                        <Icon aria-hidden className={`w-4 h-4 mt-0.5 shrink-0 ${s.color}`} />
                        <div>
                          <p className="text-sm font-bold text-white"><span className={`text-xs uppercase ${s.color}`}>{s.one}:</span> {a.title}</p>
                          <p className="text-xs text-slate-300 mt-0.5">{a.detail}</p>
                        </div>
                      </div>
                      <button onClick={() => onReview(a)} aria-label={`Revisar: ${a.title}${id ? `, ${charMap[id].name}` : ''}`} className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 px-3 py-2 rounded-lg whitespace-nowrap self-start sm:self-auto">
                        Revisar <ArrowRight aria-hidden className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
