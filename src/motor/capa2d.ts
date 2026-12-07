// Capa de interfaz: un búfer de índices de 640x400 (las coordenadas que recibe son lógicas, de 320x200) donde se copian glifos, iconos y cursores cargados de archivo.
// Se sube como una textura más y pasa por el mismo shader de paleta: no hay texto HTML sobre el juego.
import type { Imagen } from './png';
import { PW, PH, K } from './render';
export interface Fuente { img: Imagen; celda: { w: number; h: number; cols: number }; glifos: Record<string, { i: number; w: number }> }
export class Capa2D {
  img: Imagen = { w: PW, h: PH, d: new Uint8Array(PW * PH) };
  constructor(public fuente: Fuente, private negro: number) {}
  limpia() { this.img.d.fill(0); }
  private px(X: number, Y: number, c: number) { if (X >= 0 && Y >= 0 && X < PW && Y < PH) this.img.d[Y * PW + X] = c; }
  /** Rectángulo en píxeles reales. */
  private rpx(X: number, Y: number, W: number, H: number, c: number) { const x0 = Math.max(0, X), x1 = Math.min(PW, X + W); if (x1 > x0) for (let j = Math.max(0, Y); j < Math.min(PH, Y + H); j++) this.img.d.fill(c, j * PW + x0, j * PW + x1); }
  rect(x: number, y: number, w: number, h: number, c: number) { this.rpx(Math.round(x * K), Math.round(y * K), Math.round(w * K), Math.round(h * K), c); }
  marco(x: number, y: number, w: number, h: number, c: number) { const X = Math.round(x * K), Y = Math.round(y * K), W = Math.round(w * K), H = Math.round(h * K); this.rpx(X, Y, W, K, c); this.rpx(X, Y + H - K, W, K, c); this.rpx(X, Y, K, H, c); this.rpx(X + W - K, Y, K, H, c); }
  copia(o: Imagen, sx: number, sy: number, w: number, h: number, dx: number, dy: number) {
    const SX = Math.round(sx * K), SY = Math.round(sy * K), DX = Math.round(dx * K), DY = Math.round(dy * K);
    for (let j = 0; j < h * K; j++) for (let i = 0; i < w * K; i++) { const c = o.d[(SY + j) * o.w + SX + i]; if (c) this.px(DX + i, DY + j, c); }
  }
  ancho(t: string, esc = 1) { let a = 0; for (const ch of t) a += ((this.fuente.glifos[ch] ?? this.fuente.glifos['?']).w + 1) * esc; return a - esc; }
  private glifos(t: string, x: number, y: number, c: number, esc: number) {
    const f = this.fuente;
    for (const ch of t) {
      const g = f.glifos[ch] ?? f.glifos['?'], gx = (g.i % f.celda.cols) * f.celda.w, gy = Math.floor(g.i / f.celda.cols) * f.celda.h;
      const X = Math.round(x * K), Y = Math.round(y * K);
      for (let j = 0; j < f.celda.h * K; j++) for (let i = 0; i < g.w * K; i++) if (f.img.d[(gy * K + j) * f.img.w + gx * K + i]) this.rpx(X + i * esc, Y + j * esc, esc, esc, c);
      x += (g.w + 1) * esc;
    }
  }
  /** Texto con contorno negro para que se lea sobre cualquier fondo. */
  texto(t: string, x: number, y: number, c: number, esc = 1, contorno = true) {
    if (contorno) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) this.glifos(t, x + (a * esc) / K, y + (b * esc) / K, this.negro, esc);
    this.glifos(t, x, y, c, esc);
  }
  centrado(t: string, cx: number, y: number, c: number, esc = 1) { this.texto(t, Math.round(cx - this.ancho(t, esc) / 2), y, c, esc); }
  parte(t: string, max: number): string[] {
    const r: string[] = []; let l = '';
    for (const p of t.split(' ')) { const n = l ? l + ' ' + p : p; if (this.ancho(n) > max && l) { r.push(l); l = p; } else l = n; }
    if (l) r.push(l); return r;
  }
}
