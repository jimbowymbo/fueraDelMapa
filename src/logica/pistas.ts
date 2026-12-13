// Sistema de pistas: a partir de la partida resuelta (solucion.json) se sabe qué paso de progreso falta en el estado actual
// y se da primero una pista vaga y después una concreta. Funciona aunque el jugador haya ido en otro orden: se busca el primer
// paso que pone una variable que el jugador aún no tiene y, si para darlo le falta un objeto, se retrocede al paso que lo consigue.
import { aplicar, estadoInicial } from './logica';
import type { Accion, Datos, Estado } from './tipos';

export interface Meta { k: number; a: Accion; pant: string; vars: string[]; objs: string[]; abre?: { pant: string; punto: string; a: Accion }; opcion?: string }
/** Variables de decisión (Vera, Orsolo), de finales y de adorno: no son objetivos de pista. */
const DECISION = /^(v\d+|o\d+)(_|$)|^final_|^fin_porcion$|^(r|muerte)_|^epilogo$/; // r_*, muerte_*, epilogo: «el mundo reacciona» (mundo.json)

export function analiza(d: Datos, pasos: Accion[]): Meta[] {
  let s = estadoInicial(d); const metas: Meta[] = []; let abre: Meta['abre'];
  pasos.forEach((a, k) => {
    const r = aplicar(d, s, a), e = r.estado;
    if ((a.t === 'punto' || a.t === 'con') && !s.dlg && e.dlg) abre = { pant: s.pantalla, punto: a.t === 'punto' ? a.id : a.punto, a };
    const vars = Object.keys(e.vars).filter((v) => e.vars[v] && !s.vars[v] && !DECISION.test(v)), objs = e.inv.filter((o) => !s.inv.includes(o));
    if (vars.length || objs.length) metas.push({ k, a, pant: s.pantalla, vars, objs, abre: a.t === 'opcion' ? abre : undefined, opcion: a.t === 'opcion' && s.dlg ? d.dialogos[s.dlg.id].nodos[s.dlg.nodo][a.i]?.texto : undefined });
    if (!e.dlg) abre = undefined; s = e;
  });
  return metas;
}
const necesita = (a: Accion, m?: Meta): string[] => (a.t === 'con' ? [a.obj] : a.t === 'combinar' ? [a.a, a.b] : a.t === 'mirarObj' || a.t === 'elio' ? [a.obj] : a.t === 'opcion' && m?.abre ? necesita(m.abre.a) : []);
/** Siguiente paso que le falta al jugador (null si ya no queda nada). */
export function objetivo(metas: Meta[], s: Estado): Meta | null {
  const m = metas.find((x) => x.vars.length && !x.vars.every((v) => s.vars[v])); if (!m) return null;
  const resuelve = (m: Meta, n: number): Meta => {
    if (n > 20) return m;
    for (const o of necesita(m.a, m)) if (!s.inv.includes(o)) { const p = [...metas].reverse().find((x) => x.k < m.k && x.objs.includes(o)); if (p) return resuelve(p, n + 1); }
    return m;
  };
  return resuelve(m, 0);
}
/** Clave estable de un objetivo (para el texto propio en pistas.json y para recordar qué nivel de pista se ha visto). */
export const claveMeta = (m: Meta) => `${m.pant}|${m.a.t === 'punto' ? m.a.id : m.a.t === 'con' ? m.a.obj + '>' + m.a.punto : m.a.t === 'combinar' ? m.a.a + '+' + m.a.b : m.a.t === 'mirarObj' ? 'mirar:' + m.a.obj : m.a.t === 'elio' ? m.a.obj + '>elio' : (m.abre?.punto ?? '?') + '#' + m.a.i}`;
