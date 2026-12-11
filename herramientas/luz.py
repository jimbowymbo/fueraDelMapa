#!/usr/bin/env python3
"""Luz de cada pantalla para personajes y objetos: color medio del fondo a la altura del cuerpo sobre el suelo pisable,
convertido en un tinte [r,g,b] (campo «luz» del JSON de la pantalla). El motor lo aplica sin salir de la paleta.
Uso: python3 herramientas/luz.py [ids...]   (luz_fija en herramientas/luz.json manda sobre lo calculado)"""
import sys, os, json, glob
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
fij = json.load(open(os.path.join(raiz, 'herramientas', 'luz.json'))) if os.path.exists(os.path.join(raiz, 'herramientas', 'luz.json')) else {}
ids = sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(raiz, 'public/datos/pantallas/*.json')))
for i in ids:
    ruta = os.path.join(raiz, 'public/datos/pantallas', i + '.json'); p = json.load(open(ruta))
    if 'mascara' not in p: continue
    idx = np.array(Image.open(os.path.join(raiz, 'arte-manual', p['fondo'] + '.png')))
    pal = np.array([[0, 0, 0]] + json.load(open(os.path.join(raiz, 'arte-manual', p['fondo'] + '.pal.json'))), float)
    rgb = pal[np.clip(idx, 0, len(pal) - 1)]
    m = np.array(Image.open(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png')).convert('L').resize((320, 200), Image.NEAREST)) > 0
    e = p['escala']; ys, xs = np.nonzero(m); acc = []
    for x, y in zip(xs[::3], ys[::3]):
        h = 53 * (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(e, y)  # alto de Elio ahí
        for f in (0.35, 0.6, 0.85):  # piernas, pecho, cabeza
            yy = int(y - h * f)
            if 0 <= yy < 200: acc.append(rgb[yy * 4:yy * 4 + 4, x * 4:x * 4 + 4].reshape(-1, 3).mean(0))
    c = np.mean(acc, 0); L = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
    b = float(np.clip((L / 110) ** 0.5, 0.62, 1.0)); cast = np.clip((c / c.mean()) ** 0.5, 0.85, 1.15)
    t = [round(float(v), 3) for v in np.minimum(1.05, b * cast)]
    if i in fij: t = fij[i]
    if max(abs(v - 1) for v in t) < 0.04: p.pop('luz', None)
    else: p['luz'] = t
    json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1)
    print(f'{i:18s} L={L:5.1f} luz={p.get("luz")}')
