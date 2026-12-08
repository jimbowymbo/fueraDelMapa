// Captura de cada pantalla dentro del juego (Elio fuera de escena) para revisar zonas, salidas y capas. Uso: npx tsx herramientas/revista-zonas.ts <dir> [ids]
// Luego: python3 herramientas/hoja-zonas.py <dir>
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
const sal = process.argv[2]; mkdirSync(sal, { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : readdirSync('public/datos/pantallas').map((f) => f.replace('.json', '')).sort();
const s = await preview({ preview: { port: 4189, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try { const p = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript('window.__name = (f) => f');
  await p.goto('http://localhost:4189/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 });
  for (const id of ids) {
    await p.evaluate((i) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(i); }, id); await p.waitForTimeout(400);
    await p.evaluate(() => { const j = (window as any).__fdm; j.rapido = false; j.elio.x = -200; j.raton.x = -50; j.raton.y = -50; }); await p.waitForTimeout(250);
    writeFileSync(`${sal}/${id}.png`, await p.screenshot());
  }
} finally { await nav.close(); await s.close(); }
