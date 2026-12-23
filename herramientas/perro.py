#!/usr/bin/env python3
"""Poses del perro de tres cabezas (de espaldas y dormido) a partir de la lámina NB3 sobre magenta.
Fuente: /mnt/project-files/juego/perro/nb3-poses.png. Salida: arte-manual/rgba/pnj_perro_{espalda,dormido}.png/.json"""
import json, os, sys
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/juego/perro/nb3-poses.png'
a = np.array(Image.open(src).convert('RGB').resize((1344, 756), Image.LANCZOS)).astype(int)
fondo = (a[:, :, 0] - a[:, :, 1] > 90) & (a[:, :, 2] - a[:, :, 1] > 90)
rgba = Image.fromarray(np.dstack([a, np.where(fondo, 0, 255)]).astype(np.uint8), 'RGBA')
def pose(x0, x1, k):
    p = rgba.crop((x0, 0, x1, 756)); p = p.crop(p.split()[3].getbbox())
    p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
    v = np.array(p); v[:, :, 3] = np.where(v[:, :, 3] > 127, 255, 0); return Image.fromarray(v)
def pocos(h):  # el juego admite como mucho 255 colores por hoja
    v = np.array(h); c = Image.fromarray(v[:, :, :3]).quantize(96, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    return Image.fromarray(np.dstack([np.where(v[:, :, 3:] > 0, np.array(c), 0), v[:, :, 3]]).astype(np.uint8), 'RGBA')
def hoja(nombre, poses, fw, fh, extra):
    h = Image.new('RGBA', (fw * 4 * len(poses), fh * 4))
    for i, p in enumerate(poses): h.alpha_composite(p, (fw * 4 * i + (fw * 4 - p.width) // 2, fh * 4 - p.height - 2))
    for c in ('rgba', 'rgba-src'):  # paleta-pintados.py rehace rgba/ desde rgba-src/
        d = os.path.join(raiz, 'arte-manual', c, nombre); pocos(h).save(d + '.png')
        json.dump({'zoom': 0.6667, 'fw': float(fw), 'fh': float(fh), 'anims': {'quieto': {'fila': 0, 'col': 0, 'n': 1}}, **extra}, open(d + '.json', 'w'))
    print(nombre, [p.size for p in poses])
tercio = 1344 // 3
hoja('pnj_perro_espalda', [pose(tercio, 830, 0.335), pose(0, tercio + 20, 0.335)], 48, 48, {})
hoja('pnj_perro_dormido', [pose(830, 1344, 0.42)], 56, 32, {'respira': 0.025})
