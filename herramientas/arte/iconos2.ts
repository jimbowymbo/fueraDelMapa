// Iconos de inventario del Acto II (16x16 lógicos).
import { Lienzo } from './lienzo';
import { R } from './paleta';
const c = (r: string, i: number) => R[r] + i;
type D = (l: Lienzo) => void;
const luz = (l: Lienzo, x: number, y: number) => { l.px(Math.round(x * 2), Math.round(y * 2), c('hueso', 7)); l.px(Math.round(x * 2) + 1, Math.round(y * 2), c('hueso', 7)); };
/** Hoja de papel algo torcida, con renglones y, si se pide, un sello de color. */
const hoja = (l: Lienzo, rampa = 'papel', sello?: string, tinta = 'sombra', cinta?: string) => {
  l.poli([[3, 1.6], [12.6, 1], [13.4, 14], [3.6, 14.6]], rampa, (x, y) => 0.92 - 0.14 * ((x - 3) / 10) - 0.08 * ((y - 1) / 13));
  for (let i = 0; i < 4; i++) l.fina(5, 4 + i * 2, 11.4 - (i % 2) * 2, 3.8 + i * 2, c(tinta, 4));
  if (sello) { l.bola(10.4, 11.4, 2.2, 2.2, sello, 0.62, 0.3); luz(l, 9.6, 10.6); }
  if (cinta) { l.poli([[4, 10.4], [6.4, 10.4], [6.8, 15], [5.2, 13.8], [3.8, 15]], cinta, 0.6); }
};
const vial = (l: Lienzo, liquido: string | null) => {
  l.zona(5, 5, 11, 14.6, 'cielo', (x, y) => { const u = (x - 8) / 3, v = y > 11.6 ? (y - 11.6) / 3 : 0; return u * u + v * v <= 1 ? 0.8 - 0.24 * u : null; });
  if (liquido) l.zona(5.6, 8, 10.4, 14, liquido, (x, y) => { const u = (x - 8) / 2.4, v = y > 11.6 ? (y - 11.6) / 2.4 : 0; return u * u + v * v <= 1 ? 0.7 - 0.24 * u : null; });
  l.zona(6.6, 2.6, 9.4, 5.4, 'cielo', (x) => 0.84 - 0.1 * (x - 6.6)); l.zona(6.4, 1, 9.6, 3, 'madera', (x) => 0.8 - 0.1 * (x - 6.4)); luz(l, 6, 7.4);
};
const billete = (l: Lienzo, marca: boolean) => {
  l.poli([[2, 6], [13.6, 4.6], [14, 10.6], [2.4, 12]], 'papel', (x, y) => 0.94 - 0.012 * (x - 2) - 0.02 * (y - 5)); for (let i = 0; i < 4; i++) l.px(4, 13 + i * 3, c('cuero', 2));
  l.fina(6, 7.6, 8, 7.4, c('sombra', 3)); l.fina(6, 9.6, 8.6, 9.4, c('sombra', 4));
  if (marca) { l.bola(11, 8, 1.3, 1.3, 'carmin', 0.5, 0.2); l.fina(12.2, 8, 11.4, 10.6, c('carmin', 3)); } else { l.fina(10, 6.8, 12, 6.6, c('sombra', 2)); l.fina(12, 6.6, 10.4, 10.4, c('sombra', 2)); }
};
const aval = (sello: string): D => (l) => { hoja(l, 'hueso', sello, 'sombra', sello); l.fina(4.6, 2.6, 11.6, 2.2, c('oro', 4)); };
export const ICONOS2: Record<string, D> = {
  tarro: (l) => { l.zona(4, 4.6, 12, 14.6, 'cielo', (x, y) => { const u = (x - 8) / 4; return Math.abs(u) <= 1 - (y > 13.4 ? 0.2 : 0) ? 0.8 - 0.26 * u : null; }); l.zona(3.6, 2.6, 12.4, 5, 'metal', (x, y) => 0.8 - 0.05 * (x - 3.6) - 0.06 * (y - 2.6)); for (let i = 0; i < 3; i++) l.px(14 + i * 4, 7, c('sombra', 1)); luz(l, 5, 7); l.fina(5, 8, 5, 12, c('hueso', 7)); },
  sapo: (l) => { l.bola(8, 10.6, 5.6, 3.8, 'hierba', 0.56, 0.36); l.bola(4, 12.8, 2.6, 1.4, 'hierba', 0.46, 0.3); l.bola(12, 12.8, 2.6, 1.4, 'hierba', 0.4, 0.3); l.bola(8, 7.6, 3.8, 2.8, 'hierba', 0.64, 0.3); for (const s of [-1, 1]) { l.bola(8 + s * 2.4, 5.4, 1.5, 1.5, 'oro', 0.8, 0.2); l.px(Math.round((8 + s * 2.4) * 2), 11, 1); } l.fina(6, 8.8, 10, 8.8, c('hierba', 0)); for (const [x, y] of [[6, 11], [10, 10.4], [8, 12]]) l.px(x * 2, Math.round(y * 2), c('oliva', 2)); },
  sal: (l) => { l.poli([[4, 6], [12, 6], [13.4, 14], [2.6, 14]], 'hueso', (x, y) => 0.8 - 0.03 * (x - 3) - 0.01 * (y - 6) + 0.05 * Math.sin(y * 3)); l.poli([[5, 6], [6.4, 3], [9.6, 3], [11, 6]], 'hueso', 0.7); l.fina(5.6, 5.6, 10.4, 5.6, c('cuero', 3)); l.bola(8, 2.6, 2.4, 1.2, 'papel', 0.98, 0.1); for (const [x, y] of [[13, 13], [14, 14.4], [12.4, 14.6]]) l.px(x * 2, Math.round(y * 2), c('papel', 7)); l.fina(6, 9.4, 10, 9.4, c('agua', 2)); },
  poliza: (l) => hoja(l, 'papel', 'oro', 'agua'),
  compas: (l) => { l.capsula(8, 3, 4, 14, 0.8, 'metal', 0.7, 0.4); l.capsula(8, 3, 12, 14, 0.8, 'metal', 0.5, 0.4); l.bola(8, 3, 1.6, 1.6, 'oro', 0.7, 0.3); l.capsula(8, 0.8, 8, 2, 0.6, 'oro', 0.6, 0.3); l.fina(5.4, 9, 10.6, 9, c('oro', 4)); l.px(8, 29, 1); l.px(24, 29, c('carmin', 4)); },
  guardapelo: (l) => { for (let i = 0; i < 9; i++) l.px(Math.round((8 + 5 * Math.cos(Math.PI + i * 0.39)) * 2), Math.round((6 + 4.6 * Math.sin(Math.PI + i * 0.39)) * 2), c('oro', 4 + (i % 2) * 2)); l.bola(8, 10, 3.8, 4.4, 'oro', 0.62, 0.36); l.bola(8, 10, 2.2, 2.8, 'carmin', 0.5, 0.3); luz(l, 6.6, 8); },
  turno: (l) => billete(l, false),
  turno_9: (l) => billete(l, true),
  formulario: (l) => { hoja(l, 'papel', undefined, 'sombra'); for (let i = 0; i < 3; i++) { l.rect(4.6, 10 + i * 1.4, 1, 1, c('sombra', 2)); } l.fina(4.6, 2.4, 11.6, 2, c('carmin', 4)); },
  tiza: (l) => { l.capsula(3.6, 12, 12, 4, 1.7, 'papel', 0.88, 0.3); l.bola(12.4, 3.6, 1.4, 1.4, 'hueso', 0.7, 0.2); for (const [x, y] of [[3, 14], [5, 14.6], [2, 12.6]]) l.px(x * 2, Math.round(y * 2), c('papel', 7)); },
  papeleta: (l) => { l.poli([[3, 4], [13, 3], [13.4, 12], [3.4, 13]], 'papel', (x) => 0.92 - 0.012 * (x - 3)); l.fina(5, 6.4, 11, 5.8, c('sombra', 3)); l.fina(5, 9, 9, 8.6, c('sombra', 4)); l.bola(8, 3.4, 0.9, 0.9, 'carmin', 0.6, 0.2); },
  papeleta_rindete: (l) => { l.poli([[3, 4], [13, 3], [13.4, 12], [3.4, 13]], 'papel', (x) => 0.92 - 0.012 * (x - 3)); l.fina(5, 6.4, 11, 5.8, c('sombra', 3)); l.fina(4.6, 9.4, 11.6, 8.6, c('carmin', 4)); l.fina(4.6, 10.4, 11.6, 9.6, c('carmin', 3)); l.bola(8, 3.4, 0.9, 0.9, 'carmin', 0.6, 0.2); },
  copias: (l) => { for (let i = 0; i < 5; i++) l.poli([[2.6 + (i % 2), 12 - i * 2], [12.6 + (i % 2), 11 - i * 2], [13.4 + (i % 2), 13 - i * 2], [3.4 + (i % 2), 14 - i * 2]], 'carmin', (x) => 0.86 - 0.02 * (x - 3) - 0.04 * (i % 2)); l.fina(5, 4.6, 10, 4, c('carmin', 2)); },
  frasco: (l) => vial(l, null),
  agua_bendita: (l) => { vial(l, 'agua'); l.fina(8, 9, 8, 12.6, c('hueso', 7)); l.fina(6.8, 10.2, 9.2, 10.2, c('hueso', 7)); },
  polvo: (l) => { l.bola(8, 10.6, 4.8, 4.2, 'tela', 0.56, 0.36); l.poli([[5.6, 6.6], [7, 3], [9, 3], [10.4, 6.6]], 'tela', 0.6); l.fina(5.6, 6.6, 10.4, 6.6, c('oro', 5)); for (const [x, y, k] of [[4, 2.4, 245], [11, 1.6, 243], [13, 5, 246], [2.6, 6, 244]]) l.px(x * 2, Math.round(y * 2), k); },
  aval_torre: aval('magia'),
  aval_templo: aval('oro'),
  aval_cofradia: aval('sombra'),
  licencia: (l) => { l.poli([[1.6, 3.6], [14, 3], [14.4, 12.4], [2, 13]], 'hueso', (x, y) => 0.94 - 0.01 * (x - 2) - 0.02 * (y - 3)); l.fina(1.6, 3.6, 14, 3, c('oro', 5)); l.fina(2, 13, 14.4, 12.4, c('oro', 3)); l.fina(4, 6, 12, 5.6, c('sombra', 2)); l.fina(4, 8, 10, 7.7, c('sombra', 4)); l.bola(11.6, 10, 1.8, 1.8, 'carmin', 0.6, 0.3); l.poli([[10.6, 11.4], [12.6, 11.4], [12.8, 15], [11.6, 14], [10.4, 15]], 'carmin', 0.5); },
  carta_orsolo: (l) => { l.poli([[2, 4.6], [14, 4], [14.4, 12.4], [2.4, 13]], 'papel', (x, y) => 0.9 - 0.012 * (x - 2) - 0.02 * (y - 4)); l.fina(2, 4.6, 8.2, 9.2, c('cuero', 3)); l.fina(14, 4, 8.2, 9.2, c('cuero', 3)); l.bola(8.2, 9.4, 1.6, 1.6, 'vino', 0.56, 0.3); },
  tinta_registro: (l) => { l.bola(8, 10.4, 5, 4.2, 'metal', 0.6, 0.4); l.zona(4, 9.6, 12, 14, 'vino', (x, y) => (((x - 8) / 4) ** 2 + ((y - 10.8) / 3.2) ** 2 <= 1 && y > 9.6 ? 0.4 - 0.04 * (x - 8) : null)); l.zona(6, 4, 10, 7, 'metal', (x) => 0.78 - 0.1 * (x - 6)); l.zona(5.4, 2.8, 10.6, 4.2, 'oro', (x) => 0.8 - 0.06 * (x - 5.4)); luz(l, 5, 8.6); },
  profecia: (l) => { l.poli([[3.6, 3], [12.4, 3], [12.4, 13], [3.6, 13]], 'arena', (x, y) => 0.84 - 0.02 * (x - 3.6) + 0.04 * Math.sin(y * 2)); l.capsula(3, 2.6, 13, 2.6, 1.3, 'arena', 0.7, 0.36); l.capsula(3, 13.4, 13, 13.4, 1.3, 'arena', 0.6, 0.36); for (let i = 0; i < 3; i++) l.fina(5, 5.6 + i * 2.2, 11 - i, 5.6 + i * 2.2, c('carmin', 3)); },
  vela: (l) => { l.zona(6.2, 6, 9.8, 14, 'hueso', (x, y) => 0.92 - 0.1 * (x - 6.2) - 0.008 * (y - 6)); l.bola(6.6, 8.4, 0.8, 1.6, 'hueso', 0.95, 0.1); l.zona(4.6, 13.6, 11.4, 15, 'oro', (x) => 0.74 - 0.05 * (x - 4.6)); l.fina(8, 6, 8, 4.6, c('sombra', 1)); l.zona(6.8, 1, 9.2, 5, 'fuego', (x, y) => (((x - 8) / 1.2) ** 2 + ((y - 3.4) / 2.2) ** 2 <= 1 ? 0.5 + 0.14 * (y - 1) : null)); },
  llave_cripta: (l) => { l.zona(2, 3, 8, 9, 'pizarra', (x, y) => { const d = Math.hypot(x - 5, y - 6); return d < 3 && d > 1.4 ? 0.7 - 0.08 * (x - 2) : null; }); l.capsula(7.4, 8, 13, 13.4, 0.9, 'pizarra', 0.62, 0.36); l.capsula(11, 11.6, 12.4, 10, 0.7, 'pizarra', 0.5, 0.3); l.capsula(12.6, 13, 14, 11.6, 0.7, 'pizarra', 0.5, 0.3); l.px(9, 9, c('hueso', 7)); },
  badajo: (l) => { l.capsula(8, 2, 8, 9, 1, 'metal', 0.56, 0.36); l.zona(6.6, 0.8, 9.4, 3.4, 'metal', (x, y) => { const d = Math.hypot(x - 8, y - 2.1); return d < 1.4 && d > 0.5 ? 0.7 : null; }); l.bola(8, 11.6, 3.4, 3.4, 'metal', 0.56, 0.4); luz(l, 6.6, 10.2); },
  dedal: (l) => { l.zona(4, 3, 12, 14, 'metal', (x, y) => { const m = 2.6 + 1.2 * ((y - 3) / 11), u = (x - 8) / m; if (Math.abs(u) > 1 || (y < 4.4 && Math.abs(u) > 0.7)) return null; return 0.8 - 0.34 * u - (Math.floor(x * 1.4 + (Math.floor(y * 1.2) % 2) * 0.7) % 2 && y < 11 ? 0.12 : 0); }); l.zona(3.4, 12.4, 12.6, 14.4, 'metal', (x) => 0.9 - 0.06 * (x - 3.4)); luz(l, 6, 5.6); },
};
