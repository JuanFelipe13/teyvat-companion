// Nombres de personajes tal como los escriben las páginas -> identificador de la app
import { readFileSync } from 'node:fs';
const chars = Object.fromEntries(JSON.parse(readFileSync('src/gamedata.json', 'utf8')).characters.map((c) => [c.id, c]));
const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
export const ALIAS = { tsaritsa: 'anastasya', nastya: 'anastasya', childe: 'tartaglia', scaramouche: 'wanderer', ayaka: 'kamisatoayaka', ayato: 'kamisatoayato', kokomi: 'sangonomiyakokomi', heizou: 'shikanoinheizou', shinobu: 'kuki', kukishinobu: 'kuki', itto: 'aratakiitto', sara: 'kujousara', yae: 'yaemiko', yaemiko: 'yaemiko', mizuki: 'yumemizukimizuki', raidenshogun: 'raiden', shogun: 'raiden', kaedeharakazuha: 'kazuha', alhaitham: 'alhaitham', nitsa: 'vodyanitsa', trav: 'traveler', sand: 'sandrone', faru: 'faruzan' };
const EL = ['pyro', 'hydro', 'electro', 'dendro', 'anemo', 'cryo', 'geo'];
export function who(raw) {
  const c = raw.match(/\bC([1-6])\b/i)?.[1], k = key(raw.replace(/\bC[0-6]\b|\(.*?\)/gi, ''));
  const el = EL.find((e) => k.includes(e));
  if (/traveler|aether|lumine/.test(k) || (el && k.endsWith('mc')) || (k.endsWith('cmc') || k.endsWith('pmc') || k.endsWith('dmc'))) return { id: 'traveler', c: null, el: el ?? { cmc: 'cryo', pmc: 'pyro', dmc: 'dendro' }[k] };
  const id = ALIAS[k] ?? (chars[k] ? k : null);
  return id && { id, c: c ? +c : null };
}
export const text = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#8217;|&#x27;|&#39;/g, "'").replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#8212;/g, '—').replace(/&#8211;/g, '–').replace(/\s+/g, ' ').trim();
