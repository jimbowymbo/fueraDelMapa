#!/usr/bin/env python3
"""Fotogramas de los espejos giratorios del observatorio (pantalla «espejos»).
Cada espejo se recorta del fondo antiguo (arte-manual/fuentes-espejos/espejos-con.png, índices de la paleta del fondo, y su silueta
espejos-mascara.png) y se dibuja girando sobre su columna: la parte de arriba (óvalo y horquilla) se estrecha con el coseno del giro y,
de espaldas, el cristal se vuelve la chapa de bronce del dorso. El pie no gira. En la cresta lleva su emblema (sol, pluma, llave, ojo).
Los ángulos salen de la geometría de la sala: cada espejo mira hacia su objetivo (otro espejo, la puerta o el espejo del centro).
Escribe arte-manual/capa_espejos_g_<id>.png (fotogramas en fila, índices de la paleta del fondo) y .json, y imprime los datos para la pantalla.
Uso: python3 herramientas/espejos-giro.py"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = R + '/arte-manual'; K = 4
pal = np.array(json.load(open(M + '/fondo_espejos.pal.json')), dtype=np.int32)
con = np.array(Image.open(M + '/fuentes-espejos/espejos-con.png')); sil = np.array(Image.open(M + '/fuentes-espejos/espejos-mascara.png')) > 0
P = json.load(open(R + '/public/datos/pantallas/espejos.json'))['espejos']
PASOS = 4  # fotogramas de un objetivo al siguiente
OFF = [-55, -18, 18, 55]
# columna (pivote) y corte entre lo que gira y el pie, en píxeles del fondo; giro con el que están dibujados
GEO = {'alba': dict(caja=(188, 344, 352, 644), piv=277, corte=556, giro=40), 'pluma': dict(caja=(382, 410, 509, 584), piv=449, corte=548, giro=15),
       'ojo': dict(caja=(802, 401, 918, 586), piv=856, corte=545, giro=-15), 'llave': dict(caja=(940, 329, 1111, 638), piv=1013, corte=558, giro=-40)}
def rgb(i): return pal[np.clip(i.astype(int) - 1, 0, len(pal) - 1)]
def cuantiza(c): return int(np.argmin(((pal - np.array(c)) ** 2).sum(1))) + 1
BRONCE, BRONCE_O, TINTA, BRONCE_C = cuantiza((150, 118, 74)), cuantiza((92, 70, 46)), cuantiza((52, 38, 30)), cuantiza((196, 160, 104))
def pies(o):  # punto del suelo de cada objetivo (x, y lógicos)
    if o == 'puerta': return P['puerta'][0], 130
    if o == 'pudo': return P['pudo'][0], 151
    q = P['lista'][o]; return q['cristal'][0], q['base']
def yaw(id, o):
    x0, y0 = pies(id); x1, y1 = pies(o); dx, lejos = x1 - x0, (y0 - y1) * 3.0
    return math.degrees(math.atan2(dx, -0.6 * lejos))
def emblema(d: ImageDraw.ImageDraw, cx, cy, r, tipo):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=BRONCE_C, outline=TINTA, width=2)
    s = r * 0.62; w = 2
    if tipo == 'alba':
        d.ellipse((cx - s * 0.45, cy - s * 0.45, cx + s * 0.45, cy + s * 0.45), outline=TINTA, width=w)
        for k in range(8): a = k * math.pi / 4; d.line((cx + math.cos(a) * s * 0.65, cy + math.sin(a) * s * 0.65, cx + math.cos(a) * s, cy + math.sin(a) * s), fill=TINTA, width=w)
    elif tipo == 'pluma':
        d.line((cx - s * 0.8, cy + s * 0.8, cx + s * 0.75, cy - s * 0.85), fill=TINTA, width=w)
        for k in range(4): t = 0.15 + k * 0.2; x, y = cx - s * 0.8 + t * s * 1.55, cy + s * 0.8 - t * s * 1.65; d.line((x, y, x - s * 0.45, y - s * 0.2), fill=TINTA, width=w); d.line((x, y, x + s * 0.2, y + s * 0.45), fill=TINTA, width=w)
    elif tipo == 'llave':
        d.ellipse((cx - s, cy - s * 0.4, cx - s * 0.25, cy + s * 0.35), outline=TINTA, width=w); d.line((cx - s * 0.25, cy, cx + s, cy), fill=TINTA, width=w)
        d.line((cx + s * 0.55, cy, cx + s * 0.55, cy + s * 0.5), fill=TINTA, width=w); d.line((cx + s * 0.9, cy, cx + s * 0.9, cy + s * 0.4), fill=TINTA, width=w)
    elif tipo == 'ojo':
        d.arc((cx - s, cy - s * 0.9, cx + s, cy + s * 0.5), 20, 160, fill=TINTA, width=w)
        for k in (-1, 0, 1): x = cx + k * s * 0.5; y = cy + s * 0.45 - abs(k) * s * 0.1; d.line((x, y, x + k * s * 0.2, y + s * 0.4), fill=TINTA, width=w)
datos = {}
for id, g in GEO.items():
    x0, y0, x1, y1 = g['caja']; c = con[y0:y1 + 1, x0:x1 + 1].copy(); m = sil[y0:y1 + 1, x0:x1 + 1] & (c > 0); c[~m] = 0
    h, w = c.shape; piv, corte = g['piv'] - x0, g['corte'] - y0
    # cristal: lo claro y frío dentro del marco; se le quitan las constelaciones (ya no son las del cielo)
    col = rgb(c); lum = col.sum(2) / 3; dentro = ndimage.binary_erosion(m, iterations=7)
    cristal = dentro & ((col[:, :, 2] >= col[:, :, 0] - 12) | (lum > 175)); cristal = ndimage.binary_opening(cristal, iterations=1); cristal = ndimage.binary_fill_holes(cristal) & dentro
    cristal[corte - 20:] = False
    lineas = cristal & ((lum > 205) | (lum > ndimage.median_filter(lum, size=11) + 14)); lineas = ndimage.binary_dilation(lineas) & cristal
    limpio = col.astype(float).copy(); limpio[lineas] = np.nan
    for _ in range(12):
        if not np.isnan(limpio).any(): break
        for ch in range(3):
            v = limpio[:, :, ch]; f = ndimage.generic_filter(v, np.nanmean, size=5, mode='nearest'); v[np.isnan(v)] = f[np.isnan(v)]
    for (yy, xx) in zip(*np.nonzero(lineas)): c[yy, xx] = cuantiza(limpio[yy, xx])
    ys, xs = np.nonzero(cristal); cy = int(ys.mean()); arriba = ys.min()
    # dorso: chapa de bronce con sombreado vertical y dos remaches
    dorso = c.copy()
    for (yy, xx) in zip(*np.nonzero(cristal)):
        t = (yy - arriba) / max(1, ys.max() - arriba); dorso[yy, xx] = BRONCE if 0.25 < t < 0.8 else BRONCE_O
    q = P['lista'][id]; objs = q['objetivos']; reales = [yaw(id, o) for o in objs]
    # giro dibujado: el de la geometría exagera poco (casi todo queda de lado), así que cada objetivo recibe una de cuatro posiciones
    # repartidas alrededor del giro con el que está pintado, en el orden de sus ángulos reales
    rango = sorted(range(len(objs)), key=lambda k: reales[k]); angs = [0.0] * len(objs)
    for r, k in enumerate(rango): angs[k] = g['giro'] + OFF[r]
    seq = []  # de cada objetivo al siguiente de la lista; del último se vuelve al primero
    for k in range(len(objs)):
        a, b = angs[k], angs[(k + 1) % len(objs)]
        for s in range(PASOS): seq.append(a + (b - a) * s / PASOS)
    fmax = 1 / math.cos(math.radians(abs(g['giro']))); W = int(2 * max(piv, w - piv) * fmax + 8); W += W % 4; H = h + (4 - h % 4) % 4
    hoja = np.zeros((H, W * len(seq)), np.uint8)
    for n, a in enumerate(seq):
        f = math.cos(math.radians(a)); atras = f < 0; s = max(0.2, abs(f)) / math.cos(math.radians(g['giro']))
        volteo = (math.sin(math.radians(a)) > 0) != (g['giro'] > 0)
        src = dorso if atras else c; fr = np.zeros((H, W), np.uint8); cx = W // 2
        for yy in range(h):
            fila = src[yy]
            if yy >= corte: fr[yy, cx - piv:cx - piv + w] = np.where(fila > 0, fila, fr[yy, cx - piv:cx - piv + w]); continue
            for X in range(W):
                u = (X - cx) / s; u = -u if volteo else u; xx = int(round(piv + u))
                if 0 <= xx < w and fila[xx]: fr[yy, X] = fila[xx]
        im = Image.fromarray(fr); d = ImageDraw.Draw(im)
        r = 15 if g['giro'] in (40, -40) else 12; ex = cx + (xs.mean() - piv) * s * (-1 if volteo else 1)
        emblema(d, ex, arriba + r + 2, r * max(0.55, min(1, s)), id)
        hoja[:, n * W:(n + 1) * W] = np.array(im)
    Image.fromarray(hoja).save(f'{M}/capa_espejos_g_{id}.png')
    meta = {'x': (g['piv'] - W // 2) / K, 'y': y0 / K, 'base': q['base'], 'fw': W / K, 'fh': H / K, 'n': len(seq), 'pasos': PASOS, 'detras': True}
    json.dump(meta, open(f'{M}/capa_espejos_g_{id}.json', 'w'))
    datos[id] = {'cristal': [g['piv'] / K, round((y0 + cy) / K, 2)], 'angulos': [round(a) for a in angs], 'reales': [round(a) for a in reales]}
print(json.dumps(datos))
