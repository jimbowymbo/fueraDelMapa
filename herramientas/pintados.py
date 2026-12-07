#!/usr/bin/env python3
"""Convierte fondos pintados (PNG RGB, cualquier tamaño 16:10) al formato del juego:
arte-manual/fondo_<id>.png  -> 1280x800, un canal, valor = índice de paleta 1..159
arte-manual/fondo_<id>.pal.json -> los 159 colores de esa pantalla
Uso: python3 herramientas/pintados.py <carpeta_origen> [id ...]   (sin ids: todos los PNG de la carpeta)"""
import sys, os, json
import numpy as np
from PIL import Image
N = 159
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); dest = os.path.join(raiz, 'arte-manual'); os.makedirs(dest, exist_ok=True)
origen = sys.argv[1]; ids = sys.argv[2:] or sorted(f[:-4] for f in os.listdir(origen) if f.endswith('.png') and os.path.exists(os.path.join(raiz, 'public', 'datos', 'pantallas', f[:-4] + '.json')))
for i in ids:
    im = Image.open(os.path.join(origen, i + '.png')).convert('RGB')
    if im.size != (1280, 800): im = im.resize((1280, 800), Image.LANCZOS)
    q = im.quantize(N, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    pal = q.getpalette()[:N * 3]; pal += [0] * (N * 3 - len(pal))
    pj = os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json')
    fondo = json.load(open(pj))['fondo'] if os.path.exists(pj) else 'fondo_' + i  # el arte que pide esa pantalla (o una ilustración suelta, p. ej. final_heroico)
    Image.fromarray((np.array(q, dtype=np.uint8) + 1), 'L').save(os.path.join(dest, fondo + '.png'))
    json.dump([pal[k * 3:k * 3 + 3] for k in range(N)], open(os.path.join(dest, fondo + '.pal.json'), 'w'))
    print('fondo', i)
