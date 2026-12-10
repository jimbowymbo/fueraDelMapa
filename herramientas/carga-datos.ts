// Carga los datos del juego desde public/datos (para las herramientas de Node).
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Datos } from '../src/logica/tipos';
import { mezclaMundo, type Mundo } from '../src/logica/mundo';
export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const lee = (f: string) => JSON.parse(readFileSync(join(RAIZ, 'public', 'datos', f), 'utf8'));
export function cargaDatos() {
  const j = lee('juego.json');
  const datos: Datos = { inicio: j.inicio, genericos: j.genericos, objetos: lee('objetos.json'), pantallas: {}, dialogos: {} };
  for (const p of j.pantallas) datos.pantallas[p] = lee(`pantallas/${p}.json`);
  for (const d of j.dialogos) datos.dialogos[d] = lee(`dialogos/${d}.json`);
  const textos: Record<string, Record<string, string>> = { es: lee('textos/es.json'), en: lee('textos/en.json') };
  const mundo: Mundo = lee('mundo.json'); mezclaMundo(datos, mundo, textos); // reacciones de los PNJ y epílogo (src/logica/mundo.ts)
  return { datos, mundo, juego: j, textos, solucion: lee('solucion.json') };
}
