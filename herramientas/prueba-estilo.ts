// Pantalla de prueba del estilo «noche azul»: perspectiva oblicua, edificios inclinados, luz ámbar, contornos y tramado.
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { Lienzo, azar, fbm, ruido, K } from './arte/lienzo';
import { R, PALETA } from './arte/paleta';
import { persona, ASPECTOS } from './arte/personajes';
const c = (r: string, i: number) => R[r] + i;
const W = 320, H = 200, f = new Lienzo(W, H);
type P = number[]; type Cara = [P, P, P, P]; // abajo-izq, abajo-der, arriba-der, arriba-izq
const en = (q: Cara, u: number, v: number): P => { const a = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u], b = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; };
const sub = (q: Cara, u0: number, v0: number, u1: number, v1: number): Cara => [en(q, u0, v0), en(q, u1, v0), en(q, u1, v1), en(q, u0, v1)];
const NEGRO = c('noche', 0);
const borde = (q: P[], g = 1.2, col = NEGRO) => q.forEach((p, i) => { const n = q[(i + 1) % q.length]; f.linea(p[0], p[1], n[0], n[1], col, g); });
function muro(q: Cara, t0: number, t1: number, s: number) { const x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1])); f.poli(q, 'noche', (x, y) => t0 + (t1 - t0) * ((x - x0) / (x1 - x0)) * 0.6 + (t1 - t0) * (1 - (y - y0) / (y1 - y0)) * 0.4 + 0.1 * (fbm(x * 0.08, y * 0.1, s) - 0.5) + 0.05 * (fbm(x * 0.7, y * 0.7, s + 1) - 0.5)); }
const viga = (q: Cara, u0: number, v0: number, u1: number, v1: number, g = 1.6) => { const a = en(q, u0, v0), b = en(q, u1, v1); f.linea(a[0], a[1], b[0], b[1], c('noche', 1), g); f.fina(a[0], a[1] - 0.5, b[0], b[1] - 0.5, c('noche', 3)); };
function ventana(q: Cara, u0: number, v0: number, u1: number, v1: number, arco = false, cal = 0.8) {
  const w = sub(q, u0, v0, u1, v1), cx = (w[0][0] + w[2][0]) / 2, yT = Math.min(w[2][1], w[3][1]), yB = Math.max(w[0][1], w[1][1]), an = Math.abs(w[1][0] - w[0][0]);
  f.poli(w, 'oro', (x, y) => { if (arco && y < yT + an * 0.5 && Math.hypot((x - cx) / (an * 0.5), (y - yT - an * 0.5) / (an * 0.5)) > 1) return null; const d = Math.abs(((x * 1.0 + y) % 5 + 5) % 5 - 2.5) < 0.55 || Math.abs(((x - y) % 5 + 5) % 5 - 2.5) < 0.55; return d ? 0.22 : cal - 0.25 * ((y - yT) / (yB - yT)) + 0.14 * (fbm(x * 0.3, y * 0.3, cx) - 0.5); });
  f.poli(w, 'fuego', (x, y) => (!arco || y >= yT + an * 0.5 || Math.hypot((x - cx) / (an * 0.5), (y - yT - an * 0.5) / (an * 0.5)) <= 1) && fbm(x * 0.2, y * 0.2, cx + 7) > 0.62 && !(Math.abs(((x + y) % 5 + 5) % 5 - 2.5) < 0.55 || Math.abs(((x - y) % 5 + 5) % 5 - 2.5) < 0.55) ? 0.72 : null);
  if (!arco) borde(w, 1.3, c('noche', 1)); else { f.linea(w[0][0], w[0][1], w[1][0], w[1][1], c('noche', 1), 1.3); f.linea(w[0][0], w[0][1], w[3][0], w[3][1] + an * 0.4, c('noche', 1), 1.3); f.linea(w[1][0], w[1][1], w[2][0], w[2][1] + an * 0.4, c('noche', 1), 1.3); }
  // resplandor en el muro y en el suelo
  f.matiz(cx - an, yT - 4, an * 2, yB - yT + 8, (x, y) => (f.get(x, y) >= c('noche', 0) && f.get(x, y) <= c('noche', 7) ? 1.3 * Math.max(0, 1 - Math.hypot((x - cx) / an, (y - (yT + yB) / 2) / ((yB - yT) * 0.8))) : 0));
}
function tejas(q: P[], t: number, s: number) { const x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])); f.poli(q, 'noche', (x, y) => { const fila = Math.floor((y - y0) / 3.2), u = (x + (fila % 2) * 3) / 6, fx = u - Math.floor(u), fy = (y - y0) / 3.2 - fila; return t + 0.16 * ((x - x0) / (x1 - x0)) - 0.12 * fy + 0.07 * Math.sin(fx * Math.PI) + 0.06 * (fbm(x * 0.2, y * 0.2, s) - 0.5); }); borde(q, 1.3); }

// ---------- cielo: degradado de casi negro a azul eléctrico, nubes y estrellas
f.zona(0, 0, W - 1, 140, 'noche', (x, y) => 0.16 + 0.62 * (y / 132) ** 1.5 + 0.05 * (fbm(x * 0.02, y * 0.06, 1) - 0.5));
f.zona(0, 20, W - 1, 100, 'noche', (x, y) => { const n = fbm(x * 0.022 + 3, y * 0.07, 9); return n > 0.57 ? 0.34 + 0.5 * (y / 132) ** 1.5 + 0.5 * (n - 0.57) : null; });
{ const r = azar(5); for (let i = 0; i < 90; i++) { const x = Math.round(r() * W * K), y = Math.round(r() * r() * 110 * K), b = r(); f.px(x, y, b > 0.7 ? c('hueso', 7) : c('cielo', 4 + Math.floor(b * 4))); if (b > 0.93) { f.px(x - 1, y, c('cielo', 5)); f.px(x + 1, y, c('cielo', 5)); f.px(x, y - 1, c('cielo', 5)); f.px(x, y + 1, c('cielo', 5)); f.px(x - 2, y, c('noche', 6)); f.px(x + 2, y, c('noche', 6)); f.px(x, y - 2, c('noche', 6)); f.px(x, y + 2, c('noche', 6)); } } }
// luna a medio tapar por la Torre
f.zona(184, 10, 216, 42, 'hueso', (x, y) => { const d = Math.hypot(x - 200, y - 26); return d < 13 ? 0.94 - 0.012 * d - (fbm(x * 0.3, y * 0.3, 4) > 0.6 ? 0.12 : 0) : null; }); f.matiz(160, -10, 80, 72, (x, y) => (Math.hypot(x - 200, y - 26) >= 13 ? 1.6 * Math.max(0, 1 - Math.hypot(x - 200, y - 26) / 36) : 0));
// ---------- lejos: la Torre torcida, la muralla y casas diminutas con luz
f.poli([[196, 126], [204, 22], [220, 18], [228, 126]], 'noche', (x) => 0.2 + 0.006 * (x - 196)); f.poli([[200, 24], [213, -8], [224, 20]], 'noche', 0.14); borde([[196, 126], [204, 22], [220, 18], [228, 126]], 1);
for (let i = 0; i < 6; i++) { const y = 34 + i * 15, x = 207 + 4 * Math.sin(i * 2.1); f.zona(x, y, x + 4, y + 6, 'oro', () => 0.86); f.zona(x, y + 3, x + 4, y + 3.5, 'noche', () => 0.1); }
f.zona(96, 96, 240, 132, 'noche', (x, y) => (y > 104 - 3 * Math.sin(x * 0.04) + (Math.floor(x / 7) % 2 ? 0 : 5) ? 0.3 + 0.1 * (fbm(x * 0.2, y * 0.3, 8) - 0.5) - (Math.floor(y / 5) !== Math.floor((y - 0.6) / 5) ? 0.08 : 0) : null));
{ const r = azar(11); for (let i = 0; i < 7; i++) { const x = 100 + i * 13 + r() * 5, y = 112 + r() * 8; f.poli([[x, y + 14], [x + 9, y + 14], [x + 9, y + 3], [x + 4.5, y - 3], [x, y + 3]], 'noche', 0.2); f.zona(x + 3, y + 5, x + 6, y + 8, 'oro', () => 0.85); } }
// ---------- suelo: adoquines en cuesta
const suelo = (x: number) => 136 - 0.04 * x + 3 * Math.sin(x * 0.013);
f.zona(0, 118, W - 1, H - 1, 'noche', (x, y) => { const g = suelo(x); if (y < g) return null; const prof = (y - g) / (H - g), q = Math.sqrt(prof) * 15, fila = Math.floor(q), u = (x - 190 + (y - g) * 0.5) / ((0.45 + 0.9 * prof) * 10) + fila * 0.5, col = Math.floor(u), fx = u - col, fq = q - fila; const piedra = ruido(col * 1.7, fila * 2.3, 31); return 0.3 + 0.26 * prof + 0.22 * (piedra - 0.5) + 0.1 * Math.sin(fx * Math.PI) * Math.sin(fq * Math.PI) - (fx < 0.12 || fq < 0.14 ? 0.2 : 0) + 0.06 * (fbm(x * 0.5, y * 0.5, 32) - 0.5); });
// ---------- casa A (izquierda): se inclina a la derecha, con el costado a la vista
const A: Cara = [[-12, 152], [74, 141], [92, 40], [0, 34]], AL: Cara = [[74, 141], [112, 133], [122, 54], [92, 40]];
muro(AL, 0.26, 0.4, 41); muro(A, 0.42, 0.66, 40);
tejas([[92, 40], [122, 54], [98, 14], [52, -6]], 0.2, 42); tejas([[-8, 36], [96, 42], [52, -6]], 0.3, 43); muro([[2, 34], [90, 40], [52, 2], [52, 2]] as Cara, 0.5, 0.62, 44); borde([[2, 34], [90, 40], [52, 2]]);
for (const v of [0.34, 0.66]) viga(A, 0, v, 1, v); viga(A, 0.5, 0, 0.5, 1); viga(A, 0.02, 0, 0.02, 1, 2); viga(A, 0.98, 0, 0.98, 1, 2); viga(A, 0.5, 0.34, 0.76, 0.66); viga(A, 0.5, 0.34, 0.24, 0.66); viga(AL, 0, 0.5, 1, 0.5); viga(AL, 0.5, 0, 0.5, 1);
ventana(A, 0.1, 0.72, 0.4, 0.94); ventana(A, 0.6, 0.4, 0.9, 0.62); ventana(A, 0.58, 0.05, 0.9, 0.3, true); ventana(AL, 0.2, 0.58, 0.8, 0.84); ventana([[30, 30], [72, 33], [72, 14], [30, 12]] as Cara, 0.3, 0.1, 0.7, 0.9);
{ const p = sub(A, 0.1, 0, 0.42, 0.3); f.poli(p, 'noche', (x) => 0.12 + 0.002 * x); borde(p, 1.4); const o = sub(A, 0.2, 0.17, 0.32, 0.25); f.poli(o, 'oro', 0.8); borde(o, 1); }
borde(A, 1.4); borde(AL, 1.4);
// escalón de piedra más claro
f.poli([[-14, 152], [78, 141], [92, 150], [-14, 164]], 'noche', (x, y) => 0.62 - 0.002 * x + 0.06 * (fbm(x * 0.4, y * 0.4, 45) - 0.5)); f.poli([[-14, 164], [92, 150], [92, 154], [-14, 169]], 'noche', 0.3); borde([[-14, 152], [78, 141], [92, 150], [-14, 164]], 1);
// ---------- casa B (centro, lejos): se inclina a la izquierda
const B: Cara = [[130, 134], [184, 131], [174, 62], [122, 68]], BL: Cara = [[184, 131], [200, 128], [192, 70], [174, 62]];
muro(BL, 0.22, 0.34, 51); muro(B, 0.36, 0.56, 50); tejas([[174, 62], [192, 70], [170, 46], [146, 34]], 0.16, 52); muro([[122, 68], [174, 62], [146, 34], [146, 34]] as Cara, 0.4, 0.5, 53); borde([[122, 68], [174, 62], [146, 34]]);
viga(B, 0, 0.5, 1, 0.5); viga(B, 0.5, 0.5, 0.5, 1); viga(B, 0, 0, 0, 1); viga(B, 1, 0, 1, 1); ventana(B, 0.14, 0.58, 0.42, 0.9); ventana(B, 0.6, 0.58, 0.88, 0.9); ventana(B, 0.56, 0.06, 0.9, 0.4, true, 0.7);
{ const p = sub(B, 0.12, 0, 0.42, 0.42); f.poli(p, 'noche', 0.12); borde(p, 1.2); } borde(B, 1.3); borde(BL, 1.3);
// rótulo colgante
f.linea(122, 84, 106, 82, NEGRO, 1.2); f.poli([[104, 85], [120, 87], [119, 99], [103, 97]], 'noche', 0.5); borde([[104, 85], [120, 87], [119, 99], [103, 97]], 1); f.zona(108, 89, 115, 95, 'oro', (x, y) => (Math.hypot(x - 111.5, y - 92) < 3 ? 0.7 : null));
// ---------- casa C (derecha, alta): se inclina a la izquierda, costado izquierdo visible
const C: Cara = [[236, 146], [334, 158], [324, 14], [246, 26]], CL: Cara = [[214, 136], [236, 146], [246, 26], [228, 40]];
muro(CL, 0.22, 0.34, 61); muro(C, 0.44, 0.62, 60); tejas([[240, 28], [330, 14], [288, -22]], 0.26, 62); tejas([[228, 40], [246, 26], [288, -22], [262, 0]], 0.16, 63);
for (const v of [0.3, 0.58, 0.8]) viga(C, 0, v, 1, v); viga(C, 0.36, 0, 0.36, 1); viga(C, 0.02, 0, 0.02, 1, 2); viga(C, 0.36, 0.58, 0.7, 0.8); viga(CL, 0, 0.5, 1, 0.5);
ventana(C, 0.46, 0.34, 0.9, 0.54); ventana(C, 0.06, 0.62, 0.3, 0.77); ventana(C, 0.46, 0.84, 0.9, 0.97); ventana(C, 0.44, 0.04, 0.84, 0.27, true); ventana(CL, 0.25, 0.56, 0.75, 0.72);
{ const p = sub(C, 0.06, 0, 0.3, 0.28); f.poli(p, 'cuero', (x, y) => 0.3 + 0.1 * Math.sin(x * 1.3) + 0.004 * (y - 100)); borde(p, 1.4); f.zona(256, 124, 257.4, 125.4, 'oro', () => 0.9); }
borde(C, 1.5); borde(CL, 1.4);
// farol con halo y buzón
f.linea(206, 138, 208, 92, NEGRO, 1.6); f.zona(204, 82, 212, 92, 'oro', (x, y) => 0.95 - 0.02 * (y - 82)); f.poli([[202, 82], [208, 76], [214, 82]], 'noche', 0.1); f.matiz(176, 56, 64, 64, (x, y) => (f.get(x, y) >= c('noche', 0) && f.get(x, y) <= c('noche', 7) ? 1.8 * Math.max(0, 1 - Math.hypot(x - 208, y - 87) / 26) : 0));
f.poli([[150, 150], [164, 149], [165, 128], [151, 129]], 'vino', (x) => 0.36 + 0.02 * (x - 150)); f.poli([[149, 129], [166, 128], [164, 123], [151, 124]], 'vino', 0.5); borde([[150, 150], [164, 149], [165, 128], [151, 129]], 1); f.zona(153, 134, 162, 135.4, 'sombra', () => 0);
// ---------- luz de las ventanas sobre los adoquines (tramado ámbar) y sombras
const charco = (cx: number, cy: number, rx: number, ry: number, k: number) => { for (let Y = Math.round((cy - ry) * K); Y < (cy + ry) * K; Y++) for (let X = Math.round((cx - rx) * K); X < (cx + rx) * K; X++) { const d = Math.hypot((X / K - cx) / rx, (Y / K - cy) / ry); if (d < 1 && Y / K > suelo(X / K) + 1) { const v = f.gpx(X, Y); if (v >= c('noche', 0) && v <= c('noche', 7) && ((X + Y) & 1) === 0 && ruido(X * 0.9, Y * 0.9, 77) < k * (1 - d)) f.px(X, Y, c('oro', 1 + Math.min(2, Math.floor((v - c('noche', 0)) / 3)))); } } };
charco(60, 172, 56, 14, 0.6); charco(280, 176, 46, 12, 0.6); charco(208, 150, 28, 8, 0.8); charco(156, 142, 22, 5, 0.4);
f.matiz(0, 150, W, 50, (x, y) => -1.2 * Math.max(0, (y - 176) / 24) - 0.8 * Math.max(0, 1 - Math.abs(x - 130) / 40) * (y > 160 ? 1 : 0));
// ---------- Elio, para medir la escala
{ const l = new Lienzo(24, 48); persona(l, 0, 0, ASPECTOS.elio, { dir: 'der' }); f.pegar(l, 108, 126); const v = new Lienzo(24, 48); persona(v, 0, 0, ASPECTOS.agente, { dir: 'abajo' }); f.pegar(v, 180, 112); }
const png = new PNG({ width: f.pw, height: f.ph }); for (let i = 0; i < f.d.length; i++) { const p = PALETA[f.d[i]]; png.data[i * 4] = p[0]; png.data[i * 4 + 1] = p[1]; png.data[i * 4 + 2] = p[2]; png.data[i * 4 + 3] = 255; }
writeFileSync(process.argv[2] ?? '/tmp/work/prueba-estilo.png', PNG.sync.write(png)); console.log('ok', f.d.reduce((n, v) => n + (v === 0 ? 1 : 0), 0));
