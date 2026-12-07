// Fase 3: resto del Acto I (camino real y posada). Composiciones asimétricas y deformadas a propósito.
import { Lienzo, azar, fbm, ruido } from './lienzo';
import { R } from './paleta';
import { type Escena, mascara, cielo, colinas, suelo, camino, hierbajos, arbol, casa, puerta, ventana, barril, fuego, agua, sombraSuelo, acabado, foco, mesa } from './fondos';
import { sillares, antorcha, arbolSeco, estrellas } from './fondos2';
import { persona, type Aspecto } from './personajes';
const c = (r: string, i: number) => R[r] + i;
const W = 320, H = 200;
/** Tuerce fondo y máscara con la misma deformación. */
function deforma(e: Escena, inv: (x: number, y: number) => [number, number]) { e.fondo.tuerce(inv); e.mascara.tuerce(inv); return e; }
/** Pared de roca con estratos y grietas. */
function roca(l: Lienzo, p: number[][], rampa: string, semilla: number, t = 0.5, incl = 0.3) {
  l.poli(p, rampa, (x, y) => t + 0.22 * (fbm(x * 0.05, y * 0.05, semilla) - 0.5) + 0.16 * (fbm(x * 0.3, y * 0.3, semilla + 1) - 0.5) + 0.1 * Math.sin((y + x * incl) * 0.5 + 3 * fbm(x * 0.04, y * 0.04, semilla + 2)) - (fbm(x * 0.12 + 7, y * 0.5, semilla + 3) > 0.74 ? 0.2 : 0));
}
const PIEDRA: Aspecto = { piel: 'piedra', pelo: 'piedra', camisa: 'piedra', pantalon: 'piedra', zapato: 'piedra' };

function puente(): Escena {
  const f = new Lienzo(W, H); cielo(f, 100, 131, 0.5, 1); f.zona(0, 100, W - 1, H - 1, 'tierra', () => 0.2);
  // montañas inclinadas al fondo
  roca(f, [[120, 112], [170, 30], [196, 62], [232, 8], [290, 70], [320, 40], [320, 112]], 'pizarra', 133, 0.6, 0.6);
  f.matiz(120, 0, 200, 112, (x, y) => 1.6 * (y / 112) * Math.min(1, (x - 120) / 70)); // bruma en la base
  // paredes del barranco y río al fondo
  roca(f, [[110, 200], [128, 120], [160, 112], [320, 108], [320, 200]], 'tierra', 135, 0.3, -0.4);
  agua(f, [[170, 176], [320, 168], [320, 200], [150, 200]]); f.matiz(140, 160, 180, 40, (_x, y) => -1.4 * (1 - (y - 160) / 40));
  // orilla izquierda
  f.poli([[0, 96], [70, 100], [118, 112], [134, 134], [126, 200], [0, 200]], 'tierra', (x, y) => 0.45 + 0.25 * ((y - 96) / 104) + 0.16 * (fbm(x * 0.06, y * 0.12, 137) - 0.5)); hierbajos(f, 0, 100, 112, 30, 138); hierbajos(f, 0, 176, 110, 24, 139);
  camino(f, [[0, 136], [124, 132], [130, 170], [0, 178]], 140);
  // puente de piedra torcido, en subida hacia la derecha
  const yT = (x: number) => 134 - (x - 120) * 0.1 - 9 * Math.sin(((x - 120) / 200) * Math.PI);
  f.zona(118, 100, W - 1, 200, 'piedra', (x, y) => { const top = yT(x), arco = 150 + 34 * Math.sqrt(Math.max(0, 1 - ((x - 226) / 78) ** 2)) * 0 + 0; const bajo = top + 44 - 30 * Math.sqrt(Math.max(0, 1 - ((x - 222) / 80) ** 2)); if (y < top - 9 || y > bajo) return null;
    const fila = Math.floor((y - top) / 6), u = (x + (fila % 2) * 7) / 14, fx = u - Math.floor(u); return (y < top ? 0.74 : y < top + 30 ? 0.6 + 0.12 * ((y - top) / 30) : 0.36) - 0.14 * ((x - 118) / 200) + 0.16 * (ruido(Math.floor(u), fila, 141) - 0.5) + 0.1 * (fbm(x * 0.3, y * 0.3, 142) - 0.5) - (fx < 0.07 || (y - top) / 6 - fila < 0.12 ? 0.18 : 0); });
  f.zona(118, 100, W - 1, 170, 'piedra', (x, y) => { const top = yT(x); return y >= top - 9 && y < top - 7 ? 0.85 : null; }); // albardilla del pretil
  f.matiz(118, 100, 202, 60, (x, y) => (y > yT(x) && y < yT(x) + 5 ? -1.6 * (1 - (y - yT(x)) / 5) : 0));
  for (const x of [150, 204, 262]) { const y = yT(x) - 9; f.zona(x - 3, y - 12, x + 3, y, 'piedra', (xx) => 0.75 - 0.3 * ((xx - x + 3) / 6)); f.bola(x, y - 13, 3.4, 3, 'piedra', 0.7, 0.3); }
  // garita del sindicato de troles, inclinada
  f.poli([[20, 132], [26, 70], [74, 64], [78, 130]], 'madera', (x, y) => 0.6 - 0.25 * ((x - 20) / 58) + 0.12 * Math.sin(x * 1.1 + y * 0.06) + 0.1 * (fbm(x * 0.4, y * 0.1, 143) - 0.5));
  f.poli([[14, 74], [46, 46], [86, 66]], 'musgo', (x, y) => 0.5 - 0.2 * ((x - 14) / 72) + 0.16 * (fbm(x * 0.4, y * 0.4, 144) - 0.5));
  f.zona(36, 84, 66, 108, 'sombra', (x, y) => 0.1 + 0.1 * ((y - 84) / 24)); f.zona(33, 108, 69, 111, 'madera', (x) => 0.8 - 0.2 * ((x - 33) / 36)); // ventanilla
  f.zona(84, 78, 114, 112, 'papel', (x, y) => 0.92 - 0.15 * ((x - 84) / 30) - 0.05 * ((y - 78) / 34) + 0.1 * (fbm(x * 0.2, y * 0.2, 145) - 0.5)); f.rect(83, 77, 32, 1, c('cuero', 2)); f.capsula(99, 112, 100, 134, 1.2, 'cuero', 0.4, 0.3);
  for (let i = 0; i < 7; i++) f.fina(88, 83 + i * 3.4, 110 - (i % 3) * 3, 83 + i * 3.4, c('cuero', i === 0 ? 0 : 3)); for (let i = 0; i < 6; i++) f.fina(88, 107 + i * 0.7, 110, 107 + i * 0.7, c('papel', 3)); // la letra pequeña
  arbolSeco(f, 8, 132, 70, 'cuero', 0.3, 147);
  sombraSuelo(f, 52, 134, 34, 4);
  return { fondo: f, mascara: mascara([[0, 138], [124, 134], [200, 118], [320, 104], [320, 122], [204, 138], [128, 168], [0, 176]]), capas: [] };
}
function campamento(): Escena {
  const f = new Lienzo(W, H); cielo(f, 80, 151, 0.42, 0.95); colinas(f, 86, 34, 'bosque', 153, 0.42);
  suelo(f, 84, 'hierba', 155, 0.4, 0.72); hierbajos(f, 0, 86, W, 114, 156);
  for (const [x, y, r] of [[14, 104, 20], [50, 96, 13], [306, 100, 18]]) arbol(f, x, y, r, 'bosque');
  camino(f, [[0, 150], [90, 140], [200, 150], [320, 138], [320, 180], [190, 192], [60, 180], [0, 190]], 157);
  // pabellón de gala del Elegido
  const tx = 214, base = 138;
  f.poli([[tx - 78, base], [tx - 60, 78], [tx + 64, 72], [tx + 84, base - 4]], 'hueso', (x, y) => { const u = (x - tx + 78) / 162, banda = Math.floor(u * 9 + 0.3 * Math.sin(y * 0.2)) % 2; return 0.9 - 0.3 * u - 0.1 * ((y - 72) / 66) - (banda ? 0.0 : 0) + 0.06 * Math.sin(u * 60); });
  f.poli([[tx - 78, base], [tx - 60, 78], [tx + 64, 72], [tx + 84, base - 4]], 'carmin', (x, y) => { const u = (x - tx + 78) / 162; return Math.floor(u * 9 + 0.3 * Math.sin(y * 0.2)) % 2 ? 0.7 - 0.3 * u - 0.1 * ((y - 72) / 66) : null; });
  f.poli([[tx - 70, 82], [tx - 6, 22], [tx + 74, 76], [tx + 64, 72], [tx - 60, 78]], 'carmin', (x, y) => 0.62 - 0.3 * ((x - tx + 70) / 144) + 0.1 * Math.sin((x - tx) * 0.5 + y * 0.3));
  for (let i = 0; i < 12; i++) { const x = tx - 62 + i * 11.4, y = 79 - i * 0.5; f.poli([[x, y], [x + 11.4, y - 0.5], [x + 5.7, y + 8]], 'oro', 0.75 - 0.03 * i); }
  f.zona(tx - 22, 92, tx + 20, base - 1, 'sombra', (x, y) => (Math.abs(x - tx + 1) < 4 + (y - 92) * 0.36 ? 0.1 + 0.12 * ((y - 92) / 46) : null)); // entrada
  f.capsula(tx - 6, 22, tx - 7, 6, 0.8, 'madera', 0.6, 0.3); f.poli([[tx - 7, 6], [tx + 14, 10], [tx - 7, 15]], 'oro', (x) => 0.8 - 0.02 * (x - tx)); f.bola(tx - 1, 10.5, 2, 2, 'hueso', 0.9, 0.1);
  f.fina(tx - 60, 78, tx - 96, 142, c('arena', 3)); f.fina(tx + 64, 72, tx + 104, 136, c('arena', 3)); sombraSuelo(f, tx + 4, base + 1, 86, 5);
  // armero, estandarte torcido y mesa de reclutamiento
  f.capsula(60, 136, 66, 60, 1.2, 'madera', 0.55, 0.3); f.poli([[66, 60], [100, 66], [96, 82], [104, 98], [64, 94]], 'tela', (x, y) => 0.62 - 0.2 * ((x - 64) / 40) + 0.12 * Math.sin(x * 0.4 + y * 0.3)); f.bola(84, 79, 6, 6, 'oro', 0.75, 0.3); for (let a = 0; a < 8; a++) f.fina(84, 79, 84 + Math.cos(a * 0.785) * 9, 79 + Math.sin(a * 0.785) * 9, c('oro', 6));
  f.capsula(8, 134, 46, 134, 1, 'madera', 0.5, 0.3); f.capsula(10, 150, 12, 112, 1, 'madera', 0.5, 0.3); f.capsula(44, 150, 42, 112, 1, 'madera', 0.45, 0.3); f.capsula(10, 114, 44, 114, 1, 'madera', 0.6, 0.3);
  for (const [x, t] of [[18, 'metal'], [26, 'metal'], [34, 'oro']] as [number, string][]) { f.capsula(x, 148, x + 1, 100, 0.7, 'madera', 0.5, 0.3); f.poli([[x - 2, 100], [x + 1, 88], [x + 4, 100]], t, 0.7); }
  mesa(f, 108, 128, 44, 22); f.zona(114, 122, 132, 128, 'papel', (x, y) => 0.92 - 0.02 * (x - 114) - 0.03 * (y - 122)); f.zona(134, 120, 146, 128, 'papel', (x) => 0.85 - 0.02 * (x - 134)); f.capsula(128, 121, 131, 114, 0.5, 'hueso', 0.9, 0.1); sombraSuelo(f, 132, 151, 26, 3);
  // hoguera
  for (let a = 0; a < 9; a++) f.bola(76 + Math.cos(a * 0.7) * 13, 172 + Math.sin(a * 0.7) * 5, 3, 2.2, 'piedra', 0.55, 0.3); fuego(f, 66, 152, 20, 20, 159); foco(f, 76, 172, 44, 18, 1.6);
  f.capsula(72, 150, 80, 130, 0.5, 'hueso', 0.5, 0); f.matiz(66, 100, 30, 50, (x, y) => 1.2 * Math.max(0, 1 - Math.abs(x - 78 - 4 * Math.sin(y * 0.2)) / 5) * ((y - 100) / 50)); // humo
  return deforma({ fondo: f, mascara: mascara([[0, 146], [100, 142], [130, 152], [320, 144], [320, 199], [0, 199]], [[62, 164, 30, 14], [106, 144, 48, 8]]), capas: [] }, (x, y) => [x + 7 * ((y - 100) / 100) * ((x - 160) / 160) + 4 * Math.sin(y * 0.016), y + 6 * ((x - 150) / 160) ** 2 - 3]);
}
function desfiladero(): Escena {
  const f = new Lienzo(W, H);
  f.zona(0, 0, W - 1, H - 1, 'cielo', (x, y) => 0.75 + 0.2 * (y / 120) + 0.08 * (fbm(x * 0.04, y * 0.04, 161) - 0.5));
  f.zona(120, 0, 240, 60, 'hueso', (x, y) => (fbm(x * 0.06, y * 0.12, 162) > 0.6 ? 0.92 : null));
  // paredes que se cierran, la izquierda volcada sobre el camino
  roca(f, [[0, 0], [150, 0], [176, 40], [150, 90], [166, 118], [128, 126], [96, 200], [0, 200]], 'teja', 163, 0.36, 0.7);
  roca(f, [[320, 0], [212, 0], [198, 46], [222, 84], [204, 116], [236, 130], [262, 200], [320, 200]], 'tierra', 165, 0.3, -0.6);
  // camino en zigzag hacia el fondo
  camino(f, [[96, 200], [128, 126], [166, 118], [204, 116], [236, 130], [262, 200]], 167, 0.35, 0.7);
  f.poli([[150, 118], [166, 96], [198, 96], [206, 118]], 'tierra', (x, y) => 0.3 + 0.3 * ((y - 96) / 22)); f.zona(166, 60, 198, 100, 'cielo', (x, y) => (Math.abs(x - 182) < 6 + (y - 60) * 0.25 ? 0.9 : null));
  // repisas de las gárgolas
  for (const [x, y, w] of [[92, 78, 44], [226, 62, 40]]) { f.zona(x - w / 2, y, x + w / 2, y + 8, 'piedra', (xx, yy) => (Math.abs(xx - x) < w / 2 - (yy - y) * 1.6 ? 0.66 - 0.2 * ((xx - x) / w) - 0.06 * (yy - y) : null)); f.matiz(x - w / 2, y + 8, w, 10, (_x, yy) => -1.6 * (1 - (yy - y - 8) / 10)); }
  // archivadores y legajos del notariado gargólico
  f.zona(12, 150, 46, 198, 'madera', (x, y) => 0.5 - 0.2 * ((x - 12) / 34) - (Math.floor((y - 150) / 12) !== Math.floor((y - 151) / 12) ? 0.2 : 0)); for (let i = 0; i < 4; i++) f.zona(26, 154 + i * 12, 32, 156 + i * 12, 'oro', () => 0.7);
  { const r = azar(169); for (let i = 0; i < 16; i++) { const x = 60 + r() * 200, y = 150 + r() * 46; f.poli([[x, y], [x + 5, y - 1], [x + 6, y + 2], [x + 1, y + 3]], 'papel', 0.8 + r() * 0.15); } }
  arbolSeco(f, 292, 150, 60, 'cuero', 0.25, 171);
  acabado(f, 2.4);
  return deforma({ fondo: f, mascara: mascara([[100, 198], [130, 128], [158, 120], [206, 118], [234, 132], [258, 198]]), capas: [] }, (x, y) => [x + 9 * Math.sin((y / 200) * Math.PI) * ((y - 60) / 140), y + 5 * Math.sin(x * 0.02)]);
}
function claro(): Escena {
  const f = new Lienzo(W, H); cielo(f, 70, 181, 0.35, 0.8, 'vino', false);
  f.zona(0, 30, W - 1, 90, 'oro', (x, y) => (y > 44 + 10 * fbm(x * 0.03, 0, 182) ? 0.5 + 0.4 * ((y - 44) / 36) : null)); // ocaso
  
  for (const [x, r] of [[20, 26], [70, 18], [262, 24], [306, 20]]) arbol(f, x, 112 + (x % 7), r, 'bosque');
  suelo(f, 84, 'musgo', 185, 0.34, 0.66); colinas(f, 90, 40, 'bosque', 183, 0.3); hierbajos(f, 0, 100, W, 100, 186, 'musgo');
  camino(f, [[0, 160], [110, 150], [200, 158], [320, 150], [320, 186], [200, 196], [100, 186], [0, 196]], 187, 0.36, 0.62);
  // rayo de luz entre los árboles
  f.matiz(60, 0, 200, 200, (x, y) => 2.2 * Math.max(0, 1 - Math.abs(x - 190 + (y - 40) * 0.5) / (16 + y * 0.16)));
  // la compañía petrificada en plena pose
  const est = (x: number, y: number, dir: 'abajo' | 'der' | 'arriba', esc: number, brazo = false, fase = -1) => { const t = new Lienzo(24, 48); persona(t, 0, 0, { ...PIEDRA, ancho: esc > 1 ? 5 : 4, sombrero: esc > 1 ? 'piedra' : undefined }, { dir, brazo, fase }); f.zona(x - 9, y - 2, x + 9, y + 4, 'piedra', (xx, yy) => 0.5 - 0.2 * ((xx - x) / 9) - 0.05 * (yy - y)); f.pegar(t, x - 12, y - 46); sombraSuelo(f, x + 4, y + 4, 12, 3); };
  est(42, 140, 'der', 1, true); est(86, 132, 'abajo', 1, false, 0); est(250, 138, 'der', 1, false, 2); est(288, 150, 'arriba', 1);
  // pedestal vacío donde estaba Don Fulgencio (la estatua grande es un objeto de escena)
  f.zona(140, 126, 186, 146, 'piedra', (x, y) => 0.62 - 0.22 * ((x - 140) / 46) - 0.04 * (y - 126) + 0.1 * (fbm(x * 0.3, y * 0.3, 189) - 0.5)); f.zona(136, 122, 190, 127, 'piedra', (x) => 0.8 - 0.2 * ((x - 136) / 54)); sombraSuelo(f, 166, 148, 30, 4);
  // impresos por el suelo y marcas de garras
  { const r = azar(191); for (let i = 0; i < 12; i++) { const x = 30 + r() * 260, y = 156 + r() * 38; f.poli([[x, y], [x + 6, y - 1], [x + 7, y + 3], [x + 1, y + 4]], 'papel', 0.75 + r() * 0.2); } }
  acabado(f, 2.4);
  return deforma({ fondo: f, mascara: mascara([[0, 152], [130, 150], [136, 150], [196, 152], [320, 146], [320, 199], [0, 199]]), capas: [] }, (x, y) => [x - 6 * ((y - 100) / 100) + 5 * Math.sin(y * 0.03), y + 5 * ((x - 200) / 160) ** 2 - 2]);
}
function patio(): Escena {
  const f = new Lienzo(W, H); cielo(f, 84, 201, 0.2, 0.7, 'noche', false); estrellas(f, 70, 203, 90);
  f.bola(40, 26, 9, 9, 'hueso', 0.9, 0.12); f.matiz(0, 0, 100, 80, (x, y) => 1.6 * Math.max(0, 1 - Math.hypot(x - 40, y - 26) / 40));
  colinas(f, 92, 26, 'noche', 205, 0.36); suelo(f, 90, 'tierra', 207, 0.3, 0.6);
  // la posada, muy torcida
  casa(f, 96, 34, 150, 96, 'arena', 'teja', 11);
  f.matiz(96, 34, 150, 96, () => -1.2); // de noche
  puerta(f, 160, 86, 26, 44, 'cuero');
  for (const [x, y] of [[112, 60], [206, 58], [208, 96], [116, 98]]) { f.rect(x - 2, y - 2, 20, 20, c('cuero', 1)); f.zona(x, y, x + 15, y + 15, 'oro', (xx, yy) => 0.95 - 0.3 * Math.hypot(xx - x - 8, yy - y - 8) / 11); f.rect(x + 7, y, 1.5, 16, c('cuero', 2)); f.rect(x, y + 7, 16, 1.5, c('cuero', 2)); f.matiz(x - 14, y - 10, 44, 50, (xx, yy) => 1.6 * Math.max(0, 1 - Math.hypot(xx - x - 8, yy - y - 10) / 22)); }
  // rótulo del jabalí que no se decide
  f.capsula(150, 74, 128, 72, 0.8, 'metal', 0.4, 0.3); f.zona(124, 74, 148, 92, 'madera', (x, y) => 0.6 - 0.15 * ((x - 124) / 24)); f.bola(136, 84, 7, 4.6, 'cuero', 0.5, 0.3); f.bola(142, 83, 3, 2.6, 'cuero', 0.55, 0.3); f.bola(129.6, 83, 3, 2.6, 'cuero', 0.4, 0.3); f.px(287, 165, c('hueso', 7)); f.px(258, 165, c('hueso', 7));
  // diligencia
  const dx = 262, dy = 150;
  f.zona(dx - 40, dy - 44, dx + 38, dy - 8, 'vino', (x, y) => { const u = (x - dx) / 39, m = 1 - 0.1 * ((y - dy + 44) / 36) ** 2; return Math.abs(u) > m ? null : 0.6 - 0.25 * u - 0.1 * ((y - dy + 44) / 36); });
  f.zona(dx - 44, dy - 50, dx + 42, dy - 43, 'cuero', (x) => 0.5 - 0.2 * ((x - dx + 44) / 86)); f.zona(dx - 20, dy - 38, dx + 2, dy - 20, 'oro', (x, y) => 0.9 - 0.3 * Math.hypot(x - dx + 9, y - dy + 29) / 14); f.rect(dx - 21, dy - 39, 24, 1, c('oro', 3)); f.rect(dx - 10, dy - 38, 1, 19, c('cuero', 1));
  f.zona(dx + 8, dy - 40, dx + 30, dy - 10, 'vino', (x, y) => 0.42 - 0.1 * ((x - dx - 8) / 22)); f.bola(dx + 11, dy - 24, 1.2, 1.2, 'oro', 0.8, 0.2);
  for (const [bx, by, bw, bh, rp] of [[dx - 30, dy - 60, 20, 10, 'madera'], [dx - 8, dy - 62, 16, 12, 'cuero'], [dx + 12, dy - 58, 18, 8, 'tela']] as [number, number, number, number, string][]) f.zona(bx, by, bx + bw, by + bh, rp, (x, y) => 0.6 - 0.2 * ((x - bx) / bw) - 0.1 * ((y - by) / bh)); // equipaje en la baca
  for (const wx of [dx - 24, dx + 24]) { f.zona(wx - 13, dy - 14, wx + 13, dy + 12, 'madera', (x, y) => { const d = Math.hypot(x - wx, y - dy + 1), a = Math.atan2(y - dy + 1, x - wx); return d > 12.6 ? null : d > 10 ? 0.5 - 0.2 * ((x - wx) / 12) : d < 2.6 ? 0.7 : Math.abs(Math.sin(a * 4)) < 0.16 ? 0.6 : null; }); }
  f.capsula(dx - 44, dy - 12, dx - 70, dy - 2, 1, 'madera', 0.5, 0.3); sombraSuelo(f, dx, dy + 13, 50, 5);
  f.capsula(dx - 44, dy - 46, dx - 44, dy - 58, 0.6, 'metal', 0.4, 0.3); f.bola(dx - 44, dy - 60, 2.6, 3, 'oro', 0.9, 0.2); f.matiz(dx - 70, dy - 86, 52, 52, (x, y) => 1.8 * Math.max(0, 1 - Math.hypot(x - dx + 44, y - dy + 60) / 24));
  // pozo de luz de la puerta, valla y abrevadero
  foco(f, 174, 150, 50, 20, 1.6);
  for (let x = 0; x < 92; x += 14) { f.capsula(x + 4, 150, x + 5 + (x % 3), 122, 1.3, 'cuero', 0.3, 0.25); } f.capsula(0, 130, 90, 128, 1, 'cuero', 0.32, 0.25); f.capsula(0, 142, 90, 141, 1, 'cuero', 0.28, 0.25);
  f.zona(20, 160, 60, 174, 'madera', (x, y) => 0.4 - 0.15 * ((x - 20) / 40) - 0.02 * (y - 160)); agua(f, [[22, 161], [58, 161], [58, 164], [22, 164]]);
  return deforma({ fondo: f, mascara: mascara([[0, 150], [150, 134], [200, 134], [214, 164], [320, 166], [320, 199], [0, 199]], [[18, 158, 44, 18]]), capas: [] }, (x, y) => [x + 8 * ((y - 110) / 100) * ((x - 170) / 160) - 3 * Math.sin(y * 0.03), y - 6 * ((x - 170) / 160) ** 2 + 3]);
}
function bodega(): Escena {
  const f = new Lienzo(W, H);
  sillares(f, 0, 0, W - 1, 136, 'piedra', 211, 0.36, 9, 19);
  // bóvedas desiguales
  for (const [cx, r, cy] of [[70, 62, 96], [214, 82, 108]]) f.zona(cx - r - 6, cy - r - 6, cx + r + 6, 136, 'sombra', (x, y) => { const d = y < cy ? Math.hypot(x - cx, (y - cy) * 1.15) : Math.abs(x - cx); return d < r ? 0.14 + 0.14 * ((y - 30) / 106) + 0.05 * fbm(x * 0.2, y * 0.2, cx) : d < r + 5 ? null : null; });
  for (const [cx, r, cy] of [[70, 62, 96], [214, 82, 108]]) f.zona(cx - r - 8, cy - r - 8, cx + r + 8, 136, 'piedra', (x, y) => { const d = y < cy ? Math.hypot(x - cx, (y - cy) * 1.15) : Math.abs(x - cx); return d >= r && d < r + 6 ? 0.6 - 0.2 * ((x - cx) / r) - (Math.floor(Math.atan2(y - cy, x - cx) * 7) % 2 && y < cy ? 0.12 : 0) : null; });
  // suelo de tierra apisonada
  f.zona(0, 136, W - 1, H - 1, 'tierra', (x, y) => 0.3 + 0.3 * ((y - 136) / 64) + 0.18 * (fbm(x * 0.06, y * 0.14, 213) - 0.5) + 0.08 * (fbm(x * 0.5, y * 0.5, 214) - 0.5)); f.matiz(0, 136, W, 10, (_x, y) => -1.8 * (1 - (y - 136) / 10));
  // hilera de toneles que se pierde en la bóveda grande
  for (let i = 0; i < 5; i++) { const s = 1 - i * 0.13, x = 300 - i * 34 * (1 - i * 0.05), y = 140 - i * 5; f.zona(x - 17 * s, y - 34 * s, x + 17 * s, y, 'madera', (xx, yy) => { const u = (xx - x) / (17 * s), v = (yy - y + 17 * s) / (17 * s); if (u * u + v * v > 1) return null; const d = Math.hypot(u, v); return 0.62 - 0.26 * u - 0.2 * v - 0.08 * i + (d > 0.82 ? -0.14 : 0) + 0.08 * Math.sin(u * 14); }); f.bola(x, y - 6 * s, 1.6 * s, 1.6 * s, 'metal', 0.6, 0.3); f.zona(x - 15 * s, y, x + 15 * s, y + 3, 'cuero', () => 0.25); }
  // escalera de subida al salón, a la izquierda
  for (let i = 0; i < 7; i++) { const x = 4 + i * 7, y = 136 - i * 9; f.zona(0, y - 9, x + 22 - i, y, 'piedra', (xx, yy) => (yy - y + 9 < 2 ? 0.7 - 0.2 * (xx / 60) : 0.42 - 0.2 * (xx / 60))); }
  f.zona(0, 40, 40, 74, 'oro', (x, y) => (x < 26 - (y - 40) * 0.2 ? 0.7 - 0.02 * x : null)); f.matiz(0, 30, 120, 170, (x, y) => 1.8 * Math.max(0, 1 - Math.abs(x - 20 - (y - 60) * 0.5) / (14 + (y - 60) * 0.2)) * (y > 60 ? 1 : 0)); // luz que baja del salón
  // montón de equipaje de héroes
  for (const [x, y, w, h, rp] of [[118, 118, 34, 22, 'cuero'], [146, 126, 26, 16, 'tela'], [126, 102, 24, 16, 'vino'], [160, 110, 20, 16, 'madera'], [108, 132, 22, 12, 'oliva']] as [number, number, number, number, string][]) {
    f.zona(x, y, x + w, y + h, rp, (xx, yy) => 0.58 - 0.24 * ((xx - x) / w) - 0.1 * ((yy - y) / h) + 0.08 * (fbm(xx * 0.4, yy * 0.4, x) - 0.5) - (xx - x < 1 || x + w - xx < 1 ? 0.15 : 0)); f.rect(x + w * 0.2, y, 1.4, h, c('cuero', 1)); f.rect(x + w * 0.75, y, 1.4, h, c('cuero', 1));
    f.zona(x + w * 0.4, y + h * 0.3, x + w * 0.4 + 7, y + h * 0.3 + 4.4, 'papel', () => 0.9); f.fina(x + w * 0.4, y + h * 0.3 + 2, x + w * 0.4 - 3, y + h * 0.3 - 1, c('arena', 3)); }
  f.capsula(178, 140, 182, 96, 1, 'metal', 0.5, 0.3); f.poli([[180, 96], [186, 84], [190, 98]], 'metal', 0.7); sombraSuelo(f, 146, 144, 44, 4);
  // vela sobre un tonel y telarañas
  barril(f, 60, 110, 20, 28); f.rect(69, 102, 2, 8, c('hueso', 6)); f.px(140, 201, 236); f.px(140, 200, 238); f.px(141, 202, 234); foco(f, 70, 104, 46, 40, 2.2); sombraSuelo(f, 72, 139, 13, 3);
  for (let a = 0; a < 6; a++) f.fina(316, 4, 316 - Math.cos(a * 0.3) * 44, 4 + Math.sin(a * 0.3) * 44, c('hueso', 3)); for (let d = 12; d < 44; d += 10) for (let a = 0; a < 5; a++) f.fina(316 - Math.cos(a * 0.3) * d, 4 + Math.sin(a * 0.3) * d, 316 - Math.cos((a + 1) * 0.3) * d, 4 + Math.sin((a + 1) * 0.3) * d, c('hueso', 2));
  acabado(f, 2.8);
  return deforma({ fondo: f, mascara: mascara([[30, 142], [300, 146], [318, 198], [2, 198]], [[104, 140, 80, 8], [56, 138, 30, 6]]), capas: [] }, (x, y) => [x + 6 * ((y - 100) / 100) * ((x - 120) / 160) + 3 * Math.sin(y * 0.025), y + 7 * ((x - 120) / 200) ** 2 - 3]);
}
export const ESCENAS3: Record<string, () => Escena> = { puente, campamento, desfiladero, claro, patio, bodega };
