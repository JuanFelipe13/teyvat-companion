// Botones de pestaña: `items` son [clave, texto]
export default function Tabs({ label, items, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
      {items.map(([key, text]) => <button key={key} onClick={() => onChange(key)} aria-pressed={value === key} className={`px-4 py-2 rounded-lg text-sm font-bold ${value === key ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}>{text}</button>)}
    </div>
  );
}
