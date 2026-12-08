// Revisión visual dentro del juego: cada pantalla con Elio junto al primer PNJ (o en el centro del suelo pisable), en hojas de 2x2.
// Uso: npx tsx herramientas/revista.ts <carpeta> [ids...]   (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
const sal = process.argv[2]; mkdirSync(sal, { recursive: true });
const ids = process.argv.length > 3 ? process.argv.slice(3) : readdirSync('public/datos/pantallas').map((f) => f.replace('.json', '')).sort();
const servidor = await preview({ preview: { port: 4182, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } });
  await pag.addInitScript('window.__name = (f) => f'); await pag.goto('http://localhost:4182/'); await pag.waitForFunction('window.__fdm', null, { timeout: 20000 });
  let hoja = new PNG({ width: 1280, height: 800 }), n = 0, k = 0;
  const vuelca = () => { if (k) { writeFileSync(`${sal}/r${String(n).padStart(2, '0')}.png`, PNG.sync.write(hoja)); n++; hoja = new PNG({ width: 1280, height: 800 }); k = 0; } };
  for (const id of ids) {
    const p = JSON.parse(readFileSync(`public/datos/pantallas/${id}.json`, 'utf8')); if (!p.mascara) continue;
    await pag.evaluate((q) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(q); }, id); await pag.waitForTimeout(700);
    await pag.evaluate(() => { const j = (window as any).__fdm; j.rapido = false; const el = j.elio; const otros = [...j.actores.values()].filter((a: any) => a !== el && a.sp.malla.visible);
      const m = j.pantalla, mk = j.img(m.mascara); const pisa = (x: number, y: number) => { const s = mk.w / 320; return mk.d[Math.floor(y * s) * mk.w + Math.floor(x * s)] > 0; };
      let sitio: [number, number] | null = null;
      if (otros.length) { const a = otros[0]; for (const dx of [22, -22, 30, -30, 40, -40]) if (pisa(a.x + dx, a.y)) { sitio = [a.x + dx, a.y]; break; } }
      if (!sitio) { let best: [number, number] | null = null; for (let y = 120; y < 200; y += 2) for (let x = 100; x < 220; x += 4) if (pisa(x, y)) { best = [x, y]; break; } if (best) sitio = [160, best[1] + 15]; if (sitio && !pisa(sitio[0], sitio[1])) sitio = best; }
      if (sitio) { el.x = sitio[0]; el.y = sitio[1]; el.dir = 'abajo'; } });
    await pag.waitForTimeout(400);
    const buf = await pag.screenshot(); const im = PNG.sync.read(buf);
    const ox = (k % 2) * 640, oy = Math.floor(k / 2) * 400;
    for (let y = 0; y < 400; y++) for (let x = 0; x < 640; x++) { const s = ((y * 2) * 1280 + x * 2) * 4, d = ((oy + y) * 1280 + ox + x) * 4; for (let c = 0; c < 4; c++) hoja.data[d + c] = im.data[s + c]; }
    k++; if (k === 4) vuelca();
    console.log(n * 4 + k, id);
  }
  vuelca();
} finally { await nav.close(); await servidor.close(); }
