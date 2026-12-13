// Comprueba que, en cada paso de la solución, se puede volver andando a las pantallas ya visitadas
// (salvo las que un cambio de acto deja atrás a propósito). Uso: npx tsx herramientas/prueba-vuelta.ts
import { aplicar, entrarInicial, estadoInicial, puntosVisibles } from '../src/logica/logica';
import type { Accion, Estado } from '../src/logica/tipos';
import { cargaDatos } from './carga-datos';
const { datos, solucion } = cargaDatos();
let s: Estado = estadoInicial(datos); entrarInicial(datos, s);
const alcanzables = (s0: Estado) => {
  const vistos = new Set([s0.pantalla]); const cola = [s0];
  while (cola.length) { const u = cola.shift()!;
    for (const p of puntosVisibles(datos, u)) { const r0 = aplicar(datos, u, { t: 'punto', id: p.id, modo: 'usar' }).estado;
      // una charla que salta sola al entrar (alEntrar) no impide seguir andando cuando acaba
      const r = r0.dlg && r0.pantalla !== u.pantalla && !p.usar?.some((c) => 'dialogo' in c) ? { ...r0, dlg: null } as Estado : r0;
      if (!r.dlg && r.pantalla !== u.pantalla && !vistos.has(r.pantalla)) { vistos.add(r.pantalla); cola.push(r); } } }
  return vistos;
};
const malas: string[] = []; const visitadas: string[] = [s.pantalla]; const perdidas = new Map<string, number>();
(solucion as Accion[]).forEach((a, i) => {
  const antes = s.vars; s = aplicar(datos, s, a).estado; const cambioActo = Object.keys(s.vars).some((v) => /^acto\d/.test(v) && !antes[v]); if (!visitadas.includes(s.pantalla)) visitadas.push(s.pantalla);
  if (s.dlg || s.vars.fin_porcion) return; // tras el final viene el epílogo en Nadaquever (mundo.json): ya no se vuelve a ningún sitio
  const al = alcanzables(s);
  for (const v of visitadas) if (!al.has(v) && !perdidas.has(v)) { perdidas.set(v, i); if (!cambioActo) malas.push(`paso ${i} (${s.pantalla}): ya no se vuelve a ${v}`); }
});
console.log(`${perdidas.size} pantallas quedan atrás; ${perdidas.size - malas.length} por cambio de acto, ${malas.length} sin vuelta por error`);
if (malas.length) { console.error(malas.join('\n')); process.exit(1); }
