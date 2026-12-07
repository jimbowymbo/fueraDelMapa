// Criaturas con cuerpo propio (no usan la figura humana). Cada una define su tamaño de fotograma
// y se dibuja en dos fotogramas: quieto y hablando. Pies en el centro del borde inferior.
import { Lienzo, K } from './lienzo';
import { R } from './paleta';
const c = (r: string, i: number) => R[r] + i;
export interface Criatura { fw: number; fh: number; dibuja: (l: Lienzo, boca: boolean) => void }

function trol(l: Lienzo, boca: boolean) {
  const cx = 22, pie = 62, P = 'musgo';
  // porra apoyada en el suelo (detrás del brazo derecho)
  l.capsula(38, 24, 36, 58, 2.2, 'madera', 0.5, 0.3); l.bola(38.4, 21, 4.2, 5.5, 'madera', 0.5, 0.35);
  for (const [x, y] of [[36, 18], [41, 21], [37, 25]]) l.bola(x, y, 0.9, 0.9, 'metal', 0.8, 0.2);
  // piernas cortas y pies enormes
  l.capsula(cx - 6, 46, cx - 7, pie - 4, 4.6, P, 0.5, 0.3); l.capsula(cx + 6, 46, cx + 7, pie - 4, 4.6, P, 0.4, 0.3);
  l.bola(cx - 8, pie - 2, 6, 2.6, P, 0.5, 0.3); l.bola(cx + 8, pie - 2, 6, 2.6, P, 0.42, 0.3);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) l.bola(cx + s * 8 - 4 + i * 3.6, pie - 0.6, 1, 0.9, 'hueso', 0.7, 0.2);
  // brazos larguísimos hasta las rodillas
  l.capsula(cx - 13, 22, cx - 16, 36, 4.2, P, 0.56, 0.3); l.capsula(cx - 16, 36, cx - 13, 48, 3.8, P, 0.54, 0.3);
  l.capsula(cx + 13, 22, cx + 15, 36, 4.2, P, 0.42, 0.3); l.capsula(cx + 15, 36, cx + 14.5, 47, 3.8, P, 0.4, 0.3); l.bola(cx + 14.5, 49, 3.6, 3.4, P, 0.46, 0.3);
  // torso de barril con barriga
  l.zona(cx - 14, 14, cx + 14, 50, P, (x, y) => { const u = (x - cx) / (11.5 + 2.5 * Math.sin(((y - 14) / 36) * Math.PI)), v = (y - 32) / 18; return u * u + v * v > 1 ? null : 0.55 - 0.3 * u - 0.12 * v; });
  // chaleco de funcionario abierto y taparrabos
  l.zona(cx - 14, 16, cx + 14, 44, 'cuero', (x, y) => { const u = (x - cx) / (11.5 + 2.5 * Math.sin(((y - 14) / 36) * Math.PI)), v = (y - 32) / 18; if (u * u + v * v > 1 || Math.abs(x - cx) < 3.4 + (y - 16) * 0.12 || y > 42) return null; return 0.56 - 0.26 * u + 0.06 * Math.sin(y * 1.7); });
  l.poli([[cx - 11, 43], [cx + 11, 43], [cx + 8, 52], [cx, 49], [cx - 8, 52]], 'tierra', (x) => 0.5 - 0.02 * (x - cx));
  l.bola(cx - 5.5, 26, 0.9, 0.9, 'oro', 0.7, 0.2); l.bola(cx - 6, 33, 0.9, 0.9, 'oro', 0.7, 0.2);
  // reglamento bajo el brazo izquierdo
  l.poli([[cx - 20, 42], [cx - 9, 40], [cx - 8, 52], [cx - 19, 54]], 'carmin', (x) => 0.5 - 0.03 * (x - cx + 14)); l.zona(cx - 19, 52, cx - 8, 54, 'papel', (x, y) => (y > 53.4 - (x - cx + 19) * 0.18 && y < 54.6 - (x - cx + 19) * 0.18 ? 0.8 : null));
  l.bola(cx - 13, 47, 3.6, 3.2, P, 0.6, 0.3);
  // cabeza hundida entre los hombros
  l.bola(cx - 12, 19, 5.6, 5, P, 0.6, 0.3); l.bola(cx + 12, 19, 5.6, 5, P, 0.44, 0.3);
  l.bola(cx, 13, 7.6, 7.4, P, 0.6, 0.3);
  l.poli([[cx - 8, 10], [cx - 15, 6], [cx - 9, 14]], P, 0.5); l.poli([[cx + 8, 10], [cx + 15, 6], [cx + 9, 14]], P, 0.36); // orejas
  l.bola(cx, 14.5, 3, 2.8, P, 0.72, 0.3); // narizota
  const X = cx * K, Y = 11 * K;
  for (const ex of [-9, 6]) { l.px(X + ex, Y, c('oro', 6)); l.px(X + ex + 1, Y, c('oro', 6)); l.px(X + ex + 2, Y, 1); l.px(X + ex, Y + 1, c('oro', 5)); l.px(X + ex + 1, Y + 1, 1); l.px(X + ex + 2, Y + 1, 1); }
  l.fina(cx - 5, 9, cx - 1.5, 10, c(P, 0)); l.fina(cx + 5, 9, cx + 1.5, 10, c(P, 0)); // ceño
  // boca con colmillos hacia arriba
  if (boca) l.zona(cx - 4, 17, cx + 4, 20, 'carmin', (x, y) => (((x - cx) / 4) ** 2 + ((y - 18.6) / 1.6) ** 2 <= 1 ? 0.15 : null)); else l.fina(cx - 4, 18.4, cx + 4, 18.4, c(P, 0));
  l.poli([[cx - 5, 18.6], [cx - 3.4, 18.6], [cx - 4.4, 15]], 'hueso', 0.85); l.poli([[cx + 3.4, 18.6], [cx + 5, 18.6], [cx + 4.4, 15]], 'hueso', 0.75);
  // visera de contable
  l.zona(cx - 9, 5, cx + 9, 9, 'hierba', (x, y) => (((x - cx) / 9) ** 2 + ((y - 8.2) / 2.2) ** 2 <= 1 && y < 8.4 ? 0.7 - 0.03 * (x - cx) : null));
  l.zona(cx - 7.4, 4, cx + 7.4, 5.6, 'cuero', (x) => 0.4 - 0.02 * (x - cx));
  l.contorno(c('sombra', 0));
}

function gargola(l: Lienzo, boca: boolean) {
  const cx = 22, pie = 44, P = 'piedra';
  // alas de murciélago desplegadas
  for (const s of [-1, 1]) {
    const ala = [[cx + s * 5, 16], [cx + s * 12, 3], [cx + s * 21, 7], [cx + s * 20, 15], [cx + s * 17, 13], [cx + s * 17, 21], [cx + s * 13, 18], [cx + s * 12, 26], [cx + s * 6, 24]];
    l.poli(ala, 'pizarra', (x, y) => 0.5 - s * 0.012 * (x - cx) + 0.012 * (y - 14) - (s > 0 ? 0.1 : 0));
    l.fina(cx + s * 5, 16, cx + s * 12, 3, c(P, s < 0 ? 6 : 4)); l.fina(cx + s * 12, 3, cx + s * 20, 15, c(P, s < 0 ? 5 : 3)); l.fina(cx + s * 12, 3, cx + s * 17, 21, c(P, 3)); l.fina(cx + s * 12, 3, cx + s * 12, 26, c(P, 3));
    l.poli([[cx + s * 11, 4], [cx + s * 13, 4], [cx + s * 12.4, 0.6]], 'hueso', 0.7); // garra del ala
  }
  // cola enroscada
  l.capsula(cx + 6, 38, cx + 14, 41, 1.5, P, 0.4, 0.3); l.capsula(cx + 14, 41, cx + 17, 36, 1.2, P, 0.4, 0.3); l.poli([[cx + 15.4, 36], [cx + 19, 36], [cx + 17.4, 32]], P, 0.5);
  // cuerpo agazapado: muslos doblados y garras agarradas al borde
  l.zona(cx - 9, 18, cx + 9, 40, P, (x, y) => { const u = (x - cx) / 7.6, v = (y - 29) / 10.5; return u * u + v * v > 1 ? null : 0.56 - 0.3 * u - 0.14 * v + 0.05 * Math.sin(y * 1.9 + x); });
  l.bola(cx - 7.5, 35, 5.4, 6.4, P, 0.62, 0.3); l.bola(cx + 7.5, 35, 5.4, 6.4, P, 0.44, 0.3);
  for (const s of [-1, 1]) { l.bola(cx + s * 8, pie - 2.2, 4.6, 2, P, s < 0 ? 0.56 : 0.42, 0.3); for (let i = 0; i < 3; i++) l.poli([[cx + s * 8 - 3.6 + i * 3, pie - 1.6], [cx + s * 8 - 2 + i * 3, pie - 1.6], [cx + s * 8 - 2.8 + i * 3, pie + 1]], 'hueso', 0.75); }
  // brazos apoyados entre las rodillas, con legajo y pluma
  l.capsula(cx - 6, 22, cx - 3.4, 34, 2.1, P, 0.6, 0.3); l.capsula(cx + 6, 22, cx + 3.4, 34, 2.1, P, 0.42, 0.3);
  l.poli([[cx - 5, 33], [cx + 5, 33], [cx + 5.6, 40], [cx - 5.6, 40]], 'papel', (x, y) => 0.8 - 0.03 * (y - 33) - 0.02 * (x - cx)); for (let i = 0; i < 3; i++) l.fina(cx - 3.6, 35 + i * 1.6, cx + 3.2 - i, 35 + i * 1.6, c('sombra', 5));
  l.bola(cx - 4, 34, 1.9, 1.7, P, 0.66, 0.3); l.bola(cx + 4, 34, 1.9, 1.7, P, 0.5, 0.3);
  l.fina(cx + 4, 33, cx + 8, 26, c('hueso', 7)); l.fina(cx + 4.5, 33, cx + 8.5, 26.6, c('hueso', 5));
  // cabeza adelantada con cuernos, orejas y hocico
  l.poli([[cx - 4, 8], [cx - 2, 9], [cx - 6.4, 1]], 'hueso', 0.7); l.poli([[cx + 2, 9], [cx + 4, 8], [cx + 6.4, 1]], 'hueso', 0.55);
  l.poli([[cx - 5, 12], [cx - 11, 9], [cx - 6, 16]], P, 0.55); l.poli([[cx + 5, 12], [cx + 11, 9], [cx + 6, 16]], P, 0.38);
  l.bola(cx, 14, 6.2, 6.4, P, 0.6, 0.32);
  l.bola(cx, 18.4, 4.2, 3.2, P, 0.66, 0.3); // hocico
  l.zona(cx - 6, 10, cx + 6, 12.4, P, (x, y) => (Math.abs(x - cx) < 5.6 && y < 12.2 - Math.abs(x - cx) * 0.22 && y > 10.4 - Math.abs(x - cx) * 0.1 ? 0.22 : null)); // ceño macizo
  const X = cx * K, Y = 13 * K;
  for (const ex of [-7, 4]) { l.px(X + ex, Y, c('oro', 7)); l.px(X + ex + 1, Y, c('fuego', 6)); l.px(X + ex + 2, Y, c('oro', 7)); l.px(X + ex, Y + 1, c('fuego', 5)); l.px(X + ex + 1, Y + 1, 1); l.px(X + ex + 2, Y + 1, c('fuego', 5)); }
  l.px(X - 2, Y + 8, c(P, 0)); l.px(X + 1, Y + 8, c(P, 0));
  if (boca) { l.zona(cx - 3, 19.6, cx + 3, 22, 'sombra', (x, y) => (((x - cx) / 3) ** 2 + ((y - 20.6) / 1.4) ** 2 <= 1 ? 0.1 : null)); l.poli([[cx - 2.4, 19.6], [cx - 1.2, 19.6], [cx - 1.8, 21.4]], 'hueso', 0.9); l.poli([[cx + 1.2, 19.6], [cx + 2.4, 19.6], [cx + 1.8, 21.4]], 'hueso', 0.8); }
  else { l.fina(cx - 3, 20.4, cx + 3, 20.4, c(P, 0)); l.poli([[cx - 2.6, 20.4], [cx - 1.4, 20.4], [cx - 2, 22]], 'hueso', 0.9); l.poli([[cx + 1.4, 20.4], [cx + 2.6, 20.4], [cx + 2, 22]], 'hueso', 0.8); }
  l.motas(0, 0, 44, 46, 0.06, 77, 1);
  l.contorno(c('sombra', 0));
}
function golem(l: Lienzo, boca: boolean) {
  const cx = 24, pie = 72, P = 'piedra';
  const bloque = (x0: number, y0: number, x1: number, y1: number, t: number) => l.zona(x0, y0, x1, y1, P, (x, y) => t - 0.26 * ((x - x0) / (x1 - x0)) - 0.1 * ((y - y0) / (y1 - y0)) - (x - x0 < 0.6 || y - y0 < 0.6 ? -0.14 : 0) - (Math.floor(y / 7) !== Math.floor((y - 0.6) / 7) ? 0.14 : 0));
  // piernas de sillar y pies de losa
  bloque(cx - 12, 50, cx - 3, pie - 4, 0.56); bloque(cx + 3, 50, cx + 12, pie - 4, 0.46); bloque(cx - 15, pie - 5, cx - 1, pie - 0.5, 0.6); bloque(cx + 1, pie - 5, cx + 15, pie - 0.5, 0.5);
  // brazos: dos columnas que cuelgan, puños como mazas
  bloque(cx - 22, 16, cx - 14, 44, 0.6); bloque(cx + 14, 16, cx + 22, 44, 0.42); l.bola(cx - 18, 49, 5.6, 5.6, P, 0.6, 0.34); l.bola(cx + 18, 49, 5.6, 5.6, P, 0.44, 0.34);
  // torso: un bloque más ancho arriba, con la placa del Gremio
  l.poli([[cx - 16, 12], [cx + 16, 12], [cx + 12, 52], [cx - 12, 52]], P, (x, y) => 0.6 - 0.28 * ((x - cx) / 16) - 0.004 * (y - 12) - (Math.floor(y / 8) !== Math.floor((y - 0.6) / 8) ? 0.14 : 0) - (Math.floor((x + (Math.floor(y / 8) % 2) * 6) / 12) !== Math.floor((x - 0.6 + (Math.floor(y / 8) % 2) * 6) / 12) ? 0.12 : 0));
  l.zona(cx - 6, 24, cx + 6, 34, 'oro', (x, y) => 0.7 - 0.03 * (x - cx) - 0.02 * (y - 24)); l.fina(cx - 4, 27, cx + 4, 27, c('sombra', 2)); l.fina(cx - 4, 30, cx + 2, 30, c('sombra', 3));
  for (const [x, y] of [[cx - 10, 40], [cx + 8, 18], [cx - 13, 20]]) l.bola(x, y, 1.6, 1.2, 'musgo', 0.5, 0.3); // musgo
  // cabeza pequeña, cuadrada, con dos rendijas encendidas
  bloque(cx - 7, 1, cx + 7, 13, 0.66); l.zona(cx - 5, 5, cx + 5, 7, 'sombra', (x) => (Math.abs(x - cx) > 1 ? 0.06 : null));
  const X = cx * K, Y = 6 * K; for (const ex of [-7, 4]) { l.px(X + ex, Y - 1, c('fuego', 6)); l.px(X + ex + 1, Y - 1, c('oro', 7)); l.px(X + ex + 2, Y - 1, c('fuego', 6)); }
  if (boca) l.zona(cx - 4, 9, cx + 4, 12, 'sombra', (x, y) => (y < 11.6 ? 0.05 : null)); else l.fina(cx - 4, 10.4, cx + 4, 10.4, c('sombra', 1));
  l.motas(0, 0, 48, 74, 0.07, 91, 1);
  l.contorno(c('sombra', 0));
}
export const CRIATURAS: Record<string, Criatura> = { trol: { fw: 44, fh: 64, dibuja: trol }, gargola: { fw: 44, fh: 46, dibuja: gargola }, golem: { fw: 48, fh: 74, dibuja: golem } };
export function hojaCriatura(id: string) { const k = CRIATURAS[id], h = new Lienzo(k.fw * 2, k.fh); for (const b of [0, 1]) { const l = new Lienzo(k.fw, k.fh); k.dibuja(l, !!b); h.pegar(l, b * k.fw, 0); } return h; }
