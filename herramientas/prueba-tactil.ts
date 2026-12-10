// Prueba táctil (sin ratón ni teclado): botón de menú, botón de ver puntos, toque para andar, pulsación larga para examinar,
// arrastre de un objeto de la bolsa y saltar la intro. Uso: npx tsx herramientas/prueba-tactil.ts (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
const s = await preview({ preview: { port: 4187, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallos = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'bien: ' : 'FALLO: ') + m); if (!c) fallos++; };
try {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, isMobile: false }); const p = await ctx.newPage(); await p.addInitScript('window.__name = (f) => f');
  p.on('pageerror', (e) => { console.error(String(e)); fallos++; });
  await p.goto('http://localhost:4187/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 }); await p.waitForTimeout(600);
  const cdp = await ctx.newCDPSession(p);
  const toca = async (x: number, y: number, ms = 60, hasta?: [number, number]) => {
    const X = x * 4 + 2, Y = y * 4 + 2; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y: Y }] });
    if (hasta) for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: X + ((hasta[0] * 4 - X) * k) / 8, y: Y + ((hasta[1] * 4 - Y) * k) / 8 }] }); await p.waitForTimeout(30); }
    await p.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(250);
  };
  const ev = (f: string) => p.evaluate(f);
  const libre = async () => { for (let k = 0; k < 40 && await ev('window.__fdm.ocupado'); k++) await toca(160, 100); await p.waitForTimeout(300); };
  // título: tocar «Nueva partida» abre la intro; tocar «Saltar» la salta entera
  const [mx, my] = await ev('[window.__fdm.xMenu(), window.__fdm.yMenu(0) + 6]') as number[]; await toca(mx, my);
  for (let k = 0; k < 25 && await ev('window.__fdm.modo') !== 'intro'; k++) await p.waitForTimeout(200); // la intro funde y carga la primera foto antes de empezar
  ok(await ev('window.__fdm.modo') === 'intro', 'tocar «Nueva partida» abre la intro');
  await toca(300, 6); await p.waitForTimeout(1500); ok(await ev('window.__fdm.modo') === 'juego', 'tocar «Saltar intro» lleva al juego');
  await ev('(() => { const j = window.__fdm; j.rapido = true; j.nueva("taller"); j.rapido = false; })()'); await p.waitForTimeout(600); await libre();
  // botón de menú
  await toca(310, 10); ok(await ev('window.__fdm.modo') === 'menu', 'el botón del pergamino abre el menú');
  const [vx, vy] = await ev('[window.__fdm.xMenu(), window.__fdm.yMenu(0) + 6]') as number[]; await toca(vx, vy); ok(await ev('window.__fdm.modo') === 'juego', '«Volver al juego» por toque');
  // botón de ver puntos
  await toca(290, 10); ok(await ev('window.__fdm.resaltar') === true, 'el botón del ojo muestra los puntos activos');
  // el plazo (2,5 s) corre en tiempo de juego; con el render por software de la prueba los cuadros van lentos y el tiempo de juego
  // va por detrás del reloj (dt máximo 0,1 s por cuadro): se espera a que pasen 2,8 s de juego, con un tope de 20 s de reloj
  { const t0 = await ev('window.__fdm.ahora') as number, w0 = Date.now();
    while ((await ev('window.__fdm.ahora') as number) - t0 < 2.8 && Date.now() - w0 < 20000) await p.waitForTimeout(200);
    console.log(`  (2,8 s de juego = ${((Date.now() - w0) / 1000).toFixed(1)} s de reloj)`); }
  ok(await ev('window.__fdm.resaltar') === false, 'los puntos se ocultan solos');
  await libre();
  // toque = andar
  const antes = await ev('[window.__fdm.elio.x, window.__fdm.elio.y]') as number[]; await toca(240, 185); await p.waitForTimeout(2500);
  const desp = await ev('[window.__fdm.elio.x, window.__fdm.elio.y]') as number[]; ok(Math.hypot(desp[0] - antes[0], desp[1] - antes[1]) > 10, 'tocar el suelo hace andar a Elio');
  await libre();
  // pulsación larga = examinar (abre un bocadillo de Elio)
  const pt = await ev('(() => { const q = window.__fdm.pantalla.puntos.find((q) => q.id === "estanteria"); return [q.rect[0] + q.rect[2] / 2, q.rect[1] + q.rect[3] / 2]; })()') as number[];
  await toca(pt[0], pt[1], 800); let habla = false; for (let k = 0; k < 40 && !habla; k++) { habla = await ev('!!window.__fdm.bocadillo') as boolean; await p.waitForTimeout(200); } ok(habla, 'mantener pulsado examina (Elio va y lo describe)');
  await libre();
  // toque corto sobre un punto: menú con «mirar» y la acción
  const pe = await ev('(() => { const q = window.__fdm.pantalla.puntos.find((q) => q.id === "orsolo"); return [q.rect[0] + q.rect[2] / 2, q.rect[1] + q.rect[3] / 2]; })()') as number[];
  await toca(pe[0], pe[1]); ok(await ev('!!window.__fdm.ctx && window.__fdm.ctx.ops.length === 2') as boolean, 'tocar un punto abre el menú mirar / usar'); await p.screenshot({ path: '/tmp/ctx1.png' });
  let cj = await ev('window.__fdm.ctxCajas()') as number[][]; await toca(cj[0][0] + 12, cj[0][1] + 12);
  habla = false; for (let k = 0; k < 40 && !habla; k++) { habla = await ev('!!window.__fdm.bocadillo') as boolean; await p.waitForTimeout(200); } ok(habla, '«mirar» del menú de toque examina');
  await libre();
  await toca(pe[0], pe[1]); await toca(5, 190); ok(await ev('window.__fdm.ctx') === null, 'tocar fuera cierra el menú de toque');
  await libre();
  // cuaderno: tocarlo en la bolsa y «mirar» abre el viaje rápido; elegir destino cambia de pantalla
  await ev('(() => { const j = window.__fdm; j.vista.inv = ["cuaderno", "pluma"]; j.estado.inv = ["cuaderno", "pluma"]; j.estado.vars.ruta_copiada = true; j.estado.vars.mapa_dibujado = true; })()');
  await toca(8, 8); await toca(30, 10); ok(await ev('!!window.__fdm.ctx') as boolean, 'tocar un objeto de la bolsa abre mirar / usar'); await p.screenshot({ path: '/tmp/ctx2.png' });
  cj = await ev('window.__fdm.ctxCajas()') as number[][]; await toca(cj[0][0] + 12, cj[0][1] + 12);
  // desde el mapa del cuaderno (PR #23), mirar el cuaderno tras copiar la ruta abre el mapa; el viaje por el mapa lo prueba prueba-mapa-ui.ts
  let mapa = false; for (let k = 0; k < 40 && !mapa; k++) { mapa = await ev('!!document.querySelector(".fdm-mapa canvas")') as boolean; await p.waitForTimeout(150); }
  ok(mapa, '«mirar» el cuaderno abre el mapa');
  const bc = await p.locator('.fdm-mapa .cierra').boundingBox();
  if (bc) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bc.x + bc.width / 2, y: bc.y + bc.height / 2 }] }); await p.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  let cerrado = false; for (let k = 0; k < 30 && !cerrado; k++) { cerrado = await ev('!document.querySelector(".fdm-mapa")') as boolean; await p.waitForTimeout(150); }
  ok(cerrado, 'tocar «cerrar» cierra el mapa');
  // arrastrar un objeto de la bolsa
  await ev('(() => { const j = window.__fdm; j.vista.inv = ["cuaderno", "pluma"]; j.estado.inv = ["cuaderno", "pluma"]; })()');
  await p.waitForTimeout(1500); await libre(); await ev('window.__fdm.bolsa = false'); await toca(8, 8); ok(await ev('window.__fdm.bolsa') === true, 'tocar la bolsa la abre');
  const dst = await ev('(() => { const q = window.__fdm.puntos().find((q) => q.rect[1] > 50 && q.cursor !== "salir"); return [q.rect[0] + q.rect[2] / 2, q.rect[1] + q.rect[3] / 2]; })()') as number[];
  await toca(30, 10, 60, [dst[0], dst[1]]); ok(await ev('window.__fdm.llevando') === null, 'arrastrar un objeto y soltarlo lo deja de llevar');
  await p.screenshot({ path: '/tmp/tactil.png' });
} finally { await nav.close(); await s.close(); }
console.log(fallos ? `prueba táctil: ${fallos} fallos` : 'prueba táctil correcta'); process.exit(fallos ? 1 : 0);
