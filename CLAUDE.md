# Fuera del mapa: guía rápida para Claude

Aventura point and click en TypeScript + Vite (Three.js solo como renderizador 2D). Todo el contenido está en JSON; el código no tiene textos.
Idioma del proyecto y de los commits: español. Lee esto antes de explorar: casi nada de lo que buscas exige recorrer el repo.

## Comandos

| Comando | Qué hace | Tiempo aprox. |
|---|---|---|
| `npm ci` | dependencias (no hay `node_modules` en un contenedor nuevo) | 30 s |
| `npm run arte` | genera `public/arte/` (obligatorio antes de verificar o construir; no está en git) | ~2 min |
| `npm run build` | arte + `tsc --noEmit` + `vite build` en `dist/` (con el arte ya hecho basta `npx vite build`, 1 s) | ~2,5 min |
| `npx tsc --noEmit` | solo tipos | segundos |
| `npm run verifica` | **rápida**: integridad de datos (textos es/en, arte, glifos, puntos pisables) + etapa 1 del espacio de estados (hasta el Cruce del Acto III) + solución escrita | 45-60 min en el contenedor |
| `npm run verifica:completo` | **lenta**: etapas 2 a 4 hasta los finales (~6 GB de RAM por proceso, horas). En el contenedor se corta: lánzala en GitHub Actions, flujo «Verificar la lógica del juego» (`.github/workflows/verifica.yml`, a mano) | horas |
| `npm run test:pistas` | pistas en el navegador (tras `build`) | ~1 min |
| `npm run test:vuelta` | se puede volver andando a toda pantalla visitada | segundos |
| `npm run test:espejos` | puzle de los espejos: la solución abre, el orden directo del cielo se rechaza, al salir se olvidan los giros | segundos |
| `npm run test:mapa` | mapa del cuaderno y viaje rápido | segundos |
| `npm run test:partida-tactil` | partida entera a toques en Chrome (tras `build`): el «recorrido de la solución en el navegador». El aviso «no se llega al juego desde el título» es antiguo y no impide seguir | ~28 min |
| `npm run test:pnj` / `test:tactil` / `test:musica` | pruebas en Chrome sin ventana (tras `build`). `test:color` está desfasada (falla por el arte pintado) | 1-5 min |
| `npx tsx herramientas/recorrido.ts <salida> [desde] [hasta]` | Chrome juega la solución, captura cada paso y marca rutas sospechosas | ~25 min entera |
| `npx tsx herramientas/vistazo.ts pant1 pant2` | capturas rápidas de pantallas sueltas | segundos |
| `npx tsx herramientas/dossier.ts es` | lo que el jugador lee antes de cada paso (¿es deducible el puzle?) | segundos |

Chrome está en `/usr/bin/google-chrome`; las pruebas usan `playwright-core`. En el juego: Ctrl+Mayús+D abre el menú de depuración y `window.__fdm.saltaA(paso)` pone el estado de ese paso de la solución.

**Qué verificar según el cambio** (norma de Jimbo):
- Solo posiciones, recortes, escalas o textos: `npm run verifica` (o la etapa del acto afectado: `verifica:acto3`/`acto4`/`acto5`, que necesitan las llegadas de la anterior) + recorrido de la solución en el navegador. Se fusiona y publica sin preguntar si sale bien.
- Puzles, condiciones de diálogo o `solucion.json`: verificador completo (Actions) + `test:pistas` + `test:vuelta`, y pedir permiso a Jimbo antes de fusionar.

## Dónde está cada cosa

- `public/datos/pantallas/<id>.json`: una pantalla (fondo, máscara, escala, entradas, `puntos` con `mirar`/`usar`/`con` objeto, `actores`, `alEntrar`, `decorado`, `luces`). Tipos en `src/logica/tipos.ts`.
- `public/datos/dialogos/<pnj>.json`: `nodos` → opciones `{texto, si?, unaVez?, hacer, ir?}`. `si` es la condición de que la opción aparezca (`var`, `!var`, `tiene:obj`, unidas con `&`).
- `public/datos/objetos.json`: objetos (nombre, icono, `mirar`, `con` = combinar; `elio` = usar sobre Elio; `nombreSi`/`iconoSi` = nombre o icono según el estado).
- `public/datos/textos/es.json` y `en.json`: TODOS los textos, por clave. Cada clave nueva va en los dos idiomas (el verificador lo exige).
- `public/datos/mundo.json` (+ `src/logica/mundo.ts`): comentarios de PNJ según lo hecho, muertes recordadas y epílogo.
- `public/datos/pistas.json` (claves = `claveMeta` del paso) + `src/logica/pistas.ts`: sistema de pistas (botón «?» / tecla H).
- `public/datos/solucion.json`: solución completa como lista de acciones. Los índices de `opcion` son la posición cruda en el nodo: **añade opciones nuevas al final del nodo** o se desplazan los pasos. Desde el paso «usa grieta» (342) se genera con `herramientas/plan-solucion.json` → `DESDE=342 ESCRIBE=1 npx tsx herramientas/escribe-solucion.ts`.
- `public/datos/juego.json`: hablantes, inicio; `mapa.json`: mapa del cuaderno; `musica.json` (música: original en `public/musica/`, versiones Sound Blaster y Roland en `sb/` y `roland/`, hechas con `herramientas/musica/tarjetas/`; si cambias un tema hay que rehacer las tres), `audio.json`, `efectos.json`.
- `src/logica/`: reglas puras (`logica.ts`: `aplicar`, `acciones`, `cumple`), compartidas por navegador, verificador y jugador automático.
- `src/motor/juego.ts`: el juego en el navegador (interfaz, diálogos, pistas, depuración). `render.ts`, `caminos.ts`, `anim.ts`, `audio.ts`.
- `herramientas/`: generadores de arte (`arte/`, `anima/`, scripts `.py`), verificador y pruebas. `arte-manual/`: PNG que sustituyen piezas generadas.
- `docs/biblia/`: biblia de diseño (puzles, objetos, pantallas); copia en la carpeta del proyecto `juego/biblia/`. Va desfasada en algunos puzles: manda lo que hay en `public/datos`.

## Publicación

Cada push a `main` construye y publica en GitHub Pages (`.github/workflows/pages.yml`). No hay otro despliegue. Trabaja en tu rama `claude/...` y abre PR a `main`.

## Reglas de calidad (Jimbo)

- Elio pisa el suelo: nunca flota ni atraviesa muebles ni PNJ; mira a quien habla; nunca entra en una pantalla de espaldas.
- Raccord: objetos, props y personajes repetidos se ven igual en todas las pantallas; puertas y salidas coherentes con la pantalla vecina.
- Cada PNJ tiene su propia conversación. Un PNJ está en un solo sitio según el estado del juego (controla con `si` en `actores` y puntos).
- Diálogos: una opción solo aparece si lo hecho o sabido lo justifica (bandera en `si`). Nada de preguntar por algo que el jugador aún no conoce.
- Pistas sutiles: nunca decir dónde está un objeto o una persona.
- Cada objeto se usa idealmente una vez (dos como excepción) y desaparece de la bolsa tras su último uso.
- «Mirar» describe solo lo que está dibujado.
- Si se cambia un puzle: actualizar en el mismo trabajo `pistas.json`/`pistas.ts`, `solucion.json`, la biblia y la guía de solución (Claude Doc).
- Arte: primero por código. Si hay que generar, `google/nano-banana-3/edit` en fal, máximo 2 intentos, y anotar el gasto.
