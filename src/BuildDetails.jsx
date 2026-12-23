import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { setAbout, weaponAbout } from './effects.js';
import { pieceIcon, setNames, setIcon, weaponByName } from './wiki.js';
import { SetImages, SetLinks, WeaponImage, WikiImage, WikiLink } from './Wiki.jsx';

const WORTH = { alto: 'se nota mucho', medio: 'se nota algo', bajo: 'se nota poco' };
const Title = ({ children }) => <h5 className="text-xs font-bold uppercase tracking-wide text-slate-400">{children}</h5>;
const Badge = ({ children, mine }) => <span className={`px-2 py-0.5 rounded-md text-xs font-bold whitespace-nowrap ${mine ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-400 text-slate-950'}`}>{children}</span>;

const wearsSet = (mine, label) => {
  const counts = Object.groupBy(mine?.artifacts ?? [], (a) => a.set);
  return label.split(' + ').every((p) => { const n = +p[0]; return n > 0 && (counts[p.slice(2)]?.length ?? 0) >= n; });
};
function MainStats({ build }) {
  const set = setNames(build.sets[0].name).find(setIcon);
  return (
    <div className="space-y-2">
      <Title>Stat principal de cada pieza</Title>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {Object.entries(build.main).map(([piece, stats]) => (
          <div key={piece} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
            <WikiImage name={pieceIcon(set, piece)} rarity={5} size="w-10 h-10" />
            <div><dt className="text-xs text-slate-400">{piece}</dt><dd className="font-bold text-white">{stats[0]}{stats.length > 1 && <span className="font-normal text-slate-300"> o {stats.slice(1).join(' o ')}</span>}</dd></div>
          </div>
        ))}
      </dl>
    </div>
  );
}
const Subs = ({ build }) => (
  <div className="space-y-2">
    <Title>Substats, por orden</Title>
    <ol className="flex flex-wrap gap-1.5">{build.subs.map((s, i) => <li key={s} className={`px-2.5 py-1 rounded-lg border ${i ? 'border-slate-700 bg-slate-950/60 text-slate-200' : 'border-amber-400/50 bg-amber-400/10 font-bold text-amber-200'}`}>{i + 1}. {s}</li>)}</ol>
  </div>
);

// Lo justo para equiparlo: la mejor arma, el mejor set y qué stats buscar
export function BuildSummary({ build, mine }) {
  const [weapon] = build.weapons, [set] = build.sets;
  return (
    <div className="space-y-5 text-sm">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Best title="Arma" image={<WeaponImage name={weapon.name} size="w-16 h-16" />} name={<WikiLink kind="weapon" id={weapon.name} />} about={weaponAbout(weapon.name)} worn={mine?.weapon?.name === weapon.name} />
        <Best title="Artefactos" image={<SetImages label={set.name} size="w-16 h-16" />} name={<SetLinks label={set.name} />} about={setAbout(set.name)} worn={wearsSet(mine, set.name)} />
      </div>
      <MainStats build={build} />
      <Subs build={build} />
    </div>
  );
}
const Best = ({ title, image, name, about, worn }) => (
  <div className="flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-950/60 p-4">
    {image}
    <div className="min-w-0 space-y-0.5"><p className="flex flex-wrap items-center gap-2 text-slate-400">{title}{worn && <Badge mine>✓ Ya lo llevas</Badge>}</p><p className="text-base font-bold leading-snug text-white">{name}</p><p className="text-slate-300">{about}</p></div>
  </div>
);

// La mejor opción en grande y las demás como lista corta con imagen
function Options({ title, items, worn, image, link, note, about }) {
  const [best, ...rest] = items;
  return (
    <div className="space-y-2">
      <Title>{title}</Title>
      <div className="flex gap-3 rounded-xl border border-amber-400/50 bg-amber-400/5 p-3">
        {image(best.name, 'w-16 h-16')}
        <div className="min-w-0 space-y-1">
          <p className="flex flex-wrap gap-1.5"><Badge>Mejor opción</Badge>{worn(best.name) && <Badge mine>✓ Ya lo llevas</Badge>}</p>
          <p className="text-base font-bold leading-snug text-white">{link(best.name)}</p>
          <p className="text-sm text-slate-300">{about(best.name)}</p>
        </div>
      </div>
      {rest.length > 0 && (
        <ol start={2} className="space-y-1.5">
          {rest.map((x, i) => (
            <li key={x.name} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2">
              <span className="w-4 text-center text-sm font-bold text-slate-400">{i + 2}</span>
              {image(x.name, 'w-10 h-10')}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">{link(x.name)}</p>
                <p className="text-xs text-slate-400">{about(x.name)}</p>
              </div>
              {worn(x.name) ? <Badge mine>✓ Ya lo llevas</Badge> : note?.(x.name)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// Una build explicada. `build` es un elemento de builds.json, `level` el consejo de nivel (puede faltar) y `mine` lo que lleva el jugador (puede faltar).
export default function BuildDetails({ charId, build, level, mine }) {
  const { er } = build, [more, setMore] = useState(false);
  return (
    <div data-build={charId} className="space-y-5 text-sm text-slate-300">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Options title="Armas" items={build.weapons} about={weaponAbout} worn={(n) => mine?.weapon?.name === n} image={(n, size) => <WeaponImage name={n} size={size} />} link={(n) => <WikiLink kind="weapon" id={n} />} note={(n) => <span className="text-xs text-slate-400">{weaponByName[n] && `${weaponByName[n].rarity}★`}</span>} />
        <Options title="Artefactos" items={build.sets} about={setAbout} worn={(n) => wearsSet(mine, n)} image={(n, size) => <SetImages label={n} size={size} />} link={(n) => <SetLinks label={n} />} />
      </div>
      <MainStats build={build} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Subs build={build} />
        <dl className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><dt><Title>Recarga</Title></dt><dd className="text-base font-bold text-white">{er ? (er.min === er.max ? `${er.min}%` : `${er.min}–${er.max}%`) : 'Sin cifra'}</dd></div>
          <div className="space-y-1"><dt><Title>Talentos</Title></dt><dd className="font-bold text-white">{build.talents}</dd></div>
          {level && <div className="space-y-1"><dt><Title>Nivel</Title></dt><dd className="font-bold text-white">{level.goal} <span className="font-normal text-slate-400">({WORTH[level.worth]})</span></dd></div>}
        </dl>
      </div>
      {more && (
        <div className="max-w-[70ch] space-y-1.5 rounded-xl bg-slate-950/60 p-3">
          <p><b className="text-white">Cuándo usarla:</b> {build.when.replace(/^La general: ./, (x) => x.at(-1).toUpperCase())}</p>
          {er?.note && <p><b className="text-white">Recarga:</b> {er.note}</p>}
          {build.fits?.reaction && <p><b className="text-white">Reacción:</b> {build.fits.reaction}</p>}
          {level && <p><b className="text-white">Nivel:</b> {level.why}{level.estimated && ' (Estimación nuestra: las guías no hablan de su nivel.)'}</p>}
        </div>
      )}
      <button onClick={() => setMore(!more)} aria-expanded={more} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 hover:bg-slate-800">{more ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />} {more ? 'Ocultar explicaciones' : 'Ver por qué'}</button>
    </div>
  );
}
