// Iconos de inventario (16x16 lógicos, 32x32 reales), cursores y objetos de escena, dibujados a resolución real.
import { Lienzo, fbm } from './lienzo';
import { R, UI } from './paleta';
const c = (r: string, i: number) => R[r] + i;
type D = (l: Lienzo) => void;
const anillo = (l: Lienzo, cx: number, cy: number, r0: number, r1: number, rampa: string, t = 0.6) => l.zona(cx - r1, cy - r1, cx + r1, cy + r1, rampa, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d < r0 || d > r1 ? null : t - 0.3 * ((x - cx) * 0.6 + (y - cy) * 0.8) / r1; });
const brillo = (l: Lienzo, x: number, y: number, n = 2) => { for (let i = 0; i < n; i++) l.px(Math.round(x * 2) + i, Math.round(y * 2), c('hueso', 7)); };
/** Tintero de vidrio grueso: ox, oy = esquina; s = escala. */
const tintero = (l: Lienzo, ox: number, oy: number, s: number, lleno: string | null) => {
  l.bola(ox + 5 * s, oy + 7.5 * s, 4.6 * s, 3.8 * s, 'metal', 0.6, 0.4);
  if (lleno) l.zona(ox + 1.5 * s, oy + 7 * s, ox + 8.5 * s, oy + 11 * s, lleno, (x, y) => (((x - ox - 5 * s) / (3.6 * s)) ** 2 + ((y - oy - 8 * s) / (2.8 * s)) ** 2 <= 1 && y > oy + 7 * s ? 0.25 - 0.1 * ((x - ox) / (10 * s)) : null));
  l.zona(ox + 3.2 * s, oy + 2 * s, ox + 6.8 * s, oy + 4.6 * s, 'metal', (x) => 0.75 - 0.4 * ((x - ox - 3.2 * s) / (3.6 * s)));
  l.zona(ox + 2.6 * s, oy + 1 * s, ox + 7.4 * s, oy + 2.2 * s, 'metal', (x) => 0.85 - 0.3 * ((x - ox - 2.6 * s) / (4.8 * s)));
  l.zona(ox + 3.6 * s, oy + 1.2 * s, ox + 6.4 * s, oy + 1.8 * s, lleno ?? 'sombra', () => 0.2);
  brillo(l, ox + 2.8 * s, oy + 6 * s, 2); brillo(l, ox + 2.6 * s, oy + 6.6 * s, 1);
};
const botella = (l: Lienzo, ox: number, oy: number, s: number) => {
  l.zona(ox, oy + 5 * s, ox + 6 * s, oy + 14 * s, 'oliva', (x, y) => { const u = (x - ox - 3 * s) / (3 * s), hombro = y < oy + 7 * s ? 1 - ((oy + 7 * s - y) / (2 * s)) ** 2 * 0.5 : 1; return Math.abs(u) > hombro ? null : 0.7 - 0.3 * u - (y > oy + 13.3 * s ? 0.2 : 0); });
  l.zona(ox + 2 * s, oy + 1.5 * s, ox + 4 * s, oy + 5.5 * s, 'oliva', (x) => 0.75 - 0.3 * ((x - ox - 2 * s) / (2 * s)));
  l.zona(ox + 1.8 * s, oy, ox + 4.2 * s, oy + 1.6 * s, 'madera', (x) => 0.8 - 0.3 * ((x - ox - 1.8 * s) / (2.4 * s)));
  l.zona(ox + 0.6 * s, oy + 8.5 * s, ox + 5.4 * s, oy + 11.5 * s, 'papel', (x) => 0.92 - 0.2 * ((x - ox) / (6 * s))); l.fina(ox + 1.4 * s, oy + 9.6 * s, ox + 4.4 * s, oy + 9.6 * s, c('cuero', 2)); l.fina(ox + 1.4 * s, oy + 10.6 * s, ox + 3.6 * s, oy + 10.6 * s, c('cuero', 3));
  l.fina(ox + 1 * s, oy + 6.4 * s, ox + 1 * s, oy + 8 * s, c('oliva', 7));
};
const pan = (l: Lienzo, cx: number, cy: number, rx: number, ry: number) => {
  l.bola(cx, cy, rx, ry, 'arena', 0.5, 0.42); l.matiz(cx - rx, cy - ry, rx * 2, ry * 2, (x, y) => 1.4 * (fbm(x * 0.9, y * 0.9, 5) - 0.5) - (y > cy + ry * 0.4 ? 1.2 : 0));
  for (const dx of [-0.5, 0, 0.5]) { l.fina(cx + dx * rx - rx * 0.12, cy - ry * 0.5, cx + dx * rx + rx * 0.16, cy + ry * 0.25, c('tierra', 2)); l.fina(cx + dx * rx - rx * 0.12 + 0.5, cy - ry * 0.5, cx + dx * rx + rx * 0.16 + 0.5, cy + ry * 0.25, c('papel', 6)); }
};
const dado = (l: Lienzo, ox: number, oy: number, s: number) => {
  l.poli([[ox + 1 * s, oy + 3 * s], [ox + 5.5 * s, oy + 1 * s], [ox + 10 * s, oy + 3 * s], [ox + 5.5 * s, oy + 5 * s]], 'hueso', 0.98);
  l.poli([[ox + 1 * s, oy + 3 * s], [ox + 5.5 * s, oy + 5 * s], [ox + 5.5 * s, oy + 10.5 * s], [ox + 1 * s, oy + 8.4 * s]], 'hueso', (_x, y) => 0.8 - 0.02 * (y - oy));
  l.poli([[ox + 5.5 * s, oy + 5 * s], [ox + 10 * s, oy + 3 * s], [ox + 10 * s, oy + 8.4 * s], [ox + 5.5 * s, oy + 10.5 * s]], 'hueso', (_x, y) => 0.55 - 0.02 * (y - oy));
  l.elipse(ox + 5.5 * s, oy + 3 * s, 0.9 * s, 0.5 * s, 1); l.elipse(ox + 3.2 * s, oy + 6.8 * s, 0.6 * s, 0.75 * s, 1); // siempre enseña un uno
};
const bota = (l: Lienzo, ox: number, oy: number, s: number) => {
  l.zona(ox + 2 * s, oy, ox + 7 * s, oy + 10 * s, 'cuero', (x, y) => { const u = (x - ox - 4.5 * s) / (2.5 * s + 0.3 * Math.sin(y)); return Math.abs(u) > 1 ? null : 0.62 - 0.26 * u + 0.08 * Math.sin(y * 1.8); });
  l.zona(ox + 2 * s, oy + 7.5 * s, ox + 12 * s, oy + 11.6 * s, 'cuero', (x, y) => { const u = (x - ox - 2 * s) / (10 * s), top = oy + 7.5 * s + 3.2 * s * u * u; return y < top || (u > 0.86 && y < oy + 9.4 * s + (u - 0.86) * 12 * s) ? null : 0.6 - 0.25 * u - 0.05 * (y - top); });
  l.zona(ox + 1.6 * s, oy + 11.4 * s, ox + 12.2 * s, oy + 12.6 * s, 'sombra', () => 0.25); l.zona(ox + 1.6 * s, oy + 11.4 * s, ox + 4 * s, oy + 13.4 * s, 'sombra', () => 0.2);
  l.zona(ox + 1.8 * s, oy, ox + 7.2 * s, oy + 1.4 * s, 'cuero', (x) => 0.85 - 0.2 * ((x - ox) / (7 * s)));
  for (let i = 0; i < 3; i++) l.fina(ox + 5.4 * s, oy + (3 + i * 1.8) * s, ox + 6.8 * s, oy + (3.6 + i * 1.8) * s, c('arena', 5));
};
const caja = (l: Lienzo, ox: number, oy: number, w: number, h: number) => {
  l.zona(ox, oy + h * 0.3, ox + w - 1, oy + h - 1, 'madera', (x, y) => 0.66 - 0.25 * ((x - ox) / w) + 0.14 * (fbm(x * 0.3, y * 2.2, 8) - 0.5) - (Math.floor((y - oy) * 2) % 5 === 0 ? 0.12 : 0));
  l.zona(ox, oy, ox + w - 1, oy + h * 0.3, 'madera', (x, y) => 0.86 - 0.2 * ((x - ox) / w) - 0.08 * (y - oy));
  l.fina(ox, oy + h * 0.3, ox + w - 0.5, oy + h * 0.3, c('cuero', 0));
  for (const x of [ox, ox + w - 2]) l.zona(x, oy, x + 1.6, oy + h - 1, 'metal', (_x, y) => 0.6 - 0.03 * (y - oy));
  l.zona(ox + w / 2 - 1.4, oy + h * 0.2, ox + w / 2 + 1.4, oy + h * 0.55, 'oro', (x) => 0.8 - 0.3 * ((x - ox - w / 2 + 1.4) / 2.8)); l.px(Math.round((ox + w / 2) * 2), Math.round((oy + h * 0.42) * 2), 1);
};
const rollo = (l: Lienzo, x0: number, y0: number, x1: number, y1: number, r: number, rampa = 'papel') => {
  l.capsula(x0, y0, x1, y1, r, rampa, 0.82, 0.3); l.bola(x1, y1, r * 0.9, r, rampa, 0.6, 0.3); l.bola(x1, y1, r * 0.4, r * 0.5, 'cuero', 0.3, 0.1);
};
const hierro = (l: Lienzo, x0: number, y0: number, x1: number, y1: number, r = 0.7) => { l.capsula(x0, y0, x1, y1, r, 'metal', 0.5, 0.4); };
export const ICONOS: Record<string, D> = {
  cuaderno: (l) => {
    l.zona(2.5, 1.5, 13.5, 14.5, 'papel', (x) => 0.75 - 0.05 * ((x * 2) % 2)); // canto de hojas
    l.zona(2, 1.5, 12.6, 14, 'cuero', (x, y) => 0.66 - 0.24 * ((x - 2) / 11) - 0.1 * ((y - 2) / 12) + 0.12 * (fbm(x * 0.8, y * 0.8, 3) - 0.5));
    l.zona(2, 1.5, 3.6, 14, 'cuero', () => 0.25); l.zona(9.6, 1.5, 10.6, 14, 'teja', (x) => 0.55 - 0.2 * (x - 9.6));
    l.zona(4.4, 4, 9, 9.6, 'papel', (x, y) => 0.95 - 0.02 * (x + y - 8)); l.fina(5.2, 8.6, 8.2, 5, c('teja', 3)); l.fina(5.2, 5.4, 8.2, 8.4, c('tela', 3)); l.bola(6.7, 6.9, 0.7, 0.7, 'oro', 0.7, 0.2);
  },
  pluma: (l) => {
    l.zona(2, 1, 15, 15, 'hueso', (x, y) => { const t = ((x - 4) * 0.66 - (y - 13) * 0.75) / 13.6, d = (x - 4) * 0.75 + (y - 13) * 0.66; if (t < 0.18 || t > 1) return null; const an = 3.2 * Math.sin(Math.min(1, (t - 0.18) / 0.82) * Math.PI) ** 0.6; return Math.abs(d) > an ? null : 0.95 - 0.18 * Math.abs(d) - 0.12 * (Math.sin((d > 0 ? x + y : x - y) * 3.2) > 0.5 ? 1 : 0) - (d > 0 ? 0.12 : 0); });
    l.fina(2.5, 14.5, 13, 3, c('arena', 3)); l.fina(2, 15, 4, 12.8, c('cuero', 1)); l.px(4, 30, 1); l.px(5, 29, 1);
  },
  mapa_sellado: (l) => { rollo(l, 2.5, 8.5, 12.5, 7.5, 2.6); l.bola(2.6, 8.5, 2.3, 2.6, 'papel', 0.7, 0.3); l.zona(6.6, 4.6, 8.4, 11.4, 'carmin', (_x, y) => 0.6 - 0.04 * (y - 5)); l.bola(7.5, 9.6, 2.3, 2.3, 'carmin', 0.6, 0.4); l.bola(7.5, 9.6, 1, 1, 'carmin', 0.35, 0.2); brillo(l, 6.6, 8.6, 1); },
  tintero: (l) => tintero(l, 3, 2.5, 1, null),
  tintero_hollin: (l) => { tintero(l, 3, 2.5, 1, 'sombra'); for (const [x, y] of [[6, 1.5], [9.5, 0.8], [8, 2.2], [10.4, 2.4]]) l.px(Math.round(x * 2), Math.round(y * 2), 1); },
  tintero_vinagre: (l) => { tintero(l, 3, 2.5, 1, 'oliva'); l.bola(11.6, 3.2, 0.8, 1.1, 'oliva', 0.75, 0.3); },
  tinta: (l) => { tintero(l, 3, 2.5, 1, 'noche'); l.zona(9, 3.6, 10.2, 8, 'noche', (_x, y) => 0.3 + 0.03 * (y - 4)); l.bola(9.6, 8, 0.9, 1.1, 'noche', 0.35, 0.2); },
  atizador: (l) => { hierro(l, 4, 3.4, 12.2, 12.6); hierro(l, 12.2, 12.6, 14.2, 10.4); hierro(l, 12.2, 12.6, 13.4, 14.2, 0.6); l.capsula(2.2, 1.6, 4.6, 4.2, 1.3, 'madera', 0.65, 0.35); l.bola(2, 1.4, 1.2, 1.2, 'oro', 0.6, 0.3); },
  hollin: (l) => { l.zona(1, 3, 15, 14, 'sombra', (x, y) => { const d = ((x - 8) / 6.6) ** 2 + ((y - 13.5) / (5 + 3 * fbm(x * 0.5, 0, 4))) ** 2; return d > 1 || y > 13.6 ? null : 0.12 + 0.35 * fbm(x * 0.9, y * 0.9, 6) - 0.1 * ((x - 8) / 6); }); for (const [x, y] of [[4, 5], [11.5, 4.5], [13, 7], [6.5, 3.5], [9, 5.5]]) l.px(Math.round(x * 2), Math.round(y * 2), c('sombra', 1)); },
  vinagre: (l) => botella(l, 5, 1.2, 1),
  pan: (l) => pan(l, 8, 9, 6.4, 4.4),
  caja: (l) => caja(l, 2, 4.5, 12, 9),
  lupa: (l) => { l.capsula(10, 10, 14, 14, 1.3, 'madera', 0.6, 0.35); l.zona(1, 1, 12, 12, 'cielo', (x, y) => (Math.hypot(x - 6.2, y - 6.2) <= 4 ? 0.7 + 0.25 * ((x + y - 12.4) / 8) : null)); anillo(l, 6.2, 6.2, 3.8, 5.2, 'oro', 0.6); l.fina(4, 5.6, 5.6, 4, c('hueso', 7)); brillo(l, 4.4, 6.6, 1); },
  insignia: (l) => { const p = [[3, 2], [13, 2], [13, 8.4], [8, 14.4], [3, 8.4]]; l.poli(p, 'oro', 0.5); l.poli([[4, 3], [12, 3], [12, 8], [8, 13], [4, 8]], 'tela', (x, y) => 0.75 - 0.3 * ((x - 4) / 8) - 0.1 * ((y - 3) / 10)); for (let a = 0; a < 5; a++) { const an = -Math.PI / 2 + (a * 2 * Math.PI) / 5; l.poli([[8 + Math.cos(an) * 3.2, 7 + Math.sin(an) * 3.2], [8 + Math.cos(an + 2.2) * 1.3, 7 + Math.sin(an + 2.2) * 1.3], [8, 7], [8 + Math.cos(an - 2.2) * 1.3, 7 + Math.sin(an - 2.2) * 1.3]], 'oro', 0.85 - 0.08 * a); } brillo(l, 4.6, 3.6, 2); },
  salvoconducto: (l) => { l.poli([[2.5, 2], [11, 2], [13.5, 4.5], [13.5, 14], [2.5, 14]], 'papel', (x, y) => 0.95 - 0.12 * ((x - 2.5) / 11) - 0.08 * ((y - 2) / 12) + 0.08 * (fbm(x, y, 2) - 0.5)); l.poli([[11, 2], [13.5, 4.5], [11, 4.5]], 'papel', 0.45); for (let i = 0; i < 4; i++) l.fina(4, 5.6 + i * 1.6, i === 3 ? 7.5 : 11.6 - (i % 2), 5.6 + i * 1.6, c('cuero', 2)); l.zona(9.2, 10, 10.2, 14.8, 'carmin', () => 0.4); l.zona(10.6, 10, 11.6, 14.4, 'carmin', () => 0.5); l.bola(10.4, 10.6, 2.1, 2.1, 'carmin', 0.62, 0.4); brillo(l, 9.6, 9.8, 1); },
  dado: (l) => dado(l, 2.4, 2.2, 1.02),
  bota: (l) => bota(l, 1.4, 1.2, 1),
  cuerda: (l) => { for (let i = 3; i >= 0; i--) l.zona(1.5, 2 + i * 2.6, 14.5, 9 + i * 2.6, 'arena', (x, y) => { const cy = 5 + i * 2.6, u = (x - 8) / 6, v = (y - cy) / 2.6, d = u * u + v * v; return d > 1 || d < 0.3 ? null : 0.75 - 0.25 * u - 0.12 * i + 0.14 * Math.sin((Math.atan2(v, u) * 9)); }); l.capsula(13, 12.5, 14.6, 15, 0.9, 'arena', 0.6, 0.3); },
  impreso: (l) => hojaPapel(l, 4, false),
  impreso_relleno: (l) => hojaPapel(l, 4, true),
  mochila: (l) => { l.zona(2, 3, 14, 15, 'oliva', (x, y) => { const u = (x - 8) / 5.6, v = (y - 9) / 6; return u * u * u * u + v * v * v * v > 1 ? null : 0.62 - 0.26 * u - 0.1 * v + 0.1 * (fbm(x, y, 3) - 0.5); }); l.zona(3.4, 3, 12.6, 7.6, 'oliva', (x, y) => (y < 3.6 + 4 * (1 - ((x - 8) / 4.8) ** 2) ? 0.78 - 0.2 * ((x - 3) / 10) : null)); l.zona(5, 9.6, 11, 13.6, 'oliva', (x) => 0.4 - 0.1 * ((x - 5) / 6)); l.capsula(8, 6.4, 8, 8.4, 0.6, 'cuero', 0.5, 0.2); l.bola(8, 8.8, 0.9, 0.9, 'oro', 0.8, 0.2); l.capsula(4.6, 1.6, 11.4, 1.6, 0.8, 'cuero', 0.4, 0.2); },
  contrato: (l) => { rollo(l, 3, 4, 13, 4, 1.6); l.zona(3.4, 4.6, 12.6, 14, 'papel', (x, y) => 0.92 - 0.1 * ((x - 3) / 10) - 0.05 * (y - 5)); for (let i = 0; i < 4; i++) l.fina(4.6, 7 + i * 1.6, 11.4 - (i % 2), 7 + i * 1.6, c('cuero', 2)); l.bola(10.4, 12.6, 1.7, 1.7, 'oro', 0.75, 0.35); l.fina(5, 12.8, 8, 12.2, c('noche', 1)); },
  escudo: (l) => { const p = [[2.5, 2], [13.5, 2], [13.5, 8], [8, 15], [2.5, 8]]; l.poli(p, 'oro', (x) => 0.7 - 0.03 * (x - 2)); l.poli([[3.8, 3.2], [12.2, 3.2], [12.2, 7.6], [8, 13.2], [3.8, 7.6]], 'metal', (x, y) => 0.95 - 0.35 * Math.abs(((x - 3.8) + (y - 3.2)) / 12 - 0.5) * 2 + ((x - y > 1.6 && x - y < 3.4) ? 0.2 : 0)); brillo(l, 5, 4.4, 3); brillo(l, 5, 5, 2); },
  sello: (l) => selloD(l, 3, 2, 1, false),
  sello_entintado: (l) => { selloD(l, 3, 2, 1, true); l.bola(4.4, 14.6, 0.8, 0.6, 'noche', 0.2, 0.1); },
  fulgencio: (l) => { l.zona(4.4, 12, 11.6, 14.6, 'piedra', (x) => 0.5 - 0.2 * ((x - 4.4) / 7)); l.zona(5.6, 5.6, 10.4, 12, 'piedra', (x, y) => 0.66 - 0.3 * ((x - 5.6) / 4.8) + 0.06 * Math.sin(y * 3)); l.bola(8, 3.8, 2.3, 2.5, 'piedra', 0.7, 0.3); l.capsula(10.4, 6.6, 12.6, 4, 0.8, 'piedra', 0.55, 0.3); l.capsula(5.6, 6.6, 4.4, 10, 0.8, 'piedra', 0.6, 0.3); l.px(15, 7, 1); l.px(17, 7, 1); l.fina(7, 5.2, 9, 5.2, c('piedra', 1)); },
  etiqueta: (l) => etiquetaD(l, false),
  etiqueta_escrita: (l) => etiquetaD(l, true),
};
const selloD = (l: Lienzo, ox: number, oy: number, s: number, tinta: boolean) => {
  l.bola(ox + 5 * s, oy + 2.4 * s, 2.6 * s, 2.2 * s, 'madera', 0.75, 0.35); l.capsula(ox + 5 * s, oy + 4 * s, ox + 5 * s, oy + 8 * s, 1.3 * s, 'madera', 0.6, 0.35);
  l.zona(ox + 0.6 * s, oy + 8.4 * s, ox + 9.4 * s, oy + 11 * s, 'metal', (x, y) => 0.6 - 0.3 * ((x - ox) / (10 * s)) - 0.1 * ((y - oy - 8.4 * s) / (2.6 * s)));
  l.zona(ox + 0.6 * s, oy + 11 * s, ox + 9.4 * s, oy + 12 * s, tinta ? 'noche' : 'carmin', () => (tinta ? 0.2 : 0.45));
};
const hojaPapel = (l: Lienzo, lineas: number, relleno: boolean) => {
  l.zona(2.5, 1.5, 13.5, 14.5, 'papel', (x, y) => 0.95 - 0.12 * ((x - 2.5) / 11) - 0.06 * ((y - 1.5) / 13)); l.zona(4, 3, 12, 4.4, 'tela', () => 0.5);
  for (let i = 0; i < lineas; i++) { l.fina(4, 6.4 + i * 1.8, 6.4, 6.4 + i * 1.8, c('cuero', 2)); if (relleno) l.fina(7.2, 6.4 + i * 1.8, 11.6 - (i % 2), 6.2 + i * 1.8, c('noche', 1)); else l.fina(7.2, 6.8 + i * 1.8, 12, 6.8 + i * 1.8, c('papel', 3)); }
};
const etiquetaD = (l: Lienzo, escrita: boolean) => {
  l.poli([[5, 5], [13.5, 5], [13.5, 13], [5, 13], [2, 9]], 'arena', (x, y) => 0.8 - 0.15 * ((x - 2) / 12) - 0.06 * ((y - 5) / 8)); l.elipse(4.6, 9, 0.8, 0.8, c('sombra', 1)); l.fina(4.6, 9, 1.4, 3, c('arena', 3)); l.fina(1.4, 3, 6, 1.6, c('arena', 3));
  if (escrita) for (let i = 0; i < 3; i++) l.fina(6.4, 7 + i * 2, 12 - i, 6.8 + i * 2, c('noche', 1));
};
const flecha = (l: Lienzo, n = 11) => { l.poliC([[0.5, 0.5], [0.5, n], [3.2, n - 2.6], [5.2, n + 1.6], [6.8, n + 0.8], [4.9, n - 3], [8.4, n - 3]], UI.blanco); };
const punta: D = (l) => flecha(l, 7);
export const CURSORES: Record<string, D> = {
  andar: (l) => flecha(l, 11),
  mirar: (l) => { punta(l); l.zona(5, 7.5, 15.5, 15, UI.blanco, (x, y) => (((x - 10.2) / 5) ** 2 + ((y - 11.2) / 3) ** 2 <= 1 ? 0 : null)); l.elipse(10.2, 11.2, 2.3, 2.3, UI.cian); l.elipse(10.2, 11.2, 1, 1, UI.negro); l.px(19, 21, UI.blanco); },
  coger: (l) => { punta(l); for (let i = 0; i < 4; i++) l.capsula(8 + i * 1.9, 7 + (i === 0 || i === 3 ? 1 : 0), 8 + i * 1.9, 11, 0.8, 'oro', 0.9, 0); l.zona(7, 10, 14.8, 15, 'oro', (x, y) => (((x - 10.9) / 3.9) ** 2 + ((y - 12) / 3) ** 2 <= 1 ? 0.9 : null)); l.capsula(6.2, 10.4, 7.6, 12.6, 0.8, 'oro', 0.9, 0); },
  hablar: (l) => { punta(l); l.elipse(10.4, 10.2, 5, 3.8, UI.rosa); l.poliC([[7.4, 12.4], [6.4, 15.6], [10.4, 13.4]], UI.rosa); for (const x of [8.4, 10.4, 12.4]) l.elipse(x, 10.2, 0.6, 0.6, UI.negro); },
  usar: (l) => { punta(l); for (let a = 0; a < 8; a++) { const an = (a * Math.PI) / 4; l.capsula(10.4 + Math.cos(an) * 3, 11 + Math.sin(an) * 3, 10.4 + Math.cos(an) * 4.6, 11 + Math.sin(an) * 4.6, 0.8, 'hierba', 1, 0); } l.elipse(10.4, 11, 3.6, 3.6, UI.verde); l.elipse(10.4, 11, 1.5, 1.5, UI.negro); },
  salir: (l) => { punta(l); l.poliC([[7, 8.6], [11.4, 8.6], [11.4, 5.6], [15.6, 10.6], [11.4, 15.6], [11.4, 12.6], [7, 12.6]], UI.naranja); },
  bolsa: (l) => {
    l.zona(1.5, 4, 14.5, 15, 'cuero', (x, y) => { const u = (x - 8) / (5 + 1.4 * Math.sin(((y - 4) / 11) * Math.PI * 0.75)), v = (y - 9.5) / 5.4; return u * u + v * v * v * v > 1 ? null : 0.7 - 0.28 * u - 0.1 * v + 0.1 * (fbm(x * 0.7, y * 0.7, 2) - 0.5); });
    l.zona(3, 4, 13, 9.4, 'cuero', (x, y) => (y < 4.6 + 4.4 * (1 - ((x - 8) / 5) ** 2) && Math.abs(x - 8) < 5 ? 0.82 - 0.2 * ((x - 3) / 10) - (y > 3.8 + 4.4 * (1 - ((x - 8) / 5) ** 2) ? 0.4 : 0) : null));
    anillo(l, 8, 3, 1.6, 2.5, 'cuero', 0.4); l.bola(8, 8.6, 1.2, 1.2, 'oro', 0.75, 0.35);
  },
};
/** Objetos visibles en escena: [ancho, alto, dibujo]. */
export const ESCENA: Record<string, [number, number, D]> = {
  e_tintero: [8, 8, (l) => { tintero(l, 0.4, 0.2, 0.68, null); l.contorno(c('sombra', 0)); }],
  e_mapas: [24, 16, (l) => { for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) { const x = 12 + (j - i / 2) * 5, y = 3 + i * 3; l.bola(x, y, 2.6, 2.6, (i + j) % 2 ? 'papel' : 'arena', 0.66, 0.34); l.bola(x, y, 1.1, 1.1, 'cuero', 0.25, 0.1); } }],
  e_atizador: [6, 30, (l) => { hierro(l, 2, 3, 3.2, 27.4, 0.75); hierro(l, 3.2, 27.4, 5, 26, 0.6); l.capsula(1.8, 1.4, 2.2, 4.4, 1.2, 'madera', 0.65, 0.35); l.contorno(c('sombra', 0)); }],
  e_vinagre: [6, 14, (l) => { botella(l, 0, 0, 0.96); }],
  e_pan: [12, 7, (l) => pan(l, 6, 3.6, 5.6, 3.2)],
  e_dado: [7, 7, (l) => { dado(l, 0, 0, 0.62); l.contorno(c('sombra', 0)); }],
  e_bota: [10, 10, (l) => bota(l, -0.6, 0, 0.74)],
  e_tampon: [9, 7, (l) => { l.zona(0, 4, 8.5, 6.6, 'madera', (x, y) => 0.5 - 0.2 * (x / 9) - 0.1 * (y - 4)); l.zona(0.5, 6, 8, 6.6, 'carmin', () => 0.4); l.capsula(4.4, 1.4, 4.4, 4, 1.1, 'madera', 0.7, 0.35); l.bola(4.4, 1.3, 2, 1.3, 'madera', 0.78, 0.35); }],
  e_caja: [16, 11, (l) => caja(l, 0, 0, 16, 11)],
  e_sello: [8, 9, (l) => { selloD(l, 0.4, 0, 0.68, false); l.contorno(c('sombra', 0)); }],
  e_barrera_cerrada: [76, 8, (l) => { l.zona(4, 2, 75, 5.6, 'hueso', (x, y) => 0.95 - 0.5 * ((y - 2) / 3.6)); l.zona(4, 2, 75, 5.6, 'carmin', (x, y) => (Math.floor((x + (y - 2)) / 8) % 2 ? 0.75 - 0.45 * ((y - 2) / 3.6) : null)); l.bola(75, 3.8, 1, 1.8, 'hueso', 0.7, 0.3); l.zona(0, 0, 4, 7.6, 'madera', (x) => 0.7 - 0.3 * (x / 4)); l.bola(2, 3.8, 1, 1, 'metal', 0.6, 0.3); }],
  e_barrera_abierta: [8, 60, (l) => { l.zona(2, 0, 5.6, 56, 'hueso', (x) => 0.95 - 0.5 * ((x - 2) / 3.6)); l.zona(2, 0, 5.6, 56, 'carmin', (x, y) => (Math.floor((y + (x - 2)) / 8) % 2 ? 0.75 - 0.45 * ((x - 2) / 3.6) : null)); l.zona(0, 56, 7.6, 59.6, 'madera', (x) => 0.7 - 0.3 * (x / 8)); l.bola(3.8, 58, 1, 1, 'metal', 0.6, 0.3); }],
};
/** Término municipal a tinta, como si Elio lo hubiera dibujado a mano: trazo con pulso, aguadas suaves, rayado y garabatos. */
function dibujoCuaderno(l: Lienzo) {
  const tinta = c('noche', 1), tintaC = c('noche', 3), sepia = c('teja', 2);
  const ond = (x: number, y: number, s = 0) => (fbm(x * 0.21 + s, y * 0.21 - s, 41 + Math.floor(s)) - 0.5) * 1.5; // pulso de la mano
  /** Trazo continuo con pulso; pts lógicos; gordo = doble anchura. */
  const trazo = (pts: number[][], col = tinta, gordo = false, hueco = 0) => {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; if (hueco && Math.floor(k / hueco) % 2) continue;
        const X = Math.round((x + ond(x, y)) * 2), Y = Math.round((y + ond(y, x, 5)) * 2); l.px(X, Y, col); if (gordo) { l.px(X + 1, Y, col); l.px(X, Y + 1, col); }
      }
    }
  };
  const curva = (f: (u: number) => number[], n: number, col = tinta, gordo = false, hueco = 0) => trazo(Array.from({ length: n + 1 }, (_, i) => f(i / n)), col, gordo, hueco);
  const rayado = (x0: number, y0: number, x1: number, y1: number, paso: number, dx: number, dy: number, col = tintaC, dentro: (x: number, y: number) => boolean = () => true) => {
    for (let x = x0; x <= x1; x += paso) for (let y = y0; y <= y1; y += paso) if (dentro(x, y)) trazo([[x, y], [x + dx, y + dy]], col);
  };
  const aguada = (x0: number, y0: number, x1: number, y1: number, rampa: string, t: number, dentro: (x: number, y: number) => boolean) =>
    l.zona(x0, y0, x1, y1, rampa, (x, y) => (dentro(x, y) ? t + 0.1 * (fbm(x * 0.12, y * 0.12, 7) - 0.5) : null));
  const garabato = (x: number, y: number, w: number) => { const pts: number[][] = []; for (let i = 0; i <= w; i += 1.3) pts.push([x + i, y + (i % 2.6 < 1.3 ? -0.8 : 0.5)]); trazo(pts, tintaC); };
  const poligonoDentro = (p: number[][]) => (x: number, y: number) => l.dentro(p, x, y);

  // --- río: aguada y dos orillas con pulso, rayas de corriente ---
  const ry = (x: number) => 106 + Math.sin(x * 0.075) * 5;
  aguada(14, 96, 205, 122, 'agua', 0.86, (x, y) => y > ry(x) && y < ry(x) + 8 - 2 * Math.sin(x * 0.05));
  curva((u) => [16 + u * 188, ry(16 + u * 188)], 60, c('agua', 2), true);
  curva((u) => [16 + u * 188, ry(16 + u * 188) + 7 - 2 * Math.sin((16 + u * 188) * 0.05)], 60, c('agua', 3));
  for (const x of [28, 52, 84, 118, 140, 192]) trazo([[x, ry(x) + 3.5], [x + 4, ry(x + 4) + 3], [x + 7, ry(x + 7) + 3.6]], c('agua', 3));

  // --- camino punteado, a trazos cortos, con un mojón al final ---
  curva((u) => [40 + u * 156, 84 + Math.sin((40 + u * 156) * 0.05) * 3], 90, sepia, false, 5);
  trazo([[196, 79], [196, 89]], tinta, true); trazo([[198, 79], [198, 89]], tinta); trazo([[196, 79], [198, 79]], tinta); trazo([[196, 89], [198, 89]], tinta);
  garabato(180, 91, 12);

  // --- casas: aguada de tejado, tejas rayadas, vigas, puerta y ventana ---
  const casa = (x: number, y: number, w: number, alto = 8, humo = false) => {
    const pico = [x + w / 2, y - alto - 6], tejado = [[x - 2.5, y - alto], pico, [x + w + 2.5, y - alto]];
    aguada(x - 3, pico[1], x + w + 3, y - alto, 'teja', 0.78, poligonoDentro(tejado));
    aguada(x, y - alto, x + w, y, 'papel', 0.96, () => true);
    trazo([[x, y], [x + w, y]], tinta, true); trazo([[x, y], [x, y - alto]], tinta, true); trazo([[x + w, y], [x + w, y - alto]], tinta, true);
    trazo([[x - 2.5, y - alto], pico, [x + w + 2.5, y - alto], [x - 2.5, y - alto]], tinta, true);
    rayado(x + 1, y - alto - 4.5, x + w - 1, y - alto - 0.8, 2.2, 0.6, 1.2, c('teja', 1), (xx, yy) => l.dentro(tejado, xx + 0.3, yy + 0.8)); // tejas
    trazo([[x + w * 0.7, y - alto - 3.2], [x + w * 0.7, y - alto - 8.5], [x + w * 0.7 + 2.4, y - alto - 8.5], [x + w * 0.7 + 2.4, y - alto - 2.2]], tinta); // chimenea
    trazo([[x + 2, y - alto], [x + 2, y]], tintaC); trazo([[x + w - 2, y - alto], [x + w - 2, y]], tintaC); trazo([[x + 2, y - alto + 3], [x + w - 2, y - alto + 3]], tintaC); // vigas
    const px = x + w * 0.35; trazo([[px, y], [px, y - 4.4], [px + 2.8, y - 4.4], [px + 2.8, y]], tinta); rayado(px + 0.5, y - 3.8, px + 2.4, y - 0.5, 1.1, 0, 3, tinta); // puerta
    if (w > 11) { trazo([[x + w - 4.2, y - 6], [x + w - 1.8, y - 6], [x + w - 1.8, y - 3.8], [x + w - 4.2, y - 3.8], [x + w - 4.2, y - 6]], tinta); trazo([[x + w - 3, y - 6], [x + w - 3, y - 3.8]], tintaC); }
    if (humo) curva((u) => [x + w * 0.7 + 1.2 + Math.sin(u * 7) * 2, y - alto - 9 - u * 9], 16, tintaC, false, 3);
    trazo([[x - 1, y + 1.6], [x + w * 0.5, y + 2.2], [x + w + 2, y + 1.7]], tintaC); // sombra a la derecha
    for (let i = 0; i < 4; i++) trazo([[x + w + 0.8 + i * 0.9, y - 0.5], [x + w + 1.9 + i * 0.9, y + 1.4]], tintaC);
  };
  casa(30, 62, 13, 8, true); casa(60, 50, 17, 9); casa(86, 64, 13, 8); casa(140, 58, 14, 8, true); casa(170, 72, 16, 9);
  garabato(28, 67, 10); garabato(86, 69, 10); garabato(141, 63, 11); garabato(172, 77, 12); // rótulos a pluma

  // --- pozo ---
  aguada(66, 76, 78, 84, 'piedra', 0.8, (x, y) => ((x - 72) / 5.6) ** 2 + ((y - 81) / 2.6) ** 2 < 1);
  curva((u) => [72 + Math.cos(u * 6.4) * 5.6, 81 + Math.sin(u * 6.4) * 2.6], 24, tinta, true);
  trazo([[66.4, 81], [66.4, 86.5]], tinta); trazo([[77.6, 81], [77.6, 86.5]], tinta); trazo([[66.4, 86.5], [77.6, 86.5]], tinta);
  trazo([[66.4, 81], [66.4, 75], [72, 72], [77.6, 75], [77.6, 81]], tinta);
  rayado(67.5, 82.5, 76.5, 86, 1.4, 0.8, 0.8, tintaC);

  // --- árboles: copa a rizos con aguada y rayado de sombra, tronco con pulso ---
  const arbol = (x: number, y: number, r = 3.6) => {
    aguada(x - r - 1, y - 2 * r - 6, x + r + 1, y - 3, 'bosque', 0.8, (xx, yy) => Math.hypot(xx - x, (yy - (y - r - 5.5)) * 0.95) < r + 0.4);
    curva((u) => { const a = u * 6.28, rr = r + Math.sin(a * 5) * 0.55; return [x + Math.cos(a) * rr, y - r - 5.5 + Math.sin(a) * rr]; }, 40, tinta, true);
    rayado(x - 1, y - r - 5, x + r - 0.5, y - 2.5 - 1, 1.4, 0.8, 0.9, tintaC, (xx, yy) => Math.hypot(xx - x, yy - (y - r - 5.5)) < r - 0.4 && xx - x > -yy + (y - r - 5.5) - 0.5);
    trazo([[x - 0.5, y - 2], [x - 0.6, y]], tinta, true); trazo([[x + 0.6, y - 2], [x + 0.7, y]]); trazo([[x - 2, y + 0.4], [x + 2.2, y + 0.3]], tintaC);
  };
  for (const [x, y] of [[112, 72], [121, 77], [127, 67], [22, 90], [152, 88]]) arbol(x, y, x === 127 ? 3.3 : 3.8);

  // --- molino de agua: torre con tejado cónico y rueda con radios ---
  aguada(166, 87, 177, 102, 'piedra', 0.88, () => true); aguada(163, 80, 180, 88, 'teja', 0.78, poligonoDentro([[163, 88], [171.5, 78], [180, 88]]));
  trazo([[166, 102], [166, 88], [171.5, 78.5], [177, 88], [177, 102]], tinta, true); trazo([[163.6, 88], [179.4, 88]], tinta);
  rayado(166.5, 90, 176, 101, 2.6, 0, 1.6, tintaC); trazo([[170, 102], [170, 97], [173, 97], [173, 102]], tinta);
  curva((u) => [160 + Math.cos(u * 6.4) * 6.5, 102 + Math.sin(u * 6.4) * 6.5], 36, tinta, true);
  curva((u) => [160 + Math.cos(u * 6.4) * 2.2, 102 + Math.sin(u * 6.4) * 2.2], 14, tinta);
  for (let a = 0; a < 8; a++) trazo([[160 + Math.cos(a * 0.785) * 2.2, 102 + Math.sin(a * 0.785) * 2.2], [160 + Math.cos(a * 0.785) * 6.5, 102 + Math.sin(a * 0.785) * 6.5]], tinta);
  trazo([[166.2, 102], [162, 102]], tinta); // eje

  // --- colinas con curvas de nivel, hierbas y rosa de los vientos ---
  for (const [cx, cy, r] of [[188, 40, 14], [188, 40, 9], [188, 40, 4.5]]) curva((u) => [cx + (u - 0.5) * 2 * r * 1.5, cy - Math.sqrt(Math.max(0, 1 - ((u - 0.5) * 2) ** 2)) * r * 0.55], 30, c('tierra', 2));
  for (const [x, y] of [[44, 94], [58, 98], [96, 94], [104, 99], [132, 93], [150, 99], [196, 100], [20, 100], [36, 70], [118, 88], [48, 74]]) { trazo([[x, y], [x - 1, y - 2]], tinta); trazo([[x, y], [x, y - 2.6]], tinta); trazo([[x, y], [x + 1.2, y - 2]], tinta); }
  const rx = 195, ry2 = 126; trazo([[rx, ry2 + 7], [rx, ry2 - 8]], sepia, true); trazo([[rx - 7, ry2], [rx + 7, ry2]], sepia); trazo([[rx, ry2 - 8], [rx - 2.4, ry2 - 4.6]], sepia, true); trazo([[rx, ry2 - 8], [rx + 2.4, ry2 - 4.6]], sepia, true);
  curva((u) => [rx + Math.cos(u * 6.4) * 3.2, ry2 + Math.sin(u * 6.4) * 3.2], 18, sepia); trazo([[rx - 1.8, ry2 - 11.5], [rx - 1.8, ry2 - 14.5], [rx + 1.8, ry2 - 11.5], [rx + 1.8, ry2 - 14.5]], sepia); // N
  // borrón de tinta y rúbrica
  l.zona(28, 126, 33, 130, 'noche', (x, y) => (Math.hypot(x - 30.2, y - 128) < 1.8 + 1.1 * (fbm(x, y, 3) - 0.5) ? 0.12 : null));
  curva((u) => [38 + u * 22, 130 + Math.sin(u * 9) * 1.2 - u * 1.5], 30, tintaC);
}

/** Primer plano: el cuaderno de Elio con el término municipal dibujado (o en blanco). */
export function primerPlanoMapa(dibujado: boolean) {
  const l = new Lienzo(220, 150);
  l.zona(0, 0, 219, 149, 'cuero', (x, y) => 0.5 - 0.1 * (x / 220) - 0.1 * (y / 150) + 0.16 * (fbm(x * 0.08, y * 0.08, 4) - 0.5));
  l.zona(8, 8, 211, 141, 'papel', (x, y) => 0.92 - 0.12 * (Math.abs(x - 110) / 110) ** 2 - 0.08 * (y / 150) + 0.14 * (fbm(x * 0.05, y * 0.05, 9) - 0.5) - 0.25 * Math.max(0, 1 - Math.abs(x - 110) / 5)); l.motas(8, 8, 204, 134, 0.03, 99);
  for (let i = 0; i < 4; i++) l.fina(211 + i * 0.5, 9 + i, 211 + i * 0.5, 141, c('papel', 3 + (i % 2)));
  if (!dibujado) return l;
  dibujoCuaderno(l);
  return l;
}

/** Primer plano: el cielo élfico del observatorio copiado en el cuaderno, de izquierda a derecha como se ve por la cúpula:
 *  el Alba, la Pluma, la Llave, el Ojo cerrado y la Puerta, unidos por la hilera de estrellas punteada. */
export function primerPlanoCielo() {
  const l = primerPlanoMapa(false);
  const tinta = c('noche', 1), tintaC = c('noche', 3);
  const ond = (x: number, y: number, s = 0) => (fbm(x * 0.21 + s, y * 0.21 - s, 41 + Math.floor(s)) - 0.5) * 1.2;
  const trazo = (pts: number[][], col = tinta, gordo = false, hueco = 0) => {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; if (hueco && Math.floor(k / hueco) % 2) continue;
        const X = Math.round((x + ond(x, y)) * 2), Y = Math.round((y + ond(y, x, 5)) * 2); l.px(X, Y, col); if (gordo) { l.px(X + 1, Y, col); l.px(X, Y + 1, col); }
      }
    }
  };
  /** Estrella a tinta: aspa de cuatro puntas. */
  const estrella = (x: number, y: number, r = 1.6) => { trazo([[x - r, y], [x + r, y]], tinta, true); trazo([[x, y - r], [x, y + r]], tinta, true); };
  const une = (p: number[][]) => { trazo(p, tintaC); p.forEach(([x, y]) => estrella(x, y)); };
  // el Alba
  const [ax, ay] = [30, 46];
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, L = k % 2 ? 6 : 10; trazo([[ax + Math.cos(a) * 3, ay + Math.sin(a) * 3], [ax + Math.cos(a) * L, ay + Math.sin(a) * L]], tinta); }
  estrella(ax, ay, 2.6);
  // la Pluma
  const pl = [[58, 104], [61, 90], [64, 76], [67, 62], [71, 48]]; une(pl);
  pl.slice(1, 4).forEach(([x, y]) => { trazo([[x, y], [x - 8, y - 4]], tintaC); trazo([[x, y], [x + 6, y - 1]], tintaC); });
  // la Llave
  const [lx, ly, lr] = [94, 72, 8.5], an = Array.from({ length: 7 }, (_, i) => [lx + lr * Math.cos(Math.PI + (i * 2 * Math.PI) / 6), ly + lr * Math.sin(Math.PI + (i * 2 * Math.PI) / 6)]);
  une(an); trazo([[lx + lr, ly], [129, ly]], tintaC); trazo([[118, ly], [118, ly + 8]], tintaC); trazo([[126, ly], [126, ly + 6]], tintaC); estrella(129, ly); estrella(118, ly + 8); estrella(126, ly + 6);
  // el Ojo cerrado
  const ojo = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [138 + 34 * t, 94 + 10 * Math.sin(Math.PI * t)]; }); une(ojo);
  [0.3, 0.5, 0.7].forEach((t) => { const x = 138 + 34 * t, y = 94 + 10 * Math.sin(Math.PI * t); trazo([[x, y], [x + (t - 0.5) * 8, y + 6]], tintaC); });
  // la Puerta
  const [px, py, pr] = [192, 44, 8], arco = [[px - pr, 62], ...Array.from({ length: 6 }, (_, i) => [px + pr * Math.cos(Math.PI - (i * Math.PI) / 5), py - pr * Math.sin(Math.PI - (i * Math.PI) / 5)]), [px + pr, 62]];
  une(arco);
  // la hilera que las une, punteada
  trazo([[ax + 4, ay + 6], pl[0]], tintaC, false, 3); trazo([pl[4], an[0]], tintaC, false, 3); trazo([[129, ly], ojo[0]], tintaC, false, 3); trazo([ojo[5], arco[0]], tintaC, false, 3);
  return l;
}
