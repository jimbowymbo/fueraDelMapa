// Sintetizador FM de dos operadores por voz (portadora + moduladora con envolventes), al estilo de las
// tarjetas OPL2/OPL3, sobre Web Audio. No es una emulación exacta del chip: es síntesis FM con los mismos principios.
export interface Parche { c: number; m: number; indice: number; a: number; d: number; s: number; r: number; vol: number; caida?: number; ruido?: boolean }
export interface Tema { bpm: number; pistas: { instr: string; notas: string }[] }
export interface DatosAudio { parches: Record<string, Parche>; sonidos: Record<string, { instr: string; notas: string; bpm: number }>; temas: Record<string, Tema>; grabadas?: string[] }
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
  private para() { clearInterval(this.temporizador); const f = this.fuente; this.fuente = null; if (f && this.ctx) { const t = this.ctx.currentTime; f.g.gain.setTargetAtTime(0, t, 0.15); f.n.stop(t + 0.8); } }
  private grabada(id: string) {
    let p = this.grab.get(id); if (!p) { p = this.trae!(`musica/${id}.ogg`).then((b) => this.ctx!.decodeAudioData(b.slice(0))).catch(() => null); this.grab.set(id, p); }
    void p.then((buf) => {
      if (this.tema !== id || !this.ctx || this.fuente) return; if (!buf) { this.fm(id); return; }
      const n = this.ctx.createBufferSource(), g = this.ctx.createGain(); n.buffer = buf; n.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1.6, this.ctx.currentTime, 0.2); n.connect(g); g.connect(this.musicaG); n.start(); this.fuente = { n, g };
    });
  }

  /** Los navegadores solo dejan sonar tras un gesto del usuario. */
  arranca() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    this.salida = this.ctx.createGain(); this.salida.gain.value = this.activo ? 0.5 : 0; this.salida.connect(this.ctx.destination);
    this.musicaG = this.ctx.createGain(); this.musicaG.gain.value = 0.55; this.musicaG.connect(this.salida);
    if (this.tema) { const t = this.tema; this.tema = null; this.musica(t); }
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
  musica(id: string | null) {
    if (id === this.tema) return; this.tema = id; this.para();
    if (!id || !this.ctx) return; if (this.trae && this.datos.grabadas?.includes(id)) this.grabada(id); else this.fm(id);
  }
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
