// Vida en los escenarios: zonas del fondo que se mueven en el shader (agua, vaivén, llamas, banderas, luces que tiemblan)
// y partículas dibujadas en la capa de interfaz con colores de la paleta de la pantalla (polvo, chispas, humo, luciérnagas, hojas).
// Los datos están en public/datos/efectos.json: { pantalla: [efecto, ...] }.
import type { Capa2D } from './capa2d';
import { mascaraZona, type MascaraZona } from './mascara-efectos';
import type { Render, Sprite, Zona } from './render';
export type Efecto = { t: string; x?: number; y?: number; r?: number; rect?: [number, number, number, number]; n?: number; f?: number; v?: number; si?: string; m?: MascaraZona; /** ángulo fijo de una zona «gira» con v = 0 */ a?: number };
interface Particula { k: string; x: number; y: number; vx: number; vy: number; vida: number; edad: number; fase: number; c: number; e: Efecto }
const TIPO: Record<string, number> = { agua: 1, cuelga: 2, hierba: 3, llama: 3, bandera: 4, luz: 5, lava: 6, gira: 7 };
const R = Math.random;

export class Efectos {
  private ps: Particula[] = []; private emisores: Efecto[] = []; private col: Record<string, number> = {}; private t = 0; private fondo: Sprite | null = null; private zonas: Zona[] = [];
  monta(r: Render, fondo: Sprite, pal: number[][] | undefined, lista: Efecto[]) {
    this.ps = []; this.emisores = []; this.fondo = fondo; r.tablaLuz(pal); const zonas: Zona[] = [];
    const c = (R_: number, g: number, b: number) => (pal ? r.cercano(pal, R_, g, b) : 0);
    this.col = { polvo: c(255, 240, 205), chispa: c(255, 170, 60), chispa2: c(255, 232, 130), humo: c(165, 165, 170), humo2: c(120, 120, 128), luc: c(215, 255, 130), hoja: c(200, 150, 60), hoja2: c(150, 170, 70) };
    for (const e of lista) {
      const tp = TIPO[e.t];
      if (tp) { const rect: [number, number, number, number] = tp === 5 ? [e.x! - e.r!, e.y! - e.r! * 0.85, e.r! * 2, e.r! * 1.7] : e.rect!; zonas.push({ tipo: tp, rect, amp: e.f ?? (tp === 5 ? 0.8 : e.t === 'llama' ? 1.1 : 0.8), vel: e.v ?? (e.t === 'llama' ? 4.5 : 1), fase: e.t === 'gira' ? e.a ?? 0 : zonas.length * 1.7 }); continue; }
      if (e.t === 'chispas' || e.t === 'humo') { this.emisores.push(e); continue; }
      const [x, y, w, h] = e.rect!;
      for (let i = 0; i < (e.n ?? 10); i++) this.ps.push({ k: e.t, x: x + R() * w, y: y + R() * h, vx: (R() - 0.5) * 3, vy: e.t === 'hojas' ? 9 + R() * 8 : 0.6 + R() * 1.6, vida: Infinity, edad: 0, fase: R() * 6.28, c: e.t === 'hojas' && R() < 0.5 ? this.col.hoja2 : this.col[e.t === 'polvo' ? 'polvo' : e.t === 'hojas' ? 'hoja' : 'luc'], e });
    }
    this.zonas = zonas.slice(0, 8); fondo.zonas(this.zonas);
    // solo se mueve el material de cada zona (mascara-efectos.ts): ni las lanzas delante de un pendón ni las rocas de un río
    const conM = lista.filter((e) => e.m && e.rect && TIPO[e.t] && TIPO[e.t] !== 5);
    let mov: Uint8Array | null = null;
    if (conM.length && pal) { mov = new Uint8Array(1280 * 800).fill(255); for (const e of conM) mascaraZona(mov, fondo.img, pal, e.rect!, e.m!); }
    fondo.mascara(mov);
  }
  /** Cambia en el acto el ángulo de una zona «gira». */
  angulo(rect: [number, number, number, number], a: number) { const z = this.zonas.find((q) => q.tipo === 7 && q.rect[0] === rect[0] && q.rect[1] === rect[1]); if (z) { z.fase = a; this.fondo?.zonas(this.zonas); } }
  /** Golpe contra el suelo: nube de polvo que se abre a ras de suelo y cascotes que saltan (x, y = punto de impacto; an = ancho). */
  estallido(x: number, y: number, an: number, fuerza = 1) {
    for (let i = 0; i < 26 * fuerza; i++) { const lado = R() < 0.5 ? -1 : 1, v = 10 + R() * 34; this.ps.push({ k: 'nube', x: x + (R() - 0.5) * an, y: y - R() * 3, vx: lado * v, vy: -(3 + R() * 12), vida: 0.7 + R() * 0.9, edad: 0, fase: R() * 6.28, c: R() < 0.55 ? this.col.polvo : this.col.humo, e: { t: 'nube' } }); }
    for (let i = 0; i < 9 * fuerza; i++) this.ps.push({ k: 'cascote', x: x + (R() - 0.5) * an * 0.8, y: y - 2, vx: (R() - 0.5) * 70, vy: -(25 + R() * 45), vida: 0.9 + R() * 0.5, edad: 0, fase: y + R() * 3, c: R() < 0.5 ? this.col.humo2 : this.col.humo, e: { t: 'cascote' } });
  }
  /** Avanza y dibuja. Se llama con la capa recién limpiada, antes de la interfaz. */
  pinta(c: Capa2D, dt: number) {
    this.t += dt; this.fondo?.tiempo(this.t);
    for (const e of this.emisores) {
      if (e.t === 'chispas' && R() < dt * (e.n ?? 5)) this.ps.push({ k: 'chispa', x: e.x! + (R() - 0.5) * (e.r ?? 8), y: e.y!, vx: (R() - 0.5) * 8, vy: -(16 + R() * 22), vida: 0.7 + R() * 1.1, edad: 0, fase: R() * 6.28, c: R() < 0.4 ? this.col.chispa2 : this.col.chispa, e });
      if (e.t === 'humo' && R() < dt * (e.n ?? 1.6)) this.ps.push({ k: 'humo', x: e.x! + (R() - 0.5) * 2, y: e.y!, vx: 1.5 + R() * 2, vy: -(5 + R() * 3), vida: 3.5 + R() * 1.5, edad: 0, fase: R() * 6.28, c: R() < 0.5 ? this.col.humo : this.col.humo2, e });
    }
    for (const p of this.ps) {
      p.edad += dt;
      if (p.k === 'polvo') { const [x, y, w, h] = p.e.rect!; p.x += (p.vx + Math.sin(this.t * 0.7 + p.fase) * 1.5) * dt; p.y += p.vy * dt; if (p.y > y + h) p.y = y; if (p.x < x) p.x += w; if (p.x > x + w) p.x -= w; if (Math.sin(this.t * 1.3 + p.fase * 3) > -0.15) c.punto(p.x, p.y, p.fase > 4.7 ? 2 : 1, p.c); }
      else if (p.k === 'luciernagas') { const [x, y, w, h] = p.e.rect!; const px = x + w * (0.5 + 0.5 * Math.sin(this.t * 0.11 * (1 + p.fase * 0.1) + p.fase * 5)) + 5 * Math.sin(this.t * 0.9 + p.fase), py = y + h * (0.5 + 0.5 * Math.sin(this.t * 0.17 + p.fase * 3)) + 3 * Math.sin(this.t * 1.3 + p.fase * 2); if (Math.sin(this.t * 1.1 + p.fase * 4) > 0.1) c.punto(px, py, 2, p.c); }
      else if (p.k === 'hojas') { const [x, y, w, h] = p.e.rect!; p.y += p.vy * dt; p.x += (Math.sin(this.t * 1.8 + p.fase) * 9 + 4) * dt; if (p.y > y + h) { p.y = y; p.x = x + R() * w; } c.punto(p.x, p.y, 2, p.c); if (Math.sin(this.t * 4 + p.fase) > 0) c.punto(p.x + 0.5, p.y, 2, p.c); }
      else if (p.k === 'chispa') { p.x += (p.vx + Math.sin(p.edad * 9 + p.fase) * 6) * dt; p.y += p.vy * dt; p.vy *= 1 - 0.6 * dt; if (p.edad < p.vida * 0.75 || Math.sin(p.edad * 40) > 0) c.punto(p.x, p.y, p.edad < p.vida * 0.4 ? 2 : 1, p.c); }
      else if (p.k === 'nube') { p.vx *= 1 - 3.2 * dt; p.vy = p.vy * (1 - 2.5 * dt) - 2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.edad / p.vida; c.disco(p.x, p.y, 1.5 + k * 4.5, p.c, k > 0.6 ? 4 : k > 0.3 ? 3 : 2); }
      else if (p.k === 'cascote') { p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > p.fase && p.vy > 0) { p.y = p.fase; p.vy *= -0.3; p.vx *= 0.5; } c.punto(p.x, p.y, 1, p.c); }
      else if (p.k === 'humo') { p.x += p.vx * dt; p.y += p.vy * dt; const k = p.edad / p.vida; c.disco(p.x + Math.sin(p.edad * 1.3 + p.fase) * 1.2, p.y, 1.2 + k * 3.2, p.c, k > 0.55 ? 4 : 2); }
    }
    if (this.ps.length > 400) this.ps.splice(0, this.ps.length - 400);
    this.ps = this.ps.filter((p) => p.edad < p.vida);
  }
}
