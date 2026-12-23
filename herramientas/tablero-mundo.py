#!/usr/bin/env python3
"""Balcón del mundo (casilla_salida): cada casilla enseña un sitio de verdad del juego, con su propio fondo en perspectiva.
Fuentes en /mnt/project-files/juego/tablero-mundo/: antes.png y nb3-sin-miniaturas.png (casillas vaciadas con NB3)."""
import json, os
import numpy as np, cv2
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual'))
S = '/mnt/project-files/juego/tablero-mundo'

def fondo(n):
    pal = np.array(json.load(open(f'fondo_{n}.pal.json')), np.uint8); a = np.array(Image.open(f'fondo_{n}.png')).astype(int)
    return pal[np.clip(a - 1, 0, len(pal) - 1)]

antes = np.array(Image.open(f'{S}/antes.png').convert('RGB'))
vacio = np.array(Image.open(f'{S}/nb3-sin-miniaturas.png').convert('RGB'))
dif = (np.abs(antes.astype(int) - vacio).sum(2) > 40).astype(np.uint8)
dif = cv2.morphologyEx(cv2.medianBlur(dif, 5), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
dif = cv2.dilate(dif, np.ones((5, 5), np.uint8)) > 0
dif[420:] = False
out = np.where(dif[..., None], vacio, antes).astype(float)

r, g, b = (vacio[..., i].astype(int) for i in range(3))
verde = ((g > r + 6) & (g > b + 8) & (g > 30)).astype(np.uint8)
verde = cv2.morphologyEx(verde, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))

# sitio: (casilla: arriba-izq, arriba-der, abajo-der, abajo-izq), recorte del fondo (x0, y0, x1, y1)
CASILLAS = {
    'puerto': ([(423, 300), (624, 300), (619, 406), (362, 406)], (0, 60, 1280, 760)),
    'cienaga': ([(653, 300), (865, 300), (929, 406), (655, 406)], (60, 60, 1220, 760)),
    'gran_escalera': ([(471, 227), (628, 227), (627, 289), (430, 289)], (100, 60, 1180, 740)),
    'molino': ([(652, 227), (817, 227), (854, 289), (652, 289)], (60, 0, 1180, 700)),
    'plaza_gremio': ([(314, 227), (446, 227), (409, 289), (262, 289)], (140, 0, 1140, 640)),
    'encrucijada': ([(500, 173), (634, 173), (631, 218), (477, 218)], (120, 60, 1160, 720)),
    'jardin': ([(651, 173), (782, 173), (808, 218), (652, 218)], (60, 60, 1220, 760)),
    'puerta_ciudadela': ([(327, 173), (483, 173), (461, 218), (265, 218)], (80, 40, 1200, 740)),
    'puerta_honda': ([(525, 135), (637, 135), (634, 167), (505, 167)], (160, 0, 1280, 700)),
    'poblado': ([(650, 135), (762, 135), (779, 167), (650, 167)], (100, 60, 1180, 740)),
}
for n, (q, (x0, y0, x1, y1)) in CASILLAS.items():
    src = fondo(n)[y0:y1, x0:x1]
    w = max(q[2][0] - q[3][0], q[1][0] - q[0][0]); h = q[3][1] - q[0][1]
    src = cv2.resize(src, (w * 2, h * 2), interpolation=cv2.INTER_AREA)
    M = cv2.getPerspectiveTransform(np.float32([(0, 0), (w * 2, 0), (w * 2, h * 2), (0, h * 2)]), np.float32(q))
    v = cv2.warpPerspective(src, M, (1280, 800), flags=cv2.INTER_LINEAR).astype(float)
    m = np.zeros((800, 1280), np.uint8); cv2.fillConvexPoly(m, np.int32(q), 1)
    m = (m > 0) & (cv2.dilate(verde, np.ones((3, 3), np.uint8)) > 0)  # las piezas que pisan la casilla se quedan delante
    borde = m & ~(cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    luz = (vacio[..., 1] / max(1, np.median(vacio[..., 1][m])))  # las sombras de las piezas siguen cayendo encima
    luz = np.clip(cv2.GaussianBlur(luz.astype(np.float32), (9, 9), 0), 0.55, 1.1)[..., None]
    v = np.clip(v * [0.92, 0.88, 0.8] * luz, 0, 255)
    v[borde] = [46, 36, 26]
    out[m] = v[m]

out = np.clip(out, 0, 255).astype(np.uint8)
n_col = len(json.load(open('fondo_casilla_salida.pal.json')))
im = Image.fromarray(out).quantize(n_col, method=Image.MEDIANCUT, kmeans=3, dither=Image.NONE)
pal = np.array(im.getpalette()[:n_col * 3]).reshape(-1, 3)
Image.fromarray(np.array(im).astype(np.uint8) + 1).save('fondo_casilla_salida.png')
json.dump(pal.tolist(), open('fondo_casilla_salida.pal.json', 'w'))
Image.fromarray(out).save('/tmp/w/cas_fin.png')
