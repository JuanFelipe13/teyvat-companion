import { charMap } from './logic.js';

// Quién se queda en el campo pegando, según el rol de su guía: a mayor número, más "DPS principal"
export function fieldScore(id) {
  const r = charMap[id].guide.role;
  if (/^(sub|dps secundario|apoyo)/i.test(r) || /fuera del? campo|Viajero/i.test(r)) return 0;
  if (id === 'mavuika' || /también apoyo/i.test(r)) return 2.5; // también juegan fuera del campo: ceden el sitio a otro DPS
  if (/^dps.*principal/i.test(r)) return 4;
  if (/en campo|a[eé]reo/i.test(r)) return 3;
  return /^(dps|conductor)/i.test(r) ? 2 : /^(torbellino|escudo.*dps)/i.test(r) ? 1 : 0;
}
export const isMainDps = (id) => fieldScore(id) >= 2;
export const heals = (id) => /cura|sanador/i.test(charMap[id].guide.role);
export const shields = (id) => /escud|protecci/i.test(charMap[id].guide.role);

const FIELD = [[/picado|ca[ií]da/i, 'ataques en caída'], [/cargad/i, 'ataques cargados'], [/./, 'ataques básicos']];

// Rotación por reglas para equipos sin una publicada. No conoce duraciones ni recargas: es solo un orden de salida.
// ponytail: se guía por el texto del rol; si hiciera falta afinar, añadir a cada guía cuánto dura su E y su Q
export function estimateRotation(members, lead = null) {
  // A igualdad gana el que va antes en el equipo
  const dps = lead ?? members.reduce((best, m) => (fieldScore(m) > fieldScore(best) ? m : best));
  const role = (id) => charMap[id].guide.role;
  // Orden comprobado con las rotaciones publicadas: el daño que se queda fuera del campo, mejoras, sanadores y Anemo
  const phase = (id) => (charMap[id].element === 'Anemo' && !isMainDps(id) ? 3 : /^(sub|dps|.*DPS secundario)/i.test(role(id)) ? 0 : heals(id) ? 2 : 1);
  const rest = members.filter((m) => m !== dps).map((m, i) => [phase(m), i, m]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const steps = rest.map(([p, , member]) => {
    const does = [shields(member) && 'protege al equipo', heals(member) && 'cura'].filter(Boolean).join(' y ');
    const why = p === 3 ? 'Va justo antes del DPS: los demás ya han aplicado su elemento y su apoyo llega recién puesto'
      : p === 0 ? 'Entra pronto: su daño y su elemento siguen activos mientras salen los demás'
      : 'Activa sus mejoras cerca del turno del DPS, para que las aproveche';
    return { member, action: 'E, Q', note: does ? `${why}; además ${does}.` : `${why}.` };
  });
  steps.push({ member: dps, action: `E, Q, ${FIELD.find(([re]) => re.test(role(dps)))[1]}`, note: `${lead || fieldScore(dps) ? '' : 'Nadie del equipo tiene rol de DPS en campo, así que se propone al primero de la lista. '}Se queda en el campo pegando hasta que se acaben las mejoras; después se repite desde el primer paso.` });
  return steps;
}
