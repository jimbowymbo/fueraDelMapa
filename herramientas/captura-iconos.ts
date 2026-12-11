// Capturas de los iconos de la interfaz (bolsa arriba a la izquierda; pista, ver, mapa y menú arriba a la derecha) a varias
// resoluciones de pantalla, para comprobar que sus bordes se ven nítidos. Uso: npx tsx herramientas/captura-iconos.ts <carpeta> (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
const dir = process.argv[2] ?? '/tmp/iconos';
const s = await preview({ preview: { port: 4188, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const vistas = [
  { n: 'pc-1280x800', w: 1280, h: 800, dpr: 1 },
  { n: 'pc-1920x1080', w: 1920, h: 1080, dpr: 1 },
  { n: 'pc-1366x768', w: 1366, h: 768, dpr: 1 },
  { n: 'pixel6-apaisado', w: 915, h: 412, dpr: 2.625 },
];
try {
  for (const v of vistas.filter((v) => !process.env.VISTAS || process.env.VISTAS.split(',').includes(v.n))) {
    const ctx = await nav.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.dpr, hasTouch: v.dpr > 1, isMobile: v.dpr > 1 }); const p = await ctx.newPage(); await p.addInitScript('window.__name = (f) => f; ' + (process.env.INI ?? ''));
    await p.goto('http://localhost:4188/'); await p.waitForFunction('window.__fdm', null, { timeout: 30000 });
    await p.evaluate('(() => { const j = window.__fdm; j.rapido = true; j.nueva("' + (process.env.PANTALLA ?? 'plaza') + '"); j.rapido = false; })()'); await p.waitForTimeout(2500);
    for (let k = 0; k < 30 && await p.evaluate('window.__fdm.ocupado'); k++) { await p.mouse.click(v.w / 2, v.h / 2); await p.waitForTimeout(300); }
    await p.mouse.move(v.w / 2, v.h * 0.7); await p.waitForTimeout(800);
    await p.screenshot({ path: `${dir}/${v.n}.png` }); await ctx.close();
  }
} finally { await nav.close(); s.httpServer.close(); }
