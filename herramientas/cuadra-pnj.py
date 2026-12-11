#!/usr/bin/env python3
"""Cuadra el punto «hablar» de cada PNJ con su figura: el rectángulo cubre al actor y Elio se coloca a su lado, mirándolo,
en suelo pisable. Quita además «base» de los actores que la tienen por debajo de sus pies (los dibujaba siempre detrás de Elio).
Uso: python3 herramientas/cuadra-pnj.py [pantalla ...]   (sin argumentos: solo informa de los descuadres)"""
import sys, os, json
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; C = 4
MAN = json.load(open(os.path.join(raiz, 'public', 'arte', 'manifiesto.json')))
alto = lambda arte: MAN[arte]['fh'] * MAN[arte].get('zoom', 1) if arte in MAN else 48  # alto lógico de la figura a escala 1
def revisa(i, arregla):
    ruta = os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json'); p = json.load(open(ruta)); cambios = []
    m = Image.open(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png')).convert('L')
    pisa = lambda x, y: 0 <= x < 320 and 0 <= y < 200 and m.getpixel((int((x // C * C + C / 2) * K), int((y // C * C + C / 2) * K))) > 0
    def cerca(x, y):
        for rad in range(0, 120):
            for dx in range(-rad, rad + 1):
                for dy in ((-rad, rad) if rad else (0,)):
                    for a, b in ((x + dx, y + dy), (x + dy, y + dx)):
                        if pisa(a, b): return [a // C * C + C // 2, b // C * C + C // 2]
        return [x, y]
    es = p['escala']; esc = lambda y: (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(es, y)  # con «tramos», por tramos rectos
    for a in p.get('actores', []):
        if 'base' in a and a['base'] < a['y'] - 10: cambios.append(f"{a['id']}: quito base {a['base']}"); a.pop('base')
        exacto = any(q['cursor'] == 'hablar' and q['id'] == a['id'] for q in p['puntos'])
        for q in p['puntos']:
            if q['cursor'] != 'hablar' or not (q['id'] == a['id'] or (not exacto and a['id'].startswith(q['id']))): continue
            r = q['rect']; h = int(alto(a['arte']) * (a.get('escala') or esc(a['y']))); w = max(14, h // 2); cy = a['y'] - h * 0.45  # centro de la figura
            if r[0] <= a['x'] < r[0] + r[2] and r[1] <= cy < r[1] + r[3]: continue
            q['rect'] = [int(a['x'] - w / 2), a['y'] - h, w, h]
            lado = -1 if a['x'] > 160 else 1; q['ir'] = cerca(a['x'] + lado * (w // 2 + 10), a['y']); q['dir'] = 'der' if lado < 0 else 'izq'
            cambios.append(f"{q['id']}: rect {r} -> {q['rect']}, Elio en {q['ir']}")
    if cambios:
        print(i, '; '.join(cambios))
        if arregla: json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1)
ids = sys.argv[1:] or sorted(f[:-5] for f in os.listdir(os.path.join(raiz, 'public', 'datos', 'pantallas')))
for i in ids: revisa(i, bool(sys.argv[1:]))
