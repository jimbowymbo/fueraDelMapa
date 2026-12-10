// Qué se mueve dentro de una zona animada del fondo (agua, cosas que cuelgan, banderas, llamas, hierba, lava).
// Sin máscara, la zona deforma todo su rectángulo y arrastra lo que haya dentro (la punta de una lanza delante de un pendón,
// las rocas de un río). Con «m» en el efecto (public/datos/efectos.json) solo se mueve el material:
//   m.s  semillas [x, y] (unidades lógicas) sobre el material: crece desde ellas por los píxeles de color parecido (OKLab)
//        y unidos entre sí, sin salir del rectángulo. Las líneas negras del dibujo hacen de frontera.
//   m.c  colores [r, g, b] del material: todo píxel de la zona parecido a ellos es material, esté unido o no (fuego)
//   m.t  tolerancia de color (distancia OKLab a alguno de los colores de las semillas; 0,07 por defecto)
//   m.h  huecos encerrados en el material de menos de h píxeles (en 1280x800) se rellenan (pliegues, brillos); 0 = no
//   m.n  trozos de material sueltos de menos de n píxeles (en 1280x800) se descartan (brillos en piedras); 0 = no
//   m.p  polígonos [[x, y], ...] que se añaden al material; m.q polígonos que nunca se mueven (lógicas)
// Sin semillas ni m.p, el material es todo el rectángulo menos m.q.
// El shader (render.ts, FRAG_F) solo desplaza un píxel si él y el píxel del que lee son material: lo demás queda quieto.
import { okLab } from './render';

export interface MascaraZona { s?: [number, number][]; c?: number[][]; t?: number; n?: number; h?: number; p?: [number, number][][]; q?: [number, number][][] }
const K = 4, PW = 1280, PH = 800;

function dentro(pol: [number, number][], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
  return c;
}

/** Escribe en mov (PW x PH, 255 = se puede mover) el material de una zona. img: índices del fondo; pal: sus colores (índice 1 = pal[0]). */
export function mascaraZona(mov: Uint8Array, img: { w: number; h: number; d: Uint8Array }, pal: number[][], rect: [number, number, number, number], m: MascaraZona) {
  const x0 = Math.max(0, Math.floor(rect[0] * K)), y0 = Math.max(0, Math.floor(rect[1] * K)), x1 = Math.min(PW, Math.ceil((rect[0] + rect[2]) * K)), y1 = Math.min(PH, Math.ceil((rect[1] + rect[3]) * K));
  const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return;
  const fx = img.w / PW, fy = img.h / PH, idx = (x: number, y: number) => img.d[Math.floor((y0 + y) * fy) * img.w + Math.floor((x0 + x) * fx)];
  const mat = new Uint8Array(w * h);
  if (m.s?.length || m.c?.length) {
    const lab = pal.map((c) => okLab(c[0], c[1], c[2])), tol = (m.t ?? 0.07) ** 2;
    const semillas = (m.s ?? []).map(([sx, sy]) => [Math.round(sx * K) - x0, Math.round(sy * K) - y0]).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h);
    const cols = [...new Set(semillas.map(([x, y]) => idx(x, y)))].filter((i) => i > 0).map((i) => lab[i - 1]);
    for (const c of m.c ?? []) cols.push(okLab(c[0], c[1], c[2]));
    const ok = new Map<number, boolean>(), parecido = (i: number) => { let r = ok.get(i); if (r === undefined) { const c = lab[i - 1]; r = !!c && cols.some((s) => (c[0] - s[0]) ** 2 + (c[1] - s[1]) ** 2 + (c[2] - s[2]) ** 2 <= tol); ok.set(i, r); } return r; };
    const pila: number[] = [];
    if (m.c?.length) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (parecido(idx(x, y))) semillas.push([x, y]);
    for (const [x, y] of semillas) { const k = y * w + x; if (!mat[k] && parecido(idx(x, y))) { mat[k] = 1; pila.push(k); } }
    while (pila.length) { const k = pila.pop()!, x = k % w, y = (k - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (!mat[n] && parecido(idx(nx, ny))) { mat[n] = 1; pila.push(n); } } }
    if (m.n) { // trozos sueltos pequeños: brillos de piedras o de maderas del mismo color que el material
      const visto = new Uint8Array(w * h);
      for (let k0 = 0; k0 < w * h; k0++) { if (!mat[k0] || visto[k0]) continue;
        const comp = [k0]; visto[k0] = 1;
        for (let c = 0; c < comp.length; c++) { const k = comp[c], x = k % w, y = (k - x) / w;
          for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (mat[n] && !visto[n]) { visto[n] = 1; comp.push(n); } } }
        if (comp.length < m.n) for (const k of comp) mat[k] = 0; }
    }
    const hueco = m.h ?? 200;
    if (hueco > 0) { // huecos pequeños encerrados por material: pliegues, brillos y rayas del dibujo
      const visto = new Uint8Array(w * h);
      for (let k0 = 0; k0 < w * h; k0++) { if (mat[k0] || visto[k0]) continue;
        const comp = [k0]; visto[k0] = 1; let borde = false;
        for (let c = 0; c < comp.length; c++) { const k = comp[c], x = k % w, y = (k - x) / w; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) borde = true;
          for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) { if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (!mat[n] && !visto[n]) { visto[n] = 1; comp.push(n); } } }
        if (!borde && comp.length < hueco) for (const k of comp) mat[k] = 2; }
    }
  } else if (!m.p?.length) mat.fill(1);
  if (m.p || m.q) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const lx = (x0 + x + 0.5) / K, ly = (y0 + y + 0.5) / K, k = y * w + x;
    if (m.p?.some((p) => dentro(p, lx, ly))) mat[k] = 1;
    if (m.q?.some((p) => dentro(p, lx, ly))) mat[k] = 0; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mov[(y0 + y) * PW + x0 + x] = mat[y * w + x] ? 255 : 0;
}
