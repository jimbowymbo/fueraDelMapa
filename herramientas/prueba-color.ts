// Prueba en navegador real (Chrome sin ventana): colores exactos de la paleta leyendo píxeles,
// una partida completa con el jugador automático por la misma vía que los clics, guardado y carga,
// y unas capturas para revisión visual. Requiere `npm run build` antes.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';

const fallo = (m: string): never => { console.error('FALLO: ' + m); process.exit(1); };
const servidor = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errores: string[] = [];
try {
  mkdirSync('docs/capturas', { recursive: true });
  for (const [ancho, alto] of [[1280, 800], [1920, 1200]]) {
    const pag = await nav.newPage({ viewport: { width: ancho, height: alto } });
    pag.on('pageerror', (e) => errores.push(String(e))); pag.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
    await pag.goto('http://localhost:4179/'); await pag.waitForFunction('window.__fdm', null, { timeout: 20000 });
    const c = await pag.evaluate('window.__fdm.r.pruebaColor()') as { pixeles: number; escala: number; fallosRT: number; fallosPantalla: number };
    console.log(`color ${ancho}x${alto}: escala ${c.escala}, ${c.pixeles} píxeles, fallos en 640x400: ${c.fallosRT}, fallos en pantalla: ${c.fallosPantalla}`);
    if (c.fallosRT || c.fallosPantalla) fallo('colores inexactos');
    if (ancho !== 1280) { await pag.close(); continue; }

    // Con clics reales: título, nueva partida, hablar con Orsolo.
    const clic = async (x: number, y: number, boton: 'left' | 'right' = 'left') => { await pag.mouse.move(x * 4 + 1, y * 4 + 1); await pag.mouse.click(x * 4 + 1, y * 4 + 1, { button: boton }); };
    await pag.mouse.move(640, 400); await pag.waitForTimeout(300); await pag.screenshot({ path: 'docs/capturas/01-titulo.png' });
    await clic(160, 100); await pag.waitForTimeout(600);
    if (await pag.evaluate('window.__fdm.modo') !== 'juego') fallo('el clic en «Nueva partida» no arranca');
    await pag.waitForFunction('!window.__fdm.ocupado', null, { timeout: 60000 });
    await pag.mouse.move(700, 500); await pag.keyboard.down('Space'); await pag.waitForTimeout(200); await pag.screenshot({ path: 'docs/capturas/02-taller-puntos.png' }); await pag.keyboard.up('Space');
    const ors = await pag.evaluate(`window.__fdm.datos.pantallas.taller.puntos.find(p=>p.id==='orsolo').rect`) as number[];
    await clic(ors[0] + ors[2] / 2, ors[1] + ors[3] / 2, 'right'); await pag.waitForTimeout(2500); await pag.screenshot({ path: 'docs/capturas/03-examinar.png' });
    await pag.waitForFunction('!window.__fdm.ocupado', null, { timeout: 60000 });
    await clic(ors[0] + ors[2] / 2, ors[1] + ors[3] / 2); await pag.waitForTimeout(400);
    for (let i = 0; i < 80 && !(await pag.evaluate('!window.__fdm.ocupado && !!window.__fdm.estado.dlg')); i++) { await pag.mouse.click(700, 300); await pag.waitForTimeout(250); }
    if (!(await pag.evaluate('!!window.__fdm.estado.dlg'))) fallo('el clic sobre Orsolo no abre el diálogo');
    await pag.waitForTimeout(200); await pag.screenshot({ path: 'docs/capturas/04-dialogo.png' });

    // Partida completa con el jugador automático (modo rápido), con guardado y carga a mitad.
    const sol = JSON.parse(readFileSync('public/datos/solucion.json', 'utf8')) as unknown[];
    await pag.evaluate('window.__fdm.rapido = true; window.__fdm.nueva()'); await pag.waitForFunction('!window.__fdm.ocupado');
    const tomas: Record<number, string> = {}; let maxInv = 0;
    for (let i = 0; i < sol.length; i++) {
      await pag.evaluate((a) => (window as any).__fdm.accionAuto(a), sol[i]);
      const pant = await pag.evaluate('window.__fdm.estado.pantalla') as string;
      maxInv = Math.max(maxInv, await pag.evaluate('window.__fdm.estado.inv.length') as number);
      if (!Object.values(tomas).includes(pant)) { tomas[i] = pant; await pag.waitForTimeout(120); await pag.screenshot({ path: `docs/capturas/p-${pant}.png` }); }
      if (i === 15) {
        const antes = await pag.evaluate('JSON.stringify(window.__fdm.estado)');
        await pag.evaluate('window.__fdm.guarda(3); window.__fdm.nueva()'); await pag.waitForFunction('!window.__fdm.ocupado');
        await pag.evaluate('window.__fdm.cargaPartida(3)');
        if (await pag.evaluate('JSON.stringify(window.__fdm.estado)') !== antes) fallo('la partida cargada no coincide con la guardada');
        if (await pag.evaluate('!!localStorage.getItem("fdm.partida.1")')) fallo('guardar en el hueco 3 ha tocado el hueco 1');
        console.log('guardado y carga (hueco 3): el estado cargado es idéntico al guardado (paso 16)');
      }
    }
    const fin = await pag.evaluate('!!window.__fdm.estado.vars.fin_porcion');
    console.log(`jugador automático en navegador: ${sol.length} pasos, ${fin ? 'llega al final' : 'NO llega al final'}; inventario máximo: ${maxInv} objetos; pantallas visitadas (${Object.keys(tomas).length}): ${Object.values(tomas).join(', ')}`);
    if (!fin) fallo('la partida automática no termina');
    // Muerte cómica: mirar de frente a una gárgola muestra el cartel y devuelve el control sin perder nada.
    await pag.evaluate('window.__fdm.rapido = false; window.__fdm.nueva("desfiladero")'); await pag.waitForTimeout(400);
    for (let i = 0; i < 40 && (await pag.evaluate('window.__fdm.ocupado')); i++) { await pag.mouse.click(700, 300); await pag.waitForTimeout(250); }
    const gar = await pag.evaluate(`window.__fdm.datos.pantallas.desfiladero.puntos.find(p=>p.id==='gargola').rect`) as number[];
    await clic(gar[0] + gar[2] / 2, gar[1] + gar[3] / 2, 'right');
    let visto = false; for (let i = 0; i < 60 && !visto; i++) { await pag.waitForTimeout(250); visto = await pag.evaluate('!!window.__fdm.cartel') as boolean; }
    if (!visto) fallo('mirar a la gárgola no muestra la muerte');
    await pag.screenshot({ path: 'docs/capturas/06-muerte.png' }); await pag.mouse.click(700, 300); await pag.waitForTimeout(400);
    if (await pag.evaluate('!!window.__fdm.cartel || window.__fdm.estado.pantalla !== "desfiladero"')) fallo('tras la muerte no se vuelve al juego');
    console.log('muerte cómica: cartel mostrado y vuelta al juego en la misma pantalla');
    await pag.evaluate('window.__fdm.rapido = true');
    // Galería de la Fase 2: se recorren los seis fondos por sus salidas.
    await pag.evaluate('window.__fdm.nueva(window.__fdm.galeriaIni)'); await pag.waitForFunction('!window.__fdm.ocupado');
    const vistas: string[] = [];
    for (let i = 0; i < 6; i++) { const id = await pag.evaluate('window.__fdm.estado.pantalla') as string; vistas.push(id); await pag.mouse.move(640, 600); await pag.waitForTimeout(150); await pag.screenshot({ path: `docs/capturas/${id}.png` }); if (i < 5) await pag.evaluate(`window.__fdm.accionAuto({ t: 'punto', id: 'siguiente', modo: 'usar' })`); }
    console.log('galería: ' + vistas.join(', ')); if (new Set(vistas).size !== 6) fallo('la galería no recorre seis pantallas');
    await pag.evaluate('window.__fdm.bolsa = true'); await pag.mouse.move(200, 40); await pag.waitForTimeout(150); await pag.screenshot({ path: 'docs/capturas/05-bolsa.png' });
    await pag.close();
  }
  if (errores.length) fallo('errores de consola:\n' + errores.join('\n'));
  console.log('prueba en navegador correcta');
} finally { await nav.close(); await servidor.close(); }
process.exit(0);
