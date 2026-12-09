# Fuera del mapa

Aventura gráfica point and click original. Three.js 0.187.0 (solo como renderizador 2D), TypeScript y Vite.
Estado: **Fase 4, Actos I y II jugables de principio a fin** (45 pantallas de juego más 6 de galería; todo el arte generado por código).
El verificador (`npm test`) hace una búsqueda exhaustiva sobre un espacio de estados reducido (ignora variables cosméticas, funde pantallas mutuamente alcanzables y aplica de inmediato las acciones que no cierran opciones) y la contrasta con paseos al azar sin reducir.

## Uso

```
npm install
npm run dev          # genera el arte y arranca el servidor de desarrollo
npm run build        # genera el arte, comprueba tipos y construye en dist/
npm test             # tipos + verificador de puzles + jugador automático (sin navegador)
npm run test:color   # tras build: prueba de color exacto, partida completa y guardado en Chrome sin ventana
npm run arte:valida  # valida los archivos de arte-manual/
python3 herramientas/verifica_biblia.py   # verificador de la biblia completa (105 pantallas)
```

Controles: clic izquierdo = acción principal; clic derecho = examinar; arrastrar o hacer clic con un objeto de la bolsa
para usarlo; Espacio = ver puntos activos; doble clic en una salida = salir al instante; Esc = menú (guardar, cargar,
cuatro huecos, idioma, sonido); clic o punto = saltar una frase.

## Estructura

- `public/datos/`: todo el contenido (pantallas, diálogos, objetos, audio, solución). Textos solo en `textos/es.json` y `textos/en.json`.
- `src/logica/`: reglas del juego puras, compartidas por el navegador, el verificador y el jugador automático.
- `src/motor/`: render con paleta indexada (640×400 reales sobre coordenadas lógicas de 320×200, escalado entero), interfaz con fuente de mapa de bits propia, caminos, audio FM.
- `herramientas/arte/`: biblioteca de dibujo indexado. `npm run arte` escribe `public/arte/` (PNG de grises donde el valor es el
  índice de paleta, `manifiesto.json` y `paleta.json`). El motor no dibuja arte: solo carga esos archivos.
- `arte-manual/`: un PNG con el mismo nombre que una pieza generada la sustituye. Formato: grises de 8 bits, mismas medidas en píxeles reales (un fondo mide 640×400), índice 0 = transparente.
- `docs/biblia/`: datos de la biblia de diseño. `docs/capturas/`: capturas de la última prueba en navegador.

## Licencia

© 2026 Jaime Reguart. Todos los derechos reservados. Prohibida su venta, copia o distribución sin su consentimiento.
Ver [LICENSE](LICENSE). Las piezas de terceros (three.js, letra Luckiest Guy) conservan su licencia: `public/LICENCIAS-TERCEROS.txt`.
