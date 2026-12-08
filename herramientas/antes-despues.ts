// Captura antes y después de poner una variable (p. ej. objeto cogido). Uso: npx tsx herramientas/antes-despues.ts <dir> pantalla:var ...
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [sal, ...casos] = process.argv.slice(2); mkdirSync(sal, { recursive: true });
const s = await preview({ preview: { port: 4191, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try { const p = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript('window.__name = (f) => f');
  await p.goto('http://localhost:4191/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 });
  for (const c of casos) { const [id, v] = c.split(':');
    await p.evaluate((i) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(i); }, id); await p.waitForTimeout(400);
    await p.evaluate(() => { const j = (window as any).__fdm; j.rapido = false; j.elio.x = -200; }); await p.waitForTimeout(250);
    await p.screenshot({ path: `${sal}/${id}_${v}_antes.png` });
    await p.evaluate((v) => { const j = (window as any).__fdm; j.estado.vars[v] = true; j.vista.vars = { ...j.estado.vars }; j.refresca(); }, v); await p.waitForTimeout(250);
    await p.screenshot({ path: `${sal}/${id}_${v}_despues.png` });
  }
} finally { await nav.close(); await s.close(); }
