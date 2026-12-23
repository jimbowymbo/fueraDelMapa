// Prueba de la música por zonas en el navegador: el tema completo suena, sigue sin cortes entre pantallas de la misma zona,
// las pantallas en calma solo bajan volumen y brillo, el cambio de tema entra en un compás del anterior con fundido cruzado,
// la vuelta a un tema sigue desde el compás donde iba, y el diálogo y el menú bajan o tapan la música.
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
  const mezcla = () => ev<{ vol: number; brillo: number }>(`(() => { const s = window.__fdm.audio.son; return { vol: s.g.gain.value, brillo: s.brillo.frequency.value }; })()`);
  await va('plaza');
  ok(await espera(`window.__fdm.audio.temaSonando === 'nadaquever'`), 'plaza: suena nadaquever');
  await p.waitForTimeout(2500);
  ok(await ev<number>('window.__rms()') > 0.003, 'plaza: la música se oye (nivel > 0)');
  ok(await ev('window.__fdm.audio.nivel') === 'normal', 'plaza: nivel normal');
  let m = await mezcla(); ok(m.vol > 0.95 && m.brillo > 15000, `plaza: tema entero a volumen completo ${JSON.stringify(m)}`);
  ok(await ev<number>('window.__fdm.audio.son.nodo.playbackRate.value') === 1, 'plaza: velocidad de reproducción 1 (sin cambiar tempo)');
  const t0 = await ev<number>('window.__fdm.audio.son.t0');
  await va('taller'); await p.waitForTimeout(3000);
  ok(await ev<number>('window.__fdm.audio.son.t0') === t0, 'taller: el mismo tema sigue sin reiniciarse');
  ok(await ev('window.__fdm.audio.nivel') === 'calma', 'taller: nivel calma');
  m = await mezcla(); ok(m.vol < 0.8 && m.vol > 0.5 && m.brillo < 5000, `taller: más bajo y apagado ${JSON.stringify(m)}`);
  // diálogo: baja el volumen
  await va('plaza'); await p.waitForTimeout(2500); const v0 = (await mezcla()).vol;
  await ev(`(() => { const a = window.__fdm.audio, o = a.sigue.bind(a); a.sigue = (x) => o({ ...x, dialogo: !!window.__dlg }); window.__dlg = true; })()`); await p.waitForTimeout(2000);
  ok((await mezcla()).vol < v0 * 0.85, 'diálogo: la música baja');
  await ev(`window.__dlg = false`); await p.waitForTimeout(2000);
  ok((await mezcla()).vol > v0 * 0.95, 'fin del diálogo: vuelve');
  // cambio de zona: entra en un compás del tema anterior
  const viejo = await ev<any>('(() => { const s = window.__fdm.audio.son; return { t0: s.t0, off: s.off, ...s.info }; })()');
  await va('muelle');
  ok(await espera(`window.__fdm.audio.temaSonando === 'puertoluengo'`), 'muelle: suena puertoluengo');
  const nuevo = await ev<any>('(() => { const s = window.__fdm.audio.son; return { t0: s.t0, off: s.off, ...s.info }; })()');
  const pos = (((viejo.off + nuevo.t0 - viejo.t0) % viejo.dur) + viejo.dur) % viejo.dur, per = 60 / viejo.bpm, kb = (pos - viejo.fase) / per;
  ok(Math.abs(kb - Math.round(kb)) * per < 0.01 && Math.round(kb) % 4 === 0, `el cambio cae en un compás del tema anterior (tiempo ${kb.toFixed(3)})`);
  ok(nuevo.off === 0, 'el tema nuevo empieza desde su principio');
  await p.waitForTimeout(4000);
  // vuelta: sigue desde el compás donde iba
  await va('plaza'); ok(await espera(`window.__fdm.audio.temaSonando === 'nadaquever'`), 'vuelta a la plaza: nadaquever otra vez');
  const v = await ev<any>('(() => { const s = window.__fdm.audio.son; return { off: s.off, ...s.info }; })()');
  const kv = (v.off - v.fase) / (60 / v.bpm); ok(v.off > v.fase && Math.abs(kv - Math.round(kv)) < 1e-6 && Math.round(kv) % 4 === 0, `vuelta: sigue desde un compás posterior (tiempo ${kv.toFixed(2)})`);
  // menú: tapada
  await ev(`window.__fdm.modo = 'menu'`); await p.waitForTimeout(1200);
  ok(await ev<number>('window.__fdm.audio.filtro.frequency.value') < 1500, 'menú: la música suena tapada');
  await ev(`window.__fdm.modo = 'juego'`); await p.waitForTimeout(1200);
  ok(await ev<number>('window.__fdm.audio.filtro.frequency.value') > 15000, 'al cerrar el menú vuelve a sonar clara');
  // muerte (tema que no va por zonas) y vuelta
  // tarjeta de sonido: el submenú del título cambia la versión, el tema se reinicia en la nueva y la elección se recuerda
  await ev('window.__fdm.alTitulo()'); await p.waitForTimeout(800);
  const pulsa = (k: string) => ev<boolean>(`(() => { const o = window.__fdm.menu().find((m) => m.k.replace(/_si$/, '') === '${k}'); if (o) o.f(); return !!o; })()`);
  const pide = (parte: string) => p.waitForRequest((r) => r.url().includes(parte), { timeout: 15000 }).then(() => true, () => false);
  ok(await pulsa('ui.tarjeta'), 'título: hay menú «Tarjeta de sonido»');
  for (const t of ['sb', 'roland']) {
    const r = pide(`musica/${t}/menu.ogg`); await pulsa(`ui.tarjeta_${t}`); ok(await r, `${t}: pide su versión del tema del título`);
    ok(await espera(`!!window.__fdm.audio.fuente && window.__rms() > 0.003`), `${t}: el tema del título suena`);
    ok(await ev(`window.__fdm.menu().some((m) => m.k === 'ui.tarjeta_${t}_si') && JSON.parse(Object.values(localStorage).find((v) => v.includes('"tarjeta"'))).tarjeta === '${t}'`), `${t}: queda marcada y guardada`);
  }
  await va('plaza'); ok(await espera(`window.__fdm.audio.temaSonando === 'nadaquever' && window.__rms() > 0.003`), 'roland: la plaza suena');
  ok(await ev(`window.__fdm.audio.son.info.dur === window.__fdm.audio.infoTarj.nadaquever.dur && Math.abs(window.__fdm.audio.son.nodo.buffer.duration - window.__fdm.audio.son.info.dur) < 0.01`), 'roland: usa el pulso de su versión');
  await ev(`(() => { const a = window.__fdm.audio; a.ponTarjeta('sb'); a.ponTarjeta('original'); })()`); await p.waitForTimeout(2500);
  ok(await ev(`Math.abs(window.__fdm.audio.son.nodo.buffer.duration - window.__fdm.audio.info.nadaquever.dur) < 0.01`), 'cambiar dos veces seguidas: suena la última elegida');
  await ev(`window.__fdm.audio.musica('muerte')`); await p.waitForTimeout(500);
  ok(await ev('window.__fdm.audio.temaSonando') === null, 'tema de muerte: el tema de zona se apaga');
} finally { await nav.close(); await s.close(); }
console.log(fallos ? `prueba de música: ${fallos} fallos` : 'prueba de música correcta'); process.exit(fallos ? 1 : 0);
