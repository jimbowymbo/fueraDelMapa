// Genera todo el arte como archivos: índices de paleta en PNG de grises (valor = índice),
// paleta.json y manifiesto.json. El motor nunca dibuja arte: solo carga estos archivos.
// Si existe un archivo con el mismo nombre en arte-manual/, se usa ese y no se genera.
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Lienzo } from './arte/lienzo';
import { PALETA, CICLOS, UI, R } from './arte/paleta';
import { ESCENAS } from './arte/fondos';
import { generaFuente } from './arte/fuente';
import { persona, hojaElio, hojaPnj, ANIMS_ELIO, ASPECTOS, FW, FH } from './arte/personajes';
import { CRIATURAS, hojaCriatura } from './arte/criaturas';
import { ICONOS as ICONOS1, CURSORES, ESCENA, primerPlanoMapa } from './arte/objetos';
import { ICONOS2 } from './arte/iconos2';
const ICONOS = { ...ICONOS1, ...ICONOS2 };

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(raiz, 'public', 'arte'), manual = join(raiz, 'arte-manual');
mkdirSync(out, { recursive: true }); mkdirSync(join(raiz, 'docs'), { recursive: true });
const manifiesto: Record<string, any> = {};
function guarda(id: string, l: Lienzo, extra: Record<string, unknown> = {}) {
  const archivo = id + '.png';
  if (existsSync(join(manual, archivo))) copyFileSync(join(manual, archivo), join(out, archivo));
  else { const png = new PNG({ width: l.pw, height: l.ph, colorType: 0, inputColorType: 0, bitDepth: 8, inputHasAlpha: false }); png.data = Buffer.from(l.d); writeFileSync(join(out, archivo), PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false })); }
  manifiesto[id] = { archivo, w: l.pw, h: l.ph, ...extra };
}
const fondos: [string, Lienzo][] = [];
for (const [id, f] of Object.entries(ESCENAS)) {
  const e = f(); const huecos = e.fondo.d.reduce((n, v) => n + (v === 0 ? 1 : 0), 0); if (huecos) throw new Error(`fondo ${id}: ${huecos} píxeles sin pintar`); guarda('fondo_' + id, e.fondo); guarda('mascara_' + id, e.mascara); fondos.push([id, e.fondo]);
  for (const cp of e.capas) guarda(`capa_${id}_${cp.id}`, cp.lienzo, { x: cp.x, y: cp.y, base: cp.base });
}
const fu = generaFuente(); guarda('fuente', fu.lienzo, fu.json);
guarda('elio', hojaElio(), { fw: FW, fh: FH, anims: ANIMS_ELIO });
for (const id of Object.keys(ASPECTOS)) if (id !== 'elio') guarda('pnj_' + id, hojaPnj(id), { fw: FW, fh: FH, anims: { quieto: { fila: 0, col: 0, n: 1 }, hablar: { fila: 0, col: 0, n: 2 } } });
for (const [id, k] of Object.entries(CRIATURAS)) guarda('pnj_' + id, hojaCriatura(id), { fw: k.fw, fh: k.fh, anims: { quieto: { fila: 0, col: 0, n: 1 }, hablar: { fila: 0, col: 0, n: 2 } } });
const hoja = (d: Record<string, (l: Lienzo) => void>, borde: number) => { const ks = Object.keys(d), l = new Lienzo(16 * ks.length, 16); ks.forEach((k, i) => { const t = new Lienzo(16, 16); d[k](t); t.contorno(borde); l.pegar(t, i * 16, 0); }); return { l, indice: Object.fromEntries(ks.map((k, i) => [k, i])) }; };
const ic = hoja(ICONOS, R.sombra); guarda('iconos', ic.l, { fw: 16, fh: 16, indice: ic.indice });
const cu = hoja(CURSORES, UI.negro); guarda('cursores', cu.l, { fw: 16, fh: 16, indice: cu.indice });
for (const [id, [w, h, d]] of Object.entries(ESCENA)) { const l = new Lienzo(w, h); d(l); guarda(id, l); }
{ const l = new Lienzo(FW, FH); persona(l, 0, 0, { piel: 'piedra', pelo: 'piedra', camisa: 'piedra', pantalon: 'piedra', zapato: 'piedra', ancho: 5, alto: 44 }, { dir: 'abajo', brazo: true }); guarda('e_estatua', l); }
guarda('pp_mapa_vacio', primerPlanoMapa(false)); guarda('pp_mapa_nadaquever', primerPlanoMapa(true));
writeFileSync(join(out, 'manifiesto.json'), JSON.stringify(manifiesto, null, 1));
writeFileSync(join(out, 'paleta.json'), JSON.stringify({ colores: PALETA, ciclos: CICLOS, ui: UI, rampas: R }));

// Hoja de contactos en color, para revisar el arte sin arrancar el juego.
function rgb(l: Lienzo, escala = 1, fondo = [40, 40, 48]) {
  const png = new PNG({ width: l.pw * escala, height: l.ph * escala });
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) { const i = l.d[Math.floor(y / escala) * l.pw + Math.floor(x / escala)], p = i ? PALETA[i] : fondo, o = (y * png.width + x) * 4; png.data[o] = p[0]; png.data[o + 1] = p[1]; png.data[o + 2] = p[2]; png.data[o + 3] = 255; }
  return png;
}
const cols = 2, filas = Math.ceil(fondos.length / cols), hc = new Lienzo(cols * 324 + 4, filas * 204 + 4 + 110, 1);
fondos.forEach(([, f], i) => hc.pegar(f, 4 + (i % cols) * 324, 4 + Math.floor(i / cols) * 204));
const y0 = filas * 204 + 6; hc.rect(0, y0 - 2, hc.w, 112, R.piedra + 2);
hc.pegar(hojaElio(), 4, y0 - 2 - 0); let px = 104; for (const id of Object.keys(ASPECTOS)) if (id !== 'elio') { hc.pegar(hojaPnj(id), px, y0); px += 52; }
hc.pegar(ic.l, 104, y0 + 52); hc.pegar(cu.l, 104, y0 + 72); hc.pegar(fu.lienzo, 420, y0);
writeFileSync(join(raiz, 'docs', 'hoja-contactos.png'), PNG.sync.write(rgb(hc, 1)));
console.log('arte generado:', Object.keys(manifiesto).length, 'archivos');
