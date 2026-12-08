#!/usr/bin/env python3
"""Pone cada entrada «B» de la pantalla A junto a la salida de A que lleva a B (en su punto «ir»), mirando hacia dentro.
Uso: python3 herramientas/cuadra-entradas.py [--excluye a:b ...] [pantallas]"""
import json, glob, os, sys
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
args = sys.argv[1:]; excl = {a for a in args if ':' in a}; ids = [a for a in args if ':' not in a and not a.startswith('--')]
def destinos(cmds):
    for c in cmds or []:
        if 'ir' in c: yield c['ir']
        if 'si' in c: yield from destinos(c.get('entonces')); yield from destinos(c.get('sino'))
def flecha(q):
    if q.get('flecha'): return q['flecha']
    x, y, w, h = q['rect']
    if x <= 4 and w <= 90: return 'izq'
    if x + w >= 316 and w <= 90: return 'der'
    if y + h >= 196 and h <= 50: return 'abajo'
    return 'arriba'
CONTRA = {'izq': 'der', 'der': 'izq', 'arriba': 'abajo', 'abajo': 'arriba'}
for f in sorted(glob.glob(raiz + '/public/datos/pantallas/*.json')):
    a = os.path.basename(f)[:-5]
    if ids and a not in ids: continue
    p = json.load(open(f)); cam = []
    for b, e in p['entradas'].items():
        if f'{a}:{b}' in excl: continue
        qs = [q for q in p['puntos'] if b in set(destinos(q.get('usar'))) | set(destinos(q.get('mirar')))]
        if not qs: continue
        q = min(qs, key=lambda q: abs(q['ir'][0] - e['x']) + abs(q['ir'][1] - e['y']))
        if abs(q['ir'][0] - e['x']) + abs(q['ir'][1] - e['y']) <= 12: continue
        n = {'x': q['ir'][0], 'y': q['ir'][1], 'dir': CONTRA[flecha(q)] if q['cursor'] == 'salir' else e.get('dir', 'abajo')}
        cam.append(f"{b} ({e['x']},{e['y']})->({n['x']},{n['y']}) {n['dir']}"); p['entradas'][b] = n
    if cam: json.dump(p, open(f, 'w'), ensure_ascii=False, indent=1); print(a, '; '.join(cam))
