#!/usr/bin/env python3
"""Objetos pintados sobre magenta (<carpeta>/<id>.png) -> hoja de iconos (arte-manual/rgba-src/iconos.png, celdas de 16x16 lógicos)
y objetos de escena e_<id> al tamaño del punto activo que los muestra. Los que falten conservan el dibujo por código.
Uso: python3 herramientas/objetos-pintados.py <carpeta>"""
import sys, os, json
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; origen = sys.argv[1]
dest = os.path.join(raiz, 'arte-manual', 'rgba-src'); os.makedirs(dest, exist_ok=True)
def recorta(ruta):
    im = np.array(Image.open(ruta).convert('RGB')).astype(np.float32); r, g, b = im[..., 0], im[..., 1], im[..., 2]
    alfa = np.clip((110 - (np.minimum(r, b) - g)) / 60, 0, 1); im[..., 0] = np.where(alfa < 1, np.minimum(r, g + 40), r); im[..., 2] = np.where(alfa < 1, np.minimum(b, g + 40), b)
    ys = np.nonzero((alfa > 0.5).any(1))[0]; xs = np.nonzero((alfa > 0.5).any(0))[0]
    return Image.fromarray(np.dstack([im, alfa * 255]).astype(np.uint8)[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
def encaja(im, w, h):
    k = min(w / im.width, h / im.height); return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
objetos = list(json.load(open(os.path.join(raiz, 'public', 'datos', 'objetos.json'))))
hay = {o: recorta(os.path.join(origen, o + '.png')) for o in objetos if os.path.exists(os.path.join(origen, o + '.png'))}
faltan = [o for o in objetos if o not in hay]
if not faltan:  # la hoja de iconos solo se sustituye entera
    C = 16 * K; hoja = Image.new('RGBA', (C * len(objetos), C), (0, 0, 0, 0))
    for n, o in enumerate(objetos): i = encaja(hay[o], C - 6, C - 6); hoja.paste(i, (n * C + (C - i.width) // 2, (C - i.height) // 2))
    hoja.save(os.path.join(dest, 'iconos.png')); json.dump({'fw': 16, 'fh': 16, 'indice': {o: n for n, o in enumerate(objetos)}}, open(os.path.join(dest, 'iconos.json'), 'w'))
else: print('sin hoja de iconos; faltan:', faltan)
n = 0; dd = os.path.join(raiz, 'public', 'datos', 'pantallas')
for f in sorted(os.listdir(dd)):
    p = json.load(open(os.path.join(dd, f))); cambia = False
    for q in p['puntos']:
        s = q.get('sprite')
        if s and s['arte'].startswith('e_') and s['arte'][2:] in hay:
            w, h = max(8, min(30, q['rect'][2])), max(8, min(30, q['rect'][3])); i = encaja(hay[s['arte'][2:]], w * K, h * K); i.save(os.path.join(dest, s['arte'] + '.png')); json.dump({}, open(os.path.join(dest, s['arte'] + '.json'), 'w'))
            s['x'] = q['rect'][0] + (q['rect'][2] - i.width // K) // 2; s['y'] = q['rect'][1] + q['rect'][3] - i.height // K; cambia = True; n += 1
    if cambia: json.dump(p, open(os.path.join(dd, f), 'w'), ensure_ascii=False, indent=1)
print('iconos:', len(hay), 'de', len(objetos), '· objetos de escena:', n)
