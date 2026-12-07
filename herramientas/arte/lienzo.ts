// Biblioteca de dibujo indexado: todo se pinta con índices de la paleta maestra.
import { R } from './paleta';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Ruido de valor suave 0..1 y su versión fractal, para texturas orgánicas. */
export function ruido(x: number, y: number, semilla = 0) {
  const h = (i: number, j: number) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(semilla + 1, 974634777); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(x: number, y: number, semilla = 0, oct = 4) { let v = 0, a = 0.5, t = 0; for (let i = 0; i < oct; i++) { v += a * ruido(x, y, semilla + i * 17); t += a; x *= 2; y *= 2; a *= 0.5; } return v / t; }
export type Tono = (x: number, y: number) => number | null; // 0..1 o null (no pintar)
/** Factor de detalle: las coordenadas de dibujo son lógicas (320x200) y el búfer real mide K veces más. */
export const K = 2;
export class Lienzo {
  d: Uint8Array; pw: number; ph: number;
  constructor(public w: number, public h: number, fondo = 0) { this.pw = Math.round(w * K); this.ph = Math.round(h * K); this.d = new Uint8Array(this.pw * this.ph).fill(fondo); }
  /** Píxel real. */
  px(X: number, Y: number, c: number) { if (X >= 0 && Y >= 0 && X < this.pw && Y < this.ph) this.d[Y * this.pw + X] = c; }
  gpx(X: number, Y: number) { return X >= 0 && Y >= 0 && X < this.pw && Y < this.ph ? this.d[Y * this.pw + X] : 0; }
  /** Píxel lógico (bloque de KxK). */
  set(x: number, y: number, c: number) { const X = Math.floor(x) * K, Y = Math.floor(y) * K; for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) this.px(X + a, Y + b, c); }
  get(x: number, y: number) { return this.gpx(Math.floor(x) * K, Math.floor(y) * K); }
  private tpx(X: number, Y: number, rampa: string | number, t: number) {
    const b = typeof rampa === 'string' ? R[rampa] : rampa;
    const v = Math.max(0, Math.min(7, t * 7)); const i = Math.floor(v);
    const sube = v - i > (BAYER[(Y & 3) * 4 + (X & 3)] + 0.5) / 16;
    this.px(X, Y, b + Math.min(7, i + (sube ? 1 : 0)));
  }
  /** Pinta un tono 0..1 de una rampa con tramado ordenado. */
  tono(x: number, y: number, rampa: string | number, t: number) { const X = Math.floor(x) * K, Y = Math.floor(y) * K; for (let b = 0; b < K; b++) for (let a = 0; a < K; a++) this.tpx(X + a, Y + b, rampa, t); }
  zona(x0: number, y0: number, x1: number, y1: number, rampa: string | number, f: Tono) {
    for (let Y = Math.floor(y0) * K; Y < (Math.floor(y1) + 1) * K; Y++) for (let X = Math.floor(x0) * K; X < (Math.floor(x1) + 1) * K; X++) { const t = f(X / K, Y / K); if (t !== null) this.tpx(X, Y, rampa, t); }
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
    for (let Y = Math.ceil((cy - ry) * K); Y <= (cy + ry) * K; Y++) for (let X = Math.ceil((cx - rx) * K); X <= (cx + rx) * K; X++) { const u = (X / K - cx) / rx, v = (Y / K - cy) / ry; if (u * u + v * v <= 1) this.px(X, Y, c); }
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
    this.zona(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), rampa, (x, y) => (this.dentro(p, x + 0.5 / K, y + 0.5 / K) ? (typeof f === 'number' ? f : f(x, y)) : null));
  }
  poliC(p: number[][], c: number) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    for (let Y = Math.floor(Math.min(...ys)) * K; Y <= Math.max(...ys) * K; Y++) for (let X = Math.floor(Math.min(...xs)) * K; X <= Math.max(...xs) * K; X++) if (this.dentro(p, (X + 0.5) / K, (Y + 0.5) / K)) this.px(X, Y, c);
  }
  linea(x0: number, y0: number, x1: number, y1: number, c: number, grosor = 1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1 / K) * K, g = Math.round(grosor * K);
    for (let i = 0; i <= n; i++) { const X = Math.round((x0 + ((x1 - x0) * i) / n) * K), Y = Math.round((y0 + ((y1 - y0) * i) / n) * K); for (let a = 0; a < g; a++) for (let b = 0; b < g; b++) this.px(X + a, Y + b, c); }
  }
  /** Línea fina de un píxel real. */
  fina(x0: number, y0: number, x1: number, y1: number, c: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1 / K) * K;
    for (let i = 0; i <= n; i++) this.px(Math.round((x0 + ((x1 - x0) * i) / n) * K), Math.round((y0 + ((y1 - y0) * i) / n) * K), c);
  }
  /** Motas de textura: aclara u oscurece píxeles ya pintados dentro de su rampa. */
  motas(x: number, y: number, w: number, h: number, densidad: number, semilla: number, delta = 1) {
    const r = azar(semilla);
    for (let j = Math.floor(y * K); j < (y + h) * K; j++) for (let i = Math.floor(x * K); i < (x + w) * K; i++) {
      if (r() > densidad) continue; const c = this.gpx(i, j); if (c < 8 || c >= 224) continue;
      const b = c & ~7, k = Math.max(0, Math.min(7, (c & 7) + (r() < 0.5 ? -delta : delta))); this.px(i, j, b + k);
    }
  }
  /** Oscurece (n<0) o aclara (n>0) una región dentro de la rampa de cada píxel. */
  luz(x: number, y: number, w: number, h: number, n: number, dentro?: (x: number, y: number) => boolean) {
    for (let j = Math.floor(y * K); j < (y + h) * K; j++) for (let i = Math.floor(x * K); i < (x + w) * K; i++) {
      if (dentro && !dentro(i / K, j / K)) continue; const c = this.gpx(i, j); if (c < 8 || c >= 224) continue;
      this.px(i, j, (c & ~7) + Math.max(0, Math.min(7, (c & 7) + n)));
    }
  }
  /** Sombreado suave con tramado: f devuelve cuántos niveles de rampa sube (+) o baja (-) cada píxel, con decimales. */
  matiz(x: number, y: number, w: number, h: number, f: (x: number, y: number) => number) {
    for (let j = Math.max(0, Math.floor(y * K)); j < Math.min(this.ph, (y + h) * K); j++) for (let i = Math.max(0, Math.floor(x * K)); i < Math.min(this.pw, (x + w) * K); i++) {
      const c = this.d[j * this.pw + i]; if (c < 8 || c >= 224) continue; const v = f(i / K, j / K); if (!v) continue;
      const n = Math.floor(v + (BAYER[(j & 3) * 4 + (i & 3)] + 0.5) / 16);
      if (n) this.d[j * this.pw + i] = (c & ~7) + Math.max(0, Math.min(7, (c & 7) + n));
    }
  }
  /** Cápsula (segmento grueso) sombreada como cilindro con luz arriba a la izquierda. */
  capsula(x0: number, y0: number, x1: number, y1: number, r: number, rampa: string, t = 0.55, contraste = 0.3) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6;
    this.zona(Math.min(x0, x1) - r - 1, Math.min(y0, y1) - r - 1, Math.max(x0, x1) + r + 1, Math.max(y0, y1) + r + 1, rampa, (x, y) => {
      const q = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)), ex = x - (x0 + dx * q), ey = y - (y0 + dy * q);
      return ex * ex + ey * ey > r * r ? null : t - contraste * ((ex * 0.7 + ey * 0.5) / r);
    });
  }
  /** Deforma toda la imagen: inv devuelve, para cada punto de destino, de dónde se toma (coordenadas lógicas). */
  tuerce(inv: (x: number, y: number) => [number, number]) {
    const o = this.d.slice();
    for (let Y = 0; Y < this.ph; Y++) for (let X = 0; X < this.pw; X++) { const [sx, sy] = inv(X / K, Y / K); const SX = Math.max(0, Math.min(this.pw - 1, Math.round(sx * K))), SY = Math.max(0, Math.min(this.ph - 1, Math.round(sy * K))); this.d[Y * this.pw + X] = o[SY * this.pw + SX]; }
  }
  pegar(o: Lienzo, dx: number, dy: number, espejo = false) {
    const DX = Math.round(dx * K), DY = Math.round(dy * K);
    for (let y = 0; y < o.ph; y++) for (let x = 0; x < o.pw; x++) { const c = o.d[y * o.pw + (espejo ? o.pw - 1 - x : x)]; if (c) this.px(DX + x, DY + y, c); }
  }
  contorno(c: number) {
    const s = this.d.slice(), w = this.pw, h = this.ph;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (s[y * w + x]) continue;
      const v = (a: number, b: number) => a >= 0 && b >= 0 && a < w && b < h && s[b * w + a] !== 0;
      if (v(x - 1, y) || v(x + 1, y) || v(x, y - 1) || v(x, y + 1)) this.d[y * w + x] = c;
    }
  }
}
