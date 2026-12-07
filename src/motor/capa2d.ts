// Capa de interfaz: un búfer de índices de 320x200 donde se copian glifos, iconos y cursores cargados de archivo.
// Se sube como una textura más y pasa por el mismo shader de paleta: no hay texto HTML sobre el juego.
import type { Imagen } from './png';
import { ANCHO, ALTO } from './render';
export interface Fuente { img: Imagen; celda: { w: number; h: number; cols: number }; glifos: Record<string, { i: number; w: number }> }
export class Capa2D {
  img: Imagen = { w: ANCHO, h: ALTO, d: new Uint8Array(ANCHO * ALTO) };
  constructor(public fuente: Fuente, private negro: number) {}
  limpia() { this.img.d.fill(0); }
  pon(x: number, y: number, c: number) { if (x >= 0 && y >= 0 && x < ANCHO && y < ALTO) this.img.d[y * ANCHO + x] = c; }
  rect(x: number, y: number, w: number, h: number, c: number) { for (let j = Math.max(0, y); j < Math.min(ALTO, y + h); j++) this.img.d.fill(c, j * ANCHO + Math.max(0, x), j * ANCHO + Math.min(ANCHO, x + w)); }
  marco(x: number, y: number, w: number, h: number, c: number) { this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c); this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c); }
  copia(o: Imagen, sx: number, sy: number, w: number, h: number, dx: number, dy: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = o.d[(sy + j) * o.w + sx + i]; if (c) this.pon(dx + i, dy + j, c); }
  }
  ancho(t: string, esc = 1) { let a = 0; for (const ch of t) a += ((this.fuente.glifos[ch] ?? this.fuente.glifos['?']).w + 1) * esc; return a - esc; }
  private glifos(t: string, x: number, y: number, c: number, esc: number) {
    const f = this.fuente;
    for (const ch of t) {
      const g = f.glifos[ch] ?? f.glifos['?'], gx = (g.i % f.celda.cols) * f.celda.w, gy = Math.floor(g.i / f.celda.cols) * f.celda.h;
      for (let j = 0; j < f.celda.h; j++) for (let i = 0; i < g.w; i++) if (f.img.d[(gy + j) * f.img.w + gx + i]) for (let a = 0; a < esc; a++) for (let b = 0; b < esc; b++) this.pon(x + i * esc + a, y + j * esc + b, c);
      x += (g.w + 1) * esc;
    }
  }
  /** Texto con contorno negro para que se lea sobre cualquier fondo. */
  texto(t: string, x: number, y: number, c: number, esc = 1, contorno = true) {
    if (contorno) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) this.glifos(t, x + a * esc, y + b * esc, this.negro, esc);
    this.glifos(t, x, y, c, esc);
  }
  centrado(t: string, cx: number, y: number, c: number, esc = 1) { this.texto(t, Math.round(cx - this.ancho(t, esc) / 2), y, c, esc); }
  parte(t: string, max: number): string[] {
    const r: string[] = []; let l = '';
    for (const p of t.split(' ')) { const n = l ? l + ' ' + p : p; if (this.ancho(n) > max && l) { r.push(l); l = p; } else l = n; }
    if (l) r.push(l); return r;
  }
}
