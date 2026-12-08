#!/usr/bin/env python3
"""Objeto pintado sobre magenta -> decorado de una pantalla (arte-manual/rgba-src/<arte>.png) colocado en una caja lógica.
Uso: python3 herramientas/decor-pintado.py <png> <arte> <pantalla> <cx> <suelo> <ancho> [base] [espejo] [más posiciones cx,suelo,...]
  cx = centro x, suelo = y de abajo del dibujo, ancho en lógicos (el alto sale de la proporción). Después: paleta-pintados.py y npm run arte."""
import sys, os, json
import numpy as np
from PIL import Image, ImageOps
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
src = open(os.path.join(raiz, 'herramientas', 'objetos-pintados.py')).read(); ns = {}
exec(src[src.index('def recorta'):src.index('_objs = ')], {'np': np, 'Image': Image, 'os': os, 'json': json}, ns)
png, arte, pid, cx, suelo, ancho = sys.argv[1:7]; cx, suelo, ancho = float(cx), float(suelo), float(ancho)
base = float(sys.argv[7]) if len(sys.argv) > 7 and sys.argv[7] != '-' else None; espejo = len(sys.argv) > 8 and sys.argv[8] == 'espejo'
im = ns['recorta'](png); k = ancho * K / im.width; im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
if espejo: im = ImageOps.mirror(im)
dest = os.path.join(raiz, 'arte-manual', 'rgba-src'); im.save(os.path.join(dest, arte + '.png')); json.dump({}, open(os.path.join(dest, arte + '.json'), 'w'))
f = os.path.join(raiz, 'public', 'datos', 'pantallas', pid + '.json'); p = json.load(open(f))
dec = [d for d in p.get('decorado', []) if d['arte'] != arte]
for pos in [(cx, suelo)] + [tuple(map(float, s.split(','))) for s in sys.argv[9:]]:
    d = {'arte': arte, 'x': round(pos[0] - im.width / K / 2), 'y': round(pos[1] - im.height / K)}
    if base is not None: d['base'] = base
    dec.append(d)
p['decorado'] = dec; json.dump(p, open(f, 'w'), ensure_ascii=False, indent=1); print(arte, im.size, [ (d['x'], d['y']) for d in dec if d['arte'] == arte])
