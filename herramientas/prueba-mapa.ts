// Mapa del cuaderno: comprueba los datos (cada pantalla en una hoja, con nota en es/en y enlace a cada salida que cambia de hoja)
// y el viaje rápido a lo largo de solucion.json: llega a cada pantalla visitada a la que se puede volver andando sin cambiar nada,
// y cada viaje deja la partida idéntica salvo la pantalla. Uso: npm run test:mapa
import { readFileSync } from 'node:fs';
import { aplicar, entrarInicial, estadoInicial, puntosVisibles } from '../src/logica/logica';
import { viajes, haceViaje } from '../src/logica/viaje';
import type { Accion, Cmd, Estado } from '../src/logica/tipos';
import { cargaDatos } from './carga-datos';
const { datos, solucion } = cargaDatos();
const mapa = JSON.parse(readFileSync('public/datos/mapa.json', 'utf8')) as { orden: string[]; hojas: { id: string; pantallas: Record<string, number[]>; enlaces: Record<string, number[]> }[] };
const tx = { es: JSON.parse(readFileSync('public/datos/textos/es.json', 'utf8')), en: JSON.parse(readFileSync('public/datos/textos/en.json', 'utf8')) } as Record<string, Record<string, string>>;
const err: string[] = [];
const hojaDe = new Map<string, string>();
for (const h of mapa.hojas) { for (const p of Object.keys(h.pantallas)) { if (hojaDe.has(p)) err.push(`${p} está en dos hojas`); hojaDe.set(p, h.id); } for (const t of Object.values(tx)) if (!t['mapa.hoja.' + h.id]) err.push(`falta mapa.hoja.${h.id}`); }
for (const p of Object.keys(datos.pantallas)) { if (!hojaDe.has(p)) err.push(`${p} no está en ninguna hoja`); if (!mapa.orden.includes(p)) err.push(`${p} sin viñeta`); for (const [i, t] of Object.entries(tx)) if (!t['mapa.nota.' + p]) err.push(`falta mapa.nota.${p} (${i})`); }
const irs = (c: Cmd[] | undefined, r: Set<string>) => { for (const x of c ?? []) { if ('ir' in x) r.add(x.ir); else if ('si' in x) { irs(x.entonces, r); irs(x.sino, r); } } return r; };
for (const p of Object.values(datos.pantallas)) for (const q of p.puntos) for (const b of irs(q.usar, new Set())) if (b !== p.id && hojaDe.get(b) !== hojaDe.get(p.id)) { const h = mapa.hojas.find((x) => x.id === hojaDe.get(p.id))!; if (!h.enlaces[`${p.id}>${b}`]) err.push(`hoja ${h.id}: falta el enlace ${p.id}>${b}`); }
// viaje a lo largo de la solución
const igual = (a: Estado, b: Estado) => JSON.stringify([Object.keys(a.vars).sort(), [...a.inv].sort(), Object.keys(a.usadas).sort()]) === JSON.stringify([Object.keys(b.vars).sort(), [...b.inv].sort(), Object.keys(b.usadas).sort()]);
const andando = (s0: Estado) => { const vistos = new Set([s0.pantalla]), cola = [s0]; while (cola.length) { const u = cola.shift()!; for (const p of puntosVisibles(datos, u)) { if (!p.usar) continue; const r = aplicar(datos, u, { t: 'punto', id: p.id, modo: 'usar' }); if (!r.estado.dlg && r.estado.pantalla !== u.pantalla && igual(s0, r.estado) && !r.eventos.some((e) => e.t === 'muerte') && !vistos.has(r.estado.pantalla)) { vistos.add(r.estado.pantalla); cola.push(r.estado); } } } return vistos; };
let s = estadoInicial(datos); entrarInicial(datos, s); const vis = new Set([s.pantalla]); let n = 0, viajesHechos = 0;
(solucion as Accion[]).forEach((a, i) => {
  s = aplicar(datos, s, a).estado; vis.add(s.pantalla); if (s.dlg) return;
  const v = viajes(datos, s); n++;
  for (const p of andando(s)) if (p !== s.pantalla && vis.has(p) && !v.has(p)) err.push(`paso ${i} (${s.pantalla}): se puede volver andando a ${p} y el mapa no lo ofrece`);
  for (const [p, vj] of v) { const h = haceViaje(datos, s, vj); viajesHechos++; if (h.estado.pantalla !== p || !igual(s, h.estado) || h.estado.dlg) err.push(`paso ${i}: el viaje a ${p} cambia la partida`); }
});
console.log(`mapa: ${mapa.hojas.length} hojas, ${hojaDe.size} pantallas; ${n} estados de la solución, ${viajesHechos} viajes comprobados`);
if (err.length) { console.error(err.slice(0, 40).join('\n')); process.exit(1); }
