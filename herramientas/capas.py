#!/usr/bin/env python3
"""Capas delanteras de muebles a partir de máscaras (1280x800, 255 = mueble) del hilo de arte:
recorta el fondo indexado con la máscara -> arte-manual/capa_<pantalla>_<id>.png + .json {x, y, base} (lógicas),
y la apunta en el campo «capas» de la pantalla. El motor la dibuja delante de quien tenga los pies por encima de «base».
Uso: python3 herramientas/capas.py <carpeta_mascaras> <capas-pedido.json> <notas.json>"""
import sys, os, json, glob
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = os.path.join(raiz, 'arte-manual')
carp, ped, notas = sys.argv[1], json.load(open(sys.argv[2])), json.load(open(sys.argv[3]))
info = {}
for s, l in ped.items():
    for o in l: info[(s, o['id'])] = o
for s, l in notas.get('extras', {}).items():
    for o in l: info[(s, o['id'])] = o
salta = set(notas.get('saltar', []))
por = {}
for f in sorted(glob.glob(os.path.join(carp, '*__*.png'))):
    s, i = os.path.basename(f)[:-4].split('__', 1)
    if f'{s}__{i}' in salta or (s, i) not in info: continue
    p = json.load(open(os.path.join(raiz, 'public/datos/pantallas', s + '.json')))
    idx = np.array(Image.open(os.path.join(M, p['fondo'] + '.png'))); m = np.array(Image.open(f).convert('L')) > 127
    ys, xs = np.nonzero(m)
    if not len(xs): continue
    x0, y0 = xs.min() // 4 * 4, ys.min() // 4 * 4; x1, y1 = min(1280, -(-(xs.max() + 1) // 4) * 4), min(800, -(-(ys.max() + 1) // 4) * 4)
    c = np.where(m[y0:y1, x0:x1], idx[y0:y1, x0:x1], 0).astype(np.uint8)
    nombre = f'capa_{s}_{i}'; Image.fromarray(c, 'L').save(os.path.join(M, nombre + '.png'))
    json.dump({'x': int(x0 // 4), 'y': int(y0 // 4), 'base': info[(s, i)]['base']}, open(os.path.join(M, nombre + '.json'), 'w'))
    por.setdefault(s, []).append(nombre)
for s, l in por.items():
    r = os.path.join(raiz, 'public/datos/pantallas', s + '.json'); p = json.load(open(r))
    p['capas'] = sorted(l); json.dump(p, open(r, 'w'), ensure_ascii=False, indent=1)
print(sum(map(len, por.values())), 'capas en', len(por), 'pantallas')
