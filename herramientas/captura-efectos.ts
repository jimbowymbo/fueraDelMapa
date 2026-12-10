// Graba unos fotogramas de las zonas animadas de una pantalla, con la máscara de efectos y sin ella (como antes),
// para ver qué se mueve. Uso (tras npm run build): npx tsx herramientas/captura-efectos.ts <dir> pantalla[:x,y,w,h] ...
// Escribe <dir>/<pantalla>_{con,sin}_<n>.png (recorte opcional en unidades lógicas, ampliado al tamaño real 1280x800).
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [sal, ...casos] = process.argv.slice(2); mkdirSync(sal, { recursive: true });
const s = await preview({ preview: { port: 4192, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript('window.__name = (f) => f');
  await p.goto('http://localhost:4192/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 });
  for (const c of casos) {
    const [id, r] = c.split(':'), [x, y, w, h] = r ? r.split(',').map(Number) : [0, 0, 320, 200];
    await p.evaluate((i) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(i); }, id); await p.waitForTimeout(500);
    await p.evaluate(() => { const j = (window as any).__fdm; j.rapido = false; j.elio.x = -200; }); await p.waitForTimeout(300);
    const lienzo = await p.$('canvas'), caja = (await lienzo!.boundingBox())!, k = caja.width / 320;
    const clip = { x: caja.x + x * k, y: caja.y + y * k, width: w * k, height: h * k };
    for (const modo of ['con', 'sin']) {
      if (modo === 'sin') await p.evaluate(() => { const j = (window as any).__fdm; j.fx.fondo.mascara(null); });
      for (let n = 0; n < 8; n++) { await p.screenshot({ path: `${sal}/${id}_${modo}_${n}.png`, clip }); await p.waitForTimeout(110); }
    }
  }
} finally { await nav.close(); await s.close(); }
