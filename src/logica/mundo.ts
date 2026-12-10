// «El mundo reacciona»: capa de datos aparte (public/datos/mundo.json) que se mezcla con el juego al cargarlo.
//  - reacciones: los PNJ (y algunos sitios) comentan lo que Elio ha hecho, decidido o sufrido en otras pantallas. Solo dicen
//    frases y marcan una variable r_<id> para no repetirse: no cambian puzles, objetos ni solución.
//  - epilogo: tras el final elegido, Elio vuelve a Nadaquever. Las pantallas del pueblo cambian sus acciones mientras
//    `epilogo` esté puesto y hablar con Orsolo cierra el juego (fin «epilogo» → créditos).
// Las muertes se recuerdan con la variable muerte_<pantalla> (ver aplicar en logica.ts) y las reacciones pueden leerla.
import type { Cmd, Datos, Dialogo, Punto } from './tipos';

export interface Reaccion {
  /** Sin el prefijo r_: la variable que se marca es r_<id>. */ id: string;
  /** «pantalla/punto», «pantalla» (al entrar) u «obj/<objeto>» (al mirarlo en la bolsa). */ en: string;
  /** Lista del punto a la que se antepone: por defecto `usar` si existe, si no `mirar`. */ modo?: 'usar' | 'mirar';
  si?: string;
  /** [quién, clave de texto]. */ dice: [string, string][];
}
export interface Mundo {
  reacciones: Reaccion[];
  epilogo?: {
    /** Comandos que se añaden tras cada `fin` con nombre (los finales de la Mesa). */ tras: Cmd[];
    /** Entradas nuevas: pantalla → {desde → posición}. */ entradas?: Record<string, Record<string, { x: number; y: number; dir: 'abajo' | 'arriba' | 'izq' | 'der' }>>;
    /** Con `epilogo` puesto, estas acciones sustituyen a las de siempre. */ cambia: { en: string; modo?: 'usar' | 'mirar'; hacer: Cmd[] }[];
  };
  dialogos?: Record<string, Dialogo>;
  /** Textos propios (mundo.*, epi.*, cartel.epilogo.*, pista.epilogo), que se suman a los de textos/es.json y en.json al cargar. */
  textos?: Record<string, Record<string, string>>;
}

const tieneObjeto = (c?: string) => !!c && /(^|&|!)\s*tiene:/.test(c);
function destino(d: Datos, en: string, modo?: 'usar' | 'mirar'): { get: () => Cmd[]; set: (l: Cmd[]) => void; donde: string } {
  const [a, b] = en.split('/');
  if (a === 'obj') { const o = d.objetos[b]; if (!o) throw new Error(`mundo.json: objeto desconocido ${b}`); return { get: () => o.mirar, set: (l) => (o.mirar = l), donde: en }; }
  const p = d.pantallas[a]; if (!p) throw new Error(`mundo.json: pantalla desconocida ${a}`);
  if (!b) return { get: () => p.alEntrar ?? [], set: (l) => (p.alEntrar = l), donde: en };
  const q: Punto | undefined = p.puntos.find((x) => x.id === b); if (!q) throw new Error(`mundo.json: punto desconocido ${en}`);
  if (tieneObjeto(q.si)) throw new Error(`mundo.json: ${en} depende de un objeto; una reacción ahí retrasaría que el objeto se gaste`);
  const m = modo ?? (q.usar ? 'usar' : 'mirar');
  return { get: () => (m === 'usar' ? q.usar ?? [] : q.mirar), set: (l) => { if (m === 'usar') q.usar = l; else q.mirar = l; }, donde: `${en}:${m}` };
}

/** Mezcla mundo.json en los datos y en los textos (los modifica). Se llama una vez al cargar, en el juego y en las herramientas. */
export function mezclaMundo(d: Datos, m: Mundo, textos?: Record<string, Record<string, string>>): Datos {
  if (textos) for (const [id, t] of Object.entries(m.textos ?? {})) for (const [k, v] of Object.entries(t)) { if (k in (textos[id] ?? {})) throw new Error(`mundo.json: el texto ${k} ya existe en ${id}.json`); (textos[id] ??= {})[k] = v; }
  for (const [id, dl] of Object.entries(m.dialogos ?? {})) { if (d.dialogos[id]) throw new Error(`mundo.json: el diálogo ${id} ya existe`); d.dialogos[id] = dl; }
  // Reacciones: por destino, en el orden del archivo; cada vez que se actúa solo suena la primera que toque.
  const grupos = new Map<string, { t: ReturnType<typeof destino>; rs: Reaccion[]; entrar: boolean }>();
  for (const r of m.reacciones) {
    if (tieneObjeto(r.si)) throw new Error(`mundo.json: la reacción ${r.id} pregunta por un objeto (usar solo variables)`);
    const t = destino(d, r.en, r.modo); let g = grupos.get(t.donde);
    if (!g) grupos.set(t.donde, (g = { t, rs: [], entrar: !r.en.includes('/') }));
    g.rs.push(r);
  }
  for (const { t, rs, entrar } of grupos.values()) {
    let cadena: Cmd[] = [];
    for (const r of [...rs].reverse()) {
      const v = 'r_' + r.id;
      cadena = [{ si: [r.si, '!' + v].filter(Boolean).join('&'), entonces: [...r.dice.map(([quien, decir]) => ({ decir, quien })), { set: v }], ...(cadena.length ? { sino: cadena } : {}) }];
    }
    t.set(entrar ? [...t.get(), ...cadena] : [...cadena, ...t.get()]); // al entrar, después de los carteles y frases de llegada
  }
  const e = m.epilogo; if (!e) return d;
  // Tras el final con nombre, el epílogo.
  const tras = (l: Cmd[]): Cmd[] => l.flatMap((c) => ('fin' in c && typeof c.fin === 'string' && c.fin !== 'epilogo' ? [c, ...e.tras] : 'si' in c ? [{ ...c, entonces: tras(c.entonces), ...(c.sino ? { sino: tras(c.sino) } : {}) }] : [c]));
  for (const dl of Object.values(d.dialogos)) for (const ops of Object.values(dl.nodos)) for (const o of ops) o.hacer = tras(o.hacer);
  for (const [pid, ents] of Object.entries(e.entradas ?? {})) Object.assign(d.pantallas[pid].entradas, ents);
  for (const c of e.cambia) { const t = destino(d, c.en, c.modo), antes = t.get(); t.set([{ si: 'epilogo', entonces: c.hacer, ...(antes.length ? { sino: antes } : {}) }]); }
  return d;
}
