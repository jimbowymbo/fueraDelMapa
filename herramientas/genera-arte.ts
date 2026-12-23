// Genera todo el arte como archivos: índices de paleta en PNG de grises (valor = índice),
// paleta.json y manifiesto.json. El motor nunca dibuja arte: solo carga estos archivos.
// Si existe un archivo con el mismo nombre en arte-manual/, se usa ese y no se genera.
import { PNG } from 'pngjs';
import { mkdirSync, writeFileSync, existsSync, copyFileSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Lienzo } from './arte/lienzo';
import { PALETA, UI, R } from './arte/paleta';
import { ESCENAS } from './arte/fondos';
import { generaFuente } from './arte/fuente';
import { persona, hojaElio, hojaPnj, ANIMS_ELIO, ASPECTOS, FW, FH } from './arte/personajes';
import { CRIATURAS, hojaCriatura } from './arte/criaturas';
import { ICONOS as ICONOS1, CURSORES, ESCENA, primerPlanoMapa, primerPlanoCielo } from './arte/objetos';
import { ICONOS2 } from './arte/iconos2';
const ICONOS: Record<string, (l: Lienzo) => void> = { ...ICONOS1, ...ICONOS2 };

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(raiz, 'public', 'arte'), manual = join(raiz, 'arte-manual');
mkdirSync(out, { recursive: true }); mkdirSync(join(raiz, 'docs'), { recursive: true });
const manifiesto: Record<string, any> = {};
// El arte se junta primero y se escribe al final, cuando ya se conoce el reparto de la paleta:
//   1..159   colores del fondo, propios de cada pantalla (van en el manifiesto, campo «pal»)
//   160..207 bloque fijo: iconos, cursores, botones, menú, letra y lo dibujado por código
//   208..247 bloque dinámico: el motor lo rellena en cada pantalla con los colores, ya iluminados, de los personajes y objetos presentes
//            (cada hoja pintada de personaje u objeto trae su propia paleta en el manifiesto, campo «pal», como los fondos)
//   248..255 interfaz. Los ciclos de color (224..247) ya no se usan: ninguna pantalla pintada los tenía.
// Un fondo pintado se entrega en arte-manual/ como fondo_<id>.png (índices 1..159) y fondo_<id>.pal.json (sus colores).
const BG_N = 159, FIJO0 = 160, FIJO_N = 48, DIN0 = FIJO0 + FIJO_N, DIN_N = 248 - DIN0;
/** Hojas pintadas con paleta propia (personajes y objetos de escena); el resto de lo pintado va al bloque fijo. */
const propia = (id: string) => id === 'elio' || id.startsWith('elio_') || id.startsWith('pnj_') || id.startsWith('e_');
const PAL0 = PALETA.map((c) => [...c]);
const pend: { id: string; l: Lienzo; extra: Record<string, unknown> }[] = [];
function guarda(id: string, l: Lienzo, extra: Record<string, unknown> = {}) { pend.push({ id, l, extra }); }
/** Agrupa los índices usados en «n» colores (método de Ward) y devuelve los colores y la tabla índice antiguo -> posición. */
function reduce(cuenta: Float64Array, n: number, extra: { c: number[]; w: number }[] = [], raiz = false) {
  const pw = (w: number) => (raiz ? Math.sqrt(w) : w); // con raíz, lo que ocupa poco (un verde en un icono) no se lo come lo que ocupa mucho
  let g = [...cuenta.keys()].filter((i) => i > 0 && i < 224 && cuenta[i] > 0).map((i) => ({ c: PAL0[i].map(Number), w: pw(cuenta[i]), ids: [i] }));
  extra.forEach((e, k) => g.push({ c: e.c, w: pw(e.w), ids: [256 + k] }));
  while (g.length > n) {
    let mejor = Infinity, A = 0, B = 1;
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const d = (g[i].c[0] - g[j].c[0]) ** 2 + (g[i].c[1] - g[j].c[1]) ** 2 + (g[i].c[2] - g[j].c[2]) ** 2, k = (g[i].w * g[j].w) / (g[i].w + g[j].w) * d; if (k < mejor) { mejor = k; A = i; B = j; } }
    const a = g[A], b = g[B], w = a.w + b.w; g[A] = { c: a.c.map((v, k) => (v * a.w + b.c[k] * b.w) / w), w, ids: [...a.ids, ...b.ids] }; g.splice(B, 1);
  }
  const tabla = new Map<number, number>(); g.forEach((x, k) => x.ids.forEach((i) => tabla.set(i, k)));
  return { colores: g.map((x) => x.c.map(Math.round)), tabla };
}
// El motor trabaja a 1280x800 (factor 4) y la biblioteca de dibujo a 640x400: lo dibujado por código se duplica al escribirlo.
const E = 2;
const amplia = (d: Uint8Array, w: number, h: number) => { const o = new Uint8Array(w * E * h * E); for (let y = 0; y < h * E; y++) for (let x = 0; x < w * E; x++) o[y * w * E + x] = d[Math.floor(y / E) * w + Math.floor(x / E)]; return o; };
const remapa = (d: Uint8Array, tabla: Map<number, number>, base: number) => d.map((v) => (v > 0 && v < 224 ? base + tabla.get(v)! : v));
/** Personajes pintados: arte-manual/rgba/<id>.png (RGBA, tamaño real) y <id>.json (fw, fh, anims). Sustituyen al dibujado por código. */
const pintados = new Map<string, { w: number; h: number; rgba: Buffer; meta: Record<string, unknown> }>();
if (existsSync(join(manual, 'rgba'))) for (const f of readdirSync(join(manual, 'rgba'))) if (f.endsWith('.png')) { const p = PNG.sync.read(readFileSync(join(manual, 'rgba', f))), id = f.slice(0, -4); pintados.set(id, { w: p.width, h: p.height, rgba: p.data, meta: JSON.parse(readFileSync(join(manual, 'rgba', id + '.json'), 'utf8')) }); }
/** Versiones reducidas de una hoja de personaje pintado (como mipmaps, pero cuantizadas a la paleta fija):
 *  cada fotograma se reduce por promedio de área con alfa premultiplicado, se le da un toque de nitidez y se lleva al color fijo más cercano.
 *  El motor elige en cada momento el nivel más pequeño que no queda por debajo del tamaño en pantalla: al alejarse Elio no pierde píxeles al azar. */
// el promedio se hace en luz lineal: en sRGB los contornos oscuros ensucian y oscurecen la figura reducida
const LIN = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SRGB = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055);
const NIVELES = [0.8, 0.64, 0.5, 0.4, 0.32, 0.25];
function reduceArea(src: Float32Array, sw: number, sh: number, dw: number, dh: number) {
  const tmp = new Float32Array(dw * sh * 4), dst = new Float32Array(dw * dh * 4);
  const pasada = (ent: Float32Array, n: number, m: number, paso: (i: number, j: number) => number, pasoD: (i: number, j: number) => number, sal: Float32Array, dn: number) => {
    const r = n / dn;
    for (let j = 0; j < m; j++) for (let i = 0; i < dn; i++) {
      const a = i * r, b = (i + 1) * r; let acc0 = 0, acc1 = 0, acc2 = 0, acc3 = 0;
      for (let k = Math.floor(a); k < Math.ceil(b); k++) { const w = Math.min(b, k + 1) - Math.max(a, k); const o = paso(k, j) * 4; acc0 += ent[o] * w; acc1 += ent[o + 1] * w; acc2 += ent[o + 2] * w; acc3 += ent[o + 3] * w; }
      const o = pasoD(i, j) * 4; sal[o] = acc0 / r; sal[o + 1] = acc1 / r; sal[o + 2] = acc2 / r; sal[o + 3] = acc3 / r;
    }
  };
  pasada(src, sw, sh, (k, j) => j * sw + k, (i, j) => j * dw + i, tmp, dw);
  pasada(tmp, sh, dw, (k, j) => k * dw + j, (i, j) => i * dw + j, dst, dh);
  return dst;
}
function niveles(id: string, s: { w: number; h: number; rgba: Buffer; meta: Record<string, unknown> }, colores: number[][], indice: (r: number, g: number, b: number) => number, base: number) {
  const fw = (s.meta.fw as number) * 4, fh = (s.meta.fh as number) * 4, cols = Math.round(s.w / fw), filas = Math.round(s.h / fh), cache = new Map<number, number>();
  const cercano = (r: number, g: number, b: number) => { const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2); let j = cache.get(k); if (j === undefined) { let mejor = 1e9; j = 0; colores.forEach((c, n) => { const dr = c[0] - r, dg = c[1] - g, db = c[2] - b, d = 2 * dr * dr + 4 * dg * dg + 3 * db * db; if (d < mejor) { mejor = d; j = n; } }); cache.set(k, j); } return j; };
  const lista: [number, string][] = [];
  NIVELES.forEach((L, n) => {
    const fwL = Math.round(fw * L), fhL = Math.round(fh * L), W = fwL * cols, H = fhL * filas, d = new Uint8Array(W * H);
    const fr = new Float32Array(fw * fh * 4);
    for (let fy = 0; fy < filas; fy++) for (let fx = 0; fx < cols; fx++) {
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const o = ((fy * fh + y) * s.w + fx * fw + x) * 4, a = s.rgba[o + 3] / 255, q = (y * fw + x) * 4; fr[q] = LIN[s.rgba[o]] * a; fr[q + 1] = LIN[s.rgba[o + 1]] * a; fr[q + 2] = LIN[s.rgba[o + 2]] * a; fr[q + 3] = a; }
      const p = reduceArea(fr, fw, fh, fwL, fhL);
      for (let y = 0; y < fhL; y++) for (let x = 0; x < fwL; x++) {
        const q = (y * fwL + x) * 4, a = p[q + 3]; if (a < 0.5) continue;
        // nitidez suave: resta un poco de la media de los vecinos (sin salir del personaje)
        let sr = 0, sg = 0, sb = 0, nv = 0;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= fwL || yy >= fhL) continue; const v = (yy * fwL + xx) * 4, av = p[v + 3]; if (av < 0.5) continue; sr += SRGB(p[v] / av); sg += SRGB(p[v + 1] / av); sb += SRGB(p[v + 2] / av); nv++; }
        let r = SRGB(p[q] / a), g = SRGB(p[q + 1] / a), b = SRGB(p[q + 2] / a); const S = 0.35 * (L < 0.6 ? 1 : 0.6);
        if (nv) { r += S * (r - sr / nv); g += S * (g - sg / nv); b += S * (b - sb / nv); }
        const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
        // se queda con el color original (de los píxeles que cubre) más parecido al promedio: conserva los tonos y no inventa grises
        let mejor = -1, dm = 1e12; const x0 = Math.floor(x * fw / fwL), x1 = Math.ceil((x + 1) * fw / fwL), y0 = Math.floor(y * fh / fhL), y1 = Math.ceil((y + 1) * fh / fhL);
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const o = ((fy * fh + yy) * s.w + fx * fw + xx) * 4; if (s.rgba[o + 3] <= 127) continue; const dr = s.rgba[o] - r, dg = s.rgba[o + 1] - g, db = s.rgba[o + 2] - b, dd = 2 * dr * dr + 4 * dg * dg + 3 * db * db; if (dd < dm) { dm = dd; mejor = o; } }
        d[(fy * fhL + y) * W + fx * fwL + x] = base + (mejor >= 0 ? indice(s.rgba[mejor], s.rgba[mejor + 1], s.rgba[mejor + 2]) : cercano(cl(r), cl(g), cl(b)));
      }
    }
    const sub = id + '~' + (n + 1), png = new PNG({ width: W, height: H, colorType: 0, inputColorType: 0, bitDepth: 8, inputHasAlpha: false }); png.data = Buffer.from(d);
    writeFileSync(join(out, sub + '.png'), PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false }));
    manifiesto[sub] = { archivo: sub + '.png', w: W, h: H, nivelDe: id }; lista.push([L, sub]);
  });
  return lista;
}

function escribe() {
  const esFondo = (id: string) => id.startsWith('fondo_'), esMascara = (id: string) => id.startsWith('mascara_'), hayManual = (id: string) => existsSync(join(manual, id + '.png'));
  const cuenta = new Float64Array(256);
  // primeros planos de fondos pintados: se vacían al escribirlos, así que no cuentan para el bloque fijo
  const tapada = (id: string) => id.startsWith('capa_') && pend.some((f) => esFondo(f.id) && hayManual(f.id) && id.startsWith('capa_' + f.id.slice(6) + '_'));
  for (const p of pend) if (!esFondo(p.id) && !esMascara(p.id) && !hayManual(p.id) && !pintados.has(p.id) && !tapada(p.id)) { const w = /^pnj_[a-z]+$/.test(p.id) ? 1e-4 : 1; for (const v of p.l.d) cuenta[v] += w; } // los PNJ dibujados por código ya no salen en el juego
  // los colores de los personajes pintados entran en el mismo reparto, como entradas extra (índices 256 en adelante)
  const extra: { c: number[]; w: number }[] = [], idx = new Map<number, number>();
  for (const [id, s] of pintados) if (!propia(id)) for (let i = 0; i < s.rgba.length; i += 4) if (s.rgba[i + 3] > 127) { const k = (s.rgba[i] << 16) | (s.rgba[i + 1] << 8) | s.rgba[i + 2]; let j = idx.get(k); if (j === undefined) { j = extra.length; idx.set(k, j); extra.push({ c: [s.rgba[i], s.rgba[i + 1], s.rgba[i + 2]], w: 0 }); } extra[j].w += 4; }
  const fijo = reduce(cuenta, FIJO_N, extra, true);
  for (let i = 1; i < 248; i++) PALETA[i] = [0, 0, 0]; fijo.colores.forEach((c, k) => { PALETA[FIJO0 + k] = c as [number, number, number]; });
  for (const [id, s] of pintados) {
    const d = new Uint8Array(s.w * s.h); let pal: number[][] | undefined, indice: (r: number, g: number, b: number) => number, base = FIJO0;
    if (propia(id)) { // paleta propia: índices 1..n
      const loc = new Map<number, number>(); pal = [];
      for (let i = 0; i < d.length; i++) if (s.rgba[i * 4 + 3] > 127) { const k = (s.rgba[i * 4] << 16) | (s.rgba[i * 4 + 1] << 8) | s.rgba[i * 4 + 2]; if (!loc.has(k)) { loc.set(k, pal.length); pal.push([s.rgba[i * 4], s.rgba[i * 4 + 1], s.rgba[i * 4 + 2]]); } }
      if (pal.length > 255) throw new Error(`${id}: ${pal.length} colores; pasa antes herramientas/paleta-pintados.py`);
      indice = (r, g, b) => loc.get((r << 16) | (g << 8) | b)!; base = 1;
    } else indice = (r, g, b) => fijo.tabla.get(256 + idx.get((r << 16) | (g << 8) | b)!)!;
    for (let i = 0; i < d.length; i++) if (s.rgba[i * 4 + 3] > 127) d[i] = base + indice(s.rgba[i * 4], s.rgba[i * 4 + 1], s.rgba[i * 4 + 2]);
    const png = new PNG({ width: s.w, height: s.h, colorType: 0, inputColorType: 0, bitDepth: 8, inputHasAlpha: false }); png.data = Buffer.from(d); writeFileSync(join(out, id + '.png'), PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false }));
    manifiesto[id] = { archivo: id + '.png', w: s.w, h: s.h, ...s.meta, pintado: true, ...(pal ? { pal } : {}) };
    if (s.meta.fw && s.meta.anims) manifiesto[id].niveles = niveles(id, s, pal ?? (fijo.colores as number[][]), indice, base);
  }
  for (const p of pend) {
    if (pintados.has(p.id)) continue;
    const archivo = p.id + '.png'; let d = p.l.d; const extra = { ...p.extra };
    if (hayManual(p.id)) { copyFileSync(join(manual, archivo), join(out, archivo)); const pj = join(manual, p.id + '.pal.json'); if (existsSync(pj)) extra.pal = JSON.parse(readFileSync(pj, 'utf8')); }
    else {
      if (esFondo(p.id)) { const c = new Float64Array(256); for (const v of d) c[v]++; const r = reduce(c, BG_N); d = remapa(d, r.tabla, 1); extra.pal = r.colores; }
      else if (p.id.startsWith('capa_') && pend.some((f) => esFondo(f.id) && hayManual(f.id) && p.id.startsWith('capa_' + f.id.slice(6) + '_'))) d = new Uint8Array(d.length); // el fondo pintado ya trae ese primer plano
      else if (!esMascara(p.id)) d = remapa(d, fijo.tabla, FIJO0);
      const png = new PNG({ width: p.l.pw * E, height: p.l.ph * E, colorType: 0, inputColorType: 0, bitDepth: 8, inputHasAlpha: false }); png.data = Buffer.from(amplia(d, p.l.pw, p.l.ph)); writeFileSync(join(out, archivo), PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false }));
    }
    manifiesto[p.id] = { archivo, w: p.l.pw * E, h: p.l.ph * E, ...extra };
  }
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
// Arte provisional para lo que los datos piden y todavía no existe (se anota en el manifiesto con «provisional»).
const provisionales: string[] = [];
for (const f of readdirSync(manual).filter((n) => n.startsWith('capa_') && n.endsWith('.json'))) { const id = f.slice(0, -5), m = JSON.parse(readFileSync(join(manual, f), 'utf8')); const png = PNG.sync.read(readFileSync(join(manual, id + '.png'))); guarda(id, new Lienzo(Math.ceil(png.width / 4), Math.ceil(png.height / 4)), m); } // capas delanteras de muebles (herramientas/capas.py)
for (const f of ['heroico', 'rebelde', 'tercera', 'comico']) if (existsSync(join(manual, `fondo_final_${f}.png`))) guarda(`fondo_final_${f}`, new Lienzo(320, 200)); // ilustraciones de los finales
for (let i = 1; existsSync(join(manual, `fondo_acto${i}.png`)); i++) guarda(`fondo_acto${i}`, new Lienzo(320, 200)); // pantallas de acto (herramientas/actos.py)
for (let i = 1; existsSync(join(manual, `fondo_intro_${i}.png`)); i++) guarda(`fondo_intro_${i}`, new Lienzo(320, 200)); // intro cinemática (herramientas/intro: FLUX)
for (const f of readdirSync(manual).filter((n) => /^fondo_.*_en\.png$/.test(n))) guarda(f.slice(0, -4), new Lienzo(320, 200)); // fondos con los rótulos en inglés (herramientas/rotulos.py)
if (existsSync(join(manual, 'fondo_inicio.png'))) guarda('fondo_inicio', new Lienzo(320, 200)); // pantalla de título (ilustración con el logo ya compuesto)
if (existsSync(join(manual, 'titulo_ui.json'))) { const m = JSON.parse(readFileSync(join(manual, 'titulo_ui.json'), 'utf8')); guarda('titulo_ui', new Lienzo(m.w / 4, m.h / 4), { indice: m.indice, tinta: m.tinta, oro: m.oro }); } // menú del título (herramientas/titulo.py)
{ const dd = join(raiz, 'public', 'datos'), objetos = JSON.parse(readFileSync(join(dd, 'objetos.json'), 'utf8'));
  for (const o of Object.keys(objetos)) if (!ICONOS[o]) { ICONOS[o] = Object.values(ICONOS2)[0]; provisionales.push('icono ' + o); }
  const hay = new Set(pend.map((p) => p.id)), genericos = Object.keys(ASPECTOS).filter((a) => a !== 'elio');
  for (const f of readdirSync(join(dd, 'pantallas'))) {
    const p = JSON.parse(readFileSync(join(dd, 'pantallas', f), 'utf8'));
    if (p.fondo && !hay.has(p.fondo) && !existsSync(join(manual, p.fondo + '.png'))) { const l = new Lienzo(320, 200); for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) l.set(x, y, y < 110 ? R.cielo + Math.min(7, Math.floor(y / 16)) : R.tierra + 2 + ((x + y) % 2)); guarda(p.fondo, l, { provisional: true }); hay.add(p.fondo); provisionales.push(p.fondo); }
    else if (p.fondo && !hay.has(p.fondo)) { guarda(p.fondo, new Lienzo(640, 400), {}); hay.add(p.fondo); }
    if (p.mascara && !hay.has(p.mascara)) { const l = new Lienzo(320, 200); l.rect(0, 112, 320, 88, 1); guarda(p.mascara, l, { provisional: true }); hay.add(p.mascara); provisionales.push(p.mascara); }
    for (const a of p.actores ?? []) if (a.arte && !hay.has(a.arte)) { guarda(a.arte, hojaPnj(genericos[provisionales.length % genericos.length]), { fw: FW, fh: FH, provisional: true, anims: { quieto: { fila: 0, col: 0, n: 1 }, hablar: { fila: 0, col: 0, n: 2 } } }); hay.add(a.arte); provisionales.push(a.arte); }
  } }
const ic = hoja(ICONOS, R.sombra); guarda('iconos', ic.l, { fw: 16, fh: 16, indice: ic.indice });
const cu = hoja(CURSORES, UI.negro); guarda('cursores', cu.l, { fw: 16, fh: 16, indice: cu.indice });
for (const [id, [w, h, d]] of Object.entries(ESCENA)) { const l = new Lienzo(w, h); d(l); guarda(id, l); }
{ const l = new Lienzo(FW, FH); persona(l, 0, 0, { piel: 'piedra', pelo: 'piedra', camisa: 'piedra', pantalon: 'piedra', zapato: 'piedra', ancho: 5, alto: 44 }, { dir: 'abajo', brazo: true }); guarda('e_estatua', l); }
guarda('pp_mapa_vacio', primerPlanoMapa(false)); guarda('pp_mapa_nadaquever', primerPlanoMapa(true)); guarda('pp_cielo', primerPlanoCielo());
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
escribe();
writeFileSync(join(out, 'manifiesto.json'), JSON.stringify(manifiesto, null, 1));
writeFileSync(join(out, 'paleta.json'), JSON.stringify({ colores: PALETA, ciclos: {}, ui: UI, rampas: R, dinamico: [DIN0, DIN_N] }));

console.log('arte generado:', Object.keys(manifiesto).length, 'archivos;', provisionales.length, 'provisionales');
