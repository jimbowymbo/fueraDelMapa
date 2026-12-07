// Utilidad: ejecuta la solución (o sus N primeros pasos) y muestra el estado resultante.
import { cargaDatos } from './carga-datos';
import { aplicar, entrarInicial, estadoInicial } from '../src/logica/logica';
import type { Accion } from '../src/logica/tipos';
const { datos, solucion } = cargaDatos();
let s = estadoInicial(datos); entrarInicial(datos, s);
const n = process.argv[2] ? parseInt(process.argv[2]) : (solucion as Accion[]).length;
for (const a of (solucion as Accion[]).slice(0, n)) s = aplicar(datos, s, a).estado;
console.log(JSON.stringify({ pantalla: s.pantalla, inv: s.inv, vars: Object.keys(s.vars).filter((k) => s.vars[k] && !k.startsWith('vista_')) }));
