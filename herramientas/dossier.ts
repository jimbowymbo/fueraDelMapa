// Dossier de diseño: recorre solucion.json y, en cada paso que avanza (pone variable u objeto), muestra lo que el jugador
// ha podido leer al examinar el punto y los objetos implicados, y lo que se dice al resolverlo. Sirve para revisar a mano
// si cada puzle es deducible. Uso: npx tsx herramientas/dossier.ts [es|en] > salida.txt
import { cargaDatos } from './carga-datos';
import { aplicar, estadoInicial } from '../src/logica/logica';
import { analiza, claveMeta } from '../src/logica/pistas';
const { datos: d, textos, solucion } = cargaDatos();
const L = process.argv[2] ?? 'es', T = (k: string) => textos[L][k] ?? `‹${k}›`;
const metas = new Map(analiza(d, solucion).map((m) => [m.k, m]));
const dices = (ev: any[]) => ev.filter((e) => e.t === 'decir' || e.t === 'muerte').map((e) => `    ${e.quien ?? ''}: ${T(e.clave)}`).join('\n');
const nob = (o: string) => T(d.objetos[o]?.nombre ?? o);
let s = estadoInicial(d);
solucion.forEach((a: any, k: number) => {
  const pant = s.pantalla, P = d.pantallas[pant], m = metas.get(k);
  const pt = (id: string) => P.puntos.find((p) => p.id === id);
  const r = aplicar(d, s, a);
  if (m && !s.dlg) {
    let desc = '';
    if (a.t === 'punto') desc = `${a.modo} ${T(pt(a.id)?.nombre ?? a.id)}`;
    if (a.t === 'con') desc = `${nob(a.obj)} → ${T(pt(a.punto)?.nombre ?? a.punto)}`;
    if (a.t === 'combinar') desc = `${nob(a.a)} + ${nob(a.b)}`;
    if (a.t === 'mirarObj') desc = `examinar ${nob(a.obj)}`;
    console.log(`\n#${k} [${T(P.nombre)}] ${desc}   {${claveMeta(m)}} vars:${m.vars.join(',')} objs:${m.objs.join(',')}`);
    const punto = a.t === 'punto' ? a.id : a.t === 'con' ? a.punto : null;
    if (punto && a.modo !== 'mirar') { const mi = aplicar(d, s, { t: 'punto', id: punto, modo: 'mirar' } as any, false); console.log('  MIRAR punto:\n' + dices(mi.eventos)); }
    for (const o of a.t === 'con' ? [a.obj] : a.t === 'combinar' ? [a.a, a.b] : []) { const mi = aplicar(d, s, { t: 'mirarObj', obj: o } as any, false); console.log(`  MIRAR ${o}:\n` + dices(mi.eventos)); }
    console.log('  RESULTADO:\n' + dices(r.eventos));
  } else if (a.t === 'opcion' && s.dlg) {
    const op = d.dialogos[s.dlg.id].nodos[s.dlg.nodo][a.i];
    if (m) console.log(`\n#${k} [${T(P.nombre)}] OPCIÓN «${T(op?.texto ?? '?')}» {${claveMeta(m)}} vars:${m.vars.join(',')} objs:${m.objs.join(',')}\n  RESULTADO:\n${dices(r.eventos)}`);
  } else if (a.t === 'punto' && r.estado.pantalla !== pant) console.log(`  … ${T(P.nombre)} → ${T(d.pantallas[r.estado.pantalla].nombre)}`);
  s = r.estado;
});
