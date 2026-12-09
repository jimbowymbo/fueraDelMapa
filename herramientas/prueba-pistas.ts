// Prueba de las pistas en el navegador: en tres momentos de la partida pide pistas seguidas y comprueba el orden
// (pista propia de datos/pistas.json, después la vaga compuesta y al final la concreta) y la ayuda para elegir final ante la Mesa.
// Uso: npx tsx herramientas/prueba-pistas.ts (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const es = JSON.parse(readFileSync('public/datos/textos/es.json', 'utf8')), pp = JSON.parse(readFileSync('public/datos/pistas.json', 'utf8'));
const s = await preview({ preview: { port: 4189, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fallos = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'bien: ' : 'FALLO: ') + m); if (!c) fallos++; };
try {
  const p = await (await nav.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); await p.addInitScript('window.__name = (f) => f');
  p.on('pageerror', (e) => { console.error(String(e)); fallos++; });
  await p.goto('http://localhost:4189/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 }); await p.waitForTimeout(600);
  const ev = (f: string) => p.evaluate(f);
  await ev('(() => { const j = window.__fdm; j.di = async (q, t) => { window.__dichas.push([q, t]); }; })()');
  const pide = async (paso: number, pant: string | undefined, n: number) => {
    await ev(`(async () => { window.__dichas = []; const j = window.__fdm; j.pistaNivel = {}; await j.saltaA(${paso}${pant ? `, '${pant}'` : ''}); for (let k = 0; k < 60 && j.ocupado; k++) await new Promise((r) => setTimeout(r, 100)); for (let i = 0; i < ${n}; i++) { await j.pista(); } })()`);
    return await ev('window.__dichas') as [string, string][];
  };
  // Acto I, plaza: antes de copiar el catastro (Elio piensa en voz alta).
  let d = await pide(24, undefined, 3); console.log(d);
  ok(d[0]?.[1] === pp['plaza|cuaderno>tablon'].es[0], 'primera pista = la propia del puzle');
  ok(!!d[1] && d[1][1] !== d[0][1] && !d[1][1].startsWith('Sin rodeos'), 'segunda pista = la vaga compuesta');
  ok(!!d[2]?.[1].startsWith('Sin rodeos'), 'tercera pista = la concreta');
  ok(d.every(([q]) => q === 'elio'), 'sin Fulgencio en la bolsa, piensa Elio');
  // Acto III, con Fulgencio parlante.
  d = await pide(241, undefined, 1); console.log(d); ok(d[0]?.[0] === 'fulgencio' && Object.values(pp).some((v: any) => v.es[0] === d[0][1]), 'con Fulgencio, la pista propia la da él');
  // Ante la Mesa: ya no quedan pasos obligatorios, hay que elegir final.
  d = await pide(410, undefined, 2); console.log(d);
  ok(d[0]?.[1] === es['pista.final.v'], 'en la Mesa: pista vaga de los finales');
  ok(!!d[1]?.[1].startsWith('Sin rodeos, puedes') && d[1][1].length > 40, 'en la Mesa: finales abiertos concretos');
} finally { await nav.close(); await s.close(); }
console.log(fallos ? `prueba de pistas: ${fallos} fallos` : 'prueba de pistas correcta'); process.exit(fallos ? 1 : 0);
