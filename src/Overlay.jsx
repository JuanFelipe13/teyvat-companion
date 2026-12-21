import { useEffect, useState } from 'react';
import { TIER_CLASS } from './tiers.js';

export default function Overlay() {
  const [r, setR] = useState(null);
  useEffect(() => window.teyvat.onOverlay(setR), []);
  if (!r) return null;
  return (
    <div className="m-2 rounded-2xl border border-amber-400/50 bg-[#0d1322]/95 p-4 text-slate-100 font-sans">
      {r.error ? <p className="text-sm text-rose-300">{r.error}</p> : r.roster ? (
        <>
          <p className="text-sm font-bold text-emerald-300">{r.roster}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">{r.ids.slice(0, 21).map((id) => <img key={id} src={`./avatars/${id}.png`} alt="" className="w-9 h-9 rounded-lg bg-slate-800" />)}</div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{r.piece} • {r.mainStat}</p>
              <p className="text-xs text-slate-400 truncate">{r.set ?? 'Set sin identificar'} • CV {r.cv}</p>
            </div>
            <span className={`px-3 py-1 rounded-xl border text-xl font-black ${TIER_CLASS[r.owners[0]?.tier ?? '?']}`}>{r.owners[0]?.tier ?? '?'}</span>
          </div>
          {r.saved && <p className="mt-2 text-xs font-bold text-emerald-300">{r.saved}</p>}
          <div className="mt-3 space-y-1.5">
            {r.owners.map((o) => (
              <div key={o.id} className="flex items-center gap-2 text-xs">
                <img src={`./avatars/${o.id}.png`} alt="" className="w-7 h-7 rounded-lg bg-slate-800" />
                <span className="flex-1 font-semibold">{o.name}</span>
                <span className={`px-2 py-0.5 rounded border font-black ${TIER_CLASS[o.tier]}`}>{o.tier}</span>
              </div>
            ))}
          </div>
          {r.warnings[0] && <p className="mt-2 text-[11px] text-amber-300">{r.warnings[0]}</p>}
        </>
      )}
    </div>
  );
}
