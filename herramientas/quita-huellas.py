#!/usr/bin/env python3
"""Quita del suelo pisable lo que cae dentro de lo dibujado de cada mueble con capa delantera, en su franja de suelo
(BANDA filas lógicas por encima de la base). Toca solo las máscaras de arte-manual. Después: obstaculos.py {id: []}, npm run arte, conecta.py.
Uso: python3 herramientas/quita-huellas.py [ids]"""
import sys, os, json, glob
import numpy as np
from PIL import Image, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; BANDA = 12
ids = sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(raiz + '/public/datos/pantallas/*.json'))
for i in ids:
    p = json.load(open(f'{raiz}/public/datos/pantallas/{i}.json')); mf = f"{raiz}/arte-manual/{p['mascara']}.png"
    im = Image.open(mf); m = np.array(im.convert('L')); antes = (m > 0).sum()
    for c in p.get('capas', []):
        j = json.load(open(f'{raiz}/arte-manual/{c}.json')); cm = Image.open(f'{raiz}/arte-manual/{c}.png')
        cm = np.array(cm.point(lambda v: 255 if v else 0).filter(ImageFilter.MaxFilter(9))) > 0  # 1 px lógico de holgura
        x0, y0, b = j['x'] * K, j['y'] * K, j['base'] * K; h, w = cm.shape
        y1 = max(y0, b - BANDA * K); y2 = min(800, b, y0 + h)
        if y2 <= y1: continue
        xa, xb = max(0, x0), min(1280, x0 + w)
        sub = cm[y1 - y0:y2 - y0, xa - x0:xb - x0]; m[y1:y2, xa:xb][sub] = 0
    d = antes - (m > 0).sum()
    if d: Image.fromarray(m).convert(im.mode).save(mf); print(i, d // 16, 'px lógicos² quitados')
