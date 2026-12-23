// Three.js usado como renderizador 2D estricto: cámara ortográfica, planos con texturas de índices (un canal),
// shader de paleta 256x1, render target de 1280x800 y un único cuadrilátero a pantalla con escalado entero.
// Sin antialias, sin mipmaps, sin tone mapping y sin conversiones de espacio de color.
import * as THREE from 'three';
import type { Imagen } from './png';
/** ANCHO x ALTO son las unidades lógicas del juego; la imagen real mide K veces más (1280x800). */
export const ANCHO = 320, ALTO = 200, K = 4, PW = ANCHO * K, PH = ALTO * K;
/** Pruebas en el móvil: `?sin=shader,fondo,sombras,previa` desactiva por separado piezas del dibujado para localizar un cuelgue de la GPU. */
export const SIN = new Set((new URLSearchParams(location.search).get('sin') ?? '').split(',').filter(Boolean));
/** Modo ligero: shaders sencillos (sin contorno suave, sin cubo de color, sin sombras ni zonas animadas del fondo). Se activa con `?ligero`, o solo, si la GPU del dispositivo se cuelga (queda guardado en localStorage; `?ligero=0` lo quita). */
const qs = new URLSearchParams(location.search);
export const LIGERO = qs.get('ligero') === '0' ? false : qs.has('ligero') || (() => { try { return localStorage.getItem('fdm_ligero') === '1'; } catch { return false; } })();
if (qs.get('ligero') === '0') { try { localStorage.removeItem('fdm_ligero'); } catch { /* sin almacenamiento */ } }
const sin = (k: string) => SIN.has(k) || (LIGERO && (k === 'shader' || k === 'fondo' || k === 'sombras' || k === 'previa'));
/** Variantes para el móvil: `?sin=cubo` quita la lectura del cubo de color 3D, `?sin=escena` quita la lectura de la pasada previa y `?sin=cubo2d` lee el mismo cubo desde una textura 2D (sin sampler3D). */
const CUBO = /texture\(tCubo, (\w+) \* \(31\.0 \/ 32\.0\) \+ 0\.5 \/ 32\.0\)\.r/g;
const variante = (src: string) => {
  if (SIN.has('cubo')) src = src.replace(CUBO, '0.5');
  if (SIN.has('cubo2d')) src = src.replace(CUBO, 'cubo2($1)').replace('uniform highp sampler3D tCubo;', 'uniform sampler2D tCubo2; float cubo2(vec3 c){ ivec3 q = clamp(ivec3(floor(c * 31.0 + 0.5)), 0, 31); return texelFetch(tCubo2, ivec2(q.z * 32 + q.x, q.y), 0).r; }');
  if (SIN.has('escena')) src = src.replace('texelFetch(tEscena, ivec2(gl_FragCoord.xy + o), 0).rgb', 'vec3(0.5)').replace('texelFetch(tEscena, ivec2(gl_FragCoord.xy), 0).rgb', 'vec3(0.5)');
  return src;
};
const FRAG_LIGHT = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform sampler2D tLp; uniform float uLp; uniform vec4 uRect; uniform vec3 uDef; uniform vec3 uCirc; uniform float uEter; in vec2 vL; in vec2 vM; out vec4 color;
float indice(vec2 v){ float h = (1.0 - v.y) / uDef.y; float x = 0.5 + (v.x - 0.5) * uDef.y; h += uDef.z * smoothstep(0.38, 0.72, h); x -= uDef.x * h;
  if (h < 0.0 || h > 1.0 || x < 0.0 || x > 1.0) return 0.0;
  float i = floor(texture(tIdx, uRect.xy + vec2(x, 1.0 - h) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) return 0.0;
  if (uLp > 0.5) i = floor(texture(tLp, vec2((i + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5);
  return i; }
void main(){ if (uCirc.z > 0.0 && distance(vM, uCirc.xy) > uCirc.z) discard; float i = indice(vL); if (i < 0.5) discard; if (uEter > 0.0 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`; // etérea: trama a cuadros
const FRAG_MIN = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform vec4 uRect; uniform vec3 uDef; in vec2 vL; out vec4 color;
void main(){ float h = (1.0 - vL.y) / uDef.y; float x = 0.5 + (vL.x - 0.5) * uDef.y; if (h < 0.0 || h > 1.0 || x < 0.0 || x > 1.0) discard;
  float i = floor(texture(tIdx, uRect.xy + vec2(x, 1.0 - h) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard; color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`;
const FRAG_F_MIN = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform vec4 uRect; in vec2 vL; out vec4 color;
void main(){ float i = floor(texture(tIdx, uRect.xy + vL * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard; color = vec4(texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb, 1.0); }`;
const FRAG_S_MIN = `precision highp float; in vec2 vL; out vec4 color; void main(){ discard; }`;
const VERT = `in vec3 position; in vec2 uv; uniform mat4 projectionMatrix; uniform mat4 modelViewMatrix; uniform mat4 modelMatrix; uniform float uFlip; out vec2 vL; out vec2 vM;
void main(){ vM = (modelMatrix * vec4(position, 1.0)).xy; float u = mix(uv.x, 1.0 - uv.x, uFlip); vL = vec2(u, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform sampler2D tLp; uniform float uLp; uniform vec4 uRect; uniform vec3 uDef;
uniform sampler2D tEscena; uniform float uAA; uniform float uPre; uniform highp sampler3D tCubo; uniform vec2 uFil; uniform float uPiedra; uniform float uAp; uniform float uEter; uniform vec3 uCirc; in vec2 vL; in vec2 vM; out vec4 color;
// uDef = (inclinación, estirado vertical, respiración): deforma el fotograma con los pies clavados en su borde inferior.
float indice(vec2 v){ float h = (1.0 - v.y) / uDef.y; float x = 0.5 + (v.x - 0.5) * uDef.y; h += uDef.z * smoothstep(0.38, 0.72, h); x -= uDef.x * h;
  if (h < 0.0 || h > 1.0 || x < 0.0 || x > 1.0) return 0.0;
  float i = floor(texture(tIdx, uRect.xy + vec2(x, 1.0 - h) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) return 0.0;
  if (uLp > 0.5) i = floor(texture(tLp, vec2((i + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5); // luz de la pantalla sobre personajes y objetos (sin salir de la paleta)
  return i; }
vec3 pal(float i){ return texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb; }
// Petrificado (uPiedra 0..1): la piedra sube desde los pies con un frente irregular y un filo claro; dentro, el color se vuelve
// gris piedra según su luz. Se lleva al color más parecido de la paleta de la pantalla con el cubo: no sale de los 256 colores.
vec3 piedra(vec3 c){ float hh = 1.0 - vL.y, lim = uPiedra * 1.25 - 0.12 + 0.035 * sin(vL.x * 47.0) + 0.02 * sin(vL.x * 113.0 + 1.3);
  if (hh > lim) return c; float L = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 s = mix(vec3(0.20, 0.19, 0.18), vec3(0.72, 0.69, 0.64), smoothstep(0.04, 0.85, L));
  return hh > lim - 0.035 && uPiedra < 0.999 ? min(vec3(1.0), s * 1.35 + 0.08) : s; }
vec3 aPaleta(vec3 c){ return pal(floor(texture(tCubo, c * (31.0 / 32.0) + 0.5 / 32.0).r * 255.0 + 0.5)); }
void main(){ if (uCirc.z > 0.0 && distance(vM, uCirc.xy) > uCirc.z) discard; float i = indice(vL);
  // Figura etérea (uEter = opacidad): se mezcla con lo que tiene detrás (pasada previa), aclarada hacia un azul pálido y más tenue
  // hacia los pies, y se lleva a la paleta de la pantalla con el cubo. No entra en la pasada previa: no se lee a sí misma.
  if (uEter > 0.0) { if (i < 0.5 || uPre > 0.5) discard; vec3 c = pal(i); float L = dot(c, vec3(0.299, 0.587, 0.114));
    c = mix(c, mix(vec3(0.55, 0.78, 0.86), vec3(0.93, 1.0, 1.0), L), 0.3); float a = uEter * (1.0 - 0.7 * smoothstep(0.7, 1.0, vL.y));
    vec3 tras = texelFetch(tEscena, ivec2(gl_FragCoord.xy), 0).rgb; color = vec4(aPaleta(mix(tras, c, a) + 0.05 * a), 1.0); return; }
  // Aparición mágica (uAp 0..1): el dibujo se materializa de abajo arriba en motas sueltas con un frente de luz verdosa (sin salir de la paleta)
  if (uAp < 0.999) { if (i < 0.5) discard; vec2 g = floor(vL * vec2(170.0, 260.0)); float rn = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
    float v = (1.0 - vL.y) * 0.55 + rn * 0.45, lim = uAp * 1.12 - 0.06; if (v > lim) discard;
    vec3 c = pal(i); if (v > lim - 0.09) c = min(vec3(1.0), mix(c, vec3(0.78, 1.0, 0.86), 0.7) + 0.12); color = vec4(aPaleta(c), 1.0); return; }
  if (uAA < 0.5 || uPre > 0.5) { if (i < 0.5) discard; color = vec4(uPiedra > 0.0 && uPre < 0.5 ? aPaleta(piedra(pal(i))) : pal(i), 1.0); return; } // en la pasada previa, sin filtrar
  // Personajes filtrados sin salir de la paleta: 3x3 muestras dentro de cada píxel de pantalla (al escalar, una sola muestra
  // dejaba las líneas en escalera). La media se lleva al color más parecido de la paleta de la pantalla con el cubo tCubo
  // (Render.cubo). En el borde, además, se mezcla con el fondo que el personaje tiene detrás en ese momento.
  // filtro en tienda (centro 4, lados 2, esquinas 1): quita la escalera sin emborronar el dibujo
  vec2 d = fwidth(vL) * uFil.x; float n = 0.0, w = 0.0; vec3 suma = vec3(0.0), mn = vec3(1.0), mx = vec3(0.0); bool igual = true; vec2 fuera = vec2(0.0);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { float j = (a == 0 && b == 0) ? i : indice(vL + d * vec2(float(a), float(b))), p = float((2 - abs(a)) * (2 - abs(b)));
    if (j > 0.5) { vec3 c = pal(j); n += 1.0; w += p; suma += c * p; mn = min(mn, c); mx = max(mx, c); } else fuera += vec2(float(a), float(b)); if (j != i) igual = false; }
  if (igual) { if (i < 0.5) discard; color = vec4(uPiedra > 0.0 ? aPaleta(piedra(pal(i))) : pal(i), 1.0); return; }
  float cob = w / 16.0; if (cob < 0.3) discard;
  vec3 m = suma / w;
  // realce de nitidez (máscara de enfoque): compara con un anillo de 4 muestras a un píxel y separa la media de él
  if (uFil.y > 0.0 && n > 8.5) { vec2 e = fwidth(vL); float no = 0.0; vec3 so = vec3(0.0);
    for (int k = 0; k < 4; k++) { vec2 o = k == 0 ? vec2(e.x, 0.0) : k == 1 ? vec2(-e.x, 0.0) : k == 2 ? vec2(0.0, e.y) : vec2(0.0, -e.y); float j = indice(vL + o); if (j > 0.5) { no += 1.0; so += pal(j); } }
    if (no > 0.5) m = clamp(m + uFil.y * (m - so / no), mn, mx); } // sin pasarse de los colores que cubre el píxel: no hay halos claros junto a las líneas
  // borde: se mezcla con lo que el personaje tiene realmente detrás (fondo, otro personaje o un mueble), leído de la pasada previa
  // (Render.pinta). Si el centro es del personaje, se mira un píxel y medio hacia fuera, donde ya no está él.
  if (n < 8.5) { vec2 o = i > 0.5 ? normalize(fuera + vec2(1e-4)) * 1.5 : vec2(0.0); o.y = -o.y; // la y de vL baja; la de la pantalla sube
    vec3 tras = texelFetch(tEscena, ivec2(gl_FragCoord.xy + o), 0).rgb; m = mix(tras, m, min(1.0, cob * 1.2)); } // algo más de personaje que de fondo
  if (uPiedra > 0.0) m = piedra(m);
  float q = floor(texture(tCubo, m * (31.0 / 32.0) + 0.5 / 32.0).r * 255.0 + 0.5);
  color = vec4(pal(q), 1.0); }`;
// Sombra a los pies: oscurece lo que hay detrás (pasada previa) con una elipse suave y lo lleva al color más parecido de la paleta.
const FRAG_S = `precision highp float; uniform sampler2D tEscena; uniform highp sampler3D tCubo; uniform sampler2D tPal; uniform float uPre; uniform float uFuerza; in vec2 vL; out vec4 color;
vec3 pal(float i){ return texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb; }
void main(){ if (uPre > 0.5) discard; vec2 q = (vL - 0.5) * 2.0; float r = dot(q, q); if (r > 1.0) discard;
  float a = uFuerza * (1.0 - smoothstep(0.15, 1.0, r)); if (a < 0.04) discard;
  vec3 c = texelFetch(tEscena, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - a);
  float k = floor(texture(tCubo, c * (31.0 / 32.0) + 0.5 / 32.0).r * 255.0 + 0.5); color = vec4(pal(k), 1.0); }`;
// Fondo con zonas animadas: desplaza la lectura de índices (agua, cosas que cuelgan, hierba y llamas, banderas) y aclara con trama
// los alrededores de las luces usando una tabla índice->índice más claro de la propia paleta de la pantalla. No sale de los 256 colores.
const FRAG_F = `precision highp float; uniform sampler2D tIdx; uniform sampler2D tPal; uniform sampler2D tLut; uniform sampler2D tMov; uniform vec4 uRect; uniform vec4 uZ[8]; uniform vec4 uP[8]; uniform float uT; in vec2 vL; out vec4 color;
float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); } float b4(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a); }
// tMov (mascara-efectos.ts): lo que puede moverse en las zonas; un píxel solo se desplaza si él y el que lee lo son
bool mueve(vec2 p){ return texture(tMov, clamp(p, 0.0, 1.0)).r > 0.5; }
bool esAgua(vec2 p){ float i = floor(texture(tIdx, uRect.xy + p * uRect.zw).r * 255.0 + 0.5); vec3 c = texture(tPal, vec2((i + 0.5) / 256.0, 0.5)).rgb; return c.b > c.r + 0.03 && c.b > c.g - 0.06; }
void main(){ vec2 uv = vL; float luz = 0.0, dA = 0.0, dL = 0.0;
  for (int k = 0; k < 8; k++) { float tp = uP[k].x; if (tp < 0.5) continue; vec4 r = uZ[k]; vec2 q = (vL - r.xy) / r.zw; float a = uP[k].y, v = uP[k].z, ph = uP[k].w;
    if (tp > 4.5 && tp < 5.5) { float d = length(q - 0.5) * 2.0; if (d < 1.0) luz = max(luz, (1.0 - d * d) * a * (0.8 + 0.12 * sin(uT * 9.0 * v + ph) + 0.08 * sin(uT * 21.7 * v + ph * 2.3))); continue; }
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
    if (tp > 6.5) { vec2 c = (q - 0.5) * 2.0; if (length(c) < 1.0) { float g = uT * v + ph; c = mat2(cos(g), sin(g), -sin(g), cos(g)) * c; uv = r.xy + (c * 0.5 + 0.5) * r.zw; } continue; } // rueda que gira (elipse inscrita en su rect)
    float bx = smoothstep(0.0, 0.15, q.x) * smoothstep(0.0, 0.15, 1.0 - q.x), by = smoothstep(0.0, 0.15, q.y) * smoothstep(0.0, 0.15, 1.0 - q.y);
    if (tp < 1.5) dA += a * bx * by * (sin(vL.y * 330.0 + uT * 2.2 * v + ph) + 0.6 * sin(vL.y * 137.0 - uT * 1.4 * v));
    else if (tp > 5.5) dL += a * bx * by * (sin(vL.y * 330.0 + uT * 2.2 * v + ph) + 0.6 * sin(vL.y * 137.0 - uT * 1.4 * v));
    else if (tp < 2.5) uv.x += a * q.y * bx * sin(uT * 1.6 * v + ph);
    else if (tp < 3.5) uv.x += a * (1.0 - q.y) * smoothstep(0.0, 0.3, q.y) * bx * (sin(uT * 1.3 * v + ph + vL.x * 18.0) + 0.5 * sin(uT * 2.9 * v + vL.x * 41.0));
    else uv.y += a * q.x * by * sin(q.x * 7.0 - uT * 5.0 * v + ph);
  }
  if (uv != vL && !(mueve(vL) && mueve(uv))) uv = vL; // cosas que cuelgan, hierba, llamas y banderas
  // el agua solo ondula lo que es agua (azulado) y solo con agua: la valla o la hierba de delante no se deforman
  if (dL != 0.0 && mueve(uv) && mueve(uv + vec2(dL, 0.0))) uv.x += dL; // la lava no es azulada, así que no pasa por esAgua
  if (dA != 0.0 && mueve(uv) && mueve(uv + vec2(dA, 0.0)) && esAgua(clamp(uv, 0.0, 1.0)) && esAgua(clamp(uv + vec2(dA, 0.0), 0.0, 1.0))) uv.x += dA;
  float i = floor(texture(tIdx, uRect.xy + clamp(uv, 0.0, 1.0) * uRect.zw).r * 255.0 + 0.5); if (i < 0.5) discard;
  if (luz > b4(floor(gl_FragCoord.xy)) * 0.94 + 0.03) i = floor(texture(tLut, vec2((i + 0.5) / 256.0, 0.5)).r * 255.0 + 0.5);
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
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fondo ? (sin('fondo') ? FRAG_F_MIN : FRAG_F) : (sin('shader') ? FRAG_LIGHT : variante(FRAG)), depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tIdx: { value: tex }, tPal: { value: r.texPaleta }, uRect: { value: new THREE.Vector4(0, 0, (this.fw * K) / img.w, (this.fh * K) / img.h) }, uFlip: { value: 0 }, uDef: { value: new THREE.Vector3(0, 1, 0) }, tLp: { value: r.texLutPj }, uLp: { value: 0 }, tEscena: r.uEscena, tCubo: r.uCubo, tCubo2: r.uCubo2, uFil: r.uFil, uPre: r.uPre, uAA: { value: 0 }, uPiedra: { value: 0 }, uAp: { value: 1 }, uEter: { value: 0 }, uCirc: { value: new THREE.Vector3(0, 0, 0) },
        ...(fondo ? { tLut: { value: r.texLut }, tMov: { value: r.texMovTodo }, uT: { value: 0 }, uZ: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uP: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) } } : {}) } });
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
    this.malla.position.set(Math.round(x * K) / K, Math.round(y * K) / K, 0); this.malla.renderOrder = orden; this.mat.uniforms.uFlip.value = espejo ? 1 : 0; this.malla.rotation.z = 0;
  }
  /** Como pon, pero girado `giro` radianes alrededor del centro de la celda (cx, cy); para estatuas que caen. */
  ponGirado(cx: number, cy: number, orden: number, escala: number, giro: number) {
    this.pon(0, 0, orden, escala); const w = this.malla.scale.x / 2, h = this.malla.scale.y / 2, c = Math.cos(giro), s = Math.sin(giro);
    this.malla.position.set(cx - (w * c - h * s), cy - (w * s + h * c), 0); this.malla.rotation.z = giro;
  }
  /** 0 = color normal, 1 = toda de piedra (la piedra sube desde los pies). */
  set piedra(v: number) { this.mat.uniforms.uPiedra.value = v; }
  /** 1 = dibujo completo; de 0 a 1 se materializa de abajo arriba (decorados con «aparece»). */
  set aparece(v: number) { this.mat.uniforms.uAp.value = v; }
  /** Figura etérea: 0 = normal; de 0 a 1, opacidad de una figura translúcida que deja ver lo de detrás. */
  set etereo(v: number) { this.mat.uniforms.uEter.value = v; }
  /** Solo se ve lo que cae dentro de este círculo de la pantalla (unidades lógicas): un disco que rueda tras el hueco de la pared. */
  recorta(x: number, y: number, r: number) { (this.mat.uniforms.uCirc.value as THREE.Vector3).set(x, y, r); }
  /** Filtro de los personajes también en una pieza del fondo que gira (sin él, las líneas salen en escalera). */
  suave() { this.mat.uniforms.uAA.value = this.r.suaviza ? 1 : 0; }
  /** Inclinación (anchos de fotograma en la cabeza), estirado vertical y respiración (fracción del alto que baja el pecho). */
  deforma(inc: number, est: number, resp: number) { (this.mat.uniforms.uDef.value as THREE.Vector3).set(inc, est, resp); }
  /** Zonas animadas de un fondo (máximo 8); rect en unidades lógicas. */
  zonas(z: Zona[]) { const Z = this.mat.uniforms.uZ.value as THREE.Vector4[], P = this.mat.uniforms.uP.value as THREE.Vector4[]; for (let k = 0; k < 8; k++) { const q = z[k]; if (q) { Z[k].set(q.rect[0] / ANCHO, q.rect[1] / ALTO, q.rect[2] / ANCHO, q.rect[3] / ALTO); P[k].set(q.tipo, q.tipo === 5 ? q.amp : q.amp / (q.tipo === 4 ? ALTO : ANCHO), q.vel, q.fase); } else P[k].set(0, 0, 0, 0); } }
  /** Máscara de lo que puede moverse (PW x PH, 255 = sí); null = todo el rectángulo de cada zona. */
  mascara(d: Uint8Array | null) { const u = this.mat.uniforms.tMov; if (!u) return; if (u.value !== this.r.texMovTodo) (u.value as THREE.DataTexture).dispose(); u.value = d ? this.r.texR8(d, PW, PH) : this.r.texMovTodo; }
  tiempo(t: number) { if (this.mat.uniforms.uT) this.mat.uniforms.uT.value = t; }
  /** Personajes y objetos de escena: reciben la luz de la pantalla (tabla de Render.luzPersonajes). */
  set iluminado(v: boolean) { if (!this.pl) this.mat.uniforms.uLp.value = v ? 1 : 0; }
  get visible() { return this.malla.visible; }
  set visible(v: boolean) { this.malla.visible = v; }
  /** Hoja con paleta propia (personajes y objetos pintados): sus índices 1..n pasan por su tabla al bloque dinámico de la pantalla. */
  pl: number[][] | null = null; peso = 1; lutTex: THREE.DataTexture | null = null; /** escala en pantalla al repartir colores */ escalaVista = 1;
  paleta(pl: number[][], peso = 1) {
    this.pl = pl; this.peso = peso; this.lutTex = this.r.tablaDe(pl);
    this.mat.uniforms.tLp.value = this.lutTex; this.mat.uniforms.uLp.value = 1; this.mat.uniforms.uAA.value = this.r.suaviza ? 1 : 0; this.r.conPaleta.add(this);
  }
  quita() { this.r.escena.remove(this.malla); this.mat.dispose(); this.r.conPaleta.delete(this); }
}
// OKLab (Björn Ottosson): espacio de color perceptual para repartir y elegir colores.
const aLin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const aSrgb = (v: number) => Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055))));
export function okLab(r: number, g: number, b: number) {
  const R = aLin(r), G = aLin(g), B = aLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function deOkLab([L, a, b]: number[]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [aSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), aSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), aSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)];
}
/** k-medias ponderado y determinista (semillas: el punto más pesado y después el más lejano ponderado). */
export function kMedias(P: number[][], W: number[], n: number, vueltas = 16) {
  if (P.length <= n) return P.map((p) => [...p]);
  const d2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let i0 = 0; W.forEach((w, i) => { if (w > W[i0]) i0 = i; });
  const C = [[...P[i0]]], dm = P.map((p) => d2(p, C[0]));
  while (C.length < n) { let j = 0, mj = -1; dm.forEach((d, i) => { const v = d * Math.sqrt(W[i]); if (v > mj) { mj = v; j = i; } }); C.push([...P[j]]); P.forEach((p, i) => { dm[i] = Math.min(dm[i], d2(p, P[j])); }); }
  const asig = new Int32Array(P.length);
  for (let v = 0; v < vueltas; v++) {
    P.forEach((p, i) => { let m = 0, md = 1e9; C.forEach((c, k) => { const d = d2(p, c); if (d < md) { md = d; m = k; } }); asig[i] = m; });
    const S = C.map(() => [0, 0, 0, 0]); P.forEach((p, i) => { const s = S[asig[i]]; s[0] += p[0] * W[i]; s[1] += p[1] * W[i]; s[2] += p[2] * W[i]; s[3] += W[i]; });
    S.forEach((s, k) => { if (s[3] > 0) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return C;
}
export class Sombra {
  malla: THREE.Mesh; mat: THREE.RawShaderMaterial;
  constructor(private r: Render) {
    this.mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: sin('sombras') ? FRAG_S_MIN : variante(FRAG_S), depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { tEscena: r.uEscena, tCubo: r.uCubo, tCubo2: r.uCubo2, tPal: { value: r.texPaleta }, uPre: r.uPre, uFlip: { value: 0 }, uFuerza: { value: 0.5 } } });
    this.malla = new THREE.Mesh(r.geo, this.mat); this.malla.frustumCulled = false; r.escena.add(this.malla); r.fueraDePrevia(this.malla);
  }
  /** Centro (x, y) a los pies, ancho y alto de la elipse en unidades lógicas; orden de dibujo justo por debajo del personaje. */
  pon(x: number, y: number, an: number, al: number, orden: number) { this.malla.scale.set(an, al, 1); this.malla.position.set(x - an / 2, y - al / 2, 0); this.malla.renderOrder = orden; }
  set visible(v: boolean) { this.malla.visible = v; }
  quita() { this.r.escena.remove(this.malla); this.mat.dispose(); this.r.fueraDePrevia(this.malla, false); }
}
export class Render {
  gl: THREE.WebGLRenderer; escena = new THREE.Scene(); cam = new THREE.OrthographicCamera(0, ANCHO, 0, ALTO, -10, 10);
  rt: THREE.WebGLRenderTarget; geo = cuad(); texPaleta: THREE.DataTexture; lut = new Uint8Array(256); texLut!: THREE.DataTexture; lutPj = new Uint8Array(256); texLutPj!: THREE.DataTexture; base: Uint8Array; pal = new Uint8Array(256 * 4);
  private escenaP = new THREE.Scene(); private camP = new THREE.Camera(); private matP: THREE.RawShaderMaterial;
  private texturas = new Map<Imagen, THREE.DataTexture>();
  brillo = 1; tinte: [number, number, number] = [1, 1, 1]; private desfase: number[]; private tCiclo = 0;
  /** Bloque dinámico de la paleta (inicio, tamaño): colores de los personajes y objetos presentes, ya iluminados. */
  dyn: [number, number] = [208, 40]; conPaleta = new Set<Sprite>(); private luz: number[] = [1, 1, 1];
  private tablas = new Map<number[][], { d: Uint8Array; tex: THREE.DataTexture }>(); private hist = new Map<number[][], { h: Float64Array; tot: number }>();
  private histo(pl: number[][], img: Imagen) { let v = this.hist.get(pl); if (!v) { const h = new Float64Array(256); for (let i = 0; i < img.d.length; i += 3) h[img.d[i]]++; let tot = 0; for (let i = 1; i < 256; i++) tot += h[i]; v = { h, tot }; this.hist.set(pl, v); } return v; }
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
    { const t = new THREE.Data3DTexture(this.cuboD, 32, 32, 32); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; this.uCubo = { value: t }; }
    { const t = new THREE.DataTexture(this.cubo2D, 1024, 32, THREE.RedFormat, THREE.UnsignedByteType); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; this.uCubo2 = { value: t }; }
    this.desfase = ciclos.map(() => 0); this.base = new Uint8Array(256 * 4); colores.forEach((c, i) => { this.base.set([c[0], c[1], c[2], 255], i * 4); });
    this.pal.set(this.base);
    this.texPaleta = this.textura(this.pal, 256, 1, THREE.RGBAFormat); for (let i = 0; i < 256; i++) this.lut[i] = i; this.texLut = this.textura(this.lut, 256, 1, THREE.RedFormat); for (let i = 0; i < 256; i++) this.lutPj[i] = i; this.texLutPj = this.textura(this.lutPj, 256, 1, THREE.RedFormat);
    this.rt = new THREE.WebGLRenderTarget(PW, PH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
    this.rtPre = new THREE.WebGLRenderTarget(PW, PH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
    this.uEscena = { value: this.rtPre.texture };
    this.matP = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT_P, fragmentShader: FRAG_P, depthTest: false, depthWrite: false, uniforms: { tPant: { value: this.rt.texture } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.matP); m.frustumCulled = false; this.escenaP.add(m);
    this.ajusta(); addEventListener('resize', () => this.ajusta());
  }
  private textura(d: Uint8Array, w: number, h: number, formato: THREE.PixelFormat) {
    const t = new THREE.DataTexture(d, w, h, formato, THREE.UnsignedByteType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  }
  /** Textura de un canal (para máscaras); y la de «todo se mueve». */
  texR8(d: Uint8Array, w: number, h: number) { return this.textura(d, w, h, THREE.RedFormat); }
  texMovTodo = this.textura(new Uint8Array([255]), 1, 1, THREE.RedFormat);
  /** Suelta la textura de una imagen que ya no se usa (memoria de la GPU). */
  libera(img: Imagen) { const t = this.texturas.get(img); if (t) { t.dispose(); this.texturas.delete(img); } }
  texIndices(img: Imagen) { let t = this.texturas.get(img); if (!t) { t = this.textura(img.d, img.w, img.h, THREE.RedFormat); this.texturas.set(img, t); } return t; }
  /** Fondo con zonas animadas. */
  /** Fondo de la pantalla actual: los personajes mezclan su contorno con él (Sprite con paleta propia). */
  suaviza = true;
  /** Pasada previa: la escena sin filtrar ni sombras, para que bordes y sombras sepan qué hay detrás. */
  rtPre: THREE.WebGLRenderTarget; uEscena: { value: THREE.Texture }; uPre = { value: 0 }; private sinPrevia = new Set<THREE.Object3D>();
  /** Sombra suave bajo un personaje (elipse en unidades lógicas); se coloca con Sombra.pon. */
  sombra() { return new Sombra(this); }
  fueraDePrevia(o: THREE.Object3D, si = true) { if (si) this.sinPrevia.add(o); else this.sinPrevia.delete(o); }
  /** Filtro de los personajes: ancho de las muestras (en píxeles de pantalla, desde el centro) y fuerza del realce de nitidez. */
  uFil = { value: new THREE.Vector2(0.4, 0.8) };
  /** Cubo 32x32x32 color -> índice de la paleta más parecido (fondo 1..159 y bloques 160..247), para filtrar personajes sin salir de la paleta. */
  private cuboD = new Uint8Array(32 ** 3); uCubo: { value: THREE.Data3DTexture }; private cubo2D = new Uint8Array(1024 * 32); uCubo2!: { value: THREE.DataTexture };
  cubo() {
    const P: number[][] = []; for (let q = 1; q < 248; q++) P.push([this.base[q * 4], this.base[q * 4 + 1], this.base[q * 4 + 2]]);
    for (let b = 0; b < 32; b++) for (let g = 0; g < 32; g++) for (let r = 0; r < 32; r++) {
      const R = r * 8.226, G = g * 8.226, B = b * 8.226; let m = 0, md = 1e12;
      for (let q = 0; q < P.length; q++) { const c = P[q], e0 = c[0] - R, e1 = c[1] - G, e2 = c[2] - B, dd = 2 * e0 * e0 + 4 * e1 * e1 + 3 * e2 * e2; if (dd < md) { md = dd; m = q; } }
      this.cuboD[(b * 32 + g) * 32 + r] = m + 1;
    }
    this.uCubo.value.needsUpdate = true;
    if (SIN.has('cubo2d')) { for (let b = 0; b < 32; b++) for (let g = 0; g < 32; g++) for (let r = 0; r < 32; r++) this.cubo2D[g * 1024 + b * 32 + r] = this.cuboD[(b * 32 + g) * 32 + r]; this.uCubo2.value.needsUpdate = true; }
  }
  fondo(img: Imagen) { return new Sprite(this, img, this.texIndices(img), undefined, undefined, true); }
  /** Índice de la paleta del fondo (1..n) más parecido a un color. */
  cercano(pal: number[][], r: number, g: number, b: number) { let m = 1, md = 1e9; pal.forEach((c, i) => { const d = (c[0] - r) ** 2 * 0.3 + (c[1] - g) ** 2 * 0.59 + (c[2] - b) ** 2 * 0.11; if (d < md) { md = d; m = i + 1; } }); return m; }
  /** Tabla «más claro y cálido» para las luces que tiemblan, dentro de la paleta de la pantalla. */
  tablaLuz(pal?: number[][]) { for (let i = 0; i < 256; i++) this.lut[i] = i; if (pal) pal.forEach((c, i) => { this.lut[i + 1] = this.cercano(pal, Math.min(255, c[0] * 1.2 + 16), Math.min(255, c[1] * 1.17 + 9), Math.min(255, c[2] * 1.08)); }); this.texLut.needsUpdate = true; }
  /** Luz de la pantalla (campo «luz» del JSON). Las hojas con paleta propia la reciben en Render.reparte; lo dibujado por código
   *  que va en el bloque fijo (160..dyn) pasa al color más parecido del propio bloque fijo. Llamar después de paletaFondo. */
  luzPersonajes(t?: number[]) {
    this.luz = t ?? [1, 1, 1];
    for (let i = 0; i < 256; i++) this.lutPj[i] = i;
    if (t && (t[0] !== 1 || t[1] !== 1 || t[2] !== 1)) for (let i = 160; i < this.dyn[0]; i++) {
      const r = Math.min(255, this.base[i * 4] * t[0]), g = Math.min(255, this.base[i * 4 + 1] * t[1]), b = Math.min(255, this.base[i * 4 + 2] * t[2]);
      let m = i, md = 1e9; for (let j = 160; j < this.dyn[0]; j++) { const R = this.base[j * 4], rm = (R + r) / 2, d = (2 + rm / 256) * (R - r) ** 2 + 4 * (this.base[j * 4 + 1] - g) ** 2 + (2 + (255 - rm) / 256) * (this.base[j * 4 + 2] - b) ** 2; if (d < md) { md = d; m = j; } } // solo el bloque fijo: la piel no toma colores del fondo (Jimbo, 9 dic: «amarillento»)
      this.lutPj[i] = m;
    }
    this.texLutPj.needsUpdate = true;
  }
  /** Color de una hoja pintada bajo la luz de la pantalla. */
  // Además de multiplicar por la luz, con luces de color marcado (taberna, fragua) los colores muy saturados ceden un poco hacia
  // el tono de la luz: un verde chillón no puede seguir chillón bajo una lumbre (Jimbo, 10 dic). La piel apenas cambia.
  private ilumina(c: number[]) {
    // el tinte sale del color medio del fondo (paredes incluidas): se suaviza un 30 % para que una pared roja no vuelva rosa un delantal blanco
    const m = (this.luz[0] + this.luz[1] + this.luz[2]) / 3, t = this.luz.map((v) => m + 0.7 * (v - m)), cast = Math.max(...this.luz) - Math.min(...this.luz), Y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const sat = (Math.max(...c) - Math.min(...c)) / Math.max(1, Math.max(...c)), s = Math.min(0.35, 1.6 * cast) * Math.min(1, sat * 1.6);
    return c.map((v, k) => Math.min(255, (v * (1 - s) + Y * s) * t[k]));
  }
  /** Tabla índice propio -> índice del bloque dinámico (una por paleta, compartida por la hoja y sus versiones reducidas). */
  tablaDe(pl: number[][]) {
    let t = this.tablas.get(pl);
    if (!t) { const d = new Uint8Array(256); t = { d, tex: this.textura(d, 256, 1, THREE.RedFormat) }; this.tablas.set(pl, t); }
    const B = this.dyn[0], N = this.dyn[1], blq: number[][] = [];
    for (let k = 0; k < N; k++) blq.push(okLab(this.base[(B + k) * 4], this.base[(B + k) * 4 + 1], this.base[(B + k) * 4 + 2]));
    pl.forEach((c, i) => { const q = okLab(...(this.ilumina(c) as [number, number, number])); let m = 0, md = 1e9; blq.forEach((b, k) => { const d = (b[0] - q[0]) ** 2 + (b[1] - q[1]) ** 2 + (b[2] - q[2]) ** 2; if (d < md) { md = d; m = k; } }); t!.d[i + 1] = B + m; });
    t.tex.needsUpdate = true; return t.tex;
  }
  /** Reparte el bloque dinámico entre los personajes y objetos de la pantalla (también los ocultos, que pueden aparecer):
   *  k-medias en OKLab sobre sus colores ya iluminados, pesados por lo que ocupan (raíz suavizada, para no perder ojos ni brillos).
   *  Así nunca hay más de 256 colores en pantalla, pero cada personaje conserva sus tonos y recibe la luz de la escena. */
  reparte() {
    // cada hoja pesa según lo que ocupa en pantalla (tamaño de un fotograma por su escala al pie): en pantallas con mucha gente,
    // los personajes grandes y cercanos se quedan con más colores que los pequeños del fondo (Jimbo, 10 dic)
    const B = this.dyn[0], N = this.dyn[1], pals = new Map<number[][], { img: Imagen; peso: number }>();
    for (const s of this.conPaleta) {
      const h = this.histo(s.pl!, s.img), marcos = Math.max(1, Math.round(s.img.w / (s.fw * K)) * Math.round(s.img.h / (s.fh * K)));
      const area = (h.tot * 3 / marcos) * s.escalaVista ** 2 / (K * K), peso = s.peso * Math.sqrt(area);
      const v = pals.get(s.pl!); if (!v || v.peso < peso) pals.set(s.pl!, { img: s.img, peso });
    }
    if (!pals.size) return;
    const P: number[][] = [], W: number[] = [];
    for (const [pl, { img, peso }] of pals) {
      const { h, tot } = this.histo(pl, img);
      pl.forEach((c, i) => { if (h![i + 1] > 0) { P.push(okLab(...(this.ilumina(c) as [number, number, number]))); W.push(peso * Math.pow(h![i + 1] / tot, 0.6)); } });
    }
    const C = kMedias(P, W, N);
    C.forEach((c, k) => { const [r, g, b] = deOkLab(c); this.base.set([r, g, b, 255], (B + k) * 4); });
    for (let k = C.length; k < N; k++) this.base.set([0, 0, 0, 255], (B + k) * 4);
    for (const pl of this.tablas.keys()) this.tablaDe(pl);
    this.cubo();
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
  aJuego(cx: number, cy: number) {
    // El lienzo puede mostrarse con otro tamaño que su búfer (barras del navegador móvil, 100vh): se pasa de la posición en pantalla a la del búfer con el rectángulo real del lienzo.
    const cv = this.gl.domElement, r = cv.getBoundingClientRect(), ex = r.width > 0 ? cv.width / r.width : (window.devicePixelRatio || 1), ey = r.height > 0 ? cv.height / r.height : ex;
    return { x: Math.floor(((cx - r.left) * ex - this.vista.x) / this.vista.sx) / K, y: Math.floor(((cy - r.top) * ey - this.vista.y) / this.vista.sy) / K };
  }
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
  /** Temblor de la cámara (lógicos), p. ej. cuando cae algo pesado. Se redondea a la rejilla de 1280x800. */
  sacudida: [number, number] = [0, 0];
  /** Con `?sin=medir`: tras cada fase del dibujado se fuerza una lectura de 1 píxel (la GPU tiene que terminar) y se avisa si tardó más de 150 ms. */
  alFase: ((n: string, ms: number) => void) | null = null; private tFase = 0; private px1 = new Uint8Array(4);
  private fase(n: string) { if (!SIN.has('medir')) return; const g = this.gl.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, this.px1); const t = performance.now(); if (t - this.tFase > 150) this.alFase?.(n, t - this.tFase); this.tFase = performance.now(); }
  pinta(escena: THREE.Scene = this.escena) {
    this.tFase = performance.now();
    const [sx, sy] = this.sacudida, z = sx || sy ? 1 / (1 - 2 * Math.max(Math.abs(sx) / ANCHO, Math.abs(sy) / ALTO) - 0.004) : 1; // un pelo de zum: el temblor no deja ver bordes negros
    if (this.cam.zoom !== z) { this.cam.zoom = z; this.cam.updateProjectionMatrix(); }
    this.cam.position.set(Math.round(sx * K) / K, Math.round(sy * K) / K, 0);
    if (escena === this.escena && this.suaviza && this.conPaleta.size && !sin('previa')) { // pasada previa (sin filtro, sin sombras ni interfaz)
      const ocultos: THREE.Object3D[] = []; for (const o of this.sinPrevia) if (o.visible) { o.visible = false; ocultos.push(o); }
      this.uPre.value = 1; this.uEscena.value = this.texMovTodo; // mientras se pinta en rtPre, los sprites no pueden tener rtPre.texture enlazada (bucle de realimentación: en la GPU Mali de un Pixel 6 colgaba el hilo 20-30 s y se perdía el contexto WebGL)
      this.gl.setRenderTarget(this.rtPre); this.gl.setClearColor(0x000000, 1); this.gl.clear(); this.gl.render(escena, this.cam); this.uPre.value = 0; this.uEscena.value = this.rtPre.texture;
      for (const o of ocultos) o.visible = true;
      this.fase('previa');
    }
    this.gl.setRenderTarget(this.rt); this.gl.setClearColor(0x000000, 1); this.gl.clear(); this.gl.render(escena, this.cam);
    this.fase('escena');
    this.gl.setRenderTarget(null); const W = this.lienzo.width, H = this.lienzo.height;
    this.gl.setViewport(0, 0, W, H); this.gl.clear();
    this.gl.setViewport(this.vista.x, this.vista.y, Math.round(PW * this.vista.sx), Math.round(PH * this.vista.sy)); this.gl.render(this.escenaP, this.camP); this.fase('pantalla');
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
