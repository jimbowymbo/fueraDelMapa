// Capa de interfaz: un búfer de índices de 640x400 (las coordenadas que recibe son lógicas, de 320x200) donde se copian glifos, iconos y cursores cargados de archivo.
// Se sube como una textura más y pasa por el mismo shader de paleta: no hay texto HTML sobre el juego.
import type { Imagen } from './png';
import { PW, PH, K } from './render';
export interface Fuente { img: Imagen; celda: { w: number; h: number; cols: number }; glifos: Record<string, { i: number; w: number }> }
export class Capa2D {
  img: Imagen = { w: PW, h: PH, d: new Uint8Array(PW * PH) };
  constructor(public fuente: Fuente, private negro: number) {}
  /** Desplazamiento en píxeles reales que se suma a todo lo que se dibuja (para apartar la interfaz de los bordes recortados). */
  dx = 0; dy = 0;
  limpia() { this.img.d.fill(0); this.dx = this.dy = 0; }
  private px(X: number, Y: number, c: number) { X += this.dx; Y += this.dy; if (X >= 0 && Y >= 0 && X < PW && Y < PH) this.img.d[Y * PW + X] = c; }
  /** Rectángulo en píxeles reales. */
  private rpx(X: number, Y: number, W: number, H: number, c: number) { X += this.dx; Y += this.dy; const x0 = Math.max(0, X), x1 = Math.min(PW, X + W); if (x1 > x0) for (let j = Math.max(0, Y); j < Math.min(PH, Y + H); j++) this.img.d.fill(c, j * PW + x0, j * PW + x1); }
  rect(x: number, y: number, w: number, h: number, c: number) { this.rpx(Math.round(x * K), Math.round(y * K), Math.round(w * K), Math.round(h * K), c); }
  /** Punto de «tam» píxeles reales en una posición lógica. */
  punto(x: number, y: number, tam: number, c: number) { this.rpx(Math.round(x * K), Math.round(y * K), tam, tam, c); }
  /** Disco tramado (humo): radio lógico; «hueco» 2 = ajedrezado, 4 = uno de cada cuatro. */
  disco(x: number, y: number, r: number, c: number, hueco: number) { const X = Math.round(x * K), Y = Math.round(y * K), R = Math.round(r * K); for (let j = -R; j <= R; j += 2) for (let i = -R; i <= R; i += 2) if (i * i + j * j <= R * R && (((i + R) / 2 + ((j + R) / 2) * (hueco === 4 ? 2 : 1)) % hueco === 0)) this.rpx(X + i, Y + j, 2, 2, c); }
  marco(x: number, y: number, w: number, h: number, c: number) { const X = Math.round(x * K), Y = Math.round(y * K), W = Math.round(w * K), H = Math.round(h * K); this.rpx(X, Y, W, K, c); this.rpx(X, Y + H - K, W, K, c); this.rpx(X, Y, K, H, c); this.rpx(X + W - K, Y, K, H, c); }
  copia(o: Imagen, sx: number, sy: number, w: number, h: number, dx: number, dy: number) {
    const SX = Math.round(sx * K), SY = Math.round(sy * K), DX = Math.round(dx * K), DY = Math.round(dy * K);
    for (let j = 0; j < h * K; j++) for (let i = 0; i < w * K; i++) { const c = o.d[(SY + j) * o.w + SX + i]; if (c) this.px(DX + i, DY + j, c); }
  }
  /** Rectángulo de bordes redondeados (radio r lógico) tramado a medias en píxeles reales: se ve como una caja translúcida sin salir de la paleta. */
  trama(x: number, y: number, w: number, h: number, r: number, c: number) {
    const X = Math.round(x * K), Y = Math.round(y * K), W = Math.round(w * K), H = Math.round(h * K), R = Math.round(r * K);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if ((i + j + X + Y) & 1) continue; const dx = Math.max(R - i, i - (W - 1 - R), 0), dy = Math.max(R - j, j - (H - 1 - R), 0);
      if (dx * dx + dy * dy <= R * R) this.px(X + i, Y + j, c);
    }
  }
  /** Contorno de una pieza: sus píxeles opacos en un solo color, desplazados hasta g píxeles reales alrededor (se pinta antes que la pieza). */
  silueta(o: Imagen, sx: number, sy: number, w: number, h: number, dx: number, dy: number, c: number, g: number) {
    const SX = Math.round(sx * K), SY = Math.round(sy * K), DX = Math.round(dx * K), DY = Math.round(dy * K);
    for (let j = 0; j < h * K; j++) for (let i = 0; i < w * K; i++) if (o.d[(SY + j) * o.w + SX + i]) for (let b = -g; b <= g; b++) for (let a = -g; a <= g; a++) if (a * a + b * b <= g * g + 1) this.px(DX + i + a, DY + j + b, c);
  }
  /** Texto con letra de imprenta (la del logo, cargada como FontFace «Titulo»): se rasteriza en un lienzo y se copia en un color de paleta. */
  private lienzo: OffscreenCanvas | null = null;
  private ttfCache = new Map<string, { W: number; H: number; m: Uint8Array }>();
  ttf(t: string, cx: number, y: number, c: number, px: number, borde = 0) {
    // El texto se rasteriza una sola vez (era cada fotograma: reasignaba el lienzo y leía píxeles 60 veces por segundo, castigando la memoria del móvil).
    const key = `${px}|${borde ? 1 : 0}|${t}`; let r = this.ttfCache.get(key);
    if (!r) {
      const cv = (this.lienzo ??= new OffscreenCanvas(8, 8)); let g = cv.getContext('2d', { willReadFrequently: true })!;
      g.font = `${px}px Titulo`; const W = Math.min(PW, Math.ceil(g.measureText(t).width) + 12), H = Math.ceil(px * 1.3) + 8; cv.width = W; cv.height = H;
      g = cv.getContext('2d', { willReadFrequently: true })!; g.font = `${px}px Titulo`; g.textBaseline = 'top'; g.lineJoin = 'round';
      if (borde) { g.strokeStyle = '#f00'; g.lineWidth = 7; g.strokeText(t, 6, 4); } g.fillStyle = '#0f0'; g.fillText(t, 6, 4);
      const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); // 0 nada, 1 relleno, 2 borde
      for (let k = 0; k < W * H; k++) if (d[k * 4 + 3] >= 110) m[k] = d[k * 4 + 1] > d[k * 4] ? 1 : 2;
      if (this.ttfCache.size > 200) this.ttfCache.clear();
      this.ttfCache.set(key, (r = { W, H, m }));
    }
    const { W, H, m } = r, X0 = Math.round(cx * K - W / 2), Y0 = Math.round(y * K);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = m[j * W + i]; if (v) this.px(X0 + i, Y0 + j, v === 1 ? c : borde); }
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
  centrado(t: string, cx: number, y: number, c: number, esc = 1, contorno = true) { this.texto(t, Math.round(cx - this.ancho(t, esc) / 2), y, c, esc, contorno); }
  parte(t: string, max: number): string[] {
    const r: string[] = []; let l = '';
    for (const p of t.split(' ')) { const n = l ? l + ' ' + p : p; if (this.ancho(n) > max && l) { r.push(l); l = p; } else l = n; }
    if (l) r.push(l); return r;
  }
}
