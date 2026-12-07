// Lógica pura del juego: sin render ni sonido. La usan el motor, el verificador y el jugador automático.
import type { Accion, Cmd, Datos, Estado, Evento, Opcion, Punto } from './tipos';

export function estadoInicial(d: Datos): Estado {
  return { pantalla: d.inicio.pantalla, inv: [...d.inicio.inventario], vars: {}, dlg: null, usadas: {}, n: 0 };
}
/** Condición: términos unidos por '&'; cada uno es `var`, `!var`, `tiene:obj` o `!tiene:obj`. */
export function cumple(s: Estado, cond?: string): boolean {
  if (!cond) return true;
  return cond.split('&').every((t) => {
    t = t.trim(); const neg = t.startsWith('!'); if (neg) t = t.slice(1);
    const v = t.startsWith('tiene:') ? s.inv.includes(t.slice(6)) : !!s.vars[t];
    return neg ? !v : v;
  });
}
class Muerte extends Error { constructor(public clave: string) { super('muerte'); } }

function ejecutar(d: Datos, s: Estado, cmds: Cmd[], ev: Evento[]) {
  for (const c of cmds) {
    if ('decir' in c) ev.push({ t: 'decir', quien: c.quien ?? 'elio', clave: c.decir });
    else if ('dar' in c) { if (!s.inv.includes(c.dar)) s.inv.push(c.dar); ev.push({ t: 'inv', inv: [...s.inv] }); }
    else if ('quitar' in c) { s.inv = s.inv.filter((o) => o !== c.quitar); ev.push({ t: 'inv', inv: [...s.inv] }); }
    else if ('set' in c) { if (c.valor === false) delete s.vars[c.set]; else s.vars[c.set] = true; ev.push({ t: 'refrescar', vars: { ...s.vars } }); }
    else if ('ir' in c) { const desde = s.pantalla; s.pantalla = c.ir; ev.push({ t: 'ir', pantalla: c.ir, desde }); alEntrar(d, s, ev); }
    else if ('si' in c) ejecutar(d, s, cumple(s, c.si) ? c.entonces : c.sino ?? [], ev);
    else if ('dialogo' in c) { s.dlg = { id: c.dialogo, nodo: d.dialogos[c.dialogo].inicio }; ev.push({ t: 'dialogo' }); }
    else if ('sonido' in c) ev.push({ t: 'sonido', id: c.sonido });
    else if ('primerplano' in c) ev.push({ t: 'primerplano', arte: c.primerplano });
    else if ('muerte' in c) throw new Muerte(c.muerte);
    else if ('anim' in c) ev.push({ t: 'anim', id: c.anim });
    else if ('esperar' in c) ev.push({ t: 'esperar', ms: c.esperar });
    else if ('cartel' in c) ev.push({ t: 'cartel', clave: c.cartel });
    else if ('fin' in c) { s.vars.fin_porcion = true; if (typeof c.fin === 'string') { s.vars['final_' + c.fin] = true; ev.push({ t: 'fin', final: c.fin }); } else ev.push({ t: 'fin' }); }
  }
}
function alEntrar(d: Datos, s: Estado, ev: Evento[]) { const p = d.pantallas[s.pantalla]; if (p.alEntrar) ejecutar(d, s, p.alEntrar, ev); }

export function puntosVisibles(d: Datos, s: Estado): Punto[] { return d.pantallas[s.pantalla].puntos.filter((p) => cumple(s, p.si)); }
export function opcionesVisibles(d: Datos, s: Estado): { i: number; o: Opcion }[] {
  if (!s.dlg) return [];
  return d.dialogos[s.dlg.id].nodos[s.dlg.nodo].map((o, i) => ({ i, o })).filter(({ i, o }) => cumple(s, o.si) && !(o.unaVez && s.usadas[`${s.dlg!.id}/${s.dlg!.nodo}/${i}`]));
}
function generico(lista: string[], s: Estado, ev: Evento[]) { ev.push({ t: 'decir', quien: 'elio', clave: lista[s.n++ % lista.length] }); }

/** Aplica una acción. Devuelve el estado nuevo y los eventos que el motor debe representar. Una muerte deja el estado intacto. */
export function aplicar(d: Datos, s0: Estado, a: Accion): { estado: Estado; eventos: Evento[] } {
  const s: Estado = { pantalla: s0.pantalla, inv: [...s0.inv], vars: { ...s0.vars }, dlg: s0.dlg ? { ...s0.dlg } : null, usadas: { ...s0.usadas }, n: s0.n }; const ev: Evento[] = [];
  try {
    if (a.t === 'opcion') {
      if (!s.dlg) return { estado: s0, eventos: [] };
      const { id, nodo } = s.dlg, o = d.dialogos[id].nodos[nodo][a.i];
      if (o.unaVez) s.usadas[`${id}/${nodo}/${a.i}`] = true;
      ev.push({ t: 'decir', quien: 'elio', clave: o.texto });
      s.dlg = null; ejecutar(d, s, o.hacer, ev);
      const dest = o.ir ?? nodo; // sin `ir` se vuelve al mismo nodo; 'fin' cierra
      if (!s.dlg && dest !== 'fin' && s.pantalla === s0.pantalla) s.dlg = { id, nodo: dest };
      if (s.dlg && opcionesVisibles(d, s).length === 0) s.dlg = null;
      ev.push({ t: 'dialogo' });
    } else if (s.dlg) return { estado: s0, eventos: [] };
    else if (a.t === 'punto') {
      const p = puntosVisibles(d, s).find((q) => q.id === a.id); if (!p) return { estado: s0, eventos: [] };
      ejecutar(d, s, a.modo === 'usar' && p.usar ? p.usar : p.mirar, ev);
    } else if (a.t === 'con') {
      const p = puntosVisibles(d, s).find((q) => q.id === a.punto); if (!p || !s.inv.includes(a.obj)) return { estado: s0, eventos: [] };
      const g = p.con?.[a.obj]; if (g) ejecutar(d, s, g, ev); else generico(d.genericos.noFunciona, s, ev);
    } else if (a.t === 'combinar') {
      if (!s.inv.includes(a.a) || !s.inv.includes(a.b) || a.a === a.b) return { estado: s0, eventos: [] };
      const g = d.objetos[a.a].con?.[a.b] ?? d.objetos[a.b].con?.[a.a]; if (g) ejecutar(d, s, g, ev); else generico(d.genericos.noFunciona, s, ev);
    } else if (a.t === 'mirarObj') { if (!s.inv.includes(a.obj)) return { estado: s0, eventos: [] }; ejecutar(d, s, d.objetos[a.obj].mirar, ev); }
  } catch (e) {
    if (e instanceof Muerte) return { estado: s0, eventos: [...ev, { t: 'muerte', clave: e.clave }] };
    throw e;
  }
  return { estado: s, eventos: ev };
}
/** Todas las acciones posibles en un estado (para el verificador). */
export function acciones(d: Datos, s: Estado): Accion[] {
  if (s.dlg) return opcionesVisibles(d, s).map(({ i }) => ({ t: 'opcion', i }) as Accion);
  const r: Accion[] = [];
  for (const p of puntosVisibles(d, s)) { r.push({ t: 'punto', id: p.id, modo: 'mirar' }); if (p.usar) r.push({ t: 'punto', id: p.id, modo: 'usar' }); for (const o of s.inv) if (p.con?.[o]) r.push({ t: 'con', obj: o, punto: p.id }); }
  for (const a of s.inv) { r.push({ t: 'mirarObj', obj: a }); for (const b of s.inv) if (a < b && (d.objetos[a].con?.[b] || d.objetos[b].con?.[a])) r.push({ t: 'combinar', a, b }); }
  return r;
}
/** Clave canónica del estado, sin el contador de frases genéricas. */
export function clave(s: Estado): string {
  return JSON.stringify([s.pantalla, [...s.inv].sort(), Object.keys(s.vars).sort(), s.dlg, Object.keys(s.usadas).sort()]);
}
export function entrarInicial(d: Datos, s: Estado): Evento[] { const ev: Evento[] = []; alEntrar(d, s, ev); return ev; }
