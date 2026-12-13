import { aplicar, entrarInicial, estadoInicial, puntosVisibles } from '../src/logica/logica';
import type { Accion, Estado } from '../src/logica/tipos';
import { cargaDatos } from './carga-datos';
const { datos, solucion } = cargaDatos();
let s = estadoInicial(datos); entrarInicial(datos, s);
const libre = (s0: Estado) => { const v = new Map<string, Estado>([[s0.pantalla, s0]]), cola = [s0], bloq: string[] = [];
  while (cola.length) { const u = cola.pop()!; for (const p of puntosVisibles(datos, u)) { const r = aplicar(datos, u, { t: 'punto', id: p.id, modo: 'usar' }).estado; if (r.pantalla === u.pantalla) continue; if (r.dlg) { bloq.push(u.pantalla + '>' + r.pantalla + ' dlg ' + JSON.stringify(r.dlg)); continue; } if (!v.has(r.pantalla)) { v.set(r.pantalla, r); cola.push(r); } } }
  return [new Set(v.keys()), bloq] as const; };
(solucion as Accion[]).forEach((a, i) => { const r = aplicar(datos, s, a).estado;
  if (a.t === 'punto' && a.id === 'colegiado') { let t = r; while (t.dlg) break; const [A, ba] = libre(s); const [B, bb] = libre(t); console.log(i, 'antes', A.size, 'después', B.size, [...A].filter((x) => !B.has(x)).join(','), '\n', bb.slice(0, 5)); }
  s = r; });
