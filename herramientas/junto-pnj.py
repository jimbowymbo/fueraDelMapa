#!/usr/bin/env python3
"""Coloca a Elio al lado de cada PNJ con el que se habla: a la misma profundidad, a una distancia proporcional a la escala,
del lado que tenga suelo pisable y quede más lejos de otros personajes; y le hace mirar al PNJ («dir» del punto).
Uso: python3 herramientas/junto-pnj.py [ids...]   (sin ids: todas las pantallas; escribe solo lo que cambia)"""
import sys, os, json, glob
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; C = 4
ids = sys.argv[1:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(raiz, 'public/datos/pantallas/*.json')))
for i in ids:
    ruta = os.path.join(raiz, 'public/datos/pantallas', i + '.json'); p = json.load(open(ruta)); A = {a['id']: a for a in p.get('actores', [])}
    if not A: continue
    m = Image.open(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png')).convert('L')
    pisa = lambda x, y: 0 <= x < 320 and 0 <= y < 200 and m.getpixel((int((x // C * C + C / 2) * K), int((y // C * C + C / 2) * K))) > 0 and m.getpixel((min(1279, round(x * K)), min(799, round(y * K)))) > 0
    e = p['escala']; esc = lambda y: (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(e, y)  # con «tramos», por tramos rectos
    cambios = []
    for q in p['puntos']:
        a = A.get(q['id'])
        if not a or a['y'] < e['y0'] - 10: continue  # PNJ en alto (gárgolas...): se deja como está
        d0 = max(14, round(17 * esc(a['y']) * a.get('escala', 1)))
        mejor = None
        for d in (d0, d0 + 4, d0 + 8, d0 + 14, d0 + 22):
            for lado in (-1, 1):
                for dy in (0, 3, -3, 6, -6, 10):
                    x, y = a['x'] + lado * d, a['y'] + dy
                    if not pisa(x, y): continue
                    otros = min([abs(b['x'] - x) + abs(b['y'] - y) for b in A.values() if b is not a] or [99])
                    # encajado: otro personaje al otro lado de Elio, cerca y a la misma altura
                    entre = any((b['x'] - x) * lado > 0 and abs(b['x'] - x) < 45 and abs(b['y'] - y) < 14 for b in A.values() if b is not a)
                    nota = d + abs(dy) * 2 - min(otros, 40) * 0.8 + (4 if x < 12 or x > 308 else 0) + (40 if entre else 0) + (25 if otros < 18 else 0)
                    if mejor is None or nota < mejor[0]: mejor = (nota, [x, y], 'der' if lado < 0 else 'izq')
        if not mejor: cambios.append(f"OJO {q['id']}: sin sitio"); continue
        if q['ir'] != mejor[1] or q.get('dir') != mejor[2]: cambios.append(f"{q['id']} {q['ir']},{q.get('dir')} -> {mejor[1]},{mejor[2]}"); q['ir'], q['dir'] = mejor[1], mejor[2]
    if cambios: json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1); print(i, '; '.join(cambios))
