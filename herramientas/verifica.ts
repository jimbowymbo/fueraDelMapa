// Verificación obligatoria de cada fase:
//  1. Integridad de datos (textos en los dos idiomas, arte en el manifiesto, glifos, puntos pisables).
//  2. Recorrido completo del espacio de estados: desde cualquier estado alcanzable se puede llegar al final.
//  3. Jugador automático: ejecuta la solución escrita y comprueba que termina.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { PNG } from 'pngjs';
import { cargaDatos, RAIZ } from './carga-datos';
import { createHash } from 'node:crypto';
import { acciones, aplicar, clave, cumple, entrarInicial, estadoInicial, rayo, resuelveEspejos, varMuerte } from '../src/logica/logica';
import { dentro } from '../src/logica/geometria';
import type { Accion, Cmd, Estado } from '../src/logica/tipos';
import { analiza, claveMeta } from '../src/logica/pistas';

const { datos, juego, textos, solucion } = cargaDatos();
// Verificación por etapas (el espacio entero no cabe en una pasada). Cortes: llegar por primera vez a CORTES[n-1] cuenta como final.
//  ETAPA=1: desde el inicio hasta el Cruce del Acto III; guarda los estados de llegada.
//  PARTE=k/n o k1,k2/n: explora solo esas semillas (el espacio se solapa mucho entre partes: sirve para retomar, no para acelerar).
//  ETAPA=n (2..4): parte de las llegadas de la etapa n-1 en CORTES[n-2] y explora hasta CORTES[n-1] (la 4, hasta los finales).
const CORTES = ['cruce3', 'grieta', 'umbral']; const PARTE = process.env.PARTE ? (([k, n]) => [k.split(',').map(Number), Number(n)] as [number[], number])(process.env.PARTE.split('/')) : null;
const ETAPA = Number(process.env.ETAPA ?? 0), llegadas = (n: number) => process.env['LLEGADAS' + n] ?? (n === 1 ? (process.env.LLEGADAS ?? '/tmp/fdm-llegadas.json') : `/tmp/fdm-llegadas-${n}.json`);
const CORTE_ETAPA = ETAPA ? CORTES[ETAPA - 1] : undefined, INICIO_ETAPA = ETAPA > 1 ? CORTES[ETAPA - 2] : undefined;
if (CORTE_ETAPA) { const cambia = (l: Cmd[]): Cmd[] => l.map((c) => ('ir' in c && c.ir === CORTE_ETAPA ? ({ fin: true } as Cmd) : 'si' in c ? { ...c, entonces: cambia(c.entonces), sino: c.sino && cambia(c.sino) } : c));
  for (const [pid, p] of Object.entries(datos.pantallas)) { if (pid === CORTE_ETAPA) continue; for (const q of p.puntos) { if (q.usar) q.usar = cambia(q.usar); for (const o of Object.keys(q.con ?? {})) q.con![o] = cambia(q.con![o]); } }
  for (const dl of Object.values(datos.dialogos)) for (const ops of Object.values(dl.nodos)) for (const o of ops) o.hacer = cambia(o.hacer); }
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
    else if ('estatua' in c) { for (const id of c.estatua) if (!Object.values(datos.pantallas).some((p) => p.actores?.some((a) => a.id === id && a.piedra))) err.push(`estatua: el actor ${id} no tiene sitio de piedra (${donde})`); }
    else if ('muerte' in c) { txt(c.muerte, donde); vars.escritas.add(varMuerte(c.muerte)); } // la muerte se recuerda (logica.ts)
    else if ('fin' in c && typeof c.fin === 'string') vars.escritas.add('final_' + c.fin); // el epílogo (mundo.json) pregunta por el final elegido
  }
}
// Audio: cada pista usa un parche existente, notas bien escritas y la misma duración que las demás del tema.
{ const au = JSON.parse(readFileSync(join(RAIZ, 'public/datos/audio.json'), 'utf8')) as { parches: Record<string, unknown>; temas: Record<string, { pistas: { instr: string; notas: string }[] }>; grabadas?: string[]; compas?: string[] };
  for (const g of au.grabadas ?? []) if (!existsSync(join(RAIZ, 'public/musica', g + '.ogg'))) err.push(`música grabada sin archivo: ${g}.ogg`);
  { // tarjetas de sonido: cada tema grabado tiene su versión Sound Blaster y Roland, y su pulso
    const tj = JSON.parse(readFileSync(join(RAIZ, 'public/datos/musica-pulso-tarjetas.json'), 'utf8')) as Record<string, { dur: number; bpm: number }>;
    for (const g of au.grabadas ?? []) { for (const t of ['sb', 'roland']) if (!existsSync(join(RAIZ, 'public/musica', t, g + '.ogg'))) err.push(`falta la música ${t}/${g}.ogg`); if (!(tj[g]?.dur > 0) || !(tj[g].bpm > 30)) err.push(`musica-pulso-tarjetas.json: falta ${g}`); }
  }
  { // música por zonas: pulso medido y reglas de musica.json
    const info = JSON.parse(readFileSync(join(RAIZ, 'public/datos/musica-pulso.json'), 'utf8')) as Record<string, { dur: number; bpm: number; fase: number }>;
    const mu = JSON.parse(readFileSync(join(RAIZ, 'public/datos/musica.json'), 'utf8')) as { niveles: Record<string, { volumen: number; filtro: number }>; orden: string[]; porTema: Record<string, string>; porPantalla: Record<string, string>; reglas?: { pantalla?: string; tema?: string; nivel: string }[]; fundido: number };
    for (const g of au.compas ?? []) { const i = info[g]; if (!au.grabadas?.includes(g)) err.push(`compás de ${g}: no está en grabadas`); if (!i || !(i.dur > 0) || !(i.bpm > 30 && i.bpm < 240) || !(i.fase >= 0 && i.fase < 60 / i.bpm + 0.01)) err.push(`compás de ${g}: falta o mal medido en musica-pulso.json`); }
    for (const [n, v] of Object.entries(mu.niveles)) if (!(v.volumen > 0 && v.volumen <= 1.5 && v.filtro >= 200)) err.push(`musica.json: nivel ${n} mal escrito`);
    if (!(mu.fundido > 0 && mu.fundido < 10)) err.push('musica.json: fundido fuera de rango');
    for (const n of mu.orden) if (!mu.niveles[n]) err.push(`musica.json: nivel desconocido en orden: ${n}`);
    for (const [k, n] of [...Object.entries(mu.porTema), ...Object.entries(mu.porPantalla), ...(mu.reglas ?? []).map((r) => [r.pantalla ?? r.tema ?? '', r.nivel] as [string, string])]) if (!mu.niveles[n]) err.push(`musica.json: ${k}: nivel desconocido ${n}`);
    for (const k of Object.keys(mu.porPantalla)) if (!datos.pantallas[k]) err.push(`musica.json: pantalla desconocida ${k}`);
  }
  for (const [id, t] of Object.entries(au.temas)) { const tot = t.pistas.map((p) => { if (!au.parches[p.instr]) err.push(`audio ${id}: parche desconocido ${p.instr}`); let n = 0; for (const tok of p.notas.trim().split(/\s+/)) { if (!/^(-|[A-G][#b]?-?\d(\+[A-G][#b]?-?\d)*):\d+$/.test(tok)) err.push(`audio ${id}: nota mal escrita ${tok}`); n += parseInt(tok.split(':')[1]); } return n; }); if (new Set(tot).size > 1) err.push(`audio ${id}: las pistas duran distinto (${tot})`); }
  for (const p of Object.values(datos.pantallas)) if (p.musica && !au.temas[p.musica] && !au.grabadas?.includes(p.musica)) err.push(`${p.id}: tema musical desconocido ${p.musica}`); }
function mascara(id: string) { const f = join(RAIZ, 'public/arte', man[id].archivo); const p = PNG.sync.read(readFileSync(f)); const k = p.width / 320; return (x: number, y: number) => p.data[(Math.round(y * k) * p.width + Math.round(x * k)) * 4] > 0; }
for (const [pid, p] of Object.entries(datos.pantallas)) {
  txt(p.nombre, pid); arte(p.fondo, pid); arte(p.mascara, pid); (p.capas ?? []).forEach((c) => arte(c, pid)); cmds(p.alEntrar ?? [], pid);
  if (p.puntos.length < 3) err.push(`${pid}: menos de tres puntos interactivos`);
  const pisable = man && man[p.mascara] ? mascara(p.mascara) : null; for (const q of p.suelos ?? []) cond(q.si, pid); if (p.disco) { cond(p.disco.si, pid); const q = p.disco; [q.camara, q.arte, q.llave?.arte, q.cerrojos?.arte, q.ofrenda?.arte, q.premio?.arte].forEach((a) => a && arte(a, pid)); for (const o of [q.llave?.obj, q.premio?.obj]) if (o && !datos.objetos[o]) err.push(`objeto desconocido ${o} (${pid})`); if (q.premio && pisable && !pisable(q.premio.ir[0], q.premio.ir[1])) err.push(`${pid}: el premio del disco no se alcanza desde suelo pisable`); }
  for (const [de, e] of Object.entries(p.entradas)) { if (de !== 'inicio' && !datos.pantallas[de]) err.push(`${pid}: entrada desde pantalla desconocida ${de}`); if (pisable && !pisable(e.x, e.y)) err.push(`${pid}: la entrada desde ${de} no es pisable`); }
  if (p.espejos) { // espejos giratorios: datos, textos y el propio puzle (se resuelve; y hay caminos falsos que la puerta rechaza)
    const e = p.espejos; vars.escritas.add(e.ok); [...e.textos.abre, ...e.textos.rechaza, ...Object.values(e.textos.apunta)].forEach((k) => txt(k, pid + '/espejos'));
    for (const [id, q] of Object.entries(e.lista)) { arte(q.arte, pid); for (const o of q.objetivos) { if (o !== 'puerta' && o !== 'pudo' && !e.lista[o]) err.push(`${pid}: el espejo ${id} apunta a ${o}, que no existe`); if (!e.textos.apunta[o]) err.push(`${pid}: falta el texto de «apunta» para ${o}`); } }
    for (const id of [e.primero, ...e.orden]) if (!e.lista[id]) err.push(`${pid}: espejo desconocido ${id}`);
    for (const m of JSON.stringify(p.puntos).matchAll(/"(?:gira|apunta)":"(\w+)"/g)) if (!e.lista[m[1]]) err.push(`${pid}: gira o apunta a un espejo desconocido ${m[1]}`);
    const ids = Object.keys(e.lista), n = ids.map((id) => e.lista[id].objetivos.length); let buenas = 0, falsas = 0;
    for (let c = 0; c < n.reduce((a, b) => a * b, 1); c++) { let r = c; const g: Record<string, number> = {}; ids.forEach((id, i) => { g[id] = r % n[i]; r = Math.floor(r / n[i]); }); const ry = rayo(e, (k) => g[k]); if (ry[ry.length - 1] === 'puerta') { if (ry.slice(0, -1).join() === e.orden.join()) buenas++; else falsas++; } }
    if (!buenas) err.push(`${pid}: ninguna posición de los espejos lleva la luz a la puerta por el orden pedido`);
    if (!falsas) err.push(`${pid}: no hay ningún camino falso hasta la puerta (el puzle no castiga probar al azar)`);
    { const u: Estado = { ...estadoInicial(datos), pantalla: pid }; if (!resuelveEspejos(datos, u)) err.push(`${pid}: girando los espejos desde su sitio no se abre la puerta`); }
  }
  for (const a of p.actores ?? []) { arte(a.arte, pid); cond(a.si, pid); }
  for (const d of p.decorado ?? []) { arte(d.arte, pid); cond(d.si, pid); }
  if (p.travesia) { [p.travesia.agua, p.travesia.barca, p.travesia.borda].forEach((a) => arte(a, pid)); if (!p.actores?.some((a) => a.id === p.travesia!.pasajero.id)) err.push(`${pid}: la travesía lleva a un actor que no está`); }
  for (const q of p.puntos) {
    const donde = `${pid}/${q.id}`; txt(q.nombre, donde); if (q.nombreSi) { txt(q.nombreSi.nombre, donde); cond(q.nombreSi.si, donde); } cond(q.si, donde); cmds(q.mirar, donde); cmds(q.usar ?? [], donde);
    for (const [o, l] of Object.entries(q.con ?? {})) { if (!datos.objetos[o]) err.push(`objeto desconocido ${o} (${donde})`); cmds(l, donde); }
    if (q.sprite) arte(q.sprite.arte, donde);
    if (pisable && !pisable(q.ir[0], q.ir[1]) && !(p.suelos ?? []).some((z) => q.si?.split('&').includes(z.si) && dentro(z.pol, q.ir[0], q.ir[1]))) err.push(`${donde}: el punto de destino (${q.ir}) no es pisable`);
    const [x, y, w, h] = q.rect; if (x < 0 || y < 0 || x + w > 320 || y + h > 200) err.push(`${donde}: rectángulo fuera de pantalla`);
  }
}
// cada cambio de pantalla necesita su punto de entrada
for (const [pid, p] of Object.entries(datos.pantallas)) { const s = JSON.stringify(p); for (const m of s.matchAll(/"ir":"(\w+)"/g)) if (datos.pantallas[m[1]] && !datos.pantallas[m[1]].entradas[pid]) err.push(`${m[1]} no tiene entrada desde ${pid}`); }
for (const [oid, o] of Object.entries(datos.objetos)) { txt(o.nombre, oid); if (o.nombreSi) { txt(o.nombreSi.nombre, oid); cond(o.nombreSi.si, oid); } cmds(o.mirar, oid); cmds(o.elio ?? [], oid); if (man && man.iconos.indice[o.icono] === undefined) err.push(`icono desconocido ${o.icono}`); if (o.iconoSi) { cond(o.iconoSi.si, oid); if (man && man.iconos.indice[o.iconoSi.icono] === undefined) err.push(`icono desconocido ${o.iconoSi.icono}`); } for (const [b, l] of Object.entries(o.con ?? {})) { if (!datos.objetos[b]) err.push(`objeto desconocido ${b} (${oid})`); cmds(l, oid); } }
for (const [did, d] of Object.entries(datos.dialogos)) for (const [nid, n] of Object.entries(d.nodos)) n.forEach((o, i) => { const donde = `${did}/${nid}/${i}`; txt(o.texto, donde); cond(o.si, donde); cmds(o.hacer, donde); if (o.ir && o.ir !== 'fin' && !d.nodos[o.ir]) err.push(`${donde}: nodo desconocido ${o.ir}`); });
[...juego.genericos.noFunciona, ...juego.genericos.nadaQueHacer].forEach((k: string) => txt(k, 'genéricos'));
// Claves que dice el propio motor (src/motor/juego.ts), no los datos: ayuda del botón derecho al empezar.
txt('taller.dcho', 'juego.ts');
for (const v of vars.leidas) if (!vars.escritas.has(v)) err.push(`variable ${v} se lee pero nunca se escribe`);
for (const id of ['es', 'en']) for (const [k, v] of Object.entries(textos[id])) { if (glifos) for (const ch of (/^creditos\.\d/.test(k) ? v.replace(/^[#*~]\s*/, '') : v)) if (!glifos.has(ch)) err.push(`texto ${id}/${k}: la fuente no tiene el carácter «${ch}»`); if (!(k in textos[id === 'es' ? 'en' : 'es'])) err.push(`clave ${k} solo existe en ${id}`); if (!claves.has(k) && !/^(ui|final|creditos|cartel|intro|pista|mapa)\./.test(k)) err.push(`texto ${id}/${k} sin usar`); }
// Pistas propias (datos/pistas.json): cada clave tiene que ser un objetivo real de la solución y traer el mismo número de textos en los dos idiomas.
{ const pp = existsSync(join(RAIZ, 'public/datos/pistas.json')) ? JSON.parse(readFileSync(join(RAIZ, 'public/datos/pistas.json'), 'utf8')) as Record<string, Record<string, string[]>> : {};
  const limpio = cargaDatos(), metas = new Set(analiza(limpio.datos, limpio.solucion).map(claveMeta));
  for (const [k, v] of Object.entries(pp)) { if (!metas.has(k)) err.push(`pistas.json: ${k} no es un objetivo de la solución`); if (!v.es?.length || v.es.length !== v.en?.length) err.push(`pistas.json: ${k} no tiene los mismos textos en es y en`); for (const t of [...(v.es ?? []), ...(v.en ?? [])]) if (glifos) for (const ch of t) if (!glifos.has(ch)) err.push(`pistas.json/${k}: la fuente no tiene el carácter «${ch}»`); } }

// 2. espacio de estados
// El recorrido es exhaustivo sobre un espacio reducido con tres reducciones:
//  a) se ignoran las variables que nadie lee y las opciones «una vez» que solo dicen frases;
//  b) las pantallas entre las que se puede ir y volver sin cambiar nada cuentan como un solo estado;
//  c) las acciones «ávidas» (solo añaden cosas, nadie depende de que falten y no se pueden perder) se aplican en cuanto existen.
// La reducción c) exige que ninguna zona quede sin vuelta; se comprueba. Al final, paseos al azar por el juego sin reducir
// comprueban que cada estado real cae en un estado explorado desde el que se llega al final.
// Variables «de adorno»: solo deciden si se dice una frase (por ejemplo, la primera vez que se entra en una pantalla).
// Se calculan por punto fijo: una variable importa si alguna condición que la lee protege algo que cambia el juego.
const importan = new Set<string>();
const inerteC = (c: Cmd): boolean => 'decir' in c || 'camina' in c || 'pelicula' in c || 'sonido' in c || 'esperar' in c || 'estatua' in c || 'muestra' in c || 'travesia' in c || 'disco' in c || 'rueda' in c || 'apunta' in c || 'anim' in c || 'sube' in c || 'baja' in c || 'salta' in c || 'primerplano' in c || ('set' in c && c.valor !== false && !importan.has(c.set)) || ('si' in c && inerte(c.entonces) && inerte(c.sino ?? []));
const inerte = (l: Cmd[]): boolean => l.every(inerteC);
{ const varsDe = (c?: string) => (c ? c.split('&').map((t) => t.trim().replace(/^!/, '')).filter((t) => !t.startsWith('tiene:')) : []);
  const marca = (c: string | undefined, importa: boolean) => { let n = 0; if (importa) for (const v of varsDe(c)) if (!importan.has(v)) { importan.add(v); n++; } return n; };
  const pasa = (l: Cmd[]): number => l.reduce((n, c) => n + ('si' in c ? marca(c.si, !inerte(c.entonces) || !inerte(c.sino ?? [])) + pasa(c.entonces) + pasa(c.sino ?? []) : 0), 0);
  for (let cambios = 1; cambios;) {
    cambios = 0;
    for (const p of Object.values(datos.pantallas)) { cambios += pasa(p.alEntrar ?? []); for (const q of p.puntos) { const ls = [q.mirar, q.usar ?? [], ...Object.values(q.con ?? {})]; cambios += marca(q.si, !ls.every(inerte)); for (const l of ls) cambios += pasa(l); } }
    for (const o of Object.values(datos.objetos)) for (const l of [o.mirar, o.elio ?? [], ...Object.values(o.con ?? {})]) cambios += pasa(l);
    for (const d of Object.values(datos.dialogos)) for (const [nid, n] of Object.entries(d.nodos)) for (const o of n) { cambios += marca(o.si, !inerte(o.hacer) || (o.ir ?? nid) !== nid); cambios += pasa(o.hacer); }
  } }
// Un diálogo entero es inerte si ninguna opción cambia nada y todo nodo tiene una salida incondicional: abrirlo no altera el juego.
const dlgInerte = new Set<string>();
for (const [did, d] of Object.entries(datos.dialogos)) if (Object.values(d.nodos).every((n) => n.every((o) => inerte(o.hacer)) && n.some((o) => !o.si && !o.unaVez && o.ir === 'fin'))) dlgInerte.add(did);
const quieta = (l: Cmd[]): boolean => l.every((c) => inerteC(c) || ('dialogo' in c && dlgInerte.has(c.dialogo)) || ('si' in c && quieta(c.entonces) && quieta(c.sino ?? [])));
const inertes = new Set<string>();
for (const [did, d] of Object.entries(datos.dialogos)) for (const [nid, n] of Object.entries(d.nodos)) n.forEach((o, i) => { if (inerte(o.hacer) && (o.ir ?? nid) === nid) inertes.add(`${did}/${nid}/${i}`); });
const hecho = (t: string) => (t.startsWith('tiene:') ? 'o:' + t.slice(6) : 'v:' + t);
const terminos = (c?: string) => (c ? c.split('&').map((t) => t.trim()).map((t) => ({ neg: t.startsWith('!'), f: hecho(t.replace(/^!/, '')) })) : []);
const negados = new Map<string, Set<string>>(), ponen = new Map<string, Set<string>>(), removibles = new Set<string>();
const quitan = new Map<string, Set<string>>(), mencionan = new Map<string, Set<string>>();
const apunta = (m: Map<string, Set<string>>, k: string, v: string) => { if (!m.has(k)) m.set(k, new Set()); m.get(k)!.add(v); };
function estatico(l: Cmd[], dueno: string) {
  for (const c of l) {
    if ('dar' in c) apunta(ponen, 'o:' + c.dar, dueno); else if ('quitar' in c) { removibles.add(c.quitar); apunta(quitan, c.quitar, dueno); }
    else if ('set' in c) { if (c.valor === false) err.push(`«set» con valor falso no admitido por el verificador (${dueno})`); apunta(ponen, 'v:' + c.set, dueno); }
    else if ('si' in c) { const A = c.entonces, B = c.sino ?? []; for (const t of terminos(c.si)) { apunta(mencionan, t.f, dueno); if (t.neg ? !inerte(A) : !inerte(B)) apunta(negados, t.f, dueno); } estatico(A, dueno); estatico(B, dueno); }
  }
}
for (const [pid, p] of Object.entries(datos.pantallas)) { estatico(p.alEntrar ?? [], 'e:' + pid); for (const q of p.puntos) { const d = `p:${pid}/${q.id}`, listas = [q.mirar, q.usar ?? [], ...Object.values(q.con ?? {})]; listas.forEach((l) => estatico(l, d)); for (const t of terminos(q.si)) { apunta(mencionan, t.f, d); if (t.neg && !listas.every(inerte)) apunta(negados, t.f, d); } } }
for (const [pid, p] of Object.entries(datos.pantallas)) if (p.espejos) apunta(ponen, 'v:' + p.espejos.ok, `p:${pid}/espejos`);
for (const [oid, o] of Object.entries(datos.objetos)) { estatico(o.mirar, 'o:' + oid); estatico(o.elio ?? [], 'o:' + oid); for (const l of Object.values(o.con ?? {})) estatico(l, 'o:' + oid); }
for (const [did, d] of Object.entries(datos.dialogos)) for (const n of Object.values(d.nodos)) for (const o of n) { estatico(o.hacer, 'd:' + did); for (const t of terminos(o.si)) { apunta(mencionan, t.f, 'd:' + did); if (t.neg && !inerte(o.hacer)) apunta(negados, t.f, 'd:' + did); } }
const soloDe = (m: Map<string, Set<string>>, f: string, dueno: string) => { const s = m.get(f); return !s || [...s].every((x) => x === dueno); };
const contiene = (l: Cmd[], k: string): boolean => l.some((c) => k in c || ('si' in c && (contiene(c.entonces, k) || contiene(c.sino ?? [], k))));
const condiciones = (l: Cmd[]): string[] => l.flatMap((c) => ('si' in c ? [c.si, ...condiciones(c.entonces), ...condiciones(c.sino ?? [])] : []));

const hechosK = (s: Estado): string => JSON.stringify([[...s.inv].sort(), Object.keys(s.vars).filter((v) => importan.has(v) || v === 'fin_porcion').sort(), Object.keys(s.usadas).filter((u) => !inertes.has(u)).sort()]);
const reducida = (s: Estado): string => s.pantalla + '|' + (s.dlg ? s.dlg.id + '/' + s.dlg.nodo : '') + '|' + hechosK(s);
const en = (s: Estado, pantalla: string): Estado => (s.pantalla === pantalla ? s : { ...s, pantalla });
// Tabla de acciones que pueden cambiar algo, por pantalla y por objeto (las que solo hablan no se prueban).
interface Cand { a: Accion; l: Cmd[]; dueno: string; pide: string[]; guarda?: string; apta: boolean; mueve: boolean; /** otras acciones que piden lo que esta gasta: solo es ávida cuando ya no hacen nada */ rivales: Cand[] }
const cand = (a: Accion, l: Cmd[] | undefined, dueno: string, pide: string[], guarda?: string): Cand[] => (l && !quieta(l) ? [{ a, l, dueno, pide, guarda, apta: false, mueve: contiene(l, 'ir'), rivales: [] }] : []);
const candPant = new Map<string, Cand[]>(), candObj: Cand[] = [];
// Espejos giratorios: cada giro solo cambia Estado.giros, que no cuenta para el espacio reducido (se olvida al salir). En su lugar hay una
// acción compuesta, «resolver los espejos», que aplica resuelveEspejos; que el puzle tiene solución desde su sitio se comprueba arriba.
const MACRO = { t: 'espejos' } as unknown as Accion, giraL = (l?: Cmd[]) => contiene(l ?? [], 'gira');
const aplicarV = (u: Estado, a: Accion) => (a === MACRO ? { estado: resuelveEspejos(datos, u) ?? u, eventos: [] } : aplicar(datos, u, a));
for (const [pid, p] of Object.entries(datos.pantallas)) candPant.set(pid, [...p.puntos.flatMap((q) => { const d = `p:${pid}/${q.id}`; return [...(giraL(q.usar) ? [] : cand({ t: 'punto', id: q.id, modo: 'usar' }, q.usar, d, [], q.si)), ...cand({ t: 'punto', id: q.id, modo: 'mirar' }, q.mirar, d, [], q.si), ...Object.entries(q.con ?? {}).flatMap(([o, l]) => cand({ t: 'con', obj: o, punto: q.id }, l, d, [o], q.si))]; }),
  ...(p.espejos ? [{ a: MACRO, l: [{ set: p.espejos.ok }] as Cmd[], dueno: `p:${pid}/espejos`, pide: [], apta: false, mueve: false, rivales: [] } as Cand] : [])]);
for (const [oid, o] of Object.entries(datos.objetos)) { candObj.push(...cand({ t: 'mirarObj', obj: oid }, o.mirar, 'o:' + oid, [oid]), ...cand({ t: 'elio', obj: oid }, o.elio, 'o:' + oid, [oid])); for (const [b, l] of Object.entries(o.con ?? {})) candObj.push(...cand({ t: 'combinar', a: oid < b ? oid : b, b: oid < b ? b : oid }, l, 'o:' + oid, [oid, b])); }
// Una acción es ávida si solo añade cosas, o si lo que gasta no sirve para nada más, y nadie puede estropearla ni depende de que no se haga.
{ const todas = [...candPant.values()].flat().concat(candObj), txt = new Map<Cmd[], string>(); const js = (l: Cmd[]) => { let t = txt.get(l); if (!t) { t = JSON.stringify(l); txt.set(l, t); } return t; };
  const quita = (l: Cmd[]): string[] => l.flatMap((c) => ('quitar' in c ? [c.quitar] : 'si' in c ? [...quita(c.entonces), ...quita(c.sino ?? [])] : []));
  const sis = (l: Cmd[]): Extract<Cmd, { si: string }>[] => l.flatMap((c) => ('si' in c ? [c, ...sis(c.entonces), ...sis(c.sino ?? [])] : []));
  const dialogos = (l: Cmd[]): string[] => l.flatMap((c) => ('dialogo' in c ? [c.dialogo] : 'si' in c ? [...dialogos(c.entonces), ...dialogos(c.sino ?? [])] : []));
  // Un diálogo solo suma si ninguna opción gasta, mueve, mata, acaba ni abre otro diálogo, y ninguna «una vez» cambia algo
  const soloSuma = (id: string) => Object.entries(datos.dialogos[id].nodos).every(([nid, n]) => n.every((o, i) => !['ir', 'dialogo', 'muerte', 'fin', 'quitar'].some((k) => contiene(o.hacer, k)) && (!o.unaVez || inertes.has(`${id}/${nid}/${i}`))));
  for (const c of todas) {
    const firme = (o: string) => soloDe(quitan, o, c.dueno); // nadie más puede quitarlo
    c.rivales = todas.filter((d) => d !== c && js(d.l) !== js(c.l) && quita(c.l).some((o) => d.pide.includes(o)));
    c.apta = !['ir', 'muerte', 'fin'].some((k) => contiene(c.l, k)) && dialogos(c.l).every(soloSuma) && c.pide.every(firme)
      && quita(c.l).every((o) => soloDe(mencionan, 'o:' + o, c.dueno))
      && terminos(c.guarda).every((t) => (t.neg ? soloDe(ponen, t.f, c.dueno) : !t.f.startsWith('o:') || firme(t.f.slice(2))))
      && sis(c.l).every((x) => { const ts = terminos(x.si); return ts.every((t) => soloDe(ponen, t.f, c.dueno)) || (quieta(x.sino ?? []) && ts.every((t) => !t.neg && (!t.f.startsWith('o:') || firme(t.f.slice(2))))); });
  } }
const posible = (u: Estado, c: Cand) => c.pide.every((o) => u.inv.includes(o)) && cumple(u, c.guarda);
// b) pantallas alcanzables sin cambiar nada
/** Claves de 16 caracteres en lugar de cadenas de varios KB: el espacio de estados de la etapa 4 no cabía en memoria. */
const huella = (t: string) => createHash('md5').update(t).digest('latin1');
const cacheCierre = new Map<string, string[]>();
function cierre(s: Estado, hk = hechosK(s)): string[] {
  const ck = huella(s.pantalla + '|' + hk); const ya = cacheCierre.get(ck); if (ya) return ya;
  const vistas = new Set([s.pantalla]), cola = [s.pantalla];
  while (cola.length) {
    const u = en(s, cola.pop()!);
    for (const c of candPant.get(u.pantalla)!) { if (!c.mueve || !posible(u, c)) continue; const t = aplicar(datos, u, c.a).estado; if (!t.dlg && t.pantalla !== u.pantalla && !vistas.has(t.pantalla) && hechosK(t) === hk) { vistas.add(t.pantalla); cola.push(t.pantalla); } }
  }
  const r = [...vistas].sort(); if (cacheCierre.size > 400_000) cacheCierre.clear(); cacheCierre.set(ck, r); return r;
}
/** Pantallas alcanzables andando aunque al entrar cambie algo (p. ej. un «alEntrar» que marca una variable): descarta falsos «sin vuelta». */
function cierreLibre(s: Estado): Set<string> {
  const vistas = new Map<string, Estado>([[s.pantalla, s]]), cola = [s];
  while (cola.length) { const u = cola.pop()!; for (const c of candPant.get(u.pantalla)!) { if (!c.mueve || !posible(u, c)) continue; const r = aplicar(datos, u, c.a).estado; if (!r.dlg && !r.vars.fin_porcion && !vistas.has(r.pantalla)) { vistas.set(r.pantalla, r); cola.push(r); } } }
  return new Set(vistas.keys());
}
function canon(s: Estado): Estado { if (s.dlg) return s; const hk = hechosK(s); for (const p of cierre(s, hk)) { if (p === s.pantalla) return s; if (cierre(en(s, p), hk).includes(s.pantalla)) return en(s, p); } return s; }
// c) acciones ávidas
/** Los comandos ya no pueden cambiar nada, ni ahora ni nunca (las variables no se borran). */
const agotada = (u: Estado, l: Cmd[]): boolean => l.every((c) => {
  if (!('si' in c)) return inerteC(c);
  const ts = terminos(c.si), puesta = (f: string) => f.startsWith('v:') && !!u.vars[f.slice(2)];
  return (ts.some((t) => t.neg && puesta(t.f)) || agotada(u, c.entonces)) && (ts.every((t) => !t.neg && puesta(t.f)) || agotada(u, c.sino ?? []));
});
/** Diálogo que solo suma: si todas sus salidas dejan el mundo igual salvo una, esa es la que se toma; con más de una hay una decisión y no es ávido. */
function salidaUnica(raiz: Estado, hk: string): Estado | null {
  const vistos = new Set([reducida(raiz)]), cola = [raiz], fuera = new Map<string, Estado>();
  while (cola.length) { const u = cola.pop()!; for (const a of acciones(datos, u)) { const r = aplicar(datos, u, a).estado; if (!r.dlg) { const k = hechosK(r); if (k !== hk) fuera.set(k, r); continue; } const k = reducida(r); if (!vistos.has(k)) { vistos.add(k); cola.push(r); } } }
  return fuera.size === 1 ? [...fuera.values()][0] : null;
}
function avida(u: Estado, x: Cand, hk: string): Estado | null {
  if (!x.apta || !posible(u, x) || !x.rivales.every((d) => agotada(u, d.l))) return null;
  let t = aplicarV(u, x.a).estado; if (t.dlg) { const f = salidaUnica(t, hk); if (!f) return null; t = f; }
  if (t.dlg || t.pantalla !== u.pantalla || t.vars.fin_porcion || hechosK(t) === hk) return null;
  const nuevos = [...t.inv.filter((o) => !u.inv.includes(o)).map((o) => 'o:' + o), ...Object.keys(t.vars).filter((v) => !u.vars[v] && importan.has(v)).map((v) => 'v:' + v)];
  return nuevos.every((f) => soloDe(negados, f, x.dueno)) ? t : null;
}
let nAvidas = 0;
function satura(s: Estado): Estado {
  if (s.dlg || s.vars.fin_porcion) return s;
  for (let cambia = true, vueltas = 0; cambia;) {
    if (++vueltas > 500) throw new Error('acciones ávidas en bucle: ' + reducida(s));
    cambia = false; const hk = hechosK(s), C = cierre(s, hk);
    let k = hk; for (const p of C) for (const c of p === C[0] ? [...candPant.get(p)!, ...candObj] : candPant.get(p)!) { const r = avida(en(s, p), c, k); if (r) { s = en(r, s.pantalla); k = hechosK(s); cambia = true; nAvidas++; } }
  }
  return s;
}
const cacheNormal = new Map<string, Estado>(); const pasivas = new Set<string>();
const normal = (s0: Estado) => { let s = s0; if (pasivas.size && Object.keys(s.vars).some((v) => pasivas.has(v))) { s = { ...s, vars: { ...s.vars } }; for (const v of pasivas) delete s.vars[v]; } const k = huella(reducida(s)); let r = cacheNormal.get(k); if (!r) { r = canon(satura(s)); if (cacheNormal.size > 300_000) cacheNormal.clear(); cacheNormal.set(k, r); } return r; };
const s0 = estadoInicial(datos); entrarInicial(datos, s0);
const ids = new Map<string, number>(); const est: Estado[] = []; const fin: number[] = []; const predL: number[][] = [];
const alta = (s: Estado) => { const k = huella(reducida(s)); let i = ids.get(k); if (i === undefined) { i = est.length; ids.set(k, i); est.push(s); predL.push([]); if (s.vars.fin_porcion) fin.push(i); } return i; };
// Variables «pasivas» de la etapa: no se leen (para algo que cambie el juego) en nada que la etapa alcance (pantallas y diálogos a los que se
// llega desde su inicio; objetos, todos). No cambian lo que se puede hacer, así que se quitan de las semillas para explorar
// una sola vez cada combinación útil, y se vuelven a poner en las llegadas que se guardan para la etapa siguiente.
let pasivasCombos: Record<string, boolean>[] = [{}];
if (INICIO_ETAPA) {
  const usadasV = new Set<string>(), pv = new Set<string>(), dv = new Set<string>(), colaP = [INICIO_ETAPA];
  const varsDe = (c?: string) => (c ? c.split('&').map((t) => t.trim().replace(/^!/, '')).filter((t) => !t.startsWith('tiene:')) : []);
  const lee = (c?: string) => { for (const v of varsDe(c)) usadasV.add(v); };
  const recorre = (l: Cmd[]): void => { for (const c of l) { if ('si' in c) { if (!inerte(c.entonces) || !inerte(c.sino ?? [])) lee(c.si); recorre(c.entonces); recorre(c.sino ?? []); } else if ('ir' in c && !pv.has(c.ir)) { pv.add(c.ir); colaP.push(c.ir); } else if ('dialogo' in c && !dv.has(c.dialogo)) { dv.add(c.dialogo); for (const ops of Object.values(datos.dialogos[c.dialogo].nodos)) for (const o of ops) { lee(o.si); recorre(o.hacer); } } } };
  pv.add(INICIO_ETAPA);
  while (colaP.length) { const p = datos.pantallas[colaP.pop()!]; recorre(p.alEntrar ?? []); for (const q of p.puntos) { if (![q.mirar, q.usar ?? [], ...Object.values(q.con ?? {})].every(inerte)) lee(q.si); recorre(q.mirar); recorre(q.usar ?? []); for (const l of Object.values(q.con ?? {})) recorre(l); } for (const a of p.actores ?? []) lee(a.si); for (const d of p.decorado ?? []) lee(d.si); }
  for (const o of Object.values(datos.objetos)) { recorre(o.mirar); recorre(o.elio ?? []); for (const l of Object.values(o.con ?? {})) recorre(l); }
  const fl = llegadas(ETAPA - 1), partes = existsSync(fl) ? [fl] : readdirSync(dirname(fl)).filter((f) => f.startsWith(basename(fl) + '.')).map((f) => join(dirname(fl), f));
  // Formato de llegadas: lista de estados, o {estados, combos} (cada estado vale con cualquiera de las combinaciones de variables)
  const crudo = partes.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Estado[] | { estados: Estado[]; combos: Record<string, boolean>[] });
  const base = crudo.flatMap((c) => (Array.isArray(c) ? c : c.estados)), combosIn = crudo.flatMap((c) => (Array.isArray(c) ? [] : c.combos));
  for (const e of [...base.map((x) => x.vars), ...combosIn]) for (const v of Object.keys(e)) if (!usadasV.has(v) && v !== 'fin_porcion' && importan.has(v)) pasivas.add(v);
  const proy = new Map<string, Record<string, boolean>>(); for (const c of combosIn.length ? combosIn : [{}]) { const q: Record<string, boolean> = {}; for (const [v, b] of Object.entries(c)) if (b) q[v] = true; proy.set(JSON.stringify(Object.keys(q).sort()), q); }
  const semillas = base.flatMap((e) => [...proy.values()].map((q) => ({ ...e, vars: { ...e.vars, ...q } })));
  const combos = new Map<string, Record<string, boolean>>();
  const unicas = new Map<string, Estado>();
  for (const e of semillas) { const c: Record<string, boolean> = {}; for (const v of pasivas) if (e.vars[v]) { c[v] = true; delete e.vars[v]; } combos.set(JSON.stringify(Object.keys(c).sort()), c);
    delete e.vars.fin_porcion; e.pantalla = INICIO_ETAPA; entrarInicial(datos, e); const n = normal(e); unicas.set(huella(reducida(n)), n); }
  // PARTE=k/n: esta ejecución explora solo una de cada n semillas (para repartir la etapa entre varios procesos)
  if (process.env.SEMILLAS) { const U = [...unicas.values()], cl = new Map<string, number>(); for (const e of U) for (const k of [...e.inv.map((o) => 'o:' + o), ...Object.keys(e.vars).filter((v) => importan.has(v) && e.vars[v]).map((v) => 'v:' + v), ...Object.keys(e.usadas).filter((u) => !inertes.has(u)).map((u) => 'u:' + u)]) cl.set(k, (cl.get(k) ?? 0) + 1); console.error('SEMILLAS', U.length, [...cl].filter(([, n]) => n < U.length).map(([k, n]) => k + '=' + n).join(' ')); }
  [...unicas.values()].forEach((e, i) => { if (!PARTE || PARTE[0].includes(i % PARTE[1])) alta(e); });
  pasivasCombos = [...combos.values()];
  console.error(`etapa ${ETAPA}: ${semillas.length} llegadas, ${pasivas.size} variables pasivas (${[...pasivas].join(', ')}), ${pasivasCombos.length} combinaciones, ${est.length} semillas tras quitarlas`);
} else alta(normal(s0));
const sembrados = est.length; const LIMITE = 3_000_000; const sinVuelta = new Set<string>(); const pendientes: number[][] = []; let atascos = 0, nDlg = 0;
/** Recorre un diálogo abierto sin registrar sus estados: devuelve los estados del mundo a los que se puede salir. */
function salidasDialogo(raiz: Estado): Estado[] {
  const loc = new Map<string, number>(), nodos: Estado[] = [], suc: (number | Estado)[][] = [];
  const nodo = (t: Estado) => { const k = reducida(t); let i = loc.get(k); if (i === undefined) { i = nodos.length; loc.set(k, i); nodos.push(t); suc.push([]); } return i; };
  nodo(raiz);
  for (let i = 0; i < nodos.length; i++) { const u = nodos[i]; nDlg++; for (const a of acciones(datos, u)) { if (a.t === 'opcion' && inertes.has(`${u.dlg!.id}/${u.dlg!.nodo}/${a.i}`)) continue; const r = aplicar(datos, u, a).estado; if (r.dlg) { const j = nodo(r); if (j !== i) suc[i].push(j); } else suc[i].push(normal(r)); } }
  const sal: Set<number>[] = nodos.map(() => new Set<number>());
  for (let cambia = true; cambia;) { cambia = false; for (let i = 0; i < nodos.length; i++) for (const x of suc[i]) { const antes = sal[i].size; if (typeof x === 'number') for (const e of sal[x]) sal[i].add(e); else sal[i].add(alta(x)); if (sal[i].size !== antes) cambia = true; } }
  for (let i = 0; i < nodos.length; i++) { if (sal[i].size === 0) atascos++; else if (sal[i].size < sal[0].size) pendientes.push([...sal[i]]); }
  return [...sal[0]].map((i) => est[i]);
}
function expande(desde: number) { for (let i = desde; i < est.length; i++) {
  const s = est[i]; if (s.vars.fin_porcion) continue;
  const hk = hechosK(s), C = cierre(s, hk);
  for (const p of C) {
    const u = en(s, p), ku = reducida(u);
    for (const c of p === C[0] ? [...candPant.get(p)!, ...candObj] : candPant.get(p)!) {
      if (!posible(u, c)) continue;
      const r = aplicarV(u, c.a).estado; if (reducida(r) === ku) continue;
      for (const t of r.dlg ? salidasDialogo(r) : [normal(r)]) {
        const j = alta(t); if (j !== i) predL[j].push(i);
        if (!t.vars.fin_porcion) { const D = cierre(t); let L: Set<string> | null = null; for (const q of C) if (!D.includes(q) && !(L ??= cierreLibre(t)).has(q)) sinVuelta.add(`${q} deja de ser accesible tras ${JSON.stringify(c.a)} en ${p}`); }
      }
    }
  }
  if (process.env.TRAZA && i % 500 === 0) console.error(i, est.length, nAvidas, nDlg, Math.round(performance.now() / 1000) + 's');
  if (process.env.VOLCADO && est.length > Number(process.env.VOLCADO)) { const cu = new Map<string, number>(); for (const e of est) for (const k of [...e.inv.map((o) => 'o:' + o), ...Object.keys(e.vars).filter((v) => importan.has(v)).map((v) => 'v:' + v), ...Object.keys(e.usadas).filter((u) => !inertes.has(u)).map((u) => 'u:' + u), 'p:' + e.pantalla]) cu.set(k, (cu.get(k) ?? 0) + 1); console.error([...cu].filter(([, n]) => n > est.length * 0.02 && n < est.length * 0.98).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + Math.round((100 * n) / est.length)).join(';')); process.exit(1); }
  if (process.env.CORTE && i >= Number(process.env.CORTE)) break;
  if (est.length > LIMITE) { err.push('espacio de estados demasiado grande'); break; }
} }
expande(0); const nReducido = est.length;
// Contraste con el juego sin reducir: paseos al azar que arrancan tras tramos distintos de la solución. Cada muestra real se
// normaliza; si no cae en un estado ya explorado, se añade y se explora también, así que la comprobación final las cubre todas.
const datosReales = CORTE_ETAPA ? cargaDatos().datos : datos; let pasoInicio = 0, pasoCorte = solucion.length;
{ let s = estadoInicial(datosReales); entrarInicial(datosReales, s); let n = 0; for (const a of solucion as Accion[]) { s = aplicar(datosReales, s, a).estado; n++; if (INICIO_ETAPA && !pasoInicio && s.pantalla === INICIO_ETAPA) pasoInicio = n; if (CORTE_ETAPA && s.pantalla === CORTE_ETAPA) { pasoCorte = n; break; } } }
let paseos = 0, fuera = 0; const muestras: number[] = [];
{ let sem = 12345; const rnd = () => { sem = (sem + 0x6d2b79f5) >>> 0; let t = sem; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const N = Number(process.env.PASEOS ?? 400), L = Number(process.env.PASOS ?? 100);
  for (; paseos < N; paseos++) {
    let s = estadoInicial(datos); entrarInicial(datos, s);
    const hasta = pasoInicio + Math.floor((paseos * (pasoCorte - pasoInicio)) / N);
    for (const a of (solucion as Accion[]).slice(0, hasta)) s = aplicar(datosReales, s, a).estado;
    for (let i = 1; i <= L && !s.vars.fin_porcion; i++) {
      const ac = acciones(datos, s); if (!ac.length) break;
      let r = s; for (let k = 0; k < 8; k++) { r = aplicar(datos, s, ac[Math.floor(rnd() * ac.length)]).estado; if (reducida(r) !== reducida(s)) break; }
      s = r;
      if (i % 20 === 0 && !s.dlg && !s.vars.fin_porcion) { const n = normal(s); if (!ids.has(huella(reducida(n)))) fuera++; muestras.push(alta(n)); }
    }
  }
  expande(nReducido); }
if (atascos) err.push(`${atascos} estados de diálogo sin ninguna salida`);
for (const m of [...sinVuelta].slice(0, 5)) err.push('zona sin vuelta (invalida la reducción): ' + m);
const llega = new Uint8Array(est.length); const cola: number[] = [...fin]; fin.forEach((i) => (llega[i] = 1));
const finales = fin.length;
while (cola.length) { const i = cola.pop()!; for (const j of predL[i]) if (!llega[j]) { llega[j] = 1; cola.push(j); } }
let nMuertos = 0, ejemplo = ''; for (let i = 0; i < est.length; i++) if (!llega[i]) { nMuertos++; if (!ejemplo) ejemplo = reducida(est[i]); }
for (const p of pendientes) if (!p.some((i) => llega[i])) nMuertos++;
const muertos = { length: nMuertos };
if (finales === 0) err.push('ningún estado alcanza el final');
if (nMuertos) err.push(`${nMuertos} estados sin salida, por ejemplo: ${ejemplo}`);
const sinSalida = muestras.filter((i) => !llega[i]).length;
if (sinSalida) err.push(`contraste: ${sinSalida} muestras reales caen en estados sin salida`);

// 3. jugador automático
let s = estadoInicial(datos); entrarInicial(datos, s); let pasos = 0;
for (const a of solucion as Accion[]) { if (s.vars.fin_porcion) break; const r = aplicar(datos, s, a); if (clave(r.estado) === clave(s) && !r.eventos.length) err.push(`solución: el paso ${pasos} no hace nada: ${JSON.stringify(a)}`); s = r.estado; pasos++; }
if (!s.vars.fin_porcion) err.push('el jugador automático no llega al final con la solución escrita');

if (CORTE_ETAPA) { const vistos = new Set<string>(); const estados = fin.map((i) => est[i]).filter((e) => { const k = clave(e); if (vistos.has(k)) return false; vistos.add(k); return true; }); writeFileSync(llegadas(ETAPA) + (PARTE ? '.' + PARTE[0].join('-') : ''), JSON.stringify({ estados, combos: pasivasCombos })); console.log(`etapa ${ETAPA}: ${fin.length} estados de llegada a ${CORTE_ETAPA} guardados`); }
if (INICIO_ETAPA) console.log(`etapa ${ETAPA}: ${sembrados} estados de partida en ${INICIO_ETAPA}`);
console.log(`pantallas: ${Object.keys(datos.pantallas).length} · objetos: ${Object.keys(datos.objetos).length} · textos: ${Object.keys(textos.es).length} por idioma`);
console.log(`estados (espacio reducido): ${nReducido} · acciones ávidas aplicadas: ${nAvidas} · estados finales: ${finales} · estados sin salida: ${muertos.length}`);
console.log(`contraste al azar sin reducir: ${paseos} paseos, ${muestras.length} muestras; ${fuera} no estaban en el espacio reducido y se exploraron aparte (${est.length - nReducido} estados más); ${sinSalida} sin salida`);
console.log(`jugador automático: ${pasos} pasos, ${s.vars.fin_porcion ? 'llega al final' : 'NO llega al final'}`);
if (err.length) { console.error('ERRORES:\n - ' + [...new Set(err)].join('\n - ')); process.exit(1); }
console.log('verificación correcta');
