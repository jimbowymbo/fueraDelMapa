// Cada fondo es un programa determinista que produce una imagen indexada de 320x200,
// su máscara de zonas transitables y sus capas de oclusión.
import { Lienzo, azar } from './lienzo';
import { R } from './paleta';
const c = (r: string, i: number) => R[r] + i;
export interface Capa { id: string; lienzo: Lienzo; x: number; y: number; base: number }
export interface Escena { fondo: Lienzo; mascara: Lienzo; capas: Capa[] }
const W = 320, H = 200;

function mascara(p: number[][], huecos: number[][] = []) {
  const m = new Lienzo(W, H); m.poliC(p, 1);
  for (const [x, y, w, h] of huecos) m.rect(x, y, w, h, 0);
  return m;
}
/** Dibuja en un lienzo aparte y lo pega al fondo: sirve a la vez de capa de oclusión. */
function capa(f: Lienzo, id: string, x: number, y: number, w: number, h: number, base: number, dib: (l: Lienzo) => void): Capa {
  const l = new Lienzo(w, h); dib(l); f.pegar(l, x, y); return { id, lienzo: l, x, y, base };
}
function cielo(l: Lienzo, yh: number, semilla: number, t0 = 0.45, t1 = 0.95) {
  l.deg(0, 0, W, yh, 'cielo', t0, t1);
  const r = azar(semilla);
  for (let i = 0; i < 5; i++) { const x = r() * W, y = 8 + r() * (yh * 0.5), s = 10 + r() * 16; for (let k = 0; k < 4; k++) l.bola(x + k * s * 0.6, y + (k % 2) * 3, s * 0.6, s * 0.28, 'hueso', 0.8, 0.25); }
}
function colinas(l: Lienzo, y: number, amp: number, rampa: string, semilla: number, t = 0.45) {
  const r = azar(semilla), f1 = 0.01 + r() * 0.02, f2 = 0.04 + r() * 0.03, p1 = r() * 6, p2 = r() * 6;
  for (let x = 0; x < W; x++) { const top = Math.round(y - amp * (0.5 + 0.35 * Math.sin(x * f1 + p1) + 0.15 * Math.sin(x * f2 + p2))); for (let yy = top; yy < y + 2; yy++) l.tono(x, yy, rampa, t + 0.25 * ((yy - top) / (amp + 2)) - 0.1 * Math.sin(x * f2)); }
}
function suelo(l: Lienzo, y0: number, rampa: string, semilla: number, t0 = 0.5, t1 = 0.7) {
  l.deg(0, y0, W, H - y0, rampa, t0, t1); l.motas(0, y0, W, H - y0, 0.12, semilla);
}
function hierbajos(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number, rampa = 'hierba') {
  const r = azar(semilla);
  for (let i = 0; i < (w * h) / 14; i++) { const px = x + r() * w, py = y + r() * h, t = 0.35 + 0.4 * ((py - y) / h); l.tono(px, py, rampa, t); l.tono(px + 1, py, rampa, t + 0.1); l.tono(px, py - 1, rampa, t + 0.2); }
}
function arbol(l: Lienzo, x: number, y: number, r: number, rampa = 'bosque') {
  l.zona(x - 2, y - r, x + 2, y, 'cuero', (xx) => 0.5 - 0.1 * (xx - x));
  l.bola(x - r * 0.5, y - r * 1.2, r * 0.8, r * 0.7, rampa, 0.55, 0.4); l.bola(x + r * 0.5, y - r * 1.3, r * 0.8, r * 0.75, rampa, 0.5, 0.4); l.bola(x, y - r * 1.8, r * 0.85, r * 0.7, rampa, 0.62, 0.4);
}
/** Casa torcida con tejado; devuelve nada, las puertas se pintan aparte. */
function casa(l: Lienzo, x: number, y: number, w: number, h: number, pared: string, tejado: string, torcida = 3) {
  l.poli([[x + torcida, y], [x + w, y + 2], [x + w - torcida, y + h], [x, y + h]], pared, (xx, yy) => 0.72 - 0.25 * ((xx - x) / w) - 0.1 * ((yy - y) / h));
  l.motas(x, y, w, h, 0.08, x * 7 + y);
  l.poli([[x - 6, y + 4], [x + w * 0.45, y - h * 0.5], [x + w + 6, y + 5]], tejado, (xx, yy) => 0.6 - 0.3 * ((xx - x) / w) + 0.1 * Math.sin(yy * 1.6));
  for (let i = 0; i < 3; i++) l.linea(x + 2, y + (h * (i + 1)) / 4, x + w - 3, y + (h * (i + 1)) / 4 + 1, c('cuero', 2));
  l.linea(x + torcida, y, x, y + h, c('cuero', 1)); l.linea(x + w, y + 2, x + w - torcida, y + h, c('cuero', 1));
}
function puerta(l: Lienzo, x: number, y: number, w: number, h: number, rampa = 'madera', abierta = false) {
  l.rect(x - 2, y - 2, w + 4, h + 2, c('cuero', 1));
  if (abierta) l.deg(x, y, w, h, 'sombra', 0.1, 0.5); else { l.degH(x, y, w, h, rampa, 0.6, 0.35); for (let i = 1; i < 4; i++) l.linea(x + (w * i) / 4, y, x + (w * i) / 4, y + h - 1, c(rampa, 1)); l.rect(x + w - 5, y + h / 2, 2, 2, c('oro', 6)); }
}
function ventana(l: Lienzo, x: number, y: number, w: number, h: number, interior = false) {
  l.rect(x - 2, y - 2, w + 4, h + 4, c('cuero', 2));
  if (interior) { l.deg(x, y, w, h, 'cielo', 0.6, 0.95); l.zona(x, y + h * 0.6, x + w - 1, y + h - 1, 'hierba', (xx, yy) => (yy > y + h * 0.75 - 4 * Math.sin(((xx - x) / w) * 3) ? 0.6 : null)); } else l.deg(x, y, w, h, 'noche', 0.5, 0.9);
  l.rect(x + w / 2 - 1, y, 2, h, c('cuero', 2)); l.rect(x, y + h / 2 - 1, w, 2, c('cuero', 2));
}
function interior(l: Lienzo, ySuelo: number, pared: string, semilla: number, t0 = 0.55, t1 = 0.35) {
  l.deg(0, 0, W, ySuelo, pared, t0, t1); l.motas(0, 0, W, ySuelo, 0.06, semilla);
  l.deg(0, 0, W, 8, 'cuero', 0.2, 0.45);
  for (const x of [0, 104, 210, 314]) l.degH(x, 8, 6, ySuelo - 8, 'cuero', 0.5, 0.25);
  // suelo de tablas en perspectiva
  l.deg(0, ySuelo, W, H - ySuelo, 'madera', 0.42, 0.68);
  let y = ySuelo, paso = 5; while (y < H) { l.linea(0, y, W - 1, y, c('madera', 1)); y += paso; paso += 2; }
  const r = azar(semilla + 1);
  for (let i = -6; i < 14; i++) { const xa = 160 + (i - 3.5) * 34, xb = 160 + (i - 3.5) * 52; let ya = ySuelo, k = 0, p2 = 5; while (ya < H) { if ((k + i) % 2 === 0) { const t0x = xa + ((xb - xa) * (ya - ySuelo)) / (H - ySuelo) + r() * 6; l.linea(t0x, ya, t0x + ((xb - xa) * p2) / (H - ySuelo), ya + p2, c('madera', 1)); } ya += p2; p2 += 2; k++; } }
  l.motas(0, ySuelo, W, H - ySuelo, 0.08, semilla + 2);
  l.deg(0, ySuelo - 3, W, 3, 'cuero', 0.3, 0.15);
}
function mesa(l: Lienzo, x: number, y: number, w: number, h: number) {
  l.poli([[x + 4, y], [x + w - 4, y], [x + w, y + 6], [x, y + 6]], 'madera', (xx) => 0.75 - 0.2 * ((xx - x) / w));
  l.deg(x, y + 6, w, 3, 'madera', 0.4, 0.3);
  l.degH(x + 3, y + 9, 5, h - 9, 'madera', 0.45, 0.25); l.degH(x + w - 8, y + 9, 5, h - 9, 'madera', 0.45, 0.25);
}
function barril(l: Lienzo, x: number, y: number, w = 16, h = 22) {
  l.zona(x, y, x + w - 1, y + h - 1, 'madera', (xx, yy) => { const u = (xx - x - w / 2) / (w / 2), v = (yy - y - h / 2) / (h / 2); return Math.abs(u) > 1 - 0.18 * v * v ? null : 0.7 - 0.35 * (u + 1) / 2; });
  l.rect(x + 1, y + 4, w - 2, 1, c('metal', 2)); l.rect(x + 1, y + h - 5, w - 2, 1, c('metal', 2));
}
function estante(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number, rollos = true) {
  l.deg(x, y, w, h, 'cuero', 0.25, 0.12); l.rect(x, y, w, 2, c('madera', 4)); l.rect(x, y, 2, h, c('madera', 4)); l.rect(x + w - 2, y, 2, h, c('madera', 2));
  const r = azar(semilla);
  for (let yy = y + 16; yy < y + h; yy += 16) {
    l.rect(x, yy, w, 2, c('madera', 4));
    for (let xx = x + 4; xx < x + w - 6; xx += 5 + Math.floor(r() * 3)) {
      if (r() < 0.15) continue;
      if (rollos) l.bola(xx + 2, yy - 3, 2.6, 2.6, r() < 0.5 ? 'papel' : 'arena', 0.6, 0.3);
      else { const a = 8 + Math.floor(r() * 5); l.degH(xx, yy - a, 4, a, ['teja', 'tela', 'bosque', 'vino', 'oro'][Math.floor(r() * 5)], 0.6, 0.35); }
    }
  }
}
function fuego(l: Lienzo, x: number, y: number, w: number, h: number, semilla: number) {
  const r = azar(semilla);
  for (let i = 0; i < w; i++) { const a = h * (0.4 + 0.6 * Math.sin((i / w) * Math.PI)) * (0.6 + 0.4 * r()); for (let j = 0; j < a; j++) l.set(x + i, y + h - 1 - j, 232 + ((Math.floor((j / a) * 5) + i) % 8)); }
}
function agua(l: Lienzo, p: number[][]) {
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) if (l.dentro(p, x + 0.5, y + 0.5)) l.set(x, y, 224 + ((Math.floor(x / 3 + Math.sin(y * 0.9) * 2 + y * 0.7) % 8) + 8) % 8);
}
function sombraSuelo(l: Lienzo, cx: number, cy: number, rx: number, ry: number) { l.luz(cx - rx, cy - ry, rx * 2, ry * 2, -1, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1); }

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
  f.zona(214, 84, 262, 134, 'vino', (x, y) => (y < 100 && (x < 220 || x > 256) ? null : 0.6 - 0.3 * ((x - 214) / 48) - 0.1 * ((y - 84) / 50)));
  f.rect(214, 110, 8, 24, c('vino', 2)); f.rect(254, 110, 8, 24, c('vino', 1));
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
  f.poli([[306, 128], [320, 124], [320, 199], [0, 199], [0, 150], [60, 140], [200, 132]], 'arena', (x, y) => 0.45 + 0.25 * ((y - 124) / 76)); f.motas(0, 124, 320, 76, 0.1, 31);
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
  f.poli([[320, 132], [320, 190], [150, 199], [90, 199], [230, 150]], 'arena', (x, y) => 0.5 + 0.2 * ((y - 132) / 68));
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
  f.poli([[0, 134], [320, 124], [320, 176], [0, 196]], 'arena', (x, y) => 0.45 + 0.3 * ((y - 124) / 72)); f.motas(0, 124, 320, 76, 0.12, 85);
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
  for (let x = -6; x < 330; x += 17) arbol(f, x + ((x * 13) % 7), 100 + ((x * 5) % 6), 13 + ((x * 3) % 6));
  suelo(f, 100, 'hierba', 92, 0.45, 0.7); hierbajos(f, 0, 100, 320, 100, 93);
  f.poli([[0, 136], [130, 132], [226, 104], [262, 104], [200, 134], [320, 128], [320, 172], [180, 180], [0, 196]], 'arena', (x, y) => 0.42 + 0.3 * ((y - 104) / 92)); f.motas(0, 104, 320, 96, 0.12, 94);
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
export const ESCENAS: Record<string, () => Escena> = { taller, plaza, taberna, molino, alcalde, desvan, mojon, encrucijada };
