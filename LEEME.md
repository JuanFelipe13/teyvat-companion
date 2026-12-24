# TF Genshin Checker (beta)

Antes se llamaba Teyvat Companion: al actualizar se conservan los datos.

**Para usarla:** descarga `TF-Genshin-Checker-Instalador.exe` de la [última versión](https://github.com/JuanFelipe13/tf-genshin-checker/releases/latest) y ábrelo. Puedes elegir en qué carpeta instalarla; las actualizaciones la respetan. Crea un acceso directo en el escritorio. Desde la 1.6.0, la app avisa cuando hay una versión nueva y se actualiza con un botón.

**Qué hay dentro:**

- **Inicio:** resumen y alertas de lo que puedes mejorar.
- **Personajes:** los que tienes. Al pulsar uno se ve lo que lleva, sus estadísticas, qué le conviene y sus equipos. También se puede evaluar un artefacto suelto.
- **Equipos:** los tuyos y, en otra pestaña, los recomendados.
- **Deseos:** los banners actuales y tu historial.
- **Tier list** (dentro de Personajes): los mejores por papel, según la media de Prydwen y Genshin-Builds; el uso en el Abismo (Genshin.gg) sale solo como dato. Se renueva con `npm run tierlist`.
- **Wiki:** qué hace cada personaje, arma y set, y con qué se mejora. Pulsando un nombre subrayado con puntos en cualquier parte se abre su ficha encima.

Las fichas de la wiki se descargan de [gi.yatta.moe](https://gi.yatta.moe/es) al abrirlas y se guardan en el ordenador, así que solo la primera vez hace falta internet. Se renuevan solas cada 30 días.

**Cuando salga una versión nueva del juego** (personajes, armas o sets nuevos), en esta carpeta:

1. `npm install` (solo la primera vez)
2. `npm run datos` descarga nombres y retratos nuevos
   y `node scripts/update-stats.mjs`, las estadísticas de personajes y armas y las imágenes de la wiki (`src/stats.json`)
3. `npm test` comprueba que todo siga bien
4. Sube el número de `version` en `package.json` y guarda los cambios en git
5. `npm run publicar` crea el instalador y lo publica: las apps instaladas ofrecerán actualizarse

Las builds detalladas de cada personaje (variantes por equipo, recarga y nivel aconsejado) están en `src/builds.json`; si sale un personaje nuevo hay que añadirlo ahí. Los 5★ que pueden salir al perder el 50/50 están en `STANDARD`, en `src/wishes.js`.
Las guías generales están en `src/guides.json` (con el enlace a la fuente de cada una).
`npm run equipos` vuelve a reunir los equipos de Prydwen, las guías de KQM, Genshin-Builds, Genshin.gg y Gwisted en `src/teams.json`, con enlace a cada página. Tarda unos 25 minutos porque Prydwen pide esperar 10 segundos entre páginas.

Proyecto de fans sin relación con HoYoverse. Los nombres e imágenes de Genshin Impact pertenecen a HoYoverse.
