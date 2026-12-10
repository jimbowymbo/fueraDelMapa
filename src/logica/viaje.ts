// Viaje rápido por el mapa del cuaderno: a qué pantallas se puede ir ahora mismo sin cambiar nada de la partida.
// Un viaje es la misma cadena de acciones que haría el jugador andando (salidas) o con el cuaderno de viaje (diálogo «viaje»),
// pero solo se admite si al llegar el estado es idéntico salvo la pantalla: ni variables, ni bolsa, ni opciones gastadas,
// ni diálogos, muertes o finales por el camino. Así el mapa nunca se salta un puzle ni un cambio de acto.
import { aplicar, opcionesVisibles, puntosVisibles } from './logica';
import type { Accion, Datos, Estado, Evento } from './tipos';

export interface Viaje { acciones: Accion[] }
const OBJ_VIAJE = 'cuaderno', DLG_VIAJE = 'viaje';

const claves = (o: Record<string, unknown>) => Object.keys(o).sort().join(',');
/** El estado `b` es el `a` con otra pantalla. */
function igual(a: Estado, b: Estado) {
  return !b.dlg && claves(a.vars) === claves(b.vars) && [...a.inv].sort().join(',') === [...b.inv].sort().join(',') && claves(a.usadas) === claves(b.usadas);
}
const limpio = (ev: Evento[]) => !ev.some((e) => e.t === 'muerte' || e.t === 'fin' || e.t === 'dialogo');

/** Pantallas a las que se puede viajar desde el estado `s` (sin contar la actual) y cómo. */
export function viajes(d: Datos, s: Estado): Map<string, Viaje> {
  const r = new Map<string, Viaje>(); if (s.dlg) return r;
  const vistos = new Set([s.pantalla]), cola: { e: Estado; acc: Accion[] }[] = [{ e: s, acc: [] }];
  const llega = (e: Estado, acc: Accion[]) => {
    if (vistos.has(e.pantalla) || !igual(s, e)) return;
    vistos.add(e.pantalla); r.set(e.pantalla, { acciones: acc }); cola.push({ e, acc });
  };
  // el cuaderno de viaje (Acto I en adelante, tras copiar la ruta del poste): mirar el cuaderno abre el diálogo y cada opción lleva a un sitio
  const viajeCuaderno = (e: Estado, acc: Accion[]) => {
    if (!e.inv.includes(OBJ_VIAJE)) return;
    const a0: Accion = { t: 'mirarObj', obj: OBJ_VIAJE }, r0 = aplicar(d, e, a0);
    if (r0.estado.dlg?.id !== DLG_VIAJE || r0.eventos.some((x) => x.t === 'muerte')) return;
    for (const { i } of opcionesVisibles(d, r0.estado)) { const a1: Accion = { t: 'opcion', i }, r1 = aplicar(d, r0.estado, a1); if (limpio(r1.eventos.filter((x) => x.t !== 'dialogo'))) llega(r1.estado, [...acc, a0, a1]); }
  };
  viajeCuaderno(s, []);
  while (cola.length) {
    const { e, acc } = cola.shift()!;
    for (const p of puntosVisibles(d, e)) {
      if (!p.usar) continue;
      const a: Accion = { t: 'punto', id: p.id, modo: 'usar' }, res = aplicar(d, e, a);
      if (res.estado.pantalla !== e.pantalla && limpio(res.eventos)) llega(res.estado, [...acc, a]);
    }
  }
  return r;
}

/** Hace el viaje en la lógica. Devuelve el estado final, la pantalla de la que se «entra» y los eventos de la llegada (lo que pasa al entrar). */
export function haceViaje(d: Datos, s: Estado, v: Viaje): { estado: Estado; desde: string; llegada: Evento[] } {
  let e = s, ultimo: Evento[] = [];
  for (const a of v.acciones) { const res = aplicar(d, e, a); e = res.estado; ultimo = res.eventos; }
  const k = ultimo.map((x) => x.t).lastIndexOf('ir'), ir = ultimo[k] as Extract<Evento, { t: 'ir' }>;
  return { estado: e, desde: ir.desde, llegada: ultimo.slice(k + 1).filter((x) => x.t !== 'dialogo' && x.t !== 'inv' && x.t !== 'refrescar') };
}
