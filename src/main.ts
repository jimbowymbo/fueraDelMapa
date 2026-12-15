import { Juego } from './motor/juego';
import { preparaInstalacion } from './instala';
import { preparaPartidas } from './partidas';
import { preparaMapa } from './mapa';
type Carga = { previstos: (u: string[]) => void; suma: (u: string, n: number) => void; listo: () => void; error: (e: unknown) => void };
/** `?registro`: no arranca el juego y enseña el registro de diagnóstico que dejó la sesión anterior (se guarda en localStorage con la memoria y el estado cada 3 s). Sirve para ver dónde se cae la pestaña en el móvil. */
if (location.search.includes('registro')) {
  const d = document.createElement('pre'); d.style.cssText = 'position:fixed;inset:0;margin:0;padding:12px;background:#fff;color:#000;font:13px/1.4 monospace;white-space:pre-wrap;overflow:auto;z-index:99999';
  let t = '(vacío: la sesión anterior no llegó a guardar nada)'; try { const l = JSON.parse(localStorage.getItem('fdm_diag') ?? '[]') as string[]; if (l.length) t = l.join('\n'); } catch { /* sin registro */ }
  let cr = ''; try { const c = JSON.parse(localStorage.getItem('fdm_diag_crash') ?? '[]') as string[]; if (c.length) cr = '\n\nREGISTRO DE LA ÚLTIMA CAÍDA DE GPU (modo ligero activado)\n\n' + c.join('\n'); } catch { /* sin registro */ }
  d.textContent = 'REGISTRO DE LA SESIÓN ANTERIOR (esta página: ' + __BUILD__ + ', ligero=' + (localStorage.getItem('fdm_ligero') ?? '0') + ')\n\n' + t + cr + '\n\n' + navigator.userAgent; document.body.appendChild(d);
} else {
  const pc = (window as unknown as { fdmCarga?: Carga }).fdmCarga;
  const juego = new Juego(document.getElementById('juego') as HTMLCanvasElement);
  juego.alTraer = (u, n) => pc?.suma(u, n);
  juego.alPrevisto = (u) => pc?.previstos(u);
  preparaInstalacion(juego);
  preparaPartidas(juego);
  juego.mapa = preparaMapa(juego);
  void juego.carga().then(() => { (window as unknown as { __fdm: Juego }).__fdm = juego; pc?.listo(); }, (e) => { console.error(e); pc?.error(e); });
}
