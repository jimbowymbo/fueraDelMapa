// Prueba rápida del puzle de los espejos (pantalla «espejos»): la solución escrita llega al final, el orden directo del cielo
// (sin leerlo al revés) es rechazado y devuelve los espejos a su sitio, y al salir de la sala se olvidan las posiciones.
// Uso: npx tsx herramientas/prueba-espejos.ts
import { cargaDatos } from './carga-datos';
import { aplicar, entrarInicial, estadoInicial, rayo, resuelveEspejos } from '../src/logica/logica';
import type { Accion, Estado } from '../src/logica/tipos';
const { datos, solucion } = cargaDatos();
let fallos = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'ok   ' : 'FALLO ') + m); if (!c) fallos++; };
let s = estadoInicial(datos); entrarInicial(datos, s); let antes: Estado | null = null; let n = 0;
for (const a of solucion as Accion[]) { if (!antes && s.pantalla === 'espejos') antes = s; s = aplicar(datos, s, a).estado; n++; if (s.vars.fin_porcion) break; }
ok(!!s.vars.fin_porcion, `la solución escrita llega al final (${n} pasos)`);
ok(!!antes, 'la solución pasa por la sala de los espejos');
if (antes) {
  const e = datos.pantallas.espejos.espejos!, usa = (u: Estado, id: string, veces = 1) => { for (let i = 0; i < veces; i++) u = aplicar(datos, u, { t: 'punto', id: 'espejo_' + id, modo: 'usar' }).estado; return u; };
  // orden directo, siguiendo la luz: Alba → Pluma → Llave → Ojo → Puerta; el último giro lleva la luz a la puerta
  const pos = (id: string, o: string) => e.lista[id].objetivos.indexOf(o);
  let u = usa(antes, 'alba', pos('alba', 'pluma')); u = usa(u, 'pluma', pos('pluma', 'llave')); u = usa(u, 'llave', pos('llave', 'ojo')); u = usa(u, 'ojo', pos('ojo', 'puerta') - 1);
  ok(!u.vars.espejos_ok && !!u.giros && rayo(e, (k) => u.giros?.[k] ?? 0).at(-1) !== 'puerta', 'siguiendo la luz por el orden directo no se toca la puerta antes de tiempo');
  const r = aplicar(datos, u, { t: 'punto', id: 'espejo_ojo', modo: 'usar' });
  ok(!r.estado.vars.espejos_ok && !r.estado.giros && r.eventos.some((v) => v.t === 'espejos' && v.fin === 'rechaza'), 'el orden directo del cielo es rechazado y los espejos vuelven a su sitio');
  const f = resuelveEspejos(datos, antes); ok(!!f?.vars.espejos_ok, 'resuelveEspejos abre la puerta');
  const fuera = aplicar(datos, usa(antes, 'alba'), { t: 'punto', id: 'puente', modo: 'usar' }).estado; ok(fuera.pantalla !== 'espejos' && !fuera.giros, 'al salir se olvidan las posiciones');
}
process.exit(fallos ? 1 : 0);
