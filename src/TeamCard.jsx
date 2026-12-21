import { ChevronDown, ChevronUp, Crown, Gem, Shield } from 'lucide-react';
import { charMap, compareGear, teamRank } from './logic.js';
import { RANK_CLASS } from './tiers.js';
import CharacterAvatar from './CharacterAvatar.jsx';

export function ArtifactMark({ known = false }) {
  return (
    <span title={known ? 'Artefactos leídos' : 'Artefactos sin leer'} aria-label={known ? 'Artefactos leídos' : 'Artefactos sin leer'} role="img"
      className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-black ${known ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400/20 border border-amber-400/70 text-amber-300'}`}>{known ? '✓' : '?'}</span>
  );
}

const VERDICT = { more: 'Probablemente harás más daño', less: 'Probablemente harás menos daño', mixed: 'Tu daño puede variar' };
const COLOR = { more: 'text-emerald-300', less: 'text-rose-300', mixed: 'text-amber-300' };

// "C2 • Luz del Segador R1" de un personaje leído del UID
export const gearText = (b) => (b?.cons == null ? null : `C${b.cons} • ${b.weapon ? `${b.weapon.name} R${b.weapon.refine}` : 'sin arma'}`);

export function RankBadge({ rank, small = false }) {
  const Icon = rank.index >= 7 ? Crown : rank.index >= 4 ? Gem : Shield;
  return (
    <span className={`inline-flex items-center gap-1 rounded-lg border font-black ${RANK_CLASS[rank.name]} ${small ? 'px-1.5 py-0.5 text-[11px]' : 'px-2.5 py-1 text-sm'}`}>
      <Icon className={small ? 'w-3 h-3' : 'w-4 h-4'} aria-hidden="true" /> {rank.name}
    </span>
  );
}

export default function TeamCard({ team, builds, personal, open, onToggle }) {
  const gear = compareGear(team, builds);
  const rank = teamRank(personal?.dps, team.dps), potential = teamRank(personal?.potential, team.dps);
  const unread = personal?.dps ? team.members.filter((id, i) => !personal.mine[i]).map((id) => charMap[id].name) : [];
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
      <button onClick={onToggle} aria-expanded={open} className="w-full p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-left hover:bg-slate-800/40 transition-colors">
        <div className="shrink-0">
          <p className="text-xl font-black text-emerald-400">{team.dps.toLocaleString('es')} <span className="text-xs font-semibold">DPS</span></p>
          {team.needs && <p className="text-xs text-amber-300">Cifra con {team.needs}</p>}
          {personal?.dps && (
            <p className="text-sm font-bold text-amber-300">
              {personal.mine.every(Boolean) ? 'El tuyo' : `Con lo tuyo en ${personal.mine.filter(Boolean).length} de 4`}: {personal.dps.toLocaleString('es')} ({Math.round((personal.dps / team.dps) * 100)}%)
            </p>
          )}
          {!personal?.dps && gear.verdict && <p className={`text-xs font-bold ${COLOR[gear.verdict]}`}>{VERDICT[gear.verdict]}</p>}
          {personal?.error && <p className="text-xs text-rose-300 max-w-64">{personal.error}</p>}
          {rank && (
            <div className="flex flex-wrap items-center gap-1.5 my-1.5">
              <RankBadge rank={rank} />
              {unread.length > 0 && <span className="text-[11px] text-slate-400">provisional</span>}
              {potential?.index > rank.index && <><span className="text-[11px] text-slate-400">puede llegar a</span><RankBadge rank={potential} small /></>}
            </div>
          )}
          {team.db && !rank && <p className="text-[11px] font-bold text-slate-400">Sin rango</p>}
          <p className="text-[11px] text-slate-400">{team.db ? `Simulado en gcsim${team.year ? ` • ${team.year}` : ''}` : `Cálculo de Gwisted${team.beta ? ' • datos de la beta' : ''}`}{team.rotation ? (team.explained ? ' • rotación explicada' : ' • con rotación') : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {team.members.map((id) => (
            <span key={id} className={`flex items-center gap-2 pr-3 pl-1.5 py-1 rounded-xl border ${team.missing?.includes(id) ? 'bg-rose-500/10 border-rose-500/40 border-dashed text-rose-300' : 'bg-slate-800/90 border-slate-700 text-white'}`}>
              <CharacterAvatar character={charMap[id]} size="xs" rounded="rounded-lg" />
              <span className="text-xs font-semibold">{charMap[id].name}{team.missing?.includes(id) ? ' (te falta)' : builds?.[id]?.cons != null ? ` C${builds[id].cons}` : ''}</span>
              {!team.missing?.includes(id) && <ArtifactMark known={!!builds?.[id]} />}
            </span>
          ))}
          {open ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </div>
      </button>
      {open && (
        <div className="p-4 border-t border-slate-800 space-y-4 bg-slate-950/40">
          {rank && (
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs space-y-1.5">
              <p className="text-white"><b>Ahora: {rank.name}</b> — haces el {rank.pct}% del DPS de referencia de este equipo.{rank.next && ` Te faltan ${rank.next.dps.toLocaleString('es')} DPS para ${rank.next.name}.`}</p>
              <p className="text-slate-300"><b>Potencial: {potential.name}</b> — {personal.potential.toLocaleString('es')} DPS ({potential.pct}%) con tus constelaciones y armas, todo a nivel 90, talentos 9 y artefactos como los de la simulación.</p>
              {unread.length > 0 && <p className="text-amber-300">Rango provisional: de {unread.join(', ')} no se leyó el equipo y se usa el estándar.</p>}
            </div>
          )}
          {gear.verdict && (
            <div className="text-xs space-y-1">
              <p className={`font-bold uppercase ${COLOR[gear.verdict]}`}>{personal?.dps ? 'Qué cambia con lo tuyo' : `${VERDICT[gear.verdict]} que la cifra publicada`}</p>
              {gear.better.map((x) => <p key={x} className="text-emerald-300">▲ {x}</p>)}
              {gear.worse.map((x) => <p key={x} className="text-rose-300">▼ {x}</p>)}
              {!personal?.dps && <p className="text-slate-400">Es una orientación por constelaciones y arma; no cuenta tus artefactos.</p>}
            </div>
          )}
          {team.gear && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-emerald-400">Equipamiento usado para ese DPS</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                {team.members.map((id, i) => {
                  const g = team.gear[i];
                  return (
                    <div key={id} className="bg-slate-900 border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                      <p className="font-bold text-white">{charMap[id].name} <span className="text-slate-400 font-normal">C{g.c ?? '?'}{g.el && <> • <span className="capitalize">{g.el}</span></>}</span></p>
                      {team.split && (
                        <>
                          <p className="text-emerald-400 font-bold">{team.split.dps[i].toLocaleString('es')} DPS ({Math.round((team.split.dps[i] / team.split.dps.reduce((a, b) => a + b)) * 100)}%)</p>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: `${(team.split.dps[i] / Math.max(...team.split.dps)) * 100}%` }} /></div>
                          {team.split.field && <p className="text-slate-400">En campo: {team.split.field[i]}% del tiempo</p>}
                        </>
                      )}
                      {personal?.dps && <p className="text-amber-300 font-bold">{personal.mine[i] ? 'Tu equipo' : 'Equipo estándar'}: {personal.split[i].toLocaleString('es')} DPS</p>}
                      <p className="text-amber-300">{g.w}{g.r && ` R${g.r}`}</p>
                      <p className="text-slate-300">{g.s || (team.db ? 'Piezas sueltas' : 'Artefactos sin especificar')}</p>
                      <p className="pt-1 border-t border-slate-800 text-sky-300">{gearText(builds?.[id]) ? `Tú llevas: ${gearText(builds[id])}` : 'Tú llevas: ? (sin leer)'}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {team.note && <p className="text-xs text-amber-300">{team.note}</p>}
          {team.rotation ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-sky-400">Rotación paso a paso</p>
              {team.rotation.map((step, i) => (
                <div key={i} className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 flex items-center justify-center shrink-0">{i + 1}</span>
                  <CharacterAvatar character={charMap[step.member]} size="xs" rounded="rounded-lg" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{charMap[step.member].name} <span className="font-mono text-sky-400">• {step.action}</span></p>
                    {step.note && <p className="text-[11px] text-slate-400">{step.note}</p>}
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-slate-500">E = Habilidad Elemental, Q = Definitiva, N = ataque básico, C = ataque cargado. N3C = 3 básicos y un cargado.{!team.explained && (team.db ? ' Secuencia traducida automáticamente de la simulación.' : ' tE = pulsación corta, hE = mantener, D = esquivar; lo que va entre paréntesis es opcional.')}</p>
            </div>
          ) : team.desc && <p className="text-xs text-slate-400">Notas del autor (en inglés): {team.desc}</p>}
          {!team.db && <p className="text-xs text-slate-400">{team.beta ? 'Calculado con datos de la beta: puede cambiar con la versión final. ' : ''}{team.gear.some((g) => g.c == null) ? 'La fuente no indica todas las constelaciones (C?). ' : ''}No tiene rango ni DPS personal porque KQM aún no publica su simulación.</p>}
          <a href={team.url} target="_blank" rel="noreferrer" className="inline-block text-xs text-sky-400 hover:underline">{team.db ? 'Ver la simulación completa' : 'Ver el cálculo en Gwisted'}</a>
        </div>
      )}
    </div>
  );
}
