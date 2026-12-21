import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export function useUpdate() {
  const [state, setState] = useState({}); // { current, next, error, checking, percent }
  const merge = (x) => setState((s) => ({ ...s, ...x }));
  const check = async () => {
    merge({ checking: true, error: null });
    merge({ ...(await window.teyvat.checkUpdate()), checking: false, checked: true });
  };
  const install = async () => {
    merge({ percent: 0, error: null });
    const { error } = await window.teyvat.installUpdate();
    if (error) merge({ error, percent: null });
  };
  useEffect(() => { check(); return window.teyvat.onUpdateProgress((percent) => merge({ percent })); }, []);
  return { ...state, check, install };
}

function InstallButton({ update }) {
  const busy = update.percent != null;
  return (
    <button onClick={update.install} disabled={busy} className="shrink-0 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-60">
      {!busy ? 'Actualizar ahora' : update.percent >= 100 ? 'Instalando...' : `Descargando ${update.percent}%`}
    </button>
  );
}

export function UpdateBanner({ update }) {
  if (!update.next) return null;
  return (
    <div role="status" className="mb-6 bg-amber-400/10 border border-amber-400/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-200"><b className="text-amber-300">Hay una versión nueva ({update.next}).</b> La app se cerrará y volverá a abrirse sola; puede tardar un minuto. Tus datos se conservan.
        {update.error && <span className="block text-xs text-rose-300 mt-1">{update.error}</span>}</p>
      <InstallButton update={update} />
    </div>
  );
}

export function UpdateSettings({ update }) {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="font-bold text-white">Actualizaciones</h3>
        <p className="text-xs text-slate-400 mt-1">
          Tienes la versión {update.current ?? '...'}. {update.error ?? (update.next ? `Ya está disponible la ${update.next}.` : update.checked ? 'Es la más reciente.' : '')}
        </p>
      </div>
      {update.next ? <InstallButton update={update} /> : (
        <button onClick={update.check} disabled={update.checking} className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60">
          <RefreshCw className="w-4 h-4" /> {update.checking ? 'Buscando...' : 'Buscar actualizaciones'}
        </button>
      )}
    </div>
  );
}
