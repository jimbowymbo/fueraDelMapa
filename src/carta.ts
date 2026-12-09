// Ventana sobre pergamino (HTML) por encima del juego: instrucciones de instalación, exportar e importar partidas.
// Los toques, clics y teclas no llegan al juego, que escucha en window.
export function carta(html: string, alCerrar?: () => void) {
  const velo = document.createElement('div');
  velo.className = 'fdm-velo';
  velo.innerHTML = `<div class="fdm-carta" role="dialog" aria-modal="true">${html}</div>`;
  for (const ev of ['mousedown', 'mouseup', 'mousemove', 'touchstart', 'touchend', 'touchmove', 'keydown', 'keyup', 'dblclick', 'contextmenu', 'wheel'] as const) velo.addEventListener(ev, (e) => e.stopPropagation());
  const cierra = () => { velo.remove(); alCerrar?.(); };
  velo.addEventListener('click', (e) => { if (e.target === velo) cierra(); });
  velo.addEventListener('keydown', (e) => { if (e.key === 'Escape') cierra(); });
  velo.querySelectorAll<HTMLElement>('[data-cierra]').forEach((b) => b.addEventListener('click', cierra));
  document.body.appendChild(velo);
  return { velo, cierra, $: <T extends HTMLElement = HTMLElement>(s: string) => velo.querySelector(s) as T };
}
