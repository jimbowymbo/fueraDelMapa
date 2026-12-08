// Repite la solución y dice qué objetos desaparecen de la bolsa por gastados y por qué siguen los demás. Uso: npx tsx herramientas/gastados.ts
import { cargaDatos } from './carga-datos';
import { estadoInicial, aplicar, entrarInicial } from '../src/logica/logica';
const { datos, solucion } = cargaDatos();
let s = estadoInicial(datos); entrarInicial(datos, s);
let n = 0;
for (const a of solucion) { const sin = aplicar(datos, s, a, false).estado; const r = aplicar(datos, s, a); s = r.estado; n++;
  const fuera = sin.inv.filter((o) => !s.inv.includes(o)); if (fuera.length) console.log(n, s.pantalla, JSON.stringify(a), 'PODA:', fuera.join(','));
}
console.log('final', s.vars.final_heroico, s.inv.join(','));
import { porQueSirve } from '../src/logica/logica';
for (const o of s.inv) console.log(o, (JSON.stringify(porQueSirve(datos, s, o)) ?? "-").slice(0, 260));
