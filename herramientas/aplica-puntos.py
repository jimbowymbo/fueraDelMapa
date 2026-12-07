#!/usr/bin/env python3
"""Aplica a los datos del juego la recolocación hecha sobre un fondo pintado.
Lee <carpeta>/<id>.json: {"puntos": {id: [x,y,w,h]}, "pisable": [[[x,y],...], ...], "entradas": {origen: [x,y]}, "actores": {id: [x,y]}}
(coordenadas lógicas 320x200) y actualiza public/datos/pantallas/<id>.json y arte-manual/<mascara>.png.
Uso: python3 herramientas/aplica-puntos.py <carpeta> [id ...]"""
import sys, os, json
from PIL import Image, ImageDraw
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
origen = sys.argv[1]; ids = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(origen) if f.endswith('.json'))
for i in ids:
    ruta = os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json')
    if not os.path.exists(ruta): print('AVISO: no existe la pantalla', i); continue
    r = json.load(open(os.path.join(origen, i + '.json'))); p = json.load(open(ruta)); avisos = []
    m = Image.new('L', (320 * K, 200 * K), 0); d = ImageDraw.Draw(m)
    for pol in r.get('pisable', []): d.polygon([(x * K, y * K) for x, y in pol], fill=255)
    pisa = lambda x, y: 0 <= x < 320 and 0 <= y < 200 and m.getpixel((int(x * K), int(y * K))) > 0
    def cerca(x, y):  # el punto pisable más próximo
        if pisa(x, y): return x, y
        for rad in range(1, 200):
            for dx in range(-rad, rad + 1):
                for dy in (-rad, rad):
                    for a, b in ((x + dx, y + dy), (x + dy, y + dx)):
                        if pisa(a, b): return a, b
        return x, y
    ptos = r.get('puntos', {})
    for q in p['puntos']:
        if q['id'] in ptos: q['rect'] = [int(round(v)) for v in ptos[q['id']]]
        else: avisos.append('punto sin recolocar: ' + q['id'])
        if q['id'] in ptos and 'sprite' in q: q['sprite']['x'], q['sprite']['y'] = q['rect'][0], q['rect'][1]  # el objeto pintado por código sigue a su punto
        if r.get('pisable'): x, y, w, h = q['rect']; q['ir'] = [int(v) for v in cerca(x + w // 2, min(199, y + h + 2))]  # dónde se coloca Elio para actuar
    for o, e in p.get('entradas', {}).items():
        if o in r.get('entradas', {}): e['x'], e['y'] = [int(v) for v in cerca(*r['entradas'][o])]
        elif r.get('pisable'): e['x'], e['y'] = [int(v) for v in cerca(e['x'], e['y'])]; avisos.append('entrada sin recolocar: ' + o)
    for a in p.get('actores', []):
        if a['id'] in r.get('actores', {}): a['x'], a['y'] = r['actores'][a['id']]
        else: avisos.append('actor sin recolocar: ' + a['id'])
    if r.get('pisable'): m.save(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png'))
    json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1)
    print(i, '; '.join(avisos) if avisos else 'bien')
