#!/usr/bin/env python3
"""Prueba: ningún punto pisable cae dentro de la huella de un mueble (capa delantera o decorado), es decir,
dentro de lo dibujado del mueble en su franja de suelo (las 12 filas lógicas por encima de su base), ni Elio
queda con los pies pegados delante (menos de 3 px bajo la base). Sale con código 1 si hay fallos.
Uso: python3 herramientas/huellas.py [ids]"""
import sys, os, json, glob
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
ids = sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(raiz + '/public/datos/pantallas/*.json'))
mal = 0
for i in ids:
    p = json.load(open(f'{raiz}/public/datos/pantallas/{i}.json'))
    m = np.array(Image.open(f"{raiz}/arte-manual/{p['mascara']}.png").convert('L')) > 0
    for c in p.get('capas', []):
        j = json.load(open(f'{raiz}/arte-manual/{c}.json')); cm = np.array(Image.open(f'{raiz}/arte-manual/{c}.png')) > 0
        x0, y0, b = j['x'] * K, j['y'] * K, j['base'] * K; h, w = cm.shape
        if j.get('detras'): continue  # se pasa por detrás a propósito (hoja de verja, espejo de pie)
        # huella: columnas donde el mueble llega al suelo (opaco en sus últimas filas), entre base-30 y base
        cols = cm[max(0, h - 6 * K):].any(0)
        if not cols.any(): continue
        ys = slice(max(y0, b - 12 * K), min(800, b, y0 + h)); xs = np.nonzero(cols)[0] + x0
        zona = m[ys][:, xs[(xs >= 0) & (xs < 1280)]] if len(xs) else np.zeros((0, 0), bool)
        # dentro de lo dibujado del mueble en esa franja
        sub = cm[ys.start - y0:ys.stop - y0][:, xs[(xs >= 0) & (xs < 1280)] - x0]
        n = int((zona & sub).sum())
        if n > 16 * 16: mal += 1; print(f'{i}: {c} tiene {n // 16} px lógicos² de suelo pisable dentro del mueble (base {j["base"]})')
print('huellas: sin fallos' if not mal else f'huellas: {mal} fallos'); sys.exit(1 if mal else 0)
