// Three.js usado como renderizador 2D estricto: cámara ortográfica, planos con texturas de índices (un canal),
// shader de paleta 256x1, render target de 1280x800 y un único cuadrilátero a pantalla con escalado entero.
// Sin antialias, sin mipmaps, sin tone mapping y sin conversiones de espacio de color.
import * as THREE from 'three';
import type { Imagen } from './png';
/** ANCHO x ALTO son las unidades lógicas del juego; la imagen real mide K veces más (1280x800). */
export const ANCHO = 320, ALTO = 200, K = 4, PW = ANCHO * K, PH = ALTO * K;
const VERT = `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform float uFlip; out vec2 vL;
void main(){ float u = mix(uv.x, 1.0 - uv.x, uFlip); vL = vec2(u, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform vec4 uRect; uniform vec3 uDef; in vec2 vL; out vec4 color;
// uDef = (inclinación, estirado vertical, respiración): deforma el fotograma con los pies clavados en su borde inferior.
void main(){ float h = (1.0 - vL.y) / uDef.y; float x = 0.5 + (vL.x - 0.5) * uDef.y; h += uDef.z * smoothstep(0.38, 0.72, h); x -= uDef.x * h;
  if (h < 0.0 || h > 1.0 || x < 0.0 || x > 1.0) discard;
  float i = floor(texture(tIdx, uRect.xy + vec2(x, 1.0 - h) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard; color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`;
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
  constructor(private r: Render, public img: Imagen, public tex: THREE.DataTexture, fw?: number, fh?: number) {
    this.fw = fw ?? img.w / K; this.fh = fh ?? img.h / K;
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tIdx: { value: tex }, tPal: { value: r.texPaleta }, uRect: { value: new THREE.Vector4(0, 0, (this.fw * K) / img.w, (this.fh * K) / img.h) }, uFlip: { value: 0 }, uDef: { value: new THREE.Vector3(0, 1, 0) } } });
    this.malla = new THREE.Mesh(r.geo, this.mat); this.malla.frustumCulled = false; this.malla.scale.set(this.fw, this.fh, 1);
    r.escena.add(this.malla);
  }
  cuadro(col: number, fila: number) { (this.mat.uniforms.uRect.value as THREE.Vector4).set((col * this.fw * K) / this.img.w, (fila * this.fh * K) / this.img.h, (this.fw * K) / this.img.w, (this.fh * K) / this.img.h); }
  pon(x: number, y: number, orden: number, escala = 1, espejo = false) {
    this.malla.scale.set(Math.max(1, Math.round(this.fw * escala * K)) / K, Math.max(1, Math.round(this.fh * escala * K)) / K, 1);
    this.malla.position.set(Math.round(x * K) / K, Math.round(y * K) / K, 0); this.malla.renderOrder = orden; this.mat.uniforms.uFlip.value = espejo ? 1 : 0;
  }
  /** Inclinación (anchos de fotograma en la cabeza), estirado vertical y respiración (fracción del alto que baja el pecho). */
  deforma(inc: number, est: number, resp: number) { (this.mat.uniforms.uDef.value as THREE.Vector3).set(inc, est, resp); }
  set visible(v: boolean) { this.malla.visible = v; }
  quita() { this.r.escena.remove(this.malla); this.mat.dispose(); }
}
export class Render {
  gl: THREE.WebGLRenderer; escena = new THREE.Scene(); cam = new THREE.OrthographicCamera(0, ANCHO, 0, ALTO, -10, 10);
  rt: THREE.WebGLRenderTarget; geo = cuad(); texPaleta: THREE.DataTexture; base: Uint8Array; pal = new Uint8Array(256 * 4);
  private escenaP = new THREE.Scene(); private camP = new THREE.Camera(); private matP: THREE.RawShaderMaterial;
  private texturas = new Map<Imagen, THREE.DataTexture>();
  brillo = 1; tinte: [number, number, number] = [1, 1, 1]; private desfase = [0, 0, 0]; private tCiclo = 0;
  vista = { x: 0, y: 0, s: 1 };
  constructor(public lienzo: HTMLCanvasElement, colores: number[][], private ciclos: [number, number][]) {
    THREE.ColorManagement.enabled = false;
    this.gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: true });
    this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.setPixelRatio(1); this.gl.autoClear = false;
    this.base = new Uint8Array(256 * 4); colores.forEach((c, i) => { this.base.set([c[0], c[1], c[2], 255], i * 4); });
    this.pal.set(this.base);
    this.texPaleta = this.textura(this.pal, 256, 1, THREE.RGBAFormat);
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
  sprite(img: Imagen, fw?: number, fh?: number) { return new Sprite(this, img, this.texIndices(img), fw, fh); }
  ajusta() {
    const dpr = window.devicePixelRatio || 1, W = Math.floor(innerWidth * dpr), H = Math.floor(innerHeight * dpr);
    this.gl.setSize(W, H, false);
    // Escala entera si cabe; si la ventana es menor que 1280x800 se reduce con filtro lineal para que se vea entera.
    const f = Math.min(W / PW, H / PH), s = f >= 1 ? Math.floor(f) : f;
    this.rt.texture.magFilter = this.rt.texture.minFilter = f >= 1 ? THREE.NearestFilter : THREE.LinearFilter; this.rt.texture.needsUpdate = true;
    this.vista = { x: Math.floor((W - PW * s) / 2), y: Math.floor((H - PH * s) / 2), s };
  }
  /** Convierte coordenadas de ratón (CSS) a píxeles del juego. */
  aJuego(cx: number, cy: number) { const dpr = window.devicePixelRatio || 1; return { x: Math.floor((cx * dpr - this.vista.x) / this.vista.s) / K, y: Math.floor((cy * dpr - this.vista.y) / this.vista.s) / K }; }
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
    this.gl.setViewport(this.vista.x, this.vista.y, Math.round(PW * this.vista.s), Math.round(PH * this.vista.s)); this.gl.render(this.escenaP, this.camP);
  }
  /**
   * Prueba automática de color: dibuja un patrón con los 255 índices visibles, lee los píxeles del render target
   * y de la pantalla escalada, y comprueba que cada uno es exactamente el color de la paleta maestra.
   */
  pruebaColor() {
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
    return { pixeles: PW * PH, escala: s, fallosRT, fallosPantalla };
  }
}
