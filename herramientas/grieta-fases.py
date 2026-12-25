#!/usr/bin/env python3
"""Grieta del Cruce por fases. El fondo pintado traía las raspaduras del camino ya dibujadas.
Quita las grietas del fondo (es, en y limpios) y las guarda como tres capas de decorado:
  capa_cruce3_f1 (si grieta_f1), capa_cruce3_f2 (si grieta_f2), capa_cruce3_f3 (si grieta_abierta)
Solo se puede ejecutar una vez sobre el fondo original (el original está en git: 339afce).
Necesita opencv-python-headless."""
import cv2, numpy as np, json, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual') + '/'
A = np.array(Image.open(R + 'fondo_cruce3.png')); pal = np.array(json.load(open(R + 'fondo_cruce3.pal.json')), np.uint8)
P = np.vstack([[0, 0, 0], pal]).astype(np.uint8); rgb = P[A]
g = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.int16)
roi = np.zeros(A.shape, np.uint8)
caminos = [[(135,528),(205,490),(320,540),(385,595),(382,665),(430,685),(520,710),(560,725),(700,745),(860,755),(1000,750),(1100,755),(1280,745)],
           [(400,600),(465,592)], [(1160,740),(1230,715)], [(850,750),(880,800)], [(1180,735),(1280,700)]]
for p in caminos: cv2.polylines(roi, [np.array(p, np.int32)], False, 255, 42)
med = cv2.medianBlur(g.astype(np.uint8), 25).astype(np.int16)
m = (((med - g) > 11) & (roi > 0)).astype(np.uint8) * 255
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
keep = np.zeros_like(m)
for i in range(1, n):
    if st[i, 4] >= 18: keep[lab == i] = 255
md = cv2.dilate(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
md[765:800, 850:895] = 255  # resto de grieta en el borde inferior
def nc(sig):
    w = (md == 0).astype(np.float32); num = cv2.GaussianBlur(rgb.astype(np.float32) * w[..., None], (0, 0), sig); den = cv2.GaussianBlur(w, (0, 0), sig)[..., None]
    return num / np.maximum(den, 1e-4), den[..., 0]
a, da = nc(7); b, _ = nc(20)
cl = np.where((da > 0.35)[..., None], a, b).clip(0, 255)
pf = pal.astype(np.float32); sel = md > 0
d2 = ((cl[sel][:, None, :] - pf[None]) ** 2).sum(2); nuevo = np.zeros(A.shape, np.uint8); nuevo[sel] = d2.argmin(1) + 1
# capas: la grieta original (índices del fondo) por tramos
X = np.arange(A.shape[1])[None, :].repeat(A.shape[0], 0); sel_orig = sel
r1 = sel & (X >= 560) & (X < 780)
r2 = sel & (X >= 380) & (X < 1020) & ~r1
r3 = sel & ~r1 & ~r2
def guarda(nombre, mk):
    ys, xs = np.where(mk); y0, y1, x0, x1 = ys.min() // 4 * 4, -(-(ys.max() + 1) // 4) * 4, xs.min() // 4 * 4, -(-(xs.max() + 1) // 4) * 4
    cap = np.where(mk, A, 0).astype(np.uint8)[y0:y1, x0:x1]
    Image.fromarray(cap, 'L').save(R + nombre + '.png'); json.dump({'x': int(x0 // 4), 'y': int(y0 // 4), 'base': 0}, open(R + nombre + '.json', 'w'))
guarda('capa_cruce3_f1', r1); guarda('capa_cruce3_f2', r2); guarda('capa_cruce3_f3', r3)
for f in ['fondo_cruce3.png', 'fondo_cruce3_en.png', 'limpios/fondo_cruce3.png']:
    I = np.array(Image.open(R + f)); I[sel] = nuevo[sel]; Image.fromarray(I, 'L').save(R + f)
