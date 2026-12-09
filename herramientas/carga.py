#!/usr/bin/env python3
"""Imágenes de la pantalla de carga (index.html), sacadas del propio título para que el paso de la carga al menú sea continuo:
public/carga/fondo.webp  = la ilustración del título (arte-manual/fondo_inicio.png con su paleta), 1280×800.
public/carga/panel.webp  = el pergamino del menú (hoja titulo_ui, panel de 142 lógicos), con transparencia.
Uso: python3 herramientas/carga.py   (volver a ejecutarlo si cambian la ilustración del título o titulo.py)"""
import os, json
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); man = os.path.join(raiz, 'arte-manual'); out = os.path.join(raiz, 'public', 'carga')
os.makedirs(out, exist_ok=True); K = 4
pal = np.array(json.load(open(os.path.join(man, 'fondo_inicio.pal.json'))), dtype=np.uint8)
def rgb(ind):  # índice 0 = transparente; el resto, pal[v - 1]
    a = np.asarray(ind); c = pal[np.clip(a.astype(int) - 1, 0, len(pal) - 1)]; return c, a > 0
c, _ = rgb(Image.open(os.path.join(man, 'fondo_inicio.png')))
Image.fromarray(c).save(os.path.join(out, 'fondo.webp'), quality=82, method=6)
hoja = np.asarray(Image.open(os.path.join(man, 'titulo_ui.png'))); ix = json.load(open(os.path.join(man, 'titulo_ui.json')))['indice']
x, y, w, h = ix['panel:142']; c, m = rgb(hoja[y * K:(y + h) * K, x * K:(x + w) * K])
Image.fromarray(np.dstack([c, m * 255]).astype(np.uint8), 'RGBA').save(os.path.join(out, 'panel.webp'), quality=85, method=6)
for f in ('fondo.webp', 'panel.webp'): print(f, os.path.getsize(os.path.join(out, f)), 'bytes')
