// Sintetizador FM de dos operadores por voz (portadora + moduladora con envolventes), al estilo de las
// tarjetas OPL2/OPL3, sobre Web Audio. No es una emulación exacta del chip: es síntesis FM con los mismos principios.
export interface Parche { c: number; m: number; indice: number; a: number; d: number; s: number; r: number; vol: number; caida?: number; ruido?: boolean }
export interface Tema { bpm: number; pistas: { instr: string; notas: string }[] }
export interface DatosAudio { parches: Record<string, Parche>; sonidos: Record<string, { instr: string; notas: string; bpm: number }>; temas: Record<string, Tema>; grabadas?: string[]; capas?: string[] }
/** Capas de un tema grabado (public/datos/musica-capas.json): duración del bucle y pulso medido. */
export interface InfoCapas { dur: number; bpm: number; fase: number }
type Mezcla = { armonia: number; bajo: number; ritmo: number; tension: number };
/** Reglas de la música adaptativa (public/datos/musica.json). */
export interface DatosMusica {
  niveles: Record<string, Mezcla>; orden: string[]; porTema: Record<string, string>; porPantalla: Record<string, string>;
  reglas?: { pantalla?: string; tema?: string; si: string; nivel: string }[];
  dialogo: { ritmo: number; tension: number; total: number }; tapado: { frecuencia: number; total: number }; quietoSegundos: number;
}
const CAPAS = ['armonia', 'bajo', 'ritmo'] as const;
/** Tema en capas sonando: tres fuentes en bucle que arrancan juntas, cada una con su volumen. */
interface Sonando { id: string; info: InfoCapas; nodos: AudioBufferSourceNode[]; g: Record<(typeof CAPAS)[number], GainNode>; grupo: GainNode; t0: number; off: number }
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
  private para() { clearInterval(this.temporizador); const f = this.fuente; this.fuente = null; if (f && this.ctx) { const t = this.ctx.currentTime; f.g.gain.setTargetAtTime(0, t, 0.15); f.n.stop(t + 0.8); } this.sueltaCapas(this.ctx?.currentTime ?? 0, 0.15); }

  // ------------------------------------------------------------ música adaptativa (estilo iMUSE, hecha a nuestra manera)
  /** Condiciones de las reglas de musica.json (el juego pone aquí cumple() sobre su estado). */
  cumple: (c: string) => boolean = () => false;
  private cfg: DatosMusica | null = null; private info: Record<string, InfoCapas> = {}; private cargaCfg: Promise<void> | null = null;
  private bufs = new Map<string, Promise<AudioBuffer[] | null>>(); private son: Sonando | null = null; private pantallaId: string | null = null;
  private recuerda = new Map<string, { pos: number; t: number }>(); private tensionG!: GainNode; private filtro!: BiquadFilterNode;
  private nivelAct = 'normal'; private sit = { dialogo: false, tapado: false }; private gesto = 0; private repaso = 0; private pulsoT = 0; private sigBeat = { n: 0, k: 0 };
  /** Nivel que toca ahora (para pruebas y depuración). */
  get nivel() { return this.nivelAct; } get capasSonando() { return this.son?.id ?? null; }
  private config() {
    if (!this.cargaCfg && this.trae) {
      const lee = (u: string) => this.trae!(u).then((b) => JSON.parse(new TextDecoder().decode(b)));
      this.cargaCfg = Promise.all([lee('datos/musica.json'), lee('datos/musica-capas.json')]).then(([c, i]) => { this.cfg = c; this.info = i; }).catch(() => {});
    }
    return this.cargaCfg ?? Promise.resolve();
  }
  /** Nivel de la pantalla: primera regla que se cumple, luego porPantalla, porTema y 'normal'. */
  private nivelBase() {
    const c = this.cfg; if (!c) return 'normal'; const p = this.pantallaId, t = this.tema;
    for (const r of c.reglas ?? []) if ((!r.pantalla || r.pantalla === p) && (!r.tema || r.tema === t) && this.cumple(r.si)) return r.nivel;
    return (p && c.porPantalla[p]) || (t && c.porTema[t]) || 'normal';
  }
  /** Mezcla efectiva: nivel de la pantalla, un escalón menos si el jugador lleva rato sin tocar nada, y el ritmo apartado en los diálogos. */
  private mezcla(): { m: Mezcla; total: number } {
    const c = this.cfg!; let n = this.nivelBase();
    if (this.gesto && performance.now() - this.gesto > c.quietoSegundos * 1000) { const i = c.orden.indexOf(n); if (i > 0) n = c.orden[i - 1]; }
    this.nivelAct = n; const m = { ...(c.niveles[n] ?? c.niveles.normal) }; let total = 1;
    if (this.sit.dialogo) { m.ritmo *= c.dialogo.ritmo; m.tension *= c.dialogo.tension; total *= c.dialogo.total; }
    if (this.sit.tapado) total *= c.tapado.total;
    return { m, total };
  }
  private aplicaMezcla(t: number, tau: number) {
    const s = this.son, ctx = this.ctx; if (!s || !ctx || !this.cfg) return; const { m, total } = this.mezcla(); this.aplicado = this.nivelAct;
    for (const k of CAPAS) s.g[k].gain.setTargetAtTime(m[k] * total, t, tau);
    this.tensionG.gain.setTargetAtTime(Math.min(1, m.tension) * total * 0.9, t, tau); this.dobleTension = m.tension > 1;
    this.filtro.frequency.setTargetAtTime(this.sit.tapado ? this.cfg.tapado.frecuencia : 20000, ctx.currentTime, 0.12);
  }
  private dobleTension = false; private aplicado = '';
  /** Lo llama el juego en cada fotograma: diálogo abierto, menú o bolsa encima. Los cambios de nivel entran al siguiente tiempo de compás. */
  sigue(sit: { dialogo: boolean; tapado: boolean }) {
    if (!this.son || !this.ctx || !this.cfg) return; const ctx = this.ctx;
    if (sit.dialogo !== this.sit.dialogo || sit.tapado !== this.sit.tapado) { this.sit = { ...sit }; this.aplicaMezcla(ctx.currentTime, 0.18); return; }
    if (ctx.currentTime < this.repaso) return; this.repaso = ctx.currentTime + 0.5; this.mezcla();
    if (this.nivelAct !== this.aplicado) this.aplicaMezcla(this.proximoTiempo(this.son, ctx.currentTime + 0.05, false), 0.6);
  }
  /** Siguiente tiempo (o primer tiempo de compás si llega pronto) del tema que suena, en tiempo del AudioContext. */
  private proximoTiempo(s: Sonando, desde: number, compas: boolean) {
    const per = 60 / s.info.bpm, pos = this.posicion(s, desde), d = s.info.dur;
    let k = Math.ceil((pos - s.info.fase) / per); if (k < 0) k = 0;
    if (compas) { const kc = Math.ceil(k / 4) * 4; if ((kc - k) * per < 1.6) k = kc; }
    const enBuf = s.info.fase + k * per; return enBuf < d ? desde + (enBuf - pos) : desde + (d - pos) + s.info.fase; // si cae tras el final del bucle, al primer tiempo de la vuelta siguiente
  }
  private posicion(s: Sonando, t: number) { const d = s.info.dur; return (((s.off + (t - s.t0)) % d) + d) % d; }
  /** Baja el tema en capas que suena y se acuerda de por dónde iba (al volver a él en menos de 3 minutos sigue desde ese compás). */
  private sueltaCapas(t: number, tau: number) {
    const s = this.son; if (!s || !this.ctx) return; this.son = null; clearInterval(this.pulsoT);
    this.recuerda.set(s.id, { pos: this.posicion(s, t), t: performance.now() });
    s.grupo.gain.setTargetAtTime(0, t, tau); for (const n of s.nodos) n.stop(t + tau * 8 + 0.1);
    this.tensionG.gain.setTargetAtTime(0, t, tau);
  }
  private capas(id: string) {
    let p = this.bufs.get(id);
    if (!p) {
      p = Promise.all(CAPAS.map((c) => this.trae!(`musica/${id}-${c}.ogg`).then((b) => this.ctx!.decodeAudioData(b.slice(0))))).catch(() => null);
      this.bufs.set(id, p);
      for (const k of [...this.bufs.keys()]) if (this.bufs.size > 2 && k !== id && k !== this.son?.id) this.bufs.delete(k); // en memoria, como mucho el tema actual y el anterior
    }
    return p;
  }
  private enCapas(id: string) {
    void Promise.all([this.config(), this.capas(id)]).then(([, bufs]) => {
      const ctx = this.ctx; if (this.tema !== id || !ctx || this.son?.id === id) return;
      const info = this.info[id]; if (!bufs || !info || !this.cfg) { this.grabada(id); return; }
      const ahora = ctx.currentTime, antes = this.son, T = antes ? this.proximoTiempo(antes, ahora + 0.08, true) : ahora + 0.05;
      if (antes) this.sueltaCapas(T, 0.35);
      const per = 60 / info.bpm, r = this.recuerda.get(id); let off = info.fase;
      if (r && performance.now() - r.t < 180000) { const k = Math.floor((r.pos - info.fase) / per / 4) * 4; if (k > 0) off = info.fase + k * per; }
      const grupo = ctx.createGain(); grupo.gain.value = 0; grupo.gain.setTargetAtTime(1.6, T, antes ? 0.12 : 0.3); grupo.connect(this.filtro);
      const g = {} as Sonando['g'], nodos = bufs.map((b, i) => { const n = ctx.createBufferSource(), gi = ctx.createGain(); n.buffer = b; n.loop = true; n.connect(gi); gi.connect(grupo); g[CAPAS[i]] = gi; n.start(T, off); return n; });
      const s: Sonando = { id, info, nodos, g, grupo, t0: T, off }; this.son = s;
      const { m, total } = this.mezcla(); for (const k of CAPAS) g[k].gain.value = m[k] * total; this.aplicaMezcla(T, 0.05);
      this.sigBeat = { n: 0, k: Math.max(0, Math.ceil((off - info.fase) / per - 1e-6)) }; this.pulsoT = window.setInterval(() => this.pulso(), 90); this.pulso();
    });
  }
  /** Capa de tensión: golpes FM graves en cada tiempo (más fuerte en el primero del compás) y, en peligro, un chasquido a contratiempo. */
  private pulso() {
    const s = this.son, ctx = this.ctx; if (!s || !ctx || ctx.state !== 'running') return;
    const per = 60 / s.info.bpm, d = s.info.dur, hasta = ctx.currentTime + 0.35, golpe = this.datos.parches.golpe, plat = this.datos.parches.platillo;
    for (let i = 0; i < 64; i++) {
      // tiempo k de la vuelta n del bucle, contando desde que arrancó el tema
      const enBuf = s.info.fase + this.sigBeat.k * per; if (enBuf >= d) { this.sigBeat = { n: this.sigBeat.n + 1, k: 0 }; continue; }
      const t = s.t0 + this.sigBeat.n * d - s.off + enBuf; if (t > hasta) break; this.sigBeat.k++;
      if (t < ctx.currentTime || t < s.t0 - 0.01 || this.tensionG.gain.value < 0.01 && !this.quiereTension()) continue;
      const fuerte = (this.sigBeat.k - 1) % 4 === 0;
      if (golpe) this.voz({ ...golpe, vol: golpe.vol * (fuerte ? 1 : 0.55) }, 33, t, per * 0.5, this.tensionG);
      if (this.dobleTension && plat) this.voz(plat, 84, t + per / 2, 0.05, this.tensionG);
    }
  }
  private quiereTension() { return !!this.cfg && this.mezcla().m.tension > 0; }
  private grabada(id: string) {
    let p = this.grab.get(id); if (!p) { p = this.trae!(`musica/${id}.ogg`).then((b) => this.ctx!.decodeAudioData(b.slice(0))).catch(() => null); this.grab.set(id, p); }
    void p.then((buf) => {
      if (this.tema !== id || !this.ctx || this.fuente) return; if (!buf) { this.fm(id); return; }
      const n = this.ctx.createBufferSource(), g = this.ctx.createGain(); n.buffer = buf; n.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1.6, this.ctx.currentTime, 0.2); n.connect(g); g.connect(this.filtro); n.start(); this.fuente = { n, g };
    });
  }

  /** Los navegadores solo dejan sonar tras un gesto del usuario. */
  arranca() {
    this.gesto = performance.now();
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    this.salida = this.ctx.createGain(); this.salida.gain.value = this.activo ? 0.5 : 0; this.salida.connect(this.ctx.destination);
    this.musicaG = this.ctx.createGain(); this.musicaG.gain.value = 0.55; this.musicaG.connect(this.salida);
    this.filtro = this.ctx.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 20000; this.filtro.connect(this.musicaG);
    this.tensionG = this.ctx.createGain(); this.tensionG.gain.value = 0; this.tensionG.connect(this.filtro); void this.config();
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
    const paso = 60 / s.bpm / 4, t = this.ctx.currentTime + 0.01;
    for (const [ini, dur, notas] of parsea(s.notas).ev) for (const n of notas) this.voz(this.datos.parches[s.instr], n, t + ini * paso, dur * paso * 0.9, this.salida);
  }
  /** Tema de la pantalla. Si es un tema en capas y ya sonaba otro en capas, el cambio entra a tiempo (al compás) con fundido cruzado;
   * si es el mismo tema, no se corta: solo cambia la mezcla según la pantalla. */
  musica(id: string | null, pantalla: string | null = null) {
    this.pantallaId = pantalla;
    if (id === this.tema) { if (this.son && this.ctx) this.aplicaMezcla(this.proximoTiempo(this.son, this.ctx.currentTime + 0.05, false), 0.6); return; }
    this.tema = id; const capas = !!id && !!this.ctx && !!this.trae && this.datos.grabadas?.includes(id) && this.tieneCapas(id);
    if (capas && this.son) { clearInterval(this.temporizador); const f = this.fuente; this.fuente = null; if (f) { f.g.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.15); f.n.stop(this.ctx!.currentTime + 0.8); } }
    else this.para();
    if (!id || !this.ctx) return; if (capas) this.enCapas(id); else if (this.trae && this.datos.grabadas?.includes(id)) this.grabada(id); else this.fm(id);
  }
  /** Temas separados en capas (los de juego): los dice audio.json en 'capas'. */
  private tieneCapas(id: string) { return !!this.datos.capas?.includes(id); }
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
