// Service worker de «Fuera del mapa»: deja jugar sin conexión y hace que el juego se pueda instalar.
// Es una plantilla: la build (plugin fdm-pwa de vite.config.ts) rellena VERSION y ARCHIVOS (ruta → [huella del contenido, bytes]) y la deja en dist/sw.js.
// Cada archivo se guarda con su huella en la clave, así que al publicar una versión nueva solo se descarga lo que ha cambiado.
const VERSION = '__VERSION__';
const ARCHIVOS = __ARCHIVOS__;
const CACHE = 'fueraDelMapa';
const BASE = new URL('./', self.location).href; // carpeta del juego, con sus mayúsculas (/fueraDelMapa/)
const RAIZ = new URL(BASE).pathname;
// Lo mínimo para arrancar se guarda al instalar; el arte y la música se guardan al usarse y, en segundo plano, todo lo demás (mensaje «todo»).
const BASICOS = Object.keys(ARCHIVOS).filter((r) => !/^(arte|datos|musica)\//.test(r));
const clave = (r) => BASE + r + '?v=' + ARCHIVOS[r][0];

// Siempre con «no-cache»: la caché HTTP del navegador (10 min en GitHub Pages) podría dar el archivo de la versión anterior y guardarlo con la huella nueva.
async function guarda(c, r) {
  const k = clave(r); if (await c.match(k)) return;
  const res = await fetch(BASE + r, { cache: 'no-cache' });
  if (!res.ok) throw new Error(r + ': ' + res.status);
  await c.put(k, res);
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(BASICOS.map((r) => guarda(c, r)))));
  // No se activa solo: la página decide cuándo (en la carga o en el título), para no mezclar dos versiones en mitad de una partida.
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), validas = new Set(Object.keys(ARCHIVOS).map(clave));
    for (const q of await c.keys()) if (!validas.has(q.url)) await c.delete(q);
    await self.clients.claim();
  })());
});

async function sirve(e, r) {
  const c = await caches.open(CACHE), k = clave(r), hay = await c.match(k);
  if (hay) return hay;
  const res = await fetch(BASE + r, { cache: 'no-cache' });
  if (res.status === 200) e.waitUntil(c.put(k, res.clone()));
  return res;
}

self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET') return;
  const u = new URL(q.url); if (u.origin !== location.origin || !u.pathname.startsWith(RAIZ)) return;
  let r = decodeURIComponent(u.pathname.slice(RAIZ.length));
  if (r === '' || (q.mode === 'navigate' && !(r in ARCHIVOS))) r = 'index.html';
  if (r === 'archivos.json') { e.respondWith(new Response(JSON.stringify({ v: VERSION, f: ARCHIVOS }), { headers: { 'content-type': 'application/json' } })); return; }
  if (!(r in ARCHIVOS)) return; // p. ej. paq.json, que solo existe en la versión empaquetada
  e.respondWith(sirve(e, r));
});

let todo = null;
function guardaTodo() {
  todo ??= (async () => {
    const c = await caches.open(CACHE), faltan = [];
    // La música de otra tarjeta de sonido (34 MB entre las dos) solo se guarda entera si el jugador ya la ha usado alguna vez.
    const tarjeta = (r) => (/^musica\/(\w+)\//.exec(r) ?? [])[1], usadas = new Set();
    for (const r of Object.keys(ARCHIVOS)) if (tarjeta(r) && !usadas.has(tarjeta(r)) && (await c.match(clave(r)))) usadas.add(tarjeta(r));
    for (const r of Object.keys(ARCHIVOS)) if ((!tarjeta(r) || usadas.has(tarjeta(r))) && !(await c.match(clave(r)))) faltan.push(r);
    let i = 0; const obrero = async () => { while (i < faltan.length) { const r = faltan[i++]; try { await guarda(c, r); } catch { /* se reintenta en la próxima partida */ } } };
    await Promise.all([obrero(), obrero(), obrero()]);
    for (const cl of await self.clients.matchAll()) cl.postMessage({ fdm: 'todo', faltaban: faltan.length });
  })().finally(() => { todo = null; });
  return todo;
}

self.addEventListener('message', (e) => {
  if (e.data === 'activa') self.skipWaiting();
  else if (e.data === 'todo') e.waitUntil(guardaTodo());
});
