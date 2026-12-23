import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Circle, CheckCircle2, Lightbulb, Pencil } from 'lucide-react';
import { autoChecklist, charMap, evaluate, explain, isPercent, PIECES, recommendTeams } from './logic.js';
import guides from './builds.json' with { type: 'json' };
import { charWith, wornPlan } from './myteams.js';
import { totals } from './totals.js';
import { TIER_CLASS } from './tiers.js';
import { pieceIcon } from './wiki.js';
import { AlertLine } from './Alerts.jsx';
import BuildDetails, { BuildSummary } from './BuildDetails.jsx';
import CharacterAvatar from './CharacterAvatar.jsx';
import ElementBadge from './ElementBadge.jsx';
import Gear from './Gear.jsx';
import Tabs from './Tabs.jsx';
import TeamCard from './TeamCard.jsx';
import { CharacterInfo, WeaponImage, WikiImage, WikiLink } from './Wiki.jsx';

const IDEAL_LABELS = { cr: ['Prob. CRIT', '%'], cd: ['Daño CRIT', '%'], er: ['Recarga', '%'], em: ['Maestría', ''], hp: ['Vida', ''], atk: ['ATQ', ''], def: ['DEF', ''] };
const BOX = 'bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5';
const Title = ({ children }) => <h3 className="text-lg font-bold text-white">{children}</h3>;

const WORTH = [['✗ No le sirve', 'text-rose-300'], ['Aporta poco', 'text-slate-400'], ['✓ Útil', 'text-emerald-300'], ['✓ Muy útil', 'text-emerald-300']];
// Por qué una pieza tiene esa nota
function WhyScore({ artifact: a, char }) {
  const e = explain(a, char);
  return (
    <div id="por-que-nota" className="space-y-4 rounded-xl border border-slate-700 bg-slate-950/60 p-4 text-sm">
      <div className="flex items-start gap-3">
        <span className={`px-2.5 py-1 rounded-lg border text-lg font-black ${TIER_CLASS[e.tier]}`}>{e.tier}</span>
        <div><p className="font-bold text-white">{a.piece} de {a.mainStat} <span className="font-normal text-slate-400">({e.score} de 100)</span></p><p className="text-slate-300">{e.reason}</p></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
        <div className="space-y-1.5">
          <h4 className="font-bold text-white">Sus substats</h4>
          <ul className="space-y-1">{e.subs.map((s) => <li key={s.name} className="flex justify-between gap-3"><span className="text-slate-300">{s.name} <b className="text-white">{s.value}{isPercent(s.name) && '%'}</b></span><span className={`shrink-0 ${WORTH[s.worth][1]}`}>{WORTH[s.worth][0]}</span></li>)}</ul>
        </div>
        {e.advice.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-bold text-white">Qué debería tener</h4>
            {e.advice.map((t) => <p key={t} className="text-slate-300">{t}</p>)}
            {e.after && <p className="text-slate-300">Así sería una <b className={`px-1.5 rounded border ${TIER_CLASS[e.after.tier]}`}>{e.after.tier}</b> ({e.after.score} de 100).</p>}
          </div>
        )}
      </div>
    </div>
  );
}

// Lo que lleva puesto, de un vistazo
function Worn({ char, build, ideal, alerts, onReview, onEdit }) {
  const sum = totals(char.id, build), [all, setAll] = useState(false), [open, setOpen] = useState(null), shown = build?.artifacts.find((x) => x.piece === open);
  if (!build?.artifacts.length && !build?.weapon) {
    return (
      <section className={BOX}>
        <Title>Lo que lleva ahora</Title>
        <p className="text-sm text-slate-300">Todavía no sé qué lleva. Añade sus artefactos y su arma y te diré qué mejorar.</p>
        <button onClick={onEdit} className="px-4 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold">Añadir lo que lleva</button>
      </section>
    );
  }
  return (
    <section className={BOX}>
      <div className="flex items-center justify-between gap-3">
        <Title>Lo que lleva ahora</Title>
        <button onClick={onEdit} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900 text-sm font-bold text-slate-200 hover:bg-slate-800"><Pencil className="w-4 h-4" /> Cambiar</button>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div className="flex items-center gap-3">
          <WeaponImage name={build.weapon?.name} size="w-14 h-14" />
          <div>
            <p className="font-bold text-white">{build.weapon ? <WikiLink kind="weapon" id={build.weapon.name} /> : 'Arma sin indicar'}</p>
            <p className="text-sm text-slate-400">{[build.weapon?.level > 0 && `Nivel ${build.weapon.level}`, build.weapon?.refine && `R${build.weapon.refine}`].filter(Boolean).join(' • ')}</p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-2">
          {PIECES.map((piece) => {
            const a = build.artifacts.find((x) => x.piece === piece), tier = a && evaluate(a, char).tier;
            return (
              <li key={piece}>
                <button disabled={!a} onClick={() => setOpen(open === piece ? null : piece)} aria-expanded={open === piece} title={a ? `${piece}: ${a.mainStat}` : `${piece}: falta`} className={`w-20 py-2 rounded-xl border text-center text-xs ${open === piece ? 'border-amber-400 bg-slate-800 text-white' : 'border-transparent text-slate-400 enabled:hover:bg-slate-800'}`}>
                <span className="relative inline-flex">
                  <WikiImage name={a && pieceIcon(a.set, piece)} rarity={a ? 5 : 0} size="w-12 h-12" />
                  {a && <span className={`absolute -bottom-1.5 -right-2 px-1.5 rounded border font-black bg-slate-950 ${TIER_CLASS[tier]}`}><span className="sr-only">Nota </span>{tier}</span>}
                </span>
                <span className="block mt-1.5">{piece}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {shown ? <WhyScore artifact={shown} char={char} /> : build.artifacts.length > 0 && <p className="text-xs text-slate-400">Pulsa un artefacto para ver por qué tiene esa nota.</p>}
      {sum && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">
          {Object.entries(ideal).map(([k, goal]) => {
            const mine = sum.stats[k], [name, unit] = IDEAL_LABELS[k], ok = mine >= goal * 0.95;
            return (
              <div key={k} className="space-y-1.5 text-sm">
                <p className="text-slate-400">{name}</p>
                <p className="text-slate-400"><b className={`text-lg ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>{ok && '✓ '}{mine.toLocaleString('es')}{unit}</b> de {goal.toLocaleString('es')}{unit}</p>
                <div aria-hidden="true" className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className={`h-full rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, (mine / goal) * 100)}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}
      {sum?.missing.length > 0 && <p className="text-xs text-amber-200">Cálculo aproximado: {sum.missing.join('; ')}.</p>}
      {alerts.length > 0 ? (
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-white">Qué mejorar primero</h4>
          <ul className="space-y-2">{alerts.slice(0, all ? undefined : 2).map((a) => <AlertLine key={a.id} alert={a} onReview={onReview} />)}</ul>
          {alerts.length > 2 && <button onClick={() => setAll(!all)} aria-expanded={all} className="text-sm font-bold text-sky-400 hover:underline">{all ? 'Ver menos' : `Ver ${alerts.length - 2} más`}</button>}
        </div>
      ) : build.artifacts.length === 5 && <p className="text-sm text-emerald-300">✓ No veo nada que mejorar.</p>}
    </section>
  );
}

// Al entrar se ve solo la build; editar, guía, equipos y habilidades van en sus pestañas
export default function CharacterPage({ id, tab, setTab, builds, setBuilds, ownedIds, myTeams, setMyTeams, checklists, setChecklists, alerts, onReview, gear, onBack, backLabel, onToggle, onEvaluate, onOpen, onAllTeams, onMyTeams }) {
  const char = charMap[id], guide = char.guide, detail = guides[id], build = builds[id], owned = ownedIds.includes(id), [teamId, setTeamId] = useState(null), [plan, setPlan] = useState(() => wornPlan(detail.builds, build)), graded = charWith(id, detail.builds[plan]);
  const teams = useMemo(() => { const r = recommendTeams(ownedIds, id, { sort: 'sources', builds, limit: 5 }); return { list: [...r.full, ...r.near, ...r.far].slice(0, 5), total: r.totals.full + r.totals.near + r.totals.far }; }, [ownedIds, id, builds]);
  const saved = myTeams.filter((t) => t.members.includes(id));
  const currentChecklist = { ...autoChecklist(id, build), ...(build && { level: build.level >= detail.level.goal }), ...checklists[id] };
  const toggleChecklist = (key) => setChecklists((prev) => ({ ...prev, [id]: { ...prev[id], [key]: !currentChecklist[key] } }));
  const plans = detail.builds.length > 1 && (
    <label className="block space-y-1.5 text-sm text-slate-400">
      <span className="block">Cómo lo juegas</span>
      <select value={plan} onChange={(e) => setPlan(+e.target.value)} className="w-full sm:w-auto bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm font-bold text-white">{detail.builds.map((b, i) => <option key={b.name} value={i}>{b.name}</option>)}</select>
    </label>
  );
  return (
    <div className="space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-bold text-sky-400 hover:underline"><ArrowLeft className="w-4 h-4" /> {backLabel}</button>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <CharacterAvatar character={char} size="lg" rounded="rounded-2xl" />
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-white">{char.name}</h2>
            <p className="flex flex-wrap items-center gap-2 text-sm text-slate-400"><ElementBadge element={char.element} /> {guide.role}</p>
          </div>
        </div>
        <button onClick={() => onToggle(id)} aria-pressed={owned} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold ${owned ? 'border-transparent text-emerald-300 hover:bg-slate-900' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'}`}>{owned ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />} {owned ? 'Lo tengo' : 'Marcar que lo tengo'}</button>
      </div>
      <Tabs label={`Partes de ${char.name}`} value={tab} onChange={setTab} items={[['build', 'Build'], ['editar', 'Editar'], ['guia', 'Guía'], ['equipos', 'Equipos'], ['habilidades', 'Habilidades']]} />

      {tab === 'build' && <>
        {owned && <Worn char={graded} build={build} ideal={guide.ideal} alerts={alerts} onReview={onReview} onEdit={() => setTab('editar')} />}
        <section className={BOX}>
          <div className="flex flex-wrap items-end justify-between gap-4"><Title>Qué ponerle</Title>{plans}</div>
          <BuildSummary build={detail.builds[plan]} mine={build} />
          <button onClick={() => setTab('guia')} className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-400 hover:underline">Ver alternativas y consejos <ArrowRight className="w-4 h-4" /></button>
        </section>
      </>}

      {tab === 'editar' && (
        <section className={BOX}>
          <Title>Editar lo que lleva</Title>
          {owned ? <Gear char={graded} charId={id} builds={builds} setBuilds={setBuilds} onManual={onEvaluate} {...gear} /> : <p className="text-sm text-slate-400">Pulsa arriba «Marcar que lo tengo» para añadir sus artefactos, su arma y su nivel.</p>}
        </section>
      )}

      {tab === 'guia' && (
        <section className={BOX}>
          {plans}
          <BuildDetails key={plan} charId={id} build={detail.builds[plan]} level={detail.level} mine={build} />
          <div className="space-y-2 border-t border-slate-800 pt-5">
            <h4 className="text-sm font-bold text-white">Consejos</h4>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-300">{detail.tips.map((t) => <li key={t} className="flex gap-2.5 rounded-xl bg-slate-950/60 p-3"><Lightbulb className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />{t}</li>)}</ul>
          </div>
          {owned && (
            <div className="space-y-2 border-t border-slate-800 pt-5">
              <h4 className="text-sm font-bold text-white">Tu progreso</h4>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {[['level', `Nivel ${detail.level.goal}`], ['weapon', 'Arma 90'], ['talents', '2 talentos a 9+'], ['set', 'Set completo']].map(([key, label]) => (
                  <button key={key} onClick={() => toggleChecklist(key)} aria-pressed={!!currentChecklist[key]} className={`flex items-center gap-2 text-sm px-3 py-2.5 rounded-xl border ${currentChecklist[key] ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'}`}>
                    {currentChecklist[key] ? <Check className="w-4 h-4 shrink-0" /> : <Circle className="w-4 h-4 shrink-0" />} {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-slate-400">Fuentes: {[...new Set([...detail.sources, ...guide.sources])].map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline mr-2">{new URL(u).hostname.replace('www.', '')}</a>)}</p>
        </section>
      )}

      {tab === 'equipos' && (
        <section className="space-y-3">
          {saved.length > 0 && <p className="text-sm text-slate-300">Está en tus equipos guardados: {saved.map((t) => t.name).join(', ')}. <button onClick={onMyTeams} className="text-sky-400 font-bold hover:underline">Verlos</button></p>}
          {!teams.list.length && <p className="text-sm text-slate-400">Ninguna de las páginas que consultamos publica un equipo suyo.</p>}
          {teams.list.map((t) => <TeamCard key={t.id} team={t} builds={builds} guides={guides} teams={myTeams} setTeams={setMyTeams} onAddGear={onOpen} open={teamId === t.id} onToggle={() => setTeamId(teamId === t.id ? null : t.id)} />)}
          {teams.total > teams.list.length && <button onClick={onAllTeams} className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-bold text-sky-400 hover:bg-slate-800">Ver sus {teams.total.toLocaleString('es')} equipos</button>}
        </section>
      )}

      {tab === 'habilidades' && <section className={`${BOX} text-sm text-slate-300`}><CharacterInfo id={id} builds={builds} /></section>}
    </div>
  );
}
