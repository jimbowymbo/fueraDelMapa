// Mapa del cuaderno en el navegador: en un móvil simulado (solo toques) abre el mapa con su botón, mira la animación de tinta,
// toca un sitio, viaja con «Ir allí» y comprueba que llega; en escritorio lo abre con la tecla M, pasa de hoja y lo cierra con Esc.
// Deja capturas en la carpeta indicada. Uso: npm run build && npx tsx herramientas/prueba-mapa-ui.ts <carpeta> [paso]
import { preview } from 'vite';
import { chromium, devices, type Page } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const OUT = process.argv[2] ?? '/tmp/mapa-ui', PASO = +(process.argv[3] ?? 140); mkdirSync(OUT, { recursive: true });
const s = await preview({ preview: { port: 4191, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallos = 0; const fallo = (m: string) => { console.log('FALLO: ' + m); fallos++; };
const prepara = async (p: Page, idioma = 'es') => {
  p.on('pageerror', (e) => fallo(String(e))); await p.addInitScript(`window.__name = (f) => f; localStorage.setItem('fdm.prefs', JSON.stringify({ idioma: '${idioma}' }))`);
  await p.goto('http://localhost:4191/'); await p.waitForFunction('window.__fdm', null, { timeout: 60000 }); await p.waitForTimeout(500);
  // partida en el paso PASO de la solución; las tres últimas pantallas visitadas aún no están dibujadas en el mapa
  await p.evaluate(`(async () => { const j = window.__fdm; j.rapido = true; await j.saltaA(${PASO}); j.rapido = false; const v = [...j.visitadas]; for (const x of v.slice(-4, -1)) j.enMapa.delete(x); })()`);
  await p.waitForTimeout(800);
};
try {
  // ---- móvil, solo toques
  const ctx = await nav.newContext({ ...devices['Pixel 7 landscape'] }); const p = await ctx.newPage(); await prepara(p);
  const cdp = await ctx.newCDPSession(p);
  const tocaXY = async (X: number, Y: number) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: X, y: Y }] }); await p.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForTimeout(120); };
  const boton = await p.evaluate(`(() => { const j = window.__fdm, [x, y, w, h] = j.botones().mapa, v = j.r.vista, d = devicePixelRatio; return j.hayMapa() ? [((x + w / 2) * 4 * v.sx + v.x) / d, ((y + h / 2) * 4 * v.sy + v.y) / d] : null; })()`) as number[] | null;
  if (!boton) throw new Error('no hay botón de mapa en el paso ' + PASO);
  await p.screenshot({ path: `${OUT}/0-juego-con-boton.png` });
  await tocaXY(boton[0], boton[1]); await p.waitForSelector('.fdm-mapa canvas'); await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/1-mapa-dibujando.png` }); await p.waitForTimeout(2600);
  await p.screenshot({ path: `${OUT}/2-mapa-nota-nueva.png` });
  const datos = await p.evaluate(`(async () => { const j = window.__fdm, m = await (await fetch('datos/mapa.json')).json(), aqui = j.estado.pantalla, h = m.hojas.find((h) => aqui in h.pantallas), d = [...j.destinos().keys()].filter((x) => x in h.pantallas); return { aqui, d, pos: h.pantallas }; })()`) as { aqui: string; d: string[]; pos: Record<string, number[]> };
  if (!datos.d.length) throw new Error('ningún destino en la hoja de ' + datos.aqui);
  const dest = datos.d[0], r = (await p.locator('.fdm-mapa canvas').boundingBox())!, k = r.width / 1000;
  await tocaXY(r.x + datos.pos[dest][0] * k, r.y + datos.pos[dest][1] * k); await p.waitForTimeout(300);
  await p.screenshot({ path: `${OUT}/3-ficha-${dest}.png` });
  const b = (await p.locator('.fdm-mapa .ficha button').boundingBox()); if (!b) throw new Error('sin botón «Ir allí» para ' + dest);
  await tocaXY(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(300);
  await p.waitForFunction('!window.__fdm.ocupado && !document.querySelector(".fdm-mapa")', null, { timeout: 20000 }); await p.waitForTimeout(500);
  const llega = await p.evaluate('window.__fdm.estado.pantalla'); if (llega !== dest) fallo(`viaje a ${dest}: está en ${llega}`); else console.log(`viaje ${datos.aqui} → ${dest}: ok`);
  await p.screenshot({ path: `${OUT}/4-llegada-${dest}.png` });
  // ---- escritorio, en inglés: tecla M, hoja anterior, Esc
  const p2 = await (await nav.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); await prepara(p2, 'en');
  await p2.mouse.move(640, 400); await p2.keyboard.press('KeyM'); await p2.waitForSelector('.fdm-mapa canvas'); await p2.waitForTimeout(3200);
  await p2.screenshot({ path: `${OUT}/5-desktop-en.png` });
  await p2.keyboard.press('ArrowLeft'); await p2.waitForTimeout(600); await p2.screenshot({ path: `${OUT}/6-desktop-hoja-anterior.png` });
  await p2.keyboard.press('Escape'); await p2.waitForTimeout(400);
  if (await p2.$('.fdm-mapa')) fallo('Esc no cierra el mapa'); if (await p2.evaluate('window.__fdm.modo') !== 'juego') fallo('Esc ha llegado al juego (menú abierto)');
} finally { await nav.close(); s.httpServer.close(); }
console.log(fallos ? `${fallos} fallos` : 'mapa en el navegador: ok'); process.exit(fallos ? 1 : 0);
