// Mapa del cuaderno de Elio: hojas de pergamino donde cada pantalla visitada aparece dibujada a tinta (con una nota de Elio),
// unida a sus vecinas por caminos. Las salidas que aún no ha cruzado se ven como caminos a medio trazar con un «?».
// Tocar un sitio muestra su nota y, si se puede llegar sin cambiar nada de la partida (ver logica/viaje.ts), el botón «Ir allí».
// Va en HTML por encima del juego (como src/carta.ts): los toques, clics y teclas no llegan al juego.
// Datos: datos/mapa.json, viñetas mapa/lineas.webp + mapa/tono.webp y letra mapa/kalam.woff2 (los saca herramientas/mapa/genera.py).
import type { Juego } from './motor/juego';
import type { Cmd } from './logica/tipos';
import { puntosVisibles } from './logica/logica';

interface Hoja { id: string; pantallas: Record<string, [number, number]>; enlaces: Record<string, [number, number]> }
interface DatosMapa { tesela: [number, number]; columnas: number; orden: string[]; hojas: Hoja[] }
type Zona = { x: number; y: number; w: number; h: number; f: () => void };

const PW = 1000, PH = 625, NW = 130, NH = 81;
const TINTA = '#3a2410', ROJO = '#a3201a', PAPEL = '#ead8aa';
const css = `
.fdm-mapa{position:fixed;inset:0;z-index:15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(12,7,3,.82);
  user-select:none;-webkit-user-select:none;font-family:'FdmMano',Georgia,serif;color:${TINTA};opacity:0;transition:opacity .25s;touch-action:manipulation}
.fdm-mapa.visto{opacity:1}
.fdm-mapa .caja{position:relative;box-shadow:0 6px 30px rgba(0,0,0,.7);border-radius:6px;overflow:hidden}
.fdm-mapa canvas{display:block;cursor:default;image-rendering:auto}
.fdm-mapa .barra{display:flex;align-items:center;gap:8px;color:#f1dfb2;font-size:20px;line-height:1.1;max-width:100%}
.fdm-mapa .barra .t{text-align:center;min-width:12em}
.fdm-mapa .barra .t small{display:block;font-size:13px;opacity:.75}
.fdm-mapa button{font:inherit;color:#f3dfa8;background:#7a2a12;border:2px solid #3a1d08;border-radius:8px;min-width:44px;min-height:40px;padding:2px 12px;cursor:pointer;font-size:20px}
.fdm-mapa button:disabled{opacity:.35;cursor:default}
.fdm-mapa .cierra{margin-left:10px}
.fdm-mapa .ficha{position:absolute;bottom:8px;max-width:40%;background:rgba(245,230,192,.96);border:2px solid #6b4320;border-radius:8px;padding:8px 12px 10px;
  box-shadow:0 3px 12px rgba(40,20,5,.45);font-size:17px;line-height:1.2;display:none}
.fdm-mapa .ficha h3{margin:0 0 4px;font-size:20px;font-weight:normal;color:${ROJO}}
.fdm-mapa .ficha p{margin:0 0 6px}
.fdm-mapa .ficha .estado{font-size:15px;opacity:.85;margin:0}
.fdm-mapa .ficha button{margin-top:2px}
@media (max-height:480px){.fdm-mapa{gap:2px}.fdm-mapa .barra{font-size:16px}.fdm-mapa .barra .t small{font-size:11px}.fdm-mapa button{min-height:34px;font-size:17px}
  .fdm-mapa .ficha{font-size:12px;padding:4px 8px 6px;max-width:36%}.fdm-mapa .ficha h3{font-size:14px;margin:0 0 2px}.fdm-mapa .ficha p{margin:0 0 3px}.fdm-mapa .ficha .estado{font-size:11px}.fdm-mapa .ficha button{min-height:30px;font-size:15px;padding:0 10px}}`;

/** Salidas de una pantalla según lo que hay en sus «usar» (aunque estén dentro de un «si»). */
function destinosDe(cmds: Cmd[] | undefined, r: Set<string>) { for (const c of cmds ?? []) { if ('ir' in c) r.add(c.ir); else if ('si' in c) { destinosDe(c.entonces, r); destinosDe(c.sino, r); } } return r; }
/** Pseudoaleatorio estable por texto (el temblor de cada camino no cambia entre dibujos). */
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 10000) / 10000; }

export function preparaMapa(j: Juego) {
  let ui: MapaUI | null = null;
  return { abre: () => { (ui ??= new MapaUI(j)).abre(); } };
}

class MapaUI {
  private datos: DatosMapa | null = null; private tinta: HTMLCanvasElement | null = null; private papel: HTMLCanvasElement | null = null; private cargando: Promise<void> | null = null;
  private raiz: HTMLDivElement | null = null; private lienzo!: HTMLCanvasElement; private ficha!: HTMLDivElement; private titulo!: HTMLDivElement; private ant!: HTMLButtonElement; private sig!: HTMLButtonElement;
  private hoja = 0; private sel: string | null = null; private zonas: Zona[] = []; private escala = 1;
  private destinos = new Map<string, unknown>(); private anim = new Map<string, number>(); private sonados = new Set<string>(); private t0 = 0; private pide = 0;
  constructor(private j: Juego) {}
  private T(k: string, ...a: string[]) { return this.j.T(k, ...a); }

  private async carga() {
    const trae = (u: string) => this.j.trae(u);
    const [dm, lin, ton, letra] = await Promise.all([trae('datos/mapa.json'), trae('mapa/lineas.webp'), trae('mapa/tono.webp'), trae('mapa/kalam.woff2').catch(() => null)]);
    this.datos = JSON.parse(new TextDecoder().decode(dm));
    if (letra) { try { const f = new FontFace('FdmMano', letra); await f.load(); document.fonts.add(f); } catch { /* sin letra a mano: Georgia */ } }
    const img = (b: ArrayBuffer) => new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(), u = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = mal; i.src = u; });
    const [il, it] = await Promise.all([img(lin), img(ton)]);
    const px = (i: HTMLImageElement) => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
    // Viñetas: contornos del atlas + rayado y aguada según el tono (como herramientas/mapa/genera.py, que solo guarda los canales lisos)
    const W = il.width, H = il.height, L = px(il), Tn = px(it), mW = it.width, mitad = mW / 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!, out = x.createImageData(W, H), o = out.data;
    const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
      const i = (y * W + xx) * 4, k = ((y >> 1) * mW + (xx >> 1)) * 4, gs = Tn[k] / 255, bo = Tn[k + mitad * 4] / 255;
      const r1 = (xx + y) % 4 < 1.2 ? cl((0.32 - gs) / 0.12) : 0, r2 = ((xx - y) % 4 + 4) % 4 < 1.2 ? cl((0.14 - gs) / 0.08) : 0;
      const tin = Math.max(L[i] / 255, Math.max(r1, r2) * 0.8 * bo), agua = cl(1 - gs) * 0.28 * bo, al = 1 - (1 - tin) * (1 - agua);
      if (al <= 0) continue; const w2 = agua * (1 - tin);
      o[i] = (52 * tin + 150 * w2) / al; o[i + 1] = (30 * tin + 110 * w2) / al; o[i + 2] = (14 * tin + 60 * w2) / al; o[i + 3] = al * 255;
    }
    x.putImageData(out, 0, 0); this.tinta = c;
    // Papel: grano, manchas y dobleces, una vez a tamaño de página
    const p = document.createElement('canvas'); p.width = PW; p.height = PH; const g = p.getContext('2d')!;
    g.fillStyle = PAPEL; g.fillRect(0, 0, PW, PH);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 9000; n++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,80,30' : '255,250,230'},${0.05 + rnd() * 0.08})`; g.fillRect(rnd() * PW, rnd() * PH, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (let n = 0; n < 6; n++) { const cx = rnd() * PW, cy = rnd() * PH, r = 30 + rnd() * 70, gr = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r); gr.addColorStop(0, 'rgba(150,100,40,0.015)'); gr.addColorStop(0.92, 'rgba(130,85,30,0.05)'); gr.addColorStop(1, 'rgba(130,85,30,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
    const v = g.createRadialGradient(PW / 2, PH / 2, PH * 0.35, PW / 2, PH / 2, PW * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(90,50,15,0.38)'); g.fillStyle = v; g.fillRect(0, 0, PW, PH);
    g.strokeStyle = 'rgba(110,70,30,0.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(PW / 2, 0); g.lineTo(PW / 2, PH); g.moveTo(0, PH / 2); g.lineTo(PW, PH / 2); g.stroke();
    // rosa de los vientos, muy tenue, en el centro
    g.save(); g.translate(PW / 2, PH / 2); g.globalAlpha = 0.1; g.strokeStyle = TINTA; g.fillStyle = TINTA; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, 120, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 100, 0, 7); g.stroke();
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, l = k % 2 ? 80 : 150; g.beginPath(); g.moveTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + 0.35) * 22, Math.sin(a + 0.35) * 22); g.lineTo(Math.cos(a - 0.35) * 22, Math.sin(a - 0.35) * 22); g.closePath(); if (k % 2 === 0) g.fill(); else g.stroke(); }
    g.font = '28px FdmMano, Georgia, serif'; g.textAlign = 'center'; g.fillText('N', 0, -158); g.restore();
    this.papel = p;
  }

  async abre() {
    if (this.raiz) return;
    this.monta();
    if (!this.datos) { try { await (this.cargando ??= this.carga()); } catch (e) { console.error(e); this.cierra(); return; } }
    if (!this.raiz) return;
    const d = this.datos!, aqui = this.j.estado.pantalla;
    this.destinos = this.j.destinos();
    this.hoja = Math.max(0, d.hojas.findIndex((h) => aqui in h.pantallas));
    this.empiezaHoja(true);
    requestAnimationFrame(() => this.raiz?.classList.add('visto'));
  }
  private monta() {
    if (!document.getElementById('fdm-mapa-css')) { const st = document.createElement('style'); st.id = 'fdm-mapa-css'; st.textContent = css; document.head.appendChild(st); }
    const r = (this.raiz = document.createElement('div')); r.className = 'fdm-mapa'; r.setAttribute('role', 'dialog'); r.setAttribute('aria-label', this.T('mapa.titulo'));
    r.innerHTML = `<div class="caja"><canvas></canvas><div class="ficha"></div></div><div class="barra"><button class="ant" aria-label="◀">◀</button><div class="t"></div><button class="sig" aria-label="▶">▶</button><button class="cierra"></button></div>`;
    for (const ev of ['mousedown', 'mouseup', 'mousemove', 'touchstart', 'touchend', 'touchmove', 'dblclick', 'contextmenu', 'wheel'] as const) r.addEventListener(ev, (e) => e.stopPropagation());
    this.lienzo = r.querySelector('canvas')!; this.ficha = r.querySelector('.ficha')!; this.titulo = r.querySelector('.t')!;
    this.ant = r.querySelector('.ant')!; this.sig = r.querySelector('.sig')!;
    const cierra = r.querySelector('.cierra') as HTMLButtonElement; cierra.textContent = this.T('mapa.cerrar'); cierra.onclick = () => this.cierra();
    this.ant.onclick = () => this.pasa(-1); this.sig.onclick = () => this.pasa(1);
    this.lienzo.addEventListener('click', (e) => this.toca(e));
    this.lienzo.addEventListener('mousemove', (e) => { const z = this.zona(e); this.lienzo.style.cursor = z ? 'pointer' : 'default'; });
    r.addEventListener('click', (e) => { if (e.target === r) this.cierra(); });
    document.addEventListener('keydown', this.tecla, true);
    addEventListener('resize', this.ajusta);
    document.body.appendChild(r); this.ajusta();
    this.titulo.textContent = this.T('mapa.titulo');
  }
  private tecla = (e: KeyboardEvent) => {
    if (!this.raiz) return; e.stopPropagation();
    if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); this.cierra(); }
    else if (e.code === 'ArrowLeft') this.pasa(-1); else if (e.code === 'ArrowRight') this.pasa(1);
  };
  cierra() {
    if (!this.raiz) return; const r = this.raiz; this.raiz = null; cancelAnimationFrame(this.pide);
    for (const id of this.anim.keys()) this.j.enMapa.add(id); this.anim.clear();
    document.removeEventListener('keydown', this.tecla, true); removeEventListener('resize', this.ajusta);
    r.classList.remove('visto'); setTimeout(() => r.remove(), 250);
  }
  private ajusta = () => {
    if (!this.raiz) return; const barra = innerHeight < 480 ? 40 : 52, w = Math.max(200, Math.min(innerWidth - 12, (innerHeight - barra - 14) * (PW / PH))), h = w * (PH / PW), dpr = Math.min(3, devicePixelRatio || 1);
    this.lienzo.style.width = w + 'px'; this.lienzo.style.height = h + 'px'; this.lienzo.width = Math.round(w * dpr); this.lienzo.height = Math.round(h * dpr); this.escala = w / PW;
    this.dibuja();
  };
  /** Hojas que ya tienen alguna pantalla visitada. */
  private hojasVistas() { return this.datos!.hojas.map((h, i) => (Object.keys(h.pantallas).some((p) => this.j.visitadas.has(p)) ? i : -1)).filter((i) => i >= 0); }
  private pasa(d: number) { const v = this.hojasVistas(), k = v.indexOf(this.hoja), n = v[k + d]; if (n === undefined) return; this.hoja = n; this.empiezaHoja(false); }
  private vaAHoja(i: number) { this.hoja = i; this.empiezaHoja(false); }
  /** Prepara la hoja: las pantallas visitadas que aún no había dibujado salen a tinta una tras otra; luego se elige la última (o donde está Elio). */
  private empiezaHoja(abriendo: boolean) {
    const h = this.datos!.hojas[this.hoja], v = this.hojasVistas(), k = v.indexOf(this.hoja);
    this.ant.disabled = k <= 0; this.sig.disabled = k < 0 || k >= v.length - 1;
    this.titulo.innerHTML = `<small></small><span></span>`; this.titulo.querySelector('small')!.textContent = this.T('mapa.titulo'); this.titulo.querySelector('span')!.textContent = this.T('mapa.hoja.' + h.id);
    const nuevas = [...this.j.visitadas].filter((p) => p in h.pantallas && !this.j.enMapa.has(p));
    this.anim = new Map(nuevas.map((p, i) => [p, 350 + i * 420])); this.t0 = performance.now();
    const aqui = this.j.estado.pantalla;
    this.sonados.clear(); this.sel = nuevas.length || !abriendo ? null : aqui in h.pantallas ? aqui : null;
    this.pintaFicha(); this.anima();
  }
  private anima = () => {
    cancelAnimationFrame(this.pide); if (!this.raiz) return;
    const t = performance.now() - this.t0; let falta = false;
    for (const [p, ini] of this.anim) { if (t < ini + 750) falta = true; if (t >= ini && !this.sonados.has(p)) { this.sonados.add(p); this.j.audio.toca('pluma'); } }
    this.dibuja();
    if (falta) this.pide = requestAnimationFrame(this.anima);
    else if (this.anim.size) { const ult = [...this.anim.keys()].pop()!; for (const p of this.anim.keys()) this.j.enMapa.add(p); this.anim.clear(); this.sel = ult; this.pintaFicha(); this.dibuja(); }
  };
  private avance(p: string) { const ini = this.anim.get(p); if (ini === undefined) return 1; const t = performance.now() - this.t0 - ini; return Math.max(0, Math.min(1, t / 700)); }

  private dibuja() {
    if (!this.raiz || !this.datos || !this.papel || !this.tinta) return;
    const c = this.lienzo.getContext('2d')!, k = this.lienzo.width / PW, d = this.datos, h = d.hojas[this.hoja], j = this.j, vis = j.visitadas;
    c.setTransform(k, 0, 0, k, 0, 0); c.drawImage(this.papel, 0, 0); this.zonas = [];
    const enHoja = Object.keys(h.pantallas).filter((p) => vis.has(p)), aqui = j.estado.pantalla, puede = !!j.estado.vars.ruta_copiada;
    const salidas = (p: string) => { const r = new Set<string>(); for (const q of puntosVisibles(j.datos, { ...j.estado, pantalla: p })) destinosDe(q.usar, r); r.delete(p); return r; };
    const camino = (ax: number, ay: number, bx: number, by: number, sem: string, hasta = 1, discontinuo = false, color = TINTA) => {
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, o = (hash(sem) - 0.5) * 0.22 * l, mx = (ax + bx) / 2 - (dy / l) * o, my = (ay + by) / 2 + (dx / l) * o;
      c.save(); c.strokeStyle = color; c.lineCap = 'round'; if (discontinuo) c.setLineDash([9, 8]);
      const n = 24, tope = Math.round(n * hasta), pt = (t: number) => [(1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t * t * by];
      for (const [lw, al, desv] of [[2.6, 0.85, 0], [1.2, 0.5, 1.4]] as const) { c.lineWidth = lw; c.globalAlpha *= al; c.beginPath(); for (let i = 0; i <= tope; i++) { const [x, y] = pt(i / n); if (i) c.lineTo(x + desv, y - desv); else c.moveTo(x + desv, y - desv); } c.stroke(); c.globalAlpha /= al; }
      c.restore(); return pt(hasta);
    };
    const interrogante = (x: number, y: number) => { c.save(); c.fillStyle = PAPEL; c.strokeStyle = TINTA; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.stroke(); c.fillStyle = TINTA; c.font = '18px FdmMano, Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y + 1); c.restore(); };
    const hojaDe = (p: string) => d.hojas.findIndex((x) => p in x.pantallas);
    // caminos (debajo de las viñetas); los rótulos van al final, encima de todo
    const rotulos: { t: string; x: number; y: number; color: string; fs: number; al: number }[] = [];
    const hechos = new Set<string>();
    for (const a of enHoja) {
      const [ax, ay] = h.pantallas[a], fa = this.avance(a);
      for (const b of salidas(a)) {
        const par = [a, b].sort().join('>'); if (hechos.has(par)) continue; hechos.add(par);
        const fb = this.avance(b), al = Math.min(fa, vis.has(b) ? fb : 1);
        if (al <= 0) continue; c.save(); c.globalAlpha = al;
        if (b in h.pantallas) {
          const [bx, by] = h.pantallas[b];
          if (vis.has(b)) camino(ax, ay, bx, by, par);
          else { const [x, y] = camino(ax, ay, bx, by, par, 0.5, true); interrogante(x, y); }
        } else {
          const en = h.enlaces[`${a}>${b}`]; if (!en) { c.restore(); continue; }
          const [ex, ey] = camino(ax, ay, en[0], en[1], par, 0.92, !vis.has(b), vis.has(b) ? ROJO : TINTA);
          if (!vis.has(b)) interrogante(ex, ey);
          else {
            const i = hojaDe(b), txt = '→ ' + this.T(j.datos.pantallas[b].nombre);
            c.font = '15px FdmMano, Georgia, serif'; const w = c.measureText(txt).width, x = Math.max(w / 2 + 6, Math.min(PW - w / 2 - 6, en[0])), y = Math.max(14, Math.min(PH - 12, en[1]));
            rotulos.push({ t: txt, x, y, color: ROJO, fs: 15, al: al });
            this.zonas.push({ x: x - w / 2 - 6, y: y - 14, w: w + 12, h: 28, f: () => this.vaAHoja(i) });
          }
        }
        c.restore();
      }
    }
    // viñetas
    const tw = d.tesela[0], th = d.tesela[1];
    for (const p of enHoja) {
      const [x, y] = h.pantallas[p], f = this.avance(p); if (f <= 0) continue;
      const i = d.orden.indexOf(p), sx = (i % d.columnas) * tw, sy = Math.floor(i / d.columnas) * th, x0 = x - NW / 2, y0 = y - NH / 2;
      const lejos = puede && p !== aqui && !this.destinos.has(p);
      c.save(); c.globalAlpha = lejos ? 0.55 : 1;
      c.beginPath(); c.rect(x0 - 2, y0 - 2, (NW + 4) * f, NH + 4); c.clip();
      c.fillStyle = PAPEL; c.fillRect(x0 + 5, y0 + 5, NW - 10, NH - 10);
      c.drawImage(this.tinta, sx, sy, tw, th, x0, y0, NW, NH);
      c.restore();
      if (f > 0.7) {
        const nombre = this.T(j.datos.pantallas[p].nombre); let fs = 18; c.font = `${fs}px FdmMano, Georgia, serif`;
        while (c.measureText(nombre).width > 170 && fs > 12) c.font = `${--fs}px FdmMano, Georgia, serif`;
        rotulos.push({ t: nombre, x, y: y + NH / 2 + 12, color: TINTA, fs, al: Math.min(1, (f - 0.7) / 0.3) * (lejos ? 0.7 : 1) });
      }
      if (p === aqui && f >= 1) { // donde está Elio: óvalo rojo a mano y banderín
        c.save(); c.strokeStyle = ROJO; c.lineWidth = 3; c.globalAlpha = 0.85;
        for (const r of [0, 1]) { c.beginPath(); c.ellipse(x + r * 2, y - 2 + r, NW / 2 + 10 - r * 3, NH / 2 + 4 + r * 2, -0.03 + r * 0.05, 0, Math.PI * 2); c.stroke(); }
        c.fillStyle = ROJO; c.beginPath(); c.moveTo(x + NW / 2 - 4, y - NH / 2 - 26); c.lineTo(x + NW / 2 + 18, y - NH / 2 - 19); c.lineTo(x + NW / 2 - 4, y - NH / 2 - 12); c.fill();
        c.strokeStyle = TINTA; c.lineWidth = 2; c.beginPath(); c.moveTo(x + NW / 2 - 4, y - NH / 2 - 27); c.lineTo(x + NW / 2 - 4, y - NH / 2 + 2); c.stroke(); c.restore();
      }
      if (p === this.sel) { c.save(); c.strokeStyle = ROJO; c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeRect(x0 - 5, y0 - 5, NW + 10, NH + 10); c.restore(); }
      this.zonas.push({ x: x0, y: y0, w: NW, h: NH + 22, f: () => { this.sel = p; this.pintaFicha(); this.dibuja(); } });
    }
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = PAPEL;
    for (const r of rotulos) { c.globalAlpha = r.al; c.font = `${r.fs}px FdmMano, Georgia, serif`; c.strokeText(r.t, r.x, r.y); c.fillStyle = r.color; c.fillText(r.t, r.x, r.y); }
    c.restore();
  }
  private zona(e: MouseEvent) { const r = this.lienzo.getBoundingClientRect(), x = (e.clientX - r.left) / this.escala, y = (e.clientY - r.top) / this.escala; return this.zonas.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h); }
  private toca(e: MouseEvent) {
    if (this.anim.size) { this.t0 -= 100000; this.anima(); return; } // un toque durante el dibujo lo termina
    const z = this.zona(e); if (z) z.f(); else { this.sel = null; this.pintaFicha(); this.dibuja(); }
  }
  /** Tarjeta con el nombre, la nota de Elio y lo que se puede hacer. Va al lado contrario del sitio elegido. */
  private pintaFicha() {
    const f = this.ficha, p = this.sel, h = this.datos?.hojas[this.hoja];
    if (!p || !h || !(p in h.pantallas)) { f.style.display = 'none'; return; }
    const aqui = p === this.j.estado.pantalla, puede = !!this.j.estado.vars.ruta_copiada, va = this.destinos.has(p);
    f.innerHTML = '<h3></h3><p class="nota"></p>';
    f.querySelector('h3')!.textContent = this.T(this.j.datos.pantallas[p].nombre); f.querySelector('.nota')!.textContent = this.T('mapa.nota.' + p);
    if (aqui || !puede || !va) { const e = document.createElement('p'); e.className = 'estado'; e.textContent = this.T(aqui ? 'mapa.aqui' : !puede ? 'mapa.sin_ruta' : 'mapa.cerrado'); f.appendChild(e); }
    else { const b = document.createElement('button'); b.textContent = this.T('mapa.ir'); b.onclick = () => { this.cierra(); void this.j.viajaA(p); }; f.appendChild(b); }
    const izq = h.pantallas[p][0] > PW / 2; f.style.left = izq ? '10px' : ''; f.style.right = izq ? '' : '10px'; f.style.display = 'block';
  }
}
