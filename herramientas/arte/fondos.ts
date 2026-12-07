// Cada fondo es un programa determinista que produce una imagen indexada de 320x200,
// su máscara de zonas transitables y sus capas de oclusión.
import { Lienzo, azar, fbm, ruido } from './lienzo';
import { R } from './paleta';
const c = (r: string, i: number) => R[r] + i;
export interface Capa { id: string; lienzo: Lienzo; x: number; y: number; base: number }
export interface Escena { fondo: Lienzo; mascara: Lienzo; capas: Capa[] }
const W = 320, H = 200;

export function mascara(p: number[][], huecos: number[][] = []) {
  const m = new Lienzo(W, H); m.poliC(p, 1);
  for (const [x, y, w, h] of huecos) m.rect(x, y, w, h, 0);
  return m;
}
/** Dibuja en un lienzo aparte y lo pega al fondo: sirve a la vez de capa de oclusión. */
export function capa(f: Lienzo, id: string, x: number, y: number, w: number, h: number, base: number, dib: (l: Lienzo) => void): Capa {
  const l = new Lienzo(w, h); dib(l); f.pegar(l, x, y); return { id, lienzo: l, x, y, base };
}
export function cielo(l: Lienzo, yh: number, semilla: number, t0 = 0.45, t1 = 0.95, rampa = 'cielo', dia = true) {
  const sx = 40 + (semilla * 37) % 240, sy = yh * 0.3;
  l.zona(0, 0, W - 1, yh + 16, rampa, (x, y) => t0 + (t1 - t0) * Math.min(1, y / yh) + 0.08 * (fbm(x * 0.02, y * 0.05, semilla) - 0.5) + 0.1 * Math.exp(-(((x - sx) / 110) ** 2 + ((y - sy) / 60) ** 2)));
  if (!dia) return;
  // sol velado
  l.zona(sx - 12, sy - 12, sx + 12, sy + 12, 'hueso', (x, y) => { const d = Math.hypot(x - sx, y - sy); return d < 6.5 ? 1 - 0.02 * d : null; });
  // nubes con volumen: masa por ruido, base plana y vientre en sombra
  const r = azar(semilla);
  for (let i = 0; i < 6; i++) {
    const cx = r() * W, cy = 8 + r() * (yh * 0.55), rw = 22 + r() * 30, rh = 5 + r() * 6;
    l.zona(cx - rw, cy - rh * 1.6, cx + rw, cy + rh, 'hueso', (x, y) => {
      const u = (x - cx) / rw, v = (y - cy) / rh; if (Math.abs(u) > 1 || v > 0.7) return null;
      const masa = (1 - u * u) * (0.55 + 0.9 * fbm(x * 0.09, y * 0.12, semilla + i * 3)) - (v < 0 ? -v * 0.75 : v * 1.2);
      return masa < 0.42 ? null : 0.98 - 0.4 * Math.max(0, (v + 0.9) / 1.6) - 0.1 * fbm(x * 0.2, y * 0.2, i);
    });
  }
  // pájaros lejanos
  for (let i = 0; i < 4; i++) { const x = r() * W, y = 6 + r() * yh * 0.45; l.fina(x - 1.5, y - 0.5, x, y + 0.5, c('noche', 2)); l.fina(x, y + 0.5, x + 1.5, y - 0.5, c('noche', 2)); }
}
export function colinas(l: Lienzo, y: number, amp: number, rampa: string, semilla: number, t = 0.45) {
  const r = azar(semilla), f1 = 0.01 + r() * 0.02, f2 = 0.04 + r() * 0.03, p1 = r() * 6, p2 = r() * 6;
  const frondoso = rampa === 'bosque';
  const cima = (x: number) => y - amp * (0.5 + 0.35 * Math.sin(x * f1 + p1) + 0.15 * Math.sin(x * f2 + p2)) - (frondoso ? 2.2 * Math.abs(Math.sin(x * 0.45 + p1)) + 2 * fbm(x * 0.3, 0, semilla) : 1.5 * fbm(x * 0.1, 0, semilla));
  l.zona(0, y - amp * 1.25 - 5, W - 1, y + 2, rampa, (x, yy) => {
    const top = cima(x); if (yy < top) return null;
    const prof = (yy - top) / (amp + 2);
    return t + 0.2 - 0.3 * prof + (frondoso ? 0.28 * (fbm(x * 0.35, yy * 0.45, semilla + 5) - 0.5) : 0.14 * (fbm(x * 0.08, yy * 0.2, semilla + 5) - 0.5)) - 0.08 * Math.sin(x * f2);
  });
}
export function suelo(l: Lienzo, y0: number, rampa: string, semilla: number, t0 = 0.5, t1 = 0.7) {
  l.zona(0, y0, W - 1, H - 1, rampa, (x, y) => t0 + (t1 - t0) * ((y - y0) / (H - y0)) + 0.16 * (fbm(x * 0.05, y * 0.12, semilla) - 0.5) + 0.06 * (fbm(x * 0.4, y * 0.6, semilla + 3) - 0.5));
  l.motas(0, y0, W, H - y0, 0.06, semilla);
}
/** Camino de tierra: polígono con rodadas, piedrecillas y borde irregular. */
export function camino(l: Lienzo, p: number[][], semilla: number, t0 = 0.45, t1 = 0.75) {
  const ys = p.map((q) => q[1]), ya = Math.min(...ys), yb = Math.max(...ys);
  l.poli(p, 'arena', (x, y) => t0 + (t1 - t0) * ((y - ya) / (yb - ya)) + 0.14 * (fbm(x * 0.07, y * 0.2, semilla) - 0.5) - 0.07 * Math.max(0, Math.sin(x * 0.05 + y * 0.35)) ** 6);
  const r = azar(semilla);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = ya + r() * (yb - ya); if (!l.dentro(p, x, y)) continue; const s = 0.5 + r() * 1.1 * ((y - ya) / (yb - ya) + 0.4); l.bola(x, y, s * 1.3, s * 0.8, r() < 0.5 ? 'piedra' : 'tierra', 0.6, 0.3); }
}
export function hierbajos(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number, rampa = 'hierba') {
  const r = azar(semilla);
  for (let i = 0; i < (w * h) / 5; i++) {
    const px = x + r() * w, py = y + r() * h, prof = (py - y) / h, alto = 1 + r() * (1.5 + 2.5 * prof), inc = (r() - 0.5) * 2;
    l.fina(px, py, px + inc, py - alto, c(rampa, Math.min(7, Math.floor(2 + r() * 2 + prof * 2))));
    if (r() < 0.3) l.fina(px + 0.5, py, px + 0.5 + inc * 0.6, py - alto * 0.8, c(rampa, Math.min(7, 5 + Math.floor(r() * 2))));
    if (r() < 0.035) { const col = [c('hueso', 7), c('oro', 6), c('carmin', 5), c('magia', 5)][Math.floor(r() * 4)]; l.bola(px, py - alto, 0.8, 0.8, 'hueso', 0.9, 0.1); l.px(Math.round(px * 2), Math.round((py - alto) * 2), col); l.px(Math.round(px * 2) + 1, Math.round((py - alto) * 2), col); }
  }
}
export function arbol(l: Lienzo, x: number, y: number, r: number, rampa = 'bosque') {
  const az = azar(Math.round(x * 13 + y * 7 + r));
  l.luz(x - r * 1.3, y - 1.5, r * 2.6, 4, -1, (xx, yy) => ((xx - x - 2) / (r * 1.25)) ** 2 + ((yy - y - 0.5) / 2) ** 2 <= 1);
  l.zona(x - 4, y - r * 1.2, x + 4, y + 0.5, 'cuero', (xx, yy) => { const m = 1.6 + 1.8 * Math.max(0, (yy - y + 4) / 4) ** 2 + 0.3 * Math.sin(yy); return Math.abs(xx - x) > m ? null : 0.55 - 0.22 * ((xx - x) / m) + 0.1 * Math.sin(xx * 3 + yy * 0.7); });
  l.linea(x, y - r * 0.9, x - r * 0.5, y - r * 1.35, c('cuero', 2), 0.5); l.linea(x, y - r, x + r * 0.5, y - r * 1.4, c('cuero', 1), 0.5);
  const copas: number[][] = []; for (let i = 0; i < 16; i++) { const a = az() * Math.PI * 2, d = Math.sqrt(az()); copas.push([x + Math.cos(a) * d * r * 0.95, y - r * 1.55 + Math.sin(a) * d * r * 0.72, r * (0.3 + az() * 0.22)]); }
  copas.sort((p, q) => q[1] - p[1]);
  for (const [bx, by, br] of copas) { const alt = (y - r * 1.55 - by) / (r * 0.72); l.bola(bx, by, br, br * 0.85, rampa, 0.5 + 0.14 * alt - 0.1 * ((bx - x) / r), 0.34); }
  l.matiz(x - r * 1.3, y - r * 2.5, r * 2.6, r * 1.8, (xx, yy) => (l.get(xx, yy) >= R[rampa] && l.get(xx, yy) < R[rampa] + 8 ? 1.6 * (fbm(xx * 0.9, yy * 0.9, Math.round(x)) - 0.5) : 0));
}
/** Casa de entramado: muro revocado con vigas vistas, zócalo de piedra y tejado de tejas en hiladas. */
export function casa(l: Lienzo, x: number, y: number, w: number, h: number, pared: string, tejado: string, torcida = 3) {
  const s = Math.round(x * 7 + y);
  const muro = [[x + torcida, y], [x + w, y + 2], [x + w - torcida, y + h], [x, y + h]];
  l.poli(muro, pared, (xx, yy) => 0.76 - 0.26 * ((xx - x) / w) - 0.1 * ((yy - y) / h) + 0.2 * (fbm(xx * 0.09, yy * 0.11, s) - 0.5) + 0.07 * (fbm(xx * 0.6, yy * 0.6, s + 1) - 0.5));
  // desconchones con ladrillo visto
  const az = azar(s); for (let i = 0; i < 3; i++) { const bx = x + 8 + az() * (w - 20), by = y + 12 + az() * (h - 28); l.zona(bx - 5, by - 4, bx + 5, by + 4, 'teja', (xx, yy) => (fbm(xx * 0.5, yy * 0.5, s + i) > 0.56 && l.dentro(muro, xx, yy) ? (Math.floor(yy) % 2 === 0 ? 0.35 : 0.55 - (Math.floor(xx + Math.floor(yy / 2) * 2) % 4 === 0 ? 0.25 : 0)) : null)); }
  // zócalo de piedra
  l.zona(x, y + h - 7, x + w, y + h, 'piedra', (xx, yy) => (l.dentro(muro, xx, yy) ? 0.62 - 0.25 * ((xx - x) / w) + 0.25 * (fbm(xx * 0.5, yy * 0.7, s + 9) - 0.5) - (Math.floor(yy * 2) % 7 === 0 || Math.floor(xx * 2 + Math.floor(yy / 3.5) * 5) % 13 === 0 ? 0.25 : 0) : null));
  // entramado de vigas
  const v = (x0: number, y0: number, x1: number, y1: number) => { l.linea(x0, y0, x1, y1, c('cuero', 1), 1.5); l.fina(x0, y0, x1, y1, c('cuero', 3)); };
  for (let i = 1; i <= 2; i++) v(x + 2, y + (h * i) / 3, x + w - 3, y + (h * i) / 3 + 1);
  v(x + torcida, y, x, y + h - 7); v(x + w - 1, y + 2, x + w - torcida - 1, y + h - 7); v(x + w * 0.5, y + 1, x + w * 0.5 - torcida * 0.4, y + h / 3); v(x + w * 0.2, y + h / 3, x + w * 0.34, y + (h * 2) / 3); v(x + w * 0.8, y + h / 3, x + w * 0.66, y + (h * 2) / 3);
  // tejado
  const px0 = x - 7, px1 = x + w + 7, cxT = x + w * 0.45, yT = y - h * 0.5, tej = [[px0, y + 5], [cxT, yT], [px1, y + 6]];
  l.poli(tej, tejado, (xx, yy) => { const fila = Math.floor((yy - yT) / 2.6), dx = (xx + (fila % 2) * 2.2) / 4.4, fx = dx - Math.floor(dx), fy = (yy - yT) / 2.6 - fila; return 0.68 - 0.32 * ((xx - px0) / (px1 - px0)) - 0.2 * fy + 0.12 * Math.sin(fx * Math.PI) + 0.12 * (fbm(xx * 0.15, yy * 0.15, s + 4) - 0.5) - (fx < 0.12 ? 0.18 : 0); });
  l.linea(px0, y + 5, cxT, yT, c(tejado, 6), 0.5); l.linea(cxT, yT, px1, y + 6, c(tejado, 1), 0.5); l.linea(px0, y + 5.5, px1, y + 6.5, c('cuero', 0), 1);
  // sombra del alero sobre el muro
  l.matiz(x, y + 2, w, 9, (xx, yy) => (l.dentro(muro, xx, yy) && yy > y + 5 + (xx > cxT ? 1 : 0) ? -1.8 * Math.max(0, 1 - (yy - y - 6) / 6) : 0));
  // chimenea
  const chx = x + w * 0.72, chy = yT + (y - yT) * 0.62; l.degH(chx, chy - 9, 7, 13, 'teja', 0.6, 0.3); l.rect(chx - 1, chy - 10, 9, 2, c('piedra', 3)); for (let i = 0; i < 3; i++) l.fina(chx, chy - 6 + i * 3, chx + 6.5, chy - 6 + i * 3, c('teja', 1));
}
export function puerta(l: Lienzo, x: number, y: number, w: number, h: number, rampa = 'madera', abierta = false) {
  l.rect(x - 2, y - 2, w + 4, h + 2, c('cuero', 1)); l.fina(x - 2, y - 2, x + w + 1.5, y - 2, c('cuero', 4)); l.fina(x - 2, y - 2, x - 2, y + h, c('cuero', 3));
  if (abierta) { l.deg(x, y, w, h, 'sombra', 0.1, 0.5); return; }
  const n = Math.max(3, Math.round(w / 5));
  l.zona(x, y, x + w - 1, y + h - 1, rampa, (xx, yy) => { const t = ((xx - x) / w) * n, fx = t - Math.floor(t); return 0.62 - 0.24 * ((xx - x) / w) + 0.1 * Math.sin(fx * Math.PI) + 0.16 * (fbm(xx * 1.6, yy * 0.12, Math.floor(t) + x) - 0.5) - (fx < 0.1 ? 0.3 : 0) - 0.1 * (yy < y + 3 ? 1 : 0); });
  for (const yy of [y + h * 0.18, y + h * 0.78]) { l.rect(x, yy, w * 0.7, 1.5, c('metal', 1)); l.fina(x, yy, x + w * 0.7, yy, c('metal', 4)); l.bola(x + w * 0.7, yy + 0.7, 1.2, 1.2, 'metal', 0.5, 0.3); }
  l.bola(x + w - 4, y + h * 0.52, 1.6, 1.6, 'oro', 0.7, 0.35); l.fina(x + w - 4.5, y + h * 0.52 + 2, x + w - 4.5, y + h * 0.52 + 4, c('sombra', 1));
  l.zona(x - 3, y + h, x + w + 2, y + h + 2, 'piedra', (xx) => 0.7 - 0.2 * ((xx - x) / w));
}
export function ventana(l: Lienzo, x: number, y: number, w: number, h: number, interior = false) {
  l.rect(x - 2, y - 2, w + 4, h + 4, c('cuero', 2)); l.fina(x - 2, y - 2, x + w + 1.5, y - 2, c('cuero', 5)); l.fina(x - 2, y - 2, x - 2, y + h + 1.5, c('cuero', 4));
  if (interior) {
    l.zona(x, y, x + w - 1, y + h - 1, 'cielo', (xx, yy) => 0.62 + 0.3 * ((yy - y) / h) + 0.1 * (fbm(xx * 0.2, yy * 0.3, x) - 0.5));
    l.zona(x, y + 3, x + w - 1, y + h * 0.5, 'hueso', (xx, yy) => (fbm(xx * 0.18, yy * 0.4, x + 3) > 0.62 ? 0.95 : null));
    l.zona(x, y + h * 0.5, x + w - 1, y + h - 1, 'bosque', (xx, yy) => (yy > y + h * 0.66 - 3 * Math.sin(((xx - x) / w) * 4 + 1) ? 0.62 + 0.2 * (fbm(xx * 0.4, yy * 0.4, 2) - 0.5) : null));
    l.zona(x, y + h * 0.5, x + w - 1, y + h - 1, 'hierba', (xx, yy) => (yy > y + h * 0.8 - 3 * Math.sin(((xx - x) / w) * 3) ? 0.6 + 0.2 * ((yy - y) / h - 0.8) : null));
    // cortinas recogidas
    for (const sg of [0, 1]) l.zona(sg ? x + w - w * 0.2 : x, y, sg ? x + w - 1 : x + w * 0.2, y + h - 1, 'vino', (xx, yy) => { const u = sg ? (x + w - xx) / (w * 0.2) : (xx - x) / (w * 0.2), m = 1 - 0.55 * Math.sin(((yy - y) / h) * Math.PI); return u > m ? null : 0.5 + 0.2 * Math.sin(u * 9) - 0.1 * sg; });
  } else {
    l.zona(x, y, x + w - 1, y + h - 1, 'noche', (xx, yy) => 0.45 + 0.35 * ((yy - y) / h) + ((xx - x) + (yy - y) > (w + h) * 0.42 && (xx - x) + (yy - y) < (w + h) * 0.56 ? 0.22 : 0));
    l.zona(x, y + h * 0.55, x + w - 1, y + h - 1, 'oro', (xx, yy) => (fbm(xx * 0.3, yy * 0.3, x) > 0.66 ? 0.5 : null)); // luz cálida dentro
    // jardinera
    l.zona(x - 2, y + h + 2, x + w + 1, y + h + 5, 'madera', (xx) => 0.5 - 0.15 * ((xx - x) / w)); const r = azar(x * 3 + y);
    for (let i = 0; i < w * 1.2; i++) { const fx = x - 1 + r() * (w + 1), fy = y + h + 2 - r() * 4; l.bola(fx, fy, 1.2, 1, 'hierba', 0.5 + r() * 0.3, 0.2); if (r() < 0.4) l.bola(fx, fy - 0.8, 0.8, 0.8, ['carmin', 'oro', 'hueso'][Math.floor(r() * 3)], 0.75, 0.2); }
  }
  l.rect(x + w / 2 - 1, y, 2, h, c('cuero', 2)); l.rect(x, y + h / 2 - 1, w, 2, c('cuero', 2)); l.fina(x + w / 2 - 1, y, x + w / 2 - 1, y + h - 0.5, c('cuero', 4)); l.fina(x, y + h / 2 - 1, x + w - 0.5, y + h / 2 - 1, c('cuero', 4));
  if (interior) { l.zona(x - 4, y + h + 2, x + w + 3, y + h + 4, 'madera', (xx) => 0.75 - 0.2 * ((xx - x) / w)); }
}
export function interior(l: Lienzo, ySuelo: number, pared: string, semilla: number, t0 = 0.55, t1 = 0.35) {
  // pared: revoco con manchas, más oscura hacia el techo y los rincones
  l.zona(0, 0, W - 1, ySuelo, pared, (x, y) => t1 + (t0 - t1) * Math.sin((y / ySuelo) * Math.PI * 0.8) * 0.9 + 0.22 * (fbm(x * 0.045, y * 0.07, semilla) - 0.5) + 0.07 * (fbm(x * 0.5, y * 0.5, semilla + 1) - 0.5) - 0.12 * Math.abs((x - 160) / 160) ** 2);
  const viga = (x: number, y: number, w: number, h: number, vert: boolean) => l.zona(x, y, x + w - 1, y + h - 1, 'cuero', (xx, yy) => { const a = vert ? (xx - x) / w : (yy - y) / h, b = vert ? yy : xx; return 0.55 - 0.32 * a + 0.2 * (fbm((vert ? xx : yy) * 1.4, b * 0.08, semilla + 7) - 0.5) - (a > 0.85 ? 0.12 : 0); });
  viga(0, 0, W, 9, false); for (const x of [0, 104, 210, 313]) viga(x, 9, 7, ySuelo - 9, true);
  for (const x of [7, 111, 217]) l.matiz(x, 9, 5, ySuelo - 9, (xx) => -1.6 * (1 - (xx - x) / 5)); // sombra de las vigas
  l.matiz(0, 9, W, 8, (_x, y) => -2 * (1 - (y - 9) / 8));
  // suelo de tablas en perspectiva: cada tabla con su tono y su veta
  const fila = (y: number) => { let k = 0, ya = ySuelo, p = 5; while (ya + p <= y) { ya += p; p += 2; k++; } return [k, (y - ya) / p]; };
  l.zona(0, ySuelo, W - 1, H - 1, 'madera', (x, y) => {
    const [k, fy] = fila(y), prof = (y - ySuelo) / (H - ySuelo), u = 160 + (x - 160) / (1 + 0.53 * prof), t = (u + (k % 2) * 17 + k * 5) / 34, col = Math.floor(t), fx = t - col;
    const tabla = ruido(col * 7.3, k * 3.1, semilla + 2);
    return 0.4 + 0.3 * prof + 0.16 * (tabla - 0.5) + 0.12 * (fbm(x * 0.12, y * 1.5 + col * 9, semilla + 3) - 0.5) - (fy < 0.1 ? 0.22 : 0) - (fx < 0.03 ? 0.2 : 0) + (fy > 0.1 && fy < 0.22 ? 0.06 : 0);
  });
  l.matiz(0, ySuelo, W, 10, (_x, y) => -1.8 * (1 - (y - ySuelo) / 10)); // oclusión en el encuentro con la pared
  l.zona(0, ySuelo - 4, W - 1, ySuelo, 'cuero', (x, y) => 0.42 - 0.07 * (y - ySuelo + 4) + 0.1 * (fbm(x * 0.3, y, semilla) - 0.5));
  l.fina(0, ySuelo - 4, W, ySuelo - 4, c('cuero', 5));
}
export function mesa(l: Lienzo, x: number, y: number, w: number, h: number) {
  l.poli([[x + 4, y], [x + w - 4, y], [x + w, y + 6], [x, y + 6]], 'madera', (xx, yy) => 0.78 - 0.2 * ((xx - x) / w) + 0.14 * (fbm(xx * 0.15, yy * 1.6, x) - 0.5));
  l.zona(x, y + 6, x + w - 1, y + 8.5, 'madera', (xx, yy) => 0.45 - 0.08 * (yy - y - 6) - 0.1 * ((xx - x) / w)); l.fina(x, y + 6, x + w - 0.5, y + 6, c('madera', 7));
  for (const px of [x + 3, x + w - 8]) { l.zona(px, y + 9, px + 4.5, y + h - 1, 'madera', (xx, yy) => 0.5 - 0.25 * ((xx - px) / 5) + 0.1 * (fbm(xx * 2, yy * 0.2, px) - 0.5)); }
  l.matiz(x + 3, y + 9, w - 6, 5, (_x, yy) => -1.5 * (1 - (yy - y - 9) / 5));
}
export function barril(l: Lienzo, x: number, y: number, w = 16, h = 22) {
  l.zona(x, y, x + w - 1, y + h - 1, 'madera', (xx, yy) => { const u = (xx - x - w / 2) / (w / 2), v = (yy - y - h / 2) / (h / 2), m = 1 - 0.18 * v * v; if (Math.abs(u) > m) return null; const d = ((u / m + 1) * 3) % 1; return 0.74 - 0.38 * (u + 1) / 2 - (d < 0.12 ? 0.18 : 0) + 0.06 * Math.sin(yy * 2); });
  for (const yy of [y + 4, y + h - 5]) { l.rect(x + 1, yy, w - 2, 1.5, c('metal', 2)); l.fina(x + 1, yy, x + w * 0.4, yy, c('metal', 5)); }
}
export function estante(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number, rollos = true) {
  l.zona(x, y, x + w - 1, y + h - 1, 'cuero', (xx, yy) => 0.22 - 0.1 * ((yy - y) / h) + 0.08 * (fbm(xx * 0.3, yy * 0.3, semilla) - 0.5));
  l.degH(x, y, 2.5, h, 'madera', 0.75, 0.5); l.degH(x + w - 2.5, y, 2.5, h, 'madera', 0.5, 0.3); l.deg(x, y, w, 2.5, 'madera', 0.75, 0.5);
  const r = azar(semilla);
  for (let yy = y + 16; yy < y + h; yy += 16) {
    l.matiz(x + 2, yy - 13, w - 4, 5, (_x, y2) => -1.5 * (1 - (y2 - yy + 13) / 5));
    for (let xx = x + 4; xx < x + w - 6; xx += 4.5 + Math.floor(r() * 3)) {
      if (r() < 0.12) continue;
      if (rollos) { const rr = 2.2 + r() * 0.9, rp = r() < 0.5 ? 'papel' : 'arena'; l.bola(xx + 2, yy - rr, rr, rr, rp, 0.65, 0.3); l.bola(xx + 2, yy - rr, rr * 0.45, rr * 0.45, 'cuero', 0.25, 0.1); if (r() < 0.3) l.fina(xx + 2 - rr, yy - rr, xx + 2 + rr, yy - rr - 0.5, c('carmin', 4)); }
      else { const a = 8 + Math.floor(r() * 5), rp = ['teja', 'tela', 'bosque', 'vino', 'oro'][Math.floor(r() * 5)]; l.degH(xx, yy - a, 4, a, rp, 0.65, 0.35); l.fina(xx, yy - a + 2, xx + 3.5, yy - a + 2, c('oro', 5)); }
    }
    l.deg(x, yy, w, 2.5, 'madera', 0.75, 0.45);
  }
}
export function fuego(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number) {
  for (let Y = Math.round(y * 2); Y < (y + h) * 2; Y++) for (let X = Math.round(x * 2); X < (x + w) * 2; X++) {
    const xx = X / 2, yy = Y / 2, u = (xx - x) / w, v = (y + h - yy) / h, alto = (0.45 + 0.55 * Math.sin(u * Math.PI)) * (0.55 + 0.6 * fbm(xx * 0.35, 0, semilla)) + 0.3 * (fbm(xx * 0.5, yy * 0.4, semilla + 1) - 0.5);
    if (v <= alto) l.px(X, Y, 232 + ((Math.floor((v / Math.max(0.05, alto)) * 5 + fbm(xx * 0.6, yy * 0.6, semilla + 2) * 4) + 64) % 8));
  }
  // leños y brasas
  l.capsula(x + 2, y + h - 1.5, x + w - 3, y + h - 3, 1.6, 'cuero', 0.3, 0.2); l.capsula(x + 4, y + h - 3.5, x + w - 6, y + h - 1, 1.5, 'cuero', 0.25, 0.2);
}
export function agua(l: Lienzo, p: number[][]) {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  for (let Y = Math.min(...ys) * 2; Y <= Math.max(...ys) * 2; Y++) for (let X = Math.min(...xs) * 2; X <= Math.max(...xs) * 2; X++) { const x = X / 2, y = Y / 2; if (l.dentro(p, x + 0.25, y + 0.25)) l.px(X, Y, 224 + ((Math.floor(x / 3 + Math.sin(y * 0.9) * 2 + y * 0.7 + fbm(x * 0.2, y * 0.6, 3) * 3) % 8) + 8) % 8); }
}
export function sombraSuelo(l: Lienzo, cx: number, cy: number, rx: number, ry: number) { l.matiz(cx - rx, cy - ry, rx * 2, ry * 2, (x, y) => -2.2 * Math.max(0, 1 - (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))); }
/** Acabado común: viñeta suave en las esquinas (no toca el centro, donde están las capas de oclusión). */
export function acabado(l: Lienzo, fuerza = 2.2) { l.matiz(0, 0, W, H, (x, y) => { const d = Math.hypot((x - 160) / 160, (y - 100) / 100); return d > 1.02 ? -fuerza * Math.min(1, (d - 1.02) / 0.4) : 0; }); }
/** Charco o foco de luz: aclara con caída suave. */
export function foco(l: Lienzo, cx: number, cy: number, rx: number, ry: number, fuerza = 1.6) { l.matiz(cx - rx, cy - ry, rx * 2, ry * 2, (x, y) => fuerza * Math.max(0, 1 - (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))); }

function taller(): Escena {
  const f = new Lienzo(W, H); interior(f, 130, 'calido', 11);
  f.rect(58, 2, 34, 9, c('sombra', 2)); f.rect(58, 2, 34, 1, c('madera', 5)); // trampilla
  ventana(f, 135, 34, 44, 40, true);
  f.luz(118, 130, 90, 50, 1, (x, y) => Math.abs(x - 160 - (y - 130) * 0.3) < 26 + (y - 130) * 0.3); // luz de la ventana en el suelo
  estante(f, 8, 28, 62, 102, 3);
  f.degH(72, 20, 2, 110, 'madera', 0.8, 0.6); f.degH(84, 20, 2, 110, 'madera', 0.7, 0.5); for (let y = 28; y < 128; y += 9) f.rect(74, y, 10, 1, c('madera', 5));
  f.rect(6, 22, 90, 2, c('metal', 3)); // raíl
  mesa(f, 96, 96, 80, 34); f.poli([[104, 97], [150, 97], [154, 102], [102, 102]], 'papel', 0.85); f.linea(110, 99, 140, 99, c('tela', 3)); f.linea(115, 101, 135, 100, c('teja', 3));
  f.rect(166, 88, 2, 8, c('hueso', 6)); f.set(166, 86, 236); f.set(167, 86, 238); f.set(166, 87, 234); // vela
  // sillón y escabel
  f.zona(218, 80, 258, 134, 'vino', (x, y) => { const u = (x - 238) / 20, top = 84 + 6 * u * u; return y < top ? null : 0.66 - 0.26 * u - 0.12 * ((y - 84) / 50) + 0.1 * (fbm(x * 0.3, y * 0.3, 8) - 0.5) - ((Math.abs(((x - 224) % 9) - 4.5) < 0.4 && Math.abs(((y - 90) % 9) - 4.5) < 0.4 && y < 110) ? 0.3 : 0); }); // respaldo capitoné
  f.zona(222, 112, 254, 122, 'vino', (x, y) => 0.72 - 0.2 * ((x - 222) / 32) - 0.05 * (y - 112)); f.matiz(222, 106, 32, 6, (_x, y) => -1.5 * ((y - 106) / 6));
  for (const [x, t] of [[212, 0.6], [252, 0.42]] as [number, number][]) { f.zona(x, 104, x + 11, 134, 'vino', (xx, yy) => { const u = (xx - x - 5.5) / 5.5, top = 108 - 4 * Math.sqrt(Math.max(0, 1 - u * u)); return yy < top ? null : t - 0.2 * u - 0.004 * (yy - 104); }); }
  f.zona(214, 122, 262, 134, 'vino', (x, y) => 0.45 - 0.15 * ((x - 214) / 48) - 0.015 * (y - 122)); for (const x of [216, 258]) f.zona(x, 133, x + 3, 136, 'cuero', () => 0.25);
  f.deg(268, 120, 22, 6, 'tela', 0.6, 0.4); f.rect(270, 126, 3, 8, c('madera', 2)); f.rect(285, 126, 3, 8, c('madera', 2));
  f.linea(262, 96, 270, 132, c('madera', 5), 2); f.rect(258, 94, 10, 2, c('madera', 5)); // muleta
  puerta(f, 286, 56, 28, 76);
  sombraSuelo(f, 136, 132, 44, 4);
  return { fondo: f, mascara: mascara([[6, 135], [314, 135], [318, 198], [2, 198]]), capas: [] };
}
function plaza(): Escena {
  const f = new Lienzo(W, H); cielo(f, 96, 21); colinas(f, 96, 30, 'bosque', 5, 0.5); colinas(f, 98, 14, 'hierba', 9, 0.45);
  suelo(f, 96, 'tierra', 22, 0.62, 0.78); hierbajos(f, 0, 100, 320, 18, 4); hierbajos(f, 60, 170, 200, 30, 6, 'musgo');
  casa(f, -14, 44, 84, 76, 'papel', 'teja'); puerta(f, 30, 80, 22, 38); ventana(f, 4, 66, 14, 14);
  f.rect(22, 62, 34, 10, c('madera', 5)); f.linea(26, 67, 52, 67, c('cuero', 1)); f.linea(30, 65, 34, 69, c('cuero', 1)); // rótulo del taller
  casa(f, 190, 38, 78, 72, 'arena', 'pizarra', -3); puerta(f, 216, 76, 20, 34, 'cuero'); ventana(f, 244, 70, 14, 14);
  f.rect(204, 58, 3, 14, c('cuero', 1)); f.bola(214, 66, 8, 6, 'oro', 0.6, 0.3); f.rect(211, 64, 6, 4, c('teja', 3)); // rótulo de la taberna
  casa(f, 272, 48, 62, 64, 'hueso', 'teja', 2); puerta(f, 284, 80, 18, 32, 'tela'); f.rect(286, 70, 14, 6, c('oro', 5));
  arbol(f, 92, 100, 14, 'hierba'); arbol(f, 180, 98, 10);
  // tablón del catastro
  f.rect(100, 96, 3, 26, c('cuero', 2)); f.rect(123, 96, 3, 26, c('cuero', 2)); f.deg(96, 80, 34, 24, 'madera', 0.65, 0.45); f.deg(100, 83, 26, 18, 'papel', 0.9, 0.7);
  f.linea(103, 88, 122, 87, c('cuero', 2)); f.linea(106, 92, 112, 96, c('cuero', 2)); f.linea(114, 90, 120, 97, c('teja', 3)); f.rect(112, 89, 2, 2, c('tela', 3));
  // camino
  camino(f, [[306, 128], [320, 124], [320, 199], [0, 199], [0, 150], [60, 140], [200, 132]], 91);
  const pozo = capa(f, 'pozo', 144, 78, 46, 58, 134, (l) => {
    l.degH(4, 4, 3, 36, 'madera', 0.6, 0.4); l.degH(39, 4, 3, 36, 'madera', 0.5, 0.3); l.poli([[0, 10], [23, 0], [46, 10], [44, 13], [2, 13]], 'teja', (x) => 0.65 - 0.3 * (x / 46));
    l.rect(7, 16, 32, 2, c('madera', 3)); l.linea(23, 18, 23, 34, c('arena', 4)); l.rect(20, 32, 7, 6, c('madera', 4));
    l.zona(2, 34, 43, 57, 'piedra', (x, y) => { const u = (x - 23) / 21; return Math.abs(u) > 1 ? null : 0.7 - 0.35 * (u + 1) / 2 - 0.05 * ((y - 34) / 23); });
    l.elipse(23, 36, 19, 4, c('sombra', 2)); for (let y = 42; y < 57; y += 5) l.linea(3, y, 42, y, c('piedra', 2));
  });
  sombraSuelo(f, 172, 136, 28, 5);
  return { fondo: f, mascara: mascara([[0, 126], [20, 122], [300, 116], [320, 116], [320, 199], [0, 199]], [[142, 116, 50, 20]]), capas: [pozo] };
}
function taberna(): Escena {
  const f = new Lienzo(W, H); interior(f, 132, 'madera', 41, 0.5, 0.3);
  // chimenea
  f.zona(16, 44, 78, 132, 'piedra', (x, y) => 0.6 - 0.25 * ((x - 16) / 62) - 0.1 * ((y - 44) / 88)); f.motas(16, 44, 62, 88, 0.2, 43);
  for (let y = 52; y < 132; y += 8) for (let x = 16 + ((y / 8) % 2) * 6; x < 78; x += 12) f.rect(x, y, 1, 8, c('piedra', 1));
  f.deg(12, 76, 70, 6, 'madera', 0.7, 0.5); f.rect(28, 84, 38, 48, c('sombra', 0)); fuego(f, 32, 108, 30, 24, 7); f.rect(30, 128, 34, 4, c('cuero', 1));
  f.luz(10, 132, 110, 40, 1, (x, y) => ((x - 47) / 60) ** 2 + ((y - 132) / 34) ** 2 < 1);
  ventana(f, 128, 40, 30, 26, true);
  // estante de botellas tras la barra
  f.rect(196, 70, 96, 3, c('madera', 5)); f.rect(196, 48, 96, 3, c('madera', 5));
  const r = azar(47); for (let x = 200; x < 262; x += 8) { const a = 9 + Math.floor(r() * 6); f.degH(x, 70 - a, 5, a, ['bosque', 'vino', 'oro', 'verdegris'][Math.floor(r() * 4)], 0.7, 0.4); f.rect(x + 1, 70 - a - 3, 3, 3, c('hueso', 4)); }
  for (let x = 204; x < 290; x += 14) barril(f, x, 26, 12, 22);
  puerta(f, 296, 60, 20, 72, 'cuero');
  f.rect(176, 36, 2, 10, c('metal', 2)); f.bola(177, 50, 5, 6, 'oro', 0.7, 0.3); f.set(177, 50, 238); // farol
  const mesaC = capa(f, 'mesa', 108, 110, 58, 26, 139, (l) => { mesa(l, 0, 0, 58, 26); l.bola(16, 2, 3, 2, 'metal', 0.7, 0.2); l.rect(36, -1, 4, 5, c('madera', 5)); });
  const barra = capa(f, 'barra', 190, 96, 104, 40, 138, (l) => {
    l.poli([[2, 0], [104, 0], [104, 7], [0, 7]], 'madera', (x) => 0.8 - 0.25 * (x / 104)); l.zona(2, 7, 103, 39, 'cuero', (x, y) => 0.55 - 0.2 * (x / 104) - 0.1 * ((y - 7) / 32));
    for (let x = 12; x < 100; x += 18) l.rect(x, 9, 1, 30, c('cuero', 1));
  });
  return { fondo: f, mascara: mascara([[8, 138], [312, 138], [318, 198], [2, 198]]), capas: [mesaC, barra] };
}
function molino(): Escena {
  const f = new Lienzo(W, H); cielo(f, 84, 51); colinas(f, 86, 26, 'bosque', 15, 0.5); colinas(f, 98, 16, 'hierba', 19);
  agua(f, [[0, 98], [320, 98], [320, 124], [0, 124]]); f.deg(0, 96, 320, 3, 'musgo', 0.5, 0.3);
  suelo(f, 124, 'hierba', 52, 0.55, 0.75); hierbajos(f, 0, 124, 320, 76, 53); f.deg(0, 124, 320, 3, 'tierra', 0.3, 0.5);
  camino(f, [[320, 132], [320, 190], [150, 199], [90, 199], [230, 150]], 92);
  // molino
  f.poli([[206, 26], [286, 22], [294, 126], [200, 126]], 'piedra', (x, y) => 0.72 - 0.3 * ((x - 200) / 94) - 0.08 * ((y - 22) / 104)); f.motas(200, 22, 94, 104, 0.18, 55);
  for (let y = 34; y < 126; y += 9) f.linea(203, y, 292, y - 1, c('piedra', 2));
  f.poli([[196, 30], [244, -6], [298, 26]], 'teja', (x, y) => 0.65 - 0.3 * ((x - 196) / 102) + 0.08 * Math.sin(y * 1.7));
  puerta(f, 232, 86, 22, 40); ventana(f, 262, 50, 12, 14); ventana(f, 222, 46, 10, 12);
  // rueda
  const cx = 186, cy = 100, rr = 30;
  f.zona(cx - rr, cy - rr, cx + rr, cy + rr, 'madera', (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= rr && d >= rr - 5 ? 0.7 - 0.3 * ((x - cx + rr) / (2 * rr)) : null; });
  for (let a = 0; a < 8; a++) { const an = (a * Math.PI) / 4 + 0.2; f.linea(cx, cy, cx + Math.cos(an) * (rr - 2), cy + Math.sin(an) * (rr - 2), c('madera', 3), 2); f.linea(cx + Math.cos(an) * (rr - 6), cy + Math.sin(an) * (rr - 6), cx + Math.cos(an + 0.18) * (rr + 3), cy + Math.sin(an + 0.18) * (rr + 3), c('madera', 5), 2); }
  f.bola(cx, cy, 4, 4, 'metal', 0.6, 0.3);
  agua(f, [[150, 118], [222, 118], [222, 126], [150, 126]]);
  // sacos
  for (const [x, y] of [[246, 134], [262, 130], [272, 138], [254, 142]]) f.bola(x + 8, y + 6, 9, 7, 'arena', 0.65, 0.3);
  arbol(f, 40, 96, 16, 'hierba'); arbol(f, 86, 94, 11);
  return { fondo: f, mascara: mascara([[0, 130], [320, 130], [320, 199], [0, 199]], [[242, 130, 46, 22]]), capas: [] };
}
function alcalde(): Escena {
  const f = new Lienzo(W, H); interior(f, 134, 'verdegris', 61);
  puerta(f, 6, 58, 24, 76, 'tela');
  // mapa del reino
  f.rect(38, 28, 74, 54, c('madera', 3)); f.deg(41, 31, 68, 48, 'papel', 0.9, 0.7);
  f.bola(62, 50, 12, 8, 'hierba', 0.7, 0.2); f.bola(88, 60, 14, 9, 'hierba', 0.65, 0.2); f.bola(84, 42, 8, 5, 'arena', 0.7, 0.2); f.linea(50, 66, 100, 44, c('agua', 4)); f.rect(86, 58, 3, 3, c('teja', 4)); f.rect(60, 48, 2, 2, c('teja', 4));
  f.elipse(56, 68, 6, 4, c('papel', 7)); // el hueco donde debería estar Nadaquever
  ventana(f, 126, 34, 30, 28, true);
  f.rect(228, 28, 34, 44, c('oro', 3)); f.deg(231, 31, 28, 38, 'noche', 0.7, 0.4); f.bola(245, 46, 6, 7, 'piel', 0.6, 0.3); f.zona(236, 54, 254, 68, 'tela', () => 0.5); f.rect(239, 37, 12, 4, c('noche', 2));
  // archivador
  f.degH(264, 70, 40, 64, 'madera', 0.6, 0.35); for (let y = 72; y < 132; y += 15) { f.rect(266, y, 36, 13, c('madera', 4)); f.rect(281, y + 5, 6, 2, c('oro', 5)); f.rect(268, y + 2, 8, 4, c('papel', 6)); }
  f.rect(270, 62, 20, 8, c('papel', 5)); f.rect(274, 58, 20, 6, c('carmin', 5));
  f.bola(196, 126, 8, 8, 'bosque', 0.5, 0.3); f.rect(193, 128, 7, 6, c('teja', 2));
  const mesaC = capa(f, 'escritorio', 106, 102, 108, 36, 140, (l) => {
    l.poli([[4, 0], [104, 0], [108, 8], [0, 8]], 'madera', (x) => 0.8 - 0.2 * (x / 108)); l.zona(2, 8, 105, 35, 'cuero', (x, y) => 0.55 - 0.2 * (x / 108) - 0.1 * ((y - 8) / 28));
    l.rect(40, 12, 28, 18, c('cuero', 2)); l.rect(52, 20, 4, 2, c('oro', 5));
    l.poli([[60, 1], [84, 1], [86, 6], [58, 6]], 'papel', 0.9); l.rect(92, -4, 5, 6, c('hueso', 5));
  });
  return { fondo: f, mascara: mascara([[6, 141], [314, 141], [318, 198], [2, 198]]), capas: [mesaC] };
}
function desvan(): Escena {
  const f = new Lienzo(W, H); f.deg(0, 0, W, 144, 'sombra', 0.25, 0.6);
  f.poli([[0, 144], [0, 60], [160, 0], [320, 60], [320, 144]], 'cuero', (x, y) => 0.25 + 0.25 * (y / 144) - 0.08 * Math.abs((x - 160) / 160)); f.motas(0, 0, 320, 144, 0.1, 71);
  for (let i = -5; i <= 5; i++) f.linea(160 + i * 6, 2 + Math.abs(i) * 2, 160 + i * 34, 144, c('madera', i % 2 ? 2 : 3), 2);
  f.linea(0, 60, 160, 0, c('madera', 4), 3); f.linea(160, 0, 319, 60, c('madera', 3), 3);
  f.deg(0, 144, W, 56, 'madera', 0.3, 0.55); for (let y = 144; y < H; y += 7) f.linea(0, y, 319, y, c('cuero', 1)); f.motas(0, 144, 320, 56, 0.1, 72);
  // ventana redonda y su haz de luz
  f.elipse(150, 50, 18, 18, c('cuero', 2)); f.zona(134, 34, 166, 66, 'cielo', (x, y) => (Math.hypot(x - 150, y - 50) <= 15 ? 0.6 + 0.3 * ((y - 34) / 32) : null)); f.rect(149, 35, 2, 30, c('cuero', 2)); f.rect(135, 49, 30, 2, c('cuero', 2));
  f.luz(90, 66, 150, 132, 1, (x, y) => { const t = (y - 50) / 140; return Math.abs(x - (150 - t * 20)) < 14 + t * 40; });
  f.luz(96, 150, 110, 40, 1, (x, y) => ((x - 138) / 52) ** 2 + ((y - 172) / 18) ** 2 < 1);
  // baúl
  f.zona(40, 118, 90, 146, 'madera', (x, y) => 0.6 - 0.25 * ((x - 40) / 50) - 0.1 * ((y - 118) / 28)); f.zona(40, 112, 90, 119, 'cuero', (x) => 0.6 - 0.2 * ((x - 40) / 50)); f.rect(62, 122, 6, 6, c('oro', 4)); f.rect(40, 130, 51, 1, c('metal', 2));
  // pilas de mapas
  const r = azar(73); for (let i = 0; i < 44; i++) { const x = 242 + r() * 52, y = 100 + r() * 42; f.bola(x, y, 5 + r() * 3, 2.4, r() < 0.5 ? 'papel' : 'arena', 0.6, 0.3); }
  f.rect(204, 138, 26, 3, c('madera', 4)); f.rect(207, 141, 3, 8, c('madera', 2)); f.rect(224, 141, 3, 8, c('madera', 2)); // taburete
  // telaraña
  for (let a = 0; a < 6; a++) f.linea(22, 34, 22 + Math.cos(a * 0.3) * 40, 34 + Math.sin(a * 0.3) * 40, c('hueso', 3)); for (let d = 10; d < 40; d += 9) for (let a = 0; a < 5; a++) f.linea(22 + Math.cos(a * 0.3) * d, 34 + Math.sin(a * 0.3) * d, 22 + Math.cos((a + 1) * 0.3) * d, 34 + Math.sin((a + 1) * 0.3) * d, c('hueso', 2));
  // trampilla
  f.poli([[118, 156], [162, 156], [168, 172], [112, 172]], 'sombra', 0.1); f.linea(118, 156, 162, 156, c('madera', 5)); f.degH(126, 150, 2, 16, 'madera', 0.8, 0.6); f.degH(152, 150, 2, 16, 'madera', 0.7, 0.5);
  return { fondo: f, mascara: mascara([[24, 148], [296, 148], [310, 198], [10, 198]], [[108, 154, 64, 20]]), capas: [] };
}
function mojon(): Escena {
  const f = new Lienzo(W, H); cielo(f, 90, 81, 0.4, 0.9); colinas(f, 92, 34, 'pizarra', 25, 0.55); colinas(f, 96, 18, 'bosque', 29);
  suelo(f, 94, 'oro', 82, 0.45, 0.7); for (let x = 0; x < W; x += 3) f.linea(x, 96 + ((x * 7) % 5), x + 1, 122, c('oro', 3 + ((x / 3) % 3)));
  suelo(f, 122, 'hierba', 83, 0.5, 0.72); hierbajos(f, 0, 122, 320, 78, 84);
  camino(f, [[0, 134], [320, 124], [320, 176], [0, 196]], 93);
  // espantapájaros
  f.rect(71, 70, 3, 44, c('cuero', 2)); f.rect(56, 78, 32, 3, c('cuero', 2)); f.zona(62, 78, 82, 98, 'teja', (x) => 0.55 - 0.2 * ((x - 62) / 20)); f.bola(72, 70, 6, 6, 'arena', 0.65, 0.3); f.zona(64, 62, 80, 65, 'cuero', () => 0.5); f.set(70, 69, 1); f.set(74, 69, 1);
  // mojón
  f.zona(148, 100, 167, 132, 'piedra', (x, y) => { const u = (x - 157.5) / 10; return y < 106 && Math.abs(u) > Math.sqrt(Math.max(0, 1 - ((106 - y) / 6) ** 2)) ? null : 0.75 - 0.35 * (u + 1) / 2; });
  f.linea(152, 110, 163, 110, c('piedra', 1)); f.linea(152, 114, 161, 114, c('piedra', 1)); f.linea(152, 118, 163, 118, c('piedra', 1)); sombraSuelo(f, 162, 133, 14, 3);
  f.degH(232, 90, 5, 46, 'madera', 0.7, 0.4); f.rect(230, 134, 9, 3, c('piedra', 3)); // poste de la barrera
  arbol(f, 290, 100, 16, 'hierba');
  return { fondo: f, mascara: mascara([[0, 130], [320, 126], [320, 199], [0, 199]]), capas: [] };
}
function encrucijada(): Escena {
  const f = new Lienzo(W, H); cielo(f, 86, 91, 0.5, 0.95); colinas(f, 88, 30, 'pizarra', 35, 0.5);
  suelo(f, 96, 'hierba', 92, 0.45, 0.7);
  for (let x = -6; x < 330; x += 17) arbol(f, x + ((x * 13) % 7), 100 + ((x * 5) % 6), 13 + ((x * 3) % 6)); hierbajos(f, 0, 100, 320, 100, 93);
  camino(f, [[0, 136], [130, 132], [226, 104], [262, 104], [200, 134], [320, 128], [320, 172], [180, 180], [0, 196]], 94);
  f.poli([[224, 104], [264, 104], [258, 84], [234, 84]], 'sombra', (x, y) => 0.5 + 0.3 * ((y - 84) / 20)); // boca del camino entre los árboles
  // poste de señales
  f.degH(158, 58, 5, 80, 'madera', 0.75, 0.45); sombraSuelo(f, 166, 139, 12, 3);
  f.poli([[163, 64], [190, 62], [196, 67], [190, 72], [163, 72]], 'madera', 0.7); f.poli([[158, 78], [130, 76], [124, 81], [130, 86], [158, 86]], 'madera', 0.6); f.poli([[163, 92], [186, 91], [192, 96], [186, 101], [163, 101]], 'madera', 0.65);
  f.linea(167, 68, 186, 67, c('cuero', 1)); f.linea(134, 81, 154, 82, c('cuero', 1)); f.linea(167, 96, 182, 96, c('cuero', 1));
  // cuervo
  f.bola(160, 53, 5, 4, 'sombra', 0.35, 0.3); f.bola(164, 50, 2.5, 2.5, 'sombra', 0.4, 0.3); f.rect(166, 50, 3, 1, c('oro', 5)); f.set(164, 49, c('hueso', 7));
  f.bola(74, 142, 15, 9, 'piedra', 0.65, 0.35); f.linea(64, 140, 82, 139, c('piedra', 1)); sombraSuelo(f, 78, 151, 16, 3);
  return { fondo: f, mascara: mascara([[0, 128], [200, 126], [226, 110], [262, 110], [240, 126], [320, 124], [320, 199], [0, 199]], [[58, 134, 34, 16]]), capas: [] };
}
const con = (f: () => Escena, v = 2.2) => () => { const e = f(); if (v) acabado(e.fondo, v); return e; };
import { ESCENAS2 } from './fondos2';
import { ESCENAS3 } from './fondos3';
import { ESCENAS4 } from './fondos4';
export const ESCENAS: Record<string, () => Escena> = { ...ESCENAS2, ...ESCENAS3, ...ESCENAS4, taller: con(taller), plaza: con(plaza, 0), taberna: con(taberna, 2.6), molino: con(molino, 0), alcalde: con(alcalde), desvan: con(desvan, 2.6), mojon: con(mojon, 0), encrucijada: con(encrucijada, 0) };
