// Prueba en navegador: en cada pantalla, clic real sobre la figura visible de cada PNJ con quien se habla.
// Comprueba que (1) el cursor sobre la figura señala el punto «hablar» de ese PNJ y (2) Elio llega andando y se ejecuta
// la acción de ese punto. Requiere `npm run build` antes. Uso: npx tsx herramientas/prueba-pnj.ts [pantalla ...]
import { preview } from 'vite';
import { chromium } from 'playwright-core';
const servidor = await preview({ preview: { port: 4183, strictPort: true }, logLevel: 'silent' });
const nav = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const fallos: string[] = []; let bien = 0, ocultos = 0;
try {
  const pag = await nav.newPage({ viewport: { width: 1280, height: 800 } });
  pag.on('pageerror', (e) => fallos.push('error de página: ' + e));
  await pag.goto('http://localhost:4183/'); await pag.waitForFunction('window.__fdm', null, { timeout: 20000 });
  const casos = await pag.evaluate((solo: string[]) => {
    const j = (window as any).__fdm, r: { p: string; actor: string; punto: string }[] = [];
    for (const [pid, p] of Object.entries<any>(j.datos.pantallas)) { if (solo.length && !solo.includes(pid)) continue;
      const conActor = new Set<string>();
      for (const a of p.actores ?? []) { const hab = p.puntos.filter((q: any) => q.cursor === 'hablar'), q = hab.find((q: any) => q.id === a.id) ?? hab.find((q: any) => a.id.startsWith(q.id)); if (q) { conActor.add(q.id); r.push({ p: pid, actor: a.id, punto: q.id }); } }
      for (const q of p.puntos) if (q.cursor === 'hablar' && !conActor.has(q.id)) r.push({ p: pid, actor: '', punto: q.id }); } // pintados en el fondo
    return r;
  }, process.argv.slice(2));
  for (const c of casos) {
    const res = await pag.evaluate(async ({ p, actor, punto }) => {
      const j = (window as any).__fdm; j.rapido = true; j.nueva(p);
      for (let i = 0; i < 200 && j.ocupado; i++) await new Promise((r) => setTimeout(r, 20));
      j.estado = { ...j.estado, dlg: null };
      if (!actor) { const q = j.datos.pantallas[p].puntos.find((x: any) => x.id === punto); if (q.si) return { oculto: true };
        return { oculto: false, x: q.rect[0] + q.rect[2] / 2, y: q.rect[1] + q.rect[3] / 2, elio: [j.elio.x, j.elio.y] }; }
      let a = j.actores.get(actor);
      if (a && !a.sp.malla.visible) { // PNJ que solo aparece con cierto estado: se fuerza su condición y la del punto
        const pd = j.datos.pantallas[p], cond = [pd.actores.find((x: any) => x.id === actor)?.si, pd.puntos.find((x: any) => x.id === punto)?.si].filter(Boolean).join('&');
        const s = { ...j.estado, vars: { ...j.estado.vars }, inv: [...j.estado.inv] };
        for (let t of cond.split('&')) { t = t.trim(); if (!t) continue; const neg = t.startsWith('!'); if (neg) t = t.slice(1);
          if (t.startsWith('tiene:')) { const o = t.slice(6); s.inv = neg ? s.inv.filter((x: string) => x !== o) : [...s.inv, o]; } else if (neg) delete s.vars[t]; else s.vars[t] = true; }
        j.estado = s; j.vista = { inv: [...s.inv], vars: { ...s.vars } }; j.refresca(); a = j.actores.get(actor);
      }
      if (!a || !a.sp.malla.visible) return { oculto: true };
      const h = a.sp.malla.scale.y;
      return { oculto: false, x: a.x, y: a.y - h * 0.45, elio: [j.elio.x, j.elio.y] };
    }, c);
    if (res.oculto) { ocultos++; continue; }
    await pag.mouse.move(res.x! * 4 + 2, res.y! * 4 + 2); await pag.waitForTimeout(60);
    const bajo = await pag.evaluate(() => (window as any).__fdm.bajoRaton()?.id ?? null);
    if (bajo !== c.punto) { fallos.push(`${c.p}/${c.actor || c.punto}: el cursor sobre la figura (${Math.round(res.x!)},${Math.round(res.y!)}) señala ${bajo ?? 'nada'} y no «${c.punto}»`); continue; }
    await pag.evaluate(() => { const j = (window as any).__fdm, o = j.ejecuta.bind(j); (window as any).__ult = null; j.ejecuta = (a: unknown) => { (window as any).__ult = a; j.ejecuta = o; return o(a); }; });
    await pag.mouse.click(res.x! * 4 + 2, res.y! * 4 + 2);
    let ult: any = null; for (let i = 0; i < 150 && !ult; i++) { await pag.waitForTimeout(40); ult = await pag.evaluate(() => (window as any).__ult); }
    if (!ult || ult.id !== c.punto) fallos.push(`${c.p}/${c.actor || c.punto}: Elio no llega a hablar (desde ${res.elio!.map(Math.round)}; acción: ${JSON.stringify(ult)})`); else bien++;
  }
} finally { await nav.close(); await servidor.close(); }
console.log(`PNJ: ${bien} correctos, ${ocultos} ocultos al empezar la pantalla (no se prueban), ${fallos.length} fallos`);
if (fallos.length) { console.error(fallos.join('\n')); process.exit(1); }
