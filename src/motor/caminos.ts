// Búsqueda de caminos sobre la máscara de zonas transitables (archivo de arte, valor > 0 = pisable).
import type { Imagen } from './png';
import { K } from './render';
import { dentro } from '../logica/geometria';
const C = 4; // tamaño de celda de la rejilla de búsqueda
export class Caminos {
  private cw: number; private ch: number;
  /** Personajes quietos: elipses (pies en x,y) que no se pueden atravesar. Solo cuentan en camino(). */
  obstaculos: { id?: string; x: number; y: number; rx: number; ry: number }[] = []; private conObst = false;
  /** Suelo que aparece durante la partida (Pantalla.suelos que se cumplen): polígonos en unidades lógicas que se suman a la máscara. */
  suelos: [number, number][][] = [];
  constructor(private m: Imagen) { this.cw = Math.floor(m.w / K / C); this.ch = Math.floor(m.h / K / C); }
  private enObst(x: number, y: number) { return this.obstaculos.some((o) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 < 1); }
  pisable(x: number, y: number) {
    if (this.conObst && this.enObst(x, y)) return false;
    if (this.suelos.some((s) => dentro(s, x, y))) return true;
    x = Math.round(x * K); y = Math.round(y * K); return x >= 0 && y >= 0 && x < this.m.w && y < this.m.h && this.m.d[y * this.m.w + x] > 0;
  }
  cercano(x: number, y: number): [number, number] {
    if (this.pisable(x, y)) return [x, y];
    for (let r = 1; r < 200; r++) for (let a = 0; a < 32; a++) { const px = x + Math.cos((a * Math.PI) / 16) * r, py = y + Math.sin((a * Math.PI) / 16) * r; if (this.pisable(px, py)) return [Math.round(px), Math.round(py)]; }
    return [x, y];
  }
  /** Revisión de una ruta (recorrido automático): tramos fuera del suelo pisable y personajes atravesados, muestreando cada medio píxel. */
  revisa(desde: [number, number], ruta: [number, number][]) {
    const fuera: [number, number][] = [], choques: { id?: string; x: number; y: number }[] = []; let px = desde[0], py = desde[1], salida = this.enObst(px, py);
    for (const [qx, qy] of ruta) {
      const n = Math.max(1, Math.ceil(Math.hypot(qx - px, qy - py) * 2));
      for (let i = 1; i <= n; i++) {
        const x = px + ((qx - px) * i) / n, y = py + ((qy - py) * i) / n;
        if (!this.pisable(x, y) && !this.pisable(x + 1, y) && !this.pisable(x - 1, y) && !this.pisable(x, y + 1) && !this.pisable(x, y - 1) && (!fuera.length || Math.hypot(fuera[fuera.length - 1][0] - x, fuera[fuera.length - 1][1] - y) > 6)) fuera.push([Math.round(x), Math.round(y)]);
        for (const o of this.obstaculos) if (((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 < 0.8 && !(salida && ((desde[0] - o.x) / o.rx) ** 2 + ((desde[1] - o.y) / o.ry) ** 2 < 1) && !choques.some((c) => c.id === o.id)) choques.push({ id: o.id, x: Math.round(x), y: Math.round(y) });
      }
      px = qx; py = qy;
    }
    return { fuera, choques, vacia: !ruta.length, iniPisa: this.pisable(desde[0], desde[1]) };
  }
  private celda(cx: number, cy: number) { return cx >= 0 && cy >= 0 && cx < this.cw && cy < this.ch && this.pisable(cx * C + C / 2, cy * C + C / 2); }
  private visible(a: [number, number], b: [number, number]) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 0; i <= n; i++) if (!this.pisable(a[0] + ((b[0] - a[0]) * i) / Math.max(1, n), a[1] + ((b[1] - a[1]) * i) / Math.max(1, n))) return false; return true; }
  /** Camino que rodea a los personajes; si salir o llegar cae encima de uno, o no hay paso, se ignoran. */
  camino(desde: [number, number], hasta: [number, number]): [number, number][] {
    const b = this.cercano(hasta[0], hasta[1]);
    if (this.obstaculos.length && !this.enObst(desde[0], desde[1]) && !this.enObst(b[0], b[1])) {
      this.conObst = true; try { const r = this.ruta(desde, hasta); if (r.length) return r; } finally { this.conObst = false; }
    }
    return this.ruta(desde, hasta);
  }
  private ruta(desde: [number, number], hasta: [number, number]): [number, number][] {
    const a = this.cercano(desde[0], desde[1]), b = this.cercano(hasta[0], hasta[1]);
    if (this.visible(a, b)) return [b];
    const cel = (p: [number, number]): [number, number] => { const c: [number, number] = [Math.floor(p[0] / C), Math.floor(p[1] / C)]; if (this.celda(c[0], c[1])) return c; for (let r = 1; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (this.celda(c[0] + dx, c[1] + dy)) return [c[0] + dx, c[1] + dy]; return c; };
    const ia = cel(a), ib = cel(b), id = (c: [number, number]) => c[1] * this.cw + c[0];
    const previo = new Int32Array(this.cw * this.ch).fill(-1), cola = [id(ia)]; previo[id(ia)] = id(ia);
    for (let q = 0; q < cola.length; q++) {
      const i = cola[q]; if (i === id(ib)) break; const cx = i % this.cw, cy = Math.floor(i / this.cw);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const nx = cx + dx, ny = cy + dy, j = ny * this.cw + nx; if (this.celda(nx, ny) && previo[j] < 0 && (dx === 0 || dy === 0 || (this.celda(cx + dx, cy) && this.celda(cx, cy + dy))) && this.visible([cx * C + C / 2, cy * C + C / 2], [nx * C + C / 2, ny * C + C / 2])) { /* el paso entre centros tampoco puede pisar una franja fina de mueble */ previo[j] = i; cola.push(j); } }
    }
    if (previo[id(ib)] < 0) return [];
    let pts: [number, number][] = [b];
    for (let i = id(ib); i !== id(ia); i = previo[i]) pts.push([(i % this.cw) * C + C / 2, Math.floor(i / this.cw) * C + C / 2]);
    pts.push(a); pts.reverse();
    // suavizado: se saltan los puntos intermedios con línea de visión directa
    const r: [number, number][] = []; let k = 0;
    while (k < pts.length - 1) { let j = pts.length - 1; while (j > k + 1 && !this.visible(pts[k], pts[j])) j--; r.push(pts[j]); k = j; }
    return r;
  }
}
