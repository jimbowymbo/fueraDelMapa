// Lógica pura del juego: sin render ni sonido. La usan el motor, el verificador y el jugador automático.
import type { Accion, Cmd, Datos, Espejos, Estado, Evento, Opcion, Punto } from './tipos';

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
/** Clave del nombre que se muestra según el estado (campo `nombreSi` de puntos y objetos). */
export const iconoDe = (s: Estado, x: { icono: string; iconoSi?: { si: string; icono: string } }) => (x.iconoSi && cumple(s, x.iconoSi.si) ? x.iconoSi.icono : x.icono);
export const nombreDe = (s: Estado, x: { nombre: string; nombreSi?: { si: string; nombre: string } }) => (x.nombreSi && cumple(s, x.nombreSi.si) ? x.nombreSi.nombre : x.nombre);
/** Variable con la que se recuerda una muerte: «desfiladero.muerte» → muerte_desfiladero. */
export const varMuerte = (clave: string) => 'muerte_' + clave.split('.')[0];
class Muerte extends Error { constructor(public clave: string) { super('muerte'); } }

function ejecutar(d: Datos, s: Estado, cmds: Cmd[], ev: Evento[]) {
  for (const c of cmds) {
    if ('decir' in c) ev.push({ t: 'decir', quien: c.quien ?? 'elio', clave: c.decir });
    else if ('dar' in c) { if (!s.inv.includes(c.dar)) s.inv.push(c.dar); ev.push({ t: 'inv', inv: [...s.inv] }); }
    else if ('quitar' in c) { s.inv = s.inv.filter((o) => o !== c.quitar); ev.push({ t: 'inv', inv: [...s.inv] }); }
    else if ('set' in c) { if (c.valor === false) delete s.vars[c.set]; else s.vars[c.set] = true; ev.push({ t: 'refrescar', vars: { ...s.vars } }); }
    else if ('ir' in c) { const desde = s.pantalla; s.pantalla = c.ir; delete s.giros; /* los espejos giratorios vuelven a su sitio al salir */ ev.push({ t: 'ir', pantalla: c.ir, desde }); alEntrar(d, s, ev); }
    else if ('si' in c) ejecutar(d, s, cumple(s, c.si) ? c.entonces : c.sino ?? [], ev);
    else if ('dialogo' in c) { s.dlg = { id: c.dialogo, nodo: d.dialogos[c.dialogo].inicio }; ev.push({ t: 'dialogo' }); }
    else if ('sonido' in c) ev.push({ t: 'sonido', id: c.sonido });
    else if ('primerplano' in c) ev.push({ t: 'primerplano', arte: c.primerplano });
    else if ('muerte' in c) throw new Muerte(c.muerte);
    else if ('anim' in c) ev.push({ t: 'anim', id: c.anim });
    else if ('sube' in c) ev.push({ t: 'sube', pts: c.sube });
    else if ('baja' in c) ev.push({ t: 'baja' });
    else if ('salta' in c) ev.push({ t: 'salta', pos: c.salta });
    else if ('esperar' in c) ev.push({ t: 'esperar', ms: c.esperar });
    else if ('travesia' in c) ev.push({ t: 'travesia' });
    else if ('muestra' in c) ev.push({ t: 'muestra', arte: c.muestra });
    else if ('estatua' in c) ev.push({ t: 'estatua', ids: c.estatua });
    else if ('disco' in c) ev.push({ t: 'disco', fase: c.disco });
    else if ('rueda' in c) ev.push({ t: 'rueda', id: c.rueda });
    else if ('gira' in c) gira(d, s, c.gira, ev);
    else if ('apunta' in c) { const e = d.pantallas[s.pantalla].espejos; const q = e?.lista[c.apunta]; if (e && q) ev.push({ t: 'decir', quien: 'elio', clave: e.textos.apunta[q.objetivos[posicion(s, e, c.apunta)]] }); }
    else if ('cartel' in c) ev.push({ t: 'cartel', clave: c.cartel });
    else if ('pelicula' in c) ev.push({ t: 'pelicula', planos: c.pelicula, oculta: c.oculta });
    else if ('camina' in c) ev.push({ t: 'camina', id: c.camina, x: c.x, y: c.y, desde: c.desde, arte: c.arte });
    else if ('fin' in c) { s.vars.fin_porcion = true; if (typeof c.fin === 'string') { s.vars['final_' + c.fin] = true; ev.push({ t: 'fin', final: c.fin }); } else ev.push({ t: 'fin' }); }
  }
}
// ---- Espejos giratorios (Pantalla.espejos) ----
/** Objetivo al que apunta cada espejo cuando la puerta ya está abierta: el que sigue en el orden; el último, a la puerta. */
export function girosResueltos(e: Espejos): Record<string, number> {
  const r: Record<string, number> = {}; e.orden.forEach((id, i) => { r[id] = e.lista[id].objetivos.indexOf(e.orden[i + 1] ?? 'puerta'); }); return r;
}
/** Índice del objetivo de un espejo: con la puerta abierta, el de la solución. */
export function posicion(s: Estado, e: Espejos, id: string): number { return s.vars[e.ok] ? girosResueltos(e)[id] : (s.giros?.[id] ?? 0); }
/** Recorrido de la luz: el primer espejo y lo que va tocando; acaba en «puerta», «pudo» o en un espejo repetido (da vueltas). */
export function rayo(e: Espejos, pos: (id: string) => number): string[] {
  const r = [e.primero], vistos = new Set(r);
  for (;;) { const id = r[r.length - 1], o = e.lista[id].objetivos[pos(id)]; r.push(o); if (!e.lista[o] || vistos.has(o)) return r; vistos.add(o); }
}
function gira(d: Datos, s: Estado, id: string, ev: Evento[]) {
  const e = d.pantallas[s.pantalla].espejos, q = e?.lista[id]; if (!e || !q || s.vars[e.ok]) return;
  const g = { ...(s.giros ?? {}) }, desde = g[id] ?? 0, hasta = (desde + 1) % q.objetivos.length; g[id] = hasta; s.giros = g;
  const r = rayo(e, (k) => g[k] ?? 0);
  if (r[r.length - 1] !== 'puerta') { ev.push({ t: 'espejos', id, desde, hasta }); return; }
  if (r.slice(0, -1).join() === e.orden.join()) {
    s.vars[e.ok] = true; ev.push({ t: 'espejos', id, desde, hasta, fin: 'abre' }, { t: 'refrescar', vars: { ...s.vars } });
    for (const k of e.textos.abre) ev.push({ t: 'decir', quien: 'elio', clave: k });
  } else { delete s.giros; ev.push({ t: 'espejos', id, desde, hasta, fin: 'rechaza' }); for (const k of e.textos.rechaza) ev.push({ t: 'decir', quien: 'elio', clave: k }); }
}
/** Para el verificador: desde el estado s, en una pantalla con espejos, el primer estado (por el menor número de giros) con la puerta abierta. */
export function resuelveEspejos(d: Datos, s: Estado): Estado | null {
  const e = d.pantallas[s.pantalla].espejos; if (!e || s.dlg) return null; if (s.vars[e.ok]) return s;
  const giran = puntosVisibles(d, s).filter((p) => JSON.stringify(p.usar ?? []).includes('"gira"')).map((p) => ({ t: 'punto', id: p.id, modo: 'usar' }) as Accion);
  const k = (u: Estado) => JSON.stringify(Object.keys(e.lista).map((id) => u.giros?.[id] ?? 0)), vistos = new Set([k(s)]), cola = [s];
  while (cola.length) { const u = cola.shift()!; for (const a of giran) { const r = aplicar(d, u, a, false).estado; if (r.vars[e.ok]) return r; const kr = k(r); if (!vistos.has(kr) && r.pantalla === s.pantalla) { vistos.add(kr); cola.push(r); } } }
  return null;
}
function alEntrar(d: Datos, s: Estado, ev: Evento[]) { const p = d.pantallas[s.pantalla]; if (p.alEntrar) ejecutar(d, s, p.alEntrar, ev); }

export function puntosVisibles(d: Datos, s: Estado): Punto[] { return d.pantallas[s.pantalla].puntos.filter((p) => cumple(s, p.si)); }
export function opcionesVisibles(d: Datos, s: Estado): { i: number; o: Opcion }[] {
  if (!s.dlg) return [];
  return d.dialogos[s.dlg.id].nodos[s.dlg.nodo].map((o, i) => ({ i, o })).filter(({ i, o }) => cumple(s, o.si) && !(o.unaVez && s.usadas[`${s.dlg!.id}/${s.dlg!.nodo}/${i}`]));
}
function generico(lista: string[], s: Estado, ev: Evento[]) { ev.push({ t: 'decir', quien: 'elio', clave: lista[s.n++ % lista.length] }); }

// ---- Objetos gastados: los que ya no sirven para nada desaparecen de la bolsa ----
// Las variables nunca se borran (ningún dato usa `valor: false`), así que una condición con `!var` y `var` ya puesta no se cumplirá nunca más.
type Uso = { guarda?: string; cmds?: Cmd[] };
const usosCache = new WeakMap<Datos, Map<string, Uso[]>>();
function usos(d: Datos): Map<string, Uso[]> {
  let u = usosCache.get(d); if (u) return u; u = new Map();
  const pon = (o: string, x: Uso) => { if (!u!.has(o)) u!.set(o, []); u!.get(o)!.push(x); };
  const y = (...g: (string | undefined)[]) => g.filter(Boolean).join('&') || undefined;
  const conds = (cmds: Cmd[] | undefined, guarda: string | undefined) => { for (const c of cmds ?? []) if ('si' in c) { for (const o of tienes(c.si)) pon(o, { guarda: y(guarda, c.si), cmds: c.entonces }); conds(c.entonces, y(guarda, c.si)); conds(c.sino, guarda); } };
  for (const p of Object.values(d.pantallas)) {
    for (const q of p.puntos) {
      const todo = [...q.mirar, ...(q.usar ?? []), ...Object.values(q.con ?? {}).flat()];
      for (const o of tienes(q.si)) pon(o, { guarda: q.si, cmds: todo });
      for (const [o, cmds] of Object.entries(q.con ?? {})) { pon(o, { guarda: q.si, cmds }); conds(cmds, q.si); }
      conds(q.mirar, q.si); conds(q.usar, q.si);
    }
    conds(p.alEntrar, undefined);
  }
  for (const [a, ob] of Object.entries(d.objetos)) {
    pon(a, { cmds: ob.mirar }); conds(ob.mirar, undefined);
    if (ob.elio) { pon(a, { cmds: ob.elio }); conds(ob.elio, undefined); }
    for (const [b, cmds] of Object.entries(ob.con ?? {})) { pon(a, { guarda: 'tiene:' + b, cmds }); pon(b, { guarda: 'tiene:' + a, cmds }); conds(cmds, undefined); }
  }
  for (const dl of Object.values(d.dialogos)) {
    const todo = Object.values(dl.nodos).flat().flatMap((o) => o.hacer);
    for (const nodo of Object.values(dl.nodos)) for (const o of nodo) { for (const t of tienes(o.si)) pon(t, { guarda: o.si, cmds: o.ir && o.ir !== 'fin' ? todo : o.hacer }); conds(o.hacer, o.si); }
  }
  usosCache.set(d, u); return u;
}
function tienes(cond?: string): string[] { return (cond ?? '').split('&').map((t) => t.trim()).filter((t) => t.startsWith('tiene:')).map((t) => t.slice(6)); }
/** Objetos que aún se pueden conseguir: los de la bolsa y los que da algún comando cuya condición no es ya imposible. */
const daCache = new WeakMap<Datos, { guarda?: string; obj: string }[]>();
function dadores(d: Datos) {
  let r = daCache.get(d); if (r) return r; r = [];
  const mira = (cmds: Cmd[] | undefined, g: string | undefined) => { for (const c of cmds ?? []) { if ('dar' in c) r!.push({ guarda: g, obj: c.dar }); else if ('si' in c) { mira(c.entonces, [g, c.si].filter(Boolean).join('&')); mira(c.sino, g); } } };
  for (const p of Object.values(d.pantallas)) { mira(p.alEntrar, undefined); for (const q of p.puntos) { mira(q.mirar, q.si); mira(q.usar, q.si); for (const c of Object.values(q.con ?? {})) mira(c, q.si); } }
  for (const ob of Object.values(d.objetos)) { mira(ob.mirar, undefined); mira(ob.elio, undefined); for (const c of Object.values(ob.con ?? {})) mira(c, undefined); }
  for (const dl of Object.values(d.dialogos)) for (const n of Object.values(dl.nodos)) for (const o of n) mira(o.hacer, o.si);
  daCache.set(d, r); return r;
}
function obtenibles(d: Datos, s: Estado): Set<string> { const r = new Set(s.inv); for (const x of dadores(d)) if (!imposibleVars(s, x.guarda)) r.add(x.obj); return r; }
function imposibleVars(s: Estado, cond?: string) { return !!cond && cond.split('&').some((t) => { t = t.trim(); return t.startsWith('!') && !t.startsWith('!tiene:') && !!s.vars[t.slice(1)]; }); }
/** La condición ya no se puede cumplir nunca: pide `!var` con `var` puesta, o un objeto que ya no se puede conseguir. */
function imposible(s: Estado, cond: string | undefined, ob?: Set<string>) { return imposibleVars(s, cond) || (!!ob && tienes(cond).some((o) => !ob.has(o))); }
/** La condición se cumple para siempre (solo variables ya puestas). */
function siempre(s: Estado, cond: string) { return cond.split('&').every((t) => { t = t.trim(); return !t.startsWith('!') && !t.startsWith('tiene:') && !!s.vars[t]; }); }
/** Los comandos aún cambiarían algo (más allá de frases y efectos). */
function produce(s: Estado, cmds: Cmd[] | undefined, obj: string, ob: Set<string>): boolean {
  for (const c of cmds ?? []) {
    if ('set' in c) { if (!s.vars[c.set] && !c.set.startsWith('r_')) return true; } // r_*: reacciones de mundo.json, solo frases
    else if ('dar' in c) { if (!s.inv.includes(c.dar)) return true; }
    else if ('quitar' in c) { if (c.quitar !== obj && s.inv.includes(c.quitar)) return true; }
    else if ('si' in c) { if ((!imposible(s, c.si, ob) && produce(s, c.entonces, obj, ob)) || (!siempre(s, c.si) && produce(s, c.sino, obj, ob))) return true; }
    else if ('ir' in c || 'dialogo' in c || 'fin' in c || 'cartel' in c) return true;
  }
  return false;
}
/** Para depurar: el primer uso que aún mantiene el objeto. */
export function porQueSirve(d: Datos, s: Estado, obj: string, ob = obtenibles(d, s)) { return (usos(d).get(obj) ?? []).find((u) => !imposible(s, u.guarda, ob) && (u.cmds === undefined || produce(s, u.cmds, obj, ob))); }
function sirve(d: Datos, s: Estado, obj: string, ob?: Set<string>) { return !!porQueSirve(d, s, obj, ob); }
const utilAlPrincipio = new WeakMap<Datos, Set<string>>(); const memoGast = new WeakMap<Datos, Map<string, string[]>>();
/** Quita de la bolsa los objetos que tuvieron uso y ya no tienen ninguno posible. Los que nunca sirvieron (bromas) se quedan. */
export function gastados(d: Datos, s: Estado): string[] {
  let ini = utilAlPrincipio.get(d);
  if (!ini) { const s0 = estadoInicial(d); ini = new Set(Object.keys(d.objetos).filter((o) => sirve(d, { ...s0, inv: [...Object.keys(d.objetos)] }, o))); utilAlPrincipio.set(d, ini); }
  // memo por estado (variables + bolsa): el verificador repite muchísimas veces los mismos
  let memo = memoGast.get(d); if (!memo) { memo = new Map(); memoGast.set(d, memo); }
  const k = Object.keys(s.vars).sort().join(',') + '|' + [...s.inv].sort().join(',');
  let r = memo.get(k);
  if (!r) { const ob = obtenibles(d, s); r = s.inv.filter((o) => ini!.has(o) && !sirve(d, s, o, ob)); if (memo.size > 200000) memo.clear(); memo.set(k, r); }
  return r;
}

/** Aplica una acción. Devuelve el estado nuevo y los eventos que el motor debe representar. Una muerte deja el estado intacto. */
export function aplicar(d: Datos, s0: Estado, a: Accion, poda = true): { estado: Estado; eventos: Evento[] } {
  const s: Estado = { pantalla: s0.pantalla, inv: [...s0.inv], vars: { ...s0.vars }, dlg: s0.dlg ? { ...s0.dlg } : null, usadas: { ...s0.usadas }, n: s0.n, ...(s0.giros ? { giros: { ...s0.giros } } : {}) }; const ev: Evento[] = [];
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
    } else if (a.t === 'elio') {
      if (!s.inv.includes(a.obj)) return { estado: s0, eventos: [] };
      const g = d.objetos[a.obj].elio; if (g) ejecutar(d, s, g, ev); else generico(d.genericos.noFunciona, s, ev);
    } else if (a.t === 'mirarObj') { if (!s.inv.includes(a.obj)) return { estado: s0, eventos: [] }; ejecutar(d, s, d.objetos[a.obj].mirar, ev); }
  } catch (e) {
    // La muerte deja el estado intacto, salvo el recuerdo (muerte_<pantalla>) que leen las reacciones de los PNJ.
    if (e instanceof Muerte) { const v = varMuerte(e.clave); return { estado: s0.vars[v] ? s0 : { ...s0, vars: { ...s0.vars, [v]: true } }, eventos: [...ev, { t: 'muerte', clave: e.clave }] }; }
    throw e;
  }
  const fuera = poda ? gastados(d, s) : []; if (fuera.length) { s.inv = s.inv.filter((o) => !fuera.includes(o)); ev.push({ t: 'inv', inv: [...s.inv] }); }
  return { estado: s, eventos: ev };
}
/** Todas las acciones posibles en un estado (para el verificador). */
export function acciones(d: Datos, s: Estado): Accion[] {
  if (s.dlg) return opcionesVisibles(d, s).map(({ i }) => ({ t: 'opcion', i }) as Accion);
  const r: Accion[] = [];
  for (const p of puntosVisibles(d, s)) { r.push({ t: 'punto', id: p.id, modo: 'mirar' }); if (p.usar) r.push({ t: 'punto', id: p.id, modo: 'usar' }); for (const o of s.inv) if (p.con?.[o]) r.push({ t: 'con', obj: o, punto: p.id }); }
  for (const a of s.inv) { r.push({ t: 'mirarObj', obj: a }); if (d.objetos[a].elio) r.push({ t: 'elio', obj: a }); for (const b of s.inv) if (a < b && (d.objetos[a].con?.[b] || d.objetos[b].con?.[a])) r.push({ t: 'combinar', a, b }); }
  return r;
}
/** Clave canónica del estado, sin el contador de frases genéricas. */
export function clave(s: Estado): string {
  return JSON.stringify([s.pantalla, [...s.inv].sort(), Object.keys(s.vars).sort(), s.dlg, Object.keys(s.usadas).sort(), ...(s.giros ? [s.giros] : [])]);
}
export function entrarInicial(d: Datos, s: Estado): Evento[] { const ev: Evento[] = []; alEntrar(d, s, ev); return ev; }

/** Pone al día una partida guardada antes de un cambio de puzle, para que nadie se quede atascado. Modifica el estado. */
export function actualizaPartida(s: Estado) {
  // La puerta de naipes se abre a la vista desde que el peón se corona.
  if (s.vars.turno_atendido) s.vars.naipes_abiertos = true;
  // El plano de los túneles era solo una variable y el compás se gastaba al medir ecos en la escalera: ahora se le cambia a los enanos del comedor.
  if (s.vars.tuneles_dibujados && !s.vars.plano_dado) {
    delete s.vars.tuneles_dibujados; delete s.vars.ecos_medidos;
    if (s.vars.agujas_ok) s.vars.plano_dado = true; else if (!s.inv.includes('compas')) s.inv.push('compas');
  }
  // El puente de la Segunda Cerradura y la propia cerradura eran un solo paso.
  if (s.vars.cerradura2_abierta) s.vars.puente_montana = true;
  // La hoja suelta con el mapa de Nadaquever no existía: el mapa se quedaba solo en el cuaderno, que la Primera Cerradura ya no acepta.
  if (s.vars.mapa_dibujado && !s.vars.cerradura1_abierta && !s.inv.includes('mapa_nadaquever')) s.inv.push('mapa_nadaquever');
  // El sello también reducía la condena de Vera; ahora se gasta en el turno y a Vera se la saca con la cadena de los calabozos.
  if (s.inv.includes('turno_9') || s.vars.sabe_avales) s.inv = s.inv.filter((o) => o !== 'sello' && o !== 'sello_entintado');
  // El libro de la biblioteca se revelaba con el polvo; ahora con la tiza, que antes se gastaba en los peldaños.
  if (s.vars.peldanos && !s.vars.verso_leido && !s.inv.includes('tiza')) s.inv.push('tiza');
  // La grieta del Cruce se ensancha con cada Cerradura abierta (grieta_f1 con una, grieta_f2 con dos).
  { const n = ['cerradura1_abierta', 'cerradura2_abierta', 'cerradura3_abierta'].filter((v) => s.vars[v]).length; if (n >= 1) s.vars.grieta_f1 = true; if (n >= 2) s.vars.grieta_f2 = true; }
  // Al Notario ahora hay que preguntarle primero quién es.
  if (s.vars.sabe_recurso) s.vars.liche_presentado = true;
}
