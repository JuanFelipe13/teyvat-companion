import { weaponStars } from './myteams.js';

const WORTH = { alto: 'se nota mucho', medio: 'se nota algo', bajo: 'se nota poco' };

function Block({ title, children }) {
  return (
    <div className="space-y-1.5">
      <h5 className="text-[11px] font-bold uppercase text-slate-400">{title}</h5>
      {children}
    </div>
  );
}

function Options({ items, label }) {
  return (
    <ol className="space-y-1.5">
      {items.map((x, i) => (
        <li key={x.name} className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5">
          <p className={`font-bold ${i ? 'text-slate-200' : 'text-amber-300'}`}>{i + 1}. {label ? label(x.name) : x.name}</p>
          {x.why && <p className="text-slate-400">{x.why}</p>}
        </li>
      ))}
    </ol>
  );
}

// Una build explicada. `build` es un elemento de builds.json y `level` el consejo de nivel del personaje (puede faltar).
export default function BuildDetails({ charId, build, level }) {
  const { er } = build;
  return (
    <div data-build={charId} className="space-y-4 text-xs text-slate-300">
      <div>
        <h4 className="text-sm font-bold text-white">{build.name}</h4>
        <p><b className="text-slate-200">Cuándo usarla:</b> {build.when}</p>
        {build.fits?.reaction && <p className="text-sky-300">Reacción: {build.fits.reaction}</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Block title="Sets de artefactos"><Options items={build.sets} /></Block>
        <Block title="Armas"><Options items={build.weapons} label={(n) => { const s = weaponStars(n); return s ? `${n} (${s}★)` : n; }} /></Block>
        <Block title="Stats principales">
          <dl className="space-y-1">
            {Object.entries(build.main).map(([piece, stats]) => (
              <div key={piece} className="flex gap-2"><dt className="w-14 shrink-0 text-slate-400">{piece}</dt><dd className="font-bold text-white">{stats.join(' o ')}</dd></div>
            ))}
          </dl>
        </Block>
        <Block title="Substats, de más a menos importante"><p className="text-white">{build.subs.join(' > ')}</p></Block>
        <Block title="Recarga de Energía">
          {er ? <p><b className="text-white">{er.min === er.max ? `${er.min}%` : `De ${er.min}% a ${er.max}%`}</b>{er.note && `. ${er.note}`}</p> : <p className="text-slate-400">Las guías no dan una cifra.</p>}
        </Block>
        <Block title="Talentos, por orden"><p className="text-white">{build.talents}</p></Block>
      </div>
      {level && (
        <Block title="Hasta qué nivel subirlo">
          <p><b className="text-white">Nivel {level.goal}</b> ({WORTH[level.worth]}). {level.why}</p>
          {level.estimated && <p className="text-slate-400">Es una estimación nuestra: las guías no hablan del nivel de este personaje.</p>}
        </Block>
      )}
    </div>
  );
}
