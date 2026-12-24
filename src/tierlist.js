import data from './tierlist.json' with { type: 'json' };
import { charMap } from './logic.js';

export const TIER_SITES = data.sites, TIER_DATE = data.date, TIER_USAGE = data.usage;
export const TIER_ROLES = [['main', 'Daño principal'], ['sub', 'Daño secundario'], ['support', 'Apoyo']];
// `score`: en qué parte de las listas queda de media (100 = lo más alto). Los cortes son de la app
const CUTS = [['SS', 84], ['S', 66], ['A', 50], ['B', 33], ['C', 16], ['D', 0]];
const tierOf = (score) => CUTS.find(([, min]) => score >= min)[0];
export const TIERLIST = data.list.map((e) => ({
  ...e, key: `${e.id}${e.el ?? ''}`, name: e.el ? `Viajero ${e.el}` : charMap[e.id].name, element: e.el ?? charMap[e.id].element,
  tier: tierOf(e.score), used: data.usage.tiers[`${e.id}${(e.el ?? '').toLowerCase()}`] ?? null, cons: Math.max(...e.votes.map((v) => v.cons))
}));
export const tierRows = (role, only = null) => CUTS.map(([tier]) => [tier, TIERLIST.filter((e) => e.role === role && e.tier === tier && (!only || only.includes(e.id)))]);
