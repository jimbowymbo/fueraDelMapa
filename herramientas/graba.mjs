import { chromium } from 'playwright-core';
import { preview } from 'vite';
import fs from 'fs';
const out = process.argv[2], pantalla = process.argv[3] || '';
const servidor = await preview({ preview: { port: 4188, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } }); pag.on('pageerror', (e) => console.log('ERR', e.message)); pag.on('console', (m) => { if (m.type() === 'error') console.log('con', m.text()); });
await pag.goto('http://localhost:4188/'); await pag.waitForFunction('window.__fdm', null, { timeout: 30000 });
const info = await pag.evaluate(async (pantalla) => {
  const j = window.__fdm; window.requestAnimationFrame = () => 0; j.rapido = true; j.nueva(pantalla || undefined);
  for (let i = 0; i < 400 && j.ocupado; i++) { j.salta(); j.actualiza(0.05); await new Promise((r) => setTimeout(r, 0)); }
  j.rapido = false; j.actualiza(0.03); return { x: j.elio.x, y: j.elio.y, oc: j.ocupado, p: j.estado.pantalla, dlg: j.estado.dlg };
}, pantalla);
console.log(JSON.stringify(info));
let n = 0;
const paso = async (k, f) => { for (let i = 0; i < k; i++) { const d = await pag.evaluate(async () => { const j = window.__fdm; j.actualiza(1 / 30); await new Promise((r) => setTimeout(r, 0)); return j.lienzo.toDataURL('image/png'); }); if (f) fs.writeFileSync(`${out}/c${String(n++).padStart(4, '0')}.png`, Buffer.from(d.split(',')[1], 'base64')); } };
const guion = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
for (const g of guion) { if (g.js) await pag.evaluate(g.js); await paso(g.n, true); }
console.log('cuadros', n, JSON.stringify(await pag.evaluate(() => ({ x: window.__fdm.elio.x, y: window.__fdm.elio.y }))));
await nav.close(); await servidor.close?.(); process.exit(0);
