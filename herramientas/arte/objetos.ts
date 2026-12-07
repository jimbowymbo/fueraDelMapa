// Iconos de inventario (16x16), cursores (16x16) y objetos de escena.
import { Lienzo } from './lienzo';
import { R, UI } from './paleta';
const c = (r: string, i: number) => R[r] + i;
type D = (l: Lienzo) => void;
const papel: D = (l) => { l.zona(2, 3, 13, 13, 'papel', (x, y) => 0.9 - 0.02 * (x + y)); };
const tintero = (lleno: string | null, extra?: D): D => (l) => {
  l.zona(3, 6, 12, 14, 'metal', (x, y) => { const u = (x - 7.5) / 5; return Math.abs(u) > 1 - 0.03 * (14 - y) ? null : 0.7 - 0.35 * (u + 1) / 2; });
  l.rect(5, 3, 6, 3, c('metal', 4)); l.rect(6, 4, 4, 1, lleno ? c(lleno, 1) : c('sombra', 2)); if (extra) extra(l);
};
export const ICONOS: Record<string, D> = {
  cuaderno: (l) => { l.zona(2, 2, 13, 14, 'cuero', (x) => 0.6 - 0.03 * x); l.rect(4, 4, 8, 8, c('papel', 6)); l.linea(5, 9, 10, 6, c('teja', 3)); l.rect(7, 7, 2, 2, c('tela', 3)); l.rect(2, 2, 2, 13, c('cuero', 1)); },
  pluma: (l) => { l.linea(3, 13, 12, 3, c('hueso', 6), 2); l.linea(8, 4, 13, 2, c('hueso', 4)); l.linea(9, 7, 14, 5, c('hueso', 5)); l.set(3, 14, 1); l.set(2, 15, 1); },
  mapa_sellado: (l) => { l.zona(1, 6, 14, 11, 'cuero', (_x, y) => 0.7 - 0.08 * (y - 6)); l.rect(1, 6, 2, 6, c('cuero', 1)); l.rect(13, 6, 2, 6, c('cuero', 5)); l.bola(8, 8.5, 2.5, 2.5, 'carmin', 0.6, 0.3); },
  tintero: tintero(null),
  tintero_hollin: tintero('sombra', (l) => { l.set(6, 2, 1); l.set(9, 1, 1); }),
  tintero_vinagre: tintero('oliva', (l) => { l.set(7, 4, c('oliva', 6)); }),
  tinta: tintero('noche', (l) => { l.rect(6, 4, 4, 1, c('noche', 2)); l.set(8, 8, c('noche', 3)); l.set(7, 9, c('noche', 3)); }),
  atizador: (l) => { l.linea(3, 2, 12, 12, c('metal', 3), 2); l.linea(12, 12, 14, 10, c('metal', 3), 2); l.rect(2, 1, 3, 3, c('madera', 4)); },
  hollin: (l) => { l.bola(8, 10, 5, 3, 'sombra', 0.3, 0.3); l.bola(6, 7, 2, 2, 'sombra', 0.25, 0.2); l.set(11, 6, 1); l.set(4, 5, 1); },
  vinagre: (l) => { l.zona(5, 6, 10, 14, 'oliva', (x) => 0.75 - 0.08 * (x - 5)); l.rect(7, 2, 2, 4, c('oliva', 5)); l.rect(7, 1, 2, 1, c('madera', 5)); l.rect(6, 9, 4, 3, c('papel', 6)); },
  pan: (l) => { l.bola(8, 9, 6, 4, 'arena', 0.5, 0.35); l.linea(5, 8, 7, 10, c('tierra', 2)); l.linea(8, 7, 10, 9, c('tierra', 2)); },
  caja: (l) => { l.zona(2, 6, 13, 13, 'madera', (x) => 0.65 - 0.03 * x); l.zona(2, 4, 13, 6, 'madera', () => 0.8); l.rect(7, 6, 2, 3, c('oro', 5)); },
  lupa: (l) => { l.elipse(6, 6, 5, 5, c('metal', 3)); l.elipse(6, 6, 3.4, 3.4, c('cielo', 6)); l.set(5, 5, c('cielo', 7)); l.linea(10, 10, 14, 14, c('madera', 3), 2); },
  insignia: (l) => { l.poli([[3, 2], [13, 2], [13, 8], [8, 14], [3, 8]], 'tela', (x) => 0.7 - 0.04 * x); l.bola(8, 6, 2.5, 2.5, 'oro', 0.7, 0.3); l.linea(4, 6, 12, 6, c('oro', 5)); },
  salvoconducto: (l) => { papel(l); l.linea(4, 5, 11, 5, c('cuero', 1)); l.linea(4, 7, 9, 7, c('cuero', 1)); l.bola(10, 11, 2.5, 2.5, 'carmin', 0.6, 0.3); },
  dado: (l) => { l.zona(3, 4, 12, 13, 'hueso', (x, y) => 0.95 - 0.03 * (x + y - 7)); l.rect(7, 8, 2, 2, 1); l.rect(3, 13, 10, 1, c('hueso', 2)); l.rect(12, 5, 1, 9, c('hueso', 2)); },
  bota: (l) => { l.zona(5, 2, 9, 12, 'cuero', (x) => 0.6 - 0.08 * (x - 5)); l.zona(5, 10, 14, 13, 'cuero', (x) => 0.55 - 0.03 * (x - 5)); l.rect(4, 14, 11, 1, c('cuero', 0)); l.rect(5, 2, 5, 1, c('cuero', 6)); },
  cuerda: (l) => { for (let i = 0; i < 3; i++) { l.elipse(8, 6 + i * 3, 5, 2.5, c('arena', 3 + i)); l.elipse(8, 6 + i * 3, 3, 1, 0); } l.linea(12, 12, 14, 15, c('arena', 4)); },
};
const punta: D = (l) => { l.poliC([[0, 0], [0, 8], [2, 6], [6, 6]], UI.blanco); l.linea(0, 0, 0, 8, UI.negro); l.linea(0, 0, 6, 6, UI.negro); l.linea(0, 8, 2, 6, UI.negro); l.linea(2, 6, 6, 6, UI.negro); };
export const CURSORES: Record<string, D> = {
  andar: (l) => { l.poliC([[0, 0], [0, 11], [3, 8], [8, 8]], UI.blanco); l.linea(0, 0, 0, 11, UI.negro); l.linea(0, 0, 8, 8, UI.negro); l.linea(0, 11, 3, 8, UI.negro); l.linea(3, 8, 8, 8, UI.negro); },
  mirar: (l) => { punta(l); l.elipse(10, 11, 5, 3, UI.blanco); l.elipse(10, 11, 2, 2, UI.cian); l.set(10, 11, UI.negro); },
  coger: (l) => { punta(l); l.rect(7, 9, 7, 6, UI.amarillo); for (let i = 0; i < 4; i++) l.rect(7 + i * 2, 6, 1, 4, UI.amarillo); l.rect(5, 10, 2, 3, UI.amarillo); },
  hablar: (l) => { punta(l); l.elipse(10, 10, 5, 4, UI.rosa); l.poliC([[7, 12], [6, 16], [10, 13]], UI.rosa); l.rect(8, 9, 1, 1, UI.negro); l.rect(10, 9, 1, 1, UI.negro); l.rect(12, 9, 1, 1, UI.negro); },
  usar: (l) => { punta(l); l.elipse(10, 11, 4, 4, UI.verde); l.elipse(10, 11, 1.5, 1.5, UI.negro); for (const [x, y] of [[10, 6], [10, 15], [5, 11], [14, 11]]) l.rect(x, y, 1, 1, UI.verde); },
  salir: (l) => { punta(l); l.poliC([[8, 8], [12, 8], [12, 5], [16, 10.5], [12, 16], [12, 13], [8, 13]], UI.naranja); },
  bolsa: (l) => { l.zona(2, 5, 13, 14, 'cuero', (x, y) => { const u = (x - 7.5) / 6; return Math.abs(u) > 1 - 0.02 * (14 - y) ** 1.5 ? null : 0.7 - 0.3 * (u + 1) / 2; }); l.rect(5, 3, 6, 2, c('cuero', 2)); l.rect(4, 5, 8, 1, c('arena', 4)); l.rect(7, 8, 2, 2, c('oro', 5)); },
};
/** Objetos visibles en escena: [ancho, alto, dibujo]. */
export const ESCENA: Record<string, [number, number, D]> = {
  e_tintero: [8, 8, (l) => { l.zona(1, 3, 6, 7, 'metal', (x) => 0.7 - 0.08 * x); l.rect(2, 1, 4, 2, c('metal', 4)); l.rect(3, 1, 2, 1, c('sombra', 1)); }],
  e_mapas: [24, 16, (l) => { for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) l.bola(12 + (j - i / 2) * 5, 3 + i * 3, 2.6, 2.6, (i + j) % 2 ? 'papel' : 'arena', 0.6, 0.3); }],
  e_atizador: [6, 30, (l) => { l.linea(1, 2, 3, 28, c('metal', 4), 2); l.rect(0, 0, 4, 3, c('madera', 4)); l.rect(3, 27, 3, 2, c('metal', 4)); }],
  e_vinagre: [6, 14, (l) => { l.zona(0, 5, 5, 13, 'oliva', (x) => 0.75 - 0.08 * x); l.rect(2, 1, 2, 4, c('oliva', 5)); l.rect(2, 0, 2, 1, c('madera', 5)); l.rect(1, 8, 4, 3, c('papel', 6)); }],
  e_pan: [12, 7, (l) => { l.bola(6, 3.5, 5.5, 3, 'arena', 0.5, 0.35); l.linea(3, 2, 5, 4, c('tierra', 2)); l.linea(6, 2, 8, 4, c('tierra', 2)); }],
  e_dado: [7, 7, (l) => { l.zona(0, 0, 5, 5, 'hueso', (x, y) => 0.95 - 0.04 * (x + y)); l.rect(2, 2, 2, 2, 1); l.rect(0, 6, 7, 1, c('hueso', 2)); l.rect(6, 1, 1, 6, c('hueso', 2)); }],
  e_bota: [10, 10, (l) => { l.zona(2, 0, 6, 7, 'cuero', (x) => 0.6 - 0.08 * x); l.zona(2, 6, 9, 8, 'cuero', (x) => 0.55 - 0.03 * x); l.rect(1, 9, 9, 1, c('cuero', 0)); }],
  e_tampon: [9, 7, (l) => { l.rect(0, 4, 9, 3, c('madera', 3)); l.rect(3, 1, 3, 3, c('madera', 5)); l.rect(2, 0, 5, 1, c('madera', 6)); }],
  e_caja: [16, 11, (l) => { l.zona(0, 3, 15, 10, 'madera', (x) => 0.65 - 0.02 * x); l.zona(0, 0, 15, 3, 'madera', () => 0.8); l.rect(7, 3, 2, 3, c('oro', 5)); }],
  e_barrera_cerrada: [76, 8, (l) => { for (let x = 0; x < 76; x++) for (let y = 2; y < 6; y++) l.set(x, y, Math.floor(x / 8) % 2 ? c('teja', 4) : c('hueso', 6)); l.rect(0, 0, 4, 8, c('madera', 3)); }],
  e_barrera_abierta: [8, 60, (l) => { for (let y = 0; y < 60; y++) for (let x = 2; x < 6; x++) l.set(x, y, Math.floor(y / 8) % 2 ? c('teja', 4) : c('hueso', 6)); l.rect(0, 56, 8, 4, c('madera', 3)); }],
};
/** Primer plano: el cuaderno de Elio con el término municipal dibujado (o en blanco). */
export function primerPlanoMapa(dibujado: boolean) {
  const l = new Lienzo(220, 150);
  l.zona(0, 0, 219, 149, 'cuero', (x, y) => 0.5 - 0.1 * (x / 220) - 0.1 * (y / 150));
  l.zona(8, 8, 211, 141, 'papel', (x, y) => 0.92 - 0.12 * (Math.abs(x - 110) / 110) ** 2 - 0.08 * (y / 150)); l.motas(8, 8, 204, 134, 0.05, 99);
  l.linea(110, 8, 110, 141, c('papel', 2));
  if (!dibujado) return l;
  const t = c('noche', 2), casa = (x: number, y: number, w = 12) => { l.linea(x, y, x + w, y, t); l.linea(x, y, x, y - 7, t); l.linea(x + w, y, x + w, y - 7, t); l.linea(x - 2, y - 7, x + w / 2, y - 13, t); l.linea(x + w / 2, y - 13, x + w + 2, y - 7, t); };
  casa(30, 60); casa(60, 48, 16); casa(84, 62); casa(140, 56); casa(170, 70, 14);
  l.elipse(72, 78, 5, 5, t); l.elipse(72, 78, 3.6, 3.6, c('papel', 6)); // pozo
  for (let x = 20; x < 200; x++) l.set(x, 104 + Math.round(Math.sin(x * 0.08) * 5), c('tela', 3)); for (let x = 20; x < 200; x += 2) l.set(x, 108 + Math.round(Math.sin(x * 0.08) * 5), c('tela', 4));
  l.elipse(176, 100, 7, 7, t); l.linea(176, 93, 176, 107, t); l.linea(169, 100, 183, 100, t); // molino
  for (let x = 40; x < 196; x += 4) l.rect(x, 84 + Math.round(Math.sin(x * 0.05) * 3), 2, 1, c('teja', 3)); // camino
  l.rect(196, 80, 4, 8, t); l.linea(190, 124, 200, 124, c('teja', 3)); l.linea(195, 119, 195, 129, c('teja', 3)); l.linea(195, 117, 193, 121, c('teja', 3)); l.linea(195, 117, 197, 121, c('teja', 3));
  return l;
}
