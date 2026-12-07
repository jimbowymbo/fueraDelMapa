#!/usr/bin/env python3
"""Comprueba, pantalla a pantalla, que las entradas y los puntos de acción («ir») caen en zona pisable y están conectados andando.
Uso: python3 herramientas/conecta.py [id ...]   (necesita public/arte generado)"""
import sys, os, json
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); C = 4; mal = 0
dd = os.path.join(raiz, 'public', 'datos', 'pantallas'); ids = sys.argv[1:] or sorted(f[:-5] for f in os.listdir(dd))
for i in ids:
    p = json.load(open(os.path.join(dd, i + '.json'))); m = np.array(Image.open(os.path.join(raiz, 'public', 'arte', p['mascara'] + '.png'))) > 0; k = m.shape[1] // 320
    cw, ch = 320 // C, 200 // C; g = np.zeros((ch, cw), bool)
    for cy in range(ch):
        for cx in range(cw): g[cy, cx] = m[min(m.shape[0] - 1, int((cy * C + C / 2) * k)), int((cx * C + C / 2) * k)]
    comp = -np.ones((ch, cw), int); n = 0
    for sy in range(ch):
        for sx in range(cw):
            if g[sy, sx] and comp[sy, sx] < 0:
                pila = [(sx, sy)]; comp[sy, sx] = n
                while pila:
                    x, y = pila.pop()
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            a, b = x + dx, y + dy
                            if 0 <= a < cw and 0 <= b < ch and g[b, a] and comp[b, a] < 0: comp[b, a] = n; pila.append((a, b))
                n += 1
    def donde(x, y):
        cx, cy = min(cw - 1, int(x // C)), min(ch - 1, int(y // C)); return comp[cy, cx]
    sitios = [('entrada ' + o, e['x'], e['y']) for o, e in p.get('entradas', {}).items()] + [('punto ' + q['id'], q['ir'][0], q['ir'][1]) for q in p['puntos'] if 'ir' in q]
    cs = {s: donde(x, y) for s, x, y in sitios}; fuera = [s for s, c in cs.items() if c < 0]; dentro = sorted(set(c for c in cs.values() if c >= 0))
    if fuera or len(dentro) > 1:
        mal += 1; print(i, '| fuera de lo pisable:', fuera, '| islas:', {c: [s for s, v in cs.items() if v == c] for c in dentro} if len(dentro) > 1 else '')
print('pantallas con problemas:', mal, 'de', len(ids))
