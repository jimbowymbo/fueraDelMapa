// Three.js usado como renderizador 2D estricto: cámara ortográfica, planos con texturas de índices (un canal),
// shader de paleta 256x1, render target de 1280x800 y un único cuadrilátero a pantalla con escalado entero.
// Sin antialias, sin mipmaps, sin tone mapping y sin conversiones de espacio de color.
import * as THREE from 'three';
import type { Imagen } from './png';
/** ANCHO x ALTO son las unidades lógicas del juego; la imagen real mide K veces más (1280x800). */
export const ANCHO = 320, ALTO = 200, K = 4, PW = ANCHO * K, PH = ALTO * K;
const VERT = `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform float uFlip; out vec2 vL;
void main(){ float u = mix(uv.x, 1.0 - uv.x, uFlip); vL = vec2(u, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform sampler2D tLp; uniform float uLp; uniform vec4 uRect; uniform vec3 uDef; in vec2 vL; out vec4 color;
// uDef = (inclinación, estirado vertical, respiración): deforma el fotograma con los pies clavados en su borde inferior.
void main(){ float h = (1.0 - vL.y) / uDef.y; float x = 0.5 + (vL.x - 0.5) * uDef.y; h += uDef.z * smoothstep(0.38, 0.72, h); x -= uDef.x * h;
  if (h < 0.0 || h > 1.0 || x < 0.0 || x > 1.0) discard;
  float i = floor(texture(tIdx, uRect.xy + vec2(x, 1.0 - h) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard;
  if (uLp > 0.5) i = floor(texture(tLp, vec2((i + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5); // luz de la pantalla sobre personajes y objetos (sin salir de la paleta)
  color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`;
// Fondo con zonas animadas: desplaza la lectura de índices (agua, cosas que cuelgan, hierba y llamas, banderas) y aclara con trama
// los alrededores de las luces usando una tabla índice->índice más claro de la propia paleta de la pantalla. No sale de los 256 colores.
const FRAG_F = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform sampler2D tLut; uniform vec4 uRect; uniform vec4 uZ[8]; uniform vec4 uP[8]; uniform float uT; in vec2 vL; out vec4 color;
float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); } float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
bool esAgua(vec2 p){ float i = floor(texture(tIdx, uRect.xy + p * uRect.zw).r * 255.0 + 0.5); vec3 c = texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb; return c.b > c.r + 0.03 && c.b > c.g - 0.06; }
void main(){ vec2 uv = vL; float luz = 0.0, dA = 0.0;
  for (int k = 0; k < 8; k++) { float tp = uP[k].x; if (tp < 0.5) continue; vec4 r = uZ[k]; vec2 q = (vL - r.xy) / r.zw; float a = uP[k].y, v = uP[k].z, ph = uP[k].w;
    if (tp > 4.5) { float d = length(q - 0.5) * 2.0; if (d < 1.0) luz = max(luz, (1.0 - d * d) * a * (0.62 + 0.22 * sin(uT * 9.0 * v + ph) + 0.16 * sin(uT * 21.7 * v + ph * 2.3))); continue; }
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
    float bx = smoothstep(0.0, 0.15, q.x) * smoothstep(0.0, 0.15, 1.0 - q.x), by = smoothstep(0.0, 0.15, q.y) * smoothstep(0.0, 0.15, 1.0 - q.y);
    if (tp < 1.5) dA += a * bx * by * (sin(vL.y * 330.0 + uT * 2.2 * v + ph) + 0.6 * sin(vL.y * 137.0 - uT * 1.4 * v));
    else if (tp < 2.5) uv.x += a * q.y * bx * sin(uT * 1.6 * v + ph);
    else if (tp < 3.5) uv.x += a * (1.0 - q.y) * smoothstep(0.0, 0.3, q.y) * bx * (sin(uT * 1.3 * v + ph + vL.x * 18.0) + 0.5 * sin(uT * 2.9 * v + vL.x * 41.0));
    else uv.y += a * q.x * by * sin(q.x * 7.0 - uT * 5.0 * v + ph);
  }
  // el agua solo ondula lo que es agua (azulado) y solo con agua: la valla o la hierba de delante no se deforman
  if (dA != 0.0 && esAgua(clamp(uv, 0.0, 1.0)) && esAgua(clamp(uv + vec2(dA, 0.0), 0.0, 1.0))) uv.x += dA;
  float i = floor(texture(tIdx, uRect.xy + clamp(uv, 0.0, 1.0) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard;
  if (luz > b4(floor(gl_FragCoord.xy / 2.0)) * 0.94 + 0.03) i = floor(texture(tLut, vec2((i + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5);
  color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`;
export interface Zona { tipo: number; rect: [number, number, number, number]; amp: number; vel: number; fase: number }
const VERT_P = `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG_P = `precision highp float; uniform sampler2D tPant; in vec2 vUv; out vec4 color; void main(){ color = vec4(texture(tPant, vUv).rgb, 1.0); }`;

function cuad() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
export class Sprite {
  malla: THREE.Mesh; mat: THREE.RawShaderMaterial; fw: number; fh: number;
  constructor(private r: Render, public img: Imagen, public tex: THREE.DataTexture, fw?: number, fh?: number, fondo = false) {
    this.fw = fw ?? img.w / K; this.fh = fh ?? img.h / K;
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fondo ? FRAG_F : FRAG, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tIdx: { value: tex }, tPal: { value: r.texPaleta }, uRect: { value: new THREE.Vector4(0, 0, (this.fw * K) / img.w, (this.fh * K) / img.h) }, uFlip: { value: 0 }, uDef: { value: new THREE.Vector3(0, 1, 0) }, tLp: { value: r.texLutPj }, uLp: { value: 0 },
        ...(fondo ? { tLut: { value: r.texLut }, uT: { value: 0 }, uZ: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } } : {}) } });
    this.malla = new THREE.Mesh(r.geo, this.mat); this.malla.frustumCulled = false; this.malla.scale.set(this.fw, this.fh, 1);
    r.escena.add(this.malla);
  }
  private col = 0; private fila = 0; private nivel = 1;
  /** Versiones reducidas de la hoja (nivel L = fracción del tamaño original), ordenadas de mayor a menor. */
  niveles: { L: number; img: Imagen; tex: THREE.DataTexture }[] = [];
  cuadro(col: number, fila: number) { this.col = col; this.fila = fila; this.rect(); }
  private rect() {
    const n = this.niveles.find((v) => v.L === this.nivel), img = n?.img ?? this.img, fw = Math.round(this.fw * K * this.nivel), fh = Math.round(this.fh * K * this.nivel);
    (this.mat.uniforms.uRect.value as THREE.Vector4).set((this.col * fw) / img.w, (this.fila * fh) / img.h, fw / img.w, fh / img.h);
  }
  /** Elige la hoja reducida más pequeña que no queda por debajo del tamaño en pantalla (al alejarse no se pierden píxeles al azar). */
  private eligeNivel(escala: number) {
    let L = 1; for (const v of this.niveles) if (v.L >= escala * 0.97) L = v.L;
    if (L === this.nivel) return; this.nivel = L;
    this.mat.uniforms.tIdx.value = this.niveles.find((v) => v.L === L)?.tex ?? this.tex; this.rect();
  }
  pon(x: number, y: number, orden: number, escala = 1, espejo = false) {
    if (this.niveles.length) this.eligeNivel(escala);
    this.malla.scale.set(Math.max(1, Math.round(this.fw * escala * K)) / K, Math.max(1, Math.round(this.fh * escala * K)) / K, 1);
    this.malla.position.set(Math.round(x * K) / K, Math.round(y * K) / K, 0); this.malla.renderOrder = orden; this.mat.uniforms.uFlip.value = espejo ? 1 : 0;
  }
  /** Inclinación (anchos de fotograma en la cabeza), estirado vertical y respiración (fracción del alto que baja el pecho). */
  deforma(inc: number, est: number, resp: number) { (this.mat.uniforms.uDef.value as THREE.Vector3).set(inc, est, resp); }
  /** Zonas animadas de un fondo (máximo 8); rect en unidades lógicas. */
  zonas(z: Zona[]) { const Z = this.mat.uniforms.uZ.value as THREE.Vector4[], P = this.mat.uniforms.uP.value as THREE.Vector4[]; for (let k = 0; k < 8; k++) { const q = z[k]; if (q) { Z[k].set(q.rect[0] / ANCHO, q.rect[1] / ALTO, q.rect[2] / ANCHO, q.rect[3] / ALTO); P[k].set(q.tipo, q.tipo === 5 ? q.amp : q.amp / (q.tipo === 4 ? ALTO : ANCHO), q.vel, q.fase); } else P[k].set(0, 0, 0, 0); } }
  tiempo(t: number) { if (this.mat.uniforms.uT) this.mat.uniforms.uT.value = t; }
  /** Personajes y objetos de escena: reciben la luz de la pantalla (tabla de Render.luzPersonajes). */
  set iluminado(v: boolean) { this.mat.uniforms.uLp.value = v ? 1 : 0; }
  set visible(v: boolean) { this.malla.visible = v; }
  quita() { this.r.escena.remove(this.malla); this.mat.dispose(); }
}
export class Render {
  gl: THREE.WebGLRenderer; escena = new THREE.Scene(); cam = new THREE.OrthographicCamera(0, ANCHO, 0, ALTO, -10, 10);
  rt: THREE.WebGLRenderTarget; geo = cuad(); texPaleta: THREE.DataTexture; lut = new Uint8Array(256); texLut!: THREE.DataTexture; lutPj = new Uint8Array(256); texLutPj!: THREE.DataTexture; base: Uint8Array; pal = new Uint8Array(256 * 4);
  private escenaP = new THREE.Scene(); private camP = new THREE.Camera(); private matP: THREE.RawShaderMaterial;
  private texturas = new Map<Imagen, THREE.DataTexture>();
  brillo = 1; tinte: [number, number, number] = [1, 1, 1]; private desfase = [0, 0, 0]; private tCiclo = 0;
  vista = { x: 0, y: 0, s: 1, sx: 1, sy: 1 };
  /** 'proporcion': lo más grande que cabe sin deformar (bandas solo si la pantalla no es 16:10); 'llenar': amplía hasta ocupar toda la ventana y recorta lo que sobra por los bordes;
   *  'exacta': escala entera y píxeles idénticos (la usa la prueba de color). */
  modoImagen: 'proporcion' | 'llenar' | 'exacta' = 'proporcion';
  /** Pantallas que deben verse enteras (título): «llenar» se trata como «proporción» mientras esté activo. */
  entera = false;
  /** Lo que queda fuera de la ventana por cada lado en modo 'llenar' (unidades lógicas). */
  margen = { x: 0, y: 0 };
  constructor(public lienzo: HTMLCanvasElement, colores: number[][], private ciclos: [number, number][]) {
    THREE.ColorManagement.enabled = false;
    this.gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
    this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.setPixelRatio(1); this.gl.autoClear = false;
    this.base = new Uint8Array(256 * 4); colores.forEach((c, i) => { this.base.set([c[0], c[1], c[2], 255], i * 4); });
    this.pal.set(this.base);
    this.texPaleta = this.textura(this.pal, 256, 1, THREE.RGBAFormat); for (let i = 0; i < 256; i++) this.lut[i] = i; this.texLut = this.textura(this.lut, 256, 1, THREE.RedFormat); for (let i = 0; i < 256; i++) this.lutPj[i] = i; this.texLutPj = this.textura(this.lutPj, 256, 1, THREE.RedFormat);
    this.rt = new THREE.WebGLRenderTarget(PW, PH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
    this.matP = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT_P, fragmentShader: FRAG_P, depthTest: false, depthWrite: false, uniforms: { tPant: { value: this.rt.texture } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matP); m.frustumCulled = false; this.escenaP.add(m);
    this.ajusta(); addEventListener('resize', () => this.ajusta());
  }
  private textura(d: Uint8Array, w: number, h: number, formato: THREE.PixelFormat) {
    const t = new THREE.DataTexture(d, w, h, formato, THREE.UnsignedByteType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  }
  texIndices(img: Imagen) { let t = this.texturas.get(img); if (!t) { t = this.textura(img.d, img.w, img.h, THREE.RedFormat); this.texturas.set(img, t); } return t; }
  /** Fondo con zonas animadas. */
  fondo(img: Imagen) { return new Sprite(this, img, this.texIndices(img), undefined, undefined, true); }
  /** Índice de la paleta del fondo (1..n) más parecido a un color. */
  cercano(pal: number[][], r: number, g: number, b: number) { let m = 1, md = 1e9; pal.forEach((c, i) => { const d = (c[0] - r) ** 2 * 0.3 + (c[1] - g) ** 2 * 0.59 + (c[2] - b) ** 2 * 0.11; if (d < md) { md = d; m = i + 1; } }); return m; }
  /** Tabla «más claro y cálido» para las luces que tiemblan, dentro de la paleta de la pantalla. */
  tablaLuz(pal?: number[][]) { for (let i = 0; i < 256; i++) this.lut[i] = i; if (pal) pal.forEach((c, i) => { this.lut[i + 1] = this.cercano(pal, Math.min(255, c[0] * 1.2 + 16), Math.min(255, c[1] * 1.17 + 9), Math.min(255, c[2] * 1.08)); }); this.texLut.needsUpdate = true; }
  /** Luz de la pantalla para personajes y objetos (bloque fijo 160..223): cada color, multiplicado por el tinte, pasa al más
   *  parecido del bloque fijo (nunca a uno del fondo, que cambiaba el tono de la piel). Llamar después de paletaFondo. Sin tinte, tabla identidad. */
  luzPersonajes(t?: number[]) {
    for (let i = 0; i < 256; i++) this.lutPj[i] = i;
    if (t && (t[0] !== 1 || t[1] !== 1 || t[2] !== 1)) for (let i = 160; i < 224; i++) {
      const r = Math.min(255, this.base[i * 4] * t[0]), g = Math.min(255, this.base[i * 4 + 1] * t[1]), b = Math.min(255, this.base[i * 4 + 2] * t[2]);
      let m = i, md = 1e9; for (let j = 160; j < 224; j++) { const R = this.base[j * 4], rm = (R + r) / 2, d = (2 + rm / 256) * (R - r) ** 2 + 4 * (this.base[j * 4 + 1] - g) ** 2 + (2 + (255 - rm) / 256) * (this.base[j * 4 + 2] - b) ** 2; if (d < md) { md = d; m = j; } } // solo el bloque fijo: la piel no toma colores del fondo (Jimbo, 9 dic: «amarillento»)
      this.lutPj[i] = m;
    }
    this.texLutPj.needsUpdate = true;
  }
  sprite(img: Imagen, fw?: number, fh?: number) { return new Sprite(this, img, this.texIndices(img), fw, fh); }
  ajusta() {
    const dpr = window.devicePixelRatio || 1, W = Math.floor(innerWidth * dpr), H = Math.floor(innerHeight * dpr);
    this.gl.setSize(W, H, false);
    const f = Math.min(W / PW, H / PH);
    let sx: number, sy: number;
    if (this.modoImagen === 'llenar' && !this.entera) sx = sy = Math.max(W / PW, H / PH); // llena recortando los bordes, sin deformar
    else if (this.modoImagen === 'exacta') sx = sy = f >= 1 ? Math.floor(f) : f;
    else sx = sy = f;
    const entera = Number.isInteger(sx) && sx === sy;
    this.rt.texture.magFilter = this.rt.texture.minFilter = entera ? THREE.NearestFilter : THREE.LinearFilter; this.rt.texture.needsUpdate = true;
    this.vista = { x: Math.floor((W - PW * sx) / 2), y: Math.floor((H - PH * sy) / 2), s: sx, sx, sy };
    this.margen = { x: Math.max(0, Math.ceil(-this.vista.x / sx / K)), y: Math.max(0, Math.ceil(-this.vista.y / sy / K)) };
  }
  /** Convierte coordenadas de ratón (CSS) a píxeles del juego. */
  aJuego(cx: number, cy: number) { const dpr = window.devicePixelRatio || 1; return { x: Math.floor((cx * dpr - this.vista.x) / this.vista.sx) / K, y: Math.floor((cy * dpr - this.vista.y) / this.vista.sy) / K }; }
  /** Cada pantalla trae los colores de su fondo: ocupan los índices 1..n de la paleta. */
  paletaFondo(pal?: number[][]) { if (pal) pal.forEach((c, i) => this.base.set([c[0], c[1], c[2], 255], (i + 1) * 4)); }
  /** Ciclos de color, fundidos y tintes: todo se hace modificando la textura de paleta. */
  actualizaPaleta(dt: number) {
    this.tCiclo += dt; if (this.tCiclo > 0.11) { this.tCiclo = 0; this.desfase = this.desfase.map((d, i) => (d + 1) % this.ciclos[i][1]); }
    this.pal.set(this.base);
    this.ciclos.forEach(([ini, n], k) => { for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) this.pal[(ini + i) * 4 + c] = this.base[(ini + ((i + this.desfase[k]) % n)) * 4 + c]; });
    if (this.brillo < 1 || this.tinte[0] < 1 || this.tinte[1] < 1 || this.tinte[2] < 1) for (let i = 0; i < 256; i++) for (let c = 0; c < 3; c++) this.pal[i * 4 + c] = Math.round(this.pal[i * 4 + c] * this.brillo * this.tinte[c]);
    this.texPaleta.needsUpdate = true;
  }
  pinta(escena: THREE.Scene = this.escena) {
    this.gl.setRenderTarget(this.rt); this.gl.setClearColor(0x000000, 1); this.gl.clear(); this.gl.render(escena, this.cam);
    this.gl.setRenderTarget(null); const W = this.lienzo.width, H = this.lienzo.height;
    this.gl.setViewport(0, 0, W, H); this.gl.clear();
    this.gl.setViewport(this.vista.x, this.vista.y, Math.round(PW * this.vista.sx), Math.round(PH * this.vista.sy)); this.gl.render(this.escenaP, this.camP);
  }
  /**
   * Prueba automática de color: dibuja un patrón con los 255 índices visibles, lee los píxeles del render target
   * y de la pantalla escalada, y comprueba que cada uno es exactamente el color de la paleta maestra.
   */
  pruebaColor() {
    const modo = this.modoImagen; this.modoImagen = 'exacta'; this.ajusta();
    const d = new Uint8Array(PW * PH); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) d[y * PW + x] = ((x + y * 7) % 255) + 1;
    const img = { w: PW, h: PH, d }, esc = new THREE.Scene(), tex = this.textura(d, PW, PH, THREE.RedFormat);
    const sp = new Sprite(this, img, tex); this.escena.remove(sp.malla); esc.add(sp.malla); sp.pon(0, 0, 0);
    const b = this.brillo, t = this.tinte; this.brillo = 1; this.tinte = [1, 1, 1]; this.actualizaPaleta(0); this.pal.set(this.base); this.texPaleta.needsUpdate = true;
    this.pinta(esc);
    const px = new Uint8Array(PW * PH * 4); this.gl.readRenderTargetPixels(this.rt, 0, 0, PW, PH, px);
    let fallosRT = 0, fallosPantalla = 0;
    const s = this.vista.s, pp = new Uint8Array(PW * s * PH * s * 4), g = this.gl.getContext();
    g.readPixels(this.vista.x, this.vista.y, PW * s, PH * s, g.RGBA, g.UNSIGNED_BYTE, pp);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = d[y * PW + x] * 4, o = ((PH - 1 - y) * PW + x) * 4;
      if (px[o] !== this.base[i] || px[o + 1] !== this.base[i + 1] || px[o + 2] !== this.base[i + 2]) fallosRT++;
      for (const [ax, ay] of [[0, 0], [s - 1, s - 1]]) { const q = (((PH - 1 - y) * s + ay) * PW * s + x * s + ax) * 4; if (pp[q] !== this.base[i] || pp[q + 1] !== this.base[i + 1] || pp[q + 2] !== this.base[i + 2]) fallosPantalla++; }
    }
    this.brillo = b; this.tinte = t; sp.mat.dispose(); tex.dispose();
    this.modoImagen = modo; this.ajusta();
    return { pixeles: PW * PH, escala: s, fallosRT, fallosPantalla };
  }
}
