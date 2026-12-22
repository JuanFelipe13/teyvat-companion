import { Camera, Trash2, Upload, UserRound } from 'lucide-react';
import { charMap, editBuild, evaluate, PIECES, setCounts } from './logic.js';
import { TIER_CLASS } from './tiers.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import WeaponPicker from './WeaponPicker.jsx';
import { ArtifactMark } from './TeamCard.jsx';

// Por encima de 90 solo existen el 95 y el 100: se salta al siguiente según se suba o se baje
const toLevel = (text, before) => {
  const n = Math.min(100, Math.max(0, Math.trunc(+text) || 0));
  return n > 90 ? (n > before ? Math.ceil(n / 5) : Math.floor(n / 5)) * 5 : n;
};

// Artefactos, constelaciones y arma de los personajes que no están en la vitrina pública
export default function Gear({ ownedIds, builds, setBuilds, charId, setCharId, hotkey, onFiles, scanning, warnings, onEdit }) {
  if (!charId) return <p className="text-sm text-slate-400">Marca primero tus personajes en Mi Roster.</p>;
  const char = charMap[charId], build = builds[charId], sets = build ? Object.entries(setCounts(build)).filter(([, n]) => n > 1) : [];
  const list = ownedIds.map((id) => charMap[id]).sort((a, b) => a.name.localeCompare(b.name));
  const count = (id) => builds[id]?.artifacts.length ?? 0;
  return (
    <div className="space-y-6">
      <div className="max-w-3xl">
        <h2 className="text-2xl font-bold text-white">Mis Artefactos</h2>
        <p className="text-sm text-slate-400 mt-1">Añade lo que llevan tus personajes para saber si tus equipos harán más o menos daño de lo habitual.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-300">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="font-bold text-white flex items-center gap-2"><UserRound className="w-4 h-4 text-sky-400" /> Varios de golpe: tu vitrina</h3>
          <p>En el juego, pon en la vitrina de tu perfil los personajes que quieras y activa "Mostrar detalles de personajes". Espera un par de minutos y pulsa <b className="text-white">Sincronizar UID</b>.</p>
          <p>Luego cámbialos por otros y repite: la app recuerda los anteriores.</p>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
          <h3 className="font-bold text-white flex items-center gap-2"><Camera className="w-4 h-4 text-amber-400" /> Uno a uno: con capturas</h3>
          <p>Elige aquí el personaje. En el juego, abre cada uno de sus 5 artefactos y pulsa <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-xs">{hotkey}</kbd>. Cada pieza se guarda sola en su hueco.</p>
          <p>También puedes pegar la captura con Ctrl+V o subir varias a la vez.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2 max-h-[640px] overflow-y-auto pr-1">
          {list.map((c) => (
            <button key={c.id} onClick={() => setCharId(c.id)} aria-pressed={c.id === charId} className={`w-full p-2 rounded-xl border text-left flex items-center gap-2.5 ${c.id === charId ? 'bg-amber-400/15 border-amber-400/60' : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800'}`}>
              <CharacterAvatar character={c} size="xs" rounded="rounded-lg" />
              <span className="flex-1 text-sm font-bold text-white truncate">{c.name}</span>
              <span className="text-xs text-slate-400">{count(c.id)} de 5</span>
              <ArtifactMark known={count(c.id) === 5} />
            </button>
          ))}
        </div>
        <div className="lg:col-span-8 bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CharacterAvatar character={char} size="md" />
              <div>
                <h3 className="text-xl font-bold text-white">{char.name}</h3>
                <p className="text-xs text-slate-400">{sets.map(([s, n]) => `${n} piezas ${s}`).join(' + ') || `${count(charId)} de 5 artefactos`}</p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer focus-within:ring-2 focus-within:ring-white">
              <Upload className="w-4 h-4" /> {scanning ? 'Leyendo...' : 'Subir capturas'}
              <input type="file" accept="image/*" multiple disabled={scanning} className="sr-only" onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; onFiles(files); }} />
            </label>
          </div>
          {warnings.length > 0 && <p role="alert" className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">{warnings.join(' ')}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PIECES.map((piece) => {
              const a = build?.artifacts.find((x) => x.piece === piece), e = a && evaluate(a, char);
              return (
                <div key={piece} className={`rounded-xl border p-3 text-xs space-y-1 ${a ? 'bg-slate-950/60 border-slate-700' : 'border-dashed border-slate-700'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-white">{piece}{a && <span className="text-amber-300"> • {a.mainStat}</span>}</p>
                    {a && <span className={`px-2 py-0.5 rounded border font-black ${TIER_CLASS[e.tier]}`}>{e.tier}</span>}
                  </div>
                  {a ? (
                    <>
                      <p className="text-slate-300">{a.set ?? 'Set sin identificar'}</p>
                      <p className="text-slate-400">{a.substats.map((s) => `${s.name} ${s.value}`).join(' • ')}</p>
                      <div className="flex gap-3 pt-1">
                        <button onClick={() => onEdit(a)} className="text-sky-400 hover:underline">Corregir</button>
                        <button onClick={() => setBuilds((b) => editBuild(b, charId, { artifacts: b[charId].artifacts.filter((x) => x.piece !== piece), manual: true }))} className="inline-flex items-center gap-1 text-rose-300 hover:underline"><Trash2 className="w-3 h-3" /> Quitar</button>
                      </div>
                    </>
                  ) : <p className="text-slate-400">Falta por añadir</p>}
                </div>
              );
            })}
          </div>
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
              <span className="block">Refinamiento del arma</span>
              <select disabled={!build?.weapon} value={build?.weapon?.refine ?? ''} onChange={(e) => { const refine = +e.target.value || null; setBuilds((b) => editBuild(b, charId, { weapon: { ...b[charId].weapon, refine } })); }} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white disabled:opacity-50">
                <option value="">{build?.weapon ? 'Sin indicar' : 'Elige antes un arma'}</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>R{n}</option>)}
              </select>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
