# Teyvat Companion

**Para usarla:** descarga `Teyvat-Companion-Instalador.exe` de la [última versión](https://github.com/JuanFelipe13/teyvat-companion/releases/latest) y ábrelo. Puedes elegir en qué carpeta instalarla; las actualizaciones la respetan. Crea un acceso directo en el escritorio. Desde la 1.6.0, la app avisa cuando hay una versión nueva y se actualiza con un botón.

**Cuando salga una versión nueva del juego** (personajes, armas o sets nuevos), en esta carpeta:

1. `npm install` (solo la primera vez)
2. `npm run datos` descarga nombres y retratos nuevos
3. `npm test` comprueba que todo siga bien
4. Sube el número de `version` en `package.json` y guarda los cambios en git
5. `npm run publicar` crea el instalador y lo publica: las apps instaladas ofrecerán actualizarse

Las guías están en `src/guides.json` (con el enlace a la fuente de cada una).
`npm run equipos` vuelve a descargar los equipos: los simulados, con su DPS, de la base de KQM, y los muy nuevos, que KQM aún no tiene, de los cálculos de gwisted.com.

El DPS personal lo calcula [gcsim](https://github.com/genshinsim/gcsim) 2.52.1 (licencia AGPL-3.0, en `gcsim/LICENSE`), incluido sin modificar en `gcsim/`. Para personajes o armas nuevos, sustituye `gcsim/gcsim.exe` por la versión reciente de su página oficial.

Proyecto de fans sin relación con HoYoverse. Los nombres e imágenes de Genshin Impact pertenecen a HoYoverse. DPS de la [base de simulaciones de KQM](https://db.kqm.gg).
