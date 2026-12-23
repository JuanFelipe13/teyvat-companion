import { ChevronDown, ChevronUp } from 'lucide-react';
import { charMap, compareGear } from './logic.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import BuildDetails from './BuildDetails.jsx';
import { SetImages, SetLinks, WeaponImage, WikiLink } from './Wiki.jsx';
import { SaveTeamButton } from './MyTeams.jsx';
import { pickBuild } from './myteams.js';
import { estimateRotation } from './rotation.js';

export function ArtifactMark({ known = false }) {
  return (
    <span title={known ? 'Artefactos leídos' : 'Artefactos sin leer'} aria-label={known ? 'Artefactos leídos' : 'Artefactos sin leer'} role="img"
      className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-xs font-black ${known ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400/20 border border-amber-400/70 text-amber-300'}`}>{known ? '✓' : '?'}</span>
  );
}

const VERDICT = { more: 'Probablemente harás más daño', less: 'Probablemente harás menos daño', mixed: 'Tu daño puede variar' };
const COLOR = { more: 'text-emerald-300', less: 'text-rose-300', mixed: 'text-amber-300' };

// "C2 • Luz del Segador R1" de un personaje leído del UID o añadido a mano
export const gearText = (b) => (b?.cons == null && !b?.weapon ? null : `C${b.cons ?? '?'} • ${b.weapon ? `${b.weapon.name}${b.weapon.refine ? ` R${b.weapon.refine}` : ''}` : 'arma sin indicar'}`);

export default function TeamCard({ team, builds, guides, teams, setTeams, open, onToggle, onAddGear }) {
  const picks = open ? team.members.map((id) => pickBuild(id, team.members, guides, builds)) : [], rotation = open && (team.rotation ?? estimateRotation(team.members, picks[0].lead));
  const gear = compareGear(team, builds, guides), n = team.sources.length;
  const needs = Object.entries(team.dps?.cons ?? {}).map(([id, c]) => `${charMap[id].name} C${c}`).join(' y ');
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden">
      <button onClick={onToggle} aria-expanded={open} className="w-full p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-left hover:bg-slate-800/40 transition-colors">
        <div className="shrink-0 md:max-w-72">
          <p className="text-sm font-black text-emerald-400">{n > 1 ? `Lo recomiendan ${n} páginas` : 'Lo recomienda 1 página'}</p>
          {team.dps && (
            <p className="text-sm font-bold text-white">≈ {(Math.round(team.dps.value / 1000) * 1000).toLocaleString('es')} DPS <span className="text-xs font-normal text-slate-400">según {team.dps.site}{needs && ` con ${needs}`}{team.dps.beta && ' (beta)'}</span></p>
          )}
          {gear.verdict && <p className={`text-xs font-bold ${COLOR[gear.verdict]}`}>{VERDICT[gear.verdict]}</p>}
          <p className="text-xs text-slate-400">{team.sources.map((s) => s.site).join(' • ')}{team.rotation ? (team.explained ? ' • rotación explicada' : ' • con rotación') : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          {team.members.map((id) => (
            <span key={id} className={`flex items-center gap-2 pr-3 pl-1.5 py-1 rounded-xl border ${team.missing?.includes(id) ? 'bg-rose-500/10 border-rose-500/40 border-dashed text-rose-300' : 'bg-slate-800/90 border-slate-700 text-white'}`}>
              <CharacterAvatar character={charMap[id]} size="xs" rounded="rounded-lg" />
              <span className="text-xs font-semibold">{charMap[id].name}{team.missing?.includes(id) ? ' (te falta)' : builds?.[id]?.cons != null ? ` C${builds[id].cons}` : ''}</span>
              {!team.missing?.includes(id) && <ArtifactMark known={!!builds?.[id]?.artifacts.length} />}
            </span>
          ))}
          {open ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
        </div>
      </button>
      {open && (
        <div className="p-4 border-t border-slate-800 space-y-4 bg-slate-950/40">
          <SaveTeamButton teams={teams} setTeams={setTeams} members={team.members} />
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase text-emerald-400">{team.gear ? 'Equipamiento recomendado' : 'Equipamiento de cada uno para este equipo'}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
              {team.members.map((id, i) => {
                const g = team.gear?.[i], pick = picks[i], c = g?.c ?? team.cons?.[id], mine = gearText(builds?.[id]), pieces = builds?.[id]?.artifacts.length;
                return (
                  <div key={id} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm space-y-2">
                    <p className="font-bold text-white"><WikiLink kind="character" id={id} /> {c != null && <span className="text-slate-400 font-normal">C{c}</span>}{id === 'traveler' && team.el && <span className="text-slate-400 font-normal capitalize"> {team.el}</span>}</p>
                    <div className="flex items-center gap-2.5"><WeaponImage name={g?.w || pick.build.weapons[0].name} size="w-10 h-10" /><p className="min-w-0 text-amber-200"><WikiLink kind="weapon" id={g?.w || pick.build.weapons[0].name} />{g?.w && g.r ? ` R${g.r}` : ''}</p></div>
                    <div className="flex items-center gap-2.5"><SetImages label={g?.s || pick.set.name} size="w-10 h-10" /><p className="min-w-0 text-slate-200"><SetLinks label={g?.s || pick.set.name} /></p></div>
                    {!team.missing?.includes(id) && (
                      <div className="pt-1 border-t border-slate-800">
                        <p className="text-sky-300">Tú llevas: {[mine, pieces && `${pieces} de 5 artefactos`].filter(Boolean).join(' • ') || '? (sin leer)'}</p>
                        {pieces !== 5 && <button onClick={() => onAddGear(id)} className="text-sky-400 font-bold hover:underline">Añadir artefactos</button>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {rotation && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-sky-400">{team.rotation ? 'Rotación paso a paso' : 'Rotación orientativa'}</p>
              {!team.rotation && <p className="text-xs text-amber-300">Ninguna página publica la rotación de este equipo. Este orden lo calcula la app según el papel de cada uno: úsalo como punto de partida.</p>}
              {rotation.map((step, i) => (
                <div key={i} className="flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                  <span className="w-5 h-5 rounded-full bg-slate-800 border border-slate-700 text-xs font-bold text-amber-300 flex items-center justify-center shrink-0">{i + 1}</span>
                  <CharacterAvatar character={charMap[step.member]} size="xs" rounded="rounded-lg" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{charMap[step.member].name} <span className="font-mono text-sky-400">• {step.action}</span></p>
                    {step.note && <p className="text-xs text-slate-400">{step.note}</p>}
                  </div>
                </div>
              ))}
              <p className="text-xs text-slate-400">E = Habilidad Elemental, Q = Definitiva, N = ataque básico, C = ataque cargado. N3C = 3 básicos y un cargado.{team.rotation && !team.explained && ' tE = pulsación corta, hE = mantener, D = esquivar; lo que va entre paréntesis es opcional.'}</p>
            </div>
          )}
          {gear.verdict && (
            <details className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm">
              <summary className={`cursor-pointer font-bold ${COLOR[gear.verdict]}`}>{VERDICT[gear.verdict]}: por qué</summary>
              <div className="pt-2 space-y-1">
              {gear.better.map((x) => <p key={x} className="text-emerald-300">▲ {x}</p>)}
              {gear.worse.map((x) => <p key={x} className="text-rose-300">▼ {x}</p>)}
              <p className="text-slate-400">Es una orientación según constelaciones, arma y artefactos; no es un cálculo de daño.</p>
              </div>
            </details>
          )}
          <details className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 text-sm">
            <summary className="cursor-pointer font-bold text-white">Build de cada uno, con detalle</summary>
            <div className="pt-3 space-y-2">
            {team.members.map((id, i) => (
              <details key={id} className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                <summary className="cursor-pointer text-xs font-bold text-white">{charMap[id].name}: <span className="font-normal text-slate-300">{picks[i].build.name}</span></summary>
                <div className="pt-3 space-y-3">
                  <p className="text-xs text-sky-300">{picks[i].why}</p>
                  {!team.gear && picks[i].swap && <p className="text-xs text-amber-300">{picks[i].swap}</p>}
                  <BuildDetails charId={id} build={picks[i].build} level={guides[id]?.level} mine={builds?.[id]} />
                </div>
              </details>
            ))}
          </div>
          </details>
          {team.dps && <p className="text-xs text-slate-400">El DPS es un cálculo de {team.dps.site}, no el tuyo{team.dps.beta ? '. Usa datos de la beta y puede haber cambiado' : ''}. <a href={team.dps.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline">Ver el cálculo</a></p>}
          <p className="text-xs text-slate-400">Ver en: {team.sources.map((s) => <a key={s.site} href={s.url} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline mr-3">{s.site}</a>)}</p>
        </div>
      )}
    </div>
  );
}
