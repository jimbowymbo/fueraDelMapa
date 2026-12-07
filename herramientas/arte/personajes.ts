// Personajes por piezas articuladas dibujadas por código. Fotograma de 24x48, pies en (12, 46).
import { Lienzo, K } from './lienzo';
import { R } from './paleta';
export const FW = 24, FH = 48;
export interface Aspecto {
  piel?: string; pelo: string; camisa: string; pantalon: string; zapato?: string;
  sombrero?: string; barba?: string; delantal?: string; falda?: boolean; alto?: number; ancho?: number; bolsa?: boolean; calvo?: boolean;
}
export type Dir = 'abajo' | 'arriba' | 'der';
export interface Pose { dir: Dir; fase?: number; boca?: boolean; brazo?: boolean }
const c = (r: string, i: number) => R[r] + i;
export function persona(dest: Lienzo, ox: number, oy: number, a: Aspecto, p: Pose) {
  const l = new Lienzo(FW, FH);
  const cx = 12, pie = 46, alto = a.alto ?? 40, an = a.ancho ?? 4;
  const fase = p.fase ?? -1, bote = fase === 1 || fase === 3 ? 0.8 : 0;
  const piel = a.piel ?? 'piel', zap = a.zapato ?? 'cuero';
  const cab = pie - alto + 5.5 + bote, hombro = cab + 6.2, cadera = pie - alto * 0.42 + bote * 0.5;
  const lado = p.dir === 'der', espalda = p.dir === 'arriba';
  const zapato = (x: number, y: number, punta: number) => l.bola(x + punta, y, 2.5 + Math.abs(punta) * 0.4, 1.5, zap, 0.4, 0.3);
  const mano = (x: number, y: number) => l.bola(x, y, 1.45, 1.5, piel, 0.6, 0.3);
  // --- piernas
  if (a.falda) {
    zapato(cx - 2.4, pie - 0.6, lado ? 0.6 : 0); zapato(cx + 2.4, pie - 0.6, lado ? 0.6 : 0);
    l.poli([[cx - an + 0.4, cadera - 2], [cx + an - 0.4, cadera - 2], [cx + an + 2.6, pie - 1.6], [cx - an - 2.6, pie - 1.6]], a.pantalon, (x, y) => 0.62 - 0.32 * ((x - cx + an + 3) / (2 * an + 6)) + 0.07 * Math.sin((x - cx) * 2.1 + y * 0.15));
  } else if (lado) {
    const s = fase === 0 ? 1 : fase === 2 ? -1 : 0, ab = s * 4.2;
    l.capsula(cx - 0.3, cadera, cx - 0.3 - ab * 0.5, (cadera + pie) / 2, 2, a.pantalon, 0.38); l.capsula(cx - 0.3 - ab * 0.5, (cadera + pie) / 2, cx - 0.5 - ab, pie - 2 - (s < 0 ? 0 : s ? 1.2 : 0), 1.8, a.pantalon, 0.36);
    zapato(cx - 0.3 - ab, pie - 0.7 - (s > 0 ? 1.2 : 0), 1);
    l.capsula(cx + 0.3, cadera, cx + 0.3 + ab * 0.55, (cadera + pie) / 2, 2.1, a.pantalon, 0.58); l.capsula(cx + 0.3 + ab * 0.55, (cadera + pie) / 2, cx + 0.3 + ab, pie - 2, 1.9, a.pantalon, 0.55);
    zapato(cx + 0.3 + ab, pie - 0.7, 1);
  } else {
    const li = fase === 0 ? 1.6 : 0, ld = fase === 2 ? 1.6 : 0;
    l.capsula(cx - 2.3, cadera, cx - 2.5, pie - 2 - li, 2, a.pantalon, 0.58); zapato(cx - 2.7, pie - 0.7 - li, 0);
    l.capsula(cx + 2.3, cadera, cx + 2.5, pie - 2 - ld, 2, a.pantalon, 0.44); zapato(cx + 2.7, pie - 0.7 - ld, 0);
  }
  // --- brazo trasero (de perfil)
  const tw = lado ? an - 0.6 : an + 0.4, yMano = cadera + 1.2;
  const osc = lado ? (fase === 0 ? -3.2 : fase === 2 ? 3.2 : 0) : 0;
  if (lado && !p.brazo) { l.capsula(cx - 0.5, hombro + 1.6, cx - 0.5 - osc, yMano - 1, 1.4, a.camisa, 0.36); mano(cx - 0.5 - osc * 1.1, yMano + 0.4); }
  // --- torso
  l.zona(cx - tw - 1, hombro - 0.5, cx + tw + 1, cadera + 1, a.camisa, (x, y) => {
    const v = (y - hombro) / (cadera + 1 - hombro), m = tw - 0.7 * v + (v < 0.12 ? -(0.12 - v) * 9 : 0), u = (x - cx + (lado ? 0.3 : 0)) / m;
    return Math.abs(u) > 1 ? null : 0.66 - 0.26 * u - 0.12 * v + (espalda ? -0.05 : 0);
  });
  if (!espalda && !lado) { l.fina(cx - 1.2, hombro - 0.2, cx, hombro + 2.2, c(a.camisa, 2)); l.fina(cx + 1.2, hombro - 0.2, cx, hombro + 2.2, c(a.camisa, 2)); l.bola(cx, hombro - 0.4, 1.3, 1.1, piel, 0.5, 0.2); }
  if (a.delantal && !espalda) l.zona(cx - tw + 1.2, hombro + 3.5, cx + tw - 1.6, cadera + (a.falda ? 7 : 3), a.delantal, (x) => 0.85 - 0.12 * ((x - cx) / tw));
  l.zona(cx - tw + 0.3, cadera - 1.2, cx + tw - 0.6, cadera - 0.2, 'cuero', (x) => 0.35 - 0.1 * ((x - cx) / tw)); if (!espalda && !a.delantal) l.rect(cx - 0.5 + (lado ? 2 : 0), cadera - 1.2, 1, 1, c('oro', 6));
  if (a.bolsa) {
    if (lado) { l.fina(cx + 1.5, hombro, cx - 2.6, cadera - 4, c('cuero', 2)); l.zona(cx - 4.4, cadera - 4.6, cx - 0.4, cadera + 1, 'cuero', (x, y) => 0.6 - 0.1 * (x - cx + 4) - 0.05 * (y - cadera + 4)); l.rect(cx - 3, cadera - 2.5, 1, 1, c('oro', 5)); }
    else { const sg = espalda ? -1 : 1; l.linea(cx - sg * (tw - 0.6), hombro + 0.3, cx + sg * (tw - 1.2), cadera - 2.4, c('cuero', 2), 0.5); l.linea(cx - sg * (tw - 1.1), hombro + 0.3, cx + sg * (tw - 1.7), cadera - 2.4, c('cuero', 4), 0.5); l.zona(cx + sg * (tw - 1.8) - 1.6, cadera - 4.6, cx + sg * (tw - 1.8) + 2.6, cadera + 1, 'cuero', (x, y) => 0.62 - 0.08 * (x - cx) - 0.05 * (y - cadera + 4)); if (!espalda) l.rect(cx + sg * (tw - 1.8) + 0.2, cadera - 2.4, 1, 1, c('oro', 5)); }
  }
  // --- brazos
  if (p.brazo) {
    if (lado) { l.capsula(cx + 0.5, hombro + 1.8, cx + tw + 5, hombro + 3.4, 1.45, a.camisa, 0.6); mano(cx + tw + 6.3, hombro + 3.5); }
    else { l.capsula(cx - tw - 0.9, hombro + 1.5, cx - tw - 1.3, yMano - 1, 1.45, a.camisa, 0.6); mano(cx - tw - 1.4, yMano + 0.5); l.capsula(cx + tw + 0.7, hombro + 1.6, cx + tw + 4.6, hombro + 4.6, 1.45, a.camisa, 0.46); mano(cx + tw + 5.6, hombro + 5.2); }
  } else if (lado) { l.capsula(cx + 0.4, hombro + 1.6, cx + 0.4 + osc, yMano - 1, 1.5, a.camisa, 0.5, 0.34); mano(cx + 0.4 + osc * 1.1, yMano + 0.4); }
  else {
    const bi = fase === 2 ? 1.6 : 0, bd = fase === 0 ? 1.6 : 0;
    l.capsula(cx - tw - 0.9, hombro + 1.5, cx - tw - 1.3, yMano - 1 - bi, 1.45, a.camisa, 0.6); mano(cx - tw - 1.4, yMano + 0.5 - bi);
    l.capsula(cx + tw + 0.7, hombro + 1.5, cx + tw + 1.1, yMano - 1 - bd, 1.45, a.camisa, 0.44); mano(cx + tw + 1.2, yMano + 0.5 - bd);
  }
  // --- cabeza
  const hx = cx + (lado ? 0.6 : 0);
  if (!espalda) l.zona(hx - 1.4, cab + 3.6, hx + 1.2, hombro, piel, () => 0.36);
  l.bola(hx, cab, 4.5, 5.1, piel, 0.62, 0.3);
  if (espalda) { l.bola(hx, cab - 0.4, 4.9, 5.5, a.calvo ? piel : a.pelo, 0.46, 0.36); if (a.calvo) l.zona(hx - 5, cab + 0.5, hx + 5, cab + 4, a.pelo, (x, y) => (((x - hx) / 4.9) ** 2 + ((y - cab + 0.4) / 5.5) ** 2 <= 1 ? 0.5 : null)); }
  else {
    if (lado) l.bola(hx + 4.5, cab + 0.9, 1.1, 1, piel, 0.55, 0.25); else { l.bola(hx - 4.5, cab + 0.4, 0.9, 1.3, piel, 0.5, 0.2); l.bola(hx + 4.5, cab + 0.4, 0.9, 1.3, piel, 0.4, 0.2); }
    if (!a.calvo) l.zona(hx - 5.4, cab - 6.2, hx + 5.4, cab + 2.5, a.pelo, (x, y) => {
      const u = (x - hx) / 5, v = (y - cab) / 5.6; if (u * u + v * v > 1) return null;
      const flequillo = cab - 2.4 + 0.9 * Math.sin((x - hx) * 1.3), dentro = lado ? y < flequillo || x < hx - 1.6 - Math.max(0, y - cab) * 0.5 : y < flequillo || Math.abs(x - hx) > 3.7;
      return dentro ? 0.52 - 0.22 * u - 0.18 * v + 0.08 * Math.sin(x * 2.4 + y) : null;
    });
    else l.zona(hx - 5, cab - 1, hx + 5, cab + 3, a.pelo, (x, y) => (((x - hx) / 4.8) ** 2 + ((y - cab) / 5.3) ** 2 <= 1 && (lado ? x < hx - 2.6 : Math.abs(x - hx) > 3.6) ? 0.6 : null));
    const X = Math.round(hx * K), Y = Math.round(cab * K), ojo = (ex: number) => { l.px(X + ex, Y - 1, c('hueso', 7)); l.px(X + ex + 1, Y - 1, 1); l.px(X + ex, Y, c('hueso', 6)); l.px(X + ex + 1, Y, 1); l.px(X + ex, Y - 3, c(a.calvo ? a.pelo : a.pelo, 1)); l.px(X + ex + 1, Y - 3, c(a.pelo, 1)); };
    if (lado) { ojo(4); l.px(X + 8, Y + 3, c(piel, 2)); if (p.boca) { l.px(X + 5, Y + 5, c('carmin', 0)); l.px(X + 6, Y + 5, c('carmin', 0)); l.px(X + 5, Y + 6, c('carmin', 2)); l.px(X + 6, Y + 6, c('carmin', 2)); l.px(X + 7, Y + 5, c('carmin', 0)); } else { l.px(X + 5, Y + 5, c('carmin', 1)); l.px(X + 6, Y + 5, c('carmin', 1)); l.px(X + 7, Y + 5, c('carmin', 1)); } }
    else {
      ojo(-4); ojo(3); l.px(X, Y + 2, c(piel, 2)); l.px(X - 1, Y + 3, c(piel, 2)); l.px(X, Y + 3, c(piel, 2));
      if (p.boca) { for (let i = -2; i <= 1; i++) { l.px(X + i, Y + 5, c('carmin', 0)); l.px(X + i, Y + 6, c('carmin', 0)); } l.px(X - 1, Y + 7, c('carmin', 3)); l.px(X, Y + 7, c('carmin', 3)); }
      else { for (let i = -2; i <= 1; i++) l.px(X + i, Y + 6, c('carmin', 1)); l.px(X - 3, Y + 5, c('carmin', 1)); l.px(X + 2, Y + 5, c('carmin', 1)); }
    }
    if (a.barba) {
      l.zona(hx - 4.6, cab + 1, hx + 4.6, cab + 9, a.barba, (x, y) => { const m = 4.4 - Math.max(0, y - cab - 3) * 0.7, u = (x - hx) / Math.max(0.3, m); if (Math.abs(u) > 1) return null; const boca = !lado && y < cab + 4 && Math.abs(x - hx) < 2.6, bocaL = lado && y < cab + 3.6 && x > hx + 1; return boca || bocaL ? null : 0.78 - 0.2 * u - 0.06 * (y - cab) + 0.06 * Math.sin(x * 3); });
      if (p.boca) { for (let i = -1; i <= 1; i++) l.px(X + i + (lado ? 5 : 0), Y + 7, c('carmin', 0)); }
    }
  }
  if (a.sombrero) {
    l.zona(hx - 7, cab - 5.6, hx + 7, cab - 3, a.sombrero, (x, y) => (((x - hx) / 6.6) ** 2 + ((y - cab + 4.2) / 1.3) ** 2 <= 1 ? 0.42 - 0.12 * ((x - hx) / 6.6) : null));
    l.zona(hx - 5, cab - 10, hx + 5, cab - 4, a.sombrero, (x, y) => { const m = 4.2 - Math.max(0, cab - 7.4 - y) * 0.9; return Math.abs(x - hx) <= m ? 0.62 - 0.2 * ((x - hx) / 4.2) - 0.05 * (y - cab + 10) : null; });
    l.zona(hx - 4.2, cab - 5.6, hx + 4.2, cab - 5, 'cuero', () => 0.3);
  }
  l.contorno(c('sombra', 0));
  dest.pegar(l, ox, oy);
}
export const ASPECTOS: Record<string, Aspecto> = {
  elio: { pelo: 'cuero', camisa: 'hierba', pantalon: 'tierra', bolsa: true },
  orsolo: { pelo: 'hueso', barba: 'hueso', camisa: 'vino', pantalon: 'pizarra', calvo: true, alto: 38 },
  ramona: { pelo: 'teja', camisa: 'carmin', pantalon: 'vino', falda: true, delantal: 'papel', ancho: 5 },
  parroquiano: { pelo: 'calido', camisa: 'oliva', pantalon: 'cuero', sombrero: 'tierra', barba: 'calido' },
  molinero: { pelo: 'arena', camisa: 'hueso', pantalon: 'calido', delantal: 'hueso', ancho: 5, sombrero: 'hueso' },
  alcalde: { pelo: 'pizarra', camisa: 'tela', pantalon: 'noche', ancho: 5, sombrero: 'noche', alto: 38 },
  fulgencio: { pelo: 'oro', camisa: 'metal', pantalon: 'metal', zapato: 'metal', ancho: 5, alto: 44 },
  escudero: { pelo: 'arena', camisa: 'tela', pantalon: 'cuero', alto: 36 },
  vera: { pelo: 'teja', camisa: 'cuero', pantalon: 'noche', bolsa: true, alto: 41 },
  posadero: { pelo: 'pizarra', camisa: 'papel', pantalon: 'vino', delantal: 'oliva', ancho: 6, calvo: true, barba: 'pizarra' },
  cochero: { pelo: 'sombra', camisa: 'noche', pantalon: 'pizarra', sombrero: 'sombra' },
  // Acto II
  aduanero: { pelo: 'pizarra', camisa: 'tela', pantalon: 'pizarra', sombrero: 'tela', barba: 'pizarra', ancho: 5, alto: 40 },
  picaro: { pelo: 'sombra', camisa: 'oliva', pantalon: 'sombra', sombrero: 'oliva', alto: 37 },
  vendedor: { pelo: 'teja', camisa: 'oro', pantalon: 'vino', delantal: 'cuero', barba: 'teja', ancho: 6 },
  agente: { pelo: 'sombra', camisa: 'pizarra', pantalon: 'sombra', sombrero: 'sombra', alto: 43 },
  aprendiz: { pelo: 'arena', camisa: 'magia', pantalon: 'magia', falda: true, sombrero: 'magia', alto: 36 },
  lonjista: { pelo: 'hueso', camisa: 'agua', pantalon: 'noche', calvo: true, barba: 'hueso', ancho: 5 },
  farero: { pelo: 'hueso', camisa: 'oro', pantalon: 'pizarra', sombrero: 'oro', barba: 'hueso', ancho: 5, alto: 39 },
  casera: { pelo: 'pizarra', camisa: 'vino', pantalon: 'vino', falda: true, delantal: 'hueso', ancho: 6, alto: 37 },
  funcionario: { pelo: 'pizarra', camisa: 'papel', pantalon: 'pizarra', calvo: true, alto: 38 },
  registrador: { pelo: 'hueso', camisa: 'oliva', pantalon: 'cuero', barba: 'hueso', calvo: true, alto: 35 },
  examinador: { pelo: 'sombra', camisa: 'carmin', pantalon: 'sombra', falda: true, sombrero: 'sombra', alto: 43 },
  colegiado: { pelo: 'oro', camisa: 'carmin', pantalon: 'hueso', zapato: 'oro', ancho: 6, alto: 44 },
  custodia: { pelo: 'hueso', camisa: 'noche', pantalon: 'noche', falda: true, alto: 42 },
  profeta: { pelo: 'hueso', barba: 'hueso', camisa: 'arena', pantalon: 'arena', falda: true, alto: 39 },
  benigno: { pelo: 'calido', camisa: 'hueso', pantalon: 'hueso', falda: true, calvo: true, ancho: 6, delantal: 'oro' },
  sacristan: { pelo: 'cuero', camisa: 'tierra', pantalon: 'tierra', falda: true, alto: 37, sombrero: 'tierra' },
  mercera: { pelo: 'hueso', camisa: 'tela', pantalon: 'carmin', falda: true, delantal: 'papel', alto: 36 },
  sisa: { pelo: 'pizarra', camisa: 'sombra', pantalon: 'sombra', falda: true, sombrero: 'vino', alto: 41 },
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
