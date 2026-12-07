// Personajes por piezas articuladas dibujadas por código. Fotograma de 24x48, pies en (12, 46).
import { Lienzo } from './lienzo';
import { R } from './paleta';
export const FW = 24, FH = 48;
export interface Aspecto {
  piel?: string; pelo: string; camisa: string; pantalon: string; zapato?: string;
  sombrero?: string; barba?: string; delantal?: string; falda?: boolean; alto?: number; ancho?: number; bolsa?: boolean; calvo?: boolean;
}
export type Dir = 'abajo' | 'arriba' | 'der';
export interface Pose { dir: Dir; fase?: number; boca?: boolean; brazo?: boolean }
const c = (r: string, i: number) => R[r] + i;
export function persona(l: Lienzo, ox: number, oy: number, a: Aspecto, p: Pose) {
  const cx = ox + 12, pie = oy + 46, alto = a.alto ?? 40, an = a.ancho ?? 4;
  const fase = p.fase ?? -1, bote = fase === 1 || fase === 3 ? 1 : 0;
  const piel = a.piel ?? 'piel', zap = a.zapato ?? 'cuero';
  const cadera = pie - Math.round(alto * 0.4), hombro = pie - Math.round(alto * 0.74) + bote, cab = hombro - 6;
  const lado = p.dir === 'der';
  // piernas
  const pierna = (x: number, dx: number, corta: number, osc: number) => {
    if (a.falda) return;
    const n = pie - cadera;
    for (let i = 0; i < n - corta; i++) { const xx = Math.round(x + (dx * i) / n); l.set(xx, cadera + i, c(a.pantalon, 3 - osc)); l.set(xx + 1, cadera + i, c(a.pantalon, 4 - osc)); l.set(xx + 2, cadera + i, c(a.pantalon, 2 - osc)); }
    const fx = Math.round(x + dx); l.rect(fx, pie - corta - 1, lado ? 4 : 3, 2, c(zap, 2 - osc));
  };
  if (lado) {
    const d = fase === 0 ? 4 : fase === 2 ? -4 : 0;
    pierna(cx - 2, -d, d < 0 ? 1 : 0, 1); pierna(cx - 1, d, d > 0 ? 0 : fase === 1 || fase === 3 ? 1 : 0, 0);
  } else {
    pierna(cx - an, 0, fase === 0 ? 2 : 0, 0); pierna(cx + an - 3, 0, fase === 2 ? 2 : 0, 0);
  }
  if (a.falda) l.poli([[cx - an, cadera - 2], [cx + an, cadera - 2], [cx + an + 3, pie], [cx - an - 3, pie]], a.pantalon, (x) => 0.3 + 0.3 * ((x - cx + an + 3) / (2 * an + 6)));
  // torso
  const tw = lado ? an - 1 : an;
  l.zona(cx - tw, hombro, cx + tw - 1, cadera, a.camisa, (x, y) => 0.62 - 0.3 * ((x - cx + tw) / (2 * tw)) - 0.12 * ((y - hombro) / (cadera - hombro)));
  if (a.delantal && p.dir !== 'arriba') l.zona(cx - tw + 1, hombro + 4, cx + tw - 2, cadera + 4, a.delantal, () => 0.8);
  l.rect(cx - tw, cadera - 1, tw * 2, 1, c('cuero', 2));
  if (a.bolsa) { if (lado) l.rect(cx - 5, cadera - 5, 4, 5, c('cuero', 4)); else if (p.dir === 'abajo') { l.linea(cx - tw, hombro, cx + tw - 1, cadera - 3, c('cuero', 3)); l.rect(cx + tw - 2, cadera - 5, 4, 5, c('cuero', 4)); } else l.linea(cx + tw - 1, hombro, cx - tw, cadera - 3, c('cuero', 3)); }
  // brazos
  const largo = cadera - hombro - 1;
  const brazo = (x: number, dx: number, n: number, osc: number) => {
    for (let i = 0; i < n; i++) { const xx = Math.round(x + (dx * i) / n); l.set(xx, hombro + 1 + i, c(a.camisa, 4 - osc)); l.set(xx + 1, hombro + 1 + i, c(a.camisa, 2 - osc)); }
    const mx = Math.round(x + dx); l.rect(mx, hombro + 1 + n, 2, 2, c(piel, 5 - osc));
  };
  if (p.brazo) {
    const dirx = lado ? 1 : 1; for (let i = 0; i < 8; i++) { l.set(cx + tw - 1 + i * dirx, hombro + 3, c(a.camisa, 4)); l.set(cx + tw - 1 + i * dirx, hombro + 4, c(a.camisa, 2)); }
    l.rect(cx + tw + 7, hombro + 3, 2, 2, c(piel, 5)); if (!lado) brazo(cx - tw - 2, 0, largo, 0);
  } else if (lado) { const d = fase === 0 ? -3 : fase === 2 ? 3 : 0; brazo(cx - 1, d, largo, 0); }
  else { brazo(cx - tw - 2, 0, largo - (fase === 2 ? 2 : 0), 0); brazo(cx + tw, 0, largo - (fase === 0 ? 2 : 0), 1); }
  // cabeza
  l.rect(cx - 1, cab + 5, 2, 2, c(piel, 3));
  l.bola(cx, cab, 4.6, 5.2, piel, 0.62, 0.3);
  if (p.dir === 'arriba') { l.bola(cx, cab - 0.5, 5, 5.6, a.pelo, 0.45, 0.35); }
  else {
    if (!a.calvo) { l.zona(cx - 5, cab - 6, cx + 5, cab - 1, a.pelo, (x, y) => { const u = (x - cx) / 5.2, v = (y - cab) / 5.8; return u * u + v * v <= 1 && (y < cab - 2 || (lado ? x < cx - 1 : Math.abs(x - cx) > 3)) ? 0.5 - 0.1 * u : null; }); }
    if (lado) { l.set(cx + 2, cab - 1, 1); l.set(cx + 5, cab, c(piel, 4)); if (p.boca) l.rect(cx + 2, cab + 2, 3, 2, c('carmin', 1)); else l.rect(cx + 3, cab + 3, 2, 1, c('carmin', 2)); }
    else { l.set(cx - 2, cab - 1, 1); l.set(cx + 2, cab - 1, 1); if (p.boca) l.rect(cx - 1, cab + 2, 3, 2, c('carmin', 1)); else l.rect(cx - 1, cab + 3, 3, 1, c('carmin', 2)); }
    if (a.barba) l.zona(cx - 4, cab + 1, cx + 4, cab + 8, a.barba, (x, y) => (Math.abs(x - cx) <= 4 - (y - cab - 1) / 2 && !(y < cab + 4 && Math.abs(x - cx) < 3 && !lado) ? 0.75 : null));
    if (a.barba && p.boca && !lado) l.rect(cx - 1, cab + 2, 3, 2, c('carmin', 1));
  }
  if (a.sombrero) { l.zona(cx - 6, cab - 5, cx + 6, cab - 4, a.sombrero, () => 0.4); l.zona(cx - 4, cab - 9, cx + 4, cab - 5, a.sombrero, (x) => 0.55 - 0.05 * (x - cx)); }
}
export const ASPECTOS: Record<string, Aspecto> = {
  elio: { pelo: 'cuero', camisa: 'hierba', pantalon: 'tierra', bolsa: true },
  orsolo: { pelo: 'hueso', barba: 'hueso', camisa: 'vino', pantalon: 'pizarra', calvo: true, alto: 38 },
  ramona: { pelo: 'teja', camisa: 'carmin', pantalon: 'vino', falda: true, delantal: 'papel', ancho: 5 },
  parroquiano: { pelo: 'calido', camisa: 'oliva', pantalon: 'cuero', sombrero: 'tierra', barba: 'calido' },
  molinero: { pelo: 'arena', camisa: 'hueso', pantalon: 'calido', delantal: 'hueso', ancho: 5, sombrero: 'hueso' },
  alcalde: { pelo: 'pizarra', camisa: 'tela', pantalon: 'noche', ancho: 5, sombrero: 'noche', alto: 38 },
  guardia: { pelo: 'madera', camisa: 'metal', pantalon: 'tela', sombrero: 'metal', alto: 42 },
};
/** Hoja del protagonista: filas = andar abajo/arriba/der (4), quieto (3), hablar (abajo x2, der x2), coger (der, abajo). */
export const ANIMS_ELIO = {
  andar_abajo: { fila: 0, n: 4 }, andar_arriba: { fila: 1, n: 4 }, andar_der: { fila: 2, n: 4 },
  quieto_abajo: { fila: 3, col: 0, n: 1 }, quieto_arriba: { fila: 3, col: 1, n: 1 }, quieto_der: { fila: 3, col: 2, n: 1 },
  hablar_abajo: { fila: 4, col: 0, n: 2 }, hablar_der: { fila: 4, col: 2, n: 2 }, hablar_arriba: { fila: 3, col: 1, n: 1 },
  coger_der: { fila: 5, col: 0, n: 1 }, coger_abajo: { fila: 5, col: 1, n: 1 }, coger_arriba: { fila: 3, col: 1, n: 1 },
};
export function hojaElio() {
  const l = new Lienzo(FW * 4, FH * 6), a = ASPECTOS.elio;
  (['abajo', 'arriba', 'der'] as Dir[]).forEach((dir, f) => { for (let i = 0; i < 4; i++) persona(l, i * FW, f * FH, a, { dir, fase: i }); });
  (['abajo', 'arriba', 'der'] as Dir[]).forEach((dir, i) => persona(l, i * FW, 3 * FH, a, { dir }));
  persona(l, 0, 4 * FH, a, { dir: 'abajo' }); persona(l, FW, 4 * FH, a, { dir: 'abajo', boca: true });
  persona(l, 2 * FW, 4 * FH, a, { dir: 'der' }); persona(l, 3 * FW, 4 * FH, a, { dir: 'der', boca: true });
  persona(l, 0, 5 * FH, a, { dir: 'der', brazo: true }); persona(l, FW, 5 * FH, a, { dir: 'abajo', brazo: true });
  return l;
}
/** Hoja de secundario: 2 fotogramas (quieto, hablando). */
export function hojaPnj(id: string, dir: Dir = 'abajo') {
  const l = new Lienzo(FW * 2, FH), a = ASPECTOS[id];
  persona(l, 0, 0, a, { dir }); persona(l, FW, 0, a, { dir, boca: true });
  return l;
}
