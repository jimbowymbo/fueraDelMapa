// Sintetizador FM de dos operadores por voz (portadora + moduladora con envolventes), al estilo de las
// tarjetas OPL2/OPL3, sobre Web Audio. No es una emulación exacta del chip: es síntesis FM con los mismos principios.
export interface Parche { c: number; m: number; indice: number; a: number; d: number; s: number; r: number; vol: number; caida?: number; ruido?: boolean }
export interface Tema { bpm: number; pistas: { instr: string; notas: string }[] }
export interface DatosAudio { parches: Record<string, Parche>; sonidos: Record<string, { instr: string; notas: string; bpm: number; capas?: { instr: string; notas: string }[]; baja?: number }>; temas: Record<string, Tema>; grabadas?: string[]; compas?: string[] }
/** Pulso medido de un tema grabado (public/datos/musica-pulso.json): duración del bucle, bpm y fase del primer tiempo. */
export interface InfoPulso { dur: number; bpm: number; fase: number }
const VOL = 1.6; // volumen de los temas grabados (como antes)
/** Versión de la música que se oye: la grabación original o las orquestadas para dos tarjetas de los 90 (public/musica/sb y /roland). */
export type Tarjeta = 'original' | 'sb' | 'roland';
export const TARJETAS: Tarjeta[] = ['original', 'sb', 'roland'];
type Nivel = { volumen: number; filtro: number };
/** Reglas de la música por zonas (public/datos/musica.json). */
export interface DatosMusica {
  niveles: Record<string, Nivel>; orden: string[]; porTema: Record<string, string>; porPantalla: Record<string, string>;
  reglas?: { pantalla?: string; tema?: string; si: string; nivel: string }[]; fundido: number;
  dialogo: { total: number }; tapado: { frecuencia: number; total: number };
}
/** Tema completo sonando en bucle, con su volumen (g) dentro de su grupo (fundidos de entrada y salida) y su filtro de brillo. */
interface Sonando { id: string; info: InfoPulso; nodo: AudioBufferSourceNode; g: GainNode; brillo: BiquadFilterNode; grupo: GainNode; t0: number; off: number }
const NOTAS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n: string) { const m = /^([A-G])(#|b)?(-?\d)$/.exec(n)!; return 12 * (parseInt(m[3]) + 1) + NOTAS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
/** "G4:2 B4+D5:4 -:2" -> eventos [paso, duración, notas midi]. La duración va en semicorcheas. */
function parsea(s: string) { let t = 0; const ev: [number, number, number[]][] = []; for (const tok of s.trim().split(/\s+/)) { const [n, d] = tok.split(':'), dur = parseInt(d); if (n !== '-') ev.push([t, dur, n.split('+').map(midi)]); t += dur; } return { ev, total: t }; }
export class Audio {
  ctx: AudioContext | null = null; private salida!: GainNode; private musicaG!: GainNode;
  activo = true; private tema: string | null = null; private temporizador = 0; private pistas: { instr: string; ev: [number, number, number[]][]; total: number }[] = [];
  private t0 = 0; private paso = 0; private total = 0; private durPaso = 0.1;
  /** Música grabada (public/musica/<id>.ogg): se carga al pedirla y suena en bucle; si falta o no se puede decodificar, suena el tema FM. */
  trae: ((u: string) => Promise<ArrayBuffer>) | null = null; private grab = new Map<string, Promise<AudioBuffer | null>>(); private fuente: { n: AudioBufferSourceNode; g: GainNode } | null = null;
  constructor(private datos: DatosAudio) {}
  private para() { clearInterval(this.temporizador); const f = this.fuente; this.fuente = null; if (f && this.ctx) { const t = this.ctx.currentTime; f.g.gain.setTargetAtTime(0, t, 0.15); f.n.stop(t + 0.8); } this.suelta(this.ctx?.currentTime ?? 0, 0.5); }

  // ------------------------------------------------------------ música por zonas
  // Los temas suenan completos, tal cual se grabaron (sin trocear ni cambiar tempo). Al cambiar de tema, el nuevo entra
  // en el siguiente compás del que sonaba con un fundido cruzado. Dentro de una zona el tema no se corta; cada pantalla
  // solo puede bajarle volumen y brillo (nivel), y los diálogos, el menú y la bolsa lo bajan un poco más.
  /** Condiciones de las reglas de musica.json (el juego pone aquí cumple() sobre su estado). */
  cumple: (c: string) => boolean = () => false;
  private cfg: DatosMusica | null = null; private info: Record<string, InfoPulso> = {}; private cargaCfg: Promise<void> | null = null;
  private son: Sonando | null = null; private pantallaId: string | null = null;
  private recuerda = new Map<string, { pos: number; t: number }>(); private filtro!: BiquadFilterNode;
  private nivelAct = 'normal'; private sit = { dialogo: false, tapado: false };
  /** Nivel que toca ahora (para pruebas y depuración). */
  get nivel() { return this.nivelAct; } get temaSonando() { return this.son?.id ?? null; }
  private tarj: Tarjeta = 'original'; private infoTarj: Record<string, InfoPulso> = {};
  get tarjeta() { return this.tarj; }
  /** Cambia de tarjeta de sonido: el tema que suena vuelve a empezar en la otra versión. */
  ponTarjeta(t: Tarjeta) {
    if (t === this.tarj) return; this.tarj = t; this.grab.clear(); this.recuerda.clear();
    const id = this.tema; if (!id || !this.ctx) return; this.para(); this.tema = null; this.musica(id, this.pantallaId);
  }
  private config() {
    if (!this.cargaCfg && this.trae) {
      const lee = (u: string) => this.trae!(u).then((b) => JSON.parse(new TextDecoder().decode(b)));
      this.cargaCfg = Promise.all([lee('datos/musica.json'), lee('datos/musica-pulso.json'), lee('datos/musica-pulso-tarjetas.json')]).then(([c, i, t]) => { this.cfg = c; this.info = i; this.infoTarj = t; }).catch(() => {});
    }
    return this.cargaCfg ?? Promise.resolve();
  }
  /** Nivel de la pantalla: primera regla que se cumple, luego porPantalla, porTema y 'normal'. */
  private nivelBase() {
    const c = this.cfg; if (!c) return 'normal'; const p = this.pantallaId, t = this.tema;
    for (const r of c.reglas ?? []) if ((!r.pantalla || r.pantalla === p) && (!r.tema || r.tema === t) && this.cumple(r.si)) return r.nivel;
    return (p && c.porPantalla[p]) || (t && c.porTema[t]) || 'normal';
  }
  private mezcla(): Nivel {
    const c = this.cfg!, n = this.nivelBase(); this.nivelAct = n; const v = c.niveles[n] ?? c.niveles.normal;
    return { volumen: v.volumen * (this.sit.dialogo ? c.dialogo.total : 1) * (this.sit.tapado ? c.tapado.total : 1), filtro: v.filtro };
  }
  private aplicaMezcla(tau: number) {
    const s = this.son, ctx = this.ctx; if (!s || !ctx || !this.cfg) return; const { volumen, filtro } = this.mezcla(), t = ctx.currentTime;
    s.g.gain.setTargetAtTime(volumen, t, tau); s.brillo.frequency.setTargetAtTime(filtro, t, tau);
    this.filtro.frequency.setTargetAtTime(this.sit.tapado ? this.cfg.tapado.frecuencia : 20000, t, 0.12);
  }
  /** Lo llama el juego en cada fotograma: diálogo abierto, menú o bolsa encima. */
  sigue(sit: { dialogo: boolean; tapado: boolean }) {
    if (!this.son || !this.ctx || !this.cfg) return;
    if (sit.dialogo !== this.sit.dialogo || sit.tapado !== this.sit.tapado) { const lento = sit.dialogo !== this.sit.dialogo; this.sit = { ...sit }; this.aplicaMezcla(lento ? 0.4 : 0.18); }
  }
  /** Primer tiempo del siguiente compás del tema que suena (si falta menos de 0,25 s, el de después), en tiempo del AudioContext. */
  private proximoCompas(s: Sonando, desde: number) {
    const per = 60 / s.info.bpm, pos = this.posicion(s, desde), d = s.info.dur;
    let k = Math.ceil((pos - s.info.fase) / per / 4) * 4; if (k < 0) k = 0;
    if ((s.info.fase + k * per - pos) < 0.25) k += 4;
    const enBuf = s.info.fase + k * per; return enBuf < d ? desde + (enBuf - pos) : desde + (d - pos) + s.info.fase; // tras el final del bucle: primer tiempo de la vuelta siguiente
  }
  private posicion(s: Sonando, t: number) { const d = s.info.dur; return (((s.off + (t - s.t0)) % d) + d) % d; }
  /** Funde el tema que suena desde t y se acuerda de por dónde iba (al volver a él en menos de 3 minutos sigue desde ese compás). */
  private suelta(t: number, dur: number) {
    const s = this.son; if (!s || !this.ctx) return; this.son = null;
    this.recuerda.set(s.id, { pos: this.posicion(s, t), t: performance.now() });
    s.grupo.gain.cancelScheduledValues(t); s.grupo.gain.setValueAtTime(VOL, t); s.grupo.gain.linearRampToValueAtTime(0, t + dur); s.nodo.stop(t + dur + 0.1);
  }
  private enZona(id: string) {
    const tarj = this.tarj;
    void Promise.all([this.config(), this.carga(id)]).then(([, buf]) => {
      const ctx = this.ctx; if (this.tarj !== tarj || this.tema !== id || !ctx || this.son?.id === id) return;
      const it = tarj === 'original' ? undefined : this.infoTarj[id], info = it && buf && Math.abs(buf.duration - it.dur) < 0.05 ? it : this.info[id]; if (!buf || !info || !this.cfg) { this.grabada(id); return; }
      const antes = this.son, fd = this.cfg.fundido, T = antes ? this.proximoCompas(antes, ctx.currentTime + 0.05) : ctx.currentTime + 0.05;
      if (antes) this.suelta(T, fd);
      const per = 60 / info.bpm, r = this.recuerda.get(id); let off = 0;
      if (r && performance.now() - r.t < 180000) { const k = Math.floor((r.pos - info.fase) / per / 4) * 4; if (k > 0) off = info.fase + k * per; }
      const grupo = ctx.createGain(), g = ctx.createGain(), brillo = ctx.createBiquadFilter(), nodo = ctx.createBufferSource();
      brillo.type = 'lowpass'; brillo.Q.value = 0.5; nodo.buffer = buf; nodo.loop = true;
      nodo.connect(brillo); brillo.connect(g); g.connect(grupo); grupo.connect(this.filtro);
      grupo.gain.setValueAtTime(0, ctx.currentTime); grupo.gain.setValueAtTime(0, T); grupo.gain.linearRampToValueAtTime(VOL, T + (antes ? fd : 0.8));
      this.son = { id, info, nodo, g, brillo, grupo, t0: T, off };
      const m = this.mezcla(); g.gain.value = m.volumen; brillo.frequency.value = m.filtro; this.aplicaMezcla(0.05);
      nodo.start(T, off);
    });
  }
  private graba(id: string) {
    let p = this.grab.get(id);
    if (!p) {
      const lee = (u: string) => this.trae!(u).then((b) => this.ctx!.decodeAudioData(b.slice(0))), orig = `musica/${id}.ogg`;
      p = (this.tarj === 'original' ? lee(orig) : lee(`musica/${this.tarj}/${id}.ogg`).catch(() => lee(orig))).catch(() => null); // sin conexión puede faltar la otra tarjeta: suena la original
      this.grab.set(id, p);
    }
    return p;
  }
  private carga(id: string) {
    const p = this.graba(id);
    for (const k of [...this.grab.keys()]) if (this.grab.size > 3 && k !== id && k !== this.son?.id) this.grab.delete(k); // en memoria, pocos temas
    return p;
  }
  private grabada(id: string) {
    const p = this.graba(id);
    const tarj = this.tarj;
    void p.then((buf) => {
      if (this.tarj !== tarj || this.tema !== id || !this.ctx || this.fuente) return; if (!buf) { this.fm(id); return; }
      const n = this.ctx.createBufferSource(), g = this.ctx.createGain(); n.buffer = buf; n.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1.6, this.ctx.currentTime, 0.2); n.connect(g); g.connect(this.filtro); n.start(); this.fuente = { n, g };
    });
  }

  /** Los navegadores solo dejan sonar tras un gesto del usuario. */
  arranca() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    this.salida = this.ctx.createGain(); this.salida.gain.value = this.activo ? 0.5 : 0; this.salida.connect(this.ctx.destination);
    this.musicaG = this.ctx.createGain(); this.musicaG.gain.value = 0.55; this.musicaG.connect(this.salida);
    this.filtro = this.ctx.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 20000; this.filtro.connect(this.musicaG);
    void this.config();
    if (this.tema) { const t = this.tema; this.tema = null; this.musica(t, this.pantallaId); }
  }
  ponActivo(v: boolean) { this.activo = v; if (this.ctx) this.salida.gain.setTargetAtTime(v ? 0.5 : 0, this.ctx.currentTime, 0.05); }
  private voz(p: Parche, nota: number, t: number, dur: number, destino: AudioNode) {
    const ctx = this.ctx!, f = 440 * 2 ** ((nota - 69) / 12);
    const por = ctx.createOscillator(), mod = ctx.createOscillator(), gm = ctx.createGain(), env = ctx.createGain();
    por.frequency.value = f * p.c; mod.frequency.value = f * p.m;
    gm.gain.setValueAtTime(f * p.indice, t); if (p.caida) gm.gain.exponentialRampToValueAtTime(Math.max(1, f * p.indice * p.caida), t + dur);
    mod.connect(gm); gm.connect(por.frequency);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(p.vol, t + p.a); env.gain.linearRampToValueAtTime(p.vol * p.s, t + p.a + p.d);
    const fin = Math.max(t + dur, t + p.a + p.d); env.gain.setValueAtTime(p.vol * p.s, fin); env.gain.linearRampToValueAtTime(0, fin + p.r);
    por.connect(env); env.connect(destino); por.start(t); mod.start(t); por.stop(fin + p.r + 0.02); mod.stop(fin + p.r + 0.02);
  }
  toca(id: string) {
    if (!this.ctx || !this.activo) return; const s = this.datos.sonidos[id]; if (!s) return;
    const paso = 60 / s.bpm / 4, t = this.ctx.currentTime + 0.01; let fin = 0;
    for (const c of [{ instr: s.instr, notas: s.notas }, ...(s.capas ?? [])]) {
      const p = parsea(c.notas); fin = Math.max(fin, p.total * paso);
      for (const [ini, dur, notas] of p.ev) for (const n of notas) this.voz(this.datos.parches[c.instr], n, t + ini * paso, dur * paso * 0.9, this.salida);
    }
    if (s.baja !== undefined) { // la música baja mientras suena el efecto largo (fanfarria) y vuelve después
      const g = this.musicaG.gain; g.cancelScheduledValues(t); g.setTargetAtTime(s.baja, t, 0.05); g.setTargetAtTime(0.55, t + fin + 0.3, 0.5);
    }
  }
  /** Tema de la pantalla. Si es un tema por zonas y ya sonaba otro, el nuevo entra al compás del anterior con fundido cruzado;
   * si es el mismo tema, no se corta: solo cambia la mezcla según la pantalla. */
  musica(id: string | null, pantalla: string | null = null) {
    this.pantallaId = pantalla;
    if (id === this.tema) { this.aplicaMezcla(0.6); return; }
    this.tema = id; const zona = !!id && !!this.ctx && !!this.trae && this.datos.grabadas?.includes(id) && this.porZonas(id);
    if (zona && this.son) { clearInterval(this.temporizador); const f = this.fuente; this.fuente = null; if (f) { f.g.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.15); f.n.stop(this.ctx!.currentTime + 0.8); } }
    else this.para();
    if (!id || !this.ctx) return; if (zona) this.enZona(id); else if (this.trae && this.datos.grabadas?.includes(id)) this.grabada(id); else this.fm(id);
  }
  /** Temas de juego que cambian al compás: los dice audio.json en 'compas' (su pulso, en musica-pulso.json). */
  private porZonas(id: string) { return !!this.datos.compas?.includes(id); }
  private fm(id: string) {
    const tema = this.datos.temas[id]; if (!tema || !this.ctx) return;
    this.pistas = tema.pistas.map((p) => ({ instr: p.instr, ...parsea(p.notas) })); this.total = Math.max(...this.pistas.map((p) => p.total));
    this.durPaso = 60 / tema.bpm / 4; this.t0 = this.ctx.currentTime + 0.1; this.paso = 0;
    this.temporizador = window.setInterval(() => this.programa(), 80); this.programa();
  }
  /** Programa con antelación los pasos que caen en la próxima ventana de 300 ms. */
  private programa() {
    const ctx = this.ctx!; if (ctx.state !== 'running') { this.t0 = ctx.currentTime + 0.1 - this.paso * this.durPaso; return; }
    while (this.t0 + this.paso * this.durPaso < ctx.currentTime + 0.3) {
      const local = this.paso % this.total, t = this.t0 + this.paso * this.durPaso;
      for (const p of this.pistas) for (const [ini, dur, notas] of p.ev) if (ini === local) for (const n of notas) this.voz(this.datos.parches[p.instr], n, t, dur * this.durPaso * 0.85, this.musicaG);
      this.paso++;
    }
  }
}
