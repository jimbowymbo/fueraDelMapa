// Biblioteca de dibujo indexado: todo se pinta con índices de la paleta maestra.
import { R } from './paleta';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export type Tono = (x: number, y: number) => number | null; // 0..1 o null (no pintar)
export class Lienzo {
  d: Uint8Array;
  constructor(public w: number, public h: number, fondo = 0) { this.d = new Uint8Array(w * h).fill(fondo); }
  set(x: number, y: number, c: number) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
  get(x: number, y: number) { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
  /** Pinta un tono 0..1 de una rampa con tramado ordenado. */
  tono(x: number, y: number, rampa: string | number, t: number) {
    const b = typeof rampa === 'string' ? R[rampa] : rampa;
    const v = Math.max(0, Math.min(7, t * 7)); const i = Math.floor(v);
    const sube = v - i > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    this.set(x, y, b + Math.min(7, i + (sube ? 1 : 0)));
  }
  zona(x0: number, y0: number, x1: number, y1: number, rampa: string | number, f: Tono) {
    for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) { const t = f(x, y); if (t !== null) this.tono(x, y, rampa, t); }
  }
  rect(x: number, y: number, w: number, h: number, c: number) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  /** Rectángulo con degradado vertical (t0 arriba, t1 abajo). */
  deg(x: number, y: number, w: number, h: number, rampa: string, t0: number, t1: number) {
    this.zona(x, y, x + w - 1, y + h - 1, rampa, (_x, yy) => t0 + (t1 - t0) * ((yy - y) / Math.max(1, h - 1)));
  }
  /** Degradado horizontal. */
  degH(x: number, y: number, w: number, h: number, rampa: string, t0: number, t1: number) {
    this.zona(x, y, x + w - 1, y + h - 1, rampa, (xx) => t0 + (t1 - t0) * ((xx - x) / Math.max(1, w - 1)));
  }
  /** Elipse sombreada como volumen con luz arriba a la izquierda. */
  bola(cx: number, cy: number, rx: number, ry: number, rampa: string, base = 0.55, contraste = 0.4) {
    this.zona(cx - rx, cy - ry, cx + rx, cy + ry, rampa, (x, y) => {
      const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1) return null;
      return base - contraste * (u * 0.6 + v * 0.8);
    });
  }
  elipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) { const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v <= 1) this.set(x, y, c); }
  }
  dentro(p: number[][], x: number, y: number) {
    let d = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, yi] = p[i], [xj, yj] = p[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
    }
    return d;
  }
  /** Polígono con tono por función o constante. */
  poli(p: number[][], rampa: string, f: Tono | number) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    this.zona(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), rampa, (x, y) => (this.dentro(p, x + 0.5, y + 0.5) ? (typeof f === 'number' ? f : f(x, y)) : null));
  }
  poliC(p: number[][], c: number) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) if (this.dentro(p, x + 0.5, y + 0.5)) this.set(x, y, c);
  }
  linea(x0: number, y0: number, x1: number, y1: number, c: number, grosor = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n); for (let a = 0; a < grosor; a++) for (let b = 0; b < grosor; b++) this.set(x + a, y + b, c); }
  }
  /** Motas de textura: aclara u oscurece píxeles ya pintados dentro de su rampa. */
  motas(x: number, y: number, w: number, h: number, densidad: number, semilla: number, delta = 1) {
    const r = azar(semilla);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (r() > densidad) continue; const c = this.get(i, j); if (c < 8 || c >= 224) continue;
      const b = c & ~7, k = Math.max(0, Math.min(7, (c & 7) + (r() < 0.5 ? -delta : delta))); this.set(i, j, b + k);
    }
  }
  /** Oscurece (n<0) o aclara (n>0) una región dentro de la rampa de cada píxel. */
  luz(x: number, y: number, w: number, h: number, n: number, dentro?: (x: number, y: number) => boolean) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (dentro && !dentro(i, j)) continue; const c = this.get(i, j); if (c < 8 || c >= 224) continue;
      this.set(i, j, (c & ~7) + Math.max(0, Math.min(7, (c & 7) + n)));
    }
  }
  pegar(o: Lienzo, dx: number, dy: number, espejo = false) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const c = o.d[y * o.w + (espejo ? o.w - 1 - x : x)]; if (c) this.set(dx + x, dy + y, c); }
  }
  contorno(c: number) {
    const s = this.d.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (s[y * this.w + x]) continue;
      const v = (a: number, b: number) => a >= 0 && b >= 0 && a < this.w && b < this.h && s[b * this.w + a] !== 0;
      if (v(x - 1, y) || v(x + 1, y) || v(x, y - 1) || v(x, y + 1)) this.d[y * this.w + x] = c;
    }
  }
}
