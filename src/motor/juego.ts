// Bucle de juego e interfaz: cursor contextual de dos botones, bolsa de inventario con arrastre,
// diálogos por árbol, guardado y carga. Todo el contenido llega de public/datos y public/arte.
import { decodificaPNG, type Imagen } from './png';
import { Render, Sprite, ANCHO, ALTO, K } from './render';
import { Capa2D } from './capa2d';
import { Caminos } from './caminos';
import { Efectos, type Efecto } from './efectos';
import { Audio, type DatosAudio } from './audio';
import { aplicar, clave, cumple, entrarInicial, estadoInicial, opcionesVisibles } from '../logica/logica';
import type { Accion, ActorDef, Datos, Dir, Estado, Evento, Pantalla, Punto } from '../logica/tipos';

import { deforma, fotograma, nuevoEstado, type Anim, type EstadoAnim } from './anim';
interface Actor { an: EstadoAnim; respira: number; id: string; sp: Sprite; x: number; y: number; dir: Dir; anim: string; t: number; anims: Record<string, Anim>; color: number; base?: number; fijo: boolean; hablando: boolean; escala?: number; zoom: number; pintado: boolean }
interface Espera { t: number; res: () => void; saltable: boolean }
const POR_FILA = 16, HUECOS = 4, CLAVE_GUARDADO = 'fdm.partida', CLAVE_PREFS = 'fdm.prefs';

const FONDO = 0.5;
/** Cursor de salida que apunta hacia donde va el camino: «flecha» del punto, o por su posición (borde izquierdo, derecho, de abajo; si no, hacia el fondo). */
function flechaSalida(p: Punto): string {
  const f = p.flecha; if (f) return f === 'der' ? 'salir' : 'salir_' + f;
  const [x, y, w, h] = p.rect;
  if (x <= 4 && w <= 90) return 'salir_izq'; if (x + w >= 316 && w <= 90) return 'salir'; if (y + h >= 196 && h <= 50) return 'salir_abajo'; return 'salir_arriba';
}
export class Juego {
  r!: Render; capa!: Capa2D; spCapa!: Sprite; audio!: Audio; datos!: Datos;
  private man: Record<string, any> = {}; private imgs = new Map<string, Imagen>(); private textos: Record<string, Record<string, string>> = {};
  private hablantes: Record<string, number> = {}; private ui: Record<string, number> = {};
  idioma = 'es'; estado!: Estado; private vista = { inv: [] as string[], vars: {} as Record<string, boolean> };
  modo: 'carga' | 'titulo' | 'intro' | 'juego' | 'menu' = 'carga'; ocupado = false; rapido = false;
  private pantalla!: Pantalla; private cam!: Caminos; private escena: Sprite[] = []; private condicionales: { sp: Sprite; si?: string }[] = [];
  private actores = new Map<string, Actor>(); private elio!: Actor; private fx = new Efectos(); private datosFx: Record<string, Efecto[]> = {}; private fxMonta: (l: Efecto[]) => void = () => {}; private fxClave: string | null = null;
  private raton = { x: 160, y: 100 }; private llevando: string | null = null; bolsa = false; private pulsado: { x: number; y: number; obj: string } | null = null;
  private esperas: Espera[] = []; private bocadillo: { lineas: string[]; x: number; y: number; color: number } | null = null;
  private primerPlano: Imagen | null = null; private cartel: string[] | null = null; private aviso: { t: string; hasta: number } | null = null;
  private ruta: [number, number][] = []; private finRuta: ((ok: boolean) => void) | null = null; private ficha = 0;
  private resaltar = false; private verHasta = 0; private toque: { t: number; x: number; y: number; largo: boolean; arrastre: boolean } | null = null; private sub: 'guardar' | 'cargar' | 'salir' | null = null; private claveGuardada: string | null = null; private ahora = 0; private finVisto = false;

  constructor(private lienzo: HTMLCanvasElement) {}
  T(k: string, ...a: string[]) { let s = this.textos[this.idioma]?.[k] ?? k; a.forEach((v, i) => (s = s.replace('%' + (i + 1), v))); return s; }

  async carga() {
    // Versión publicada: arte y datos van juntos en paq-N.png (los bytes de cada archivo son píxeles) con su índice paq.json.
    const idx: Record<string, [number, number, number]> | null = await fetch('paq.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const paq = new Map<number, Promise<Uint8Array>>();
    const trae = async (u: string): Promise<ArrayBuffer> => { const e = idx?.[u]; if (!e) return (await fetch(u)).arrayBuffer(); if (!paq.has(e[0])) paq.set(e[0], fetch(`paq-${e[0]}.png`).then((r) => r.arrayBuffer()).then(decodificaPNG).then((i) => i.d)); const d = await paq.get(e[0])!; return d.slice(e[1], e[1] + e[2]).buffer; };
    const json = async (u: string) => JSON.parse(new TextDecoder().decode(await trae(u)));
    const [man, pal, juego, objetos, es, en, audio] = await Promise.all([json('arte/manifiesto.json'), json('arte/paleta.json'), json('datos/juego.json'), json('datos/objetos.json'), json('datos/textos/es.json'), json('datos/textos/en.json'), json('datos/audio.json')]);
    this.datosFx = await json('datos/efectos.json').catch(() => ({}));
    this.man = man; this.textos = { es, en }; this.hablantes = juego.hablantes; this.ui = pal.ui;
    this.datos = { inicio: juego.inicio, genericos: juego.genericos, objetos, pantallas: {}, dialogos: {} };
    await Promise.all([
      ...juego.pantallas.map(async (p: string) => (this.datos.pantallas[p] = await json(`datos/pantallas/${p}.json`))),
      ...juego.dialogos.map(async (d: string) => (this.datos.dialogos[d] = await json(`datos/dialogos/${d}.json`))),
      ...Object.keys(man).map(async (id) => this.imgs.set(id, await decodificaPNG(await trae('arte/' + man[id].archivo)))),
    ]);
    this.r = new Render(this.lienzo, pal.colores, Object.values(pal.ciclos) as [number, number][]);
    this.capa = new Capa2D({ img: this.img('fuente'), celda: man.fuente.celda, glifos: man.fuente.glifos }, this.ui.negro);
    this.spCapa = this.r.sprite(this.capa.img); this.spCapa.pon(0, 0, 100000);
    this.audio = new Audio(audio as DatosAudio); this.audio.trae = trae;
    try { const ff = new FontFace('Titulo', await trae('fuentes/luckiest-guy.woff2')); await ff.load(); document.fonts.add(ff); } catch { /* sin letra de imprenta: se usa la de píxel */ }
    try { const p = JSON.parse(localStorage.getItem(CLAVE_PREFS) ?? '{}'); if (p.idioma) this.idioma = p.idioma; if (p.sonido === false) this.audio.activo = false; if (p.imagen === 'llenar') { this.r.modoImagen = 'llenar'; this.r.ajusta(); } } catch { /* sin preferencias */ }
    this.alTitulo();
    this.eventos(); let previo = performance.now();
    const cuadro = (t: number) => { const dt = Math.min(0.1, (t - previo) / 1000); previo = t; this.actualiza(dt); requestAnimationFrame(cuadro); };
    requestAnimationFrame(cuadro);
  }
  /** Vuelve a la pantalla de título (al arrancar y con «Salir al título»). */
  private alTitulo() {
    this.estado = estadoInicial(this.datos); this.llevando = null; this.ocupado = false; this.esperas = []; this.bocadillo = null; this.cartel = null; this.bolsa = false; this.sub = null; this.claveGuardada = null; this.ficha++;
    this.montaPantalla('mojon', null); this.elio.sp.visible = false; this.modo = 'titulo'; this.fondoTitulo(); this.audio.musica('menu');
  }
  private img(id: string) { const i = this.imgs.get(id); if (!i) throw new Error('arte desconocido: ' + id); return i; }

  // ------------------------------------------------------------ pantalla
  /** La pantalla de título sustituye la escena por la ilustración de inicio. */
  private fondoTitulo() {
    if (!this.man.fondo_inicio) return;
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; for (const a of this.actores.values()) a.sp.visible = false; this.actores.clear();
    this.r.paletaFondo(this.man.fondo_inicio.pal); const s = this.r.sprite(this.img('fondo_inicio')); s.pon(0, 0, -1); this.escena.push(s);
  }
  private montaPantalla(id: string, desde: string | null, pos?: { x: number; y: number; dir: Dir }) {
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.actores.clear();
    const p = (this.pantalla = this.datos.pantallas[id]); this.cam = new Caminos(this.img(p.mascara));
    const pon = (arte: string, x: number, y: number, orden: number) => { const s = this.r.sprite(this.img(arte)); s.iluminado = true; s.pon(x, y, orden); this.escena.push(s); return s; };
    this.r.paletaFondo(this.man[p.fondo]?.pal); this.r.luzPersonajes(p.luz); const sf = this.r.fondo(this.img(p.fondo)); sf.pon(0, 0, -1); this.escena.push(sf); this.fxMonta = (l) => this.fx.monta(this.r, sf, this.man[p.fondo]?.pal, l); this.fxClave = null;
    for (const c of p.capas ?? []) { const m = this.man[c]; pon(c, m.x, m.y, m.base); }
    for (const d of p.decorado ?? []) this.condicionales.push({ sp: pon(d.arte, d.x, d.y, d.base ?? d.y + this.img(d.arte).h / K), si: d.si });
    for (const q of p.puntos) if (q.sprite) this.condicionales.push({ sp: pon(q.sprite.arte, q.sprite.x, q.sprite.y, q.sprite.base ?? q.sprite.y + this.img(q.sprite.arte).h / K), si: q.si });
    for (const a of p.actores ?? []) { const ac = this.creaActor(a); if (a.si) this.condicionales.push({ sp: ac.sp, si: a.si }); }
    const e = pos ?? p.entradas[desde ?? 'inicio'] ?? Object.values(p.entradas)[0];
    this.elio = this.creaActor({ id: 'elio', arte: 'elio', x: e.x, y: e.y, color: this.hablantes.elio }, false); this.elio.dir = e.dir;
    this.ruta = []; this.refresca(); this.audio.musica(p.musica ?? null);
  }
  private creaActor(a: ActorDef, fijo = true): Actor {
    const m = this.man[a.arte], sp = this.r.sprite(this.img(a.arte), m.fw, m.fh); sp.iluminado = true; this.escena.push(sp);
    const ac: Actor = { id: a.id, sp, x: a.x, y: a.y, dir: 'abajo', anim: 'quieto', t: 0, anims: m.anims, color: a.color, base: a.base, fijo, hablando: false, escala: a.escala, zoom: m.zoom ?? 1, pintado: !!m.pintado, an: nuevoEstado(), respira: m.respira ?? (m.pintado ? 0.009 : 0) };
    this.actores.set(a.id, ac); return ac;
  }
  private escalaEn(y: number) { const e = this.pantalla.escala, t = Math.max(0, Math.min(1, (y - e.y0) / (e.y1 - e.y0))); return e.e0 + (e.e1 - e.e0) * t; }
  private refresca() { const s = { ...this.estado, inv: this.vista.inv, vars: this.vista.vars }; for (const c of this.condicionales) c.sp.visible = cumple(s, c.si); const l = this.datosFx[this.pantalla.id] ?? [], k = l.map((e) => (cumple(s, e.si) ? 1 : 0)).join(''); if (k !== this.fxClave) { this.fxClave = k; this.fxMonta(l.filter((e) => cumple(s, e.si))); } }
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
    const w = (a.pintado ? a.sp.fw * 0.55 : 24) * e, h = (a.pintado ? a.sp.fh * 0.92 : 46) * e; return [a.x - w / 2, a.y - h, a.x + w / 2, a.y];
  }
  /** Dónde va el texto de un diálogo: encima de la cabeza de quien habla, sin tapar la cara de nadie; si no cabe encima, al lado libre. */
  private sitioTexto(ac: Actor | undefined, an: number, alto: number): [number, number] {
    const m = this.r.margen, x0 = 4 + m.x + an / 2, x1 = ANCHO - 4 - m.x - an / 2, ymin = 24 + m.y, ymax = ALTO - 14 - m.y - alto;
    if (!ac) return [160, Math.max(ymin, 40 - alto)];
    const caja = this.cajaActor(ac), cabezas = [...this.actores.values()].filter((o) => o.sp.malla.visible).map((o) => { const c = this.cajaActor(o); return [c[0], c[1] - 2, c[2], c[1] + (c[3] - c[1]) * 0.3] as const; });
    const tapa = (x: number, y: number) => cabezas.some((c) => x - an / 2 < c[2] && x + an / 2 > c[0] && y < c[3] && y + alto > c[1]);
    const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const cands: [number, number][] = [];
    const yArriba = caja[1] - 3 - alto;
    for (const dx of [0, -0.5, 0.5, -1, 1]) cands.push([lim(ac.x + dx * an, x0, x1), lim(yArriba, ymin, ymax)]);
    for (let y = yArriba - 11; y >= ymin; y -= 11) cands.push([lim(ac.x, x0, x1), y]);
    const ancho = caja[2] - caja[0], yLado = lim(caja[1], ymin, ymax);
    cands.push([lim(caja[0] - 4 - an / 2, x0, x1), yLado], [lim(caja[2] + 4 + an / 2, x0, x1), yLado], [lim(ac.x - ancho - an / 2, x0, x1), yLado + 22]);
    return cands.find(([x, y]) => !tapa(x, y)) ?? cands[0];
  }
  private async di(quien: string, clave: string) {
    const ac = this.actores.get(quien), t = this.T(clave), lineas = this.capa.parte(t, 190);
    const an = Math.max(...lineas.map((l) => this.capa.ancho(l))), alto = lineas.length * 11;
    const pos = this.sitioTexto(ac, an, alto);
    this.bocadillo = { lineas, x: pos[0], y: pos[1], color: this.hablantes[quien] ?? this.ui.blanco };
    if (ac) ac.hablando = true;
    await this.espera(Math.max(1400, t.length * 65));
    if (ac) ac.hablando = false; this.bocadillo = null;
  }
  private async representa(ev: Evento[]) {
    for (const e of ev) {
      if (e.t === 'decir') await this.di(e.quien, e.clave);
      else if (e.t === 'inv') this.vista.inv = e.inv;
      else if (e.t === 'refrescar') { this.vista.vars = e.vars; this.refresca(); }
      else if (e.t === 'ir') { await this.funde(0); this.sincronizaVistaParcial(); this.montaPantalla(e.pantalla, e.desde); await this.funde(1); }
      else if (e.t === 'sonido') this.audio.toca(e.id);
      else if (e.t === 'primerplano') { this.primerPlano = this.img(e.arte); await this.clic(); this.primerPlano = null; }
      else if (e.t === 'anim') { const el = this.elio, an = el.anims['coger_' + (el.dir === 'izq' ? 'der' : el.dir)]; el.anim = 'coger'; el.t = 0; await this.espera(an?.una ? (((an.clave ?? an.n) + 0.5) / (an.fps ?? 12)) * 1000 : 320, false); if (!an?.una) el.anim = 'quieto'; }
      else if (e.t === 'esperar') await this.espera(e.ms);
      else if (e.t === 'muerte') { this.audio.musica('muerte'); this.r.tinte = [1, 0.35, 0.35]; this.cartel = ['', ...this.capa.parte(this.T(e.clave), 240), '', this.T('ui.muerte')]; await this.clic(); this.cartel = null; this.r.tinte = [1, 1, 1]; this.audio.musica(this.pantalla.musica ?? null); }
      else if (e.t === 'cartel') { this.cartel = this.lineasCartel(e.clave); await this.clic(); this.cartel = null; }
      else if (e.t === 'fin' && e.final) { await this.final(e.final); return; }
      else if (e.t === 'fin' && !this.finVisto) { this.finVisto = true; await this.espera(300, false); this.cartel = [this.T('ui.fin1'), '', this.T('ui.fin2'), this.T('ui.fin3')]; await this.clic(); this.cartel = null; }
    }
    this.sincronizaVista();
  }
  /** Líneas `<clave>.1`, `<clave>.2`... que existan en los textos. */
  private lineasCartel(clave: string) { const r: string[] = []; for (let i = 1; this.T(`${clave}.${i}`) !== `${clave}.${i}`; i++) r.push(...(i === 1 ? [this.T(`${clave}.${i}`)] : ['', ...this.capa.parte(this.T(`${clave}.${i}`), 240)])); return r; }
  /** Final con nombre: música propia, páginas del final, créditos y vuelta al título. */
  ultimoFinal: string | null = null; private cartelAbajo = false;
  private async final(id: string) {
    this.ultimoFinal = id; const il = this.man['fondo_final_' + id];
    await this.funde(0); this.audio.musica('final_' + id);
    if (il) { for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; for (const a of this.actores.values()) a.sp.visible = false; this.actores.clear(); this.elio.sp.visible = false; this.bocadillo = null;
      this.r.paletaFondo(il.pal); const s = this.r.sprite(this.img('fondo_final_' + id)); s.pon(0, 0, -1); this.escena.push(s); this.cartelAbajo = true; }
    else this.r.tinte = [0.25, 0.25, 0.3];
    await this.funde(1);
    this.cartel = [this.T(`final.${id}.titulo`)]; await this.clic();
    for (let i = 1; this.T(`final.${id}.${i}`) !== `final.${id}.${i}`; i++) { this.cartel = [this.T(`final.${id}.titulo`), ...this.capa.parte(this.T(`final.${id}.${i}`), 280)]; await this.clic(); }
    this.audio.musica('creditos');
    for (let i = 1; this.T(`creditos.${i}`) !== `creditos.${i}`; i++) { this.cartel = [this.T('creditos.1'), ...(i > 1 ? this.capa.parte(this.T(`creditos.${i}`), 280) : [])]; await this.clic(); }
    this.cartel = null; this.cartelAbajo = false; this.r.tinte = [1, 1, 1]; this.alTitulo();
  }
  /** Intro cinemática entre «Nueva partida» y el taller: ilustraciones fondo_intro_N con su texto intro.N, avance solo, clic pasa página, Esc la salta entera. */
  private intro_: { sp: Sprite; t: number; dur: number; lineas: string[] } | null = null; private saltarIntro = false;
  async intro() {
    const n = Array.from({ length: 12 }, (_, i) => `fondo_intro_${i + 1}`).filter((id) => this.man[id]).length;
    if (!n || this.rapido) { this.nueva(); return; }
    const ficha = ++this.ficha; this.saltarIntro = false; this.sub = null;
    await this.funde(0); if (ficha !== this.ficha) return;
    for (const s of this.escena) s.quita(); this.escena = []; this.condicionales = []; this.actores.clear(); this.elio.sp.visible = false;
    this.modo = 'intro'; this.audio.musica('intro');
    for (let i = 1; i <= n && !this.saltarIntro; i++) {
      const id = `fondo_intro_${i}`, t = this.T(`intro.${i}`), dur = Math.max(6, 2.5 + t.length * 0.06);
      this.intro_?.sp.quita(); this.r.paletaFondo(this.man[id].pal); const sp = this.r.sprite(this.img(id)); sp.pon(0, 0, -1);
      this.intro_ = { sp, t: 0, dur, lineas: this.capa.parte(t, 292) };
      await this.funde(1); if (!this.saltarIntro) await this.espera(dur * 1000); await this.funde(0);
      if (ficha !== this.ficha) return;
    }
    this.intro_?.sp.quita(); this.intro_ = null; this.nueva(); await this.funde(1);
  }
  private sincronizaVistaParcial() { /* al cambiar de pantalla la vista conserva lo ya mostrado */ }

  /** Ejecuta una acción de la lógica y representa sus eventos. */
  private async ejecuta(a: Accion) {
    this.ocupado = true; this.bolsa = false;
    const res = aplicar(this.datos, this.estado, a); this.estado = res.estado;
    await this.representa(res.eventos);
    this.ocupado = false;
  }
  private andar(x: number, y: number, instantaneo = false): Promise<boolean> {
    this.finRuta?.(false); this.finRuta = null;
    const destino = this.cam.cercano(x, y);
    if (instantaneo || this.rapido) { this.elio.x = destino[0]; this.elio.y = destino[1]; this.ruta = []; return Promise.resolve(true); }
    this.cam.obstaculos = [...this.actores.values()].filter((o) => o !== this.elio && o.sp.malla.visible && this.cam.pisable(o.x, o.y)).map((o) => { const e = this.escalaEn(o.y) * (o.pintado ? o.escala ?? 1 : 1); return { x: o.x, y: o.y, rx: 11 * e, ry: 4 * e }; });
    this.ruta = this.cam.camino([this.elio.x, this.elio.y], destino);
    if (!this.ruta.length) return Promise.resolve(Math.hypot(this.elio.x - destino[0], this.elio.y - destino[1]) < 6);
    return new Promise((res) => (this.finRuta = res));
  }
  /** Camina hasta un punto activo y actúa sobre él. */
  private async sobrePunto(p: Punto, a: Accion, instantaneo = false) {
    const ficha = ++this.ficha;
    if (!(await this.andar(p.ir[0], p.ir[1], instantaneo)) || ficha !== this.ficha) return;
    const pnj = this.actores.get(p.id);
    if (pnj && pnj !== this.elio && pnj.sp.malla.visible && Math.abs(pnj.x - this.elio.x) > 2) this.elio.dir = pnj.x > this.elio.x ? 'der' : 'izq'; // a quien le habla, se le mira
    else if (p.dir) this.elio.dir = p.dir;
    else { const dx = p.rect[0] + p.rect[2] / 2 - this.elio.x, dy = p.rect[1] + p.rect[3] - this.elio.y; this.elio.dir = Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx > 0 ? 'der' : 'izq') : dy < 0 ? 'arriba' : 'abajo'; } // mira hacia lo que toca
    await this.ejecuta(a);
  }
  /** Para el jugador automático y las pruebas: ejecuta una acción por la misma vía que un clic. */
  async accionAuto(a: Accion) {
    if (a.t === 'punto' || a.t === 'con') { const p = this.puntos().find((q) => q.id === (a.t === 'punto' ? a.id : a.punto)); if (!p) throw new Error('punto no visible: ' + JSON.stringify(a)); await this.sobrePunto(p, a); }
    else await this.ejecuta(a);
  }

  // ------------------------------------------------------------ partida
  nueva(pantalla?: string) { this.estado = estadoInicial(this.datos); if (pantalla) this.estado = { ...this.estado, pantalla, inv: [] }; this.finVisto = false; this.llevando = null; this.modo = 'juego'; this.montaPantalla(this.estado.pantalla, null); this.vista = { inv: [...this.estado.inv], vars: {} }; this.refresca(); const ev = entrarInicial(this.datos, this.estado); this.ocupado = true; void this.representa(ev).then(() => (this.ocupado = false)); }
  private claveHueco(n: number) { return CLAVE_GUARDADO + '.' + n; }
  private leeHueco(n: number): any { try { return JSON.parse(localStorage.getItem(this.claveHueco(n)) ?? 'null'); } catch { return null; } }
  guarda(n = 1) { try { localStorage.setItem(this.claveHueco(n), JSON.stringify({ estado: this.estado, x: this.elio.x, y: this.elio.y, dir: this.elio.dir, fin: this.finVisto })); this.claveGuardada = clave(this.estado); this.avisa('ui.guardada'); } catch { this.avisa('ui.sin_partida'); } }
  hayPartida() { for (let n = 1; n <= HUECOS; n++) if (this.leeHueco(n)) return true; return false; }
  cargaPartida(n = 1) {
    const g = this.leeHueco(n); if (!g) { this.avisa('ui.sin_partida'); return; }
    this.estado = g.estado; this.finVisto = !!g.fin; this.llevando = null; this.modo = 'juego'; this.sub = null; this.ocupado = false; this.esperas = []; this.bocadillo = null;
    this.montaPantalla(this.estado.pantalla, null, { x: g.x, y: g.y, dir: g.dir }); this.sincronizaVista(); this.avisa('ui.cargada'); this.claveGuardada = clave(this.estado);
  }
  /** Pantalla completa (también con la tecla F). Dentro de un iframe sin permiso el navegador la niega: se avisa. */
  pantallaCompleta() { if (document.fullscreenElement) void document.exitFullscreen(); else { const p = document.documentElement.requestFullscreen?.(); if (!p) this.avisa('ui.completa_falla'); else p.catch(() => this.avisa('ui.completa_falla')); } }
  private avisa(k: string) { this.aviso = { t: this.T(k), hasta: this.ahora + 1.6 }; }
  private prefs() { localStorage.setItem(CLAVE_PREFS, JSON.stringify({ idioma: this.idioma, sonido: this.audio.activo, imagen: this.r.modoImagen })); }

  // ------------------------------------------------------------ entrada
  private menu(): { k: string; f: () => void; a?: string[] }[] {
    if (this.sub === 'salir') return [{ k: 'ui.salir_si', f: () => this.alTitulo() }, { k: 'ui.guardar', f: () => { this.sub = 'guardar'; } }, { k: 'ui.atras', f: () => (this.sub = null) }];
    if (this.sub) {
      const sub = this.sub, items: { k: string; f: () => void; a?: string[] }[] = [];
      for (let n = 1; n <= HUECOS; n++) { const g = this.leeHueco(n); items.push({ k: 'ui.hueco', a: [String(n), g ? this.T(this.datos.pantallas[g.estado.pantalla]?.nombre ?? '') : this.T('ui.vacio')], f: () => { if (sub === 'guardar') { this.guarda(n); this.sub = null; this.modo = 'juego'; } else this.cargaPartida(n); } }); }
      items.push({ k: 'ui.atras', f: () => (this.sub = null) }); return items;
    }
    const idioma = { k: 'ui.idioma', f: () => { this.idioma = this.idioma === 'es' ? 'en' : 'es'; this.prefs(); } };
    const sonido = { k: this.audio.activo ? 'ui.sonido_si' : 'ui.sonido_no', f: () => { this.audio.ponActivo(!this.audio.activo); this.prefs(); } };
    const imagen = { k: this.r.modoImagen === 'llenar' ? 'ui.imagen_llena' : 'ui.imagen_prop', f: () => { this.r.modoImagen = this.r.modoImagen === 'llenar' ? 'proporcion' : 'llenar'; this.r.ajusta(); this.prefs(); } };
    const completa = { k: document.fullscreenElement ? 'ui.completa_si' : 'ui.completa_no', f: () => this.pantallaCompleta() };
    if (this.modo === 'titulo') return [{ k: 'ui.nueva', f: () => void this.intro() }, ...(this.hayPartida() ? [{ k: 'ui.continuar', f: () => { this.sub = 'cargar'; } }] : []), idioma, sonido, completa, imagen];
    return [{ k: 'ui.volver', f: () => (this.modo = 'juego') }, { k: 'ui.guardar', f: () => { this.sub = 'guardar'; } }, { k: 'ui.cargar', f: () => { this.sub = 'cargar'; } }, idioma, sonido, completa, imagen, { k: 'ui.salir', f: () => { if (this.claveGuardada === clave(this.estado)) this.alTitulo(); else this.sub = 'salir'; } }];
  }
  /** Título con ilustración: menú sobre pergamino a la derecha, que crece hacia arriba según el número de opciones. */
  /** Menú sobre pergamino: en el título (hoja titulo_ui, a la derecha) o en pausa (hoja pintada menu_ui, centrado). */
  private pergamino(): { id: string; cx: number; fondo: number } | null {
    if (this.modo === 'titulo' && this.man.titulo_ui) return { id: 'titulo_ui', cx: 236, fondo: 172 };
    if (this.modo === 'menu' && this.man.menu_ui) return { id: 'menu_ui', cx: 160, fondo: 100 + (this.menu().length * this.filaMenu() + 16) / 2 };
    return null;
  }
  private tituloPintado() { return this.modo === 'titulo' && !!this.man.titulo_ui; }
  private filaMenu() { return this.modo === 'menu' || (this.modo === 'titulo' && !this.sub) ? 18 : 16; }
  private topeMenu() { const pg = this.pergamino(); return Math.round((pg?.fondo ?? 172) - (this.menu().length * this.filaMenu() + 16)); }
  private xMenu() { return this.pergamino()?.cx ?? 160; }
  private yMenu(i: number) { return (this.pergamino() ? this.topeMenu() + 9 : this.modo === 'titulo' ? 92 : 62) + i * this.filaMenu(); }
  private enMenu() { return this.menu().findIndex((_m, i) => this.raton.y >= this.yMenu(i) - 2 && this.raton.y < this.yMenu(i) + 13 && Math.abs(this.raton.x - this.xMenu()) < (this.pergamino() ? 70 : 90)); }
  private bajoRaton(): Punto | null {
    let mejor: Punto | null = null, area = Infinity;
    for (const p of this.puntos()) { const [x, y, w, h] = p.rect; if (this.raton.x >= x && this.raton.x < x + w && this.raton.y >= y && this.raton.y < y + h && w * h < area) { mejor = p; area = w * h; } }
    return mejor;
  }
  private altoBolsa() { return 4 + 18 * Math.max(1, Math.ceil(this.vista.inv.length / POR_FILA)); }
  /** Ratón en coordenadas de la interfaz de arriba (la bolsa se aparta del borde recortado en modo «llenar»). */
  private ui0() { return { x: this.raton.x - this.r.margen.x, y: this.raton.y - this.r.margen.y }; }
  /** Botones táctiles arriba a la derecha (menú y ver puntos activos): rectángulos lógicos ya desplazados por el recorte. */
  private botones() { const m = this.r.margen; return { menu: [ANCHO - 20 - m.x, 2 + m.y, 18, 18], ver: [ANCHO - 40 - m.x, 2 + m.y, 18, 18] } as Record<string, number[]>; }
  private enBoton(b: string) { const [x, y, w, h] = this.botones()[b]; return this.raton.x >= x && this.raton.x < x + w && this.raton.y >= y && this.raton.y < y + h; }
  private enSaltar() { const t = this.T('intro.saltar'), w = this.capa.ancho(t); return this.raton.y < 16 + this.r.margen.y && this.raton.x > ANCHO - 10 - w - this.r.margen.x; }
  private enBolsa() { const q = this.ui0(); return q.x < 20 && q.y < 20; }
  private objBajoRaton(): string | null { const q = this.ui0(); if (!this.bolsa || q.y >= this.altoBolsa() - 1 || q.x < 22) return null; const col = Math.floor((q.x - 22) / 18), i = col + Math.max(0, Math.floor((q.y - 3) / 18)) * POR_FILA; return col < POR_FILA && i < this.vista.inv.length ? this.vista.inv[i] : null; }
  private opciones() { return this.estado.dlg && !this.ocupado ? opcionesVisibles(this.datos, this.estado) : []; }
  private opcionBajoRaton() { const o = this.opciones(), y0 = ALTO - o.length * 11 - 3; const i = Math.floor((this.raton.y + this.r.margen.y - y0) / 11); return i >= 0 && i < o.length ? o[i].i : -1; }

  private eventos() {
    const mueve = (e: MouseEvent) => { const p = this.r.aJuego(e.clientX, e.clientY); this.raton = { x: Math.max(0, Math.min(ANCHO - 1, p.x)), y: Math.max(0, Math.min(ALTO - 1, p.y)) }; };
    addEventListener('mousemove', mueve);
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousedown', (e) => { mueve(e); this.audio.arranca(); if (e.button === 0) this.izquierdo(); else if (e.button === 2) this.derecho(); });
    addEventListener('mouseup', (e) => { mueve(e); if (e.button === 0) this.suelta(); });
    addEventListener('dblclick', (e) => { mueve(e); const p = this.bajoRaton(); if (this.modo === 'juego' && !this.ocupado && !this.estado.dlg && p && p.cursor === 'salir' && !this.llevando) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'usar' }, true); });
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { this.resaltar = true; e.preventDefault(); }
      else if (this.modo === 'intro' && (e.code === 'Escape' || e.code === 'Enter')) { this.saltarIntro = true; this.salta(); }
      else if (e.code === 'Escape') { if (this.modo === 'juego' && !this.ocupado) this.modo = 'menu'; else if (this.modo === 'menu') { this.modo = 'juego'; this.sub = null; } else if (this.ocupado) this.salta(); }
      else if (e.code === 'Period' && (this.ocupado || this.modo === 'intro')) this.salta();
      else if (e.code === 'KeyF' && !e.repeat) this.pantallaCompleta();
    });
    addEventListener('keyup', (e) => { if (e.code === 'Space') this.resaltar = false; });
    // Pantallas táctiles: toque = clic izquierdo; mantener pulsado medio segundo sin mover = clic derecho (examinar);
    // empezar sobre un objeto de la bolsa = arrastrarlo. Se cancelan los eventos de ratón que el navegador simula.
    const pos = (t: Touch) => { const p = this.r.aJuego(t.clientX, t.clientY); this.raton = { x: Math.max(0, Math.min(ANCHO - 1, p.x)), y: Math.max(0, Math.min(ALTO - 1, p.y)) }; };
    addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return; e.preventDefault(); pos(e.touches[0]); this.audio.arranca();
      const arrastre = this.modo === 'juego' && !this.ocupado && !!this.objBajoRaton(), q = (this.toque = { t: this.ahora, x: this.raton.x, y: this.raton.y, largo: false as boolean, arrastre });
      if (arrastre) { this.izquierdo(); return; }
      setTimeout(() => { if (this.toque === q && !q.largo && Math.hypot(this.raton.x - q.x, this.raton.y - q.y) < 6) { q.largo = true; this.derecho(); } }, 500);
    }, { passive: false });
    addEventListener('touchmove', (e) => { if (e.touches.length === 1) { e.preventDefault(); pos(e.touches[0]); } }, { passive: false });
    addEventListener('touchend', (e) => {
      const q = this.toque; this.toque = null; if (!q) return; e.preventDefault();
      if (q.arrastre) { this.suelta(); return; }
      if (q.largo) return;
      const r = this.raton; this.raton = { x: q.x, y: q.y }; this.izquierdo(); this.raton = r; this.suelta();
    }, { passive: false });
  }
  private izquierdo() {
    if (this.modo === 'intro') { if (this.enSaltar()) this.saltarIntro = true; this.salta(); return; }
    if (this.modo === 'titulo' || this.modo === 'menu') { const i = this.enMenu(); if (i >= 0) this.menu()[i].f(); return; }
    if (this.modo !== 'juego') return;
    if (this.ocupado) { this.salta(); return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('menu')) { this.modo = 'menu'; return; }
    if (!this.estado.dlg && !this.llevando && this.enBoton('ver')) { this.resaltar = true; this.verHasta = this.ahora + 2.5; return; }
    if (this.estado.dlg) { const i = this.opcionBajoRaton(); if (i >= 0) void this.ejecuta({ t: 'opcion', i }); return; }
    if (this.enBolsa()) { this.bolsa = !this.bolsa; return; }
    const o = this.objBajoRaton();
    if (o) { if (this.llevando && this.llevando !== o) { const a = this.llevando; this.llevando = null; void this.ejecuta({ t: 'combinar', a, b: o }); } else { this.llevando = o; this.pulsado = { ...this.raton, obj: o }; } return; }
    this.sobreEscena();
  }
  private sobreEscena() {
    const p = this.bajoRaton();
    if (this.llevando) { if (p) { const obj = this.llevando; this.llevando = null; void this.sobrePunto(p, { t: 'con', obj, punto: p.id }); } else if (this.ui0().y > this.altoBolsa()) this.llevando = null; return; }
    if (p) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: p.usar ? 'usar' : 'mirar' });
    else { this.ficha++; void this.andar(this.raton.x, this.raton.y); this.bolsa = false; }
  }
  /** Arrastre: si se suelta un objeto recién cogido lejos de donde se pulsó, se usa ahí. */
  private suelta() {
    const pu = this.pulsado; this.pulsado = null;
    if (!pu || this.llevando !== pu.obj || this.ocupado || Math.hypot(this.raton.x - pu.x, this.raton.y - pu.y) < 6) return;
    const o = this.objBajoRaton();
    if (o && o !== pu.obj) { this.llevando = null; void this.ejecuta({ t: 'combinar', a: pu.obj, b: o }); } else if (!o && this.bajoRaton()) this.sobreEscena();
  }
  private derecho() {
    if (this.modo === 'intro') { this.saltarIntro = true; this.salta(); return; }
    if (this.modo !== 'juego') return;
    if (this.ocupado) { this.salta(); return; }
    if (this.llevando) { this.llevando = null; return; }
    if (this.estado.dlg) return;
    const o = this.objBajoRaton(); if (o) { void this.ejecuta({ t: 'mirarObj', obj: o }); return; }
    const p = this.bajoRaton(); if (p) void this.sobrePunto(p, { t: 'punto', id: p.id, modo: 'mirar' });
  }

  // ------------------------------------------------------------ bucle
  private dtFx = 0;
  private actualiza(dt: number) {
    // FONDO: cuánto se acorta en pantalla un paso hacia el fondo; andar en vertical avanza menos píxeles por zancada y los pies no resbalan

    this.ahora += dt; this.dtFx = dt;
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
    } else if (el.anim === 'andar') el.anim = 'quieto';
    if (el.anim !== 'andar') { if (velAntes > 0.3) el.an.vEst -= 0.45; el.an.vel = 0; }
    if (el.anim === 'coger') { const an = el.anims['coger_' + (el.dir === 'izq' ? 'der' : el.dir)]; if (an?.una && el.t > an.n / (an.fps ?? 12)) el.anim = 'quieto'; }
    // tras un rato quieto de lado, Elio se vuelve hacia el jugador
    el.an.quieto = el.anim === 'quieto' && !el.hablando && !this.ocupado && (el.dir === 'der' || el.dir === 'izq') ? el.an.quieto + dt : 0; if (el.an.quieto > 7) { el.dir = 'abajo'; el.an.vEst -= 0.3; }
    for (const a of this.actores.values()) {
      a.t += dt; const e = a.pintado ? this.escalaEn(a.y) * (a.escala ?? 1) * a.zoom : (a.escala ?? this.escalaEn(a.y)); let nombre: string, espejo = false;
      if (a.fijo) nombre = a.hablando ? 'hablar' : 'quieto';
      else { const d = a.dir === 'izq' ? 'der' : a.dir; espejo = a.dir === 'izq'; nombre = (a.hablando ? 'hablar' : a.anim) + '_' + d; }
      const an: Anim = a.anims[nombre] ?? Object.values(a.anims)[0];
      if (a === el && an.ciclo) a.an.fase += recorrido / (an.ciclo * e);
      const cuadro = fotograma(a.an, an, nombre, a.t, dt, a.hablando);
      a.sp.cuadro((an.col ?? 0) + cuadro, an.fila);
      if (a.pintado) { const andando = a === el && el.anim === 'andar', [inc, est, resp] = deforma(a.an, dt, a === el ? (el.an.vel - velAntes) / Math.max(dt, 1e-3) : 0, a.dir === 'der' || a.dir === 'izq', andando, a.respira); a.sp.deforma(inc, est, resp); a.sp.pon(a.x - (a.sp.fw / 2) * e, a.y - a.sp.fh * e, a.base ?? a.y, e, espejo); }
      else a.sp.pon(a.x - 12 * e, a.y - 46 * e, a.base ?? a.y, e, espejo);
      if (a === this.elio) a.sp.visible = this.modo !== 'titulo';
    }
    if (this.intro_) { const it = this.intro_; it.t += dt; it.sp.pon(0, 0, -1, 1); } // intro fija: un zoom lento cuantizado a la rejilla de 1280x800 hacía temblar los píxeles
    this.dibujaInterfaz();
    this.r.actualizaPaleta(dt); this.r.texIndices(this.capa.img).needsUpdate = true; this.r.pinta();
  }
  private dibujaInterfaz() {
    const c = this.capa, u = this.ui; c.limpia(); const mg = this.r.margen, arriba = () => { c.dx = mg.x * K; c.dy = mg.y * K; }, abajo = () => { c.dx = 0; c.dy = -mg.y * K; }, centro = () => { c.dx = c.dy = 0; }; if (this.modo === 'juego' && !this.primerPlano) this.fx.pinta(c, this.dtFx);
    const cursor = (n: string) => { const pt = this.man.cursores.punta?.[n] ?? [0, 0]; c.copia(this.img('cursores'), this.man.cursores.indice[n] * 16, 0, 16, 16, this.raton.x - pt[0], this.raton.y - pt[1]); };
    if (this.modo === 'carga') return;
    if (this.modo === 'intro') {
      abajo(); const it = this.intro_; if (it) { const h = it.lineas.length * 11 + 10, y = ALTO - h; c.rect(0, y, ANCHO, h, u.negro); c.rect(0, y, ANCHO, 1, u.gris); it.lineas.forEach((l, i) => c.centrado(l, 160, y + 6 + i * 11, u.blanco)); }
      arriba(); c.dx = -mg.x * K; const ay = this.T('intro.saltar'); c.texto(ay, ANCHO - 4 - this.capa.ancho(ay), 4, u.gris, 1, false); return;
    }
    if (this.cartelAbajo) { abajo(); if (this.cartel) { const h = this.cartel.length * 13 + 16, y = 196 - h; c.rect(10, y, 300, h, u.negro); c.marco(10, y, 300, h, u.amarillo); this.cartel.forEach((l, i) => c.centrado(l, 160, y + 9 + i * 13, i === 0 ? u.amarillo : u.blanco)); } return; }
    if (this.modo === 'titulo' || this.modo === 'menu') {
      if (this.modo === 'titulo' && !this.tituloPintado()) { c.rect(0, 30, ANCHO, 50, u.negro); c.centrado(this.T('ui.titulo'), 160, 38, u.amarillo, 2); c.centrado(this.T('ui.subtitulo'), 160, 64, u.gris); c.centrado(this.T('ui.ayuda1'), 160, 176, u.blanco); c.centrado(this.T('ui.ayuda2'), 160, 187, u.blanco); }
      const pg = this.pergamino();
      if (pg) {
        const tu = this.man[pg.id], im = this.img(pg.id), ix = tu.indice as Record<string, number[]>, m = this.menu(), sel = this.enMenu(), top = this.topeMenu(), H = m.length * this.filaMenu() + 16, cx = pg.cx;
        const P = ix[`panel:${H}`] ?? Object.entries(ix).filter(([k, r]) => k.startsWith('panel:') && r[3] >= H).map(([, r]) => r)[0] ?? ix['panel:112'], px = cx - P[2] / 2;
        const color = (k: string) => (typeof tu[k] === 'number' ? tu[k] : im.d[(ix[k][1] * K + 1) * im.w + ix[k][0] * K + 1]); const tinta = color('tinta'), oro = color('oro');
        if (P[3] === H) c.copia(im, P[0], P[1], P[2], H, px, top); else { c.copia(im, P[0], P[1], P[2], H - 12, px, top); c.copia(im, P[0], P[1] + P[3] - 12, P[2], 12, px, top + H - 12); }
        m.forEach((o, i) => { const r = ix[`${this.idioma}:${o.k}${i === sel ? ':s' : ''}`]; if (r) c.copia(im, r[0], r[1], r[2], r[3], Math.round(cx - r[2] / 2), this.yMenu(i) - 3); else if (document.fonts.check('32px Titulo')) c.ttf(this.T(o.k, ...(o.a ?? [])).toUpperCase(), cx, this.yMenu(i) - 1, i === sel ? oro : tinta, 34, i === sel ? tinta : 0); else c.centrado(this.T(o.k, ...(o.a ?? [])), cx, this.yMenu(i), i === sel ? oro : tinta, 1, false); });
        abajo(); const ay = ix[`${this.idioma}:ayuda`]; if (ay) c.copia(im, ay[0], ay[1], ay[2], ay[3], Math.round(160 - ay[2] / 2), 189);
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
      arriba(); if (this.bolsa) { const hb = this.altoBolsa(); c.rect(0, 0, ANCHO, hb, u.negro); c.rect(0, hb, ANCHO, 1, u.gris); this.vista.inv.forEach((o, i) => { if (o !== this.llevando) c.copia(this.img('iconos'), this.man.iconos.indice[this.datos.objetos[o].icono] * 16, 0, 16, 16, 22 + (i % POR_FILA) * 18, 3 + Math.floor(i / POR_FILA) * 18); }); }
      c.copia(this.img('cursores'), this.man.cursores.indice.bolsa * 16, 0, 16, 16, 2, 2); centro();
      if (!this.llevando) { // botones táctiles: ver puntos activos (ojo) y menú (tres rayas)
        const B = this.botones(), [vx, vy] = B.ver, [mx, my] = B.menu;
        c.copia(this.img('cursores'), this.man.cursores.indice.mirar * 16, 0, 16, 16, vx + 1, vy + 1);
        for (const k of [0, 1, 2]) { c.rect(mx + 2, my + 3 + k * 5, 14, 3, u.negro); c.rect(mx + 3, my + 3.5 + k * 5, 12, 2, u.amarillo); }
      }
    }
    if (this.resaltar && this.verHasta && this.ahora > this.verHasta) { this.resaltar = false; this.verHasta = 0; }
    if (this.resaltar && !this.ocupado) for (const p of this.puntos()) { const x = p.rect[0] + p.rect[2] / 2, y = p.rect[1] + p.rect[3] / 2; c.rect(Math.round(x) - 2, Math.round(y) - 2, 5, 5, u.negro); c.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, u.amarillo); }
    if (this.primerPlano) { const i = this.primerPlano; c.rect(0, 0, ANCHO, ALTO, u.negro); c.copia(i, 0, 0, i.w / K, i.h / K, Math.round((ANCHO - i.w / K) / 2), Math.round((ALTO - i.h / K) / 2)); }
    if (this.bocadillo) this.bocadillo.lineas.forEach((l, i) => c.centrado(l, this.bocadillo!.x, Math.round(this.bocadillo!.y) + i * 11, this.bocadillo!.color));
    if (this.cartel) { if (this.cartelAbajo) abajo(); const h = this.cartel.length * 13 + 16, x = this.cartelAbajo ? 10 : 30, an = this.cartelAbajo ? 300 : 260, y = this.cartelAbajo ? 196 - h : 100 - h / 2; c.rect(x, y, an, h, u.negro); c.marco(x, y, an, h, u.amarillo); this.cartel.forEach((l, i) => c.centrado(l, 160, y + 9 + i * 13, i === 0 ? u.amarillo : u.blanco)); }
    arriba(); if (this.aviso && this.aviso.hasta > this.ahora) c.centrado(this.aviso.t, 160, 40, u.verde);
    const ops = this.opciones();
    abajo(); if (ops.length) { const y0 = ALTO - ops.length * 11 - 3, sel = this.opcionBajoRaton(); c.rect(0, y0 - 2, ANCHO, ALTO - y0 + 2, u.negro); ops.forEach((o, k) => c.texto(this.T(o.o.texto), 6, y0 + k * 11, o.i === sel ? u.amarillo : u.cian, 1, false)); centro(); cursor('usar'); return; }
    centro(); if (this.ocupado) return; // sin cursor mientras corre una escena
    const p = this.bajoRaton(), o = this.objBajoRaton(); let rotulo = '';
    if (this.llevando) {
      const n = this.T(this.datos.objetos[this.llevando].nombre), sobre = o && o !== this.llevando ? this.T(this.datos.objetos[o].nombre) : p ? this.T(p.nombre) : '';
      rotulo = sobre ? this.T('ui.usar_con', n, sobre) : n;
      c.copia(this.img('iconos'), this.man.iconos.indice[this.datos.objetos[this.llevando].icono] * 16, 0, 16, 16, this.raton.x - 8, this.raton.y - 8);
    } else if (o) { rotulo = this.T(this.datos.objetos[o].nombre); cursor('coger'); }
    else if (this.enBolsa()) { rotulo = this.T('ui.bolsa'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('menu')) { rotulo = this.T('ui.menu'); cursor('usar'); }
    else if (!this.estado.dlg && this.enBoton('ver')) { rotulo = this.T('ui.ver'); cursor('usar'); }
    else if (p) { rotulo = this.T(p.nombre); cursor(p.cursor === 'salir' ? flechaSalida(p) : p.cursor); }
    else cursor('andar');
    if (rotulo) { if (this.bolsa && this.raton.y - mg.y < this.altoBolsa() + 1) arriba(); else abajo(); } if (rotulo) c.centrado(rotulo, Math.max(4 + this.capa.ancho(rotulo) / 2, Math.min(ANCHO - 4 - this.capa.ancho(rotulo) / 2, 160)), this.bolsa && this.raton.y - mg.y < this.altoBolsa() + 1 ? this.altoBolsa() + 4 : 187, u.blanco); centro();
  }
}
