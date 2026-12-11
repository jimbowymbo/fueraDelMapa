// Capturas dentro del juego para revisar dónde pisa Elio: entra por una salida, anda a un sitio o sube una escalera.
// Uso: npx tsx herramientas/capturas-suelo.ts <carpeta_salida> <casos.json> [carpeta_dist]
// casos.json: [{"n": "nombre", "p": "pantalla", "desde": "vecina"?, "elio": [x,y]?, "anda": [[x,y], ...]? (va al punto pisable más cercano), "ruta": [x,y]? y "f": fracción (se queda a esa altura del camino), "dir"?, "raton": [x,y]? (dónde dejar el cursor; [-50,-50] lo saca de la foto), "punto": "id del punto con «sube»"?, "ms": espera antes de la foto, "previa": pantalla donde empezar y "vars": {variable: valor} para entrar sin lo de alEntrar (p. ej. la pantalla de acto)}]
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
const [sal, casosF, dist] = process.argv.slice(2); mkdirSync(sal, { recursive: true });
const casos = JSON.parse(readFileSync(casosF, 'utf8'));
const s = await preview({ build: dist ? { outDir: dist } : undefined, preview: { port: 4193, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try { const p = await nav.newPage({ viewport: { width: 1280, height: 800 } }); await p.addInitScript('window.__name = (f) => f'); p.on('pageerror', (e) => console.error(String(e)));
  await p.goto('http://localhost:4193/'); await p.waitForFunction('window.__fdm', null, { timeout: 30000 });
  for (const c of casos) {
    await p.evaluate((c) => { const j = (window as any).__fdm; j.rapido = true; if (c.previa) { j.nueva(c.previa); Object.assign(j.estado.vars, c.vars ?? {}); j.estado = { ...j.estado, pantalla: c.p }; j.montaPantalla(c.p, c.desde ?? null); } else { j.nueva(c.p); if (c.desde) j.montaPantalla(c.p, c.desde); } if (c.elio) { j.elio.x = c.elio[0]; j.elio.y = c.elio[1]; } j.rapido = false; j.ocupado = false; }, c);
    await p.waitForTimeout(700);
    await p.evaluate(async (c) => { const j = (window as any).__fdm;
      for (const [x, y] of c.anda ?? []) await j.andar(x, y, true); // al sitio más cercano pisable, sin andar (en el navegador sin GPU la hoja de andar tarda en cargar)
      if (c.dir) j.elio.dir = c.dir;
      if (c.raton) { j.raton.x = c.raton[0]; j.raton.y = c.raton[1]; } // p. ej. [-50, -50]: sin cursor en la foto
      if (c.ruta) { const r = j.cam.camino([j.elio.x, j.elio.y], j.cam.cercano(c.ruta[0], c.ruta[1])); const pts = [[j.elio.x, j.elio.y], ...r]; let tot = 0; for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        let falta = tot * (c.f ?? 0.5); for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (falta <= l) { const t = falta / (l || 1); j.elio.x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t; j.elio.y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t; break; } falta -= l; } }
      if (c.punto) { const q = j.pantalla.puntos.find((q: any) => q.id === c.punto); const sube = q.usar.find((a: any) => a.sube).sube; j.elio.x = q.ir[0]; j.elio.y = q.ir[1]; void j.representa([{ t: 'sube', pts: sube }]); }
    }, c);
    await p.waitForTimeout(c.ms ?? 300);
    await p.screenshot({ path: `${sal}/${c.n}.png` });
  }
} finally { await nav.close(); await s.close(); }
