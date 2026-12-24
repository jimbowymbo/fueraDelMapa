#!/usr/bin/env python3
"""Constelaciones élficas del cielo del observatorio (pantalla «espejos»), dibujadas por código sobre el cielo limpio:
el Alba, la Pluma, la Llave, el Ojo cerrado y la Puerta, unidas en ese orden por una hilera de estrellas.
Lee arte-manual/fuentes-espejos/fondo-limpio.png (índices) y escribe arte-manual/fondo_espejos.png. Solo pinta sobre cielo oscuro.
Uso: python3 herramientas/espejos-cielo.py"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = R + '/arte-manual'
pal = np.array(json.load(open(M + '/fondo_espejos.pal.json')), dtype=np.int32)
a = np.array(Image.open(M + '/fuentes-espejos/fondo-limpio.png')); rgb = pal[a.astype(int) - 1]
lum = rgb.sum(2) / 3; cielo = (lum < 110) & (rgb[:, :, 2] > rgb[:, :, 0] + 18); cielo[200:] = False
capa = Image.new('RGBA', (1280, 800), (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
LINEA, CADENA, BRILLO, NUCLEO = (165, 182, 222, 190), (150, 165, 210, 170), (205, 215, 240, 255), (255, 252, 232, 255)
estrellas = []
def une(pts, col=LINEA, w=2):
    for p, q in zip(pts, pts[1:]): d.line((*p, *q), fill=col, width=w)
def cadena(p, q):
    n = int(math.dist(p, q) / 11)
    for k in range(1, n): x = p[0] + (q[0] - p[0]) * k / n; y = p[1] + (q[1] - p[1]) * k / n; d.ellipse((x - 1.5, y - 1.5, x + 1.5, y + 1.5), fill=CADENA)
# el Alba: una estrella grande con rayos
ax, ay = 335, 78
for k in range(8):
    ang = k * math.pi / 4; L = 24 if k % 2 == 0 else 15; d.line((ax, ay, ax + math.cos(ang) * L, ay + math.sin(ang) * L), fill=LINEA, width=2)
estrellas.append((ax, ay, 7))
# la Pluma: cañón curvo y barbas
pl = [(522, 172), (528, 145), (535, 118), (542, 91), (550, 64)]; une(pl)
for i, (x, y) in enumerate(pl[1:4]): une([(x, y), (x - 16, y - 8)]); une([(x, y), (x + 12, y - 2)])
estrellas += [(x, y, 3 if i not in (0, 4) else 4) for i, (x, y) in enumerate(pl)]
# la Llave: anillo, caña y dientes
cx, cy, r = 590, 104, 17; anillo = [(cx + r * math.cos(t), cy + r * math.sin(t)) for t in np.linspace(math.pi, 3 * math.pi, 7)]; une(anillo)
une([(cx + r, cy), (662, cy)]); une([(640, cy), (640, cy + 16)]); une([(656, cy), (656, cy + 12)])
estrellas += [(x, y, 3) for (x, y) in anillo[:-1]] + [(662, cy, 4), (640, cy + 16, 3), (656, cy + 12, 3)]
# el Ojo cerrado: párpado y pestañas
ojo = [(664 + 68 * t, 150 + 20 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 6)]; une(ojo)
for t in (0.3, 0.5, 0.7): x, y = 664 + 68 * t, 150 + 20 * math.sin(math.pi * t); une([(x, y), (x + (t - 0.5) * 16, y + 12)]); estrellas.append((x + (t - 0.5) * 16, y + 12, 2))
estrellas += [(x, y, 3 if i not in (0, 5) else 4) for i, (x, y) in enumerate(ojo)]
# la Puerta: arco de estrellas
px, py, pr = 905, 30, 15; arco = [(px - pr, 60)] + [(px + pr * math.cos(t), py - pr * math.sin(t)) for t in np.linspace(math.pi, 0, 6)] + [(px + pr, 60)]; une(arco)
estrellas += [(x, y, 3 if i not in (0, len(arco) - 1) else 4) for i, (x, y) in enumerate(arco)]
# la hilera que las une, en orden
cadena((ax + 6, ay + 8), pl[0]); cadena(pl[-1], anillo[0]); cadena((662, cy), ojo[0]); cadena(ojo[-1], arco[0])
brillo = Image.new('RGBA', (1280, 800), (0, 0, 0, 0)); db = ImageDraw.Draw(brillo)
for x, y, s in estrellas: db.ellipse((x - s * 2.2, y - s * 2.2, x + s * 2.2, y + s * 2.2), fill=(160, 180, 230, 110))
brillo = brillo.filter(ImageFilter.GaussianBlur(3)); capa = Image.alpha_composite(brillo, capa); d = ImageDraw.Draw(capa)
for x, y, s in estrellas:
    d.ellipse((x - s, y - s, x + s, y + s), fill=BRILLO); d.ellipse((x - s / 2, y - s / 2, x + s / 2, y + s / 2), fill=NUCLEO)
    if s >= 4: d.line((x - s * 2, y, x + s * 2, y), fill=BRILLO, width=1); d.line((x, y - s * 2, x, y + s * 2), fill=BRILLO, width=1)
c = np.array(capa).astype(float); al = c[:, :, 3:4] / 255
nuevo = rgb * (1 - al) + c[:, :, :3] * al; pinta = (al[:, :, 0] > 0.12) & cielo
px_ = nuevo[pinta]; idx = np.argmin(((px_[:, None, :] - pal[None, :, :]) ** 2).sum(2), 1) + 1
out = a.copy(); out[pinta] = idx; Image.fromarray(out.astype(np.uint8), 'L').save(M + '/fondo_espejos.png')
print('píxeles pintados:', int(pinta.sum()))
