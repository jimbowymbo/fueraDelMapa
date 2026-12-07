// Verificación obligatoria de cada fase:
//  1. Integridad de datos (textos en los dos idiomas, arte en el manifiesto, glifos, puntos pisables).
//  2. Recorrido completo del espacio de estados: desde cualquier estado alcanzable se puede llegar al final.
//  3. Jugador automático: ejecuta la solución escrita y comprueba que termina.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { cargaDatos, RAIZ } from './carga-datos';
import { acciones, aplicar, clave, entrarInicial, estadoInicial } from '../src/logica/logica';
import type { Accion, Cmd, Estado } from '../src/logica/tipos';

const { datos, juego, textos, solucion } = cargaDatos();
const err: string[] = [];
const man = existsSync(join(RAIZ, 'public/arte/manifiesto.json')) ? JSON.parse(readFileSync(join(RAIZ, 'public/arte/manifiesto.json'), 'utf8')) : null;
if (!man) err.push('falta public/arte/manifiesto.json: ejecuta `npm run arte`');
const glifos = man ? new Set(Object.keys(man.fuente.glifos)) : null;
const claves = new Set<string>();
const txt = (k: string, donde: string) => { claves.add(k); for (const id of ['es', 'en']) if (typeof textos[id][k] !== 'string') err.push(`texto ${id} sin clave ${k} (${donde})`); };
const arte = (id: string, donde: string) => { if (man && !man[id]) err.push(`arte ${id} no está en el manifiesto (${donde})`); };
const vars = { leidas: new Set<string>(), escritas: new Set<string>() };
const cond = (c: string | undefined, donde: string) => { if (!c) return; for (let t of c.split('&')) { t = t.trim().replace(/^!/, ''); if (t.startsWith('tiene:')) { if (!datos.objetos[t.slice(6)]) err.push(`condición con objeto desconocido ${t} (${donde})`); } else vars.leidas.add(t); } };
function cmds(l: Cmd[], donde: string) {
  for (const c of l) {
    if ('decir' in c) { txt(c.decir, donde); if (c.quien && juego.hablantes[c.quien] === undefined) err.push(`hablante desconocido ${c.quien} (${donde})`); }
    else if ('dar' in c || 'quitar' in c) { const o = 'dar' in c ? c.dar : c.quitar; if (!datos.objetos[o]) err.push(`objeto desconocido ${o} (${donde})`); }
    else if ('set' in c) vars.escritas.add(c.set);
    else if ('ir' in c) { const p = datos.pantallas[c.ir]; if (!p) err.push(`pantalla desconocida ${c.ir} (${donde})`); }
    else if ('si' in c) { cond(c.si, donde); cmds(c.entonces, donde); cmds(c.sino ?? [], donde); }
    else if ('dialogo' in c) { if (!datos.dialogos[c.dialogo]) err.push(`diálogo desconocido ${c.dialogo} (${donde})`); }
    else if ('primerplano' in c) arte(c.primerplano, donde);
    else if ('muerte' in c) txt(c.muerte, donde);
  }
}
// Audio: cada pista usa un parche existente, notas bien escritas y la misma duración que las demás del tema.
{ const au = JSON.parse(readFileSync(join(RAIZ, 'public/datos/audio.json'), 'utf8')) as { parches: Record<string, unknown>; temas: Record<string, { pistas: { instr: string; notas: string }[] }> };
  for (const [id, t] of Object.entries(au.temas)) { const tot = t.pistas.map((p) => { if (!au.parches[p.instr]) err.push(`audio ${id}: parche desconocido ${p.instr}`); let n = 0; for (const tok of p.notas.trim().split(/\s+/)) { if (!/^(-|[A-G][#b]?-?\d(\+[A-G][#b]?-?\d)*):\d+$/.test(tok)) err.push(`audio ${id}: nota mal escrita ${tok}`); n += parseInt(tok.split(':')[1]); } return n; }); if (new Set(tot).size > 1) err.push(`audio ${id}: las pistas duran distinto (${tot})`); }
  for (const p of Object.values(datos.pantallas)) if (p.musica && !au.temas[p.musica]) err.push(`${p.id}: tema musical desconocido ${p.musica}`); }
function mascara(id: string) { const f = join(RAIZ, 'public/arte', man[id].archivo); const p = PNG.sync.read(readFileSync(f)); const k = p.width / 320; return (x: number, y: number) => p.data[(Math.round(y * k) * p.width + Math.round(x * k)) * 4] > 0; }
for (const [pid, p] of Object.entries(datos.pantallas)) {
  txt(p.nombre, pid); arte(p.fondo, pid); arte(p.mascara, pid); (p.capas ?? []).forEach((c) => arte(c, pid)); cmds(p.alEntrar ?? [], pid);
  if (p.puntos.length < 3) err.push(`${pid}: menos de tres puntos interactivos`);
  const pisable = man && man[p.mascara] ? mascara(p.mascara) : null;
  for (const [de, e] of Object.entries(p.entradas)) { if (de !== 'inicio' && !datos.pantallas[de]) err.push(`${pid}: entrada desde pantalla desconocida ${de}`); if (pisable && !pisable(e.x, e.y)) err.push(`${pid}: la entrada desde ${de} no es pisable`); }
  for (const a of p.actores ?? []) { arte(a.arte, pid); cond(a.si, pid); }
  for (const d of p.decorado ?? []) { arte(d.arte, pid); cond(d.si, pid); }
  for (const q of p.puntos) {
    const donde = `${pid}/${q.id}`; txt(q.nombre, donde); cond(q.si, donde); cmds(q.mirar, donde); cmds(q.usar ?? [], donde);
    for (const [o, l] of Object.entries(q.con ?? {})) { if (!datos.objetos[o]) err.push(`objeto desconocido ${o} (${donde})`); cmds(l, donde); }
    if (q.sprite) arte(q.sprite.arte, donde);
    if (pisable && !pisable(q.ir[0], q.ir[1])) err.push(`${donde}: el punto de destino (${q.ir}) no es pisable`);
    const [x, y, w, h] = q.rect; if (x < 0 || y < 0 || x + w > 320 || y + h > 200) err.push(`${donde}: rectángulo fuera de pantalla`);
  }
}
// cada cambio de pantalla necesita su punto de entrada
for (const [pid, p] of Object.entries(datos.pantallas)) { const s = JSON.stringify(p); for (const m of s.matchAll(/"ir":"(\w+)"/g)) if (datos.pantallas[m[1]] && !datos.pantallas[m[1]].entradas[pid]) err.push(`${m[1]} no tiene entrada desde ${pid}`); }
for (const [oid, o] of Object.entries(datos.objetos)) { txt(o.nombre, oid); cmds(o.mirar, oid); if (man && man.iconos.indice[o.icono] === undefined) err.push(`icono desconocido ${o.icono}`); for (const [b, l] of Object.entries(o.con ?? {})) { if (!datos.objetos[b]) err.push(`objeto desconocido ${b} (${oid})`); cmds(l, oid); } }
for (const [did, d] of Object.entries(datos.dialogos)) for (const [nid, n] of Object.entries(d.nodos)) n.forEach((o, i) => { const donde = `${did}/${nid}/${i}`; txt(o.texto, donde); cond(o.si, donde); cmds(o.hacer, donde); if (o.ir && o.ir !== 'fin' && !d.nodos[o.ir]) err.push(`${donde}: nodo desconocido ${o.ir}`); });
[...juego.genericos.noFunciona, ...juego.genericos.nadaQueHacer].forEach((k: string) => txt(k, 'genéricos'));
for (const v of vars.leidas) if (!vars.escritas.has(v)) err.push(`variable ${v} se lee pero nunca se escribe`);
for (const id of ['es', 'en']) for (const [k, v] of Object.entries(textos[id])) { if (glifos) for (const ch of v) if (!glifos.has(ch)) err.push(`texto ${id}/${k}: la fuente no tiene el carácter «${ch}»`); if (!(k in textos[id === 'es' ? 'en' : 'es'])) err.push(`clave ${k} solo existe en ${id}`); if (!claves.has(k) && !k.startsWith('ui.')) err.push(`texto ${id}/${k} sin usar`); }

// 2. espacio de estados
// Reducción exacta: se ignoran las variables que nadie lee y las opciones «una vez» que solo dicen frases,
// porque no cambian qué acciones están disponibles ni a dónde llevan.
const soloHabla = (l: Cmd[]): boolean => l.every((c) => 'decir' in c || 'sonido' in c || 'esperar' in c || 'anim' in c);
const inertes = new Set<string>();
for (const [did, d] of Object.entries(datos.dialogos)) for (const [nid, n] of Object.entries(d.nodos)) n.forEach((o, i) => { if (soloHabla(o.hacer) && (o.ir ?? nid) === nid) inertes.add(`${did}/${nid}/${i}`); });
const reducida = (s: Estado): string => JSON.stringify([s.pantalla, [...s.inv].sort(), Object.keys(s.vars).filter((v) => vars.leidas.has(v) || v === 'fin_porcion').sort(), s.dlg, Object.keys(s.usadas).filter((u) => !inertes.has(u)).sort()]);
const s0 = estadoInicial(datos); entrarInicial(datos, s0);
const ids = new Map<string, number>(); const est: string[] = []; const fin: number[] = []; const predL: number[][] = [];
const alta = (s: Estado) => { const k = reducida(s); let i = ids.get(k); if (i === undefined) { i = est.length; ids.set(k, i); est.push(JSON.stringify(s)); predL.push([]); if (s.vars.fin_porcion) fin.push(i); } return i; };
alta(s0); const LIMITE = 8_000_000;
for (let i = 0; i < est.length; i++) {
  const s = JSON.parse(est[i]) as Estado;
  for (const a of acciones(datos, s)) { if (a.t === 'opcion' && inertes.has(`${s.dlg!.id}/${s.dlg!.nodo}/${a.i}`)) continue; const j = alta(aplicar(datos, s, a).estado); if (j !== i) predL[j].push(i); }
  if (est.length > LIMITE) { err.push('espacio de estados demasiado grande'); break; }
}
const llega = new Uint8Array(est.length); const cola: number[] = [...fin]; fin.forEach((i) => (llega[i] = 1));
const finales = fin.length;
while (cola.length) { const i = cola.pop()!; for (const j of predL[i]) if (!llega[j]) { llega[j] = 1; cola.push(j); } }
let nMuertos = 0, ejemplo = ''; for (let i = 0; i < est.length; i++) if (!llega[i]) { nMuertos++; if (!ejemplo) ejemplo = est[i]; }
const muertos = { length: nMuertos };
if (finales === 0) err.push('ningún estado alcanza el final');
if (nMuertos) err.push(`${nMuertos} estados sin salida, por ejemplo: ${ejemplo}`);

// 3. jugador automático
let s = estadoInicial(datos); entrarInicial(datos, s); let pasos = 0;
for (const a of solucion as Accion[]) { const r = aplicar(datos, s, a); if (clave(r.estado) === clave(s) && !r.eventos.length) err.push(`solución: el paso ${pasos} no hace nada: ${JSON.stringify(a)}`); s = r.estado; pasos++; }
if (!s.vars.fin_porcion) err.push('el jugador automático no llega al final con la solución escrita');

console.log(`pantallas: ${Object.keys(datos.pantallas).length} · objetos: ${Object.keys(datos.objetos).length} · textos: ${Object.keys(textos.es).length} por idioma`);
console.log(`estados alcanzables: ${est.length} · estados finales: ${finales} · estados sin salida: ${muertos.length}`);
console.log(`jugador automático: ${pasos} pasos, ${s.vars.fin_porcion ? 'llega al final' : 'NO llega al final'}`);
if (err.length) { console.error('ERRORES:\n - ' + [...new Set(err)].join('\n - ')); process.exit(1); }
console.log('verificación correcta');
