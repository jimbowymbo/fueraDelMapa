// Animación de actores: elige el fotograma (paso sincronizado con el suelo, parpadeo, bocas, gestos de una sola vez)
// y lleva las deformaciones que el sprite aplica en su shader: respiración, inercia al arrancar y frenar, y asentamiento.
export type Anim = { fila: number; col?: number; n: number; fps?: number; una?: boolean; clave?: number; ciclo?: number; parpadeo?: boolean; bocas?: number; gesto?: number };
export interface EstadoAnim { fase: number; vel: number; inc: number; vInc: number; est: number; vEst: number; resp: number; ritmo: number; parp: number; tParp: number; semilla: number; quieto: number; previo: string }

export function nuevoEstado(): EstadoAnim {
  const s = Math.random();
  return { fase: 0.25, vel: 0, inc: 0, vInc: 0, est: 1, vEst: 0, resp: s * 6.28, ritmo: 1.55 + s * 0.6, parp: -1, tParp: 1 + s * 3, semilla: Math.floor(s * 1000), quieto: 0, previo: '' };
}
const azar = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const PARPADEO = [1, 2, 2, 1];

/** Fotograma (columna relativa) de la animación `an` para un actor cuyo reloj de animación es `t`. */
export function fotograma(s: EstadoAnim, an: Anim, nombre: string, t: number, dt: number, hablando: boolean): number {
  s.previo = nombre;
  if (an.ciclo) return Math.floor((((s.fase % 1) + 1) % 1) * an.n) % an.n;
  if (an.una) return Math.min(an.n - 1, Math.floor(t * (an.fps ?? 12)));
  if (hablando && an.n > 1) {
    // sílabas: cada golpe (unas 5,5 por segundo) elige una boca; de vez en cuando calla un instante y cambia de postura
    const bocas = an.bocas ?? an.n, golpe = Math.floor(t * 5.5) + s.semilla * 7, frase = Math.floor(t / 2.2) + s.semilla;
    let b = azar(golpe) < 0.28 ? 0 : 1 + Math.floor(azar(golpe + 0.5) * (bocas - 1));
    if (b === s.parp - 100) b = b > 0 ? 0 : 1; // no repite la misma boca dos golpes seguidos
    if (Math.floor((t - dt) * 5.5) !== Math.floor(t * 5.5)) { s.parp = 100 + b; }
    const posturas = Math.floor(an.n / bocas); return Math.min(an.n - 1, b + bocas * (posturas > 1 && azar(frase) > 0.55 ? 1 : 0));
  }
  // de vez en cuando, un gesto: la postura ladeada durante un momento
  if (an.gesto !== undefined && !hablando) { const cada = 9 + azar(s.semilla) * 9; if ((t + s.semilla) % cada > cada - 1.4) return an.gesto; }
  if (an.parpadeo) {
    s.tParp -= dt;
    if (s.tParp <= 0) { const k = Math.floor(-s.tParp * 18); if (k < PARPADEO.length) return PARPADEO[k]; s.tParp = azar(t + s.semilla) < 0.2 ? 0.25 : 2.2 + azar(t * 3 + s.semilla) * 3.5; }
    return 0;
  }
  return Math.floor(t * (an.fps ?? (hablando ? 6 : 8))) % an.n;
}

/** Muelles y respiración. `acel` es el cambio de velocidad (fracción de la de crucero por segundo) en el sentido de la marcha. */
export function deforma(s: EstadoAnim, dt: number, acel: number, lateral: boolean, andando: boolean, respira: number): [number, number, number] {
  const objetivo = lateral ? Math.max(-0.05, Math.min(0.05, -0.011 * acel)) : 0;
  // en pasos de como mucho 1/120 s: con fotogramas lentos (móvil cargado, navegador sin GPU) el muelle explotaba y la figura desaparecía
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (let k = 0; k < n; k++) {
    s.vInc += (-190 * (s.inc - objetivo) - 15 * s.vInc) * h; s.inc = Math.max(-0.08, Math.min(0.08, s.inc + s.vInc * h));
    s.vEst += (-260 * (s.est - 1) - 17 * s.vEst) * h; s.est = Math.max(0.9, Math.min(1.1, s.est + s.vEst * h));
  }
  s.resp += dt * s.ritmo * (andando ? 0 : 1);
  void respira; return [s.inc, s.est, 0]; // sin respiración: a Jimbo le parecía que los personajes se estiraban y encogían
}
