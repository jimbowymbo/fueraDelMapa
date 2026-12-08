// Comprobación de capas delanteras: Elio de pie justo detrás de cada mueble con capa (si allí hay suelo), en hojas de 2x2.
// Uso: npx tsx herramientas/revista-capas.ts <carpeta> [ids...]   (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const sal = process.argv[2]; mkdirSync(sal, { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : readdirSync('public/datos/pantallas').map((f) => f.replace('.json', '')).sort();
const man = JSON.parse(readFileSync('public/arte/manifiesto.json', 'utf8'));
const servidor = await preview({ preview: { port: 4183, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const casos: string[] = [];
try {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await pag.addInitScript('window.__name = (f) => f');
  await pag.goto('http://localhost:4183/'); await pag.waitForFunction('window.__fdm', null, { timeout: 20000 });
  let hoja = new PNG({ width: 1280, height: 800 }), n = 0, k = 0;
  const vuelca = () => { if (k) { writeFileSync(`${sal}/c${String(n).padStart(2, '0')}.png`, PNG.sync.write(hoja)); n++; hoja = new PNG({ width: 1280, height: 800 }); k = 0; } };
  for (const id of ids) {
    const p = JSON.parse(readFileSync(`public/datos/pantallas/${id}.json`, 'utf8'));
    for (const c of p.capas ?? []) {
      const m = man[c]; if (!m || !m.base) continue;
      await pag.evaluate((q) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(q); }, id); await pag.waitForTimeout(500);
      const ok = await pag.evaluate(([cx, base, x0, x1]) => { const j = (window as any).__fdm; j.rapido = false; const el = j.elio, mk = j.img(j.pantalla.mascara), s = mk.w / 320;
        const pisa = (x: number, y: number) => x >= 0 && x < 320 && y >= 0 && y < 200 && mk.d[Math.floor(y * s) * mk.w + Math.floor(x * s)] > 0;
        for (let dy = 2; dy < 30; dy += 2) for (const dx of [0, -10, 10, -20, 20]) { const x = cx + dx, y = base - dy; if (x > x0 && x < x1 && pisa(x, y)) { el.x = x; el.y = y; el.dir = 'abajo'; return true; } }
        return false; }, [m.x + m.w / 8, m.base, m.x, m.x + m.w / 4]);
      if (!ok) continue;
      await pag.waitForTimeout(300); casos.push(`${id} ${c}`);
      const im = PNG.sync.read(await pag.screenshot()); const ox = (k % 2) * 640, oy = Math.floor(k / 2) * 400;
      for (let y = 0; y < 400; y++) for (let x = 0; x < 640; x++) { const s = ((y * 2) * 1280 + x * 2) * 4, d = ((oy + y) * 1280 + ox + x) * 4; for (let q = 0; q < 4; q++) hoja.data[d + q] = im.data[s + q]; }
      k++; if (k === 4) vuelca();
    }
  }
  vuelca(); writeFileSync(`${sal}/casos.txt`, casos.join('\n'));
} finally { await nav.close(); await servidor.close(); }
