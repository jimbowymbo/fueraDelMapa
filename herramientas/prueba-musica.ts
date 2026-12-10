// Prueba de la música adaptativa en el navegador: capas que suenan, mismo tema sin cortes entre pantallas de la misma zona,
// mezcla por nivel (calma sin ritmo), cambio de tema a tiempo con el compás, vuelta al tema desde el compás donde iba,
// música tapada con el menú y escalón abajo cuando el jugador está quieto.
// Uso: npx tsx herramientas/prueba-musica.ts (tras npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright-core';
const s = await preview({ preview: { port: 4191, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fallos = 0; const ok = (c: boolean, m: string) => { console.log((c ? 'bien: ' : 'FALLO: ') + m); if (!c) fallos++; };
try {
  const p = await (await nav.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); await p.addInitScript('window.__name = (f) => f');
  p.on('pageerror', (e) => { console.error(String(e)); fallos++; });
  await p.goto('http://localhost:4191/'); await p.waitForFunction('window.__fdm', null, { timeout: 20000 }); await p.waitForTimeout(600);
  const ev = <T = any>(f: string) => p.evaluate(f) as Promise<T>;
  // medidor de nivel a la salida de la música
  await ev(`(() => { const a = window.__fdm.audio; a.arranca(); const an = a.ctx.createAnalyser(); an.fftSize = 2048; a.musicaG.connect(an); window.__rms = () => { const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); return Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length); }; })()`);
  const va = async (pant: string) => { await ev(`(async () => { const j = window.__fdm; await j.asegura(j.fondosDe('${pant}')); j.nueva('${pant}'); })()`); };
  const espera = (cond: string, ms = 15000) => p.waitForFunction(cond, null, { timeout: ms }).then(() => true, () => false);
  const ganancias = () => ev<Record<string, number>>(`(() => { const s = window.__fdm.audio.son; return s ? Object.fromEntries(Object.entries(s.g).map(([k, g]) => [k, g.gain.value])) : {}; })()`);
  await va('plaza');
  ok(await espera(`window.__fdm.audio.capasSonando === 'nadaquever'`), 'plaza: suena nadaquever en capas');
  await p.waitForTimeout(2500);
  ok(await ev<number>('window.__rms()') > 0.003, 'plaza: la música se oye (nivel > 0)');
  ok(await ev('window.__fdm.audio.nivel') === 'normal', 'plaza: nivel normal');
  let g = await ganancias(); ok(g.ritmo > 0.9 && g.armonia > 0.9 && g.bajo > 0.9, `plaza: las tres capas a volumen completo ${JSON.stringify(g)}`);
  const t0 = await ev<number>('window.__fdm.audio.son.t0');
  await va('taller'); await p.waitForTimeout(3000);
  ok(await ev<number>('window.__fdm.audio.son.t0') === t0, 'taller: el mismo tema sigue sin reiniciarse');
  ok(await ev('window.__fdm.audio.nivel') === 'calma', 'taller: nivel calma');
  g = await ganancias(); ok(g.ritmo < 0.05 && g.armonia > 0.8, `taller: sin ritmo ${JSON.stringify(g)}`);
  // cambio de zona: entra a tiempo
  await va('plaza'); await p.waitForTimeout(2500);
  const viejo = await ev<any>('(() => { const s = window.__fdm.audio.son; return { t0: s.t0, off: s.off, ...s.info }; })()');
  await va('muelle');
  ok(await espera(`window.__fdm.audio.capasSonando === 'puertoluengo'`), 'muelle: suena puertoluengo');
  const nuevo = await ev<any>('(() => { const s = window.__fdm.audio.son; return { t0: s.t0, off: s.off, ...s.info }; })()');
  const pos = (((viejo.off + nuevo.t0 - viejo.t0) % viejo.dur) + viejo.dur) % viejo.dur, per = 60 / viejo.bpm, r = (((pos - viejo.fase) % per) + per) % per;
  ok(Math.min(r, per - r) < 0.01, `el cambio cae en un tiempo del tema anterior (desvío ${Math.min(r, per - r).toFixed(4)} s)`);
  ok(Math.abs(nuevo.off - nuevo.fase) < 1e-6, 'el tema nuevo arranca en su primer tiempo');
  await p.waitForTimeout(2000);
  // vuelta: sigue desde el compás donde iba
  await va('plaza'); ok(await espera(`window.__fdm.audio.capasSonando === 'nadaquever'`), 'vuelta a la plaza: nadaquever otra vez');
  const v = await ev<any>('(() => { const s = window.__fdm.audio.son; return { off: s.off, ...s.info }; })()');
  const kb = (v.off - v.fase) / (60 / v.bpm); ok(v.off > v.fase && Math.abs(kb - Math.round(kb)) < 1e-6 && Math.round(kb) % 4 === 0, `vuelta: sigue desde un compás posterior (tiempo ${kb.toFixed(2)})`);
  // menú: tapada
  await ev(`window.__fdm.modo = 'menu'`); await p.waitForTimeout(1200);
  ok(await ev<number>('window.__fdm.audio.filtro.frequency.value') < 1500, 'menú: la música suena tapada');
  await ev(`window.__fdm.modo = 'juego'`); await p.waitForTimeout(1200);
  ok(await ev<number>('window.__fdm.audio.filtro.frequency.value') > 15000, 'al cerrar el menú vuelve a sonar clara');
  // quieto: baja un escalón
  await ev('window.__fdm.audio.gesto = performance.now() - 120000'); await p.waitForTimeout(2500);
  ok(await ev('window.__fdm.audio.nivel') === 'calma', 'quieto un rato: baja de normal a calma');
  await ev('window.__fdm.audio.arranca()'); await p.waitForTimeout(2500);
  ok(await ev('window.__fdm.audio.nivel') === 'normal', 'al volver a tocar: normal otra vez');
  // tensión: capa FM
  await va('puente'); await p.waitForTimeout(4000);
  ok(await ev('window.__fdm.audio.nivel') === 'tension' && await ev<number>('window.__fdm.audio.tensionG.gain.value') > 0.5, 'puente del trol: nivel tensión con la capa FM sonando');
  // muerte (tema sin capas) y vuelta
  await ev(`window.__fdm.audio.musica('muerte')`); await p.waitForTimeout(500);
  ok(await ev('window.__fdm.audio.capasSonando') === null, 'tema de muerte: las capas se apagan');
} finally { await nav.close(); await s.close(); }
console.log(fallos ? `prueba de música: ${fallos} fallos` : 'prueba de música correcta'); process.exit(fallos ? 1 : 0);
