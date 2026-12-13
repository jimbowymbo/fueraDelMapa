// Partida completa solo con toques en un móvil simulado (sin ratón, sin teclado y sin llamar a la lógica por dentro):
// cada paso de public/datos/solucion.json se traduce a los toques que haría una persona: tocar el punto y elegir en el
// menú de toque «mirar» o la acción, abrir la bolsa y tocar el objeto, «usar» y tocar el destino, tocar la línea del diálogo,
// y tocar la pantalla para pasar los textos. Comprueba al final que se llega al desenlace.
// Uso: npm run build && npx tsx herramientas/partida-tactil.ts [desde]
import { preview } from 'vite';
import { chromium, devices } from 'playwright-core';
import { readFileSync } from 'node:fs';

const DESDE = +(process.argv[2] ?? 0);
const sol = JSON.parse(readFileSync('public/datos/solucion.json', 'utf8')) as any[];
const s = await preview({ preview: { port: 4189, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallos = 0; const fallo = (m: string) => { console.log('FALLO: ' + m); fallos++; };
try {
  const ctx = await nav.newContext({ ...devices['Pixel 7 landscape'] });
  const p = await ctx.newPage(); await p.addInitScript('window.__name = (f) => f');
  p.on('pageerror', (e) => fallo(String(e)));
  await p.goto('http://localhost:4189/'); await p.waitForFunction('window.__fdm', null, { timeout: 30000 }); await p.waitForTimeout(500);
  const cdp = await ctx.newCDPSession(p);
  const ev = <T = any>(f: string) => p.evaluate(f) as Promise<T>;
  /** Toca el píxel lógico (x, y) del juego. */
  const toca = async (x: number, y: number, ms = 40) => {
    const [X, Y] = await ev<number[]>(`(() => { const v = window.__fdm.r.vista, d = devicePixelRatio; return [((${x} + 0.5) * 4 * v.sx + v.x) / d, ((${y} + 0.5) * 4 * v.sy + v.y) / d]; })()`);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y: Y }] }); await p.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(60);
  };
  /** Espera a que acabe la escena, tocando para pasar los textos. */
  const libre = async () => { for (let k = 0; k < 600; k++) { if (!(await ev('window.__fdm.ocupado'))) { await p.waitForTimeout(80); if (!(await ev('window.__fdm.ocupado'))) return; } else await toca(160, 100); await p.waitForTimeout(60); } fallo('la escena no termina'); };
  /** Un píxel del punto donde el juego reconoce ese punto (no tapado por otro, por la bolsa ni por los botones). */
  const enPunto = (id: string) => ev<number[] | null>(`(() => { const j = window.__fdm, q = j.puntos().find((q) => q.id === ${JSON.stringify(id)}); if (!q) return null; const r0 = j.raton, [x, y, w, h] = q.rect;
    const cx = x + w / 2, cy = y + h / 2, cand = []; for (let dy = 0; dy < h; dy += 2) for (let dx = 0; dx < w; dx += 2) cand.push([x + dx, y + dy]); cand.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    let res = null; for (const [a, b] of cand) { j.raton = { x: a, y: b }; if (b > (j.bolsa ? j.altoBolsa() + 1 : 22) && !j.enBolsa() && !['menu', 'pista', 'ver'].some((k) => j.enBoton(k)) && j.bajoRaton()?.id === q.id) { res = [a, b]; break; } } j.raton = r0; return res; })()`);
  const abreBolsa = async () => { if (!(await ev('window.__fdm.bolsa'))) await toca(8, 8); };
  const enObjeto = (o: string) => ev<number[]>(`(() => { const j = window.__fdm, i = j.vista.inv.indexOf(${JSON.stringify(o)}); return i < 0 ? null : [22 + (i % j.porFila()) * 18 + 8 + j.r.margen.x, 3 + Math.floor(i / j.porFila()) * 18 + 8 + j.r.margen.y]; })()`);
  const eligeCtx = async (i: number) => { const cj = await ev<number[][]>('window.__fdm.ctxCajas()'); if (!cj.length) return false; await toca(cj[i][0] + 12, cj[i][1] + 12); return true; };
  const tocaObjeto = async (o: string) => { await abreBolsa(); const q = await enObjeto(o); if (!q) { fallo(`no está en la bolsa: ${o}`); return false; } await toca(q[0], q[1]); return true; };
  const tocaPunto = async (id: string) => { const q = await enPunto(id); if (!q) { fallo(`no se puede tocar el punto ${id} en ${await ev('window.__fdm.estado.pantalla')}`); return false; } await toca(q[0], q[1]); return true; };

  // Título → nueva partida → saltar la intro, todo con toques
  const [mx, my] = await ev<number[]>('[window.__fdm.xMenu(), window.__fdm.yMenu(0) + 6]'); await toca(mx, my); await p.waitForTimeout(300);
  for (let k = 0; k < 30 && (await ev('window.__fdm.modo')) === 'intro'; k++) { await toca(300, 6); await p.waitForTimeout(400); }
  if ((await ev('window.__fdm.modo')) !== 'juego') fallo('no se llega al juego desde el título');
  await ev('window.__fdm.rapido = true');
  // Cuenta las frases dichas: una opción de diálogo que solo hace hablar (sin cambiar variables) también es un efecto
  await ev(`(() => { window.__dichas = 0; window.__fdm.sonda = (t) => { if (t === 'decir') window.__dichas++; }; })()`);
  if (DESDE > 0) await ev(`window.__fdm.saltaA(${DESDE})`);
  await libre();
  const t0 = Date.now(); let pantallas = new Set<string>();
  for (let i = DESDE; i < sol.length; i++) {
    const a = sol[i], antes = await ev<string>('JSON.stringify([window.__fdm.estado.vars, window.__fdm.estado.inv, window.__fdm.estado.pantalla, window.__fdm.estado.dlg, window.__dichas])');
    if (a.t !== 'opcion' && (await ev('!!window.__fdm.ctx'))) await toca(2, 190); // cierra un menú de toque olvidado
    if (a.t === 'punto') {
      const q = await ev<any>(`window.__fdm.puntos().find((q) => q.id === ${JSON.stringify(a.id)}) ?? null`);
      if (!q) { fallo(`paso ${i}: punto no visible ${a.id}`); continue; }
      await ev('window.__fdm.bolsa = false');
      // mirar una salida: si su mirar cambia algo, el toque abre el menú mirar / salir; si solo habla, se mantiene pulsado (un toque la cruzaría)
      const largo = a.modo === 'mirar' && q.usar && q.cursor === 'salir' && !(await ev<boolean>(`window.__fdm.abreMenuAlTocar(window.__fdm.puntos().find((q) => q.id === ${JSON.stringify(a.id)}))`));
      if (largo) { const c = await enPunto(a.id); if (!c) { fallo(`paso ${i}: no se puede tocar ${a.id}`); continue; } await toca(c[0], c[1], 800); }
      else if (!(await tocaPunto(a.id))) continue;
      if (await ev('!!window.__fdm.ctx')) await eligeCtx(a.modo === 'mirar' ? 0 : 1);
      else if (a.modo === 'mirar' && q.usar && q.cursor === 'salir' && !largo) fallo(`paso ${i}: no hay forma táctil de mirar la salida ${a.id}`);
    } else if (a.t === 'con') {
      if (!(await tocaObjeto(a.obj))) continue; if (!(await eligeCtx(1))) { fallo(`paso ${i}: sin menú sobre ${a.obj}`); continue; }
      await tocaPunto(a.punto);
    } else if (a.t === 'combinar') {
      if (!(await tocaObjeto(a.a))) continue; if (!(await eligeCtx(1))) { fallo(`paso ${i}: sin menú sobre ${a.a}`); continue; }
      const q = await enObjeto(a.b); if (!q) { fallo(`paso ${i}: no está ${a.b}`); continue; } await toca(q[0], q[1]);
    } else if (a.t === 'elio') { // ponerse algo: el objeto de la bolsa, «usar», y tocar a Elio
      if (!(await tocaObjeto(a.obj))) continue; if (!(await eligeCtx(1))) { fallo(`paso ${i}: sin menú sobre ${a.obj}`); continue; }
      const q = await ev<number[] | null>(`(() => { const j = window.__fdm, [x0, y0, x1, y1] = j.cajaActor(j.elio), r0 = j.raton; let res = null; for (let y = Math.round(y1 - 4); y > y0 && !res; y -= 2) { j.raton = { x: Math.round((x0 + x1) / 2), y }; if (j.sobreElio() && !j.bajoRaton()) res = [j.raton.x, y]; } j.raton = r0; return res; })()`);
      if (!q) { fallo(`paso ${i}: no se puede tocar a Elio`); continue; } await toca(q[0], q[1]);
    } else if (a.t === 'mirarObj') {
      if (!(await tocaObjeto(a.obj))) continue; if (!(await eligeCtx(0))) { fallo(`paso ${i}: sin menú sobre ${a.obj}`); continue; }
    } else if (a.t === 'opcion') {
      const k = await ev<number>(`window.__fdm.opciones().findIndex((o) => o.i === ${a.i})`), n = await ev<number>('window.__fdm.opciones().length');
      if (k < 0) { fallo(`paso ${i}: la opción ${a.i} no está a la vista`); continue; }
      const mgy = await ev<number>('window.__fdm.r.margen.y'); const f = await ev<number>('window.__fdm.filaDlg()'); await toca(40, 200 - n * f - 3 + k * f + Math.round(f / 2) - mgy);
    }
    await p.waitForTimeout(100); await libre();
    const despues = await ev<string>('JSON.stringify([window.__fdm.estado.vars, window.__fdm.estado.inv, window.__fdm.estado.pantalla, window.__fdm.estado.dlg, window.__dichas])');
    const esperado = await ev<string>(`(() => { const j = window.__fdm; return null; })()`);
    if (antes === despues && a.t !== 'punto' && a.t !== 'mirarObj') fallo(`paso ${i} (${JSON.stringify(a)}): el toque no cambió nada`);
    pantallas.add(await ev<string>('window.__fdm.estado.pantalla'));
    if (i % 25 === 0) console.log(`paso ${i}/${sol.length} en ${await ev('window.__fdm.estado.pantalla')} (${Math.round((Date.now() - t0) / 1000)} s)`);
    void esperado; if (fallos > 15) { console.log('demasiados fallos, paro'); break; }
  }
  const fin = await ev('!!window.__fdm.estado.vars.fin_porcion || !!window.__fdm.ultimoFinal');
  console.log(`partida táctil: ${sol.length - DESDE} pasos, ${pantallas.size} pantallas, ${fin ? 'llega al final' : 'NO llega al final'}`);
  if (!fin) fallos++;
  await p.screenshot({ path: '/tmp/partida-tactil.png' });
} finally { await nav.close(); await s.close(); }
console.log(fallos ? `partida táctil: ${fallos} fallos` : 'partida táctil correcta'); process.exit(fallos ? 1 : 0);
