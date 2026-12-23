import { Zap, Flame, Droplets, Wind, Leaf, Snowflake, Mountain } from 'lucide-react';

// --- CONFIGURACIÓN DE ELEMENTOS ---
export const ELEMENTS = {
  Dendro: {
    name: 'Dendro',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/40',
    glow: 'shadow-emerald-500/20',
    icon: Leaf
  },
  Hydro: {
    name: 'Hydro',
    color: 'text-sky-400',
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/40',
    glow: 'shadow-sky-500/20',
    icon: Droplets
  },
  Pyro: {
    name: 'Pyro',
    color: 'text-orange-400',
    bg: 'bg-orange-500/15',
    border: 'border-orange-500/40',
    glow: 'shadow-orange-500/20',
    icon: Flame
  },
  Electro: {
    name: 'Electro',
    color: 'text-purple-400',
    bg: 'bg-purple-500/15',
    border: 'border-purple-500/40',
    glow: 'shadow-purple-500/20',
    icon: Zap
  },
  Anemo: {
    name: 'Anemo',
    color: 'text-teal-300',
    bg: 'bg-teal-400/15',
    border: 'border-teal-400/40',
    glow: 'shadow-teal-400/20',
    icon: Wind
  },
  Cryo: {
    name: 'Cryo',
    color: 'text-cyan-200',
    bg: 'bg-cyan-300/15',
    border: 'border-cyan-300/40',
    glow: 'shadow-cyan-300/20',
    icon: Snowflake
  },
  Geo: {
    name: 'Geo',
    color: 'text-amber-400',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    glow: 'shadow-amber-500/20',
    icon: Mountain
  }
};

export default function ElementBadge({ element, size = 'sm' }) {
  const el = ELEMENTS[element];
  if (!el) return <span className="text-xs text-slate-400">Varios elementos</span>;
  const Icon = el.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border ${el.bg} ${el.border} ${el.color} ${size === 'xs' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'} font-medium`}>
      <Icon className={size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      {el.name}
    </span>
  );
}
