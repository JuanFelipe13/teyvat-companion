import { Camera, Trash2, Upload, UserRound } from 'lucide-react';
import { editBuild, evaluate, PIECES, setCounts } from './logic.js';
import { totals } from './totals.js';
import { TIER_CLASS } from './tiers.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import WeaponPicker from './WeaponPicker.jsx';
import { WeaponImage, WikiImage, WikiLink } from './Wiki.jsx';
import { pieceIcon } from './wiki.js';

// Por encima de 90 solo existen el 95 y el 100: se salta al siguiente según se suba o se baje
const toLevel = (text, before) => {
  const n = Math.min(100, Math.max(0, Math.trunc(+text) || 0));
  return n > 90 ? (n > before ? Math.ceil(n / 5) : Math.floor(n / 5)) * 5 : n;
};

const TOTALS = [['hp', 'Vida', ''], ['atk', 'ATQ', ''], ['def', 'DEF', ''], ['em', 'Maestría', ''], ['cr', 'Prob. CRIT', '%'], ['cd', 'Daño CRIT', '%'], ['er', 'Recarga', '%']];

// Artefactos, constelaciones y arma de los personajes que no están en la vitrina pública
export default function Gear({ char, builds, setBuilds, charId, hotkey, onFiles, scanning, warnings, onEdit, onManual }) {
  const build = builds[charId], sum = totals(charId, build), sets = build ? Object.entries(setCounts(build)).filter(([, n]) => n > 1) : [], count = build?.artifacts.length ?? 0;
  return (
    <>
          <details open={!count} className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 text-xs text-slate-300">
            <summary className="cursor-pointer text-sm font-bold text-white">Cómo añadir sus artefactos</summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
              <div className="space-y-1.5">
                <h4 className="font-bold text-white flex items-center gap-2"><Camera className="w-4 h-4 text-amber-400" /> Con capturas</h4>
                <p>Deja abierta esta página. En el juego, abre cada uno de sus 5 artefactos y pulsa <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono">{hotkey}</kbd>. Cada pieza se guarda sola en su hueco. También puedes pegar la captura con Ctrl+V o subir varias a la vez.</p>
              </div>
              <div className="space-y-1.5">
                <h4 className="font-bold text-white flex items-center gap-2"><UserRound className="w-4 h-4 text-sky-400" /> Varios personajes de golpe: tu vitrina</h4>
                <p>En el juego, ponlos en la vitrina de tu perfil y activa "Mostrar detalles de personajes". Espera un par de minutos y pulsa <b className="text-white">Sincronizar UID</b>. Luego cámbialos por otros y repite: la app recuerda los anteriores.</p>
              </div>
            </div>
          </details>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-300">{sets.length ? sets.map(([s, n], k) => <span key={s}>{k > 0 && ' + '}{n} piezas <WikiLink kind="set" id={s} /></span>) : `${count} de 5 artefactos`}</p>
            <div className="flex flex-wrap gap-2"><button onClick={onManual} className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:bg-slate-800">Escribir una pieza a mano</button>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer focus-within:ring-2 focus-within:ring-white">
              <Upload className="w-4 h-4" /> {scanning ? 'Leyendo...' : 'Subir capturas'}
              <input type="file" accept="image/*" multiple disabled={scanning} className="sr-only" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; onFiles(files); }} />
            </label></div>
          </div>
          {warnings.length > 0 && <p role="alert" className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">{warnings.join(' ')}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PIECES.map((piece) => {
              const a = build?.artifacts.find((x) => x.piece === piece), e = a && evaluate(a, char);
              return (
                <div key={piece} className={`flex gap-3 rounded-xl border p-3 text-sm ${a ? 'bg-slate-950/60 border-slate-700' : 'border-dashed border-slate-700'}`}>
                  {a && <WikiImage name={pieceIcon(a.set, piece)} rarity={5} size="w-12 h-12" />}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-white"><span className="block text-xs font-normal text-slate-400">{piece}</span>{a ? a.mainStat : 'Falta por añadir'}</p>
                      {a && <span className={`px-2 py-0.5 rounded border font-black ${TIER_CLASS[e.tier]}`}>{e.tier}</span>}
                    </div>
                    {a && <>
                      <p className="text-xs text-slate-300">{a.set ? <WikiLink kind="set" id={a.set} /> : 'Set sin identificar'}</p>
                      <ul className="grid grid-cols-2 gap-x-4 text-xs text-slate-300">{a.substats.map((s) => <li key={s.name} className="flex justify-between gap-2"><span className="text-slate-400">{s.name}</span><b>{s.value}</b></li>)}</ul>
                      <div className="flex gap-2 pt-1 text-xs font-bold">
                        <button onClick={() => onEdit(a)} className="px-2.5 py-1.5 rounded-lg text-sky-400 hover:bg-slate-800">Corregir</button>
                        <button onClick={() => setBuilds((b) => editBuild(b, charId, { artifacts: b[charId].artifacts.filter((x) => x.piece !== piece), manual: true }))} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-300 hover:bg-slate-800"><Trash2 className="w-3.5 h-3.5" /> Quitar</button>
                      </div>
                    </>}
                  </div>
                </div>
              );
            })}
            <div className={`flex gap-3 rounded-xl border p-3 text-sm ${build?.weapon ? 'bg-slate-950/60 border-slate-700' : 'border-dashed border-slate-700'}`}>
              {build?.weapon && <WeaponImage name={build.weapon.name} size="w-12 h-12" />}
              <div className="min-w-0"><p className="text-xs text-slate-400">Arma</p><p className="font-bold text-white">{build?.weapon ? <WikiLink kind="weapon" id={build.weapon.name} /> : 'Elígela más abajo'}</p>{build?.weapon && <p className="text-xs text-slate-300">{[build.weapon.level > 0 && `Nivel ${build.weapon.level}`, build.weapon.refine && `R${build.weapon.refine}`].filter(Boolean).join(' • ') || 'Sin nivel indicado'}</p>}</div>
            </div>
          </div>
          {sum && (
            <div className="bg-slate-950/60 border border-slate-700 rounded-xl p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase text-amber-300">Estadísticas totales</h4>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm">
                {TOTALS.map(([k, label, unit]) => <div key={k}><dt className="text-xs text-slate-400">{label}</dt><dd className="font-bold text-white">{sum.stats[k].toLocaleString('es')}{unit}</dd></div>)}
              </dl>
              <p className="text-xs text-slate-400">Personaje, arma, artefactos y bonos fijos de set. No cuenta lo que se activa en combate{sum.missing.length > 0 && <span className="text-amber-200">. Aproximado: {sum.missing.join('; ')}</span>}.</p>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
            <label className="text-xs text-slate-400 space-y-1">
              <span className="block">Constelación</span>
              <select value={build?.cons ?? ''} onChange={(e) => { const v = e.target.value; setBuilds((b) => editBuild(b, charId, { cons: v === '' ? null : +v })); }} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white">
                <option value="">Sin indicar</option>
                {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>C{n}</option>)}
              </select>
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              <span className="block">Nivel del personaje (opcional)</span>
              <input type="number" min="1" max="100" placeholder="Sin indicar" title="De 1 a 90, y después 95 o 100" value={build?.level || ''} onChange={(e) => { const level = toLevel(e.target.value, build?.level ?? 0); setBuilds((b) => editBuild(b, charId, { level })); }} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white" />
            </label>
            <WeaponPicker key={charId} char={char} value={build?.weapon?.name ?? null} onChange={(name) => { if (name !== (build?.weapon?.name ?? null)) setBuilds((b) => editBuild(b, charId, { weapon: name ? { name, level: 0, refine: null } : null })); }} />
            <label className="text-xs text-slate-400 space-y-1">
              <span className="block">Nivel del arma</span>
              <input type="number" min="1" max="90" disabled={!build?.weapon} placeholder={build?.weapon ? 'Sin indicar' : 'Elige antes un arma'} value={build?.weapon?.level || ''} onChange={(e) => { const level = Math.min(90, Math.max(0, Math.trunc(+e.target.value) || 0)); setBuilds((b) => editBuild(b, charId, { weapon: { ...b[charId].weapon, level } })); }} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-50" />
            </label>
            <label className="text-xs text-slate-400 space-y-1">
              <span className="block">Refinamiento del arma</span>
              <select disabled={!build?.weapon} value={build?.weapon?.refine ?? ''} onChange={(e) => { const refine = +e.target.value || null; setBuilds((b) => editBuild(b, charId, { weapon: { ...b[charId].weapon, refine } })); }} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-50">
                <option value="">{build?.weapon ? 'Sin indicar' : 'Elige antes un arma'}</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>R{n}</option>)}
              </select>
            </label>
          </div>
    </>
  );
}
