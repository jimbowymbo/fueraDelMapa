#!/usr/bin/env python3
"""Pega en el fondo del Cruce la ciénaga que generó NB3 (juego/cruce-cienaga/nb3-v1.png): solo la zona del lago y la orilla derecha,
por diferencia y cuantizada a la paleta del fondo. Aplica a es, en y limpios. Uso: python3 herramientas/cienaga-cruce.py <nb3.png>"""
import sys, json, os, numpy as np
from PIL import Image
import cv2
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual') + '/'
pal = np.array(json.load(open(R + 'fondo_cruce3.pal.json')), np.float32)
A = np.array(Image.open(R + 'fondo_cruce3.png')); P = np.vstack([[0, 0, 0], pal]).astype(np.uint8); old = P[A].astype(np.int16)
new = np.array(Image.open(sys.argv[1]).convert('RGB').resize((1280, 800), Image.LANCZOS)).astype(np.int16)
poly = np.zeros(A.shape, np.uint8); cv2.fillPoly(poly, [np.array([(330,250),(1280,250),(1280,650),(330,650)], np.int32)], 255)
# se pega toda la zona; en carteles y poste (llevan texto en es/en) se conservan los píxeles de madera del fondo viejo
mad = (((old[..., 0] - old[..., 2]) > 22) & (old[..., 0] >= old[..., 1] - 4)).astype(np.uint8) * 255
mad = cv2.dilate(cv2.morphologyEx(mad, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), np.ones((5, 5), np.uint8))
caja = np.zeros(A.shape, bool)
for x0, y0, x1, y1 in [(430,262,750,590),(484,380,648,780)]: caja[y0:y1, x0:x1] = True
m = (poly > 0) & ~(caja & (mad > 0))
sel = new[m].astype(np.float32); idx = np.zeros(len(sel), np.uint8)
for k in range(0, len(sel), 100000): idx[k:k + 100000] = ((sel[k:k + 100000, None, :] - pal[None]) ** 2).sum(2).argmin(1) + 1
nuevo = np.zeros(A.shape, np.uint8); nuevo[m] = idx
for f in ['fondo_cruce3.png', 'fondo_cruce3_en.png', 'limpios/fondo_cruce3.png']:
    I = np.array(Image.open(R + f)); I[m] = nuevo[m]; Image.fromarray(I, 'L').save(R + f)
print('píxeles cambiados', int(m.sum()))
