// Prolonga public/datos/solucion.json con un plan de alto nivel (herramientas/plan-solucion.json).
// Reproduce la solución escrita hasta el primer paso que ya no hace nada (o hasta DESDE pasos) y sigue con el plan:
//   ["ve", pantalla]            camina por salidas (búsqueda por simulación)
//   ["usa", punto] ["mira", punto] ["con", obj, punto] ["comb", a, b]
//   ["mirao", obj] ["elio", obj]   mirar un objeto de la bolsa; usarlo sobre Elio
//   ["op", "texto"]             elige en el diálogo abierto la opción cuyo texto (es) contiene "texto"
// Falla en cuanto un paso no cambia nada. Uso: DESDE=312 npx tsx herramientas/escribe-solucion.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { aplicar, clave, entrarInicial, estadoInicial, opcionesVisibles, puntosVisibles } from '../src/logica/logica';
import type { Accion, Estado } from '../src/logica/tipos';
import { cargaDatos, RAIZ } from './carga-datos';
const { datos, textos, solucion } = cargaDatos();
const plan: (string)[][] = JSON.parse(readFileSync(process.env.PLAN ?? join(RAIZ, 'herramientas', 'plan-solucion.json'), 'utf8'));
const DESDE = Number(process.env.DESDE ?? solucion.length);
let s: Estado = estadoInicial(datos); entrarInicial(datos, s);
const sal: Accion[] = [];
const paso = (a: Accion, quiere = true) => { const r = aplicar(datos, s, a); if (quiere && clave(r.estado) === clave(s)) throw new Error(`no hace nada: ${JSON.stringify(a)} en ${s.pantalla}`); if (r.eventos.some((e) => e.t === 'muerte')) throw new Error(`muerte: ${JSON.stringify(a)}`); s = r.estado; sal.push(a); };
for (const a of (solucion as Accion[]).slice(0, DESDE)) paso(a, false);
const ruta = (dest: string): Accion[] => {
  const vistos = new Map<string, Accion[]>([[s.pantalla, []]]); const cola: [Estado, Accion[]][] = [[s, []]];
  while (cola.length) { const [u, camino] = cola.shift()!; if (u.pantalla === dest) return camino;
    for (const p of puntosVisibles(datos, u)) { const a: Accion = { t: 'punto', id: p.id, modo: 'usar' }; const r = aplicar(datos, u, a).estado;
      if (!r.dlg && r.pantalla !== u.pantalla && !vistos.has(r.pantalla)) { const c = [...camino, a]; vistos.set(r.pantalla, c); cola.push([r, c]); } } }
  throw new Error(`no hay camino de ${s.pantalla} a ${dest}`);
};
for (const [o, x, y] of plan) {
  if (o === 've') { if (s.pantalla !== x) for (const a of ruta(x)) paso(a); }
  else if (o === 'usa' || o === 'mira') paso({ t: 'punto', id: x, modo: o === 'usa' ? 'usar' : 'mirar' });
  else if (o === 'con') paso({ t: 'con', obj: x, punto: y });
  else if (o === 'comb') paso({ t: 'combinar', a: x, b: y });
  else if (o === 'mirao') paso({ t: 'mirarObj', obj: x }, false);
  else if (o === 'elio') paso({ t: 'elio', obj: x });
  else if (o === 'op') { const v = opcionesVisibles(datos, s).find(({ o: op }) => textos.es[op.texto]?.includes(x)); if (!v) throw new Error(`sin opción «${x}» en ${JSON.stringify(s.dlg)}: ${opcionesVisibles(datos, s).map(({ o: op }) => textos.es[op.texto]).join(' | ')}`); paso({ t: 'opcion', i: v.i }, false); }
  else throw new Error('orden desconocida ' + o);
}
const fin = Object.keys(s.vars).filter((v) => v.startsWith('final_'));
console.log(`${sal.length} pasos; pantalla ${s.pantalla}; ${fin.length ? 'final: ' + fin : 'SIN final'}; inv: ${s.inv.join(',')}`);
if (process.env.ESCRIBE) writeFileSync(join(RAIZ, 'public', 'datos', 'solucion.json'), JSON.stringify(sal));
