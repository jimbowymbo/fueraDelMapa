// Bucle de juego e interfaz: cursor contextual de dos botones, bolsa de inventario con arrastre,
// diálogos por árbol, guardado y carga. Todo el contenido llega de public/datos y public/arte.
import { decodificaPNG, type Imagen } from './png';
import { Render, Sprite, Sombra, ANCHO, ALTO, K, LIGERO } from './render';
import { Capa2D } from './capa2d';
import { Caminos } from './caminos';
import { Efectos, type Efecto } from './efectos';
import { Audio, TARJETAS, type DatosAudio } from './audio';
import { actualizaPartida, aplicar, clave, cumple, entrarInicial, estadoInicial, iconoDe, nombreDe, opcionesVisibles, posicion, rayo } from '../logica/logica';
import type { Accion, ActorDef, Datos, Dir, Estado, Evento, Pantalla, Paso, Punto, Plano } from '../logica/tipos';

import { analiza, objetivo, claveMeta, type Meta } from '../logica/pistas';
import { viajes, haceViaje, type Viaje } from '../logica/viaje';
import { mezclaMundo } from '../logica/mundo';
import { deforma, fotograma, nuevoEstado, type Anim, type EstadoAnim } from './anim';
/** Lo que avanza una rueda de Elio cada vez: dos radios y medio (media separación de más, para que se note). */
const GIRO_RUEDA = (112.5 * Math.PI) / 180;
interface Actor { arte: string; sombra?: Sombra; pies?: { s: Sombra; d: [number, number, number] }[]; an: EstadoAnim; respira: number; id: string; sp: Sprite; x: number; y: number; dir: Dir; anim: string; t: number; anims: Record<string, Anim>; color: number; base?: number; fijo: boolean; hablando: boolean; escala?: number; zoom: number; pintado: boolean; voltea?: boolean; bote?: number; /** figura etérea: segundos desde que apareció */ etT?: number;
  /** De piedra (petrificado): p = cuánto (0..1), giro en radianes, centro (cx, cy) y escala fijados por la animación de caída. */ piedra?: { p: number; giro: number; cx: number; cy: number; e: number; dx: number } }
interface Espera { t: number; res: () => void; saltable: boolean }
const HUECOS = 4, CLAVE_GUARDADO = 'fdm.partida', CLAVE_PREFS = 'fdm.prefs';

const FONDO = 0.5;
const BW_CTX = 22; // ancho lógico de la zona de toque de cada icono del menú de toque (los iconos quedan a 6 de distancia)
/** Cursor de salida que apunta hacia donde va el camino: «flecha» del punto, o por su posición (borde izquierdo, derecho, de abajo; si no, hacia el fondo). */
function flechaSalida(p: Punto): string {
  const f = p.flecha; if (f) return f === 'der' ? 'salir' : 'salir_' + f;
  const [x, y, w, h] = p.rect;
  if (x <= 4 && w <= 90) return 'salir_izq'; if (x + w >= 316 && w <= 90) return 'salir'; if (y + h >= 196 && h <= 50) return 'salir_abajo'; return 'salir_arriba';
}
/** ¿Mirar cambia el estado (pone variables, da objetos…) además de hablar? Una salida así abre en táctil el menú mirar / salir:
 *  si el toque la cruzara sin más, no habría forma de mirarla (umbral: «bajar» pone borde_visto, que pide el peón). */
const mirarCambia = (cs: Punto['mirar']): boolean => cs.some((c) => 'entonces' in c ? mirarCambia(c.entonces) || mirarCambia(c.sino ?? []) : !('decir' in c));
export class Juego {
  r!: Render; capa!: Capa2D; spCapa!: Sprite; audio!: Audio; datos!: Datos;
  private man: Record<string, any> = {}; private imgs = new Map<string, Imagen>(); private textos: Record<string, Record<string, string>> = {};
  private hablantes: Record<string, number> = {}; private ui: Record<string, number> = {}; private paleta: number[][] = [];
  idioma = 'es'; estado!: Estado; private vista = { inv: [] as string[], vars: {} as Record<string, boolean> };
  modo: 'carga' | 'titulo' | 'intro' | 'juego' | 'menu' | 'creditos' = 'carga'; ocupado = false; rapido = false;
  /** Recorrido automático de revisión: recibe lo que pasa (rutas, textos, pantallas) y puede pausar el juego mientras captura. */
  sonda: ((tipo: string, d: unknown) => unknown) | null = null; sinActores = false;
  private pantalla!: Pantalla; private cam!: Caminos; private escena: Sprite[] = []; private sombras: Sombra[] = []; private condicionales: { sp: Sprite; si?: string; aparece?: boolean; visto?: boolean; vuelo?: NonNullable<Pantalla['decorado']>[number]['vuelo']; retira?: { x: number; y: number; base: number } }[] = []; private retiradas: { sp: Sprite; t: number; r: { x: number; y: number; base: number } }[] = []; private tiras: { sp: Sprite; n: number; fps: number; t: number }[] = []; private muestras = new Map<string, Sprite>(); private vuelos: { sp: Sprite; t: number; v: NonNullable<NonNullable<Pantalla['decorado']>[number]['vuelo']> }[] = []; private apariciones: { sp: Sprite; t: number }[] = []; private vigias: { cx: number; si: string; b: Sprite; f: Sprite; paso: number; t: number }[] = [];
  private actores = new Map<string, Actor>(); private elio!: Actor; private fx = new Efectos(); private datosFx: Record<string, Efecto[]> = {}; private fxMonta: (l: Efecto[]) => void = () => {}; private fxClave: string | null = null; private luzClave = -1;
  private raton = { x: 160, y: 100 }; private llevando: string | null = null; bolsa = false; private pulsado: { x: number; y: number; obj: string } | null = null;
  private acto: { num: string; nombre: string; ilustrada?: boolean } | null = null;
  private esperas: Espera[] = []; private bocadillo: { lineas: string[]; x: number; y: number; color: number } | null = null;
  private primerPlano: Imagen | null = null; private cartel: string[] | null = null; private aviso: { t: string; hasta: number } | null = null;
  private ruta: [number, number][] = []; private finRuta: ((ok: boolean) => void) | null = null; private ficha = 0;
  private resaltar = false; private verHasta = 0; private toque: { t: number; x: number; y: number; largo: boolean; obj: string | null; movido: boolean } | null = null;
  /** Menú de toque (pantallas táctiles): al tocar algo se elige entre mirarlo y usarlo/cogerlo/hablar. */
  private ctx: { x: number; y: number; bajo?: number; nombre: string; ops: { ico: string; f: () => void }[] } | null = null; private sub: 'guardar' | 'cargar' | 'salir' | 'tarjeta' | null = null; private claveGuardada: string | null = null; private ahora = 0; private tactil = false; private cursorHasta = 0; private sinBotas = false; private finVisto = false;

  /** Pantalla de carga (index.html): avisa de cada archivo que llega mientras arranca, con sus bytes. */
  alTraer: ((u: string, bytes: number) => void) | null = null;
  /** Lista de archivos que se van a traer al arrancar (la pantalla de carga calcula con ella el total). */
  alPrevisto: ((urls: string[]) => void) | null = null;
  /** Opciones que se añaden al final del menú del título (p. ej. «Instalar el juego», ver src/instala.ts). */
  opcionesTitulo: (() => { k: string; f: () => void }[]) | null = null;
  /** Pasar partidas a otro dispositivo (src/partidas.ts): opciones al final de los menús de guardar y cargar. */
  partidas: { exporta: () => void; importa: () => void } | null = null;
  /** Mapa del cuaderno (src/mapa.ts): se abre con el botón del cuaderno, la tecla M o mirando el cuaderno tras copiar la ruta del poste. */
  mapa: { abre: () => void } | null = null;
  /** Pantallas pisadas en esta partida (para el mapa) y las que el mapa ya ha dibujado (las demás salen con la animación de tinta). Van en la partida guardada. */
  visitadas = new Set<string>(); enMapa = new Set<string>();
  /** Trae un archivo del juego (suelto o de la versión empaquetada). */
  trae: (u: string) => Promise<ArrayBuffer> = async (u) => (await fetch(u)).arrayBuffer();
  constructor(private lienzo: HTMLCanvasElement) {}
  T(k: string, ...a: string[]) { let s = this.textos[this.idioma]?.[k] ?? k; a.forEach((v, i) => (s = s.replace('%' + (i + 1), v))); return s; }

  async carga() {
    // Versión publicada: arte y datos van juntos en paq-N.png (los bytes de cada archivo son píxeles) con su índice paq.json.
    const idx: Record<string, [number, number, number]> | null = await fetch('paq.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const paq = new Map<number, Promise<Uint8Array>>();
    const trae0 = async (u: string): Promise<ArrayBuffer> => { const e = idx?.[u]; if (!e) return (await fetch(u)).arrayBuffer(); if (!paq.has(e[0])) paq.set(e[0], fetch(`paq-${e[0]}.png`).then((r) => r.arrayBuffer()).then(decodificaPNG).then((i) => i.d)); const d = await paq.get(e[0])!; return d.slice(e[1], e[1] + e[2]).buffer; };
    const trae = async (u: string) => { const b = await trae0(u); if (this.modo === 'carga') this.alTraer?.(u, b.byteLength); return b; };
    const json = async (u: string) => JSON.parse(new TextDecoder().decode(await trae(u))); this.json = json; this.trae = trae0;
    const [man, pal, juego, objetos, es, en, audio] = await Promise.all([json('arte/manifiesto.json'), json('arte/paleta.json'), json('datos/juego.json'), json('datos/objetos.json'), json('datos/textos/es.json'), json('datos/textos/en.json'), json('datos/audio.json')]);
    this.datosFx = await json('datos/efectos.json').catch(() => ({}));
    this.pistasPropias = await json('datos/pistas.json').catch(() => ({}));
    this.man = man; this.textos = { es, en }; this.hablantes = juego.hablantes; this.ui = pal.ui; this.paleta = pal.colores;
    this.datos = { inicio: juego.inicio, genericos: juego.genericos, objetos, pantallas: {}, dialogos: {} };
    await Promise.all([
      ...juego.pantallas.map(async (p: string) => (this.datos.pantallas[p] = await json(`datos/pantallas/${p}.json`))),
      ...juego.dialogos.map(async (d: string) => (this.datos.dialogos[d] = await json(`datos/dialogos/${d}.json`))),
    ]);
    mezclaMundo(this.datos, await json('datos/mundo.json'), this.textos); // el mundo reacciona: comentarios de los PNJ y epílogo en Nadaquever
    // Los fondos de las pantallas y de la intro (dos tercios del peso) se traen cuando hacen falta, no al arrancar:
    // al arrancar solo van los del título y de la primera pantalla. Las herramientas automáticas (navigator.webdriver) lo cargan todo, como antes.
    this.traeImg = async (id) => { this.imgs.set(id, await decodificaPNG(await trae('arte/' + man[id].archivo))); };
    const todo = navigator.webdriver && !location.search.includes('perezoso');
    if (!todo) {
      for (const p of Object.values(this.datos.pantallas)) for (const id of this.fondosDe(p.id)) this.perezosos.add(id);
      for (const id of Object.keys(man)) if (id.startsWith('fondo_intro_') || id.startsWith('fondo_acto') || id.startsWith('pnj_')) this.perezosos.add(id);
      for (const id of ['elio_capa', 'elio_escudo', 'elio_capa_escudo', 'elio_desc', 'elio_desc_capa', 'elio_desc_escudo', 'elio_desc_capa_escudo']) for (const x of this.hojasDe(id)) this.perezosos.add(x);
      for (const id of [...this.fondosDe('mojon'), ...this.fondosDe(estadoInicial(this.datos).pantalla)]) this.perezosos.delete(id);
    }
    const ya = Object.keys(man).filter((id) => !this.perezosos.has(id));
    this.alPrevisto?.(ya.map((id) => 'arte/' + man[id].archivo));
    await Promise.all(ya.map((id) => this.traeImg(id)));
    this.r = new Render(this.lienzo, pal.colores, Object.values(pal.ciclos) as [number, number][]); if (pal.dinamico) this.r.dyn = pal.dinamico;
    this.capa = new Capa2D({ img: this.img('fuente'), celda: man.fuente.celda, glifos: man.fuente.glifos }, this.ui.negro);
    this.spCapa = this.r.sprite(this.capa.img); this.spCapa.pon(0, 0, 100000); this.r.fueraDePrevia(this.spCapa.malla);
    this.audio = new Audio(audio as DatosAudio); this.audio.trae = trae; this.audio.cumple = (c) => cumple(this.estado, c);
    try { const ff = new FontFace('Titulo', await trae('fuentes/luckiest-guy.woff2')); await ff.load(); document.fonts.add(ff); } catch { /* sin letra de imprenta: se usa la de píxel */ }
    try { const p = JSON.parse(localStorage.getItem(CLAVE_PREFS) ?? '{}'); if (p.idioma) this.idioma = p.idioma; if (p.sonido === false) this.audio.activo = false; if (TARJETAS.includes(p.tarjeta)) this.audio.ponTarjeta(p.tarjeta); if (p.imagen === 'llenar') { this.r.modoImagen = 'llenar'; this.r.ajusta(); } } catch { /* sin preferencias */ }
    this.alTitulo();
    if (!this.hayPartida()) void this.asegura(Object.keys(this.man).filter((id) => id.startsWith('fondo_intro_'))).catch(() => {}); // la intro, que es lo primero que verá
    this.r.alFase = (n, ms) => this.diag(`FASE ${n} ${ms.toFixed(0)}ms`); this.diag(`arranque ${__BUILD__} ${location.search} ligero=${LIGERO} gpu=${this.gpu()}`);
    this.lienzo.addEventListener('webglcontextlost', () => { this.diag('WEBGL PERDIDO'); this.activaLigero(); });
    this.lienzo.addEventListener('webglcontextrestored', () => { this.diag('webgl restaurado'); this.r.ajusta(); this.r.reparte(); });
    document.addEventListener('visibilitychange', () => this.diag('visibilidad ' + document.visibilityState));
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 300) this.diag(`tarea larga ${e.duration.toFixed(0)}ms`); }).observe({ entryTypes: ['longtask'] }); } catch { /* sin longtask */ }
    this.eventos(); let previo = performance.now();
    const cuadro = (t: number) => { const dt = Math.min(0.1, (t - previo) / 1000); previo = t; this.actualiza(dt); requestAnimationFrame(cuadro); };
    requestAnimationFrame(cuadro);
  }
  /** Vuelve a la pantalla de título (al arrancar y con «Salir al título»). */
  private alTitulo() {
    this.estado = estadoInicial(this.datos); this.llevando = null; this.ocupado = false; this.esperas = []; this.bocadillo = null; this.cartel = null; this.bolsa = false; this.sub = null; this.claveGuardada = null; this.ficha++;
    this.montaPantalla('mojon', null); this.elio.sp.visible = false; this.modo = 'titulo'; this.fondoTitulo(); this.audio.musica('menu');
  }
  private img(id: string) { const i = this.imgs.get(id); if (!i) throw new Error('arte desconocido o sin cargar: ' + id); return i; }
  // ------------------------------------------------------------ carga bajo demanda de fondos
  private perezosos = new Set<string>(); private enCamino = new Map<string, Promise<void>>(); private traeImg: (id: string) => Promise<void> = async () => {};
  /** Fondo de una pantalla y su versión con rótulos en inglés, si la hay. */
  private fondosDe(pantalla: string) {
    const pa = this.datos.pantallas[pantalla], f = pa?.fondo; if (!f) return [];
    const hojas = (pa.actores ?? []).flatMap((a) => [a.arte, a.arteSi?.arte].filter((x): x is string => !!x && /^pnj_/.test(x)).flatMap((x) => this.hojasDe(x))); // hojas de los PNJ de la pantalla (y sus versiones reducidas)
    return [f, f + '_en', pa.mascara, ...hojas].filter((id) => id && this.man[id]);
  }
  /** Memoria en el móvil: de los fondos y máscaras que se bajan bajo demanda solo se conservan los de la pantalla actual, las últimas visitadas y sus vecinas; el resto se suelta (también de la GPU). Sin esto, una partida larga (o la intro, que trae 8 ilustraciones) acababa matando la pestaña. */
  private recientes: string[] = [];
  private libera(actual: string) {
    this.recientes = [actual, ...this.recientes.filter((x) => x !== actual)].slice(0, 5);
    const guarda = new Set<string>(); for (const id of [...this.recientes, ...Object.keys(this.datos.pantallas[actual]?.entradas ?? {})]) for (const f of this.fondosDe(id)) guarda.add(f);
    for (const id of this.perezosos) { if (!/^(fondo|mascara|pnj)_/.test(id) || guarda.has(id)) continue; const i = this.imgs.get(id); if (!i) continue; this.r.libera(i); this.imgs.delete(id); }
  }
  /** Trae (si no estaban) estas imágenes; si falla la red, se reintenta la próxima vez que se pidan. */
  asegura(ids: string[]): Promise<void> {
    return Promise.all(ids.filter((id) => !this.imgs.has(id)).map((id) => {
      let p = this.enCamino.get(id); if (!p) { p = this.traeImg(id).finally(() => this.enCamino.delete(id)); this.enCamino.set(id, p); } return p;
    })).then(() => {});
  }
  /** Como asegura, pero sin rendirse: si la red falla (p. ej. sin conexión y sin la pantalla guardada), avisa «Cargando...» y reintenta. */
  private async aseguraSiempre(ids: string[]) { for (;;) { try { await this.asegura(ids); return; } catch { this.avisa('ui.cargando'); await new Promise((r) => setTimeout(r, 3000)); } } }
  /** Adelanta en segundo plano los fondos de las pantallas vecinas (las que tienen entrada hacia esta). */
  private adelanta(pantalla: string) { const p = this.datos.pantallas[pantalla]; if (p) void this.asegura(Object.keys(p.entradas).flatMap((v) => this.fondosDe(v))).catch(() => {}); }

  // ------------------------------------------------------------ pantalla
  /** La pantalla de título sustituye la escena por la ilustración de inicio. */
  private fondoTitulo() {
    if (!this.man.fondo_inicio) return;
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.vigias = []; for (const a of this.actores.values()) a.sp.visible = false; this.actores.clear(); for (const s of this.sombras) s.quita(); this.sombras = [];
    this.r.paletaFondo(this.man.fondo_inicio.pal); const s = this.r.sprite(this.img('fondo_inicio')); s.pon(0, 0, -1); this.escena.push(s);
  }
  private montaPantalla(id: string, desde: string | null, pos?: { x: number; y: number; dir: Dir }) {
    this.subida = null; this.tramoEsc = null; this.ordenEsc = null;
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.tiras = []; this.vuelos = []; this.retiradas = []; this.vigias = []; this.muestras.clear(); this.actores.clear(); for (const s of this.sombras) s.quita(); this.sombras = [];
    const p = (this.pantalla = this.datos.pantallas[id]); this.cam = new Caminos(this.img(p.mascara)); this.adelanta(id); this.libera(id);
    const pon = (arte: string, x: number, y: number, orden: number) => { const s = this.r.sprite(this.img(arte)); s.iluminado = true; this.conPaleta(s, arte); s.pon(x, y, orden); this.escena.push(s); return s; };
    const fo = this.idioma !== 'es' && this.man[p.fondo + '_' + this.idioma] ? p.fondo + '_' + this.idioma : p.fondo; // rótulos traducidos
    this.luzClave = -1; this.aplicaLuz(p, null); const sf = this.r.fondo(this.img(fo)); sf.pon(0, 0, -1); this.escena.push(sf); this.angulos = {}; for (const id in p.ruedas?.lista) this.angulos[id] = this.estado && cumple(this.estado, p.ruedas!.abiertas) ? GIRO_RUEDA : 0;
    this.fxMonta = (l) => this.fx.monta(this.r, sf, this.palLuz, [...l, ...Object.entries(p.ruedas?.lista ?? {}).map(([id, q]) => ({ t: 'gira', rect: q.rect, v: 0, a: this.angulos[id] }))]); this.fxClave = null;
    for (const c0 of p.capas ?? []) { const c = this.idioma !== 'es' && this.man[c0 + '_' + this.idioma] ? c0 + '_' + this.idioma : c0, m = this.man[c]; pon(c, m.x, m.y, m.base); }
    this.vigias = (p.vigias?.lista ?? []).map((v, i) => ({ cx: v.cx, si: p.vigias!.si, b: pon(v.b, v.x, v.y, v.base), f: pon(v.f, v.x, v.y, v.base), paso: 0, t: i * 0.8 }));
    for (const d of p.decorado ?? []) {
      let sp: Sprite;
      if (d.anima) { const im = this.img(d.arte); sp = this.r.sprite(im, im.w / K / d.anima.n, im.h / K); sp.iluminado = true; this.conPaleta(sp, d.arte); sp.pon(d.x, d.y, d.base ?? d.y + im.h / K); this.escena.push(sp); this.tiras.push({ sp, ...d.anima, t: 0 }); }
      else sp = pon(d.arte, d.x, d.y, d.base ?? d.y + this.img(d.arte).h / K);
      if (d.muestra) { sp.visible = false; this.muestras.set(d.arte, sp); }
      else this.condicionales.push({ sp, si: d.si, aparece: d.aparece, vuelo: d.vuelo, retira: d.retira ? { x: d.x, y: d.y, base: d.base ?? d.y + this.img(d.arte).h / K } : undefined });
    }
    this.montaDisco(p); this.montaEspejos(p);
    for (const q of p.puntos) if (q.sprite) this.condicionales.push({ sp: pon(q.sprite.arte, q.sprite.x, q.sprite.y, q.sprite.base ?? q.sprite.y + this.img(q.sprite.arte).h / K), si: q.si });
    for (const a of p.actores ?? []) { const ac = this.creaActor(this.estado && a.arteSi && cumple(this.estado, a.arteSi.si) ? { ...a, arte: a.arteSi.arte } : a); if (a.si) this.condicionales.push({ sp: ac.sp, si: a.si }); }
    const e = pos ?? p.entradas[desde ?? 'inicio'] ?? Object.values(p.entradas)[0];
    this.elio = this.creaActor({ id: 'elio', arte: this.arteElio(), x: e.x, y: e.y, color: this.hablantes.elio }, false); this.elio.dir = e.dir;
    this.r.reparte(); // colores de los personajes y objetos de esta pantalla, con su luz
    this.ruta = []; this.refresca(); this.audio.musica(p.musica ?? null, p.id);
  }
  /** Hojas pintadas con paleta propia: pasan al bloque dinámico (Elio pesa más: está en todas las pantallas). */
  private conPaleta(s: Sprite, arte: string) { const m = this.man[arte]; if (m?.pintado && m.pal) s.paleta(m.pal, arte.startsWith('elio') ? 2 : 1); }
  /** Hoja de Elio según lo que lleva puesto (capa y escudo de héroe, hasta que sube a la diligencia). Las hojas vestidas se traen
   *  cuando hacen falta; mientras llegan, la de siempre. */
  private arteElio(): string {
    const v = this.vista?.vars ?? this.estado?.vars ?? {}, viste = !v.llegada;
    const id = 'elio' + (v.descalzo && !v.paso_pasarelas ? '_desc' : '') + (viste && v.lleva_capa ? '_capa' : '') + (viste && v.lleva_escudo ? '_escudo' : '');
    if (id === 'elio' || !this.man[id]) return 'elio'; // descalzo: el fango se quedó con una bota hasta que Elio se calza la vieja
    const faltan = this.hojasDe(id).filter((x) => !this.imgs.has(x));
    if (faltan.length) { void this.asegura(faltan).then(() => this.refresca()).catch(() => {}); return 'elio'; }
    return id;
  }
  /** Una hoja y sus versiones reducidas. */
  private hojasDe(id: string): string[] { return [id, ...((this.man[id]?.niveles ?? []) as [number, string][]).map(([, n]) => n)]; }
  private creaActor(a: ActorDef, fijo = true): Actor {
    const m = this.man[a.arte], sp = this.r.sprite(this.img(a.arte), m.fw, m.fh); sp.iluminado = true; this.conPaleta(sp, a.arte); this.escena.push(sp);
    for (const [L, id] of (m.niveles ?? []) as [number, string][]) { const im = this.imgs.get(id); if (im) sp.niveles.push({ L, img: im, tex: this.r.texIndices(im) }); }
    const ac: Actor = { etT: a.etereo ? (this.estado && cumple(this.estado, a.si) ? 99 : 0) : undefined, voltea: a.espejo, arte: a.arte, id: a.id, sp, x: a.x, y: a.y, dir: 'abajo', anim: 'quieto', t: 0, anims: m.anims, color: a.color, base: a.base, fijo, hablando: false, escala: a.escala, zoom: m.zoom ?? 1, pintado: !!m.pintado, an: nuevoEstado(), respira: m.respira ?? (m.pintado ? 0.009 : 0) };
    sp.escalaVista = this.escalaEn(a.y) * (a.escala ?? 1) * ac.zoom; // para repartir los colores según lo que ocupa
    // sombra a los pies, salvo en los que no pisan el suelo (gárgolas en la pared, fantasma) o ya vienen pintados con su sombra (en el fondo o en la hoja)
    if (!a.etereo && !/gargola|fantasma|cara_|orsolo_taller|parroquiano_taberna|^pnj_dragona_tesoro$|^pnj_funcionario$|^pnj_vera_pasarelas$/.test(a.arte)) {
      const nueva = () => { const s = this.r.sombra(); this.sombras.push(s); return s; };
      if (a.sombras) ac.pies = a.sombras.map((d) => ({ s: nueva(), d })); else ac.sombra = nueva();
    }
    this.actores.set(a.id, ac);
    if (a.piedra && this.estado && cumple(this.estado, a.piedra.si)) this.yaEstatua(ac, a); // raccord: al volver siguen en el suelo
    return ac;
  }
  // ------------------------------------------------------------ estatuas (gárgolas petrificadas que caen de sus repisas)
  /** Centro de la figura girada `giro` para que su punto más bajo toque el suelo en `suelo` (caja del dibujo, no de la celda). */
  private centroApoyado(a: Actor, giro: number, e: number, suelo: number) {
    const m = this.marco(a), w = a.sp.fw * e, h = a.sp.fh * e, s = Math.sin(giro), c = Math.cos(giro); let bajo = -Infinity;
    for (const x of [(m.l - 0.5) * w, (m.r - 0.5) * w]) for (const y of [(m.t - 0.5) * h, 0.5 * h]) bajo = Math.max(bajo, x * s + y * c);
    return suelo - bajo;
  }
  /** Medio ancho de la figura girada (para que Elio la rodee). */
  private medioAncho(a: Actor, giro: number, e: number) {
    const m = this.marco(a), w = a.sp.fw * e, h = a.sp.fh * e, s = Math.sin(giro), c = Math.cos(giro); let mx = 0;
    for (const x of [(m.l - 0.5) * w, (m.r - 0.5) * w]) for (const y of [(m.t - 0.5) * h, 0.5 * h]) mx = Math.max(mx, Math.abs(x * c - y * s));
    return mx;
  }
  private yaEstatua(ac: Actor, d: ActorDef) {
    const q = d.piedra!, e = this.escalaEn(q.y) * (ac.escala ?? 1) * ac.zoom, giro = (q.giro * Math.PI) / 180;
    ac.x = q.x; ac.y = q.y; ac.base = q.y; ac.hablando = false; ac.sp.piedra = 1;
    ac.piedra = { p: 1, giro, cx: q.x, cy: this.centroApoyado(ac, giro, e, q.y), e, dx: 0 };
  }
  /** Fotogramas que avanzan con el reloj del juego: cada función recibe dt y devuelve true al terminar. */
  private animaciones: ((dt: number) => boolean)[] = [];
  private anima(f: (dt: number) => boolean) { if (this.rapido) { f(1e9); return Promise.resolve(); } return new Promise<void>((res) => this.animaciones.push((dt) => { const fin = f(dt); if (fin) res(); return fin; })); }
  private temblor = 0;
  /** Se vuelven de piedra desde los pies, se tambalean y caen al suelo; golpe, polvo y temblor. Quedan como estatuas. */
  private async estatuas(ids: string[]) {
    const lista = ids.map((id) => [this.actores.get(id), this.pantalla.actores?.find((x) => x.id === id)] as const).filter((v): v is [Actor, ActorDef] => !!v[0] && !!v[1]?.piedra);
    if (this.rapido) { for (const [ac, d] of lista) this.yaEstatua(ac, d); return; }
    this.audio.toca('piedra');
    await Promise.all(lista.map(([ac, d], k) => this.caeEstatua(ac, d, k * 0.45)));
  }
  private caeEstatua(ac: Actor, d: ActorDef, retraso: number) {
    const q = d.piedra!, e0 = this.escalaEn(ac.y) * (ac.escala ?? 1) * ac.zoom, e1 = this.escalaEn(q.y) * (ac.escala ?? 1) * ac.zoom;
    const giroF = (q.giro * Math.PI) / 180, lado = Math.sign(q.giro || q.x - ac.x || 1), giroAire = lado * Math.min(Math.abs(giroF), 0.5);
    const cx0 = ac.x, cy0 = ac.y - (ac.sp.fh * e0) / 2, G = 560;
    const cyAire = this.centroApoyado(ac, giroAire, e1, q.y), T = Math.sqrt((2 * Math.max(4, cyAire - cy0)) / G);
    const vuelca = Math.abs(giroF - giroAire) > 0.05, TP = 1.0, TT = 0.5, TV = 0.42;
    ac.hablando = false; ac.piedra = { p: 0, giro: 0, cx: cx0, cy: cy0, e: e0, dx: 0 }; const pz = ac.piedra;
    let t = -retraso, golpe = false, fin = false;
    return this.anima((dt) => {
      if (dt > 1e8) { this.yaEstatua(ac, d); return true; }
      t += Math.min(dt, 0.05); if (t < 0) return false;
      if (t < TP) { pz.p = t / TP; pz.dx = t > TP * 0.55 ? Math.sin(t * 70) * 0.35 : 0; } // la piedra sube desde los pies; tiembla al cerrarse
      else if (t < TP + TT) { const k = (t - TP) / TT; pz.p = 1; pz.dx = 0; pz.giro = lado * (Math.sin(k * Math.PI * 2) * 0.05 + k * k * 0.12); } // se tambalea en la repisa y se inclina
      else if (t < TP + TT + T) { const k = (t - TP - TT) / T, g0 = lado * 0.12; pz.e = e0 + (e1 - e0) * k; pz.giro = g0 + (giroAire - g0) * k; pz.cx = cx0 + (q.x - cx0) * k; pz.cy = cy0 + 0.5 * G * (t - TP - TT) ** 2; ac.base = 500; }
      else {
        if (!golpe) { golpe = true; pz.e = e1; pz.giro = giroAire; pz.cx = q.x; pz.cy = cyAire; ac.base = q.y; this.audio.toca('derrumbe'); this.temblor = Math.max(this.temblor, 2.2); this.fx.estallido(q.x, q.y, this.medioAncho(ac, giroAire, e1) * 1.6, 1); }
        const k = Math.min(1, (t - TP - TT - T) / TV);
        if (vuelca && k < 1) { pz.giro = giroAire + (giroF - giroAire) * k * k; pz.cy = this.centroApoyado(ac, pz.giro, e1, q.y); pz.cx = q.x + lado * 3 * k * k; }
        else if (!fin) { fin = true; this.yaEstatua(ac, d); if (vuelca) { this.audio.toca('sello'); this.temblor = Math.max(this.temblor, 1.2); this.fx.estallido(q.x + lado * this.medioAncho(ac, giroF, e1) * 0.5, q.y, this.medioAncho(ac, giroF, e1), 0.6); } }
        if (fin && t > TP + TT + T + TV + 0.6) return true; // deja asentarse el polvo antes de seguir
      }
      return false;
    });
  }
  // ------------------------------------------------------------ ruedas que gira Elio (Pantalla.ruedas)
  private angulos: Record<string, number> = {};
  private async rueda(id: string) {
    const rs = this.pantalla.ruedas; if (!rs) return;
    const lista = Object.entries(rs.lista), el = this.elio;
    const gira = (ids: string[], hasta: number, s: number) => {
      const desde = ids.map((i) => this.angulos[i]); let t = 0;
      return this.anima((dt) => { t = Math.min(1, t + dt / s); const k = t * t * (3 - 2 * t); ids.forEach((i, n) => { this.angulos[i] = desde[n] + (hasta - desde[n]) * k; this.fx.angulo(rs.lista[i].rect, this.angulos[i]); }); return t >= 1; });
    };
    if (id === 'vuelven') { await gira(lista.map(([i]) => i), 0, 0.8); return; }
    if (id === 'fin') { if (this.subida) await this.baja(); return; }
    const q = rs.lista[id]; if (!q) return;
    // los pies de las ruedas quedan fuera del suelo pisable: va como en una escalera
    const alli: Paso = [q.pie[0], q.pie[1], this.escalaEn(q.pie[1]), q.pie[1]]; // el 4.º número: detrás de lo que haya delante (el dintel)
    if (!this.subida) await this.sube([alli]);
    else { const de: Paso = [el.x, el.y, this.escalaEn(el.y)]; this.subida = [this.subida[0], alli]; this.ordenEsc = q.pie[1]; if (!this.rapido) await this.recorre([de, alli]); }
    if (this.rapido) this.apareceAl(alli);
    el.dir = 'der'; el.anim = 'coger'; el.t = 0;
    await gira([id], this.angulos[id] + GIRO_RUEDA, 1.1);
    el.anim = 'quieto';
  }
  private apareceAl(p: Paso) { this.elio.x = p[0]; this.elio.y = p[1]; }
  // ------------------------------------------------------------ espejos giratorios (Pantalla.espejos)
  /** Sprites de los espejos, el fotograma en que está cada uno, los trozos del rayo de luz y sus colores (índices de la paleta del fondo). */
  private espejos: { sp: Record<string, Sprite>; cuadro: Record<string, number>; rayos: Sprite[]; luz: number[]; roja: number[] } | null = null;
  private rayoImg: Record<string, Imagen> = {};
  private montaEspejos(p: Pantalla) {
    this.espejos = null; const e = p.espejos; if (!e) return;
    const pal = (this.man[p.fondo]?.pal ?? []) as number[][], cerca = (c: number[]) => { let m = Infinity, k = 1; pal.forEach((q, i) => { const d = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (d < m) { m = d; k = i + 1; } }); return k; };
    const q = (this.espejos = { sp: {} as Record<string, Sprite>, cuadro: {} as Record<string, number>, rayos: [] as Sprite[], luz: [cerca([255, 250, 225]), cerca([246, 214, 140]), cerca([214, 160, 84])], roja: [cerca([255, 200, 170]), cerca([226, 110, 70]), cerca([150, 60, 40])] });
    for (const [id, x] of Object.entries(e.lista)) {
      const m = this.man[x.arte], s = this.r.sprite(this.img(x.arte), m.fw, m.fh); s.iluminado = true; this.escena.push(s); s.pon(m.x, m.y, x.base); q.sp[id] = s;
      this.ponCuadro(id, (this.estado ? posicion(this.estado, e, id) : 0) * m.pasos);
    }
    this.pintaRayo();
  }
  private ponCuadro(id: string, n: number) { const q = this.espejos!, x = this.pantalla.espejos!.lista[id], m = this.man[x.arte]; q.cuadro[id] = ((n % m.n) + m.n) % m.n; q.sp[id].cuadro(q.cuadro[id], 0); }
  /** Un trozo de rayo: imagen de 1 x 7 píxeles (borde, halo, centro) estirada de (x0, y0) a (x1, y1). */
  private trozoRayo(x0: number, y0: number, x1: number, y1: number, orden: number, cols: number[]) {
    const clave = cols.join(','); let img = this.rayoImg[clave];
    if (!img) { const [a, b, c] = cols; img = this.rayoImg[clave] = { w: 4, h: 7, d: new Uint8Array([c, c, c, c, b, b, b, b, a, a, a, a, a, a, a, a, a, a, a, a, b, b, b, b, c, c, c, c]) }; }
    const s = this.r.sprite(img); this.escena.push(s); s.pon(0, 0, orden);
    const L = Math.hypot(x1 - x0, y1 - y0), g = Math.atan2(y1 - y0, x1 - x0), h = 7 / K, co = Math.cos(g), si = Math.sin(g);
    s.malla.scale.set(Math.max(0.01, L), h, 1); s.malla.rotation.z = g; s.malla.position.set(x0 + (h / 2) * si, y0 - (h / 2) * co, 0);
    return s;
  }
  /** Dibuja el recorrido de la luz; con `roja`, el último trozo (el que llega a la puerta) sale rojo: la puerta lo rechaza.
   *  Cada trozo va por delante de los dos espejos que une (y de lo que esté más al fondo que ellos), por detrás de lo que esté más cerca. */
  private pintaRayo(roja = false) {
    const q = this.espejos, e = this.pantalla.espejos; if (!q || !e) return;
    for (const s of q.rayos) { s.quita(); this.escena = this.escena.filter((x) => x !== s); } q.rayos = [];
    const pos = (id: string) => Math.round(q.cuadro[id] / this.man[e.lista[id].arte].pasos) % e.lista[id].objetivos.length;
    const punto = (id: string): [number, number, number] => (id === 'puerta' ? [...e.puerta, 128] : id === 'pudo' ? [...e.pudo, 151] : [...e.lista[id].cristal, e.lista[id].base]);
    let [x0, y0, b0] = [...e.origen, 131]; const pts = rayo(e, pos).map(punto);
    pts.forEach(([x1, y1, b1], i) => { q.rayos.push(this.trozoRayo(x0, y0, x1, y1, Math.max(b0, b1) + 0.5, roja && i === pts.length - 1 ? q.roja : q.luz)); [x0, y0, b0] = [x1, y1, b1]; });
  }
  private async giraEspejo(ev: Extract<Evento, { t: 'espejos' }>) {
    const q = this.espejos, e = this.pantalla.espejos; if (!q || !e) return;
    const m = (id: string) => this.man[e.lista[id].arte], P = m(ev.id).pasos;
    const giro = (id: string, desde: number, pasos: number, T: number) => { let t = 0; return this.anima((dt) => { t = Math.min(1, t + dt / T); this.ponCuadro(id, desde + Math.round(pasos * t)); this.pintaRayo(); return t >= 1; }); };
    this.audio.toca('rueda'); await giro(ev.id, ev.desde * P, ((ev.hasta - ev.desde + e.lista[ev.id].objetivos.length) % e.lista[ev.id].objetivos.length) * P, 0.55);
    this.ponCuadro(ev.id, ev.hasta * P); this.pintaRayo();
    if (ev.fin === 'abre') { this.audio.toca('barrera'); this.temblor = Math.max(this.temblor, 1.2); await this.espera(700, false); return; }
    if (ev.fin === 'rechaza') {
      for (let i = 0; i < 3; i++) { this.pintaRayo(true); await this.espera(160, false); this.pintaRayo(); await this.espera(120, false); }
      this.audio.toca('sello'); this.temblor = Math.max(this.temblor, 0.8);
      await Promise.all(Object.keys(e.lista).map((id) => { const n = e.lista[id].objetivos.length, c = q.cuadro[id], vuelta = (n * m(id).pasos - c) % (n * m(id).pasos); return vuelta ? giro(id, c, vuelta, 0.7) : Promise.resolve(); }));
      for (const id of Object.keys(e.lista)) this.ponCuadro(id, 0); this.pintaRayo();
    }
  }
  // ------------------------------------------------------------ puerta redonda (Pantalla.disco)
  private disco: { d: NonNullable<Pantalla['disco']>; camara: Sprite; disco: Sprite; llave?: Sprite; cerrojos: Sprite[]; ofrenda?: Sprite; premio?: Sprite; base: number } | null = null;
  private montaDisco(p: Pantalla) {
    this.disco = null; const d = p.disco; if (!d) return;
    const pon = (arte: string) => { const s = this.r.sprite(this.img(arte)); s.visible = false; this.escena.push(s); return s; }, base = 1; // por delante del fondo y detrás de todo lo demás
    const enPie = (o: { arte: string; x: number; y: number } | undefined, orden: number) => { if (!o) return undefined; const s = pon(o.arte); s.pon(o.x - s.fw / 2, o.y - s.fh, orden); return s; };
    const q = (this.disco = { d, base, camara: pon(d.camara), premio: enPie(d.premio, base + 0.05), disco: pon(d.arte), cerrojos: (d.cerrojos?.en ?? []).map(() => pon(d.cerrojos!.arte)), llave: d.llave && pon(d.llave.arte), ofrenda: enPie(d.ofrenda, base + 0.4) });
    q.camara.ponGirado(d.x, d.y, base, 1, 0); q.disco.recorta(d.x, d.y, d.r); q.premio?.recorta(d.x, d.y, d.r); for (const s of [q.disco, q.llave, ...q.cerrojos]) s?.suave();
  }
  /** Coloca el disco: hundido (0..1), rodado (0..1) y girado en el sitio (0..1). */
  private ponDisco(hundido: number, rodado: number, girado = 1) {
    const q = this.disco!, d = q.d, e = 1 - 0.05 * hundido; q.camara.visible = q.disco.visible = true;
    q.disco.ponGirado(d.x + d.dx * rodado, d.y, q.base + 0.1, e, (d.giro ?? 0) * girado + (d.dx * rodado) / (d.r * e)); // rueda sin patinar
  }
  /** La puerta ya abierta, con lo que se dejó delante y, si aún no está en la bolsa, lo que hay dentro. */
  private discoAbierto() {
    const q = this.disco!; this.ponDisco(1, 1); if (q.llave) q.llave.visible = false; for (const s of q.cerrojos) s.visible = false;
    if (q.ofrenda) q.ofrenda.visible = true; if (q.premio) q.premio.visible = !this.vista.inv.includes(q.d.premio!.obj);
  }
  private async mueveDisco(fase: true | 'ofrenda' | 'premio') {
    const q = this.disco; if (!q) return; const d = q.d;
    if (fase === 'ofrenda') { if (q.ofrenda) q.ofrenda.visible = true; this.audio.toca('pluma'); await this.espera(500, false); return; }
    if (fase === 'premio') {
      if (!d.premio) return; await this.andar(d.premio.ir[0], d.premio.ir[1]); this.elio.dir = 'arriba';
      this.elio.anim = 'coger'; this.elio.t = 0; await this.espera(450, false); if (q.premio) q.premio.visible = false; this.audio.toca('coger'); return;
    }
    if (this.rapido) { this.discoAbierto(); return; }
    const suave = (v: number) => v * v * (3 - 2 * v), tramo = (T: number, f: (k: number) => void) => { let t = 0; return this.anima((dt) => { t += Math.min(dt, 0.05); f(Math.min(1, t / T)); return t >= T; }); };
    this.ponDisco(0, 0, 0); q.camara.visible = false;
    q.cerrojos.forEach((s, i) => { s.visible = true; s.ponGirado(d.cerrojos!.en[i][0], d.cerrojos!.en[i][1], q.base + 0.2, 1, 0); });
    const ll = q.llave;
    if (ll) { // sale de la bolsa, entra en el ojo y da media vuelta
      this.vista.inv = this.vista.inv.filter((o) => o !== d.llave!.obj); ll.visible = true;
      this.audio.toca('sello'); await tramo(0.35, (k) => ll.ponGirado(d.x, d.y, q.base + 0.3, 1.5 - 0.5 * suave(k), 0));
      await this.espera(250, false); this.audio.toca('rueda'); await tramo(0.8, (k) => ll.ponGirado(d.x, d.y, q.base + 0.3, 1, Math.PI * suave(k)));
    }
    // los cerrojos se recogen uno tras otro, en el sentido del giro
    for (let i = 0; i < q.cerrojos.length; i++) {
      const s = q.cerrojos[i], [x, y] = d.cerrojos!.en[i]; this.audio.toca('puerta'); this.temblor = Math.max(this.temblor, 0.5);
      await tramo(0.2, (k) => s.ponGirado(x, y, q.base + 0.2, Math.max(0.05, 1 - k), (Math.PI / 2) * k)); s.visible = false;
    }
    if (ll) { this.audio.toca('coger'); ll.visible = false; this.vista.inv = [...this.estado.inv]; await this.espera(350, false); } // Elio lo recupera antes de que el disco se mueva
    if (d.giro) { this.audio.toca('rueda'); await tramo(1.4, (k) => { this.temblor = Math.max(this.temblor, 0.4); this.ponDisco(0, 0, suave(k)); }); this.audio.toca('sello'); await this.espera(250, false); }
    // el disco se hunde en la pared y rueda a un lado
    if (q.premio) q.premio.visible = true;
    this.audio.toca('piedra'); this.temblor = 1.5; await tramo(0.6, (k) => this.ponDisco(suave(k), 0));
    this.audio.toca('derrumbe'); await tramo(2.2, (k) => { this.temblor = Math.max(this.temblor, 0.6); this.ponDisco(1, suave(k)); });
    this.audio.toca('sello'); this.temblor = 2; this.discoAbierto(); await this.espera(500, false);
  }
  /** Escala a la altura y: recta de (y0, e0) a (y1, e1); con «tramos» ([[y, e], ...] entre y0 e y1) va por tramos rectos (fondos cuya perspectiva no es una sola recta). */
  private escalaEn(y: number) { const e = this.pantalla.escala, P: [number, number][] = [[e.y0, e.e0], ...(e.tramos ?? []), [e.y1, e.e1]];
    if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [ya, ea] = P[i - 1], [yb, eb] = P[i]; return ea + (eb - ea) * ((y - ya) / Math.max(1e-6, yb - ya)); } return P[P.length - 1][1]; }
  /** Colores del fondo y luz de los personajes bajo una luz de estado (Pantalla.luces); null = la luz normal de la pantalla. */
  private palLuz: number[][] | undefined;
  private aplicaLuz(p: Pantalla, m: number[] | null) {
    const pal = this.man[p.fondo]?.pal as number[][] | undefined, l = p.luz ?? [1, 1, 1];
    this.palLuz = m && pal ? pal.map((c) => c.map((v, k) => Math.min(255, Math.round(v * m[k])))) : pal;
    this.r.paletaFondo(this.palLuz); this.r.luzPersonajes(m ? l.map((v, k) => v * m[k]) : p.luz);
  }
  private refresca() { const s = { ...this.estado, inv: this.vista.inv, vars: this.vista.vars }; if (this.disco && cumple(s, this.disco.d.si)) this.discoAbierto(); this.cambiaHojas(s); this.cam.suelos = (this.pantalla.suelos ?? []).filter((q) => cumple(s, q.si)).map((q) => q.pol); for (const c of this.condicionales) { const v = cumple(s, c.si); if (v && !c.sp.visible && c.aparece) { c.sp.aparece = 0; this.apariciones.push({ sp: c.sp, t: 0 }); } if (!v && c.visto && c.vuelo && !this.rapido) this.echaAVolar(c.vuelo); if (!v && c.visto && c.retira && !this.rapido) { c.visto = false; this.retiradas.push({ sp: c.sp, t: 0, r: c.retira }); continue; } if (this.retiradas.some((q) => q.sp === c.sp)) continue; c.sp.visible = v; c.visto = v; }
    const li = (this.pantalla.luces ?? []).findIndex((e) => cumple(s, e.si)); if (li !== this.luzClave && (this.luzClave !== -1 || li !== -1)) { this.aplicaLuz(this.pantalla, li < 0 ? null : this.pantalla.luces![li].luz); this.r.reparte(); this.fxClave = null; } this.luzClave = li; const l = this.datosFx[this.pantalla.id] ?? [], k = l.map((e) => (cumple(s, e.si) ? 1 : 0)).join(''); if (k !== this.fxClave) { this.fxClave = k; this.fxMonta(l.filter((e) => cumple(s, e.si))); } }
  /** Comando `travesia`: a negro, todos a bordo, y la barca se aleja haciéndose pequeña con ellos dentro. La pantalla se rehace al salir. */
  private async travesia() {
    const d = this.pantalla.travesia, otro = d && this.actores.get(d.pasajero.id);
    if (!d || !otro || this.rapido) return;
    await this.funde(0);
    const capa = (arte: string, orden: number) => { const m = this.man[arte], s = this.r.sprite(this.img(arte)); s.iluminado = true; this.conPaleta(s, arte); s.pon(m.x, m.y, orden); this.escena.push(s); return { s, x: m.x as number, y: m.y as number }; };
    capa(d.agua, 0); const barca = capa(d.barca, 1), borda = capa(d.borda, 3);
    const c0: [number, number] = [barca.x + barca.s.fw / 2, barca.y + barca.s.fh * 0.75]; // la línea de flotación, hacia el centro
    const gente = [{ a: this.elio, en: d.elio }, { a: otro, en: d.pasajero.en }].map(({ a, en }) => ({ a, en, e: this.escalaEn(en[1]) * (a.escala ?? 1) }));
    this.elio.dir = 'arriba'; this.elio.anim = 'quieto'; this.ruta = [];
    for (const g of gente) { g.a.base = 2; g.a.sombra?.quita(); g.a.sombra = undefined; for (const p of g.a.pies ?? []) p.s.quita(); g.a.pies = undefined; }
    const coloca = (f: number) => {
      const s = 1 + (d.escala - 1) * f, cx = c0[0] + (d.destino[0] - c0[0]) * f, cy = c0[1] + (d.destino[1] - c0[1]) * f;
      const en = (x: number, y: number): [number, number] => [cx + (x - c0[0]) * s, cy + (y - c0[1]) * s];
      for (const p of [barca, borda]) { const [x, y] = en(p.x, p.y); p.s.pon(x, y, p.s.malla.renderOrder, s); }
      for (const g of gente) { [g.a.x, g.a.y] = en(g.en[0], g.en[1]); g.a.escala = (g.e * s) / this.escalaEn(g.a.y); }
    };
    coloca(0); this.audio.toca('agua'); await this.funde(1);
    await this.espera(500, false);
    const T = 5; let t = 0;
    await this.anima((dt) => { t = Math.min(T, t + dt); const f = t / T; coloca(f * f * (3 - 2 * f)); return t >= T; });
  }
  /** La pieza que desaparece sale volando (Pantalla.decorado.vuelo): aletea por su curva y se va de la pantalla. */
  private echaAVolar(v: NonNullable<NonNullable<Pantalla['decorado']>[number]['vuelo']>) {
    const im = this.img(v.arte), sp = this.r.sprite(im, im.w / K / v.n, im.h / K); sp.iluminado = true; this.escena.push(sp); this.vuelos.push({ sp, t: 0, v });
    this.mueveVuelo(this.vuelos[this.vuelos.length - 1], 0);
  }
  private mueveVuelo(q: (typeof this.vuelos)[number], dt: number) {
    q.t += dt; const k = Math.min(1, q.t / q.v.s), u = k * k * (2 - k); // arranca despacio
    let p = q.v.pts; while (p.length > 1) p = p.slice(1).map((b, i) => [p[i][0] + (b[0] - p[i][0]) * u, p[i][1] + (b[1] - p[i][1]) * u] as [number, number]);
    q.sp.cuadro(Math.floor(q.t * q.v.fps) % q.v.n, 0); q.sp.pon(p[0][0] - q.sp.fw / 2, p[0][1] - q.sp.fh / 2, 500); q.sp.visible = k < 1;
  }
  /** Actores con `arteSi`: si la condición cambió, la misma figura pasa a la otra hoja en el sitio (posición, dirección y habla se conservan). */
  private cambiaHojas(s: Parameters<typeof cumple>[0]) {
    let cambio = false;
    const pares: [Actor, string][] = [];
    for (const a of this.pantalla.actores ?? []) { const ac = a.arteSi && this.actores.get(a.id); if (ac && a.arteSi) pares.push([ac, cumple(s, a.arteSi.si) ? a.arteSi.arte : a.arte]); }
    if (this.elio && this.actores.get('elio') === this.elio) pares.push([this.elio, this.arteElio()]); // vestido de héroe: capa y escudo
    for (const [ac, quiere] of pares) { if (quiere === ac.arte || !this.man[quiere]) continue; this.ponHoja(ac, quiere); cambio = true; }
    if (cambio) this.r.reparte();
  }
  /** La misma figura pasa a otra hoja en el sitio (posición, dirección y habla se conservan). */
  private ponHoja(ac: Actor, quiere: string) {
    const m = this.man[quiere], viejo = ac.sp, sp = this.r.sprite(this.img(quiere), m.fw, m.fh); sp.iluminado = true; this.conPaleta(sp, quiere);
    for (const [L, id] of (m.niveles ?? []) as [number, string][]) { const im = this.imgs.get(id); if (im) sp.niveles.push({ L, img: im, tex: this.r.texIndices(im) }); }
    sp.visible = viejo.malla.visible; sp.escalaVista = this.escalaEn(ac.y) * (ac.escala ?? 1) * (m.zoom ?? 1); viejo.quita(); this.escena = this.escena.map((x) => (x === viejo ? sp : x));
    for (const c of this.condicionales) if (c.sp === viejo) c.sp = sp;
    Object.assign(ac, { arte: quiere, sp, anims: m.anims, zoom: m.zoom ?? 1, pintado: !!m.pintado, an: nuevoEstado() });
  }
  /** Un PNJ cruza andando hasta (x, y), con la hoja de andar si la hay, un bote al paso y mirando hacia donde va (las hojas de PNJ miran a la izquierda).
   *  Al llegar recupera su hoja y su orientación de siempre; si entra por una puerta, aparece en «desde». */
  private async camina(id: string, x: number, y: number, desde?: [number, number], arte?: string) {
    const ac = this.actores.get(id); if (!ac) return;
    const hoja = ac.arte, voltea = ac.voltea, def = this.pantalla.actores?.find((a) => a.id === id);
    if (desde) { ac.x = desde[0]; ac.y = desde[1]; }
    if (arte && this.man[arte] && arte !== hoja) { await this.asegura(this.hojasDe(arte)).catch(() => {}); if (this.imgs.has(arte)) { this.ponHoja(ac, arte); this.r.reparte(); } }
    ac.sp.visible = true; if (ac.sombra) ac.sombra.visible = true;
    const x0 = ac.x, y0 = ac.y, dist = Math.hypot(x - x0, y - y0), v = 40, T = dist / v; let t = 0;
    ac.voltea = x > x0;
    await this.anima((dt) => { t = Math.min(T, t + dt); const f = T ? t / T : 1; ac.x = x0 + (x - x0) * f; ac.y = y0 + (y - y0) * f; ac.bote = t < T ? Math.abs(Math.sin(t * Math.PI * 2.4)) * 1.6 : 0; return t >= T; });
    ac.bote = 0;
    if (ac.arte !== hoja) { this.ponHoja(ac, hoja); this.r.reparte(); }
    ac.voltea = def && Math.hypot((def.x ?? x) - x, (def.y ?? y) - y) < 3 ? def.espejo : x > x0;
  }
  /** Escena corta: oculta los actores, enseña cada plano (hoja con sus pies en x, y) y los devuelve; lo que quede lo dicen los comandos siguientes. */
  private async pelicula(planos: Plano[], oculta: string[] = []) {
    if (this.rapido) return;
    await this.asegura(planos.flatMap((q) => (q.n ? [q.arte] : this.hojasDe(q.arte)))).catch(() => {});
    const ocultos = oculta.map((id) => this.actores.get(id)).filter((a): a is Actor => !!a && a.sp.malla.visible);
    for (const a of ocultos) { a.sp.visible = false; if (a.sombra) a.sombra.visible = false; }
    for (const q of planos) {
      const m = q.n ? undefined : this.man[q.arte]; if ((!m && !q.n) || !this.imgs.has(q.arte)) continue;
      const im = this.img(q.arte), sp = m ? this.r.sprite(im, m.fw, m.fh) : this.r.sprite(im, im.w / K / q.n!, im.h / K); sp.iluminado = true; this.conPaleta(sp, q.arte); this.escena.push(sp);
      if (q.sonido) this.audio.toca(q.sonido);
      const T = q.ms / 1000, cuadros = q.cuadros ?? [0], an = (m?.anims as Record<string, Anim> | undefined)?.quieto ?? { fila: 0, col: 0 }; let t = 0;
      await this.anima((dt) => {
        t = Math.min(T, t + dt); const f = T ? t / T : 1, x = q.x + ((q.a?.[0] ?? q.x) - q.x) * f, y = q.y + ((q.a?.[1] ?? q.y) - q.y) * f;
        const e = m ? this.escalaEn(y) * (q.s ?? 1) * (m.zoom ?? 1) : 1, bote = q.bote && t < T ? Math.abs(Math.sin(t * Math.PI * 3)) * 1.6 : 0;
        sp.escalaVista = e; sp.cuadro((an.col ?? 0) + cuadros[Math.floor(t * (q.fps ?? 4)) % cuadros.length], an.fila);
        sp.pon(x - (sp.fw / 2) * e, y - sp.fh * e - bote, q.orden ?? y, e, q.espejo); return t >= T;
      });
      sp.quita(); this.escena = this.escena.filter((s) => s !== sp);
    }
    for (const a of ocultos) { a.sp.visible = true; if (a.sombra) a.sombra.visible = true; }
  }
  private sincronizaVista() { this.vista = { inv: [...this.estado.inv], vars: { ...this.estado.vars } }; this.refresca(); }
  private puntos(): Punto[] { const s = { ...this.estado, inv: this.vista.inv, vars: this.vista.vars }; return this.pantalla.puntos.filter((p) => cumple(s, p.si)); }

  // ------------------------------------------------------------ esperas y representación de eventos
  private espera(ms: number, saltable = true) { if (this.rapido) return Promise.resolve(); return new Promise<void>((res) => this.esperas.push({ t: this.ahora + ms / 1000, res, saltable })); }
  private clic() { if (this.rapido) return Promise.resolve(); return new Promise<void>((res) => this.esperas.push({ t: Infinity, res, saltable: true })); }
  private salta() { const s = this.esperas.filter((e) => e.saltable); this.esperas = this.esperas.filter((e) => !e.saltable); s.forEach((e) => e.res()); }
  private async funde(a: number) { const de = this.r.brillo; for (let i = 1; i <= 6; i++) { this.r.brillo = de + ((a - de) * i) / 6; await this.espera(25, false); } this.r.brillo = a; }

  /** Caja visible de un personaje en pantalla (lógicos): x0, y0 (cabeza), x1, y1 (pies). */
  private cajaActor(a: Actor): [number, number, number, number] {
    const e = a.pintado ? this.escalaEn(a.y) * (a.escala ?? 1) * a.zoom : (a.escala ?? this.escalaEn(a.y));
    if (a.pintado) { const m = this.marco(a), fw = a.sp.fw * e, fh = a.sp.fh * e, mw = Math.max(Math.abs(m.l - 0.5), Math.abs(m.r - 0.5)) * fw; return [a.x - mw, a.y - fh * (1 - m.t), a.x + mw, a.y]; }
    const w = 24 * e, h = 46 * e; return [a.x - w / 2, a.y - h, a.x + w / 2, a.y];
  }
  /** Lados izquierdo y derecho de la figura dibujada de un actor si estuviera en (x, y). */
  private ladosActor(a: Actor, x = a.x, y = a.y): [number, number] {
    const e = a.pintado ? this.escalaEn(y) * (a.escala ?? 1) * a.zoom : (a.escala ?? this.escalaEn(y));
    if (!a.pintado) return [x - 8 * e, x + 8 * e];
    const m = this.marco(a), fw = a.sp.fw * e; let l = (m.l - 0.5) * fw, r = (m.r - 0.5) * fw;
    if (!a.fijo && a.dir === 'izq') [l, r] = [-r, -l];
    return [x + l, x + r];
  }
  /** Sitio para hablar con un PNJ: Elio no se le pega ni se le superpone (Jimbo, 10 dic). Deja un hueco entre las dos
   *  figuras dibujadas; si el «ir» del punto está más cerca, lo aleja por el mismo lado (o por el otro) sobre suelo pisable. */
  apartado(pnj: Actor, x: number, y: number): [number, number] {
    if (Math.abs(y - pnj.y) > 30) return [x, y];
    const [pl, pr] = this.ladosActor(pnj), [el, er] = this.ladosActor(this.elio, 0, y), medio = Math.max(-el, er) * 0.8, hueco = 5 * this.escalaEn(y);
    const lado = x === pnj.x ? (this.elio.x >= pnj.x ? 1 : -1) : x > pnj.x ? 1 : -1;
    const lim = (s: number) => (s > 0 ? pr + hueco + medio : pl - hueco - medio), basta = (s: number, v: number) => (s > 0 ? v >= lim(s) : v <= lim(s));
    if (basta(lado, x)) return [x, y];
    for (const s of [lado, -lado]) for (let d = 0; d <= 40; d += 2) { const v = lim(s) + s * d; if (v > 4 && v < 316 && this.cam.pisable(v, y)) return [v, y]; }
    return [x, y];
  }
  /** Márgenes transparentes de la figura en reposo (fracciones de la celda): arriba, izquierda y derecha. Así la caja es la del dibujo y no la de la celda. */
  private marcos = new Map<string, { t: number; l: number; r: number }>();
  private marco(a: Actor) {
    const arte = a.arte; let m = this.marcos.get(arte); if (m) return m;
    m = { t: 0.08, l: 0.22, r: 0.78 }; const img = this.imgs.get(arte), man = this.man[arte];
    if (img && man) {
      const an = man.anims ?? {}, q = an.quieto ?? an.quieto_abajo ?? Object.values(an)[0] ?? { col: 0, fila: 0 }, cw = man.fw * K, ch = man.fh * K, x0 = (q.col ?? 0) * cw, y0 = (q.fila ?? 0) * ch;
      let t = ch, l = cw, r = 0;
      for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x += 2) if (img.d[(y0 + y) * img.w + x0 + x] > 0) { if (y < t) t = y; if (x < l) l = x; if (x > r) r = x; }
      if (r > l) m = { t: t / ch, l: l / cw, r: r / cw };
    }
    this.marcos.set(arte, m); return m;
  }
  /** Dónde va el texto de un diálogo: encima de la cabeza de quien habla, sin tapar la cara de nadie; si no cabe encima, al lado libre. */
  private sitioTexto(ac: Actor | undefined, an: number, alto: number): [number, number, boolean] {
    const m = this.r.margen, x0 = 4 + m.x + an / 2, x1 = ANCHO - 4 - m.x - an / 2, ymin = 4 + m.y, ymax = ALTO - 14 - m.y - alto;
    if (!ac) return [160, Math.max(ymin, 40 - alto), false];
    const caja = this.cajaActor(ac), cabezas = [...this.actores.values()].filter((o) => o.sp.malla.visible).map((o) => { const c = this.cajaActor(o); return [c[0], c[1] - 2, c[2], c[1] + (c[3] - c[1]) * 0.3] as const; });
    const tapa = (x: number, y: number) => cabezas.some((c) => x - an / 2 < c[2] && x + an / 2 > c[0] && y < c[3] && y + alto > c[1]);
    const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const cands: [number, number][] = [];
    const yArriba = caja[1] - 3 - alto;
    for (const dx of [0, -0.5, 0.5, -1, 1]) cands.push([lim(ac.x + dx * an, x0, x1), lim(yArriba, ymin, ymax)]);
    for (let y = yArriba - 11; y >= ymin; y -= 11) cands.push([lim(ac.x, x0, x1), y]);
    const ancho = caja[2] - caja[0], yLado = lim(caja[1], ymin, ymax);
    cands.push([lim(caja[0] - 4 - an / 2, x0, x1), yLado], [lim(caja[2] + 4 + an / 2, x0, x1), yLado], [lim(ac.x - ancho - an / 2, x0, x1), yLado + 22]);
    let ok = cands.find(([x, y]) => !tapa(x, y));
    if (!ok) { // escena llena (cabezas casi en el techo): el sitio libre más cercano a la cabeza de quien habla, también por debajo de los personajes
      let mejor = Infinity; const cx = ac.x, cy = caja[1];
      for (let y = ymin; y <= ymax; y += 4) for (let x = x0; x <= x1; x += 6) if (!tapa(x, y)) { const d = Math.hypot(x - cx, (y + alto / 2 - cy) * 1.5); if (d < mejor) { mejor = d; ok = [x, y]; } }
    }
    return ok ? [ok[0], ok[1], false] : [cands[0][0], cands[0][1], true];
  }
  private async di(quien: string, clave: string) {
    const ac = this.actores.get(quien), t = this.T(clave), lineas = this.capa.parte(t, 190);
    const an = Math.max(...lineas.map((l) => this.capa.ancho(l))), alto = lineas.length * 11;
    const pos = this.sitioTexto(ac, an, alto);
    this.bocadillo = { lineas, x: pos[0], y: pos[1], color: this.hablantes[quien] ?? this.ui.blanco };
    if (ac) ac.hablando = true;
    if (ac && ac !== this.elio && ac.sp.malla.visible && this.elio && this.elio.anim !== 'andar' && Math.abs(ac.x - this.elio.x) > 6) this.elio.dir = ac.x > this.elio.x ? 'der' : 'izq'; // Elio mira a quien le habla
    if (this.sonda) await this.sonda('decir', { quien, clave, texto: t, caja: [pos[0] - an / 2, pos[1], an, alto], tapa: pos[2], caras: [...this.actores.values()].filter((o) => o.sp.malla.visible).map((o) => ({ id: o.id, caja: this.cajaActor(o) })) });
    await this.espera(Math.max(1400, t.length * 65));
    if (ac) ac.hablando = false; this.bocadillo = null;
  }
  /** Subidas por escaleras dibujadas: Elio recorre los puntos (x, y, escala total) fuera del suelo pisable y se hace pequeño arriba. */
  private subida: Paso[] | null = null; private tramoEsc: { a: Paso; b: Paso } | null = null;
  /** Orden de dibujo de Elio mientras está en una escalera (subiendo, arriba o bajando): el 4.º número de un punto, o la y del pie. */
  private ordenEsc: number | null = null;
  private async recorre(pts: Paso[]) {
    const el = this.elio;
    for (let i = 1; i < pts.length; i++) {
      this.tramoEsc = { a: pts[i - 1], b: pts[i] }; this.ruta = [[pts[i][0], pts[i][1]]];
      await new Promise<boolean>((res) => { this.finRuta = res; });
    }
    this.tramoEsc = null; el.anim = 'quieto';
  }
  /** Llegada por una escalera dibujada: Elio aparece arriba y la baja hasta la entrada. Devuelve cómo bajarla tras el fundido. */
  private porEscalera(desde: string) {
    const e = this.pantalla.entradas[desde], pts = e?.escalera;
    if (!pts?.length || this.rapido) return null;
    this.apareceEn(pts[0].slice(0, 3) as number[]); this.ordenEsc = pts.find((p) => p[3] !== undefined)?.[3] ?? e.y;
    return async () => {
      await this.recorre([...pts, [e.x, e.y, this.escalaEn(e.y)]]);
      this.apareceEn([e.x, e.y]); this.elio.dir = e.dir;
    };
  }
  private async sube(pts: Paso[]) {
    const el = this.elio, ini: Paso = [el.x, el.y, this.escalaEn(el.y) * (el.escala ?? 1)];
    this.subida = [ini, ...pts]; this.ordenEsc = pts.find((p) => p[3] !== undefined)?.[3] ?? el.y; if (this.rapido) return;
    await this.recorre(this.subida);
  }
  /** Elio aparece en (x, y) sin andar. Con escala total, queda con ella; sin ella vuelve a la natural de la pantalla y se cierra la subida. */
  private apareceEn(pos: number[]) {
    const el = this.elio; el.x = pos[0]; el.y = pos[1]; this.ruta = [];
    if (pos[2] !== undefined) { el.escala = pos[2] / this.escalaEn(el.y); this.ordenEsc = el.y; } else { el.escala = undefined; this.subida = null; this.ordenEsc = null; }
  }
  private async baja() {
    const s = this.subida; this.subida = null; if (!s) return;
    if (!this.rapido) await this.recorre([...s].reverse());
    this.ordenEsc = null; const el = this.elio; el.x = s[0][0]; el.y = s[0][1]; el.escala = undefined; el.dir = 'abajo';
  }
  private async representa(ev: Evento[]) {
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i];
      if (e.t === 'decir') await this.di(e.quien, e.clave);
      else if (e.t === 'inv') this.vista.inv = e.inv;
      else if (e.t === 'refrescar') { this.vista.vars = e.vars; this.refresca(); }
      else if (e.t === 'ir') { const listo = this.aseguraSiempre(this.fondosDe(e.pantalla)); await this.funde(0); await listo; this.sincronizaVistaParcial(); this.montaPantalla(e.pantalla, e.desde); const bajada = this.porEscalera(e.desde); this.visitadas.add(e.pantalla); const sigue = ev[i + 1]; if (sigue?.t === 'cartel' && /^acto\d/.test(sigue.clave) && this.man.menu_ui) this.acto = { num: '', nombre: '', ilustrada: true }; /* la tarjeta de acto sale antes que la pantalla: negro, sin parpadeo */ await this.funde(1); await bajada?.(); if (this.sonda) await this.sonda('pantalla', this.foto()); }
      else if (e.t === 'sonido') this.audio.toca(e.id);
      else if (e.t === 'primerplano') { this.primerPlano = this.img(e.arte); await this.clic(); this.primerPlano = null; }
      else if (e.t === 'anim' && e.id === 'quieto') this.elio.anim = 'quieto';
      else if (e.t === 'anim') { // coger, o la pose de héroe (que se queda puesta hasta que anda o un «anim: quieto»)
        const el = this.elio; if (e.id !== 'coger' && el.dir === 'arriba') el.dir = 'abajo';
        const an = el.anims[e.id + '_' + (el.dir === 'izq' ? 'der' : el.dir)]; el.anim = an ? e.id : 'coger'; el.t = 0;
        await this.espera(an?.una ? (((an.clave ?? an.n) + 0.5) / (an.fps ?? 12)) * 1000 : 320, false); if (!an?.una) el.anim = 'quieto'; }
      else if (e.t === 'sube') await this.sube(e.pts);
      else if (e.t === 'baja') await this.baja();
      else if (e.t === 'salta') this.apareceEn(e.pos);
      else if (e.t === 'esperar') await this.espera(e.ms);
      else if (e.t === 'travesia') await this.travesia();
      else if (e.t === 'muestra') for (const [arte, sp] of this.muestras) sp.visible = arte === e.arte;
      else if (e.t === 'estatua') await this.estatuas(e.ids);
      else if (e.t === 'disco') await this.mueveDisco(e.fase);
      else if (e.t === 'rueda') await this.rueda(e.id);
      else if (e.t === 'espejos') await this.giraEspejo(e);
      else if (e.t === 'camina') await this.camina(e.id, e.x, e.y, e.desde, e.arte);
      else if (e.t === 'pelicula') await this.pelicula(e.planos, e.oculta);
      else if (e.t === 'muerte') { this.audio.musica('muerte'); this.r.tinte = [1, 0.35, 0.35]; this.cartel = ['', ...this.capa.parte(this.T(e.clave), 240), '', this.T('ui.muerte')]; await this.clic(); this.cartel = null; this.r.tinte = [1, 1, 1]; this.audio.musica(this.pantalla.musica ?? null, this.pantalla.id); }
      else if (e.t === 'cartel' && /^acto\d/.test(e.clave) && this.man.menu_ui) { // pantalla de acto: se pasa con un clic o un toque
        const fa = 'fondo_' + e.clave, il = this.man[fa] ? (this.idioma !== 'es' && this.man[fa + '_' + this.idioma] ? fa + '_' + this.idioma : fa) : null;
        let sp: Sprite | null = null;
        this.acto = { num: '', nombre: '', ilustrada: true }; // tapa la pantalla de juego (negro) ya, antes de cargar la ilustración: sin parpadeo
        this.diag('acto: pido ilustración'); if (il) { try { await this.asegura([il]); this.diag('acto: ilustración bajada'); sp = this.r.sprite(this.img(il)); this.r.paletaFondo(this.man[fa].pal); sp.pon(0, 0, 1e6); this.diag('acto: sprite creado'); } catch { sp = null; this.diag('acto: fallo ilustración'); } } // ilustración con el estilo del título (herramientas/actos.py)
        this.diag('acto ' + e.clave); this.acto = { num: this.T(`cartel.${e.clave}.1`), nombre: this.T(`cartel.${e.clave}.2`), ilustrada: !!sp }; this.audio.toca('fanfarria'); await this.espera(6000); this.acto = null; this.diag('acto fin');
        if (sp) { sp.quita(); this.r.paletaFondo(this.man[this.pantalla.fondo]?.pal); }
      }
      else if (e.t === 'cartel') { this.cartel = this.lineasCartel(e.clave); await this.clic(); this.cartel = null; }
      else if (e.t === 'fin' && e.final === 'epilogo') { this.cartel = null; await this.creditos(); if (this.rapido) this.alTitulo(); return; } // fin del epílogo: créditos y título
      else if (e.t === 'fin' && e.final && this.estado.vars.epilogo) { await this.final(e.final, true); } // sigue: el epílogo entra en Nadaquever con el siguiente «ir»
      else if (e.t === 'fin' && e.final) { await this.final(e.final); return; }
      else if (e.t === 'fin' && !this.finVisto) { this.finVisto = true; await this.espera(300, false); this.cartel = [this.T('ui.fin1'), '', this.T('ui.fin2'), this.T('ui.fin3')]; await this.clic(); this.cartel = null; }
    }
    this.sincronizaVista();
  }
  /** Líneas `<clave>.1`, `<clave>.2`... que existan en los textos. */
  private lineasCartel(clave: string) { if (this.T(`cartel.${clave}.1`) !== `cartel.${clave}.1`) clave = `cartel.${clave}`; const r: string[] = []; for (let i = 1; this.T(`${clave}.${i}`) !== `${clave}.${i}`; i++) r.push(...(i === 1 ? [this.T(`${clave}.${i}`)] : ['', ...this.capa.parte(this.T(`${clave}.${i}`), 240)])); return r; }
  /** Final con nombre: música propia, páginas del final, créditos y vuelta al título. */
  ultimoFinal: string | null = null; private cartelAbajo = false;
  /** Con `epilogo`, tras las páginas del final no van los créditos: cartel del epílogo y se vuelve a jugar (en Nadaquever). */
  private async final(id: string, epilogo = false) {
    this.ultimoFinal = id; const il = this.man['fondo_final_' + id];
    await this.funde(0); this.audio.musica('final_' + id);
    if (il) { for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.vigias = []; for (const a of this.actores.values()) a.sp.visible = false; this.actores.clear(); for (const s of this.sombras) s.quita(); this.sombras = []; this.elio.sp.visible = false; this.bocadillo = null;
      this.r.paletaFondo(il.pal); const s = this.r.sprite(this.img('fondo_final_' + id)); s.pon(0, 0, -1); this.escena.push(s); this.cartelAbajo = true; }
    else this.r.tinte = [0.25, 0.25, 0.3];
    await this.funde(1);
    this.cartel = [this.T(`final.${id}.titulo`)]; await this.clic();
    for (let i = 1; this.T(`final.${id}.${i}`) !== `final.${id}.${i}`; i++) { this.cartel = [this.T(`final.${id}.titulo`), ...this.capa.parte(this.T(`final.${id}.${i}`), 280)]; await this.clic(); }
    if (epilogo) { this.cartel = null; this.cartelAbajo = false; await this.funde(0); for (const s of this.escena) s.quita(); this.escena = []; this.r.tinte = [1, 1, 1]; await this.funde(1);
      this.cartel = this.lineasCartel('epilogo'); await this.clic(); this.cartel = null; return; }
    this.cartel = null; await this.creditos(); this.cartelAbajo = false; this.r.tinte = [1, 1, 1];
    if (this.rapido) this.alTitulo();
  }
  /** Créditos finales: líneas `creditos.N` que suben sobre negro con la música «creditos». Prefijos: «#» rótulo grande,
   *  «*» cargo, «~» nota pequeña; texto suelto = nombre; vacío = hueco. Mantener pulsado acelera; Esc, Intro, clic derecho
   *  o «Salir» vuelven al título. Al terminar, la última línea se queda en el centro hasta un clic (o 15 s). */
  private cred: { items: { t: string; tipo: string; y: number }[]; s: number; max: number; listo: number; fin: () => void } | null = null; private apretado = false;
  async creditos() {
    if (this.rapido) return;
    const ficha = ++this.ficha; await this.funde(0); if (ficha !== this.ficha) return;
    const items: { t: string; tipo: string; y: number }[] = []; let y = 0;
    for (let i = 1; this.T(`creditos.${i}`) !== `creditos.${i}`; i++) {
      const v = this.T(`creditos.${i}`), tipo = v === '' ? 'hueco' : v[0] === '#' ? 'gran' : v[0] === '*' ? 'cargo' : v[0] === '~' ? 'nota' : 'nombre', t = tipo === 'nombre' ? v : v.slice(1).trim();
      if (tipo === 'hueco') { y += 16; continue; }
      if (tipo === 'gran') { items.push({ t, tipo, y }); y += 22; continue; }
      if (items.length && (tipo === 'nota' || (tipo === 'cargo' && items[items.length - 1].tipo !== 'cargo'))) y += tipo === 'nota' ? 5 : 9;
      for (const l of this.capa.parte(t, tipo === 'nota' ? 250 : 290)) { items.push({ t: l, tipo, y }); y += 11; }
    }
    const ult = items[items.length - 1];
    this.bocadillo = null; this.ctx = null; this.bolsa = false; this.sub = null; this.modo = 'creditos'; this.audio.musica('creditos');
    await new Promise<void>((res) => { this.cred = { items, s: 0, max: ALTO + (ult?.y ?? 0) - 90, listo: 0, fin: res }; void this.funde(1); });
    this.cred = null; await this.funde(0); this.alTitulo(); await this.funde(1);
  }
  private cierraCreditos() { const c = this.cred; if (c) { this.cred = null; c.fin(); } }
  /** «Créditos» desde el título. */
  private async verCreditos() { await this.creditos(); }
  /** Registro de diagnóstico (móvil): guarda en localStorage las últimas líneas con memoria y estado. Si la pestaña se cae, el registro de la sesión anterior sale en el panel de depuración (cinco toques arriba a la izquierda del título). */
  /** Red de seguridad: si la GPU pierde el contexto WebGL (se colgó), se guarda el registro, se recuerda en este dispositivo el modo ligero y se recarga una vez; así el juego se puede jugar aunque falten efectos. */
  private activaLigero() {
    if (LIGERO) return;
    try { localStorage.setItem('fdm_ligero', '1'); localStorage.setItem('fdm_diag_crash', JSON.stringify(this.diagLog)); } catch { /* sin almacenamiento */ }
    try { if (sessionStorage.getItem('fdm_recarga')) return; sessionStorage.setItem('fdm_recarga', '1'); } catch { /* sin sessionStorage */ }
    location.reload();
  }
  private gpu() { try { const g = this.r.gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : String(g.getParameter(g.RENDERER)); } catch { return '?'; } }
  private diagLog: string[] = []; private diagPrevio: string[] = JSON.parse(localStorage.getItem('fdm_diag') ?? '[]'); private diagT = 0; private diagFot = 0; private diagMax = 0; private diagUlt = performance.now(); private diagT0 = performance.now();
  private diag(ev: string) {
    try {
      const pm = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; let mb = 0; for (const i of this.imgs.values()) mb += i.d.byteLength;
      this.diagLog.push(`${((performance.now() - this.diagT0) / 1000).toFixed(1)}s ${ev} | fot ${this.diagFot} máx ${this.diagMax.toFixed(0)}ms | ${this.modo} ${this.estado?.pantalla ?? ''} | js ${pm ? (pm.usedJSHeapSize / 1e6).toFixed(0) : '?'}MB imgs ${(mb / 1e6).toFixed(0)}MB(${this.imgs.size}) tex ${this.r?.gl.info.memory.textures ?? '?'}`);
      this.diagFot = 0; this.diagMax = 0; this.diagLog = this.diagLog.slice(-40); localStorage.setItem('fdm_diag', JSON.stringify(this.diagLog));
    } catch { /* sin registro */ }
  }
  /** Intro cinemática entre «Nueva partida» y el taller: ilustraciones fondo_intro_N con su texto intro.N, avance solo, clic pasa página, Esc la salta entera. */
  private intro_: { sp: Sprite; t: number; dur: number; lineas: string[] } | null = null; private saltarIntro = false;
  async intro() {
    const n = Array.from({ length: 12 }, (_, i) => `fondo_intro_${i + 1}`).filter((id) => this.man[id]).length;
    if (!n || this.rapido) { this.nueva(); return; }
    const ficha = ++this.ficha; this.saltarIntro = false; this.sub = null;
    const fotos = Array.from({ length: n }, (_, i) => `fondo_intro_${i + 1}`); void this.asegura(fotos).catch(() => {});
    await this.funde(0); await this.asegura(fotos.slice(0, 1)).catch(() => {}); if (ficha !== this.ficha) return;
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.vigias = []; this.actores.clear(); for (const s of this.sombras) s.quita(); this.sombras = []; this.elio.sp.visible = false;
    this.modo = 'intro'; this.audio.musica('intro'); this.diag('intro empieza');
    for (let i = 1; i <= n && !this.saltarIntro; i++) {
      const id = `fondo_intro_${i}`, t = this.T(`intro.${i}`), dur = Math.max(6, 2.5 + t.length * 0.06);
      try { await this.asegura([id]); } catch { break; } if (ficha !== this.ficha) return;
      this.intro_?.sp.quita(); this.r.paletaFondo(this.man[id].pal); const sp = this.r.sprite(this.img(id)); sp.pon(0, 0, -1);
      this.intro_ = { sp, t: 0, dur, lineas: this.capa.parte(t, 292) }; this.diag('intro panel ' + i);
      await this.funde(1); if (!this.saltarIntro) await this.espera(dur * 1000); await this.funde(0);
      if (ficha !== this.ficha) return;
    }
    this.intro_?.sp.quita(); this.intro_ = null;
    this.diag('intro acaba');
    // Fin de la intro: la pantalla está a negro (brillo 0). Si algo falla ahora (en el móvil, p. ej. un fondo aún sin bajar o un fallo al montar la pantalla), el juego se quedaba negro y muerto: se espera al arte de la primera pantalla, y pase lo que pase el brillo vuelve y el juego sigue.
    try { await this.aseguraSiempre(this.fondosDe(estadoInicial(this.datos).pantalla)); this.diag('antes de nueva'); this.nueva(); this.diag('nueva montada'); await this.funde(1); this.diag('fundido listo'); }
    catch (e) { console.error('fin de la intro', e); try { this.nueva(); } catch (e2) { console.error('fin de la intro (2)', e2); } }
    finally { this.modo = this.modo === 'intro' ? 'juego' : this.modo; this.r.brillo = 1; }
  }
  private sincronizaVistaParcial() { /* al cambiar de pantalla la vista conserva lo ya mostrado */ }

  /** Ejecuta una acción de la lógica y representa sus eventos. */
  private async ejecuta(a: Accion) {
    // Mirar el cuaderno tras copiar la ruta abriría el diálogo de viaje: en su lugar se abre el mapa, que lleva a los mismos sitios y a más.
    // El recorrido automático (rápido o con sonda) sigue usando el diálogo, que es lo que juega solucion.json.
    if (a.t === 'mirarObj' && a.obj === 'cuaderno' && this.estado.vars.ruta_copiada && this.hayMapa() && !this.rapido && !this.sonda) { this.bolsa = false; this.mapa!.abre(); return; }
    this.ocupado = true; this.bolsa = false;
    const res = aplicar(this.datos, this.estado, a); this.estado = res.estado;
    await this.representa(res.eventos);
    this.ocupado = false;
  }
  private andar(x: number, y: number, instantaneo = false): Promise<boolean> {
    this.finRuta?.(false); this.finRuta = null;
    const destino = this.cam.cercano(x, y);
    this.cam.obstaculos = [...this.actores.values()].filter((o) => o !== this.elio && o.sp.malla.visible && this.cam.pisable(o.x, o.y)).map((o) => { const e = this.escalaEn(o.y) * (o.pintado ? o.escala ?? 1 : 1); return { id: o.id, x: o.x, y: o.y, rx: o.piedra ? Math.max(11 * e, this.medioAncho(o, o.piedra.giro, o.piedra.e) * 0.9) : 11 * e, ry: 4 * e }; });
    const ruta = this.cam.camino([this.elio.x, this.elio.y], destino);
    if (this.sonda) this.sonda('ruta', { desde: [this.elio.x, this.elio.y], pedido: [x, y], destino, ruta, ...this.cam.revisa([this.elio.x, this.elio.y], ruta) });
    if (instantaneo || this.rapido) { this.elio.x = destino[0]; this.elio.y = destino[1]; this.ruta = []; return Promise.resolve(true); }
    this.ruta = ruta; if (ruta.length) this.sinBotas = true; // las botas se esconden en cuanto Elio echa a andar, hasta que se mueva el ratón o se toque otra vez
    if (!this.ruta.length) return Promise.resolve(Math.hypot(this.elio.x - destino[0], this.elio.y - destino[1]) < 6);
    return new Promise((res) => (this.finRuta = res));
  }
  /** Camina hasta un punto activo y actúa sobre él. */
  private async sobrePunto(p: Punto, a: Accion, instantaneo = false) {
    const ficha = ++this.ficha;
    const dlg = (p.usar as Accion[] | undefined)?.find((x) => 'dialogo' in x) as { dialogo: string } | undefined, pnj = this.actores.get(p.id) ?? (dlg ? this.actores.get(dlg.dialogo) : undefined), [ix, iy] = pnj && pnj !== this.elio && pnj.sp.malla.visible ? this.apartado(pnj, p.ir[0], p.ir[1]) : p.ir;
    if (!(await this.andar(ix, iy, instantaneo)) || ficha !== this.ficha) { this.sonda?.('no_llega', { punto: p.id, ir: p.ir }); return; }
    if (pnj && pnj !== this.elio && pnj.sp.malla.visible && Math.abs(pnj.x - this.elio.x) > 2) this.elio.dir = pnj.x > this.elio.x ? 'der' : 'izq'; // a quien le habla, se le mira
    else if (p.dir) this.elio.dir = p.dir;
    else { const dx = p.rect[0] + p.rect[2] / 2 - this.elio.x, dy = p.rect[1] + p.rect[3] - this.elio.y; this.elio.dir = Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx > 0 ? 'der' : 'izq') : dy < 0 ? 'arriba' : 'abajo'; } // mira hacia lo que toca
    await this.ejecuta(a);
  }
  /** Para el recorrido de revisión: dónde está cada personaje, su caja en pantalla y si pisa suelo. */
  foto() {
    const act = [...this.actores.values()].filter((o) => o.sp.malla.visible).map((o) => ({ id: o.id, arte: this.actorArte(o), x: o.x, y: o.y, dir: o.dir, caja: this.cajaActor(o), pisa: this.cam.pisable(o.x, o.y), fijo: o.fijo }));
    return { pantalla: this.pantalla.id, escala: this.pantalla.escala, act, puntos: this.puntos().map((p) => ({ id: p.id, rect: p.rect, ir: p.ir, cursor: p.cursor, flecha: p.cursor === 'salir' ? flechaSalida(p) : null, pisa: this.cam.pisable(p.ir[0], p.ir[1]) })) };
  }
  private actorArte(o: Actor) { return o.arte; }
  // ------------------------------------------------------------ menú de depuración (oculto)
  /** Estados de la partida resuelta: el de la llegada a cada pantalla (primera vez) y el de antes de cada paso. */
  private sol: { pasos: Accion[]; antes: { estado: Estado; desde: string | null }[]; llegada: Record<string, number> } | null = null;
  private async preparaSolucion() {
    if (this.sol) return this.sol;
    const pasos = (await this.json('datos/solucion.json')) as Accion[];
    let e = estadoInicial(this.datos), desde: string | null = null; const antes: { estado: Estado; desde: string | null }[] = [], llegada: Record<string, number> = { [e.pantalla]: 0 };
    for (let i = 0; i < pasos.length; i++) {
      antes.push({ estado: e, desde });
      const r = aplicar(this.datos, e, pasos[i]); for (const ev of r.eventos) if (ev.t === 'ir') desde = ev.desde;
      if (r.estado.pantalla !== e.pantalla && !(r.estado.pantalla in llegada)) llegada[r.estado.pantalla] = i + 1;
      e = r.estado;
    }
    antes.push({ estado: e, desde });
    return (this.sol = { pasos, antes, llegada });
  }
  private json: (u: string) => Promise<any> = async () => null;
  /** Salta a un paso de la partida resuelta (estado y bolsa exactos de ese momento), o a una pantalla que la solución no visita, desde una vecina. */
  async saltaA(paso: number, pantalla?: string) {
    const s = await this.preparaSolucion(); paso = Math.max(0, Math.min(s.pasos.length, paso));
    let { estado, desde } = s.antes[paso];
    if (pantalla && pantalla !== estado.pantalla) { desde = estado.pantalla; estado = { ...estado, pantalla }; }
    await this.asegura(this.fondosDe(estado.pantalla));
    this.visitadas = new Set([...s.antes.slice(0, paso + 1).map((x) => x.estado.pantalla), estado.pantalla]); this.enMapa = new Set(this.visitadas);
    this.ficha++; this.estado = { ...estado, dlg: null }; this.finVisto = false; this.llevando = null; this.modo = 'juego'; this.sub = null; this.ocupado = false; this.esperas = []; this.bocadillo = null; this.cartel = null;
    this.vista = { inv: [...this.estado.inv], vars: { ...this.estado.vars } }; this.montaPantalla(this.estado.pantalla, desde && this.datos.pantallas[this.estado.pantalla].entradas[desde] ? desde : null); this.sincronizaVista();
  }
  /** Panel HTML (sirve con ratón y con el dedo): pantallas en el orden de la partida y salto a un paso concreto. Se abre con Ctrl+Mayús+D o con cinco toques seguidos en la esquina de arriba a la izquierda. */
  private async panelDepura() {
    if (document.getElementById('depura')) return;
    const s = await this.preparaSolucion(), es = (k: string) => this.T(k);
    const visitadas = Object.entries(s.llegada).sort((a, b) => a[1] - b[1]);
    const resto = Object.keys(this.datos.pantallas).filter((id) => !(id in s.llegada)).map((id) => {
      const busca = `"ir":"${id}"`; let paso = -1;
      for (let i = s.antes.length - 1; i >= 0 && paso < 0; i--) { const p = this.datos.pantallas[s.antes[i].estado.pantalla]; if (JSON.stringify(p.puntos).includes(busca)) paso = i; }
      return [id, paso] as const;
    }).filter((x) => x[1] >= 0);
    const d = document.createElement('div'); d.id = 'depura';
    d.style.cssText = 'position:fixed;inset:5% 10%;background:#1d1a14ee;color:#f3e3b5;font:15px system-ui,sans-serif;padding:16px;overflow:auto;z-index:9;border:2px solid #c9a44c;border-radius:8px;cursor:auto';
    const opt = (id: string, paso: number, extra = '') => `<option value="${paso}|${extra}">${String(paso).padStart(3, ' ')} · ${es(this.datos.pantallas[id].nombre)} (${id})${extra ? ' · opcional' : ''}</option>`;
    d.innerHTML = `<b>Depuración: saltar a un punto de la partida</b><p style="margin:6px 0 12px">Llevas la bolsa y el estado exactos de la partida resuelta en ese momento. El número es el paso de la solución (${s.pasos.length} en total).</p>
      <label>Pantalla <select id="dp-p" style="font-size:15px;max-width:100%">${visitadas.map(([id, p]) => opt(id, p)).join('')}${resto.map(([id, p]) => opt(id, p, id)).join('')}</select></label>
      <button id="dp-ir" style="font-size:15px;margin-left:8px">Ir</button>
      <p><label>o paso <input id="dp-n" type="number" min="0" max="${s.pasos.length}" value="0" style="width:5em;font-size:15px"></label> <button id="dp-paso" style="font-size:15px">Ir al paso</button></p>
      <p style="opacity:.8">Ahora: paso ${this.pasoActual(s)} · ${this.estado.pantalla} · bolsa: ${this.estado.inv.map((o) => es(this.datos.objetos[o]?.nombre ?? o)).join(', ') || '(vacía)'}</p>
      <details open><summary>Registro de la sesión anterior (para diagnosticar caídas)</summary><pre style="white-space:pre-wrap;font-size:11px;opacity:.85">${this.diagPrevio.join('\n') || '(vacío)'}</pre></details>
      <details><summary>Registro de esta sesión</summary><pre style="white-space:pre-wrap;font-size:11px;opacity:.85">${this.diagLog.join('\n')}</pre></details>
      <button id="dp-x" style="font-size:15px">Cerrar</button>`;
    document.body.appendChild(d); document.querySelector('canvas')!.style.cursor = 'auto';
    const cierra = () => { d.remove(); document.querySelector('canvas')!.style.cursor = 'none'; };
    for (const ev of ['mousedown', 'mouseup', 'touchstart', 'touchend', 'touchmove', 'keydown', 'dblclick'] as const) d.addEventListener(ev, (e) => e.stopPropagation());
    (d.querySelector('#dp-x') as HTMLElement).onclick = cierra;
    (d.querySelector('#dp-ir') as HTMLElement).onclick = () => { const [n, pant] = (d.querySelector('#dp-p') as HTMLSelectElement).value.split('|'); cierra(); void this.saltaA(+n, pant || undefined); };
    (d.querySelector('#dp-paso') as HTMLElement).onclick = () => { const n = +(d.querySelector('#dp-n') as HTMLInputElement).value; cierra(); void this.saltaA(n); };
  }
  private pasoActual(s: NonNullable<Juego['sol']>) { const k = JSON.stringify(this.estado.vars); let m = 0; s.antes.forEach((a, i) => { if (JSON.stringify(a.estado.vars) === k) m = i; }); return m; }
  private toquesEsquina: number[] = [];

  // ------------------------------------------------------------ pistas
  private metas: Meta[] | null = null; private pistaNivel: Record<string, number> = {};
  /** Fulgencio da las pistas cuando va en la bolsa y ya habla; antes (y mientras lo tiene otro) Elio piensa en voz alta. */
  private conFulgencio() { return this.estado.inv.includes('fulgencio') && !!this.estado.vars.fulgencio_habla; }
  /** Botón de pista (o tecla H): primero una pista vaga sobre el siguiente paso que falta; si se vuelve a pedir, la concreta. */
  async pista() {
    if (this.modo !== 'juego' || this.ocupado || this.estado.dlg) return;
    this.ocupado = true; this.bolsa = false; this.llevando = null;
    try { const s = await this.preparaSolucion(); this.metas ??= analiza(this.datos, s.pasos); await this.di(this.conFulgencio() ? 'fulgencio' : 'elio', this.textoPista(objetivo(this.metas, this.estado))); }
    finally { this.ocupado = false; }
  }
  /** Texto de la pista para un objetivo, de menos a más: primero las pistas propias del puzle (datos/pistas.json: clave del objetivo →
   *  {es: [pista, ...], en: [...]}, que hacen pensar sin dar la solución), después la vaga compuesta (qué tipo de cosa o dónde) y al final la concreta. */
  textoPista(m: Meta | null): string {
    if (this.estado.vars.epilogo) return this.T('pista.epilogo');
    if (!m) return this.pistaFinal();
    const k = claveMeta(m), a = m.a, d = this.datos;
    const propio = this.pistasPropias[k]?.[this.idioma] ?? [], n0 = (this.pistaNivel[k] = (this.pistaNivel[k] ?? 0) + 1);
    if (n0 <= propio.length) return propio[n0 - 1];
    const nivel = n0 - propio.length;
    const punto = (pant: string, id: string) => d.pantallas[pant].puntos.find((p) => p.id === id), np = (pant: string, id: string) => { const p = punto(pant, id); return p ? this.T(nombreDe(this.estado, p)) : id; };
    const no = (o: string) => this.T(d.objetos[o]?.nombre ?? o), lugar = this.T(d.pantallas[m.pant].nombre);
    let tipo: string, n: string[];
    if (a.t === 'punto') { tipo = a.modo === 'mirar' ? 'mirar' : punto(m.pant, a.id)?.cursor ?? 'usar'; n = [np(m.pant, a.id)]; }
    else if (a.t === 'con') { tipo = 'con'; n = [no(a.obj), np(m.pant, a.punto)]; }
    else if (a.t === 'combinar') { tipo = 'combinar'; n = [no(a.a), no(a.b)]; }
    else if (a.t === 'mirarObj') { tipo = 'mirarObj'; n = [no(a.obj)]; }
    else if (a.t === 'elio') { tipo = 'elio'; n = [no(a.obj)]; }
    else { const ab = m.abre; tipo = ab?.a.t === 'con' ? 'opcion_con' : 'opcion'; n = ab?.a.t === 'con' ? [no(ab.a.obj), np(ab.pant, ab.punto), this.T(m.opcion ?? '').replace(/^[«"“]+|[»"”]+$/g, '').replace(/\.$/, '')] : [ab ? np(ab.pant, ab.punto) : '?', this.T(m.opcion ?? '').replace(/^[«"“]+|[»"”]+$/g, '').replace(/\.$/, '')]; }
    const aqui = m.pant === this.estado.pantalla || tipo === 'combinar' || tipo === 'mirarObj' || tipo === 'elio';
    const may = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    if (nivel === 1) return aqui ? may(this.T('pista.v.' + tipo, ...n)) : this.T('pista.v.lejos', lugar);
    const acc = this.T('pista.acc.' + tipo, ...n);
    return aqui ? this.T('pista.c', acc) : this.T('pista.c_lejos', lugar, acc);
  }
  private pistasPropias: Record<string, Record<string, string[]>> = {};
  /** Ante la Mesa ya no quedan pasos obligatorios: falta elegir final. Las condiciones copian las de mesa, bajo_mesa y cubilete. */
  private pistaFinal(): string {
    const s = this.estado; if (!s.vars.vista_mesa) return this.T('pista.fin');
    const finales: [string, string][] = [
      ['heroico', 'tiene:llave_cienaga&tiene:llave_montana&tiene:llave_olvidanza&tiene:tirada&orsolo_1'],
      ['rebelde', 'giro3&tiene:acta_brocal&tiene:acta_lirio&tiene:acta_sellada&tiene:confesion&tiene:contrasello&!orsolo_2'],
      ['tercera', 'secreto_orsolo&vera_3&tiene:dado_preparado'],
      ['tercera_prep', 'secreto_orsolo&vera_3&!tiene:dado_preparado'],
      ['comico', 'tiene:sales&tiene:sello_original&tiene:impreso_cesion&vera_1'],
    ];
    const abiertos = finales.filter(([, c]) => cumple(s, c)).map(([f]) => this.T('pista.final.' + f));
    const k = 'final', nivel = (this.pistaNivel[k] = (this.pistaNivel[k] ?? 0) + 1);
    if (nivel === 1 || !abiertos.length) return this.T('pista.final.v');
    return this.T('pista.final.c', abiertos.join(this.T('pista.final.o') + ' '));
  }
  /** Para el jugador automático y las pruebas: ejecuta una acción por la misma vía que un clic. */
  async accionAuto(a: Accion) {
    if (a.t === 'punto' || a.t === 'con') { const p = this.puntos().find((q) => q.id === (a.t === 'punto' ? a.id : a.punto)); if (!p) throw new Error('punto no visible: ' + JSON.stringify(a)); await this.sobrePunto(p, a); }
    else await this.ejecuta(a);
  }

  // ------------------------------------------------------------ partida
  nueva(pantalla?: string) { this.estado = estadoInicial(this.datos); if (pantalla) this.estado = { ...this.estado, pantalla, inv: [] }; this.finVisto = false; this.llevando = null; this.modo = 'juego'; this.visitadas = new Set([this.estado.pantalla]); this.enMapa = new Set(); this.montaPantalla(this.estado.pantalla, null); this.vista = { inv: [...this.estado.inv], vars: {} }; this.refresca(); const ev = entrarInicial(this.datos, this.estado); this.ocupado = true; void this.representa(ev).then(async () => { if (!pantalla && !this.tactil && !this.rapido && !this.sonda && this.estado.pantalla === 'taller' && !this.ayudaDcho.dicho) { this.ayudaDcho.dicho = true; this.guardaAyuda(); await this.di('elio', 'taller.dcho'); } this.ocupado = false; }); }
  /** Ayuda del botón derecho (solo ratón): el rótulo añade «clic dcho.: mirar» las primeras 20 veces que se pasa por un punto o la primera media hora. */
  private ayudaDcho: { n: number; t0: number; dicho?: boolean } = (() => { try { return { n: 0, t0: 0, ...JSON.parse(localStorage.getItem('fdm.ayuda') ?? '{}') }; } catch { return { n: 0, t0: 0 }; } })(); private ultHover: string | null = null;
  private guardaAyuda() { try { localStorage.setItem('fdm.ayuda', JSON.stringify(this.ayudaDcho)); } catch { /* sin almacenamiento */ } }
  private rotuloDcho(id: string): string {
    const a = this.ayudaDcho; if (this.tactil) return '';
    if (id !== this.ultHover) { this.ultHover = id; if (a.n <= 20 && !(a.t0 && Date.now() - a.t0 > 30 * 60000)) { a.n++; if (!a.t0) a.t0 = Date.now(); this.guardaAyuda(); } }
    return a.n >= 1 && a.n <= 20 && !(a.t0 && Date.now() - a.t0 > 30 * 60000) ? this.T('ui.mirar_dcho') : '';
  }
  private claveHueco(n: number) { return CLAVE_GUARDADO + '.' + n; }
  private leeHueco(n: number): any { try { return JSON.parse(localStorage.getItem(this.claveHueco(n)) ?? 'null'); } catch { return null; } }
  guarda(n = 1) { try { localStorage.setItem(this.claveHueco(n), JSON.stringify({ estado: this.estado, x: this.elio.x, y: this.elio.y, dir: this.elio.dir, fin: this.finVisto, vistas: [...this.visitadas], mapa: [...this.enMapa] })); this.claveGuardada = clave(this.estado); this.avisa('ui.guardada'); } catch { this.avisa('ui.sin_partida'); } }
  /** Pantallas visitadas de una partida guardada. Las guardadas antes del mapa no las traen: se toman la actual y las que tienen su variable `vista_*`. */
  private ponVisitadas(g: any) {
    const ok = (l: unknown) => (Array.isArray(l) ? l.filter((p) => typeof p === 'string' && this.datos.pantallas[p]) : null);
    const v = ok(g.vistas) ?? Object.keys(this.datos.pantallas).filter((p) => g.estado.vars?.['vista_' + p]);
    this.visitadas = new Set([...v, g.estado.pantalla]); this.enMapa = new Set(ok(g.mapa) ?? this.visitadas);
  }
  // ------------------------------------------------------------ viaje rápido por el mapa
  /** Destinos del mapa ahora mismo: pantallas ya visitadas a las que se llega sin cambiar nada (ver logica/viaje.ts). Vacío si no se puede viajar. */
  destinos(): Map<string, Viaje> {
    if (this.modo !== 'juego' || this.ocupado || this.estado.dlg || !this.estado.vars.ruta_copiada) return new Map();
    return new Map([...viajes(this.datos, this.estado)].filter(([p]) => this.visitadas.has(p)));
  }
  /** Viaja a una pantalla del mapa: aplica en la lógica la misma cadena de pasos que andando y muestra solo la llegada. */
  async viajaA(id: string) {
    const v = this.destinos().get(id); if (!v) return false;
    const h = haceViaje(this.datos, this.estado, v); this.ficha++; this.finRuta?.(false); this.finRuta = null; this.ruta = []; this.llevando = null; this.bolsa = false;
    this.ocupado = true; this.estado = h.estado;
    await this.representa([{ t: 'sonido', id: 'pluma' }, { t: 'ir', pantalla: id, desde: h.desde }, ...h.llegada]);
    this.ocupado = false; return true;
  }
  hayPartida() { for (let n = 1; n <= HUECOS; n++) if (this.leeHueco(n)) return true; return false; }
  async cargaPartida(n = 1) {
    const g = this.leeHueco(n); if (!g) { this.avisa('ui.sin_partida'); return; }
    try { await this.asegura(this.fondosDe(g.estado.pantalla)); } catch { this.avisa('ui.sin_partida'); return; }
    actualizaPartida(g.estado); this.estado = g.estado; this.finVisto = !!g.fin; this.llevando = null; this.ponVisitadas(g); this.modo = 'juego'; this.sub = null; this.ocupado = false; this.esperas = []; this.bocadillo = null;
    this.vista = { inv: [...this.estado.inv], vars: { ...this.estado.vars } }; /* antes de montar: lo que ya estaba puesto (un puente que «aparece») no vuelve a aparecer */ this.montaPantalla(this.estado.pantalla, null, { x: g.x, y: g.y, dir: g.dir }); this.sincronizaVista(); this.avisa('ui.cargada'); this.claveGuardada = clave(this.estado);
  }
  /** Pantalla completa (también con la tecla F). Dentro de un iframe sin permiso el navegador la niega: se avisa. */
  pantallaCompleta() { if (document.fullscreenElement) void document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen?.(); if (!p) this.avisa('ui.completa_falla'); else p.catch(() => this.avisa('ui.completa_falla')); } }
  private avisa(k: string) { this.aviso = { t: this.T(k), hasta: this.ahora + 1.6 }; }
  private prefs() { localStorage.setItem(CLAVE_PREFS, JSON.stringify({ idioma: this.idioma, sonido: this.audio.activo, tarjeta: this.audio.tarjeta, imagen: this.r.modoImagen })); }

  // ------------------------------------------------------------ entrada
  private menu(): { k: string; f: () => void; a?: string[]; rotulo?: boolean }[] {
    if (this.sub === 'salir') return [{ k: 'ui.salir_si', f: () => this.alTitulo() }, { k: 'ui.guardar', f: () => { this.sub = 'guardar'; } }, { k: 'ui.atras', f: () => (this.sub = null) }];
    if (this.sub === 'tarjeta') return [{ k: 'ui.tarjeta', f: () => {}, rotulo: true }, ...TARJETAS.map((t) => ({ k: `ui.tarjeta_${t}${this.audio.tarjeta === t ? '_si' : ''}`, f: () => { this.audio.ponTarjeta(t); this.prefs(); } })), { k: 'ui.atras', f: () => (this.sub = null) }];
    if (this.sub) {
      const sub = this.sub, items: { k: string; f: () => void; a?: string[] }[] = [];
      for (let n = 1; n <= HUECOS; n++) { const g = this.leeHueco(n); items.push({ k: 'ui.hueco', a: [String(n), g ? this.T(this.datos.pantallas[g.estado.pantalla]?.nombre ?? '') : this.T('ui.vacio')], f: () => { if (sub === 'guardar') { this.guarda(n); this.sub = null; this.modo = 'juego'; } else void this.cargaPartida(n); } }); }
      if (this.partidas) { const pt = this.partidas; items.push({ k: 'ui.exportar', f: () => pt.exporta() }, { k: 'ui.importar', f: () => pt.importa() }); }
      items.push({ k: 'ui.atras', f: () => (this.sub = null) }); return items;
    }
    const idioma = { k: 'ui.idioma', f: () => { this.idioma = this.idioma === 'es' ? 'en' : 'es'; this.prefs(); if (this.modo === 'menu') this.montaPantalla(this.estado.pantalla, null, { x: this.elio.x, y: this.elio.y, dir: this.elio.dir }), this.sincronizaVista(); } };
    const sonido = { k: this.audio.activo ? 'ui.sonido_si' : 'ui.sonido_no', f: () => { this.audio.ponActivo(!this.audio.activo); this.prefs(); } };
    const imagen = { k: this.r.modoImagen === 'llenar' ? 'ui.imagen_llena' : 'ui.imagen_prop', f: () => { this.r.modoImagen = this.r.modoImagen === 'llenar' ? 'proporcion' : 'llenar'; this.r.ajusta(); this.prefs(); } };
    const completa = { k: document.fullscreenElement ? 'ui.completa_si' : 'ui.completa_no', f: () => this.pantallaCompleta() };
    if (this.modo === 'titulo') return [{ k: 'ui.nueva', f: () => void this.intro() }, ...(this.hayPartida() ? [{ k: 'ui.continuar', f: () => { this.sub = 'cargar'; } }] : this.partidas ? [{ k: 'ui.cargar', f: () => { this.sub = 'cargar'; } }] : []), idioma, sonido, { k: 'ui.tarjeta', f: () => { this.sub = 'tarjeta'; } }, completa, imagen, { k: 'ui.creditos', f: () => void this.verCreditos() }, ...(this.opcionesTitulo?.() ?? [])];
    return [{ k: 'ui.volver', f: () => (this.modo = 'juego') }, { k: 'ui.guardar', f: () => { this.sub = 'guardar'; } }, { k: 'ui.cargar', f: () => { this.sub = 'cargar'; } }, idioma, sonido, completa, imagen, { k: 'ui.salir', f: () => { if (this.claveGuardada === clave(this.estado)) this.alTitulo(); else this.sub = 'salir'; } }];
  }
  /** Título con ilustración: menú sobre pergamino a la derecha, que crece hacia arriba según el número de opciones. */
  /** Menú sobre pergamino: en el título (hoja titulo_ui, a la derecha) o en pausa (hoja pintada menu_ui, centrado). */
  private pergamino(): { id: string; cx: number; fondo: number } | null {
    if (this.modo === 'titulo' && this.man.titulo_ui) return { id: 'titulo_ui', cx: 236, fondo: 172 };
    if (this.modo === 'menu' && this.man.menu_ui) return { id: 'menu_ui', cx: 160, fondo: 100 + (this.menu().length * this.filaMenu() + 16) / 2 };
    return null;
  }
  /** Aviso de propiedad al pie del título: letra del logo pequeña si está cargada; si no, la de píxel partida en dos líneas. */
  private copyright(c: Capa2D, y: number) {
    const t = this.T('ui.copyright'), u = this.ui;
    if (document.fonts.check('16px Titulo')) c.ttf(t.toUpperCase(), 160, y, u.blanco, 17, u.negro);
    else this.capa.parte(t, 310).slice(0, 2).forEach((l, i) => c.centrado(l, 160, y - 10 + i * 9, u.blanco));
  }
  /** Parte un texto en líneas que quepan en «ancho» píxeles de pantalla con la letra del título. */
  private partePx(t: string, px: number, ancho: number) { const g = new OffscreenCanvas(8, 8).getContext('2d')!; g.font = `${px}px Titulo`; const r: string[] = []; let l = ''; for (const w of t.split(' ')) { const p = l ? l + ' ' + w : w; if (l && g.measureText(p).width > ancho) { r.push(l); l = w; } else l = p; } if (l) r.push(l); return r; }
  private tituloPintado() { return this.modo === 'titulo' && !!this.man.titulo_ui; }
  private filaMenu() { return this.modo === 'menu' || (this.modo === 'titulo' && !this.sub && this.menu().length <= 8) ? 18 : 16; } // con 9 opciones, filas más juntas: el pergamino no cabe de otro modo
  private topeMenu() { const pg = this.pergamino(); return Math.round((pg?.fondo ?? 172) - (this.menu().length * this.filaMenu() + 16)); }
  private xMenu() { return this.pergamino()?.cx ?? 160; }
  private yMenu(i: number) { return (this.pergamino() ? this.topeMenu() + 9 : this.modo === 'titulo' ? 92 : 62) + i * this.filaMenu(); }
  /** Opción del menú bajo el dedo o el ratón. Las franjas de toque ocupan la fila entera, sin huecos entre opciones. */
  private enMenu() { const f = this.filaMenu(), y0 = (i: number) => this.yMenu(i) + 5.5 - f / 2; return this.menu().findIndex((m, i) => !m.rotulo && this.raton.y >= y0(i) && this.raton.y < y0(i) + f && Math.abs(this.raton.x - this.xMenu()) < (this.pergamino() ? 70 : 90)); }
  /** El ratón o el dedo está sobre la figura de Elio (para usar un objeto con él mismo). */
  sobreElio(): boolean {
    if (!this.elio?.sp.malla.visible || this.enBolsa() || (this.bolsa && this.ui0().y < this.altoBolsa())) return false;
    const [x0, y0, x1, y1] = this.cajaActor(this.elio); return this.raton.x >= x0 && this.raton.x <= x1 && this.raton.y >= y0 && this.raton.y <= y1;
  }
  private bajoRaton(): Punto | null {
    let mejor: Punto | null = null, area = Infinity;
    for (const p of this.puntos()) { const [x, y, w, h] = p.rect; if (this.raton.x >= x && this.raton.x < x + w && this.raton.y >= y && this.raton.y < y + h && (mejor?.cursor === 'hablar' && p.cursor !== 'hablar' ? false : (w * h < area || (p.cursor === 'hablar' && mejor?.cursor !== 'hablar')))) { mejor = p; area = w * h; } }
    return mejor;
  }
  /** Huecos por fila de la bolsa: los que caben sin llegar a los botones de pista, ver y menú (también en «llenar»). */
  private porFila() { return Math.max(4, Math.floor((ANCHO - 60 - 2 * this.r.margen.x - 14 - 22 + 2) / 18)); }
  private altoBolsa() { return 4 + 18 * Math.max(1, Math.ceil(this.vista.inv.length / this.porFila())); }
  /** Ratón en coordenadas de la interfaz de arriba (la bolsa se aparta del borde recortado en modo «llenar»). */
  private ui0() { return { x: this.raton.x - this.r.margen.x, y: this.raton.y - this.r.margen.y }; }
  /** Botones táctiles arriba a la derecha (menú y ver puntos activos): rectángulos lógicos ya desplazados por el recorte. */
  private botones() { const m = this.r.margen; return { menu: [ANCHO - 20 - m.x, 2 + m.y, 18, 18], ver: [ANCHO - 40 - m.x, 2 + m.y, 18, 18], pista: [ANCHO - 60 - m.x, 2 + m.y, 18, 18], mapa: [ANCHO - 80 - m.x, 2 + m.y, 18, 18] } as Record<string, number[]>; }
  /** El mapa existe desde que Elio dibuja su primera página de verdad (el catastro de la plaza). */
  hayMapa() { return !!this.mapa && !!this.estado?.vars.mapa_dibujado; }
  /** El botón del mapa se esconde con la bolsa abierta (ocuparía su primera fila); dentro de la bolsa, mirar el cuaderno abre el mapa. */
  private botonMapa() { return this.hayMapa() && !this.bolsa; }
  private enBoton(b: string) { if (b === 'mapa' && !this.botonMapa()) return false; const [x, y, w, h] = this.botones()[b]; return this.raton.x >= x && this.raton.x < x + w && this.raton.y >= y && this.raton.y < y + h; }
  private enSaltar(k = 'intro.saltar') { const t = this.T(k), w = this.capa.ancho(t); return this.raton.y < 16 + this.r.margen.y && this.raton.x > ANCHO - 10 - w - this.r.margen.x; }
  private enBolsa() { const q = this.ui0(); return q.x < 20 && q.y < 20; }
  private objBajoRaton(): string | null { const q = this.ui0(); if (!this.bolsa || q.y >= this.altoBolsa() - 1 || q.x < 22) return null; const col = Math.floor((q.x - 22) / 18), i = col + Math.max(0, Math.floor((q.y - 3) / 18)) * this.porFila(); return col < this.porFila() && i < this.vista.inv.length ? this.vista.inv[i] : null; }
  private opciones() { return this.estado.dlg && !this.ocupado ? opcionesVisibles(this.datos, this.estado) : []; }
  /** Alto de cada opción de diálogo: 11 con ratón; 16 en táctil, para acertar con el dedo (unos 33 px CSS en un Pixel 6). */
  private filaDlg() { return this.tactil ? 16 : 11; }
  private opcionBajoRaton() { const o = this.opciones(), f = this.filaDlg(), y0 = ALTO - o.length * f - 3; const i = Math.floor((this.raton.y + this.r.margen.y - y0 + 2) / f); return i >= 0 && i < o.length ? o[i].i : -1; }

  private eventos() {
    const mueve = (e: MouseEvent) => { if (e.movementX || e.movementY) { this.tactil = false; this.sinBotas = false; } const p = this.r.aJuego(e.clientX, e.clientY); this.raton = { x: Math.max(0, Math.min(ANCHO - 1, p.x)), y: Math.max(0, Math.min(ALTO - 1, p.y)) }; };
    addEventListener('mousemove', mueve);
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousedown', (e) => { mueve(e); this.audio.arranca(); this.apretado = e.button === 0; if (e.button === 0) this.izquierdo(); else if (e.button === 2) { if (this.ayudaDcho.n < 99) { this.ayudaDcho.n = 99; this.guardaAyuda(); } this.derecho(); } });
    addEventListener('mouseup', (e) => { mueve(e); this.apretado = false; if (e.button === 0) this.suelta(); });
    addEventListener('dblclick', (e) => { mueve(e); const p = this.bajoRaton(); if (this.modo === 'juego' && !this.ocupado && !this.estado.dlg && p && p.cursor === 'salir' && !this.llevando) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'usar' }, true); });
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { this.resaltar = true; e.preventDefault(); }
      else if (this.modo === 'intro' && (e.code === 'Escape' || e.code === 'Enter')) { this.saltarIntro = true; this.salta(); }
      else if (this.modo === 'creditos' && (e.code === 'Escape' || e.code === 'Enter')) this.cierraCreditos();
      else if (e.code === 'Escape') { if (this.modo === 'juego' && !this.ocupado) this.modo = 'menu'; else if (this.modo === 'menu') { this.modo = 'juego'; this.sub = null; } else if (this.ocupado) this.salta(); }
      else if (e.code === 'Period' && (this.ocupado || this.modo === 'intro')) this.salta();
      else if (e.code === 'KeyD' && e.ctrlKey && e.shiftKey) { e.preventDefault(); void this.panelDepura(); }
      else if (e.code === 'KeyF' && !e.repeat) this.pantallaCompleta();
      else if (e.code === 'KeyH' && !e.repeat && this.modo === 'juego') void this.pista();
      else if (e.code === 'KeyM' && !e.repeat && this.modo === 'juego' && !this.ocupado && !this.estado.dlg && this.hayMapa()) this.mapa!.abre();
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space') this.resaltar = false; });
    // Pantallas táctiles: toque = clic izquierdo; mantener pulsado medio segundo sin mover = clic derecho (examinar);
    // empezar sobre un objeto de la bolsa = arrastrarlo. Se cancelan los eventos de ratón que el navegador simula.
    const pos = (t: Touch) => { const p = this.r.aJuego(t.clientX, t.clientY); this.raton = { x: Math.max(0, Math.min(ANCHO - 1, p.x)), y: Math.max(0, Math.min(ALTO - 1, p.y)) }; };
    addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return; e.preventDefault(); this.tactil = true; this.sinBotas = false; pos(e.touches[0]); this.audio.arranca(); this.apretado = true;
      const obj = this.modo === 'juego' && !this.ocupado && !this.ctx && !this.llevando ? this.objBajoRaton() : null, q = (this.toque = { t: this.ahora, x: this.raton.x, y: this.raton.y, largo: false as boolean, obj, movido: false as boolean });
      if (!obj && !this.ctx) setTimeout(() => { if (this.toque === q && !q.largo && !q.movido) { q.largo = true; this.derecho(); } }, 500);
    }, { passive: false });
    addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return; e.preventDefault(); pos(e.touches[0]); const q = this.toque;
      if (q && !q.movido && Math.hypot(this.raton.x - q.x, this.raton.y - q.y) >= 6) { q.movido = true; if (q.obj && !this.llevando) { this.llevando = q.obj; this.pulsado = { x: q.x, y: q.y, obj: q.obj }; } }
    }, { passive: false });
    addEventListener('touchend', (e) => {
      this.apretado = false; const q = this.toque; this.toque = null; if (!q) return; e.preventDefault(); this.cursorHasta = this.ahora + 0.35;
      if (q.obj && q.movido) { this.suelta(); return; }
      if (q.largo) return;
      const r = this.raton; this.raton = { x: q.x, y: q.y }; this.tocar(); this.raton = r;
    }, { passive: false });
  }
  /** Toque corto. Sobre un objeto de la bolsa o un punto con acción, abre el menú de toque (mirar / usar); lo demás va como un clic. */
  private tocar() {
    if (this.ctx) { const i = this.ctxBajoRaton(), c = this.ctx; this.ctx = null; if (i >= 0) c.ops[i].f(); return; }
    if (this.modo === 'juego' && !this.ocupado && !this.estado.dlg && !this.llevando) {
      const o = this.objBajoRaton();
      if (o) { this.abreCtx(this.T(nombreDe(this.estado, this.datos.objetos[o])), [{ ico: 'mirar', f: () => void this.ejecuta({ t: 'mirarObj', obj: o }) }, { ico: 'usar', f: () => { this.llevando = o; } }], this.altoBolsa() + this.r.margen.y + 14); return; }
      const p = !this.enBolsa() && !['menu', 'pista', 'ver', 'mapa'].some((b) => this.enBoton(b)) ? this.bajoRaton() : null;
      if (p && p.usar && p.cursor !== 'salir') { this.abreCtx(this.T(nombreDe(this.estado, p)), [{ ico: 'mirar', f: () => void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'mirar' }) }, { ico: p.cursor === 'mirar' ? 'usar' : p.cursor, f: () => void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'usar' }) }]); return; }
      if (p && this.abreMenuAlTocar(p)) { this.abreCtx(this.T(nombreDe(this.estado, p)), [{ ico: 'mirar', f: () => void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'mirar' }) }, { ico: flechaSalida(p), f: () => void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'usar' }) }]); return; } // salida cuyo mirar cambia algo
    }
    this.izquierdo(); this.suelta();
  }
  /** En táctil, ¿tocar este punto abre el menú mirar / acción? Sí si tiene acción, salvo las salidas, que se cruzan al tocar
   *  (se miran manteniendo pulsado), a menos que mirarlas cambie algo. */
  abreMenuAlTocar(p: Punto) { return !!p.usar && (p.cursor !== 'salir' || mirarCambia(p.mirar)); }
  private abreCtx(nombre: string, ops: { ico: string; f: () => void }[], bajo?: number) { this.ctx = { x: this.raton.x, y: this.raton.y, bajo, nombre, ops }; }
  /** Menú de toque: solo los iconos de las acciones sobre una caja translúcida de bordes redondeados, sin rótulos, encima del dedo (o debajo si no caben).
   *  Cada icono tiene una zona de toque de BW_CTX×24 lógicos (unos 45×50 px CSS en un Pixel 6), mayor que lo dibujado. */
  private ctxCajas(): number[][] {
    const c = this.ctx; if (!c) return []; const n = c.ops.length, an = n * BW_CTX, x0 = Math.round(Math.max(4, Math.min(ANCHO - an - 4, c.x - an / 2)));
    const y = Math.round(c.bajo !== undefined ? c.bajo - 6 : c.y - 24 - 8 >= 4 ? c.y - 24 - 8 : Math.min(ALTO - 24 - 4, c.y + 8));
    return c.ops.map((_, i) => [x0 + i * BW_CTX, y, BW_CTX, 24]);
  }
  private ctxBajoRaton() { return this.ctxCajas().findIndex(([x, y, w, h]) => this.raton.x >= x - 4 && this.raton.x < x + w + 4 && this.raton.y >= y - 4 && this.raton.y < y + h + 4); }
  private izquierdo() {
    this.ctx = null;
    if (this.raton.x < 16 + this.r.margen.x && this.raton.y < 16 + this.r.margen.y && this.modo !== 'juego') { const t = performance.now(); this.toquesEsquina = [...this.toquesEsquina.filter((v) => t - v < 3000), t]; if (this.toquesEsquina.length >= 5) { this.toquesEsquina = []; void this.panelDepura(); return; } }
    if (this.modo === 'intro') { if (this.enSaltar()) this.saltarIntro = true; this.salta(); return; }
    if (this.modo === 'creditos') { if (this.enSaltar('creditos.saltar') || (this.cred && this.cred.listo)) this.cierraCreditos(); return; }
    if (this.modo === 'titulo' || this.modo === 'menu') { const i = this.enMenu(); if (i >= 0) this.menu()[i].f(); return; }
    if (this.modo !== 'juego') return;
    if (this.ocupado) { this.salta(); return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('menu')) { this.modo = 'menu'; return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('pista')) { void this.pista(); return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('mapa')) { this.mapa!.abre(); return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('ver')) { this.resaltar = true; this.verHasta = this.ahora + 2.5; return; }
    if (this.estado.dlg) { const i = this.opcionBajoRaton(); if (i >= 0) void this.ejecuta({ t: 'opcion', i }); return; }
    if (this.enBolsa()) { this.bolsa = !this.bolsa; return; }
    const o = this.objBajoRaton();
    if (o) { if (this.llevando && this.llevando !== o) { const a = this.llevando; this.llevando = null; void this.ejecuta({ t: 'combinar', a, b: o }); } else { this.llevando = o; this.pulsado = { ...this.raton, obj: o }; } return; }
    this.sobreEscena();
  }
  private sobreEscena() {
    const p = this.bajoRaton();
    if (this.llevando) {
      if (!p && this.sobreElio()) { const obj = this.llevando; this.llevando = null; void this.ejecuta({ t: 'elio', obj }); return; } // ponerse algo, copiar una pose... (un punto activo debajo manda)
      if (p) { const obj = this.llevando; this.llevando = null; void this.sobrePunto(p, { t: 'con', obj, punto: p.id }); } else if (this.ui0().y > this.altoBolsa()) this.llevando = null; return; }
    if (p) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: p.usar ? 'usar' : 'mirar' });
    else { this.ficha++; void this.andar(this.raton.x, this.raton.y); this.bolsa = false; }
  }
  /** Arrastre: si se suelta un objeto recién cogido lejos de donde se pulsó, se usa ahí. */
  private suelta() {
    const pu = this.pulsado; this.pulsado = null;
    if (!pu || this.llevando !== pu.obj || this.ocupado || Math.hypot(this.raton.x - pu.x, this.raton.y - pu.y) < 6) return;
    const o = this.objBajoRaton();
    if (o && o !== pu.obj) { this.llevando = null; void this.ejecuta({ t: 'combinar', a: pu.obj, b: o }); } else if (!o && (this.bajoRaton() || this.sobreElio())) this.sobreEscena();
  }
  private derecho() {
    if (this.modo === 'intro') { this.saltarIntro = true; this.salta(); return; }
    if (this.modo === 'creditos') { if (!this.toque?.largo) this.cierraCreditos(); return; } // mantener pulsado en táctil acelera, no sale
    if (this.modo !== 'juego') return;
    if (this.ocupado) { this.salta(); return; }
    if (this.llevando) { this.llevando = null; return; }
    if (this.estado.dlg) return;
    const o = this.objBajoRaton(); if (o) { void this.ejecuta({ t: 'mirarObj', obj: o }); return; }
    const p = this.bajoRaton(); if (p) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'mirar' });
  }

  // ------------------------------------------------------------ bucle
  private dtFx = 0;
  /** Estatuas que se giran a espaldas de Elio: de espaldas, de frente, al camino, de frente… La que Elio está mirando se queda quieta. */
  private gira(dt: number) {
    const s = { ...this.estado, inv: this.vista.inv, vars: this.vista.vars };
    for (const v of this.vigias) {
      const mirada = this.elio.sp.visible && (this.elio.dir === 'izq' ? this.elio.x > v.cx : this.elio.dir === 'der' && this.elio.x < v.cx);
      if (!mirada && (v.t += dt) >= 1.6) { v.t = 0; v.paso = (v.paso + 1) % 4; }
      const activa = cumple(s, v.si);
      v.b.visible = activa && v.paso === 0; v.f.visible = activa && v.paso % 2 === 1;
    }
  }
  private actualiza(dt: number) {
    if (this.vigias.length) this.gira(dt);
    const entera = this.modo === 'titulo'; if (this.r.entera !== entera) { this.r.entera = entera; this.r.ajusta(); } // el título (logo y aviso ©) se ve siempre entero
    // FONDO: cuánto se acorta en pantalla un paso hacia el fondo; andar en vertical avanza menos píxeles por zancada y los pies no resbalan

    this.ahora += dt; this.dtFx = dt;
    const ahoraMs = performance.now(); this.diagFot++; this.diagMax = Math.max(this.diagMax, ahoraMs - this.diagUlt); this.diagUlt = ahoraMs;
    this.diagT += dt; if (this.diagT > 3) { this.diagT = 0; this.diag('latido'); }
    for (const q of this.tiras) { q.t += dt; q.sp.cuadro(Math.floor(q.t * q.fps) % q.n, 0); }
    for (const q of this.vuelos) this.mueveVuelo(q, dt);
    if (this.retiradas.length) { for (const q of this.retiradas) { q.t += dt; const k = Math.min(1, q.t / 1.8); q.sp.aparece = 1 - k; q.sp.pon(q.r.x, q.r.y - 14 * k * k, q.r.base); if (k >= 1) { q.sp.visible = false; q.sp.aparece = 1; q.sp.pon(q.r.x, q.r.y, q.r.base); } } this.retiradas = this.retiradas.filter((q) => q.t < 1.8); } // cadenas que se recogen hacia el techo
    if (this.apariciones.length) { for (const a of this.apariciones) { a.t += dt; a.sp.aparece = Math.min(1, a.t / 2.4); } this.apariciones = this.apariciones.filter((a) => a.t < 2.4); }
    this.audio.sigue({ dialogo: this.modo === 'juego' && !!this.estado?.dlg, tapado: this.modo === 'menu' || (this.modo === 'juego' && this.bolsa) }); // música adaptativa
    const listas = this.esperas.filter((e) => e.t <= this.ahora); if (listas.length) { this.esperas = this.esperas.filter((e) => e.t > this.ahora); listas.forEach((e) => e.res()); }
    // movimiento del protagonista: arranca y frena con suavidad, y el ciclo de andar avanza con la distancia recorrida (los pies no patinan)
    const el = this.elio, velAntes = el.an.vel; let recorrido = 0;
    if (this.ruta.length) {
      let resto = 0, px = el.x, py = el.y; for (const [qx, qy] of this.ruta) { resto += Math.hypot(qx - px, qy - py); px = qx; py = qy; }
      const crucero = Math.min(1, 0.3 + resto / 9); el.an.vel += Math.max(-dt / 0.14, Math.min(dt / 0.2, crucero - el.an.vel));
      const [tx, ty] = this.ruta[0], dx = tx - el.x, dy = ty - el.y, d = Math.hypot(dx, dy / FONDO), paso = 58 * this.escalaEn(el.y) * dt * el.an.vel;
      if (d <= paso) { el.x = tx; el.y = ty; recorrido = d; this.ruta.shift(); if (!this.ruta.length) { const f = this.finRuta; this.finRuta = null; f?.(true); } }
      else { const dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx > 0 ? 'der' : 'izq') : dy > 0 ? 'abajo' : 'arriba'; if (dir !== el.dir && el.anim === 'andar') el.an.vEst -= 0.3; el.x += (dx / d) * paso; el.y += (dy / d) * paso; recorrido = paso; el.dir = dir; }
      if (el.anim !== 'coger') { if (el.anim !== 'andar') el.an.fase = 0.2; el.anim = this.ruta.length ? 'andar' : 'quieto'; }
      if (this.tramoEsc) { const { a, b } = this.tramoEsc, tot = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = Math.max(0, Math.min(1, 1 - Math.hypot(b[0] - el.x, b[1] - el.y) / tot)); el.escala = (a[2] + (b[2] - a[2]) * f) / this.escalaEn(el.y); }
    } else if (el.anim === 'andar') el.anim = 'quieto';
    if (el.anim !== 'andar') { if (velAntes > 0.3) el.an.vEst -= 0.45; el.an.vel = 0; }
    if (el.anim === 'coger') { const an = el.anims['coger_' + (el.dir === 'izq' ? 'der' : el.dir)]; if (an?.una && el.t > an.n / (an.fps ?? 12)) el.anim = 'quieto'; }
    // tras un rato quieto de lado, Elio se vuelve hacia el jugador
    el.an.quieto = el.anim === 'quieto' && !el.hablando && !this.ocupado && (el.dir === 'der' || el.dir === 'izq') ? el.an.quieto + dt : 0; if (el.an.quieto > 7) { el.dir = 'abajo'; el.an.vEst -= 0.3; }
    this.animaciones = this.animaciones.filter((f) => !f(dt));
    this.temblor = Math.max(0, this.temblor - dt * 6); this.r.sacudida = this.temblor > 0.05 ? [Math.sin(this.ahora * 71) * this.temblor * 0.5, Math.sin(this.ahora * 53 + 1) * this.temblor] : [0, 0];
    for (const a of this.actores.values()) {
      if (a.piedra) { const z = a.piedra, an = a.anims.quieto ?? Object.values(a.anims)[0]; a.sp.cuadro(an.col ?? 0, an.fila); a.sp.deforma(0, 1, 0); a.sp.piedra = z.p; a.sp.ponGirado(z.cx + z.dx, z.cy, a.base ?? a.y, z.e, z.giro); continue; } // estatua: quieta, de piedra
      if (a.etT !== undefined) { a.etT = a.sp.malla.visible ? a.etT + dt : 0; const k = Math.min(1, a.etT / 2.6), u = k * k * (3 - 2 * k); a.sp.etereo = 0.05 + 0.8 * u; a.bote = -16 * (1 - u) + 1.5 * Math.sin(this.ahora * 1.7); } // figura etérea: sube despacio desde el cuerpo y flota
      a.t += dt; const e = a.pintado ? this.escalaEn(a.y) * (a.escala ?? 1) * a.zoom : (a.escala ?? this.escalaEn(a.y)); let nombre: string, espejo = false;
      if (a.fijo) { nombre = a.hablando ? 'hablar' : 'quieto'; espejo = !!a.voltea; }
      else { const d = a.dir === 'izq' ? 'der' : a.dir; espejo = a.dir === 'izq'; nombre = (a.hablando ? 'hablar' : a.anim) + '_' + d; }
      const an: Anim = a.anims[nombre] ?? Object.values(a.anims)[0];
      if (a === el && an.ciclo) a.an.fase += recorrido / (an.ciclo * e);
      const cuadro = fotograma(a.an, an, nombre, a.t, dt, a.hablando);
      a.sp.cuadro((an.col ?? 0) + cuadro, an.fila);
      if (a.pintado) { const andando = a === el && el.anim === 'andar', [inc, est, resp] = deforma(a.an, dt, a === el ? (el.an.vel - velAntes) / Math.max(dt, 1e-3) : 0, a.dir === 'der' || a.dir === 'izq', andando, a.respira); a.sp.deforma(inc, est, resp); a.sp.pon(a.x - (a.sp.fw / 2) * e, a.y - a.sp.fh * e - (a.bote ?? 0), a === el && this.ordenEsc !== null ? this.ordenEsc : a.base ?? a.y, e, espejo); }
      else a.sp.pon(a.x - 12 * e, a.y - 46 * e, a.base ?? a.y, e, espejo);
      if (a === this.elio) a.sp.visible = this.modo !== 'titulo';
      for (const p of a.pies ?? []) { const an = p.d[2] * e; p.s.pon(a.x + p.d[0] * e, a.y + p.d[1] * e, an, Math.max(1.5, an * 0.32), (a.base ?? a.y) - 0.01); p.s.visible = a.sp.malla.visible; }
      if (a.sombra) { const m = this.marco(a), an = a.sp.fw * e * (m.r - m.l) * 0.85; a.sombra.pon(a.x, a.y, an, Math.max(1.5, an * 0.26), (a === el && this.ordenEsc !== null ? this.ordenEsc : a.base ?? a.y) - 0.01); a.sombra.visible = a.sp.malla.visible; }
    }
    if (this.cred && !this.cred.listo) { const c = this.cred; c.s = Math.min(c.max, c.s + dt * (this.apretado ? 90 : 15)); if (c.s >= c.max) c.listo = this.ahora; }
    if (this.cred?.listo && this.ahora - this.cred.listo > 15) this.cierraCreditos();
    if (this.intro_) { const it = this.intro_; it.t += dt; it.sp.pon(0, 0, -1, 1); } // intro fija: un zoom lento cuantizado a la rejilla de 1280x800 hacía temblar los píxeles
    this.dibujaInterfaz();
    this.r.actualizaPaleta(dt); this.r.texIndices(this.capa.img).needsUpdate = true;
    if (this.sinActores) { const vis = [...this.actores.values()].map((a) => [a, a.sp.visible] as const); for (const [a] of vis) a.sp.visible = false; this.r.pinta(); for (const [a, v] of vis) a.sp.visible = v; } else this.r.pinta();
  }
  /** Color de la hoja del menú en pergamino (tinta, oro…), o el de reserva si la hoja no está. */
  private colorMenu(k: string, d: number) { const tu = this.man.menu_ui; if (!tu) return d; const im = this.img('menu_ui'), r = (tu.indice as Record<string, number[]>)[k]; return r ? im.d[(r[1] * K + 1) * im.w + r[0] * K + 1] : d; }
  /** Icono fijo de la interfaz (bolsa y botones de arriba) con un contorno marrón muy oscuro de 1 píxel real: sin él,
   *  el borde se perdía sobre fondos claros, sobre todo al escalar la imagen a pantallas que no miden 1280x800 (móvil, 1080p).
   *  Jimbo eligió el marrón oscuro entre negro, sombra y borde interior (11 dic); con 2 píxeles se tapaba el hueco del asa. */
  private iconoUI(im: Imagen, i: number, x: number, y: number) { this.capa.silueta(im, i * 16, 0, 16, 16, x, y, this.marronOscuro(), 1); this.capa.copia(im, i * 16, 0, 16, 16, x, y); }
  /** Marrón casi negro del bloque fijo de la paleta (160..207, el de la interfaz), buscado una vez: el índice cambia si se rehace el arte. */
  private contornoUI = -1;
  private marronOscuro() { if (this.contornoUI >= 0) return this.contornoUI; const P = this.paleta; let m = this.ui.negro, d = 1e9; for (let k = 160; k < 208; k++) { const q = P[k]; if (!q) continue; const e = (q[0] - 50) ** 2 + (q[1] - 27) ** 2 + (q[2] - 13) ** 2; if (e < d) { d = e; m = k; } } return (this.contornoUI = m); }
  /** Menú de toque: cada icono con un contorno fino de tinta (dorado el que está bajo el dedo), para leerse sobre cualquier fondo sin taparlo. */
  private dibujaCtx() {
    const c = this.capa, u = this.ui, cx = this.ctx!, sel = this.ctxBajoRaton(), cur = this.img('cursores');
    const tinta = this.colorMenu('tinta', u.negro), oro = this.colorMenu('oro', u.amarillo), cj = this.ctxCajas();
    if (cj.length) { const [x0, y0] = cj[0], [x1, , w1] = cj[cj.length - 1]; c.trama(x0 + 1, y0 + 1, x1 + w1 - x0 - 2, 22, 3, u.negro); } // caja translúcida (trama a medias, como en VGA)
    cj.forEach(([x, y, w, h], i) => {
      const sx = this.man.cursores.indice[cx.ops[i].ico] * 16, ix = x + (w - 16) / 2, iy = y + (h - 16) / 2;
      c.silueta(cur, sx, 0, 16, 16, ix, iy, i === sel ? oro : tinta, i === sel ? 3 : 2); c.copia(cur, sx, 0, 16, 16, ix, iy);
    });
  }
  private dibujaInterfaz() {
    const c = this.capa, u = this.ui; c.limpia(); const mg = this.r.margen, arriba = () => { c.dx = mg.x * K; c.dy = mg.y * K; }, abajo = () => { c.dx = 0; c.dy = -mg.y * K; }, centro = () => { c.dx = c.dy = 0; }; if (this.modo === 'juego' && !this.primerPlano) this.fx.pinta(c, this.dtFx);
    // en táctil los cursores (mano, botas, lupa, flechas...) solo se ven mientras el dedo toca y un momento después
    const oculto = () => this.tactil && !this.toque && this.ahora > this.cursorHasta;
    // y la mano (usar / coger) no se pinta nunca en táctil: tapaba la opción bajo el dedo en los menús y diálogos (Jimbo, 11 dic)
    const cursor = (n: string) => { if (oculto() || (this.tactil && (n === 'usar' || n === 'coger'))) return; const pt = this.man.cursores.punta?.[n] ?? [0, 0]; c.copia(this.img('cursores'), this.man.cursores.indice[n] * 16, 0, 16, 16, this.raton.x - pt[0], this.raton.y - pt[1]); };
    if (this.modo === 'carga') return;
    if (this.modo === 'intro') {
      abajo(); const it = this.intro_; if (it) { const h = it.lineas.length * 11 + 10, y = ALTO - h; c.rect(0, y, ANCHO, h, u.negro); c.rect(0, y, ANCHO, 1, u.gris); it.lineas.forEach((l, i) => c.centrado(l, 160, y + 6 + i * 11, u.blanco)); }
      arriba(); c.dx = -mg.x * K; const ay = this.T('intro.saltar'); c.texto(ay, ANCHO - 4 - this.capa.ancho(ay), 4, u.gris, 1, false); return;
    }
    if (this.modo === 'creditos') {
      centro(); c.rect(0, 0, ANCHO, ALTO, u.negro); const cr = this.cred;
      if (cr) for (const it of cr.items) { const y = ALTO + it.y - cr.s; if (y < -24 || y > ALTO + 4) continue;
        if (it.tipo === 'gran') { if (document.fonts.check('32px Titulo')) c.ttf(it.t, 160, y - 2, u.amarillo, 56, u.naranja); else c.centrado(it.t, 160, y, u.amarillo, 2); }
        else c.centrado(it.t, 160, y, it.tipo === 'cargo' ? u.amarillo : it.tipo === 'nota' ? u.gris : u.blanco); }
      arriba(); c.dx = -mg.x * K; const sa = this.T('creditos.saltar'); c.texto(sa, ANCHO - 4 - this.capa.ancho(sa), 4, u.gris, 1, false);
      if (cr && !cr.listo && cr.s < 120) c.texto(this.T('creditos.acelera'), 4, 4, u.gris, 1, false);
      centro(); cursor('usar'); return;
    }
    if (this.acto && !this.acto.num) { centro(); c.rect(-mg.x, -mg.y, ANCHO + 2 * mg.x, ALTO + 2 * mg.y, u.negro); return; } // cargando la ilustración: negro
    if (this.acto?.ilustrada) return; // la ilustración lleva ya el número y el nombre
    if (this.acto) { // pantalla de acto: negro, pergamino del menú, número grande y nombre con la letra del título
      centro(); c.rect(-mg.x, -mg.y, ANCHO + 2 * mg.x, ALTO + 2 * mg.y, u.negro);
      const tu = this.man.menu_ui, im = this.img('menu_ui'), ix = tu.indice as Record<string, number[]>, P = ix['panel:106'], top = 47;
      const color = (k: string) => (typeof tu[k] === 'number' ? tu[k] : ix[k] ? im.d[(ix[k][1] * K + 1) * im.w + ix[k][0] * K + 1] : u.blanco); const tinta = color('tinta'), oro = color('oro');
      c.copia(im, P[0], P[1], P[2], P[3], 160 - P[2] / 2, top);
      if (document.fonts.check('32px Titulo')) {
        c.ttf(this.acto.num.toUpperCase(), 160, top + 22, oro, 72, tinta);
        const ls = this.partePx(this.acto.nombre.toUpperCase(), 36, 126 * K); ls.forEach((l, i) => c.ttf(l, 160, top + 64 + i * 12 - (ls.length - 1) * 6, tinta, 36));
      } else { c.centrado(this.acto.num, 160, top + 26, oro, 2); this.capa.parte(this.acto.nombre, 120).forEach((l, i) => c.centrado(l, 160, top + 56 + i * 11, tinta)); }
      return;
    }
    if (this.cartelAbajo) { abajo(); if (this.cartel) { const h = this.cartel.length * 13 + 16, y = 196 - h; c.rect(10, y, 300, h, u.negro); c.marco(10, y, 300, h, u.amarillo); this.cartel.forEach((l, i) => c.centrado(l, 160, y + 9 + i * 13, i === 0 ? u.amarillo : u.blanco)); } return; }
    if (this.modo === 'titulo' || this.modo === 'menu') {
      if (this.modo === 'titulo' && !this.tituloPintado()) { c.rect(0, 30, ANCHO, 50, u.negro); c.centrado(this.T('ui.titulo'), 160, 38, u.amarillo, 2); c.centrado(this.T('ui.subtitulo'), 160, 64, u.gris); c.centrado(this.T('ui.ayuda1'), 160, 168, u.blanco); c.centrado(this.T('ui.ayuda2'), 160, 179, u.blanco); this.copyright(c, 190); }
      const pg = this.pergamino();
      if (pg) {
        const tu = this.man[pg.id], im = this.img(pg.id), ix = tu.indice as Record<string, number[]>, m = this.menu(), sel = this.enMenu(), top = this.topeMenu(), H = m.length * this.filaMenu() + 16, cx = pg.cx;
        const P = ix[`panel:${H}`] ?? Object.entries(ix).filter(([k, r]) => k.startsWith('panel:') && r[3] >= H).map(([, r]) => r)[0] ?? ix['panel:112'], px = cx - P[2] / 2;
        const color = (k: string) => (typeof tu[k] === 'number' ? tu[k] : im.d[(ix[k][1] * K + 1) * im.w + ix[k][0] * K + 1]); const tinta = color('tinta'), oro = color('oro');
        if (P[3] === H) c.copia(im, P[0], P[1], P[2], H, px, top); else { c.copia(im, P[0], P[1], P[2], H - 12, px, top); c.copia(im, P[0], P[1] + P[3] - 12, P[2], 12, px, top + H - 12); }
        m.forEach((o, i) => { const r = ix[`${this.idioma}:${o.k}${i === sel ? ':s' : ''}`]; if (r) c.copia(im, r[0], r[1], r[2], r[3], Math.round(cx - r[2] / 2), this.yMenu(i) - 3); else if (document.fonts.check('32px Titulo')) c.ttf(this.T(o.k, ...(o.a ?? [])).toUpperCase(), cx, this.yMenu(i) - 1, i === sel ? oro : tinta, o.a ? 34 : 38, i === sel ? tinta : 0); else c.centrado(this.T(o.k, ...(o.a ?? [])), cx, this.yMenu(i), i === sel ? oro : tinta, 1, false); });
        abajo(); const ay = ix[`${this.idioma}:ayuda`]; if (ay) c.copia(im, ay[0], ay[1], ay[2], ay[3], Math.round(160 - ay[2] / 2), 180);
        if (this.modo === 'titulo') this.copyright(c, 190);
        arriba(); if (this.aviso && this.aviso.hasta > this.ahora) c.centrado(this.aviso.t, 160, 24, u.verde);
        centro(); cursor('usar'); return;
      }
      const m = this.menu(), sel = this.enMenu(), mx = this.xMenu(); c.rect(mx - 90, this.yMenu(0) - 8, 180, m.length * 16 + 12, u.negro); c.marco(mx - 90, this.yMenu(0) - 8, 180, m.length * 16 + 12, u.gris);
      m.forEach((o, i) => c.centrado(this.T(o.k, ...(o.a ?? [])), mx, this.yMenu(i), i === sel ? u.amarillo : u.blanco));
      if (this.aviso && this.aviso.hasta > this.ahora) c.centrado(this.aviso.t, 160, 24, u.verde);
      cursor('usar'); return;
    }
    // bolsa e inventario
    if (!this.ocupado && !this.estado.dlg) {
      arriba(); if (this.bolsa) { const hb = this.altoBolsa(); c.rect(0, 0, ANCHO, hb, u.negro); c.rect(0, hb, ANCHO, 1, u.gris); this.vista.inv.forEach((o, i) => { if (o !== this.llevando) c.copia(this.img('iconos'), this.man.iconos.indice[iconoDe(this.estado, this.datos.objetos[o])] * 16, 0, 16, 16, 22 + (i % this.porFila()) * 18, 3 + Math.floor(i / this.porFila()) * 18); }); }
      this.iconoUI(this.img('cursores'), this.man.cursores.indice.bolsa, 2, 2); centro();
      if (!this.llevando) { // botones táctiles: ver puntos activos (ojo) y menú (pergamino)
        const B = this.botones(), [vx, vy] = B.ver, [mx, my] = B.menu, [px, py] = B.pista;
        if (this.conFulgencio()) this.iconoUI(this.img('iconos'), this.man.iconos.indice[this.datos.objetos.fulgencio.icono], px + 1, py + 1);
        else this.iconoUI(this.img('botones_ui'), this.man.botones_ui.indice.pista, px + 1, py + 1);
        this.iconoUI(this.img('cursores'), this.man.cursores.indice.mirar, vx + 1, vy + 1);
        this.iconoUI(this.img('botones_ui'), this.man.botones_ui.indice.menu, mx + 1, my + 1);
        if (this.botonMapa()) { const [ax, ay] = B.mapa; this.iconoUI(this.img('iconos'), this.man.iconos.indice[this.datos.objetos.cuaderno.icono], ax + 1, ay + 1); }
      }
    }
    if (this.resaltar && this.verHasta && this.ahora > this.verHasta) { this.resaltar = false; this.verHasta = 0; }
    if (this.resaltar && !this.ocupado) for (const p of this.puntos()) { const x = p.rect[0] + p.rect[2] / 2, y = p.rect[1] + p.rect[3] / 2; c.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 5, u.negro); c.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, u.amarillo); }
    if (this.primerPlano) { const i = this.primerPlano; c.rect(0, 0, ANCHO, ALTO, u.negro); c.copia(i, 0, 0, i.w / K, i.h / K, Math.round((ANCHO - i.w / K) / 2), Math.round((ALTO - i.h / K) / 2)); }
    if (this.bocadillo) this.bocadillo.lineas.forEach((l, i) => c.centrado(l, this.bocadillo!.x, Math.round(this.bocadillo!.y) + i * 11, this.bocadillo!.color));
    if (this.cartel) { if (this.cartelAbajo) abajo(); const h = this.cartel.length * 13 + 16, x = this.cartelAbajo ? 10 : 30, an = this.cartelAbajo ? 300 : 260, y = this.cartelAbajo ? 196 - h : 100 - h / 2; c.rect(x, y, an, h, u.negro); c.marco(x, y, an, h, u.amarillo); this.cartel.forEach((l, i) => c.centrado(l, 160, y + 9 + i * 13, i === 0 ? u.amarillo : u.blanco)); }
    arriba(); if (this.aviso && this.aviso.hasta > this.ahora) c.centrado(this.aviso.t, 160, 40, u.verde);
    const ops = this.opciones();
    abajo(); if (ops.length) { const f = this.filaDlg(), y0 = ALTO - ops.length * f - 3, sel = this.opcionBajoRaton(); c.rect(0, y0 - 2, ANCHO, ALTO - y0 + 2, u.negro); ops.forEach((o, k) => c.texto(this.T(o.o.texto), 6, y0 + k * f + Math.round((f - 11) / 2), o.i === sel ? u.amarillo : u.cian, 1, false)); centro(); cursor('usar'); return; }
    centro(); if (this.ocupado) { this.ctx = null; return; } // sin cursor mientras corre una escena
    if (this.ctx) { this.dibujaCtx(); return; }
    const p = this.bajoRaton(), o = this.objBajoRaton(); let rotulo = '';
    if (this.llevando) {
      const n = this.T(nombreDe(this.estado, this.datos.objetos[this.llevando])), sobre = o && o !== this.llevando ? this.T(nombreDe(this.estado, this.datos.objetos[o])) : p ? this.T(nombreDe(this.estado, p)) : !o && this.sobreElio() ? this.T('ui.elio') : '';
      rotulo = sobre ? this.T('ui.usar_con', n, sobre) : n;
      c.copia(this.img('iconos'), this.man.iconos.indice[iconoDe(this.estado, this.datos.objetos[this.llevando])] * 16, 0, 16, 16, this.raton.x - 8, this.raton.y - 8);
    } else if (o) { rotulo = this.T(nombreDe(this.estado, this.datos.objetos[o])); cursor('coger'); }
    else if (this.enBolsa()) { rotulo = this.T('ui.bolsa'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('menu')) { rotulo = this.T('ui.menu'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('pista')) { rotulo = this.T('ui.pista'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('ver')) { rotulo = this.T('ui.ver'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('mapa')) { rotulo = this.T('ui.mapa'); cursor('usar'); }
    else if (p) { rotulo = this.T(nombreDe(this.estado, p)) + this.rotuloDcho(p.id); cursor(p.cursor === 'salir' ? flechaSalida(p) : p.cursor === 'mirar' && !this.tactil ? 'usar' : p.cursor); } // ratón: la mano de acción por defecto, no la lupa (Jimbo, 16 dic)
    else { this.ultHover = null; if (!this.sinBotas) cursor('andar'); }
    if (oculto()) rotulo = '';
    if (rotulo) { if (this.bolsa && this.raton.y - mg.y < this.altoBolsa() + 1) arriba(); else abajo(); } if (rotulo) c.centrado(rotulo, Math.max(4 + this.capa.ancho(rotulo) / 2, Math.min(ANCHO - 4 - this.capa.ancho(rotulo) / 2, 160)), this.bolsa && this.raton.y - mg.y < this.altoBolsa() + 1 ? this.altoBolsa() + 4 : 187, u.blanco); centro();
  }
}
