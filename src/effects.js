import data from './stats.json' with { type: 'json' };

// Qué hace cada set con 4 piezas, resumido por nosotros a partir de los efectos del juego. Sin cifras: están en la ficha de la Wiki
export const FOUR = {
  'Instructor': 'Al reaccionar, da Maestría a todo el equipo.',
  'Exiliado': 'Al usar la Definitiva, da energía al resto del equipo.',
  'Nómada del Invierno': 'Mucha Prob. CRIT contra enemigos con Cryo o congelados.',
  'Domador de Truenos': 'Más daño contra enemigos con Electro.',
  'Virtuoso Corredor de Lava': 'Más daño contra enemigos con Pyro.',
  'Doncella Amada': 'El equipo recibe más curación.',
  'Final del Gladiador': 'Ataques normales más fuertes con espada, mandoble o lanza.',
  'Sombra Verde Esmeralda': 'Torbellinos más fuertes, y bajan la resistencia al elemento que esparcen.',
  'Orquesta del Errante': 'Ataques cargados más fuertes con arco o catalizador.',
  'Furia del Trueno': 'Reacciones Electro más fuertes y Elemental más a menudo.',
  'Bruja Carmesí en Llamas': 'Reacciones Pyro más fuertes, y más daño Pyro al usar la Elemental.',
  'Ritual Antiguo de la Nobleza': 'Al usar la Definitiva, sube el ATQ de todo el equipo.',
  'Caballería Sanguinaria': 'Al derrotar a un enemigo, cargados más fuertes y sin gastar aguante.',
  'Petra Arcaica': 'Al recoger un cristal, todo el equipo hace más daño de ese elemento.',
  'Retroceso del Meteorito': 'Con escudo, ataques normales y cargados más fuertes.',
  'Corazón de las Profundidades': 'Tras la Elemental, ataques normales y cargados más fuertes.',
  'Tenacidad de la Geoarmada': 'Al golpear con la Elemental, sube el ATQ y los escudos del equipo.',
  'Llamas Albinas': 'Al golpear con la Elemental, más ATQ y más daño físico.',
  'Reminiscencia de la Purificación': 'La Elemental gasta energía y a cambio refuerza mucho los ataques.',
  'Emblema del Destino': 'Cuanta más Recarga tengas, más daño hace la Definitiva.',
  'Cáscara de Sueños Opulentos': 'Va acumulando DEF y daño Geo.',
  'Perla Oceánica': 'Convierte la curación en daño a los enemigos.',
  'Deceso del Cinabrio': 'Tras la Definitiva, más ATQ cada vez que pierde Vida.',
  'Eco del Sacrificio': 'Los ataques normales a veces pegan mucho más fuerte.',
  'Recuerdos del Bosque': 'Baja la resistencia Dendro del enemigo.',
  'Sueños Áureos': 'Al reaccionar, da ATQ y Maestría según los elementos del equipo.',
  'Épica del Pabellón del Desierto': 'Tras un ataque cargado, ataques más rápidos y fuertes.',
  'Flor Olvidada del Paraíso': 'Florecimiento, Sobreflorecimiento y Crepitar más fuertes.',
  'Sueño de la Ninfa': 'Va acumulando ATQ y daño Hydro al golpear.',
  'Fulgor de Vurukasha': 'Elemental y Definitiva más fuertes, sobre todo al recibir daño.',
  'Cazador Fantasmal': 'Más Prob. CRIT cada vez que su Vida sube o baja.',
  'Compañía Dorada': 'Elemental más fuerte, sobre todo desde fuera del campo.',
  'Son de Antaño': 'Guarda lo que cura y lo añade al daño de los siguientes golpes.',
  'Murmullo del Bosque Reverberante': 'Tras la Elemental, más daño Geo; mucho más con escudo de cristal.',
  'Fragmento de la Armonía Fantasiosa': 'Más daño cada vez que cambia su Pacto Vital.',
  'Ensoñación Inacabada': 'Más daño mientras haya enemigos quemados cerca.',
  'Pergamino del Héroe de la Ciudad de las Cenizas': 'Al reaccionar, el equipo hace más daño de esos elementos.',
  'Códice de Obsidiana': 'Más Prob. CRIT al gastar noctambulismo (personajes de Natlan).',
  'Juramento de la Noche': 'Ataques en caída más fuertes.',
  'Réquiem del Corredor': 'Sin energía, ataques normales y Definitiva más fuertes.',
  'Noche de la Revelación del Cielo': 'Con reacciones lunares, más Prob. CRIT y reacciones más fuertes.',
  'Serenata de la Luna Tejida': 'Da Maestría al equipo y refuerza las reacciones lunares.',
  'Alborada de la Estrella del Alba y la Luna': 'Reacciones lunares más fuertes desde fuera del campo.',
  'Día de los Vientos Alzantes': 'Más ATQ al golpear; los Hexerei ganan además Prob. CRIT.',
  'Dádiva Celestial': 'Lo llevan los Hexerei: da daño elemental a todo el equipo.',
  'Desilusión Congelada en las Sombras': 'Superconductor más fuerte y más Prob. CRIT.',
  'Testimonio Escarlata': 'Torbellino Estelar más fuerte y más Prob. CRIT.',
  'Corazón Forjado': 'Más ATQ, y las reacciones estelares del equipo pegan más.',
  'Advenimiento de una Época': 'Más Prob. CRIT con daño Cryo, sobre todo en reacciones estelares.'
};
// Bonos de 2 piezas que no son una estadística de la suma (stats.json)
export const TWO = {
  'Sombra Verde Esmeralda': 'daño Anemo', 'Épica del Pabellón del Desierto': 'daño Anemo', 'Furia del Trueno': 'daño Electro', 'Bruja Carmesí en Llamas': 'daño Pyro',
  'Petra Arcaica': 'daño Geo', 'Corazón de las Profundidades': 'daño Hydro', 'Sueño de la Ninfa': 'daño Hydro', 'Nómada del Invierno': 'daño Cryo', 'Réquiem del Corredor': 'daño Cryo',
  'Recuerdos del Bosque': 'daño Dendro', 'Caballería Sanguinaria': 'daño físico', 'Llamas Albinas': 'daño físico', 'Ritual Antiguo de la Nobleza': 'daño de Definitiva',
  'Compañía Dorada': 'daño de Elemental', 'Cazador Fantasmal': 'daño de normales y cargados', 'Juramento de la Noche': 'daño en caída', 'Retroceso del Meteorito': 'fuerza de escudo',
  'Códice de Obsidiana': 'daño (solo personajes de Natlan)', 'Doncella Amada': 'curación', 'Perla Oceánica': 'curación', 'Son de Antaño': 'curación'
};
const plain = (n) => n.replace('%', '');
// "4 X" → su efecto; "2 X + 2 Y" → las dos estadísticas que suman
export const setAbout = (label) => {
  const parts = label.split(' + ');
  if (parts.length === 1) return FOUR[label.slice(2)] ?? null;
  const stats = [...new Set(parts.map((p) => TWO[p.slice(2)] ?? plain(data.sets[p.slice(2)]?.[0] ?? '')))].filter(Boolean);
  return stats.length ? `Suma ${stats.join(' y ')}.` : null;
};
export const weaponAbout = (name) => {
  const w = data.weapons[name];
  // Sin estadística en la suma pero con nivel 90: da daño físico (las de 1 y 2★ no dan nada y paran en 70)
  return w?.sub ? `Da ${plain(w.sub[0])}.` : w?.promote.at(-1)[0] === 90 ? 'Da daño físico.' : null;
};
