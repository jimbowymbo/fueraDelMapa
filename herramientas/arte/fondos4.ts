// Fase 4: Acto II, Puertoluengo. Un juego de piezas (suelos, muros, vanos, muebles) y 29 escenas compuestas con ellas.
// Cada escena se tuerce al final con una deformación suave distinta: nada queda del todo a escuadra.
import { Lienzo, azar, fbm, ruido } from './lienzo';
import { R } from './paleta';
import { type Escena, mascara, cielo, casa, puerta, ventana, barril, fuego, agua, sombraSuelo, acabado, foco, mesa, estante, interior } from './fondos';
import { sillares, columna, antorcha, estrellas } from './fondos2';
import { persona, type Aspecto } from './personajes';
const c = (r: string, i: number) => R[r] + i;
const W = 320, H = 200;
const banda = (y = 142, huecos: number[][] = []) => mascara([[0, y], [W, y], [W, 199], [0, 199]], huecos);
function tuerce(e: Escena, k: number, fase = 1): Escena {
  const inv = (x: number, y: number): [number, number] => [x + k * 1.4 * Math.sin(y * 0.021 + fase) + k * 1.6 * ((y - 110) / 100) * ((x - 160) / 160), y + k * 1.2 * ((x - 160) / 160) ** 2 - k * 0.4 + k * 0.8 * Math.sin(x * 0.013 + fase)];
  e.fondo.tuerce(inv); e.mascara.tuerce(inv); return e;
}
function tapa(f: Lienzo) { // lo que quede sin pintar (rendijas entre edificios) hereda el color de arriba, oscurecido como sombra
  for (let Y = 1; Y < f.ph; Y++) for (let X = 0; X < f.pw; X++) if (!f.d[Y * f.pw + X]) f.d[Y * f.pw + X] = f.d[(Y - 1) * f.pw + X];
  for (let Y = f.ph - 2; Y >= 0; Y--) for (let X = 0; X < f.pw; X++) if (!f.d[Y * f.pw + X]) f.d[Y * f.pw + X] = f.d[(Y + 1) * f.pw + X];
}
const fin = (f: Lienzo, k: number, fase = 1, v = 2.4, y = 142, huecos: number[][] = []) => { tapa(f); if (v) acabado(f, v); return tuerce({ fondo: f, mascara: banda(y, huecos), capas: [] }, k, fase); };
// ---------- suelos
function losas(f: Lienzo, y0: number, rampa: string, s: number, t0 = 0.36, t1 = 0.68, n = 7) {
  f.zona(0, y0, W - 1, H - 1, rampa, (x, y) => { const prof = (y - y0) / (H - y0), q = Math.sqrt(prof) * n, k = Math.floor(q), u = (160 + (x - 160) / (0.55 + 0.6 * prof)) / 26 + k * 0.37, col = Math.floor(u); return t0 + (t1 - t0) * prof + 0.16 * (ruido(col * 3.1, k * 5.3, s) - 0.5) + 0.1 * (fbm(x * 0.3, y * 0.4, s + 1) - 0.5) - (u - col < 0.05 || q - k < 0.09 ? 0.2 : 0); });
  f.matiz(0, y0, W, 10, (_x, y) => -1.8 * (1 - (y - y0) / 10));
}
function tierra(f: Lienzo, y0: number, rampa: string, s: number, t0 = 0.34, t1 = 0.64) {
  f.zona(0, y0, W - 1, H - 1, rampa, (x, y) => t0 + (t1 - t0) * ((y - y0) / (H - y0)) + 0.18 * (fbm(x * 0.06, y * 0.14, s) - 0.5) + 0.08 * (fbm(x * 0.5, y * 0.5, s + 1) - 0.5)); f.matiz(0, y0, W, 10, (_x, y) => -1.8 * (1 - (y - y0) / 10));
  const r = azar(s); for (let i = 0; i < 40; i++) { const x = r() * W, y = y0 + 6 + r() * (H - y0 - 8); f.bola(x, y, 1 + r() * 1.4, 0.7 + r() * 0.5, r() < 0.5 ? 'piedra' : rampa, 0.45 + r() * 0.3, 0.25); }
}
// ---------- muros y vanos
function revoco(f: Lienzo, x0: number, y0: number, x1: number, y1: number, rampa: string, s: number, t = 0.55) {
  f.zona(x0, y0, x1, y1, rampa, (x, y) => t - 0.16 * ((x - x0) / (x1 - x0 + 1) - 0.5) - 0.1 * ((y1 - y) / (y1 - y0 + 1)) + 0.2 * (fbm(x * 0.05, y * 0.07, s) - 0.5) + 0.07 * (fbm(x * 0.5, y * 0.5, s + 1) - 0.5));
}
/** Vano con arco de medio punto: interior oscuro y dovelas. */
function arco(f: Lienzo, cx: number, yBase: number, r: number, alto: number, marco = 'piedra', dentro = 'sombra', td = 0.12) {
  const yc = yBase - alto + r, d = (x: number, y: number) => (y > yc ? Math.abs(x - cx) : Math.hypot(x - cx, y - yc));
  f.zona(cx - r - 5, yBase - alto - 5, cx + r + 5, yBase, dentro, (x, y) => (d(x, y) < r ? td + 0.16 * ((y - yBase + alto) / alto) + 0.05 * fbm(x * 0.2, y * 0.2, cx) : null));
  f.zona(cx - r - 5, yBase - alto - 5, cx + r + 5, yBase, marco, (x, y) => { const q = d(x, y); return q >= r && q < r + 4 ? 0.72 - 0.26 * ((x - cx) / r) - (y <= yc && Math.floor(Math.atan2(y - yc, x - cx) * 6) % 2 ? 0.12 : 0) : null; });
}
function hojas(f: Lienzo, cx: number, yBase: number, r: number, alto: number, rampa = 'cuero') {
  const yc = yBase - alto + r;
  f.zona(cx - r, yBase - alto, cx + r, yBase, rampa, (x, y) => { const q = y > yc ? Math.abs(x - cx) : Math.hypot(x - cx, y - yc); if (q >= r - 0.5) return null; const t = ((x - cx + r) / (2 * r)) * 6, fx = t - Math.floor(t); return 0.56 - 0.2 * ((x - cx) / r) + 0.1 * Math.sin(fx * Math.PI) + 0.1 * (fbm(x * 1.2, y * 0.1, cx) - 0.5); });
  f.rect(cx - 0.5, yBase - alto + 2, 1, alto - 2, c('sombra', 1)); f.bola(cx - 3, yBase - alto * 0.45, 1.3, 1.3, 'oro', 0.75, 0.3); f.bola(cx + 3, yBase - alto * 0.45, 1.3, 1.3, 'oro', 0.7, 0.3);
}
function rotulo(f: Lienzo, x: number, y: number, w: number, h: number, rampa = 'papel', lineas = 3, tinta = 'sombra') {
  f.rect(x - 1, y - 1, w + 2, h + 2, c('cuero', 1)); f.zona(x, y, x + w - 1, y + h - 1, rampa, (xx, yy) => 0.86 - 0.14 * ((xx - x) / w) - 0.08 * ((yy - y) / h) + 0.06 * (fbm(xx * 0.4, yy * 0.4, x) - 0.5));
  const r = azar(Math.round(x * 5 + y)); for (let i = 0; i < lineas; i++) { const yy = y + ((i + 1) * h) / (lineas + 1); f.fina(x + 2, yy, x + w - 3 - r() * w * 0.3, yy, c(tinta, 4)); }
}
function libros(f: Lienzo, x: number, y: number, w: number, h: number, s: number, paso = 13) {
  f.zona(x, y, x + w - 1, y + h - 1, 'cuero', (xx, yy) => 0.2 - 0.08 * ((yy - y) / h) + 0.06 * (fbm(xx * 0.3, yy * 0.3, s) - 0.5));
  const r = azar(s), RP = ['carmin', 'tela', 'oliva', 'vino', 'cuero', 'verdegris', 'teja', 'pizarra'];
  for (let yy = y + 2; yy + paso - 3 <= y + h; yy += paso) { for (let xx = x + 2; xx < x + w - 3;) { const an = 1.6 + r() * 2, al = paso - 5 - r() * 3, rp = RP[Math.floor(r() * RP.length)]; if (r() < 0.9) f.zona(xx, yy + paso - 3 - al, xx + an, yy + paso - 3.5, rp, (a) => 0.62 - 0.3 * ((a - xx) / an)); xx += an + 0.5; } f.zona(x, yy + paso - 3, x + w - 1, yy + paso - 1.5, 'madera', (a) => 0.66 - 0.2 * ((a - x) / w)); }
  f.degH(x - 2, y - 2, 2.5, h + 2, 'madera', 0.75, 0.5); f.degH(x + w - 0.5, y - 2, 2.5, h + 2, 'madera', 0.5, 0.3); f.deg(x - 2, y - 2, w + 4, 2.5, 'madera', 0.78, 0.5);
}
function mostrador(f: Lienzo, x: number, y: number, w: number, h: number, rampa = 'madera') {
  f.zona(x, y, x + w - 1, y + 3, rampa, (xx, yy) => 0.82 - 0.2 * ((xx - x) / w) - 0.05 * (yy - y)); f.zona(x + 1, y + 3, x + w - 2, y + h - 1, rampa, (xx, yy) => { const t = ((xx - x) / w) * (w / 9), fx = t - Math.floor(t); return 0.52 - 0.22 * ((xx - x) / w) - 0.06 * ((yy - y) / h) + 0.1 * (fbm(xx * 0.2, yy * 1.4, x) - 0.5) - (fx < 0.08 ? 0.16 : 0); });
  f.matiz(x + 1, y + 3, w - 2, 4, (_x, yy) => -1.5 * (1 - (yy - y - 3) / 4)); sombraSuelo(f, x + w / 2, y + h + 1, w / 2 + 4, 3);
}
function cuadro(f: Lienzo, x: number, y: number, w: number, h: number, fondo: string, pinta?: (l: Lienzo) => void) {
  f.rect(x - 2, y - 2, w + 4, h + 4, c('oro', 2)); f.fina(x - 2, y - 2, x + w + 1.5, y - 2, c('oro', 6)); f.fina(x - 2, y - 2, x - 2, y + h + 1.5, c('oro', 5));
  f.zona(x, y, x + w - 1, y + h - 1, fondo, (xx, yy) => 0.3 + 0.3 * ((yy - y) / h) + 0.1 * (fbm(xx * 0.3, yy * 0.3, x) - 0.5)); pinta?.(f);
}
function busto(f: Lienzo, cx: number, cy: number, s: number, ropa: string, pelo = 'cuero') { f.bola(cx, cy + 7 * s, 5.5 * s, 4.5 * s, ropa, 0.55, 0.3); f.bola(cx, cy, 3.2 * s, 3.6 * s, 'piel', 0.62, 0.3); f.zona(cx - 3.4 * s, cy - 4 * s, cx + 3.4 * s, cy - 1 * s, pelo, (x, y) => (((x - cx) / (3.3 * s)) ** 2 + ((y - cy) / (3.8 * s)) ** 2 <= 1 ? 0.5 : null)); }
function figura(f: Lienzo, x: number, yPie: number, a: Aspecto, dir: 'abajo' | 'der' | 'arriba' = 'abajo', espejo = false) { const l = new Lienzo(24, 48); persona(l, 0, 0, a, { dir }); f.pegar(l, x - 12, yPie - 46, espejo); }
function farol(f: Lienzo, x: number, y: number, alto = 40) { f.capsula(x, y, x, y + alto, 0.9, 'metal', 0.36, 0.3); f.zona(x - 3, y - 7, x + 3, y, 'oro', (xx, yy) => 0.9 - 0.1 * Math.abs(xx - x) - 0.03 * (y - yy)); f.poli([[x - 4, y - 7], [x, y - 11], [x + 4, y - 7]], 'metal', 0.35); f.rect(x - 3.5, y, 7, 1, c('metal', 2)); foco(f, x, y - 2, 30, 26, 1.5); }
function cortina(f: Lienzo, x: number, y: number, w: number, h: number, rampa: string) { f.zona(x, y, x + w - 1, y + h - 1, rampa, (xx, yy) => 0.5 + 0.22 * Math.sin((xx - x) * 1.25 + 0.6 * Math.sin(yy * 0.08)) - 0.12 * ((xx - x) / w) - 0.08 * ((yy - y) / h)); f.capsula(x - 2, y, x + w + 1, y, 1, 'oro', 0.7, 0.3); }
function escalones(f: Lienzo, x0: number, x1: number, yTop: number, n: number, paso: number, rampa: string, haciaDer = true) { for (let i = 0; i < n; i++) { const y = yTop + i * paso, a = haciaDer ? x0 : x0 + i * 5, b = haciaDer ? x1 - (n - 1 - i) * 5 : x1; f.zona(a, y, b, y + paso, rampa, (xx, yy) => (yy - y < 1.6 ? 0.74 : 0.44) - 0.18 * ((xx - a) / (b - a + 1))); } }
function tejado(f: Lienzo, p: number[][], rampa: string, t = 0.6) { const x0 = Math.min(...p.map((q) => q[0])), x1 = Math.max(...p.map((q) => q[0])), y0 = Math.min(...p.map((q) => q[1])); f.poli(p, rampa, (x, y) => { const fila = Math.floor((y - y0) / 2.8), u = (x + (fila % 2) * 2.4) / 4.8, fx = u - Math.floor(u), fy = (y - y0) / 2.8 - fila; return t - 0.3 * ((x - x0) / (x1 - x0 + 1)) + 0.14 * Math.sin(fx * Math.PI) - 0.16 * fy + 0.06 * (fbm(x * 0.2, y * 0.2, 5) - 0.5); }); }
function dado(f: Lienzo, x: number, y: number, s: number, cara: number, rampa = 'hueso') { f.zona(x, y, x + s, y + s, rampa, (xx, yy) => 0.88 - 0.2 * ((xx - x) / s) - 0.12 * ((yy - y) / s)); const P: Record<number, number[][]> = { 1: [[0.5, 0.5]], 2: [[0.25, 0.25], [0.75, 0.75]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]] }; for (const [u, v] of P[cara]) f.elipse(x + u * s + 0.25, y + v * s + 0.25, Math.max(0.5, s * 0.09), Math.max(0.5, s * 0.09), c('sombra', 1)); }
const GRIS: Aspecto = { piel: 'piedra', pelo: 'pizarra', camisa: 'pizarra', pantalon: 'piedra', zapato: 'pizarra' };

// ================= CIUDAD
function puerta_ciudad(): Escena {
  const f = new Lienzo(W, H); cielo(f, 100, 401, 0.42, 0.98);
  // muralla desigual con almenas, más alta a la derecha
  const alt = (x: number) => 54 - 16 * (x / W) + 4 * Math.sin(x * 0.03);
  sillares(f, 0, 30, W - 1, 146, 'arena', 402, 0.6, 10, 22, (x, y) => y > alt(x) + (Math.floor((x + 6) / 12) % 2 ? 0 : 7));
  f.matiz(0, 30, W, 116, (x, y) => (y > alt(x) ? -1.2 * ((y - alt(x)) / 100) : 0));
  // torreones a los lados de la puerta
  for (const [x, w, top] of [[128, 30, 22], [198, 34, 12]]) { sillares(f, x, top, x + w, 146, 'arena', 403 + x, 0.68, 9, 16, (xx, yy) => yy > top + (Math.floor((xx - x) / 6) % 2 ? 0 : 6)); f.zona(x + w * 0.4, top + 24, x + w * 0.6, top + 40, 'sombra', () => 0.1); f.matiz(x + w - 8, top, 8, 146 - top, () => -1.4); }
  arco(f, 178, 146, 22, 76, 'piedra', 'sombra', 0.16); f.zona(158, 96, 198, 146, 'arena', (x, y) => (y > 120 ? 0.5 + 0.2 * ((y - 120) / 26) : null)); // calle al otro lado
  for (let i = 0; i < 7; i++) f.rect(159 + i * 6.3, 70, 1.4, 22 + 3 * Math.abs(3 - i) * -1 + 9, c('metal', 2)); // rastrillo alzado
  f.zona(160, 60, 196, 68, 'papel', (x) => 0.85 - 0.004 * (x - 160)); f.fina(164, 64, 192, 64, c('sombra', 4));
  // carteles de «se busca» por la muralla
  { const r = azar(404); for (let i = 0; i < 9; i++) { const x = 234 + r() * 72, y = 50 + r() * 44; rotulo(f, x, y, 9 + r() * 4, 11 + r() * 4, 'papel', 2); } }
  rotulo(f, 86, 98, 30, 26, 'hueso', 4); f.capsula(101, 124, 101, 146, 1.2, 'madera', 0.5, 0.3); // tablón de tasas
  tierra(f, 146, 'arena', 405, 0.4, 0.72);
  // diligencia aparcada a la izquierda
  f.zona(18, 116, 68, 146, 'vino', (x, y) => 0.58 - 0.2 * ((x - 18) / 50) - 0.1 * ((y - 116) / 30) + 0.06 * Math.sin(y * 1.4)); f.zona(14, 112, 72, 117, 'cuero', (x) => 0.55 - 0.004 * (x - 14)); f.zona(26, 121, 40, 134, 'oro', () => 0.7); f.rect(32.5, 121, 1, 13, c('cuero', 1));
  for (const cx of [28, 58]) { f.elipse(cx, 150, 9, 9, c('cuero', 2)); f.elipse(cx, 150, 7, 7, c('madera', 4)); f.elipse(cx, 150, 1.6, 1.6, c('cuero', 1)); for (let a = 0; a < 6; a++) f.fina(cx, 150, cx + 7 * Math.cos(a * 1.047), 150 + 7 * Math.sin(a * 1.047), c('cuero', 2)); } sombraSuelo(f, 43, 160, 34, 4);
  return fin(f, 2, 0.4, 0, 146, [[14, 146, 60, 16]]);
}
function plaza_gremio(): Escena {
  const f = new Lienzo(W, H); cielo(f, 96, 411, 0.4, 0.96);
  // la Torre: torcida, con siete ventanas
  f.poli([[94, 146], [98, 14], [118, 10], [124, 146]], 'pizarra', (x, y) => 0.66 - 0.3 * ((x - 94) / 30) + 0.1 * (fbm(x * 0.3, y * 0.1, 412) - 0.5) - (Math.floor(y / 9) % 2 ? 0.04 : 0)); f.poli([[92, 16], [108, -14], [124, 12]], 'magia', (x) => 0.6 - 0.02 * (x - 92));
  for (let i = 0; i < 7; i++) { const y = 26 + i * 15, x = 103 + 5 * Math.sin(i * 1.9); f.zona(x, y, x + 5, y + 7, 'oro', () => 0.8); f.rect(x + 2.2, y, 0.8, 7, c('sombra', 1)); }
  // el Gremio: frontón, columnas y escudo
  sillares(f, 130, 40, 192, 146, 'hueso', 413, 0.7, 9, 18); tejado(f, [[124, 42], [161, 18], [198, 42]], 'teja', 0.62); f.zona(126, 40, 196, 44, 'piedra', (x) => 0.8 - 0.004 * (x - 126));
  for (const x of [136, 150, 172, 186]) columna(f, x, 44, 146, 3.2, 'hueso');
  arco(f, 161, 94, 9, 48, 'piedra'); hojas(f, 161, 94, 9, 48, 'cuero'); f.elipse(161, 32, 5, 5, c('oro', 5)); f.elipse(161, 32, 3.4, 3.4, c('carmin', 4));
  f.zona(138, 94, 184, 146, 'piedra', (x, y) => { const k = Math.floor((y - 94) / 5); return Math.abs(x - 161) < 22 + k * 0.6 ? (y - 94 - k * 5 < 1.4 ? 0.82 : 0.56) - 0.14 * ((x - 138) / 46) : null; }); // escalinata
  // el Templo: cúpula y trece dados en el frontón
  sillares(f, 194, 52, 238, 146, 'arena', 414, 0.66, 9, 16); f.zona(196, 14, 236, 52, 'verdegris', (x, y) => { const u = (x - 216) / 20, v = (y - 52) / 34; return u * u + v * v <= 1 ? 0.66 - 0.3 * u + 0.2 * v + 0.06 * Math.sin(u * 14) : null; }); f.capsula(216, 6, 216, 16, 0.8, 'oro', 0.7, 0.3);
  for (let i = 0; i < 13; i++) dado(f, 196 + i * 3.1, 54 + (i % 2), 2.4, 1 + ((i * 5) % 6)); arco(f, 213, 146, 12, 62, 'piedra', 'sombra', 0.14); hojas(f, 213, 146, 12, 62, 'vino');
  // casas a los lados: calle del mercado y taberna
  casa(f, 0, 70, 44, 76, 'calido', 'teja', 4); f.zona(44, 84, 76, 146, 'sombra', (x, y) => 0.2 + 0.25 * ((y - 84) / 62)); casa(f, 62, 78, 30, 68, 'arena', 'pizarra', -3); f.zona(46, 110, 74, 146, 'arena', (x, y) => 0.42 + 0.22 * ((y - 110) / 36)); rotulo(f, 50, 88, 18, 8, 'papel', 1);
  casa(f, 238, 76, 46, 70, 'calido', 'teja', -4); puerta(f, 246, 100, 22, 44, 'cuero'); f.capsula(272, 92, 284, 92, 0.8, 'metal', 0.4, 0.3); f.zona(274, 93, 286, 104, 'madera', (x) => 0.6 - 0.02 * (x - 274)); f.bola(280, 99, 3.4, 2.6, 'pizarra', 0.4, 0.3); f.poli([[277, 96], [278.4, 93.4], [279.4, 96.4]], 'pizarra', 0.4); f.poli([[281, 96.4], [282.4, 93.4], [283.4, 96]], 'pizarra', 0.4); // rótulo del gato
  casa(f, 284, 64, 40, 82, 'arena', 'pizarra', 3); ventana(f, 296, 92, 12, 14); ventana(f, 8, 92, 12, 14);
  // adoquinado y estatua de bronce
  losas(f, 146, 'calido', 415, 0.42, 0.74, 9);
  f.zona(142, 142, 180, 158, 'piedra', (x, y) => (y < 146 ? 0.8 : 0.56) - 0.16 * ((x - 142) / 38)); f.zona(148, 136, 174, 143, 'piedra', (x) => 0.7 - 0.008 * (x - 148));
  { const l = new Lienzo(24, 48); persona(l, 0, 0, { piel: 'oliva', pelo: 'oliva', camisa: 'verdegris', pantalon: 'oliva', zapato: 'oliva', ancho: 5, alto: 44 }, { dir: 'abajo', brazo: true }); f.pegar(l, 149, 90); }
  rotulo(f, 153, 147, 16, 7, 'oro', 1); sombraSuelo(f, 162, 160, 26, 4); farol(f, 20, 108, 40); farol(f, 300, 108, 40);
  return fin(f, 2.4, 2.2, 0, 145);
}
function mercado(): Escena {
  const f = new Lienzo(W, H); cielo(f, 80, 421, 0.45, 0.95);
  casa(f, -10, 30, 96, 116, 'calido', 'teja', 5); casa(f, 232, 54, 64, 92, 'arena', 'pizarra', -4); casa(f, 150, 44, 86, 102, 'calido', 'teja', 3); casa(f, 288, 36, 50, 110, 'calido', 'teja', 4);
  puerta(f, 252, 96, 24, 48, 'vino'); rotulo(f, 250, 82, 28, 9, 'papel', 1); f.elipse(264, 74, 4, 4, c('hueso', 6)); for (const [a, b] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) f.elipse(264 + a, 74 + b, 0.6, 0.6, c('sombra', 1));
  // toldos de puestos
  for (const [x, w, rp, y] of [[30, 66, 'carmin', 92], [182, 60, 'tela', 86]] as [number, number, string, number][]) { f.capsula(x, y, x, 146, 1, 'madera', 0.5, 0.3); f.capsula(x + w, y + 4, x + w, 146, 1, 'madera', 0.4, 0.3); f.poli([[x - 4, y], [x + w + 4, y + 4], [x + w + 6, y + 14], [x - 6, y + 10]], rp, (xx, yy) => 0.6 + 0.2 * Math.sin(xx * 0.9) - 0.01 * (yy - y) - 0.2 * ((xx - x) / w)); }
  // espadas con historia (izquierda)
  mostrador(f, 36, 128, 60, 18, 'madera'); for (let i = 0; i < 6; i++) { const x = 44 + i * 8.4; f.capsula(x, 106, x + 1.6, 128, 0.8, 'metal', 0.72, 0.4); f.capsula(x - 2.4, 123, x + 4, 122.4, 0.7, 'oro', 0.6, 0.3); } f.bola(70, 113, 2.2, 1.4, 'carmin', 0.3, 0.2);
  // capas y botas (derecha)
  f.capsula(190, 100, 236, 102, 0.8, 'madera', 0.5, 0.3); for (const [x, rp] of [[196, 'vino'], [208, 'bosque'], [220, 'pizarra']] as [number, string][]) f.poli([[x - 5, 102], [x + 5, 102], [x + 7, 136], [x - 7, 136]], rp, (xx, yy) => 0.56 - 0.2 * ((xx - x) / 7) + 0.1 * Math.sin(xx * 1.6 + yy * 0.2)); f.capsula(230, 102, 230, 108, 0.6, 'metal', 0.5, 0.3);
  for (const x of [194, 206]) { f.zona(x, 138, x + 6, 146, 'cuero', (xx) => 0.5 - 0.04 * (xx - x)); f.zona(x, 143, x + 9, 146, 'cuero', () => 0.4); }
  // montón de saldos con el yelmo abollado
  mostrador(f, 138, 140, 46, 10, 'cuero'); f.zona(150, 128, 170, 142, 'metal', (x, y) => { const u = (x - 160) / 10, v = (y - 142) / 14; return u * u + v * v <= 1 ? 0.7 - 0.3 * u + 0.25 * v - (Math.abs(x - 164) < 2 && y < 136 ? 0.2 : 0) : null; }); f.zona(155, 136, 165, 141, 'sombra', () => 0.08); f.px(318, 277, c('oro', 7)); f.px(324, 277, c('oro', 7));
  f.bola(142, 138, 4, 3, 'cuero', 0.5, 0.3); f.capsula(174, 132, 182, 140, 0.9, 'metal', 0.6, 0.4);
  losas(f, 146, 'calido', 422, 0.42, 0.72, 9); sombraSuelo(f, 66, 150, 34, 3); farol(f, 124, 104, 42);
  return fin(f, -2.2, 0.7, 0, 148, [[36, 146, 62, 6], [136, 146, 50, 8]]);
}
function callejon(): Escena {
  const f = new Lienzo(W, H); cielo(f, 60, 431, 0.4, 0.8, 'noche', false); estrellas(f, 40, 432, 60);
  // dos filas de fachadas estrechas que se inclinan una hacia otra
  for (const [x, y, w, pared, tj, t] of [[-6, 20, 74, 'pizarra', 'pizarra', 6], [60, 34, 60, 'calido', 'teja', -4], [116, 26, 58, 'arena', 'pizarra', 5], [168, 40, 54, 'calido', 'teja', -5], [216, 24, 64, 'arena', 'teja', 4], [274, 36, 56, 'pizarra', 'pizarra', -6]] as [number, number, number, string, string, number][]) casa(f, x, y, w, 146 - y, pared, tj, t);
  f.matiz(0, 0, W, 146, () => -1); // anochece
  // rótulos de aseguradoras, cada uno a su altura
  for (const [x, y, w, rp] of [[42, 44, 34, 'oro'], [80, 58, 30, 'papel'], [118, 46, 40, 'hueso']] as [number, number, number, string][]) { f.capsula(x + 2, y - 5, x + w - 2, y - 5, 0.7, 'metal', 0.4, 0.3); rotulo(f, x, y, w, 14, rp, 2, 'carmin'); }
  for (const [x, y] of [[20, 96], [140, 100], [292, 98], [196, 62]]) { ventana(f, x, y, 12, 14); foco(f, x + 6, y + 8, 18, 16, 1.4); }
  f.zona(182, 114, 198, 146, 'carmin', (x, y) => 0.5 - 0.02 * (x - 182) - 0.004 * (y - 114)); f.zona(180, 110, 200, 115, 'carmin', () => 0.66); f.rect(185, 122, 10, 1.4, c('sombra', 1)); f.fina(184, 122, 196, 124, c('metal', 5)); // buzón soldado
  puerta(f, 238, 96, 26, 48, 'madera'); rotulo(f, 234, 82, 34, 9, 'papel', 1); farol(f, 228, 92, 20); farol(f, 100, 100, 46);
  losas(f, 146, 'pizarra', 433, 0.3, 0.6, 9); f.matiz(0, 146, W, 54, (x, y) => 1.2 * Math.max(0, 1 - Math.hypot((x - 100) / 60, (y - 160) / 30)));
  return fin(f, -2.6, 1.9, 2.6, 148);
}
function septima(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'calido', 441, 0.5, 0.3);
  // barra con jarras, toneles detrás y el gato en la repisa
  estante(f, 118, 40, 104, 56, 442, false); for (let i = 0; i < 4; i++) barril(f, 124 + i * 24, 74, 18, 22);
  mostrador(f, 118, 100, 104, 40, 'madera'); for (const x of [128, 142, 190, 206]) { f.zona(x, 93, x + 5, 100, 'metal', (xx) => 0.7 - 0.06 * (xx - x)); f.fina(x + 5, 95, x + 7, 97, c('metal', 4)); }
  rotulo(f, 164, 48, 30, 14, 'papel', 2);
  f.zona(250, 118, 292, 121, 'madera', (x) => 0.7 - 0.004 * (x - 250)); f.bola(271, 111, 9, 6.4, 'pizarra', 0.42, 0.3); f.bola(262, 106, 4.4, 4, 'pizarra', 0.46, 0.3); f.poli([[258.6, 103.6], [259.8, 99.6], [261.8, 103]], 'pizarra', 0.4); f.poli([[262.6, 103], [264.6, 99.6], [265.6, 103.6]], 'pizarra', 0.4); f.px(521, 211, c('oro', 7)); f.px(526, 211, c('oro', 7)); f.capsula(279, 114, 288, 108, 1.1, 'pizarra', 0.4, 0.3);
  ventana(f, 36, 52, 34, 36); f.zona(38, 54, 68, 86, 'noche', (x, y) => 0.5 + 0.2 * ((y - 54) / 32)); f.rect(52, 52, 2, 38, c('cuero', 2)); f.rect(36, 69, 36, 2, c('cuero', 2));
  // mesas: una con Vera, otra con el aprendiz
  mesa(f, 62, 132, 30, 20); mesa(f, 228, 130, 34, 20); f.zona(240, 124, 245, 130, 'metal', () => 0.7);
  for (const x of [240, 300]) { f.capsula(x, 20, x, 40, 0.5, 'metal', 0.3, 0.2); f.zona(x - 4, 40, x + 4, 46, 'oro', () => 0.85); foco(f, x, 44, 50, 40, 1.6); }
  return fin(f, 2, 2.6, 2.6, 142, [[118, 138, 106, 6]]);
}
function lonja(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'arena', 451, 0.6, 0.36);
  // pared forrada de mapas que no coinciden
  { const r = azar(452); for (let i = 0; i < 9; i++) { const x = 40 + (i % 3) * 37 + r() * 4, y = 58 + Math.floor(i / 3) * 21 + r() * 3, w = 30, h = 17; f.rect(x - 1, y - 1, w + 2, h + 2, c('cuero', 1)); f.zona(x, y, x + w - 1, y + h - 1, 'papel', (xx, yy) => 0.84 - 0.1 * ((xx - x) / w) + 0.08 * (fbm(xx * 0.3, yy * 0.3, i) - 0.5)); f.zona(x + 2, y + 2, x + w - 3, y + h - 3, i % 2 ? 'hierba' : 'oliva', (xx, yy) => (fbm(xx * 0.16 + i * 9, yy * 0.2, 453 + i) > 0.52 ? 0.62 : null)); f.zona(x + 2, y + 2, x + w - 3, y + h - 3, 'agua', (xx, yy) => (fbm(xx * 0.16 + i * 9, yy * 0.2, 453 + i) < 0.4 ? 0.7 : null)); f.elipse(x + 6 + r() * 18, y + 4 + r() * 9, 0.9, 0.9, c('carmin', 4)); } }
  // tarima del subastador con atril y martillo
  f.zona(150, 136, 216, 142, 'madera', (x, y) => (y < 138 ? 0.8 : 0.5) - 0.003 * (x - 150)); f.zona(196, 112, 212, 138, 'madera', (x) => 0.62 - 0.02 * (x - 196)); f.poli([[192, 112], [216, 108], [216, 112], [192, 116]], 'madera', 0.78); f.capsula(200, 107, 208, 105, 1.4, 'cuero', 0.5, 0.3);
  // globo terráqueo con la cara oculta en blanco
  f.capsula(251, 140, 251, 128, 1, 'cuero', 0.5, 0.3); f.zona(244, 138, 258, 141, 'cuero', () => 0.5); f.bola(251, 116, 12, 12, 'agua', 0.6, 0.36); f.zona(239, 104, 263, 128, 'hierba', (x, y) => (Math.hypot(x - 251, y - 116) < 11.6 && x < 252 && fbm(x * 0.2, y * 0.2, 455) > 0.5 ? 0.6 : null)); f.zona(252, 104, 263, 128, 'papel', (x, y) => (Math.hypot(x - 251, y - 116) < 11.6 ? 0.88 - 0.03 * (x - 252) : null)); f.capsula(240, 104, 262, 128, 0.5, 'oro', 0.7, 0.3);
  ventana(f, 276, 48, 28, 40, true); for (const x of [20, 300]) barril(f, x - 8, 118, 16, 22);
  { const r = azar(456); for (let i = 0; i < 6; i++) { const x = 270 + r() * 30, y = 124 + r() * 12; f.capsula(x, y, x + 14, y - 3 + r() * 6, 1.4, 'papel', 0.8, 0.3); } }
  return fin(f, -2, 0.2, 2.2);
}
function faro(): Escena {
  const f = new Lienzo(W, H);
  // linterna del faro: ventanal corrido al mar y lente enorme
  cielo(f, 110, 461, 0.36, 0.9, 'noche', false); estrellas(f, 70, 462, 90); agua(f, [[0, 96], [320, 96], [320, 140], [0, 140]]); f.matiz(0, 96, W, 44, (x, y) => 1.6 * Math.max(0, 1 - Math.abs(x - 190 - (y - 96) * 0.4) / (10 + (y - 96) * 0.5)));
  for (let i = 0; i <= 8; i++) { const x = i * 40; f.zona(x - 3, 0, x + 3, 140, 'metal', (xx) => 0.36 - 0.05 * (xx - x)); } f.zona(0, 0, W - 1, 12, 'metal', (x, y) => 0.3 + 0.01 * y); f.zona(0, 120, W - 1, 142, 'pizarra', (x, y) => 0.44 - 0.006 * (y - 120) + 0.08 * (fbm(x * 0.2, y * 0.3, 463) - 0.5)); f.fina(0, 120, W, 120, c('pizarra', 6));
  // lente de Fresnel sobre su pedestal
  f.zona(178, 92, 206, 142, 'metal', (x, y) => 0.5 - 0.2 * ((x - 178) / 28) - 0.004 * (y - 92)); f.zona(172, 88, 212, 93, 'metal', (x) => 0.7 - 0.006 * (x - 172));
  f.zona(168, 36, 216, 90, 'oro', (x, y) => { const u = (x - 192) / 24, v = (y - 63) / 27; if (u * u + v * v > 1) return null; const d = Math.hypot(u, v); return 0.86 - 0.3 * d + 0.12 * Math.sin(d * 22) - (fbm(x * 0.4, y * 0.4, 464) > 0.56 ? 0.3 : 0); }); foco(f, 192, 63, 90, 70, 1.6);
  // mesa de cartas náuticas
  mesa(f, 234, 118, 54, 24); for (const [x, y] of [[240, 112], [258, 110], [270, 114]]) { f.poli([[x, y + 4], [x + 16, y], [x + 18, y + 6], [x + 2, y + 10]], 'papel', (xx) => 0.86 - 0.01 * (xx - x)); f.fina(x + 3, y + 6, x + 14, y + 3, c('agua', 2)); } rotulo(f, 244, 100, 30, 12, 'papel', 3, 'agua');
  barril(f, 30, 116, 18, 26); f.capsula(60, 142, 78, 96, 1, 'madera', 0.5, 0.3); // catalejo apoyado
  losas(f, 142, 'pizarra', 465, 0.3, 0.58, 6);
  return fin(f, 2.8, 2.9, 2.4, 144);
}
function pension(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'vino', 471, 0.46, 0.28);
  mostrador(f, 60, 116, 150, 24, 'cuero'); f.zona(176, 128, 198, 131, 'papel', (x) => 0.9 - 0.01 * (x - 176)); f.zona(176, 131, 198, 133, 'carmin', () => 0.4); // libro de huéspedes
  // tablero de llaves, casi vacío
  f.rect(128, 94, 44, 38, c('cuero', 1)); f.zona(130, 96, 170, 130, 'madera', (x, y) => 0.6 - 0.004 * (x - 130) + 0.08 * (fbm(x * 0.3, y, 472) - 0.5)); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const x = 135 + i * 7.6, y = 101 + j * 10; f.elipse(x, y, 0.8, 0.8, c('metal', 2)); if ((i * 3 + j * 5) % 7 === 0) { f.capsula(x, y + 1, x, y + 6, 0.6, 'oro', 0.7, 0.3); f.elipse(x, y + 1.6, 1.3, 1.3, c('oro', 5)); } }
  // escalera a los cuartos y puerta de Vera
  escalones(f, 262, 320, 60, 9, 9, 'madera', false); f.capsula(262, 44, 316, 124, 1.2, 'cuero', 0.5, 0.3);
  puerta(f, 222, 86, 30, 56, 'madera'); f.zona(230, 92, 244, 100, 'papel', () => 0.88); f.fina(232, 96, 242, 96, c('sombra', 4)); f.elipse(237, 80, 4, 4, c('oro', 4)); f.fina(236, 78, 238, 82, c('sombra', 1));
  cuadro(f, 22, 52, 24, 30, 'bosque', (l) => busto(l, 34, 64, 1.2, 'metal')); f.capsula(100, 20, 100, 44, 0.5, 'metal', 0.3, 0.2); f.zona(95, 44, 105, 50, 'oro', () => 0.86); foco(f, 100, 50, 60, 50, 1.8);
  f.zona(20, 150, 300, 190, 'carmin', (x, y) => { const u = (x - 160) / 140, v = (y - 170) / 20; return u * u + v * v <= 1 ? 0.42 + 0.14 * Math.sin(x * 0.5) * Math.sin(y * 0.7) - 0.1 * (u * u + v * v) : null; }); // alfombra raída
  return fin(f, -2.4, 1.1, 2.6, 142, [[58, 138, 154, 4]]);
}

// ================= GREMIO
function puertaSala(f: Lienzo, x: number, y: number, w: number, h: number, rampa = 'cuero', placa = true) { puerta(f, x, y, w, h, rampa); if (placa) { f.zona(x + 3, y - 9, x + w - 4, y - 4, 'oro', (xx) => 0.75 - 0.01 * (xx - x)); f.fina(x + 5, y - 6.5, x + w - 6, y - 6.5, c('sombra', 3)); } }
function vestibulo(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'hueso', 501, 0.62, 11, 24); f.matiz(0, 0, W, 40, (_x, y) => -2 * (1 - y / 40));
  for (const x of [8, 66, 124, 196, 256, 312]) columna(f, x, 14, 142, 5, 'hueso');
  for (const x of [28, 84, 220, 276]) puertaSala(f, x, 92, 24, 50);
  // ventanilla única: un hueco con reja alzada y mostrador
  f.zona(142, 84, 180, 140, 'sombra', (x, y) => 0.14 + 0.1 * ((y - 84) / 56)); f.zona(138, 80, 184, 85, 'cuero', (x) => 0.6 - 0.004 * (x - 138)); f.degH(138, 84, 4, 58, 'cuero', 0.6, 0.4); f.degH(180, 84, 4, 58, 'cuero', 0.44, 0.26); for (let i = 0; i < 6; i++) f.rect(145 + i * 6, 85, 1.2, 8, c('metal', 3)); rotulo(f, 140, 66, 42, 11, 'oro', 1);
  // máquina de turnos y marcador
  f.zona(196, 122, 212, 142, 'carmin', (x) => 0.56 - 0.02 * (x - 196)); f.zona(198, 116, 210, 123, 'metal', () => 0.6); f.capsula(212, 126, 217, 122, 0.8, 'metal', 0.6, 0.3); f.zona(200, 128, 207, 131, 'papel', () => 0.9); rotulo(f, 192, 96, 26, 12, 'sombra', 0); f.zona(202, 99, 208, 105, 'fuego', () => 0.8);
  // la cola de héroes, con telarañas
  figura(f, 120, 146, GRIS, 'der'); figura(f, 132, 148, { ...GRIS, camisa: 'metal', sombrero: 'pizarra' }, 'der'); for (let a = 0; a < 4; a++) f.fina(118, 106, 110 + a * 3, 96, c('hueso', 4));
  losas(f, 142, 'hueso', 502, 0.46, 0.8, 8); f.zona(120, 150, 200, 199, 'carmin', (x, y) => (Math.abs(x - 160) < 26 + (y - 150) * 0.35 ? 0.46 - 0.003 * (y - 150) + 0.05 * Math.sin(y * 1.3) : null));
  for (const x of [50, 270]) { f.capsula(x, 0, x, 30, 0.5, 'metal', 0.3, 0.2); f.zona(x - 6, 30, x + 6, 36, 'oro', () => 0.86); foco(f, x, 36, 60, 46, 1.4); }
  return fin(f, 1.8, 1.4, 2);
}
function registro(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'oliva', 511, 0.46, 0.26);
  // tres armarios: original (vacío), copia y copia de la copia
  for (let i = 0; i < 3; i++) { const x = 30 + i * 31; f.rect(x - 1, 50, 28, 92, c('cuero', 1)); if (i === 0) f.zona(x + 1, 52, x + 24, 140, 'sombra', (xx, yy) => 0.14 + 0.001 * (yy - 52)); else libros(f, x + 2, 54, 22, 86, 512 + i, 12); f.degH(x, 50, 2, 92, 'madera', 0.7, 0.5); f.zona(x + 4, 44, x + 22, 49, 'oro', () => 0.7); }
  // escritorio con tintero oficial y el libro mayor en su atril
  mesa(f, 200, 122, 40, 20); f.zona(214, 114, 220, 122, 'vino', () => 0.5);
  f.capsula(259, 142, 259, 122, 1.4, 'cuero', 0.5, 0.3); f.poli([[238, 124], [280, 112], [282, 100], [240, 110]], 'papel', (x, y) => 0.9 - 0.004 * (x - 238) - (Math.abs(x - 260 - (124 - y) * 0.1) < 0.6 ? 0.3 : 0)); for (let i = 0; i < 4; i++) { f.fina(243, 116 - i * 2.4, 257, 112 - i * 2.4, c('sombra', 4)); f.fina(263, 110.4 - i * 2.4, 277, 106.4 - i * 2.4, c('sombra', 4)); }
  // montañas de legajos
  { const r = azar(513); for (let i = 0; i < 14; i++) { const x = 284 + r() * 24, y = 138 - i * 3.2; f.zona(x - 9, y, x + 9, y + 3, i % 3 ? 'papel' : 'hueso', (xx) => 0.84 - 0.02 * (xx - x + 9)); } for (let i = 0; i < 8; i++) { const x = 136 + r() * 12, y = 138 - i * 3; f.zona(x - 8, y, x + 8, y + 3, 'papel', (xx) => 0.8 - 0.02 * (xx - x + 8)); } }
  ventana(f, 150, 44, 26, 34, true); f.capsula(230, 20, 230, 50, 0.5, 'metal', 0.3, 0.2); f.zona(224, 50, 236, 56, 'verdegris', () => 0.8); foco(f, 230, 58, 64, 60, 1.8);
  return fin(f, -1.8, 2.4, 2.8);
}
function examenes(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'calido', 521, 0.56, 0.34);
  // pizarra con el temario
  f.rect(56, 52, 108, 58, c('madera', 2)); f.zona(60, 56, 159, 105, 'bosque', (x, y) => 0.26 + 0.1 * (fbm(x * 0.05, y * 0.08, 522) - 0.5)); for (let i = 0; i < 5; i++) f.fina(66, 64 + i * 8, 110 + ((i * 37) % 40), 64 + i * 8, c('hueso', 6)); f.zona(120, 78, 150, 98, 'hueso', (x, y) => (Math.abs(Math.hypot(x - 135, y - 88) - 8) < 0.7 || (Math.abs(x - 135) < 0.6 && y > 96) ? 0.9 : null)); f.zona(56, 108, 164, 111, 'madera', () => 0.7);
  mesa(f, 196, 124, 50, 20); f.zona(204, 118, 216, 124, 'papel', () => 0.9); f.zona(226, 116, 230, 124, 'carmin', () => 0.5); // mesa del examinador
  // reloj de arena gigante
  f.zona(274, 88, 296, 142, 'madera', (x, y) => (y < 92 || y > 138 ? 0.7 - 0.01 * (x - 274) : null)); f.zona(276, 92, 294, 138, 'cielo', (x, y) => { const m = 1.2 + 8 * Math.abs((y - 115) / 23); return Math.abs(x - 285) < m ? 0.9 - 0.03 * (x - 276) : null; }); f.zona(278, 118, 292, 138, 'arena', (x, y) => (Math.abs(x - 285) < (y - 122) * 0.42 ? 0.7 : null));
  // pupitres acuchillados en primer término
  for (const x of [30, 78, 126]) { f.poli([[x, 180], [x + 40, 178], [x + 44, 188], [x - 2, 190]], 'madera', (xx, yy) => 0.72 - 0.004 * (xx - x) + 0.1 * (fbm(xx * 0.3, yy * 1.5, x) - 0.5)); f.zona(x, 190, x + 42, 199, 'madera', (xx) => 0.4 - 0.003 * (xx - x)); f.fina(x + 8, 183, x + 20, 185, c('cuero', 1)); f.fina(x + 24, 182, x + 30, 186, c('cuero', 1)); }
  ventana(f, 220, 48, 30, 36, true);
  return fin(f, 2.2, 3.3, 2.2, 142, [[26, 176, 148, 24]]);
}
function despacho(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'vino', 531, 0.5, 0.3);
  // galería de retratos de colegiados, todos en la misma pose
  for (let i = 0; i < 4; i++) { const x = 40 + i * 26, y = 44 + (i % 2) * 5; cuadro(f, x, y, 18, 26, i % 2 ? 'tela' : 'bosque', (l) => busto(l, x + 9, y + 11, 1, ['metal', 'oro', 'carmin', 'hueso'][i], i % 2 ? 'hueso' : 'cuero')); }
  // escritorio descomunal con un solo papel
  f.zona(222, 122, 296, 127, 'madera', (x, y) => 0.84 - 0.003 * (x - 222) - 0.03 * (y - 122)); f.zona(224, 127, 294, 152, 'cuero', (x, y) => { const p = Math.abs(((x - 224) % 23) - 11.5) > 9 || Math.abs(y - 139.5) > 10; return (p ? 0.5 : 0.4) - 0.003 * (x - 224); }); sombraSuelo(f, 258, 153, 42, 4); f.zona(250, 119, 262, 123, 'papel', () => 0.92); f.zona(253, 117, 259, 120, 'hueso', () => 0.7);
  // ventanal con el escudo del Gremio y un sillón
  f.rect(146, 36, 56, 76, c('cuero', 1)); f.zona(149, 39, 198, 108, 'cielo', (x, y) => 0.6 + 0.3 * ((y - 39) / 70)); for (const x of [165, 182]) f.rect(x, 39, 1.4, 70, c('cuero', 2)); f.rect(149, 72, 50, 1.4, c('cuero', 2)); f.elipse(174, 58, 8, 8, c('oro', 5)); f.elipse(174, 58, 5.6, 5.6, c('carmin', 4)); cortina(f, 140, 34, 10, 82, 'carmin'); cortina(f, 198, 34, 10, 82, 'carmin');
  f.zona(268, 86, 292, 122, 'carmin', (x, y) => { const u = (x - 280) / 12; return Math.abs(u) <= 1 - 0.1 * Math.max(0, (96 - y) / 10) ** 2 ? 0.5 - 0.2 * u + 0.06 * Math.sin(y * 0.9) : null; });
  f.zona(20, 146, 300, 196, 'tela', (x, y) => { const u = (x - 160) / 140, v = (y - 171) / 25; return u * u + v * v <= 1 ? 0.4 + 0.1 * Math.sin(x * 0.4) * Math.sin(y * 0.5) + (u * u + v * v > 0.8 ? 0.16 : 0) : null; });
  return fin(f, -2.2, 0.5, 2.6, 142, [[220, 140, 78, 14]]);
}
function practicas(): Escena {
  const f = new Lienzo(W, H); cielo(f, 70, 541, 0.44, 0.94);
  sillares(f, 0, 50, W - 1, 146, 'arena', 542, 0.6, 10, 22, (x, y) => y > 56 + 3 * Math.sin(x * 0.05) + (Math.floor((x + 4) / 12) % 2 ? 0 : 6)); f.matiz(0, 50, W, 96, (_x, y) => -1.2 * ((y - 50) / 96));
  // tablón de inscripciones con papeletas
  f.capsula(62, 138, 62, 146, 1.2, 'madera', 0.5, 0.3); f.capsula(98, 138, 98, 146, 1.2, 'madera', 0.4, 0.3); f.rect(58, 94, 44, 44, c('cuero', 1)); f.zona(60, 96, 99, 135, 'madera', (x, y) => 0.6 + 0.1 * (fbm(x * 0.2, y * 0.9, 543) - 0.5)); { const r = azar(544); for (let i = 0; i < 9; i++) { const x = 62 + (i % 3) * 12 + r() * 2, y = 99 + Math.floor(i / 3) * 12 + r() * 2; f.zona(x, y, x + 9, y + 8, 'papel', (xx) => 0.92 - 0.01 * (xx - x)); f.elipse(x + 4.5, y + 1, 0.6, 0.6, c('carmin', 4)); } }
  // muñecos de paja y armero
  for (const [x, t] of [[214, 0.66], [230, 0.54]]) { f.capsula(x, 146, x, 126, 1, 'madera', 0.4, 0.3); f.bola(x, 126, 5, 9, 'arena', t, 0.3); f.bola(x, 113, 3.6, 3.6, 'arena', t + 0.06, 0.3); f.capsula(x - 8, 122, x + 8, 122, 1.4, 'arena', t, 0.3); f.fina(x - 3, 122, x + 2, 130, c('cuero', 1)); }
  puertaSala(f, 264, 98, 24, 46, 'cuero'); for (let i = 0; i < 4; i++) { const x = 16 + i * 8; f.capsula(x, 144, x + 2, 100, 0.8, 'madera', 0.5, 0.3); f.poli([[x + 0.6, 100], [x + 2, 92], [x + 3.6, 100]], 'metal', 0.7); }
  tierra(f, 146, 'arena', 545, 0.42, 0.72); f.zona(110, 152, 236, 176, 'arena', (x, y) => { const u = (x - 173) / 62, v = (y - 164) / 11; const d = u * u + v * v; return d <= 1 && d > 0.86 ? 0.9 : null; }); // círculo de combate
  return fin(f, 2.6, 2.7, 0, 148);
}
function sotano(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'pizarra', 551, 0.3, 10, 20);
  // montañas de copias rosas
  for (const [cx, alto, an] of [[150, 76, 60], [196, 56, 40], [108, 48, 34]]) f.zona(cx - an, 142 - alto - 4, cx + an, 142, 'carmin', (x, y) => { const m = (142 - y) / alto, borde = an * (1 - m ** 1.4) * (0.92 + 0.12 * fbm(y * 0.4, cx, 552)); if (Math.abs(x - cx) > borde || m > 1) return null; const hoja = Math.floor(y / 1.6); return 0.74 - 0.2 * ((x - cx) / an) + 0.14 * (ruido(hoja * 3.3, cx, 553) - 0.5) - (y / 1.6 - hoja < 0.2 ? 0.12 : 0); });
  { const r = azar(554); for (let i = 0; i < 12; i++) { const x = 70 + r() * 170, y = 146 + r() * 10; f.poli([[x, y], [x + 8, y - 1.6], [x + 10, y + 2], [x + 2, y + 3.6]], 'carmin', 0.84); } }
  // estantes de objetos perdidos
  estante(f, 222, 84, 58, 58, 555, false); f.bola(236, 94, 5, 4, 'metal', 0.6, 0.3); f.poli([[231, 92], [228, 86], [233, 90]], 'hueso', 0.8); f.poli([[241, 92], [244, 86], [239, 90]], 'hueso', 0.8); for (let i = 0; i < 5; i++) f.bola(254 + i * 5, 96 + (i % 2), 2.2, 2.8, 'cuero', 0.5, 0.3); f.poli([[230, 108], [244, 108], [244, 120], [237, 124]], 'tela', 0.5); rotulo(f, 256, 108, 14, 10, 'papel', 2);
  // boca de la carbonera, con la cuerda
  f.zona(258, 28, 298, 66, 'sombra', (x, y) => (Math.hypot((x - 278) / 20, (y - 47) / 19) < 1 ? 0.06 + 0.1 * ((y - 28) / 38) : null)); f.zona(254, 24, 302, 70, 'piedra', (x, y) => { const d = Math.hypot((x - 278) / 20, (y - 47) / 19); return d >= 1 && d < 1.2 ? 0.6 - 0.004 * (x - 254) : null; }); f.capsula(274, 50, 268, 140, 0.8, 'arena', 0.6, 0.3); f.zona(240, 120, 300, 142, 'sombra', (x, y) => (y > 142 - 20 * Math.exp(-(((x - 272) / 18) ** 2)) ? 0.16 + 0.1 * fbm(x * 0.6, y * 0.6, 556) : null));
  puerta(f, 28, 98, 24, 44, 'cuero'); f.rect(44, 116, 7, 2, c('metal', 4));
  tierra(f, 142, 'pizarra', 557, 0.24, 0.5); antorcha(f, 80, 70); foco(f, 80, 66, 60, 50, 2);
  return fin(f, -2.8, 1.6, 3, 144);
}

// ================= TORRE
function porteria(): Escena {
  const f = new Lienzo(W, H); cielo(f, 60, 601, 0.3, 0.7, 'magia', false); estrellas(f, 50, 602, 70);
  // base de la Torre: muro curvo que se estrecha hacia arriba
  sillares(f, 0, 0, W - 1, 146, 'pizarra', 603, 0.5, 10, 22, (x, y) => Math.abs(x - 160) < 118 + (y - 0) * 0.16 + 6 * Math.sin(y * 0.04)); f.matiz(0, 0, W, 146, (x) => -2.2 * Math.abs((x - 160) / 150) ** 2);
  for (const [x, y, w] of [[66, 24, 14], [92, 44, 12], [74, 62, 10], [228, 30, 12], [246, 58, 12]]) { f.zona(x, y, x + w, y + w * 1.4, 'oro', (xx, yy) => (yy > y + w * 0.5 || Math.hypot(xx - x - w / 2, yy - y - w / 2) < w / 2 ? 0.8 - 0.02 * (yy - y) : null)); f.rect(x + w / 2 - 0.4, y, 0.8, w * 1.4, c('sombra', 1)); foco(f, x + w / 2, y + w * 0.7, 16, 16, 1.2); }
  // la puerta parlante: cara tallada, nariz con aldaba
  arco(f, 160, 146, 21, 88, 'piedra', 'cuero', 0.4); f.zona(141, 60, 179, 146, 'cuero', (x, y) => { const q = y > 79 ? Math.abs(x - 160) : Math.hypot(x - 160, y - 79); if (q >= 20) return null; const t = ((x - 140) / 40) * 5, fx = t - Math.floor(t); return 0.5 - 0.2 * ((x - 160) / 20) + 0.1 * Math.sin(fx * Math.PI) + 0.1 * (fbm(x * 1.1, y * 0.1, 604) - 0.5); });
  for (const s of [-1, 1]) { f.bola(160 + s * 8, 84, 4, 2.6, 'hueso', 0.8, 0.2); f.elipse(160 + s * 8 + 1, 84.4, 1.3, 1.3, c('sombra', 0)); f.capsula(160 + s * 12, 78, 160 + s * 4, 80.4, 0.9, 'cuero', 0.24, 0.2); }
  f.bola(160, 98, 4.2, 6, 'cuero', 0.62, 0.3); f.zona(154, 102, 166, 110, 'oro', (x, y) => { const d = Math.hypot(x - 160, y - 105); return d < 5 && d > 3.2 ? 0.75 - 0.03 * (x - 154) : null; }); f.poli([[148, 120], [172, 120], [168, 126], [152, 126]], 'sombra', 0.12); for (let i = 0; i < 4; i++) f.rect(151 + i * 5.4, 120, 3, 2.4, c('hueso', 6));
  // buzón de hechizos devueltos, zumbando
  f.zona(214, 116, 236, 146, 'magia', (x, y) => 0.44 - 0.01 * (x - 214) - 0.002 * (y - 116)); f.zona(212, 112, 238, 117, 'magia', () => 0.62); f.rect(218, 124, 14, 1.6, c('sombra', 1)); for (const [x, y] of [[240, 108], [208, 104], [244, 122]]) { f.px(x * 2, y * 2, 243); f.px(x * 2 + 1, y * 2 + 1, 245); f.px(x * 2 + 3, y * 2, 241); }
  losas(f, 146, 'pizarra', 605, 0.3, 0.58, 8); antorcha(f, 120, 86); antorcha(f, 200, 86); foco(f, 160, 100, 80, 70, 1.4);
  return fin(f, 2.4, 0.9, 2.8, 148);
}
function escalera(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 146, 'pizarra', 611, 0.4, 10, 20); f.matiz(0, 0, W, 146, (x, y) => -1.6 * (1 - y / 146) - 1.2 * Math.abs((x - 160) / 160));
  // tramos imposibles: suben, giran, bajan y vuelven
  const tramo = (x0: number, y0: number, n: number, dx: number, dy: number, rp = 'piedra') => { for (let i = 0; i < n; i++) { const x = x0 + i * dx, y = y0 + i * dy; f.zona(Math.min(x, x + dx * 2.2), y, Math.max(x, x + dx * 2.2), y + 5.4, rp, (xx, yy) => (yy - y < 1.6 ? 0.82 : 0.5) - 0.01 * Math.abs(xx - x)); } };
  tramo(112, 140, 9, 9, -5); tramo(196, 96, 8, -9, -5); tramo(126, 58, 7, 9, -4.4); tramo(190, 30, 5, -9, 4.4, 'pizarra'); tramo(240, 120, 6, -8, -4.6, 'pizarra'); tramo(60, 122, 6, 8, -4.6, 'pizarra');
  f.zona(104, 20, 108, 146, 'piedra', (x) => 0.6 - 0.06 * (x - 104)); f.zona(214, 20, 218, 146, 'piedra', (x) => 0.5 - 0.06 * (x - 214));
  // retrato que sigue con la mirada
  cuadro(f, 20, 50, 24, 34, 'vino', (l) => { busto(l, 32, 64, 1.3, 'pizarra', 'hueso'); l.px(60, 126, 1); l.px(66, 126, 1); });
  for (const x of [86, 236]) antorcha(f, x, 76);
  losas(f, 146, 'pizarra', 612, 0.3, 0.6, 8); foco(f, 160, 120, 90, 60, 1.4);
  return fin(f, -3, 2.2, 2.8, 148);
}
function biblioteca(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'pizarra', 621, 0.4, 0.22);
  libros(f, 20, 14, 98, 126, 622, 13); libros(f, 250, 14, 50, 126, 623, 13);
  f.capsula(96, 140, 110, 20, 1, 'madera', 0.6, 0.3); f.capsula(108, 140, 122, 20, 1, 'madera', 0.5, 0.3); for (let i = 0; i < 9; i++) f.capsula(97.4 + i * 1.5, 128 - i * 12.4, 109.4 + i * 1.5, 128 - i * 12.4, 0.7, 'madera', 0.56, 0.3); // escalera de mano
  // atril con el libro encadenado
  f.capsula(156, 142, 156, 128, 1.6, 'cuero', 0.5, 0.3); f.zona(146, 140, 166, 143, 'cuero', () => 0.5); f.poli([[140, 128], [172, 124], [172, 128], [140, 132]], 'madera', 0.74);
  f.poli([[142, 127], [156, 123], [156, 113], [142, 117]], 'carmin', (x) => 0.5 - 0.01 * (x - 142)); f.poli([[156, 123], [170, 121], [170, 111], [156, 113]], 'carmin', (x) => 0.4 - 0.01 * (x - 156)); f.poli([[144, 125], [155, 122], [155, 115], [144, 118]], 'papel', 0.86); for (let i = 0; i < 5; i++) f.poli([[157 + i * 2.6, 121.6], [158.6 + i * 2.6, 121.2], [157.8 + i * 2.6, 118.6]], 'hueso', 0.9); f.px(326, 232, c('fuego', 6)); f.px(334, 230, c('fuego', 6));
  for (let i = 0; i < 6; i++) f.elipse(172 + i * 2.6, 128 + Math.sin(i) * 1.6 + i * 2, 1.2, 1, c('metal', 3 + (i % 2)));
  // fichero
  f.zona(200, 104, 240, 142, 'madera', (x, y) => 0.6 - 0.004 * (x - 200) - 0.002 * (y - 104)); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { f.rect(202 + i * 9.6, 106 + j * 9, 8.4, 7.6, c('cuero', 2)); f.rect(205 + i * 9.6, 109 + j * 9, 3, 1.4, c('oro', 5)); } f.rect(221, 115, 8.4, 7.6, c('sombra', 1)); f.zona(222, 113, 229, 117, 'papel', () => 0.9);
  f.capsula(180, 10, 180, 40, 0.5, 'metal', 0.3, 0.2); f.zona(174, 40, 186, 47, 'magia', () => 0.86); foco(f, 180, 50, 80, 70, 1.8);
  return fin(f, 2.2, 1.7, 2.8);
}
function laboratorio(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'verdegris', 631, 0.34, 10, 20); f.matiz(0, 0, W, 50, (_x, y) => -1.8 * (1 - y / 50));
  // banco de alambiques
  mostrador(f, 50, 122, 112, 20, 'cuero');
  for (const [x, rp, s] of [[66, 'hierba', 1], [92, 'magia', 1.2], [128, 'agua', 0.9], [148, 'fuego', 0.8]] as [number, string, number][]) { f.bola(x, 112 - 2 * s, 7 * s, 8 * s, 'cielo', 0.74, 0.3); f.zona(x - 6 * s, 112 - 2 * s, x + 6 * s, 112 + 6 * s, rp, (xx, yy) => (((xx - x) / (7 * s)) ** 2 + ((yy - 112 + 2 * s) / (8 * s)) ** 2 < 0.86 ? 0.66 - 0.03 * (xx - x) : null)); f.capsula(x, 104 - 8 * s, x, 96 - 10 * s, 1.4 * s, 'cielo', 0.74, 0.3); }
  f.capsula(66, 82, 92, 80, 0.8, 'oro', 0.6, 0.3); f.capsula(92, 76, 128, 88, 0.8, 'oro', 0.6, 0.3); f.capsula(128, 86, 148, 90, 0.8, 'oro', 0.55, 0.3);
  estante(f, 50, 26, 110, 44, 632, false); { const r = azar(633); for (let i = 0; i < 11; i++) { const x = 56 + i * 9.4; f.zona(x, 60 - 6 - r() * 6, x + 5, 60, ['carmin', 'hierba', 'magia', 'agua', 'oro'][i % 5], (xx) => 0.66 - 0.05 * (xx - x)); } }
  // caldero que se remueve solo
  f.zona(176, 136, 216, 146, 'fuego', (x, y) => (fbm(x * 0.5, y * 0.6, 634) > 0.46 ? 0.7 : null)); f.bola(196, 128, 20, 14, 'sombra', 0.5, 0.36); f.zona(178, 114, 214, 120, 'hierba', (x, y) => (((x - 196) / 18) ** 2 + ((y - 117) / 3) ** 2 <= 1 ? 0.7 + 0.2 * Math.sin(x * 0.9) : null)); f.capsula(204, 96, 198, 118, 1, 'madera', 0.6, 0.3); for (const [x, y] of [[188, 108], [202, 104], [194, 100]]) f.elipse(x, y, 1.6, 1.6, c('hierba', 6)); foco(f, 196, 132, 46, 30, 1.6);
  // el trozo de pared demasiado limpio
  f.zona(246, 72, 282, 142, 'verdegris', (x, y) => 0.4 + 0.02 * Math.sin(y * 0.2)); f.fina(246, 72, 246, 142, c('verdegris', 2)); f.fina(282, 72, 282, 142, c('verdegris', 2));
  puerta(f, 2, 96, 12, 46, 'cuero'); antorcha(f, 228, 70); losas(f, 142, 'verdegris', 635, 0.26, 0.54, 7);
  return fin(f, -2.4, 2.9, 2.8, 144, [[48, 140, 116, 6]]);
}
function observatorio(): Escena {
  const f = new Lienzo(W, H); cielo(f, 120, 641, 0.2, 0.6, 'noche', false); estrellas(f, 110, 642, 260);
  for (const [x, y] of [[120, 30], [150, 22], [176, 34], [140, 52], [200, 26], [108, 60], [190, 58], [226, 44], [96, 40], [168, 66], [214, 70], [132, 76], [240, 30]]) { f.px(x * 2, y * 2, c('oro', 7)); f.px(x * 2 + 1, y * 2, c('oro', 6)); f.px(x * 2, y * 2 + 1, c('oro', 6)); }
  // cúpula abierta: dos gajos de cobre a los lados
  f.zona(0, 0, W - 1, 140, 'verdegris', (x, y) => { const d = Math.hypot((x - 160) / 170, (y - 140) / 140); if (d > 1 && y < 140) return 0.3; if (Math.abs(x - 160) < 70 + (140 - y) * 0.02 || y > 140) return null; return 0.5 - 0.24 * ((x - 160) / 160) + 0.06 * Math.sin(d * 40) + 0.08 * (fbm(x * 0.2, y * 0.2, 643) - 0.5); });
  f.zona(0, 112, W - 1, 142, 'pizarra', (x, y) => (Math.abs(x - 160) < 70 ? (y > 126 ? 0.4 - 0.004 * (y - 126) : null) : 0.4 - 0.004 * (y - 112))); f.fina(90, 126, 230, 126, c('pizarra', 6));
  // telescopio de latón apuntando al horizonte
  f.capsula(206, 142, 206, 112, 2.4, 'metal', 0.5, 0.3); f.poli([[194, 142], [218, 142], [210, 132], [202, 132]], 'metal', 0.44); f.capsula(180, 122, 232, 82, 6.4, 'oro', 0.6, 0.34); f.capsula(226, 86, 240, 76, 8, 'oro', 0.66, 0.34); f.capsula(180, 122, 172, 128, 3, 'oro', 0.5, 0.3); f.elipse(206, 104, 4, 4, c('metal', 3));
  // mesa de cartas celestes
  mesa(f, 248, 118, 48, 24); f.poli([[250, 116], [292, 112], [294, 118], [252, 122]], 'noche', 0.6); for (let i = 0; i < 9; i++) f.px(506 + i * 9, 232 - (i % 3) * 3, c('oro', 7)); cuadro(f, 254, 86, 34, 22, 'noche', (l) => { for (let i = 0; i < 13; i++) l.px(512 + ((i * 17) % 60), 176 + ((i * 11) % 38), c('hueso', 7)); });
  f.bola(46, 126, 12, 14, 'cuero', 0.5, 0.3); f.zona(34, 138, 58, 142, 'cuero', () => 0.36); // butaca
  losas(f, 142, 'pizarra', 644, 0.24, 0.5, 7);
  return fin(f, 2.8, 0.3, 2.4, 144);
}

// ================= TEMPLO
function atrio(): Escena {
  const f = new Lienzo(W, H); cielo(f, 70, 701, 0.46, 0.96);
  sillares(f, 40, 24, 280, 146, 'arena', 702, 0.66, 10, 22); tejado(f, [[30, 28], [160, -8], [290, 28]], 'verdegris', 0.6); f.zona(34, 24, 286, 30, 'piedra', (x) => 0.82 - 0.001 * (x - 34));
  for (let i = 0; i < 13; i++) dado(f, 70 + i * 14, 34 + 2 * Math.sin(i * 1.3), 9, 1 + ((i * 5 + 2) % 6), 'hueso');
  for (const x of [56, 112, 208, 264]) columna(f, x, 48, 146, 7, 'hueso');
  arco(f, 160, 146, 19, 84, 'piedra'); hojas(f, 160, 146, 19, 84, 'vino'); dado(f, 148, 104, 6, 1, 'oro'); dado(f, 166, 104, 6, 1, 'oro');
  // puestos de profetas: cajas, carteles y un cepillo
  for (const [x, rp] of [[204, 'tela'], [232, 'oliva'], [256, 'vino']] as [number, string][]) figura(f, x, 150, { pelo: 'hueso', barba: 'hueso', camisa: rp, pantalon: rp, falda: true }, 'abajo');
  rotulo(f, 214, 100, 34, 12, 'papel', 2, 'carmin'); f.capsula(231, 112, 231, 120, 0.7, 'madera', 0.5, 0.3);
  rotulo(f, 70, 104, 34, 14, 'hueso', 2, 'carmin'); f.capsula(74, 118, 74, 146, 1, 'madera', 0.5, 0.3); f.zona(64, 138, 84, 148, 'madera', (x) => 0.6 - 0.01 * (x - 64));
  f.zona(276, 122, 294, 148, 'madera', (x) => 0.6 - 0.02 * (x - 276)); f.rect(280, 126, 10, 1.4, c('sombra', 1)); f.zona(274, 119, 296, 123, 'oro', () => 0.7);
  losas(f, 146, 'arena', 703, 0.46, 0.78, 9); casa(f, -30, 60, 60, 86, 'calido', 'teja', 4); casa(f, 290, 54, 60, 92, 'calido', 'pizarra', -4);
  return fin(f, -2, 1.3, 0, 148);
}
function nave(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'arena', 711, 0.42, 11, 22); f.matiz(0, 0, W, 142, (x, y) => -1.6 * (1 - y / 142));
  for (const x of [30, 100, 240, 296]) columna(f, x, 0, 142, 7, 'arena');
  // vidriera de los dados y altar con trece dados de piedra
  f.zona(146, 4, 194, 44, 'oro', (x, y) => { const q = y > 22 ? Math.abs(x - 170) : Math.hypot(x - 170, y - 22); if (q > 20) return null; const cx = Math.floor((x - 146) / 8), cy = Math.floor(y / 8); return [0.9, 0.6, 0.75][(cx + cy) % 3]; }); for (let i = 0; i < 6; i++) f.rect(146 + i * 8, 4, 0.8, 40, c('sombra', 1)); for (let i = 0; i < 5; i++) f.rect(150, 6 + i * 8, 40, 0.8, c('sombra', 1)); foco(f, 170, 60, 80, 80, 1.8);
  f.zona(136, 76, 204, 92, 'hueso', (x, y) => (y < 80 ? 0.88 : 0.6) - 0.002 * (x - 136)); f.zona(144, 92, 196, 142, 'hueso', (x) => 0.56 - 0.003 * (x - 144)); for (let i = 0; i < 12; i++) dado(f, 139 + i * 5.3, 68 - (i % 2) * 3, 4.4, 6, 'piedra'); f.zona(198, 62, 206, 76, 'carmin', (x, y) => 0.5 + 0.1 * Math.sin(x * 1.5 + y * 0.3));
  // pila de agua bendita y lampadario de velas
  f.capsula(122, 142, 122, 128, 3, 'piedra', 0.6, 0.3); f.bola(122, 124, 12, 5.4, 'piedra', 0.66, 0.3); f.zona(112, 120, 132, 124, 'agua', (x, y) => (((x - 122) / 10) ** 2 + ((y - 122) / 2) ** 2 <= 1 ? 0.76 : null));
  f.capsula(241, 142, 241, 122, 1, 'metal', 0.4, 0.3); f.zona(228, 120, 254, 123, 'metal', () => 0.5); for (let i = 0; i < 6; i++) { const x = 230 + i * 4.4; f.rect(x, 114, 1.4, 6, c('hueso', 6)); f.px(Math.round(x * 2 + 1), 226, 236); f.px(Math.round(x * 2 + 1), 225, 238); } foco(f, 241, 114, 34, 28, 2);
  // reja de la cripta
  arco(f, 84, 142, 13, 52, 'piedra'); for (let i = 0; i < 5; i++) f.rect(74 + i * 5, 94, 1.2, 48, c('metal', 2)); f.rect(72, 112, 24, 1.4, c('metal', 2));
  losas(f, 142, 'arena', 712, 0.36, 0.7, 8);
  for (const [x, w] of [[20, 46], [224, 46]]) for (let j = 0; j < 1; j++) f.zona(x, 186 + j * 18, x + w + 30, 199, 'cuero', (xx, yy) => (yy < 189 ? 0.6 : 0.36) - 0.002 * (xx - x)); // bancos
  return fin(f, 2, 2, 2.6, 144, [[18, 183, 80, 17], [222, 183, 80, 17]]);
}
function claustro(): Escena {
  const f = new Lienzo(W, H); cielo(f, 60, 721, 0.48, 0.96);
  sillares(f, 0, 30, W - 1, 142, 'arena', 722, 0.64, 10, 22); tejado(f, [[0, 34], [0, 18], [W, 12], [W, 34]], 'teja', 0.58);
  // arquería con capiteles de dado
  for (let i = 0; i < 5; i++) { const cx = 50 + i * 56; arco(f, cx, 112, 20, 60, 'piedra', 'sombra', 0.2); f.zona(cx - 19, 96, cx + 19, 112, 'arena', (x, y) => 0.4 + 0.012 * (y - 96)); if (i < 4) { columna(f, cx + 28, 70, 112, 4, 'hueso'); dado(f, cx + 23.5, 62, 9, 1 + ((i * 3 + 1) % 6), 'hueso'); } }
  f.zona(0, 112, W - 1, 142, 'arena', (x, y) => 0.6 - 0.006 * (y - 112) + 0.1 * (fbm(x * 0.2, y * 0.3, 723) - 0.5)); f.fina(0, 112, W, 112, c('arena', 7));
  // huerto: tierra, pozo y bancal de lechugas
  f.zona(0, 142, W - 1, H - 1, 'hierba', (x, y) => 0.4 + 0.24 * ((y - 142) / 58) + 0.18 * (fbm(x * 0.07, y * 0.15, 724) - 0.5) + 0.08 * (fbm(x * 0.6, y * 0.6, 725) - 0.5)); f.matiz(0, 142, W, 8, (_x, y) => -1.6 * (1 - (y - 142) / 8));
  f.zona(168, 144, 242, 162, 'tierra', (x, y) => 0.36 + 0.1 * (fbm(x * 0.3, y * 0.5, 726) - 0.5) - (Math.floor((x - 168) / 12) !== Math.floor((x - 167) / 12) ? 0.1 : 0)); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const x = 176 + i * 12, y = 149 + j * 8; f.bola(x, y, 4, 3, 'hierba', 0.74, 0.3); f.bola(x - 1, y - 0.6, 2, 1.6, 'hierba', 0.9, 0.2); if ((i + j) % 2) { f.bola(x + 4, y + 1.6, 1.3, 1, 'arena', 0.6, 0.3); f.px((x + 5) * 2, (y + 1) * 2, c('hueso', 7)); } }
  f.zona(40, 126, 76, 152, 'piedra', (x, y) => { const u = (x - 58) / 18; return Math.abs(u) <= 1 ? 0.66 - 0.26 * u - 0.006 * (y - 126) - (Math.floor(y / 6) !== Math.floor((y - 0.6) / 6) ? 0.12 : 0) : null; }); f.zona(42, 123, 74, 129, 'sombra', (x, y) => (((x - 58) / 16) ** 2 + ((y - 126) / 3) ** 2 <= 1 ? 0.1 : null)); f.capsula(42, 126, 42, 102, 1.2, 'madera', 0.5, 0.3); f.capsula(74, 126, 74, 102, 1.2, 'madera', 0.4, 0.3); f.capsula(40, 102, 76, 102, 1.4, 'madera', 0.6, 0.3); f.fina(58, 103, 58, 122, c('arena', 4));
  { const r = azar(727); for (let i = 0; i < 40; i++) { const x = r() * W, y = 164 + r() * 34; f.px(Math.round(x * 2), Math.round(y * 2), c(r() < 0.5 ? 'hueso' : 'carmin', 6)); } }
  return fin(f, -2.6, 2.5, 0, 144, [[166, 142, 78, 22], [38, 142, 40, 12]]);
}
function cripta(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'pizarra', 731, 0.22, 10, 20);
  // nichos a oscuras
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { const x = 122 + i * 30, y = 62 + j * 40; f.zona(x, y, x + 24, y + 30, 'sombra', (xx, yy) => (yy > y + 8 || Math.hypot(xx - x - 12, yy - y - 10) < 12 ? 0.05 + 0.002 * (yy - y) : null)); if ((i + j) % 2) f.zona(x + 3, y + 20, x + 21, y + 28, 'pizarra', (xx) => 0.34 - 0.004 * (xx - x)); }
  f.zona(250, 96, 294, 146, 'piedra', (x, y) => (y > 104 || Math.hypot(x - 272, (y - 108) * 1.6) < 22 ? 0.3 - 0.003 * (x - 250) + 0.06 * (fbm(x * 0.3, y * 0.3, 732) - 0.5) : null)); for (let i = 0; i < 4; i++) f.fina(258, 112 + i * 7, 286 - (i % 2) * 6, 112 + i * 7, c('pizarra', 1));
  // escalera de bajada con algo de luz de la nave, y la puerta con su tope
  escalones(f, 0, 44, 86, 7, 8, 'pizarra', true); f.matiz(0, 60, 110, 140, (x, y) => 1.8 * Math.max(0, 1 - Math.abs(x - 20 - (y - 80) * 0.5) / (16 + (y - 80) * 0.24)) * (y > 76 ? 1 : 0));
  f.zona(46, 78, 60, 142, 'cuero', (x, y) => 0.3 - 0.01 * (x - 46)); for (let i = 0; i < 3; i++) f.rect(46, 88 + i * 20, 14, 1.4, c('metal', 2));
  tierra(f, 142, 'pizarra', 733, 0.16, 0.38); f.matiz(100, 0, 220, 200, () => -0.8);
  return fin(f, 3, 3.1, 3.2, 144);
}
function campanario(): Escena {
  const f = new Lienzo(W, H); cielo(f, 130, 741, 0.4, 0.96);
  // ciudad abajo, pequeña, vista entre los pilares
  { const r = azar(742); for (let i = 0; i < 26; i++) { const x = r() * W, w = 8 + r() * 14, h = 8 + r() * 18; f.zona(x, 128 - h, x + w, 132, r() < 0.5 ? 'calido' : 'arena', (xx, yy) => 0.6 - 0.02 * (xx - x) - 0.004 * (yy - 128 + h)); f.poli([[x - 1, 128 - h], [x + w / 2, 122 - h - r() * 4], [x + w + 1, 128 - h]], r() < 0.6 ? 'teja' : 'pizarra', 0.5); } }
  agua(f, [[0, 96], [110, 100], [110, 108], [0, 110]]); f.zona(0, 130, W - 1, 142, 'calido', (x, y) => 0.5 - 0.01 * (y - 130));
  // pilares y arcos del campanario
  for (const x of [0, 108, 206, 300]) sillares(f, x, 0, x + 20, 146, 'arena', 743 + x, 0.62, 9, 14); sillares(f, 0, 0, W - 1, 22, 'arena', 744, 0.5, 9, 18); f.matiz(0, 22, W, 10, (_x, y) => -1.8 * (1 - (y - 22) / 10));
  sillares(f, 0, 128, W - 1, 146, 'arena', 745, 0.56, 9, 18, (x) => !(x > 20 && x < 108) || true); f.fina(0, 128, W, 128, c('arena', 7));
  // la campana muda
  f.capsula(128, 30, 192, 30, 2.4, 'madera', 0.5, 0.3); f.capsula(160, 30, 160, 42, 1.6, 'metal', 0.4, 0.3);
  f.zona(128, 40, 192, 112, 'oro', (x, y) => { const v = (y - 40) / 68, m = 10 + 20 * v ** 1.7 + (v > 0.9 ? 3 : 0); const u = (x - 160) / m; return Math.abs(u) <= 1 ? 0.62 - 0.34 * u + 0.1 * Math.sin(v * 9) - (v > 0.92 ? 0.14 : 0) : null; }); f.zona(136, 108, 184, 113, 'sombra', (x, y) => (((x - 160) / 24) ** 2 + ((y - 111) / 2.4) ** 2 <= 1 ? 0.1 : null));
  // veleta con forma de dado
  f.capsula(250, 60, 250, 22, 0.8, 'metal', 0.4, 0.3); dado(f, 240, 24, 14, 1, 'oro'); f.poli([[258, 44], [272, 40], [258, 36]], 'metal', 0.6); f.fina(232, 40, 246, 40, c('metal', 3));
  losas(f, 146, 'arena', 746, 0.44, 0.74, 7); escalones(f, 0, 26, 150, 4, 6, 'arena', true);
  return fin(f, -3, 0.6, 0, 148);
}

// ================= COFRADÍA
function merceria(): Escena {
  const f = new Lienzo(W, H); interior(f, 140, 'carmin', 801, 0.5, 0.3);
  // cajonera de botones, cientos de cajoncitos
  f.zona(38, 68, 122, 132, 'madera', (x, y) => 0.62 - 0.003 * (x - 38)); for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) { const x = 40 + i * 8.2, y = 70 + j * 8.8; f.rect(x, y, 7, 7.4, c('cuero', 2 + ((i + j) % 2))); f.elipse(x + 3.5, y + 3.8, 1, 1, c(['hueso', 'oro', 'carmin', 'tela'][(i * 3 + j) % 4], 6)); } f.zona(36, 132, 124, 142, 'cuero', (x) => 0.4 - 0.002 * (x - 36));
  // mostrador con telas e hilos
  mostrador(f, 130, 118, 62, 24, 'madera'); for (const [x, rp] of [[136, 'tela'], [146, 'oro'], [156, 'hierba']] as [number, string][]) { f.zona(x, 110, x + 7, 118, rp, (xx) => 0.66 - 0.05 * (xx - x)); f.zona(x - 1, 109, x + 8, 110.6, 'madera', () => 0.7); } f.capsula(170, 116, 188, 112, 2, 'vino', 0.56, 0.3);
  // maniquí «modelo oficinista»
  f.capsula(213, 142, 213, 126, 1, 'madera', 0.5, 0.3); f.zona(206, 140, 220, 143, 'madera', () => 0.5); f.poli([[204, 104], [222, 104], [226, 138], [200, 138]], 'sombra', (x, y) => 0.36 - 0.02 * (x - 204) + 0.08 * Math.sin(x * 1.3 + y * 0.2)); f.bola(213, 96, 4.4, 5, 'hueso', 0.7, 0.3); f.zona(208.6, 93.6, 217.4, 96.4, 'sombra', () => 0.1); rotulo(f, 202, 146, 22, 7, 'papel', 1);
  cortina(f, 254, 88, 28, 54, 'vino'); f.zona(250, 84, 286, 89, 'cuero', (x) => 0.6 - 0.004 * (x - 250));
  ventana(f, 150, 44, 30, 34, true); for (const x of [60, 100]) { f.capsula(x, 20, x, 36, 0.5, 'metal', 0.3, 0.2); f.zona(x - 5, 36, x + 5, 42, 'oro', () => 0.86); foco(f, x, 44, 50, 40, 1.5); }
  return fin(f, 2, 1.2, 2.4, 142, [[128, 138, 66, 6]]);
}
function alcantarillas(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 146, 'musgo', 811, 0.2, 9, 18);
  // cinco bocas de túnel, todas iguales
  for (const [cx, r, y] of [[66, 16, 128], [118, 20, 136], [166, 24, 142], [216, 20, 136], [264, 16, 128]]) arco(f, cx, y, r, r * 2.4, 'musgo', 'sombra', 0.03);
  f.zona(290, 70, 319, 146, 'sombra', (x, y) => 0.04 + 0.001 * (y - 70)); f.zona(286, 66, 290, 146, 'musgo', (x) => 0.4); // túnel del fondo
  escalones(f, 0, 40, 90, 7, 8, 'musgo', true); f.matiz(0, 40, 100, 160, (x, y) => 1.6 * Math.max(0, 1 - Math.abs(x - 16 - (y - 80) * 0.5) / (14 + (y - 80) * 0.2)) * (y > 70 ? 1 : 0));
  // andén y reguero
  f.zona(0, 146, W - 1, H - 1, 'musgo', (x, y) => 0.22 + 0.24 * ((y - 146) / 54) + 0.14 * (fbm(x * 0.1, y * 0.2, 812) - 0.5)); agua(f, [[0, 176], [320, 172], [320, 199], [0, 199]]); f.matiz(0, 172, W, 28, () => -2.4); f.matiz(0, 146, W, 8, (_x, y) => -1.6 * (1 - (y - 146) / 8));
  f.zona(62, 152, 86, 160, 'metal', (x, y) => (Math.floor(x / 3) % 2 ? 0.3 : null)); f.px(150, 306, c('metal', 7)); f.px(152, 307, c('hueso', 7)); f.px(151, 308, c('metal', 6));
  f.bola(238, 152, 5, 3, 'pizarra', 0.4, 0.3); f.bola(232, 151, 2.6, 2.2, 'pizarra', 0.44, 0.3); f.rect(230, 150.4, 4.4, 1, c('sombra', 0)); f.capsula(243, 153, 250, 156, 0.5, 'piel', 0.5, 0.2); // rata con antifaz
  for (const [x, y] of [[40, 30], [150, 20], [250, 36], [200, 60]]) f.zona(x, y, x + 2, y + 14, 'agua', (xx, yy) => ((yy - y) % 5 < 2 ? 0.6 : null));
  return fin(f, -2.8, 2.8, 3, 148, [[0, 174, 320, 26]]);
}
function cofradia(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'pizarra', 821, 0.32, 10, 20); f.matiz(0, 0, W, 60, (_x, y) => -1.6 * (1 - y / 60));
  for (const x of [84, 138, 240]) cortina(f, x - 14, 16, 28, 60, x === 138 ? 'carmin' : 'sombra'); f.elipse(138, 44, 7, 7, c('oro', 5)); f.fina(133, 44, 143, 44, c('sombra', 1)); f.fina(138, 39, 138, 49, c('sombra', 1));
  // botín etiquetado
  for (const [x, y, rp] of [[36, 132, 'oro'], [56, 126, 'oro'], [46, 116, 'oro']] as [number, number, string][]) f.bola(x, y, 8, 7, rp, 0.6, 0.36); f.zona(60, 100, 78, 142, 'carmin', (x, y) => (y > 114 || Math.abs(x - 69) < 8 ? 0.5 - 0.02 * (x - 60) : null)); f.zona(58, 98, 80, 102, 'oro', () => 0.76); for (const x of [34, 50]) { f.capsula(x, 110, x, 96, 0.8, 'oro', 0.7, 0.3); f.px(x * 2, 188, 236); f.px(x * 2, 187, 238); } rotulo(f, 30, 138, 12, 6, 'papel', 1); rotulo(f, 62, 118, 12, 6, 'papel', 1);
  puertaSala(f, 98, 94, 24, 48, 'cuero', true);
  // escalera de mano a la trampilla de los tejados
  f.zona(254, 20, 286, 30, 'noche', (x) => 0.5 + 0.004 * (x - 254)); f.rect(252, 18, 36, 2, c('cuero', 2)); f.px(530, 46, c('hueso', 7)); f.px(552, 52, c('hueso', 7)); f.capsula(262, 142, 264, 24, 1.1, 'madera', 0.6, 0.3); f.capsula(278, 142, 280, 24, 1.1, 'madera', 0.5, 0.3); for (let i = 0; i < 10; i++) f.capsula(262.2 + i * 0.16, 134 - i * 11.4, 278.2 + i * 0.16, 134 - i * 11.4, 0.8, 'madera', 0.56, 0.3);
  // sitial de Doña Sisa y mesa con anillos
  f.zona(180, 92, 204, 142, 'vino', (x, y) => { const u = (x - 192) / 12; return Math.abs(u) <= 1 - 0.12 * Math.max(0, (104 - y) / 12) ** 2 ? 0.46 - 0.2 * u + 0.05 * Math.sin(y) : null; }); mesa(f, 208, 124, 34, 18); for (let i = 0; i < 5; i++) f.elipse(214 + i * 5, 122, 1.4, 1, c('oro', 5 + (i % 2)));
  antorcha(f, 160, 70); antorcha(f, 30, 70); losas(f, 142, 'pizarra', 822, 0.26, 0.56, 7); foco(f, 160, 80, 80, 60, 1.4);
  return fin(f, 2.4, 1.8, 2.8, 144);
}
function camara(): Escena {
  const f = new Lienzo(W, H); sillares(f, 0, 0, W - 1, 142, 'piedra', 831, 0.34, 10, 20); f.matiz(0, 0, W, 60, (_x, y) => -1.8 * (1 - y / 60));
  // la cerradura de los tres unos: placa de bronce, tres ventanitas y platillo
  f.zona(138, 66, 186, 132, 'oro', (x, y) => 0.5 - 0.006 * (x - 138) - 0.002 * (y - 66) + 0.08 * (fbm(x * 0.3, y * 0.3, 832) - 0.5)); for (const [x, y] of [[141, 69], [183, 69], [141, 129], [183, 129]]) f.elipse(x, y, 1.2, 1.2, c('cuero', 2));
  for (let i = 0; i < 3; i++) { f.rect(144 + i * 13, 76, 11, 11, c('sombra', 1)); dado(f, 145.4 + i * 13, 77.4, 8, [4, 6, 2][i], 'hueso'); } f.zona(156, 96, 168, 112, 'sombra', (x, y) => (Math.hypot(x - 162, y - 100) < 4 || (Math.abs(x - 162) < 1.6 && y > 100) ? 0.06 : null));
  f.zona(146, 122, 178, 128, 'metal', (x, y) => (((x - 162) / 16) ** 2 + ((y - 124) / 3.4) ** 2 <= 1 ? 0.6 - 0.01 * (x - 146) : null)); f.capsula(162, 132, 162, 142, 2, 'metal', 0.4, 0.3);
  // cerraduras de prácticas y diplomas con marcos del Gremio
  f.zona(40, 80, 110, 140, 'madera', (x, y) => 0.5 - 0.003 * (x - 40) + 0.08 * (fbm(x * 0.2, y * 0.8, 833) - 0.5)); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const x = 52 + i * 22, y = 94 + j * 26; f.bola(x, y, 7, 8, 'metal', 0.56, 0.36); f.zona(x - 1.4, y - 2, x + 1.4, y + 4, 'sombra', (xx, yy) => (Math.hypot(xx - x, yy - y + 1) < 1.5 || yy > y ? 0.06 : null)); } f.capsula(96, 132, 106, 126, 0.8, 'metal', 0.6, 0.3);
  for (let i = 0; i < 3; i++) cuadro(f, 222 + i * 20, 72 + (i % 2) * 4, 14, 18, 'papel', (l) => { for (let k = 0; k < 3; k++) l.fina(224 + i * 20, 78 + (i % 2) * 4 + k * 4, 234 + i * 20, 78 + (i % 2) * 4 + k * 4, c('sombra', 3)); l.fina(223 + i * 20, 76 + (i % 2) * 4, 235 + i * 20, 78 + (i % 2) * 4, c('carmin', 3)); });
  antorcha(f, 122, 70); antorcha(f, 202, 70); losas(f, 142, 'piedra', 834, 0.28, 0.58, 7); foco(f, 162, 96, 70, 60, 1.6);
  return fin(f, -2.2, 2.3, 2.8, 144);
}
function tejados(): Escena {
  const f = new Lienzo(W, H); cielo(f, 120, 841, 0.24, 0.66, 'noche', false); estrellas(f, 90, 842, 200); f.elipse(60, 30, 11, 11, c('hueso', 7)); f.elipse(64, 27, 9, 9, c('noche', 4));
  // perfil de la ciudad: torre, cúpula, gremio y faro
  f.poli([[96, 110], [99, 34], [111, 30], [115, 110]], 'pizarra', 0.3); f.poli([[94, 36], [105, 16], [116, 32]], 'magia', 0.4); f.zona(102, 50, 106, 56, 'oro', () => 0.8);
  f.zona(130, 70, 170, 110, 'verdegris', (x, y) => (((x - 150) / 20) ** 2 + ((y - 100) / 30) ** 2 <= 1 ? 0.3 - 0.004 * (x - 130) : null)); f.zona(176, 84, 216, 110, 'pizarra', () => 0.28); f.poli([[172, 86], [196, 72], [220, 86]], 'pizarra', 0.34);
  f.zona(26, 60, 32, 110, 'hueso', (x, y) => 0.5 - 0.04 * (x - 26)); f.zona(24, 54, 34, 60, 'oro', () => 0.9); foco(f, 29, 57, 40, 20, 1.6);
  { const r = azar(843); for (let i = 0; i < 30; i++) { const x = r() * W, w = 8 + r() * 14, h = 6 + r() * 16; f.zona(x, 112 - h, x + w, 122, 'pizarra', () => 0.2); if (r() < 0.5) f.px(Math.round((x + w / 2) * 2), Math.round((112 - h / 2) * 2), c('oro', 6)); } }
  // tejados en primer término, a dos aguas torcidas
  tejado(f, [[0, 122], [90, 108], [200, 126], [320, 112], [320, 200], [0, 200]], 'teja', 0.46); f.matiz(0, 100, W, 100, (x, y) => -1.2 + 0.8 * Math.max(0, 1 - Math.abs(y - 150) / 40));
  // chimenea con la boca de la carbonera, trampilla y gato
  f.zona(236, 106, 272, 146, 'teja', (x, y) => 0.44 - 0.006 * (x - 236) - (Math.floor(y / 4) !== Math.floor((y - 0.6) / 4) ? 0.1 : 0)); f.zona(232, 102, 276, 108, 'piedra', (x) => 0.6 - 0.004 * (x - 232)); f.zona(242, 114, 266, 136, 'sombra', (x, y) => 0.04 + 0.002 * (y - 114));
  f.zona(2, 150, 30, 172, 'madera', (x, y) => 0.5 - 0.006 * (x - 2) + 0.06 * Math.sin(x * 1.2)); f.rect(2, 150, 28, 1.4, c('cuero', 1)); f.elipse(24, 162, 1.4, 1.4, c('metal', 4));
  f.zona(150, 128, 170, 140, 'teja', (x) => 0.4 - 0.008 * (x - 150)); f.bola(160, 124, 6, 4.4, 'pizarra', 0.36, 0.3); f.bola(154, 120, 3.2, 3, 'pizarra', 0.4, 0.3); f.poli([[151.4, 118.4], [152.4, 115], [154, 118]], 'pizarra', 0.4); f.poli([[154.6, 118], [156.2, 115], [157, 118.6]], 'pizarra', 0.4); f.px(305, 240, c('oro', 7)); f.px(310, 240, c('oro', 7));
  return fin(f, 3, 1, 2.2, 148, [[234, 140, 40, 8]]);
}
export const ESCENAS4: Record<string, () => Escena> = { puerta_ciudad, plaza_gremio, mercado, callejon, septima, lonja, faro, pension, vestibulo, registro, examenes, despacho, practicas, sotano, porteria, escalera, biblioteca, laboratorio, observatorio, atrio, nave, claustro, cripta, campanario, merceria, alcantarillas, cofradia, camara, tejados };
