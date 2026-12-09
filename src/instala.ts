/// <reference types="vite/client" />
// Juego instalable (PWA) y sin conexión: registra el service worker (lo escribe la build desde pwa/sw.js),
// aplica las versiones nuevas cuando no molesta (en la carga o en el título) y añade «Instalar el juego» al menú del título.
import type { Juego } from './motor/juego';

interface AvisoInstalar extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

const TEXTOS: Record<string, Record<string, string>> = {
  es: {
    titulo: 'Instalar el juego',
    ios: 'Pulsa el botón <b>Compartir</b> <span class="ic">⬆︎</span> y elige <b>«Añadir a pantalla de inicio»</b>. El juego aparecerá con su icono y se podrá jugar sin conexión.',
    ios2: 'En iPhone y iPad la app instalada guarda sus partidas aparte: las que guardes aquí, en el navegador, no pasan a la app.',
    mac: 'En Safari, abre el menú <b>Archivo</b> y elige <b>«Añadir al Dock»</b>. El juego se abrirá en su propia ventana y se podrá jugar sin conexión.',
    firefox: 'Abre el menú del navegador <b>⋮</b> y elige <b>«Instalar»</b> o <b>«Añadir a pantalla de inicio»</b>.',
    vale: 'Entendido',
  },
  en: {
    titulo: 'Install the game',
    ios: 'Tap the <b>Share</b> button <span class="ic">⬆︎</span> and choose <b>“Add to Home Screen”</b>. The game will get its own icon and can be played offline.',
    ios2: 'On iPhone and iPad the installed app keeps its own saved games: games saved here, in the browser, do not carry over.',
    mac: 'In Safari, open the <b>File</b> menu and choose <b>“Add to Dock”</b>. The game will open in its own window and can be played offline.',
    firefox: 'Open the browser menu <b>⋮</b> and choose <b>“Install”</b> or <b>“Add to Home screen”</b>.',
    vale: 'Got it',
  },
};

export function instalada() {
  return matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function preparaInstalacion(juego: Juego) {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const safariMac = !ios && /Macintosh/.test(ua) && /Version\/\d+.*Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|Firefox|OPR/.test(ua);
  const firefoxAndroid = /Android/.test(ua) && /Firefox\//.test(ua);
  const enMarco = window.top !== window; // dentro del artefacto de claude.ai no se puede instalar
  let aviso: AvisoInstalar | null = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); aviso = e as AvisoInstalar; });
  addEventListener('appinstalled', () => { aviso = null; void navigator.storage?.persist?.(); guardaTodo(); });

  juego.opcionesTitulo = () => {
    if (enMarco || instalada()) return [];
    if (aviso) return [{ k: 'ui.instalar', f: () => { const a = aviso!; aviso = null; void a.prompt().catch(() => {}); } }];
    if (ios) return [{ k: 'ui.instalar', f: () => instrucciones(juego.idioma, 'ios') }];
    if (safariMac) return [{ k: 'ui.instalar', f: () => instrucciones(juego.idioma, 'mac') }];
    if (firefoxAndroid) return [{ k: 'ui.instalar', f: () => instrucciones(juego.idioma, 'firefox') }];
    return [];
  };

  if (!('serviceWorker' in navigator) || !import.meta.env.PROD || enMarco) return;
  const sw = navigator.serviceWorker;
  let recarga = false;
  // Una versión nueva espera hasta que el jugador está en la carga o en el título: allí recargar no pierde nada (las partidas van en localStorage).
  const aplica = (reg: ServiceWorkerRegistration) => {
    if (!reg.waiting || recarga || !sw.controller) return;
    if (juego.modo === 'titulo') { recarga = true; reg.waiting.postMessage('activa'); }
  };
  sw.addEventListener('controllerchange', () => { if (recarga) location.reload(); });
  function guardaTodo() {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; // «ahorro de datos»: solo se guarda lo que se va usando
    void sw.ready.then((r) => r.active?.postMessage('todo'));
  }
  void sw.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    reg.addEventListener('updatefound', () => { const n = reg.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') aplica(reg); }); });
    aplica(reg); if (sw.controller) void reg.update().catch(() => {}); // mira si hay versión nueva en cada arranque
    setInterval(() => aplica(reg), 3000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void reg.update().catch(() => {}); });
    // Con el juego ya en marcha, se guarda en segundo plano lo que falte (sobre todo la música) para poder jugar sin conexión.
    const espera = setInterval(() => { if (juego.modo !== 'carga') { clearInterval(espera); setTimeout(guardaTodo, 4000); if (instalada()) void navigator.storage?.persist?.(); } }, 1000);
  }).catch((e) => console.warn('sin service worker:', e));
}

/** Cómo instalar donde el navegador no ofrece un botón propio (Safari en iPhone, iPad y Mac; Firefox en Android). */
function instrucciones(idioma: string, donde: 'ios' | 'mac' | 'firefox') {
  const t = TEXTOS[idioma] ?? TEXTOS.es;
  const fondo = document.createElement('div');
  fondo.className = 'fdm-velo';
  fondo.innerHTML = `<div class="fdm-carta" role="dialog" aria-modal="true"><h2>${t.titulo}</h2><p>${t[donde]}</p>${donde === 'ios' ? `<p class="nota">${t.ios2}</p>` : ''}<button type="button">${t.vale}</button></div>`;
  // Que los toques y clics no lleguen al juego (escucha en window).
  for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'keydown', 'dblclick', 'contextmenu'] as const) fondo.addEventListener(ev, (e) => e.stopPropagation());
  const cierra = () => fondo.remove();
  fondo.addEventListener('click', (e) => { if (e.target === fondo) cierra(); });
  fondo.addEventListener('keydown', (e) => { if (e.key === 'Escape') cierra(); });
  fondo.querySelector('button')!.addEventListener('click', cierra);
  document.body.appendChild(fondo);
  fondo.querySelector('button')!.focus();
}
