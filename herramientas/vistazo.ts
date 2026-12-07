// Capturas rápidas para revisión: pantallas sueltas y un final. Uso: npx tsx herramientas/vistazo.ts pantalla1 pantalla2 ... [final:heroico]
import { preview } from 'vite';
import { chromium } from 'playwright-core';
const servidor = await preview({ preview: { port: 4181, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } }); pag.on('pageerror', (e) => console.error(String(e)));
  await pag.goto('http://localhost:4181/'); await pag.waitForFunction('window.__fdm', null, { timeout: 20000 });
  for (const a of process.argv.slice(2)) {
    if (a.startsWith('final:')) { pag.evaluate((f) => (window as any).__fdm.final(f), a.slice(6)).catch(() => {}); await pag.waitForTimeout(2500); await pag.mouse.click(640, 300); await pag.waitForTimeout(600); await pag.screenshot({ path: `/tmp/v-${a.slice(6)}.png` }); continue; }
    await pag.evaluate((p) => { const j = (window as any).__fdm; j.rapido = true; j.nueva(p); }, a); await pag.waitForTimeout(800);
    await pag.evaluate('window.__fdm.rapido = false'); await pag.screenshot({ path: `/tmp/v-${a}.png` });
  }
} finally { await nav.close(); await servidor.close(); }
