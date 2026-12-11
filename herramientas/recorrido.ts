// Recorrido de revisión: un Chrome sin ventana juega la partida entera con la solución (public/datos/solucion.json)
// por la misma vía que los clics, captura cada paso y cada pantalla, y apunta lo que se puede medir:
// rutas que salen del suelo o atraviesan personajes, puntos a los que no se llega, entradas fuera del suelo,
// textos que tapan caras, tamaños raros, objetos que siguen dibujados tras cogerlos y flechas que no apuntan a su borde.
// Escribe <salida>/index.html (informe con capturas y sospechosos marcados) e informe.json.
// Uso: npm run build && npx tsx herramientas/recorrido.ts <salida> [desde] [hasta]
import { preview } from 'vite';
import { chromium, type Page } from 'playwright-core';
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { PNG } from 'pngjs';

const SAL = process.argv[2] ?? '/home/user/revision', DESDE = +(process.argv[3] ?? 0), HASTA = process.argv[4] ? +process.argv[4] : Infinity;
rmSync(SAL, { recursive: true, force: true }); mkdirSync(SAL + '/img', { recursive: true });
const W = 640, H = 400, Z = W / 320; // capturas a la mitad de 1280×800: 2 píxeles por píxel lógico
const sol = JSON.parse(readFileSync('public/datos/solucion.json', 'utf8')) as any[];
const es = JSON.parse(readFileSync('public/datos/textos/es.json', 'utf8')) as Record<string, string>;
const pant = (id: string) => JSON.parse(readFileSync(`public/datos/pantallas/${id}.json`, 'utf8'));

type Marca = [number, number, number, number]; // rect lógico para resaltar en la captura
interface Sosp { tipo: string; grave: boolean; paso: number; pantalla: string; texto: string; img: string; marcas: Marca[] }
const sosp: Sosp[] = [], pasos: { i: number; accion: string; pantalla: string; img: string; inv: string[] }[] = [], pantallas: Record<string, { paso: number; img: string; foto: any }> = {};
const visto = new Set<string>(); // para no repetir el mismo sospechoso en la misma pantalla
const anota = (s: Sosp, clave: string) => { if (visto.has(clave)) return; visto.add(clave); sosp.push(s); };

const servidor = await preview({ preview: { port: 4181, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pag: Page = await nav.newPage({ viewport: { width: W, height: H } });
const errores: string[] = []; pag.on('pageerror', (e) => errores.push(String(e)));
let paso = 0, nImg = 0, dichoEnPaso = -1, pantallaActual = '';
const foto = async (nombre: string, clip?: { x: number; y: number; width: number; height: number }) => { await pag.waitForTimeout(60); const f = `img/${nombre}.jpg`; await pag.screenshot({ path: `${SAL}/${f}`, type: 'jpeg', quality: 72, clip }); return f; };
const recorte = async (r: number[]) => { const clip = { x: Math.max(0, r[0] * Z), y: Math.max(0, r[1] * Z), width: Math.max(2, Math.min(W - r[0] * Z, r[2] * Z)), height: Math.max(2, Math.min(H - r[1] * Z, r[3] * Z)) }; return PNG.sync.read(await pag.screenshot({ clip, type: 'png' })); };
const difMedia = (a: PNG, b: PNG) => { let s = 0; for (let i = 0; i < a.data.length; i += 4) s += Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]); return s / (a.data.length / 4) / 3; };

/** Altura en píxeles lógicos de Elio en cada pantalla (para comparar tamaños entre pantallas). */
const alturas: { pantalla: string; elio: number; y: number }[] = [];
function revisaPantalla(f: any, img: string) {
  const elio = f.act.find((a: any) => a.id === 'elio'); if (!elio) return;
  const hE = elio.caja[3] - elio.caja[1]; alturas.push({ pantalla: f.pantalla, elio: hE, y: elio.y });
  if (!elio.pisa) anota({ tipo: 'Elio aparece fuera del suelo', grave: true, paso, pantalla: f.pantalla, texto: `Entra en (${Math.round(elio.x)}, ${Math.round(elio.y)}), que no es suelo pisable: puede verse flotando o encima de un mueble.`, img, marcas: [elio.caja.map(Math.round).map((v: number, i: number) => (i < 2 ? v : v - elio.caja[i - 2])) as Marca] }, 'entra-' + f.pantalla + Math.round(elio.x));
  const e0 = f.escala, esc = (y: number) => { const P: number[][] = [[e0.y0, e0.e0], ...(e0.tramos ?? []), [e0.y1, e0.e1]]; if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (y - P[i - 1][0]) / Math.max(1e-6, P[i][0] - P[i - 1][0]); return P[P.length - 1][1]; };
  for (const a of f.act) {
    if (a.id === 'elio') continue;
    const h = a.caja[3] - a.caja[1], hEaqui = hE * esc(a.y) / esc(elio.y), r = h / hEaqui;
    if (r < 0.7 || r > 1.45) anota({ tipo: 'Tamaño raro', grave: false, paso, pantalla: f.pantalla, texto: `${a.id} mide ${Math.round(h)} px y Elio en su sitio mediría ${Math.round(hEaqui)} (×${r.toFixed(2)}). Mirar si cuadra con lo que es.`, img, marcas: [[a.caja[0], a.caja[1], a.caja[2] - a.caja[0], h]] }, 'tam-' + f.pantalla + a.id);
    if (!a.pisa) anota({ tipo: 'Personaje fuera del suelo', grave: false, paso, pantalla: f.pantalla, texto: `${a.id} tiene los pies en (${Math.round(a.x)}, ${Math.round(a.y)}), fuera del suelo pisable (si está sentado o detrás de un mostrador puede estar bien).`, img, marcas: [[a.caja[0], a.caja[1], a.caja[2] - a.caja[0], h]] }, 'pnjsuelo-' + f.pantalla + a.id);
  }
  for (const p of f.puntos) {
    if (!p.pisa) anota({ tipo: 'Punto de destino fuera del suelo', grave: false, paso, pantalla: f.pantalla, texto: `Para «${p.id}» Elio va a (${p.ir.join(', ')}), fuera del suelo: acabará en el punto pisable más cercano.`, img, marcas: [p.rect] }, 'ir-' + f.pantalla + p.id);
    if (p.flecha) {
      const [x, y, w, h] = p.rect, cx = x + w / 2, cy = y + h / 2, f2 = p.flecha;
      const mal = (f2 === 'salir_izq' && cx > 200) || (f2 === 'salir' && cx < 120) || (f2 === 'salir_abajo' && cy < 110);
      if (mal) anota({ tipo: 'Flecha dudosa', grave: false, paso, pantalla: f.pantalla, texto: `La salida «${p.id}» apunta ${({ salir_izq: 'a la izquierda', salir: 'a la derecha', salir_abajo: 'hacia abajo', salir_arriba: 'hacia el fondo' } as Record<string, string>)[f2]} pero está en (${Math.round(cx)}, ${Math.round(cy)}).`, img, marcas: [p.rect] }, 'fl-' + f.pantalla + p.id);
    }
  }
}

await pag.exposeFunction('__sonda', async (tipo: string, d: any) => {
  if (tipo === 'ruta') {
    if (d.vacia && Math.hypot(d.desde[0] - d.destino[0], d.desde[1] - d.destino[1]) > 6) anota({ tipo: 'Sin camino', grave: true, paso, pantalla: pantallaActual, texto: `No hay camino de (${d.desde.map(Math.round)}) a (${d.destino.map(Math.round)}).`, img: '', marcas: [[d.destino[0] - 3, d.destino[1] - 3, 6, 6]] }, 'vacia-' + paso);
    if (d.fuera.length) anota({ tipo: 'Ruta fuera del suelo', grave: true, paso, pantalla: pantallaActual, texto: `Al andar de (${d.desde.map(Math.round)}) a (${d.destino.map(Math.round)}) pisa fuera del suelo en ${d.fuera.slice(0, 4).map((q: number[]) => `(${q})`).join(' ')}: atraviesa un mueble o una pared.`, img: '', marcas: d.fuera.slice(0, 6).map((q: number[]) => [q[0] - 3, q[1] - 3, 6, 6]) }, 'fuera-' + pantallaActual + d.fuera[0]);
    for (const c of d.choques) anota({ tipo: 'Atraviesa a un personaje', grave: true, paso, pantalla: pantallaActual, texto: `Al andar de (${d.desde.map(Math.round)}) a (${d.destino.map(Math.round)}) pasa por encima de ${c.id} en (${c.x}, ${c.y}).`, img: '', marcas: [[c.x - 6, c.y - 4, 12, 8]] }, 'choque-' + pantallaActual + c.id + d.destino);
    return;
  }
  if (tipo === 'no_llega') { anota({ tipo: 'No llega al punto', grave: true, paso, pantalla: pantallaActual, texto: `Elio no puede llegar a «${d.punto}» (${d.ir}): el clic no hace nada.`, img: '', marcas: [] }, 'nollega-' + pantallaActual + d.punto); return; }
  if (tipo === 'pantalla') {
    pantallaActual = d.pantalla;
    if (!pantallas[d.pantalla]) { const img = await foto(`pant-${d.pantalla}`); pantallas[d.pantalla] = { paso, img, foto: d }; revisaPantalla(d, img); }
    else revisaPantalla(d, pantallas[d.pantalla].img);
    return;
  }
  if (tipo === 'decir') {
    const primera = dichoEnPaso !== paso; dichoEnPaso = paso;
    let img = '';
    if (primera || d.tapa) img = await foto(`d-${String(paso).padStart(3, '0')}-${nImg++}`);
    if (d.tapa) { const tapadas = d.caras.filter((c: any) => { const [x, y, w, h] = d.caja, k = c.caja; return x < k[2] && x + w > k[0] && y < k[1] + (k[3] - k[1]) * 0.3 && y + h > k[1] - 2; }); anota({ tipo: 'Texto sobre una cara', grave: true, paso, pantalla: pantallaActual, texto: `«${d.texto.slice(0, 60)}…» (${d.quien}) tapa a ${tapadas.map((c: any) => c.id).join(', ') || 'alguien'}: no cabe en ningún sitio libre.`, img, marcas: [d.caja, ...tapadas.map((c: any) => [c.caja[0], c.caja[1], c.caja[2] - c.caja[0], (c.caja[3] - c.caja[1]) * 0.3])] }, 'tapa-' + paso + d.clave); }
    return;
  }
});

try {
  await pag.goto('http://localhost:4181/'); await pag.waitForFunction('window.__fdm', null, { timeout: 60000 });
  await pag.evaluate(`window.__fdm.sonda = (t, d) => window.__sonda(t, JSON.parse(JSON.stringify(d))); window.__fdm.rapido = true`);
  await pag.mouse.move(W - 1, H - 1);
  if (DESDE > 0) { await pag.evaluate(`window.__fdm.saltaA(${DESDE})`); paso = DESDE; }
  else { await pag.evaluate('window.__fdm.nueva()'); await pag.waitForFunction('!window.__fdm.ocupado'); }
  { const f = await pag.evaluate('window.__fdm.foto()') as any; pantallaActual = f.pantalla; const img = await foto(`pant-${f.pantalla}`); pantallas[f.pantalla] = { paso, img, foto: f }; revisaPantalla(f, img); }
  const actorEn = (id: string) => pag.evaluate(`window.__fdm.foto().act.some(a => a.id === ${JSON.stringify(id)})`) as Promise<boolean>;
  for (; paso < Math.min(sol.length, HASTA); paso++) {
    const a = sol[paso], antes = await pag.evaluate('[...window.__fdm.estado.inv]') as string[];
    // objeto de escena: recorte de su zona sin personajes, para ver si desaparece al cogerlo
    let zona: number[] | null = null, previo: PNG | null = null;
    if ((a.t === 'punto' || a.t === 'con')) {
      const id = a.t === 'punto' ? a.id : a.punto;
      if (!(await actorEn(id))) { zona = (await pag.evaluate(`(p => p && p.cursor === 'coger' ? p.rect : null)(window.__fdm.foto().puntos.find(p => p.id === ${JSON.stringify(id)}))`)) as number[] | null; /* solo lo que se coge a la vista */ if (zona) { await pag.evaluate('window.__fdm.sinActores = true'); await pag.waitForTimeout(80); previo = await recorte(zona); await pag.evaluate('window.__fdm.sinActores = false'); } }
    }
    const pantAntes = pantallaActual;
    try { await pag.evaluate((x) => (window as any).__fdm.accionAuto(x), a); }
    catch (e) { anota({ tipo: 'La solución se rompe', grave: true, paso, pantalla: pantallaActual, texto: String(e).slice(0, 200), img: await foto(`roto-${paso}`), marcas: [] }, 'roto' + paso); break; }
    const est = await pag.evaluate('({ inv: [...window.__fdm.estado.inv], p: window.__fdm.estado.pantalla })') as { inv: string[]; p: string };
    const nuevos = est.inv.filter((o) => !antes.includes(o));
    if (zona && previo && nuevos.length && est.p === pantAntes) {
      await pag.evaluate('window.__fdm.sinActores = true'); await pag.waitForTimeout(80); const despues = await recorte(zona); await pag.evaluate('window.__fdm.sinActores = false');
      const dm = difMedia(previo, despues);
      if (dm < 1.5) anota({ tipo: 'Objeto que sigue dibujado', grave: false, paso, pantalla: est.p, texto: `Tras coger ${nuevos.map((o) => es[`obj.${o}`] ?? o).join(', ')} la zona «${a.id ?? a.punto}» no cambia (diferencia ${dm.toFixed(2)}): si se ve el objeto, sigue ahí después de cogerlo. Si era uno de un montón, es normal.`, img: await foto(`obj-${paso}`), marcas: [zona as Marca] }, 'obj-' + paso);
    }
    const img = await foto(`paso-${String(paso).padStart(3, '0')}`);
    pasos.push({ i: paso, accion: JSON.stringify(a), pantalla: est.p, img, inv: est.inv });
    for (const s of sosp) if (!s.img && s.paso === paso) s.img = img;
    if (paso % 25 === 0) console.log(`paso ${paso}/${sol.length} · ${est.p} · ${sosp.length} sospechosos`);
  }
} finally { await nav.close(); await servidor.close(); }

// Tamaño de Elio frente a puertas y muebles de altura conocida (referencias del hilo de arte): Elio mide 1,7 m.
const refs: Record<string, { que: string; ybase: number; alto: number; m: number }[]> = (() => { try { return JSON.parse(readFileSync('/mnt/project-files/juego/flux/referencias.json', 'utf8')); } catch { return {}; } })();
const vistoAlto = new Set<string>();
for (const a of alturas) {
  if (vistoAlto.has(a.pantalla)) continue; const f = pantallas[a.pantalla]?.foto; if (!f) continue;
  const e0 = f.escala, esc = (y: number) => { const P: number[][] = [[e0.y0, e0.e0], ...(e0.tramos ?? []), [e0.y1, e0.e1]]; if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (y - P[i - 1][0]) / Math.max(1e-6, P[i][0] - P[i - 1][0]); return P[P.length - 1][1]; };
  const cerca = (refs[a.pantalla] ?? []).filter((r) => Math.abs(r.ybase - a.y) < 30); if (!cerca.length) continue; vistoAlto.add(a.pantalla);
  const esperado = cerca.map((r) => ((1.7 / r.m) * r.alto * esc(a.y)) / esc(r.ybase)), media = esperado.reduce((x, y) => x + y, 0) / esperado.length, r = a.elio / media;
  if (r < 0.78 || r > 1.6) anota({ tipo: 'Elio muy pequeño o muy grande', grave: r < 0.65, paso: pantallas[a.pantalla].paso, pantalla: a.pantalla, texto: `Elio mide ${Math.round(a.elio)} px; por ${cerca.map((c) => c.que).join(' y ')} (de altura conocida) debería medir unos ${Math.round(media)} (×${r.toFixed(2)}).`, img: pantallas[a.pantalla].img, marcas: [] }, 'alto-' + a.pantalla);
}

const nombre = (id: string) => es[pant(id).nombre] ?? id;
const orden = ['La solución se rompe', 'No llega al punto', 'Sin camino', 'Ruta fuera del suelo', 'Atraviesa a un personaje', 'Elio aparece fuera del suelo', 'Texto sobre una cara', 'Objeto que sigue dibujado', 'Tamaño raro', 'Elio muy pequeño o muy grande', 'Personaje fuera del suelo', 'Punto de destino fuera del suelo', 'Flecha dudosa'];
sosp.sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo) || a.paso - b.paso);
writeFileSync(`${SAL}/informe.json`, JSON.stringify({ sospechosos: sosp, pasos, alturas, errores }, null, 1));
const caja = (m: Marca) => `<i style="left:${(m[0] / 320) * 100}%;top:${(m[1] / 200) * 100}%;width:${(Math.max(2, m[2]) / 320) * 100}%;height:${(Math.max(2, m[3]) / 200) * 100}%"></i>`;
const cuenta = orden.map((t) => [t, sosp.filter((s) => s.tipo === t).length] as const).filter((x) => x[1]);
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Revisión automática de Fuera del mapa</title>
<style>body{font:15px/1.45 system-ui,sans-serif;margin:0;background:#15130f;color:#eee3c8}main{max-width:1100px;margin:auto;padding:20px}h1{font-size:24px}h2{margin-top:34px;border-bottom:1px solid #5a4a2a;padding-bottom:4px}
.s{display:grid;grid-template-columns:minmax(0,640px) 1fr;gap:16px;margin:14px 0;padding:12px;background:#221e17;border-radius:8px}.s.g{border-left:4px solid #e0503a}.s.l{border-left:4px solid #d9b048}
.im{position:relative;width:100%;aspect-ratio:16/10;background:#000}.im img{width:100%;display:block}.im i{position:absolute;border:2px solid #ff3cff;box-shadow:0 0 0 1px #000;box-sizing:border-box}
.t b{display:block;font-size:16px}.t small{opacity:.75}table{border-collapse:collapse}td{padding:2px 10px 2px 0}
.tira{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}.tira figure{margin:0}.tira img{width:100%;display:block}.tira figcaption{font-size:12px;opacity:.8}
@media(max-width:700px){.s{grid-template-columns:1fr}}</style></head><body><main>
<h1>Revisión automática</h1>
<p>Chrome ha jugado la partida resuelta, del paso ${DESDE} al ${pasos.length ? pasos[pasos.length - 1].i : DESDE}, de ${sol.length} pasos (${Object.keys(pantallas).length} pantallas, ${new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' })}). Abajo están los sospechosos: en rojo lo que casi seguro está mal y en amarillo lo que conviene mirar. Cada uno lleva su captura, con la zona marcada en magenta. Para verlo dentro del juego, abre el menú de depuración y ve al paso que indica: Ctrl+Mayús+D, o cinco toques seguidos en la esquina de arriba a la izquierda del título o del menú de pausa.</p>
<table>${cuenta.map(([t, n]) => `<tr><td>${t}</td><td><b>${n}</b></td></tr>`).join('')}</table>
${errores.length ? `<p style="color:#f77">Errores de consola: ${errores.join('<br>')}</p>` : ''}
${orden.filter((t) => sosp.some((s) => s.tipo === t)).map((t) => `<h2>${t}</h2>` + sosp.filter((s) => s.tipo === t).map((s) => `<div class="s ${s.grave ? 'g' : 'l'}"><div class="im">${s.img ? `<img loading="lazy" src="${s.img}">` : ''}${s.marcas.map(caja).join('')}</div><div class="t"><b>${nombre(s.pantalla)} <small>(${s.pantalla}) · paso ${s.paso}</small></b>${s.texto}</div></div>`).join('')).join('')}
<h2>Primera vez en cada pantalla</h2><div class="tira">${Object.entries(pantallas).sort((a, b) => a[1].paso - b[1].paso).map(([id, p]) => `<figure><img loading="lazy" src="${p.img}"><figcaption>${p.paso} · ${nombre(id)}</figcaption></figure>`).join('')}</div>
<h2>Todos los pasos</h2><div class="tira">${pasos.map((p) => `<figure><img loading="lazy" src="${p.img}"><figcaption>${p.i} · ${nombre(p.pantalla)} · ${p.accion.replace(/[{}"]/g, '').slice(0, 60)}</figcaption></figure>`).join('')}</div>
</main></body></html>`;
writeFileSync(`${SAL}/index.html`, html);
console.log(`recorrido: ${pasos.length} pasos, ${Object.keys(pantallas).length} pantallas, ${sosp.length} sospechosos (${sosp.filter((s) => s.grave).length} graves) → ${SAL}/index.html`);
for (const [t, n] of cuenta) console.log(`  ${t}: ${n}`);
if (errores.length) console.log('errores de consola:\n' + errores.join('\n'));
process.exit(0);
