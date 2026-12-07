#!/usr/bin/env python3
"""Hoja de animación a partir de una lámina de vistas pintada sobre magenta (frente, perfil izq., perfil der., espalda).
El andar se hace por código: piernas en tijera (perfil) o alternadas (frente y espalda) y balanceo del cuerpo.
Uso: python3 herramientas/personaje-pintado.py <lamina.png> <id> [alto_logico=48]
Escribe arte-manual/rgba/<id>.png y <id>.json (fw, fh, anims)."""
import sys, os, json, math
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
src, pid = sys.argv[1], sys.argv[2]; ALTO = int(sys.argv[3]) if len(sys.argv) > 3 else 72
im = np.array(Image.open(src).convert('RGB')).astype(np.float32)
# recorte del magenta: es fondo lo que tiene mucho rojo y azul y poco verde
r, g, b = im[..., 0], im[..., 1], im[..., 2]
clave = np.minimum(r, b) - g; alfa = np.clip((110 - clave) / 60, 0, 1)
im[..., 0] = np.where(alfa < 1, np.minimum(r, g + 40), r); im[..., 2] = np.where(alfa < 1, np.minimum(b, g + 40), b)  # quita el reflejo rosa del borde
cols = (alfa > 0.5).sum(0) > 3; tramos = []; ini = None
for x, v in enumerate(list(cols) + [False]):
    if v and ini is None: ini = x
    if not v and ini is not None:
        if x - ini > 40: tramos.append((ini, x))
        ini = None
assert len(tramos) >= 4, 'se esperaban 4 figuras, hay %d' % len(tramos)
def figura(t):
    a = alfa[:, t[0]:t[1]]; ys = np.nonzero((a > 0.5).sum(1) > 0)[0]; y0, y1 = ys.min(), ys.max() + 1
    rgba = np.dstack([im[y0:y1, t[0]:t[1]], a[y0:y1] * 255]).astype(np.uint8); h = ALTO * K; w = max(1, round(rgba.shape[1] * h / rgba.shape[0]))
    return np.array(Image.fromarray(rgba).resize((w, h), Image.LANCZOS)).astype(np.float32)
frente, perfil_i, perfil_d, espalda = [figura(t) for t in tramos[:4]]
FWp = int(math.ceil((max(f.shape[1] for f in (frente, perfil_d, espalda)) + 40) / (2 * K)) * 2 * K); FHp = (ALTO + 2) * K
def lienzo(): return np.zeros((FHp, FWp, 4), np.float32)
def pega(dst, src_, x, y):
    h, w = src_.shape[:2]; x0, y0 = max(0, x), max(0, y); x1, y1 = min(FWp, x + w), min(FHp, y + h)
    if x1 <= x0 or y1 <= y0: return
    s = src_[y0 - y:y1 - y, x0 - x:x1 - x]; a = s[..., 3:4] / 255; d = dst[y0:y1, x0:x1]; d[..., :3] = d[..., :3] * (1 - a) + s[..., :3] * a; d[..., 3:4] = np.maximum(d[..., 3:4], s[..., 3:4])
def cizalla(img, cad, k, sube=0.0):
    """Desplaza cada fila bajo la cadera en proporción a su distancia (pierna que avanza o retrocede) y la encoge si «sube»."""
    h, w = img.shape[:2]; out = np.zeros((h, w + 80, 4), np.float32)
    for y in range(h):
        if y < cad: out[y, 40:40 + w] = img[y]; continue
        t = (y - cad) / max(1, h - cad); ys = cad + (y - cad) / (1 - sube) if sube else y
        if ys >= h: continue
        dx = int(round(k * t)); out[y, 40 + dx:40 + dx + w] = img[int(ys)]
    return out
def pierna(img, cad, k1, k2, sube=0.0):
    """Pierna en dos tramos: el muslo gira k1 desde la cadera y la espinilla k2 más desde la rodilla (la rodilla se dobla al levantar el pie)."""
    h, w = img.shape[:2]; out = np.zeros((h, w + 80, 4), np.float32); rod = cad + (h - cad) * 0.48
    for y in range(h):
        if y < cad: out[y, 40:40 + w] = img[y]; continue
        ys = cad + (y - cad) / (1 - sube) if sube else y
        if ys >= h: continue
        t1 = min(ys, rod) - cad; t2 = max(0.0, ys - rod); dx = int(round((k1 * t1 + (k1 + k2) * t2) / max(1, h - cad)))
        if 0 <= 40 + dx and 40 + dx + w <= w + 80: out[y, 40 + dx:40 + dx + w] = img[int(ys)]
    return out
def quieto(f, dy=0): l = lienzo(); pega(l, f, (FWp - f.shape[1]) // 2, FHp - f.shape[0] - dy); return l
def anda_perfil(f, fase):
    h, w = f.shape[:2]; cad = int(h * 0.56); amp = h * 0.20; bote = int(round(abs(math.cos(fase)) * 1.5 * K / 2))
    piernas = f.copy(); piernas[:cad - 6] = 0; tronco = f.copy(); tronco[cad + int(h * 0.09):] = 0  # el tronco baja un poco más para tapar la mano y el zurrón
    for y in range(cad - 6, cad + 6): piernas[y, :, 3] *= (y - (cad - 6)) / 12
    def una(fi):  # avanza en el aire con la rodilla doblada (cos > 0) y vuelve apoyada y recta
        s, c = math.sin(fi), math.cos(fi); vuelo = max(0.0, c)
        return pierna(piernas, cad, s * amp, -vuelo * amp * 1.1, sube=vuelo * 0.09)
    atras = una(fase + math.pi); atras[..., :3] *= 0.72; delante = una(fase)
    l = lienzo(); x = (FWp - w) // 2; y = FHp - h
    pega(l, atras, x - 40, y); pega(l, delante, x - 40, y); pega(l, tronco, x + int(round(math.sin(2 * fase) * 0.6)), y + bote - 2); return l
def anda_frontal(f, fase):
    h, w = f.shape[:2]; cad = int(h * 0.58); s = math.sin(fase); bote = int(round(abs(s) * 1.5 * K / 2)); l = lienzo(); x = (FWp - w) // 2; y = FHp - h
    for lado in (0, 1):
        media = f.copy(); media[:cad - 4] = 0
        if lado == 0: media[:, w // 2:] = 0
        else: media[:, :w // 2] = 0
        sube = max(0, s if lado == 0 else -s) * 0.13
        pega(l, cizalla(media, cad, 0, sube=sube), x - 40, y)
    tronco = f.copy(); tronco[cad + 4:] = 0; pega(l, tronco, x + int(round(s * 1.2)), y + bote); return l
def habla(f, perfil=False):
    l = quieto(f); h, w = f.shape[:2]; cab = int(h * 0.26); x = (FWp - w) // 2; y = FHp - h
    cabeza = l[y:y + cab].copy(); l[y:y + cab] = 0; l[y - 3:y + cab - 3] = np.where(cabeza[..., 3:4] > 0, cabeza, l[y - 3:y + cab - 3])
    cx = x + (w // 2 if not perfil else int(w * 0.72)); cy = y - 3 + int(h * 0.185); rx, ry = (int(h * 0.022), int(h * 0.016))
    yy, xx = np.mgrid[0:FHp, 0:FWp]; boca = ((xx - cx) / max(1, rx)) ** 2 + ((yy - cy) / max(1, ry)) ** 2 < 1; l[boca & (l[..., 3] > 0)] = (60, 20, 24, 255); return l
filas = [[anda_frontal(frente, k * math.pi / 2) for k in range(4)], [anda_frontal(espalda, k * math.pi / 2) for k in range(4)], [anda_perfil(perfil_d, k * math.pi / 3) for k in range(6)],
         [quieto(frente), quieto(espalda), quieto(perfil_d)], [quieto(frente), habla(frente), quieto(perfil_d), habla(perfil_d, True)], [quieto(perfil_d), quieto(frente)]]
hoja = np.zeros((FHp * 6, FWp * 6, 4), np.float32)
for j, fila in enumerate(filas):
    for i, c in enumerate(fila): hoja[j * FHp:(j + 1) * FHp, i * FWp:(i + 1) * FWp] = c
hoja[..., 3] = np.where(hoja[..., 3] > 127, 255, 0); out = Image.fromarray(hoja.astype(np.uint8))
# pocos colores por personaje: el juego los reparte después en su bloque fijo de la paleta
dest = os.path.join(raiz, 'arte-manual', 'rgba-src'); os.makedirs(dest, exist_ok=True); out.save(os.path.join(dest, pid + '.png'))
anims = {'andar_abajo': {'fila': 0, 'n': 4}, 'andar_arriba': {'fila': 1, 'n': 4}, 'andar_der': {'fila': 2, 'n': 6}, 'quieto_abajo': {'fila': 3, 'col': 0, 'n': 1}, 'quieto_arriba': {'fila': 3, 'col': 1, 'n': 1}, 'quieto_der': {'fila': 3, 'col': 2, 'n': 1},
         'hablar_abajo': {'fila': 4, 'col': 0, 'n': 2}, 'hablar_der': {'fila': 4, 'col': 2, 'n': 2}, 'hablar_arriba': {'fila': 3, 'col': 1, 'n': 1}, 'coger_der': {'fila': 5, 'col': 0, 'n': 1}, 'coger_abajo': {'fila': 5, 'col': 1, 'n': 1}, 'coger_arriba': {'fila': 3, 'col': 1, 'n': 1}}
json.dump({'fw': FWp // K, 'fh': FHp // K, 'zoom': round(48 / ALTO, 4), 'anims': anims}, open(os.path.join(dest, pid + '.json'), 'w'))
print(pid, 'fotograma', FWp // K, 'x', FHp // K, 'lógicos')
