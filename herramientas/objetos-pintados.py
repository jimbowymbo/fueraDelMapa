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
_objs = json.load(open(os.path.join(raiz, 'public', 'datos', 'objetos.json')))
objetos = list(dict.fromkeys([o for o in _objs] + [v['icono'] for v in _objs.values()]))  # ids y nombres de icono (varios objetos pueden compartir dibujo)
origenes = sys.argv[1:]  # varias carpetas: la primera que tenga el archivo manda
def busca(o): return next((os.path.join(c, o + '.png') for c in origenes if os.path.exists(os.path.join(c, o + '.png'))), None)
ALIAS = {'mapas': 'mapas_rollo'}  # objeto de escena -> archivo pintado con otro nombre
hay = {o: recorta(busca(o)) for o in objetos if busca(o)}
for e, f in ALIAS.items():
    if busca(f): hay[e] = recorta(busca(f))
for f in ('tampon',):
    if busca(f): hay[f] = recorta(busca(f))
faltan = [o for o in dict.fromkeys(v['icono'] for v in _objs.values()) if o not in hay]
objetos = [o for o in objetos if o in hay]
if not faltan:  # la hoja de iconos solo se sustituye entera
    C = 16 * K; hoja = Image.new('RGBA', (C * len(objetos), C), (0, 0, 0, 0))
    for n, o in enumerate(objetos): i = encaja(hay[o], C - 6, C - 6); hoja.paste(i, (n * C + (C - i.width) // 2, (C - i.height) // 2))
    hoja.save(os.path.join(dest, 'iconos.png')); json.dump({'fw': 16, 'fh': 16, 'indice': {o: n for n, o in enumerate(objetos)}}, open(os.path.join(dest, 'iconos.json'), 'w'))
else: print('sin hoja de iconos; faltan:', faltan)
# decorado por código -> objeto pintado que lo sustituye, con su caja (ancho, alto, centro x, suelo y) en lógicos
DECOR = {'e_estatua': 'fulgencio', 'e_bota': 'bota', 'e_tampon': 'tampon', 'e_mapas': 'mapas_rollo'}
DECOR_CAJA = {'e_estatua': (50, 74, 163, 128), 'e_bota': (11, 10, 187, 122), 'e_tampon': (12, 8, 135, 104)}
DECOR = {k: v for k, v in DECOR.items() if k in DECOR_CAJA}
n = 0; dd = os.path.join(raiz, 'public', 'datos', 'pantallas')
for f in sorted(os.listdir(dd)):
    p = json.load(open(os.path.join(dd, f))); cambia = False
    for q in p['puntos']:
        s = q.get('sprite')
        if s and s['arte'].startswith('e_') and s['arte'][2:] in hay:
            w, h = max(8, min(40 if s['arte'] == 'e_mapas' else 30, q['rect'][2])), max(8, min(30, q['rect'][3])); i = encaja(hay[s['arte'][2:]], w * K, h * K); i.save(os.path.join(dest, s['arte'] + '.png')); json.dump({}, open(os.path.join(dest, s['arte'] + '.json'), 'w'))
            s['x'] = q['rect'][0] + (q['rect'][2] - i.width // K) // 2; s['y'] = q['rect'][1] + q['rect'][3] - i.height // K; cambia = True; n += 1
    for d in p.get('decorado', []):  # decorados: mismo hueco que el dibujo por código, apoyados en el mismo suelo
        o = DECOR.get(d['arte'])
        if not o or o not in hay: continue
        caja = DECOR_CAJA[d['arte']]; i = encaja(hay[o], caja[0] * K, caja[1] * K); i.save(os.path.join(dest, d['arte'] + '.png')); json.dump({}, open(os.path.join(dest, d['arte'] + '.json'), 'w'))
        cx, suelo = caja[2], caja[3]; d['x'] = cx - i.width // (2 * K); d['y'] = suelo - i.height // K; cambia = True; n += 1
    if cambia: json.dump(p, open(os.path.join(dd, f), 'w'), ensure_ascii=False, indent=1)
print('iconos:', len(hay), 'de', len(objetos), '· objetos de escena:', n)
