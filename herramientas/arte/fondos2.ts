// Fase 2: seis fondos de zonas distintas, con la calidad que tendrá toda la primera versión.
import { Lienzo, azar, fbm, ruido } from './lienzo';
import { R } from './paleta';
import { type Escena, mascara, cielo, colinas, interior, mesa, barril, fuego, agua, puerta, sombraSuelo, acabado, foco, hierbajos } from './fondos';
const c = (r: string, i: number) => R[r] + i;
const W = 320, H = 200;
/** Sillares: muro de piedra con hiladas, juntas y variación por bloque. */
export function sillares(l: Lienzo, x0: number, y0: number, x1: number, y1: number, rampa: string, semilla: number, t = 0.55, alto = 9, ancho = 18, dentro?: (x: number, y: number) => boolean) {
  l.zona(x0, y0, x1, y1, rampa, (x, y) => {
    if (dentro && !dentro(x, y)) return null;
    const fila = Math.floor(y / alto), u = (x + (fila % 2) * ancho * 0.5) / ancho, col = Math.floor(u), fx = u - col, fy = y / alto - fila;
    return t + 0.2 * (ruido(col * 3.7, fila * 5.1, semilla) - 0.5) + 0.14 * (fbm(x * 0.3, y * 0.3, semilla + 1) - 0.5) - (fy < 0.1 || fx < 0.05 ? 0.22 : 0) + (fy > 0.1 && fy < 0.22 ? 0.07 : 0) - 0.16 * ((x - x0) / (x1 - x0 + 1) - 0.5);
  });
}
/** Columna cilíndrica con basa y capitel. */
export function columna(l: Lienzo, x: number, y0: number, y1: number, r: number, rampa: string, estrias = true) {
  l.zona(x - r, y0, x + r, y1, rampa, (xx, yy) => { const u = (xx - x) / r; if (Math.abs(u) > 1) return null; return 0.72 - 0.42 * (u * 0.5 + 0.5) + (estrias ? 0.07 * Math.sin(u * 9) : 0) + 0.1 * (fbm(xx * 0.4, yy * 0.15, x) - 0.5); });
  for (const [yy, h, e] of [[y0, 5, 1.35], [y1 - 5, 6, 1.45]]) l.zona(x - r * e, yy, x + r * e, yy + h - 1, rampa, (xx, y2) => 0.78 - 0.4 * ((xx - x) / (r * e) * 0.5 + 0.5) - 0.06 * (y2 - yy));
}
export function antorcha(l: Lienzo, x: number, y: number, s = 1) {
  l.capsula(x, y, x, y + 9 * s, 0.9 * s, 'cuero', 0.4, 0.3); l.zona(x - 2 * s, y - 1, x + 2 * s, y + 1, 'metal', (xx) => 0.5 - 0.2 * ((xx - x) / 2));
  fuego(l, x - 2.5 * s, y - 8 * s, 5 * s, 7.5 * s, Math.round(x * 3 + y));
}
export function estrellas(l: Lienzo, yMax: number, semilla: number, n = 150) { const r = azar(semilla); for (let i = 0; i < n; i++) { const X = Math.floor(r() * W * 2), Y = Math.floor(r() * yMax * 2), b = r(); l.px(X, Y, c('hueso', 3 + Math.floor(b * 5))); if (b > 0.93) { l.px(X + 1, Y, c('hueso', 5)); l.px(X - 1, Y, c('hueso', 5)); l.px(X, Y + 1, c('hueso', 5)); l.px(X, Y - 1, c('hueso', 5)); } } }
/** Árbol muerto y retorcido en silueta. */
export function arbolSeco(l: Lienzo, x: number, y: number, h: number, rampa: string, t: number, semilla: number) {
  const r = azar(semilla), rama = (x0: number, y0: number, an: number, len: number, g: number, n: number) => {
    const x1 = x0 + Math.cos(an) * len, y1 = y0 + Math.sin(an) * len; l.capsula(x0, y0, x1, y1, g, rampa, t, 0.22);
    if (n > 0) { rama(x1, y1, an - 0.35 - r() * 0.5, len * (0.6 + r() * 0.2), g * 0.62, n - 1); rama(x1, y1, an + 0.3 + r() * 0.5, len * (0.55 + r() * 0.2), g * 0.62, n - 1); }
  };
  l.zona(x - h * 0.12, y - h * 0.1, x + h * 0.12, y + 1, rampa, (xx, yy) => (Math.abs(xx - x) < h * 0.045 + (yy - y + h * 0.1) * 0.5 ? t : null));
  rama(x, y, -Math.PI / 2 + (r() - 0.5) * 0.3, h * 0.42, h * 0.045, 4);
}

function posada(): Escena {
  const f = new Lienzo(W, H); interior(f, 128, 'madera', 201, 0.5, 0.28);
  // ventanal a la noche
  f.rect(118, 30, 40, 44, c('cuero', 1)); f.zona(120, 32, 155, 71, 'noche', (x, y) => 0.25 + 0.35 * ((y - 32) / 40) + 0.1 * (fbm(x * 0.1, y * 0.1, 3) - 0.5));
  { const r = azar(7); for (let i = 0; i < 26; i++) f.px(Math.round((120 + r() * 36) * 2), Math.round((32 + r() * 30) * 2), c('hueso', 4 + Math.floor(r() * 4))); }
  f.bola(146, 42, 4.2, 4.2, 'hueso', 0.9, 0.12); f.elipse(147.6, 41, 3.4, 3.6, c('noche', 3));
  f.rect(137, 32, 2, 40, c('cuero', 2)); f.rect(120, 51, 36, 2, c('cuero', 2)); f.zona(116, 74, 159, 77, 'madera', (x) => 0.72 - 0.2 * ((x - 116) / 44));
  // gran chimenea de piedra con campana
  sillares(f, 8, 30, 92, 128, 'piedra', 203, 0.52, 8, 15, (x, y) => y > 66 || Math.abs(x - 50) < 16 + (y - 30) * 0.72);
  f.zona(4, 64, 96, 70, 'madera', (x, y) => 0.75 - 0.25 * ((x - 4) / 92) - 0.06 * (y - 64)); f.fina(4, 64, 96, 64, c('madera', 7));
  f.zona(24, 78, 76, 128, 'sombra', (x, y) => (y > 86 || Math.abs(x - 50) < 26 * Math.sqrt(Math.max(0, 1 - ((86 - y) / 8) ** 2)) ? 0.06 + 0.1 * ((y - 78) / 50) : null));
  fuego(f, 30, 100, 40, 28, 205); f.zona(26, 124, 74, 128, 'cuero', () => 0.2);
  for (const x of [30, 44, 58, 70]) { f.capsula(x, 60, x + 1, 56, 1.4, 'metal', 0.55, 0.4); } f.bola(84, 59, 3, 4, 'metal', 0.5, 0.4); // jarras y caldero sobre la repisa
  // escalera al piso de arriba
  for (let i = 0; i < 9; i++) { const x = 236 + i * 9, y = 120 - i * 10; f.zona(x, y, 319, y + 10, 'madera', (xx, yy) => (yy - y < 2.5 ? 0.78 - 0.2 * ((xx - x) / 80) : 0.42 - 0.012 * (xx - x) + 0.08 * (fbm(xx * 0.2, yy * 1.4, i) - 0.5))); }
  f.linea(232, 100, 316, 6, c('cuero', 2), 1.5); for (let i = 0; i < 9; i++) f.capsula(238 + i * 9, 116 - i * 10, 238 + i * 9, 95 - i * 10, 0.8, 'madera', 0.6, 0.3);
  f.zona(286, 84, 310, 128, 'cuero', (x, y) => (y > 92 || Math.hypot(x - 298, y - 92) < 12 ? 0.34 - 0.12 * ((x - 286) / 24) + 0.1 * Math.sin((x - 286) * 1.3) : null)); f.bola(291, 110, 1.4, 1.4, 'metal', 0.6, 0.3); f.zona(284, 82, 312, 128, 'sombra', (x, y) => { const d = y > 92 ? Math.abs(x - 298) : Math.hypot(x - 298, y - 92); return d >= 12 && d < 14 ? 0.2 : null; }); // puerta de la bodega
  // estante de barriles y cornamenta de madera tallada
  for (let i = 0; i < 4; i++) barril(f, 168 + i * 16, 34, 14, 22); f.zona(164, 56, 234, 59, 'madera', (x) => 0.75 - 0.2 * ((x - 164) / 70));
  for (let i = 0; i < 3; i++) barril(f, 176 + i * 17, 100, 15, 26);
  // lámpara de rueda con velas
  f.fina(200, 9, 200, 22, c('metal', 2)); f.zona(176, 22, 224, 26, 'cuero', (x, y) => (((x - 200) / 24) ** 2 + ((y - 24) / 2.2) ** 2 <= 1 ? 0.5 - 0.2 * ((x - 200) / 24) : null));
  for (const x of [180, 190, 200, 210, 220]) { f.rect(x - 0.5, 18 + Math.abs(x - 200) * 0.06, 1, 4, c('hueso', 6)); f.px(Math.round(x * 2), Math.round((17 + Math.abs(x - 200) * 0.06) * 2), 236); f.px(Math.round(x * 2), Math.round((16.5 + Math.abs(x - 200) * 0.06) * 2), 238); }
  mesa(f, 104, 108, 96, 30); for (const [x, t] of [[118, 'metal'], [150, 'oro'], [176, 'metal']] as [number, string][]) f.capsula(x, 107, x, 104, 1.6, t, 0.6, 0.4); f.bola(134, 107, 5, 1.8, 'arena', 0.6, 0.3);
  f.zona(96, 126, 208, 131, 'madera', (x, y) => 0.5 - 0.1 * (y - 126)); // banco
  // luz del fuego: charco cálido y penumbra general
  f.matiz(0, 0, W, H, (x, y) => { const d = Math.hypot((x - 50) / 150, (y - 118) / 95); return 2.2 * Math.max(0, 1 - d) - 1.3 * Math.min(1, Math.max(0, d - 0.75)); });
  foco(f, 200, 150, 60, 24, 1.1);
  return { fondo: f, mascara: mascara([[6, 134], [230, 134], [236, 150], [314, 150], [318, 198], [2, 198]], [[100, 132, 104, 8]]), capas: [] };
}
function puerto(): Escena {
  const f = new Lienzo(W, H); cielo(f, 92, 311, 0.4, 1, 'cielo');
  // horizonte: faro y promontorio
  f.zona(0, 70, 120, 94, 'pizarra', (x, y) => (y > 92 - 16 * Math.exp(-(((x - 30) / 46) ** 2)) - 3 * fbm(x * 0.1, 0, 5) ? 0.55 - 0.02 * (y - 70) + 0.12 * (fbm(x * 0.2, y * 0.2, 6) - 0.5) : null));
  f.zona(24, 44, 34, 78, 'hueso', (x, y) => (Math.abs(x - 29) < 2.2 + (y - 44) * 0.06 ? 0.9 - 0.35 * ((x - 26) / 6) - (Math.floor((y - 44) / 8) % 2 ? 0.3 : 0) : null)); f.zona(25, 39, 33, 44, 'oro', (x) => 0.8 - 0.1 * (x - 25)); f.poli([[24, 39], [29, 33], [34, 39]], 'teja', 0.5);
  agua(f, [[0, 92], [320, 92], [320, 134], [0, 134]]); f.matiz(0, 92, W, 12, (_x, y) => 1.4 * (1 - (y - 92) / 12));
  // barco amarrado
  const casco = [[176, 96], [300, 92], [292, 122], [190, 124]];
  f.poli(casco, 'cuero', (x, y) => 0.6 - 0.25 * ((x - 176) / 124) - 0.03 * (y - 92) + 0.1 * Math.sin(y * 1.7) + 0.1 * (fbm(x * 0.2, y, 9) - 0.5)); f.linea(176, 96, 300, 92, c('oro', 4), 1); f.zona(278, 80, 304, 94, 'cuero', (x, y) => 0.55 - 0.02 * (x - 278) - 0.02 * (y - 80)); f.zona(282, 84, 287, 89, 'oro', () => 0.75); f.zona(292, 84, 297, 89, 'oro', () => 0.7);
  for (const [mx, top] of [[214, 14], [256, 26]]) { f.capsula(mx, 96, mx, top, 1.3, 'madera', 0.6, 0.35); f.capsula(mx - 20, top + 12, mx + 20, top + 10, 0.8, 'madera', 0.55, 0.3);
    f.zona(mx - 20, top + 12, mx + 20, top + 52, 'papel', (x, y) => { const v = (y - top - 12) / 40, m = 19 - 3 * Math.sin(v * Math.PI); return Math.abs(x - mx) > m ? null : 0.9 - 0.3 * ((x - mx + 20) / 40) - 0.14 * Math.sin(v * Math.PI) + 0.06 * Math.sin(y * 0.9); });
    f.fina(mx, top, mx - 36, 96, c('cuero', 2)); f.fina(mx, top, mx + 34, 94, c('cuero', 2)); f.poli([[mx, top - 6], [mx + 9, top - 4], [mx, top - 1]], 'carmin', 0.6); }
  // sede del Gremio: fachada de sillería con arco, estandartes y reloj de arena
  sillares(f, 0, 20, 150, 132, 'arena', 313, 0.62, 10, 20);
  f.poli([[-4, 22], [70, -14], [154, 22]], 'teja', (x, y) => { const fila = Math.floor(y / 2.6), u = (x + (fila % 2) * 2.2) / 4.4, fx = u - Math.floor(u); return 0.62 - 0.3 * ((x + 4) / 158) + 0.12 * Math.sin(fx * Math.PI) - 0.2 * (y / 2.6 - fila) * 0.5; });
  f.zona(-2, 20, 152, 25, 'piedra', (x, y) => 0.75 - 0.25 * (x / 150) - 0.08 * (y - 20)); f.matiz(0, 25, 150, 8, (_x, y) => -1.8 * (1 - (y - 25) / 8));
  f.zona(48, 62, 100, 132, 'sombra', (x, y) => (y > 88 || Math.hypot(x - 74, y - 88) < 26 ? 0.12 + 0.2 * ((y - 62) / 70) : null));
  f.zona(44, 58, 104, 132, 'piedra', (x, y) => { const d = y > 88 ? Math.abs(x - 74) : Math.hypot(x - 74, y - 88); return d >= 26 && d < 30 ? 0.8 - 0.3 * ((x - 44) / 60) - (Math.floor(Math.atan2(y - 88, x - 74) * 5) % 2 && y <= 88 ? 0.12 : 0) : null; });
  f.zona(52, 96, 96, 132, 'cuero', (x, y) => 0.5 - 0.2 * ((x - 52) / 44) + 0.1 * Math.sin((x - 52) * 1.1) + 0.08 * (fbm(x * 1.2, y * 0.1, 2) - 0.5)); f.rect(73.5, 96, 1, 36, c('sombra', 1)); f.bola(70, 114, 1.5, 1.5, 'oro', 0.75, 0.3); f.bola(78, 114, 1.5, 1.5, 'oro', 0.75, 0.3);
  for (const [x, rp] of [[18, 'carmin'], [124, 'tela']] as [number, string][]) { f.capsula(x - 7, 40, x + 7, 40, 0.8, 'oro', 0.7, 0.3); f.zona(x - 6, 41, x + 6, 84, rp, (xx, yy) => (yy > 78 + 5 * Math.abs((xx - x) / 6) - 5 ? (yy > 84 - 6 * Math.abs((xx - x) / 6) ? null : 0.6) : 0.66 - 0.2 * ((xx - x + 6) / 12) + 0.1 * Math.sin(xx * 1.3 + yy * 0.25))); f.bola(x, 56, 3, 3, 'oro', 0.75, 0.3); }
  f.elipse(74, 42, 9, 9, c('piedra', 2)); f.elipse(74, 42, 7.4, 7.4, c('papel', 7)); f.poli([[70, 37], [78, 37], [74, 42]], 'oro', 0.7); f.poli([[70, 47], [78, 47], [74, 42]], 'oro', 0.55);
  for (const x of [14, 122]) { f.rect(x - 2, 98, 16, 22, c('cuero', 1)); f.zona(x, 100, x + 11, 117, 'noche', (xx, yy) => 0.4 + 0.3 * ((yy - 100) / 18) + (xx - x + yy - 100 > 12 && xx - x + yy - 100 < 16 ? 0.25 : 0)); f.rect(x + 5, 100, 1, 18, c('cuero', 2)); }
  // muelle de tablones
  f.zona(0, 132, W - 1, H - 1, 'madera', (x, y) => { const k = Math.floor((y - 132) / (3 + (y - 132) * 0.07)), prof = (y - 132) / 68, u = (x - 160) / (1 + 0.5 * prof) / 30 + k * 0.37, fx = u - Math.floor(u); return 0.5 + 0.22 * prof + 0.16 * (ruido(Math.floor(u) * 3.3, k * 1.7, 31) - 0.5) + 0.1 * (fbm(x * 0.5, y * 0.2, 32) - 0.5) - (fx < 0.04 ? 0.25 : 0); });
  f.matiz(0, 132, W, 8, (_x, y) => -1.6 * (1 - (y - 132) / 8));
  for (const x of [164, 236, 306]) { f.zona(x - 4, 112, x + 4, 140, 'cuero', (xx) => 0.55 - 0.3 * ((xx - x + 4) / 8)); f.zona(x - 4.6, 112, x + 4.6, 115, 'cuero', () => 0.7); for (let i = 0; i < 3; i++) f.fina(x - 4, 120 + i * 2, x + 4, 121 + i * 2, c('arena', 4)); sombraSuelo(f, x + 5, 141, 8, 2.5); }
  // mercancía: cajas, barriles y una red
  for (const [x, y, w, h] of [[250, 146, 26, 20], [272, 138, 22, 16], [262, 128, 18, 14]]) { f.zona(x, y, x + w, y + h, 'madera', (xx, yy) => 0.66 - 0.25 * ((xx - x) / w) + 0.12 * (fbm(xx * 0.3, yy * 2, x) - 0.5) - (xx - x < 1.5 || x + w - xx < 1.5 || yy - y < 1.5 || y + h - yy < 1.5 ? 0.2 : 0)); f.fina(x, y, x + w, y + h, c('cuero', 1)); }
  barril(f, 224, 144, 18, 26); barril(f, 296, 150, 18, 26); sombraSuelo(f, 270, 168, 54, 5);
  { const r = azar(33); for (let i = 0; i < 5; i++) { const x = 30 + r() * 250, y = 20 + r() * 50; f.fina(x - 2, y - 1, x, y, c('hueso', 7)); f.fina(x, y, x + 2, y - 1.4, c('hueso', 7)); } }
  return { fondo: f, mascara: mascara([[0, 138], [320, 138], [320, 199], [0, 199]], [[222, 138, 98, 34]]), capas: [] };
}
function cienaga(): Escena {
  const f = new Lienzo(W, H);
  f.zona(0, 0, W - 1, 110, 'verdegris', (x, y) => 0.3 + 0.5 * (y / 110) + 0.12 * (fbm(x * 0.02, y * 0.04, 41) - 0.5));
  f.bola(232, 34, 13, 13, 'hueso', 0.72, 0.1); f.matiz(190, 0, 90, 80, (x, y) => 1.6 * Math.max(0, 1 - Math.hypot(x - 232, y - 34) / 42));
  for (const [y, amp, t, s] of [[84, 30, 0.62, 43], [96, 22, 0.48, 45]] as number[][]) f.zona(0, y - amp - 8, W - 1, 112, 'verdegris', (x, yy) => (yy > y - amp * (0.5 + 0.5 * fbm(x * 0.03, 0, s)) - 5 * Math.abs(Math.sin(x * 0.4 + s)) * fbm(x * 0.2, 1, s) ? t - 0.2 * ((yy - y + amp) / (amp + 20)) : null));
  for (const [x, h, t] of [[40, 70, 0.36], [120, 52, 0.42], [262, 84, 0.3], [196, 46, 0.45]] as number[][]) arbolSeco(f, x, 112, h, 'verdegris', t, x);
  // agua estancada con reflejos y niebla
  f.zona(0, 108, W - 1, H - 1, 'oliva', (x, y) => 0.26 + 0.2 * ((y - 108) / 92) + 0.16 * (fbm(x * 0.05, y * 0.3, 47) - 0.5) + (Math.sin(y * 2.2 + fbm(x * 0.1, y * 0.2, 48) * 9) > 0.86 ? 0.2 : 0));
  f.matiz(200, 108, 70, 60, (x, y) => 1.6 * Math.max(0, 1 - Math.abs(x - 232 - 4 * Math.sin(y * 0.8)) / (6 + (y - 108) * 0.2)) * Math.max(0, 1 - (y - 108) / 60));
  // islotes de turba y pasarela
  const isla = (cx: number, cy: number, rx: number, ry: number, s: number) => { f.zona(cx - rx, cy - ry, cx + rx, cy + ry + 3, 'musgo', (x, y) => { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + 0.5 * (fbm(x * 0.15, y * 0.3, s) - 0.5); return d > 1 ? (d < 1.25 && y > cy ? 0.15 : null) : 0.5 - 0.2 * ((y - cy) / ry) + 0.2 * (fbm(x * 0.2, y * 0.4, s + 1) - 0.5); }); hierbajos(f, cx - rx * 0.8, cy - ry * 0.6, rx * 1.6, ry * 1.2, s, 'musgo'); };
  isla(60, 150, 70, 16, 51); isla(250, 160, 80, 20, 53); isla(160, 186, 170, 16, 55);
  for (let i = 0; i < 9; i++) { const x = 118 + i * 9.4, y = 150 + i * 1.1 + 1.5 * Math.sin(i * 1.7); f.zona(x, y, x + 8.4, y + 5, 'madera', (xx, yy) => 0.55 - 0.2 * ((xx - x) / 8.4) + 0.12 * (fbm(xx * 2, yy * 0.4, i) - 0.5) - (yy - y > 3.6 ? 0.25 : 0)); if (i % 3 === 0) f.capsula(x + 1, y + 4, x + 1, y + 13, 1, 'cuero', 0.3, 0.2); }
  // palafito con luz
  f.capsula(24, 140, 22, 108, 1.3, 'cuero', 0.35, 0.25); f.capsula(64, 142, 66, 108, 1.3, 'cuero', 0.3, 0.25); f.fina(24, 126, 64, 118, c('cuero', 1)); f.fina(64, 128, 24, 116, c('cuero', 1));
  f.zona(14, 78, 74, 110, 'cuero', (x, y) => 0.42 - 0.18 * ((x - 14) / 60) + 0.12 * Math.sin(y * 1.9) + 0.1 * (fbm(x * 0.3, y, 57) - 0.5)); f.poli([[8, 80], [44, 56], [80, 80]], 'musgo', (x, y) => 0.4 - 0.15 * ((x - 8) / 72) + 0.14 * (fbm(x * 0.5, y * 0.5, 58) - 0.5));
  f.zona(34, 88, 46, 100, 'oro', (x, y) => 0.9 - 0.25 * Math.hypot(x - 40, y - 94) / 8); f.rect(39.5, 88, 1, 12, c('cuero', 1)); f.rect(34, 93.5, 12, 1, c('cuero', 1)); f.zona(52, 90, 62, 110, 'sombra', () => 0.2);
  f.matiz(10, 70, 70, 60, (x, y) => 1.4 * Math.max(0, 1 - Math.hypot(x - 40, y - 96) / 30));
  // juncos y fuegos fatuos
  { const r = azar(59); for (let i = 0; i < 70; i++) { const x = r() * W, y = 122 + r() * 76, h = 6 + r() * 12 * ((y - 100) / 100); f.fina(x, y, x + (r() - 0.5) * 3, y - h, c('musgo', 1 + Math.floor(r() * 3))); if (r() < 0.4) f.capsula(x, y - h, x, y - h - 2.4, 0.7, 'cuero', 0.3, 0.2); }
    for (const [x, y] of [[104, 120], [182, 132], [296, 124], [140, 104]]) { f.matiz(x - 10, y - 10, 20, 20, (xx, yy) => 2 * Math.max(0, 1 - Math.hypot(xx - x, yy - y) / 9)); for (let a = 0; a < 12; a++) f.px(Math.round(x * 2 + Math.cos(a) * (a % 3)), Math.round(y * 2 + Math.sin(a) * (a % 3)), 240 + (a % 8)); } }
  // bandas de niebla
  for (const [y, g] of [[112, 5], [136, 4], [170, 5]]) f.matiz(0, y - g, W, g * 2, (x, yy) => 1.5 * Math.max(0, 1 - Math.abs(yy - y) / g) * Math.max(0, fbm(x * 0.03, y, 61) - 0.38) * 2.4);
  acabado(f, 2.4);
  return { fondo: f, mascara: mascara([[6, 144], [120, 144], [206, 152], [314, 150], [318, 198], [2, 198]], [[122, 158, 60, 14]]), capas: [] };
}
function enana(): Escena {
  const f = new Lienzo(W, H);
  f.zona(0, 0, W - 1, H - 1, 'sombra', (x, y) => 0.12 + 0.2 * fbm(x * 0.03, y * 0.03, 71));
  // bóveda y muro del fondo tallado en la roca
  sillares(f, 0, 0, W - 1, 122, 'pizarra', 73, 0.34, 12, 26);
  f.matiz(0, 0, W, 122, (x, y) => -2.6 * Math.max(0, 1 - y / 46) - 1.2 * Math.abs((x - 160) / 160));
  // gran puerta-engranaje
  const gx = 160, gy = 74;
  f.zona(gx - 50, gy - 50, gx + 50, 122, 'metal', (x, y) => { const d = Math.hypot(x - gx, y - gy), a = Math.atan2(y - gy, x - gx), diente = d < 44 + (Math.sin(a * 12) > 0 ? 4 : 0); if (!diente || y > 122) return null; return 0.5 - 0.25 * ((x - gx) / 50) - 0.15 * ((y - gy) / 50) + (d > 34 && d < 37 ? -0.2 : 0) + 0.1 * (fbm(x * 0.3, y * 0.3, 75) - 0.5) + (d < 34 && Math.abs(Math.sin(a * 4)) < 0.14 ? 0.14 : 0); });
  f.zona(gx - 12, gy - 12, gx + 12, gy + 12, 'oro', (x, y) => { const d = Math.hypot(x - gx, y - gy); return d > 11 ? null : d > 7 ? 0.6 - 0.25 * ((x - gx) / 11) : 0.3; }); f.zona(gx - 3, gy - 3, gx + 3, gy + 8, 'sombra', (x, y) => (Math.hypot(x - gx, y - gy) < 3 || (Math.abs(x - gx) < 1.4 && y > gy) ? 0.1 : null));
  for (let a = 0; a < 8; a++) { const an = (a * Math.PI) / 4 + 0.39, x = gx + Math.cos(an) * 26, y = gy + Math.sin(an) * 26; f.zona(x - 4, y - 4, x + 4, y + 4, 'oro', (xx, yy) => (Math.abs(xx - x) + Math.abs(yy - y) < 3.6 ? 0.7 - 0.2 * ((xx - x) / 4) : null)); }
  // columnas ciclópeas con grecas
  for (const x of [34, 100, 220, 286]) { const r = 15; f.zona(x - r, 0, x + r, 134, 'piedra', (xx, yy) => { const u = (xx - x) / r, greca = yy > 20 && yy < 34 ? (Math.floor((xx - x + 40) / 3) + Math.floor(yy / 3)) % 2 : yy > 100 && yy < 110 ? Math.floor((xx - x + 40) / 4) % 2 : 0; return 0.62 - 0.4 * (u * 0.5 + 0.5) - 0.12 * greca + 0.12 * (fbm(xx * 0.2, yy * 0.1, x) - 0.5) - (Math.abs(u) > 0.9 ? 0.1 : 0); }); f.zona(x - r - 4, 126, x + r + 4, 136, 'piedra', (xx, yy) => 0.7 - 0.4 * ((xx - x + r + 4) / (2 * r + 8)) - 0.03 * (yy - 126)); }
  // suelo de losas y canal de lava
  f.zona(0, 122, W - 1, H - 1, 'pizarra', (x, y) => { const prof = (y - 122) / 78, k = Math.floor(Math.log(1 + prof * 6) * 3.2), u = (x - 160) / (1 + 0.6 * prof) / 34 + (k % 2) * 0.5, fx = u - Math.floor(u); return 0.34 + 0.28 * prof + 0.16 * (ruido(Math.floor(u) * 2.1, k * 4.3, 77) - 0.5) + 0.1 * (fbm(x * 0.3, y * 0.5, 78) - 0.5) - (fx < 0.04 ? 0.2 : 0); });
  const lava = [[0, 164], [70, 158], [150, 168], [240, 160], [320, 166], [320, 180], [236, 174], [150, 182], [66, 172], [0, 178]];
  { const xs = lava.map((q) => q[0]), ys = lava.map((q) => q[1]); for (let Y = Math.min(...ys) * 2; Y <= Math.max(...ys) * 2; Y++) for (let X = Math.min(...xs) * 2; X < W * 2; X++) { const x = X / 2, y = Y / 2; if (f.dentro(lava, x, y)) f.px(X, Y, 232 + ((Math.floor(x / 5 + fbm(x * 0.12, y * 0.4, 79) * 7 + y * 0.3) % 8) + 8) % 8); } }
  f.zona(0, 154, W - 1, 186, 'sombra', (x, y) => { const d1 = f.dentro(lava, x, y), d2 = f.dentro(lava, x, y + 2.2) || f.dentro(lava, x, y - 2.2); return !d1 && d2 ? 0.15 : null; });
  f.matiz(0, 110, W, 90, (x, y) => 2.4 * Math.max(0, 1 - Math.abs(y - 170) / 44) * (0.6 + 0.6 * fbm(x * 0.04, 0, 81)));
  // puente de piedra sobre el canal
  f.zona(132, 150, 188, 192, 'piedra', (x, y) => { const m = 22 + (y - 150) * 0.12; return Math.abs(x - 160) > m ? null : 0.6 - 0.2 * ((x - 160) / m) + 0.1 * (fbm(x * 0.4, y * 0.4, 83) - 0.5) - (Math.floor(y / 6) !== Math.floor((y - 0.6) / 6) ? 0.2 : 0); });
  for (const sg of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 152 + i * 12, x = 160 + sg * (23 + i * 1.5); f.zona(x - 2.4, y - 9, x + 2.4, y, 'piedra', (xx) => 0.72 - 0.3 * ((xx - x + 2.4) / 4.8)); }
  // braseros y yunque
  for (const x of [66, 254]) { f.capsula(x, 150, x, 138, 1.4, 'metal', 0.4, 0.3); f.zona(x - 8, 132, x + 8, 139, 'metal', (xx, yy) => (Math.abs(xx - x) < 8 - (yy - 132) * 0.7 ? 0.5 - 0.3 * ((xx - x) / 8) : null)); fuego(f, x - 6, 120, 12, 13, x); f.matiz(x - 30, 100, 60, 70, (xx, yy) => 2 * Math.max(0, 1 - Math.hypot(xx - x, yy - 128) / 30)); sombraSuelo(f, x + 2, 151, 7, 2); }
  f.zona(282, 134, 312, 152, 'metal', (x, y) => { const v = (y - 134) / 18, m = v < 0.35 ? 15 : v < 0.7 ? 6 : 11; return Math.abs(x - 297 - (v < 0.35 ? 3 : 0)) > m ? null : 0.6 - 0.3 * ((x - 282) / 30) - 0.1 * v; }); sombraSuelo(f, 298, 153, 16, 3);
  // cadenas y estandartes de clan
  for (const x of [128, 192]) for (let y = 0; y < 40; y += 2.4) f.elipse(x + 0.6 * Math.sin(y), y, 0.9, 1.4, c('metal', 2 + (Math.floor(y / 2.4) % 2) * 2));
  for (const [x, rp] of [[67, 'teja'], [253, 'verdegris']] as [number, string][]) f.zona(x - 9, 36, x + 9, 96, rp, (xx, yy) => (yy > 96 - 8 * Math.abs((xx - x) / 9) ? null : 0.55 - 0.2 * ((xx - x + 9) / 18) + 0.08 * Math.sin(xx + yy * 0.3) + (Math.abs(xx - x) + Math.abs(yy - 62) < 6 && Math.abs(xx - x) + Math.abs(yy - 62) > 3.4 ? 0.3 : 0)));
  acabado(f, 2.6);
  return { fondo: f, mascara: mascara([[20, 138], [300, 138], [318, 156], [200, 160], [192, 196], [128, 196], [120, 160], [2, 156]]), capas: [] };
}
function elficas(): Escena {
  const f = new Lienzo(W, H); cielo(f, 110, 91, 0.12, 0.62, 'noche', false); estrellas(f, 100, 93);
  f.bola(250, 36, 20, 20, 'hueso', 0.9, 0.14); for (const [x, y, r] of [[244, 30, 4], [256, 42, 5.5], [258, 28, 2.6]]) f.zona(x - r, y - r, x + r, y + r, 'hueso', (xx, yy) => (Math.hypot(xx - x, yy - y) < r ? 0.7 : null));
  f.matiz(180, 0, 140, 110, (x, y) => 2 * Math.max(0, 1 - Math.hypot(x - 250, y - 36) / 60));
  colinas(f, 112, 26, 'noche', 95, 0.42);
  // árboles esbeltos al fondo
  for (const x of [18, 58, 300]) { f.zona(x - 3, 20, x + 3, 118, 'pizarra', (xx, yy) => (Math.abs(xx - x) < 1.2 + (yy - 20) * 0.014 ? 0.36 - 0.14 * (xx - x) : null)); for (let i = 0; i < 9; i++) f.bola(x + Math.sin(i * 2.4) * 9, 22 + i * 5.5, 9 - i * 0.3, 5, 'verdegris', 0.34 - 0.012 * i, 0.26); }
  // suelo de hierba plateada y losas
  f.zona(0, 112, W - 1, H - 1, 'verdegris', (x, y) => 0.3 + 0.26 * ((y - 112) / 88) + 0.18 * (fbm(x * 0.05, y * 0.12, 97) - 0.5)); hierbajos(f, 0, 114, W, 86, 98, 'verdegris');
  f.poli([[110, 200], [136, 128], [186, 128], [214, 200]], 'hueso', (x, y) => { const prof = (y - 128) / 72, k = Math.floor(prof * prof * 7 + prof * 3), u = (x - 161) / (0.35 + prof) / 16 + (k % 2) * 0.5, fx = u - Math.floor(u); return 0.5 + 0.2 * prof + 0.18 * (ruido(Math.floor(u), k, 99) - 0.5) - (fx < 0.06 ? 0.22 : 0) + 0.1 * (fbm(x * 0.4, y * 0.4, 100) - 0.5); });
  // arcos rotos de piedra blanca
  const arco = (cx: number, base: number, an: number, al: number, roto: number, t: number) => {
    f.zona(cx - an - 8, base - al - an - 8, cx + an + 8, base, 'hueso', (x, y) => {
      const pilar = Math.abs(Math.abs(x - cx) - an) < 5 && y > base - al, d = Math.hypot(x - cx, y - (base - al)), arc = y <= base - al && d > an - 5 && d < an + 5;
      if (!pilar && !arc) return null; const ang = Math.atan2(base - al - y, x - cx);
      if (arc && ang > roto && ang < roto + 0.85 + 0.2 * fbm(x * 0.3, y * 0.3, cx)) return null;
      return t - 0.28 * ((x - cx) / (an + 8)) + 0.16 * (fbm(x * 0.25, y * 0.25, cx) - 0.5) - (pilar && Math.floor(y / 9) !== Math.floor((y - 0.6) / 9) ? 0.18 : 0) + (pilar && Math.abs(Math.abs(x - cx) - an) < 1 ? 0.08 : 0);
    });
    for (const sg of [-1, 1]) f.zona(cx + sg * an - 7, base - al - 4, cx + sg * an + 7, base - al, 'hueso', (x) => t + 0.1 - 0.2 * ((x - cx) / (an + 8)));
  };
  arco(86, 138, 30, 56, 0.9, 0.62); arco(236, 134, 26, 50, 1.5, 0.52); arco(161, 126, 22, 46, 9, 0.44);
  // hiedra sobre los arcos
  { const r = azar(101); for (let i = 0; i < 260; i++) { const x = r() * W, y = 30 + r() * 110, col = f.get(x, y); if (col >= R.hueso && col < R.hueso + 8 && fbm(x * 0.06, y * 0.06, 102) > 0.5) f.bola(x, y, 1.6 + r() * 1.4, 1.3 + r(), 'musgo', 0.3 + r() * 0.3, 0.25); } }
  // estanque mágico y estatua caída
  { const cx = 161, cy = 112; for (let Y = (cy - 9) * 2; Y <= (cy + 9) * 2; Y++) for (let X = (cx - 24) * 2; X <= (cx + 24) * 2; X++) { const x = X / 2, y = Y / 2, d = ((x - cx) / 22) ** 2 + ((y - cy) / 7) ** 2; if (d <= 1) f.px(X, Y, 240 + ((Math.floor(d * 6 + fbm(x * 0.2, y * 0.5, 103) * 5) % 8) + 8) % 8); }
    f.zona(cx - 26, cy - 10, cx + 26, cy + 11, 'hueso', (x, y) => { const d = ((x - cx) / 24) ** 2 + ((y - cy - 0.5) / 8.6) ** 2; return d > 1 && d < 1.3 ? 0.7 - 0.25 * ((x - cx) / 26) - (y > cy ? 0.15 : 0) : null; });
    f.matiz(cx - 60, cy - 50, 120, 90, (x, y) => 2.2 * Math.max(0, 1 - Math.hypot((x - cx) / 56, (y - cy) / 40))); }
  f.capsula(34, 160, 70, 154, 6, 'hueso', 0.6, 0.35); f.bola(78, 152, 6, 6.5, 'hueso', 0.66, 0.35); f.capsula(40, 158, 30, 148, 2.6, 'hueso', 0.55, 0.3); sombraSuelo(f, 56, 166, 30, 4);
  for (const [x, y, s] of [[262, 168, 7], [284, 176, 5], [246, 180, 4], [120, 150, 4]]) { f.zona(x - s, y - s * 0.7, x + s, y + s * 0.6, 'hueso', (xx, yy) => (Math.abs(xx - x) / s + Math.abs(yy - y) / (s * 0.7) < 1 + 0.3 * fbm(xx, yy, x) ? 0.6 - 0.3 * ((xx - x) / s) - 0.15 * ((yy - y) / s) : null)); }
  // luciérnagas
  { const r = azar(105); for (let i = 0; i < 26; i++) { const X = Math.floor(r() * W * 2), Y = Math.floor((90 + r() * 100) * 2); f.px(X, Y, 244 + (i % 4)); if (i % 3 === 0) f.px(X + 1, Y, 242); } }
  acabado(f, 2);
  return { fondo: f, mascara: mascara([[0, 132], [130, 130], [136, 124], [188, 124], [194, 130], [320, 130], [320, 199], [0, 199]], [[26, 150, 62, 18]]), capas: [] };
}
function ciudadela(): Escena {
  const f = new Lienzo(W, H);
  // caverna inmensa con profundidad
  f.zona(0, 0, W - 1, H - 1, 'noche', (x, y) => 0.08 + 0.3 * Math.max(0, 1 - Math.hypot((x - 160) / 170, (y - 86) / 90)) + 0.12 * (fbm(x * 0.03, y * 0.04, 111) - 0.5));
  // ciudad colgante al fondo: torres invertidas con ventanas
  { const r = azar(113); for (let i = 0; i < 16; i++) { const x = 20 + i * 19 + r() * 8, h = 22 + r() * 46, w = 5 + r() * 6; f.zona(x - w, 0, x + w, h + 8, 'pizarra', (xx, yy) => { const m = w * (1 - Math.max(0, (yy - h * 0.7) / (h * 0.3 + 8)) ** 1.6); return Math.abs(xx - x) > m ? null : 0.3 - 0.14 * ((xx - x) / w) + 0.08 * (fbm(xx * 0.4, yy * 0.2, i) - 0.5); }); for (let k = 0; k < h / 5; k++) if (r() < 0.6) f.px(Math.round((x + (r() - 0.5) * w) * 2), Math.round((4 + k * 5) * 2), r() < 0.5 ? c('oro', 6) : 244); } }
  // estalactitas en primer término
  for (const [x, h, w] of [[8, 60, 12], [300, 74, 14], [44, 26, 7], [270, 30, 8]]) f.zona(x - w, 0, x + w, h, 'sombra', (xx, yy) => (Math.abs(xx - x) < w * (1 - yy / h) ** 1.3 ? 0.2 + 0.2 * fbm(xx * 0.3, yy * 0.1, x) - 0.1 * ((xx - x) / w) : null));
  // gran sello circular: la puerta del Durmiente
  const sx = 160, sy = 78;
  f.zona(sx - 56, sy - 56, sx + 56, 132, 'pizarra', (x, y) => { const d = Math.hypot(x - sx, y - sy); return d > 54 && y < sy + 30 ? null : Math.abs(x - sx) > 54 ? null : 0.46 - 0.22 * ((x - sx) / 54) - 0.14 * ((y - sy) / 54) + 0.14 * (fbm(x * 0.2, y * 0.2, 115) - 0.5) - (d > 47 && d < 49 ? 0.2 : 0) - (d > 30 && d < 31.6 ? 0.2 : 0); });
  { for (let Y = (sy - 46) * 2; Y <= (sy + 46) * 2; Y++) for (let X = (sx - 46) * 2; X <= (sx + 46) * 2; X++) { const x = X / 2, y = Y / 2, d = Math.hypot(x - sx, y - sy), a = Math.atan2(y - sy, x - sx);
      const anillo = d > 38 && d < 44 && Math.sin(a * 24) > 0.2 && Math.sin(a * 7 + 1) > -0.6, estrella = d < 28 && Math.abs(Math.sin(a * 3.5 + d * 0.06)) < 0.07, centro = d > 8 && d < 10.4, radios = d > 10 && d < 30 && Math.abs(Math.sin(a * 3)) < 0.05;
      if (anillo || estrella || centro || radios) f.px(X, Y, 240 + ((Math.floor(d * 0.3 + a * 1.3) % 8) + 8) % 8); } }
  f.zona(sx - 5, sy - 5, sx + 5, sy + 5, 'hueso', (x, y) => (Math.abs(x - sx) < 4.4 && Math.abs(y - sy) < 4.4 ? 0.9 - 0.2 * ((x - sx) / 5) - 0.2 * ((y - sy) / 5) : null)); f.elipse(sx, sy, 1.1, 1.1, 1); // el dado en el centro del sello
  f.matiz(sx - 100, sy - 80, 200, 190, (x, y) => 2.4 * Math.max(0, 1 - Math.hypot(x - sx, y - sy) / 96));
  // cadenas que sujetan el sello
  for (const [x1, y1] of [[40, 0], [280, 0], [0, 70], [320, 70]]) { const n = Math.hypot(x1 - sx, y1 - sy) / 4; for (let i = 6; i < n - 12; i++) { const t = i / n, x = x1 + (sx - x1) * t, y = y1 + (sy - y1) * t + 10 * Math.sin(t * Math.PI); f.elipse(x, y, i % 2 ? 2 : 1.2, i % 2 ? 1.2 : 2, c('metal', 1 + (i % 2) * 2)); } }
  // escalinata y plataforma
  for (let i = 0; i < 6; i++) { const y = 132 + i * 5, m = 66 + i * 16; f.zona(sx - m, y, sx + m, y + 5, 'pizarra', (x, yy) => (yy - y < 1.8 ? 0.62 - 0.16 * ((x - sx) / m) + 0.08 * (fbm(x * 0.3, i, 117) - 0.5) : 0.3 - 0.1 * ((x - sx) / m))); }
  f.zona(0, 162, W - 1, H - 1, 'pizarra', (x, y) => { const prof = (y - 162) / 38, u = (x - 160) / (1 + 0.4 * prof) / 30 + Math.floor(prof * 3) * 0.5, fx = u - Math.floor(u); return 0.4 + 0.2 * prof + 0.16 * (ruido(Math.floor(u), Math.floor(prof * 3), 119) - 0.5) + 0.1 * (fbm(x * 0.3, y * 0.4, 120) - 0.5) - (fx < 0.04 ? 0.2 : 0); });
  f.zona(0, 126, W - 1, 162, 'noche', (x, y) => (Math.abs(x - sx) > 66 + ((y - 132) / 5) * 16 + 2 ? 0.1 + 0.06 * fbm(x * 0.1, y * 0.1, 121) : null)); // abismo a los lados
  // estatuas de los Árbitros con su dado
  for (const [x, sg] of [[52, 1], [268, -1]]) {
    f.zona(x - 16, 150, x + 16, 164, 'piedra', (xx, yy) => 0.55 - 0.2 * ((xx - x) / 16) - 0.03 * (yy - 150));
    f.zona(x - 12, 84, x + 12, 150, 'piedra', (xx, yy) => { const v = (yy - 84) / 66, m = 6 + 6 * v + 1.2 * Math.sin(yy * 0.9); return Math.abs(xx - x) > m ? null : 0.56 - 0.26 * sg * ((xx - x) / m) + 0.1 * Math.sin((xx - x) * 1.2 + yy * 0.1) + 0.1 * (fbm(xx * 0.3, yy * 0.3, x) - 0.5); });
    f.bola(x, 76, 7, 8, 'piedra', 0.56, 0.3 * sg); f.zona(x - 8, 68, x + 8, 78, 'piedra', (xx, yy) => (yy < 73 + 3 * Math.abs((xx - x) / 8) ** 2 && Math.hypot(xx - x, yy - 76) < 9.4 ? 0.36 : null)); // capucha
    f.capsula(x + sg * 9, 100, x + sg * 20, 108, 2.6, 'piedra', 0.5, 0.3); f.zona(x + sg * 20 - 4, 100, x + sg * 20 + 4, 108, 'hueso', (xx, yy) => 0.85 - 0.25 * ((xx - x - sg * 20) / 4) - 0.2 * ((yy - 104) / 4)); f.elipse(x + sg * 20, 104, 0.9, 0.9, 1);
  }
  for (const x of [108, 212]) { antorcha(f, x, 140, 1.2); f.matiz(x - 26, 108, 52, 60, (xx, yy) => 1.8 * Math.max(0, 1 - Math.hypot(xx - x, yy - 134) / 26)); }
  acabado(f, 2.6);
  return { fondo: f, mascara: mascara([[94, 160], [226, 160], [318, 170], [318, 198], [2, 198], [2, 170]]), capas: [] };
}
export const ESCENAS2: Record<string, () => Escena> = { posada, puerto, cienaga, enana, elficas, ciudadela };
