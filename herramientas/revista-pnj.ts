// Elio colocado en el punto de hablar de cada PNJ y mirándolo, como queda al hablar. Hojas 2x2. Uso: npx tsx herramientas/revista-pnj.ts <dir> [ids]
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const sal = process.argv[2]; mkdirSync(sal, { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : readdirSync('public/datos/pantallas').map((f) => f.replace('.json', '')).sort();
const s = await preview({ preview: { port: 4188, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try { const p = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript('window.__name = (f) => f');
  await p.goto('http://localhost:4188/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 });
  let hoja = new PNG({ width: 1280, height: 800 }), n = 0, k = 0;
  const vuelca = () => { if (k) { writeFileSync(`${sal}/p${String(n).padStart(2, '0')}.png`, PNG.sync.write(hoja)); n++; hoja = new PNG({ width: 1280, height: 800 }); k = 0; } };
  for (const id of ids) { const d = JSON.parse(readFileSync(`public/datos/pantallas/${id}.json`, 'utf8'));
    for (const a of d.actores ?? []) { const q = d.puntos.find((q: any) => q.id === a.id); if (!q) continue;
      await p.evaluate((i) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(i); }, id); await p.waitForTimeout(500);
      const vis = await p.evaluate(([aid, x, y]) => { const j = (window as any).__fdm, ac = j.actores.get(aid); if (!ac || !ac.sp.malla.visible) return false; j.rapido = false; j.elio.x = x; j.elio.y = y; j.elio.dir = ac.x > x ? 'der' : 'izq'; return true; }, [a.id, q.ir[0], q.ir[1]]);
      if (!vis) continue; await p.waitForTimeout(300);
      const im = PNG.sync.read(await p.screenshot()); const ox = (k % 2) * 640, oy = Math.floor(k / 2) * 400;
      for (let y = 0; y < 400; y++) for (let x = 0; x < 640; x++) { const a2 = ((y * 2) * 1280 + x * 2) * 4, b = ((oy + y) * 1280 + ox + x) * 4; for (let c = 0; c < 4; c++) hoja.data[b + c] = im.data[a2 + c]; }
      k++; if (k === 4) vuelca(); } }
  vuelca();
} finally { await nav.close(); await s.close(); }
