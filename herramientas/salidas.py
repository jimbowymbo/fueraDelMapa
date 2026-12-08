#!/usr/bin/env python3
"""Coherencia de salidas y entradas: para cada pantalla A y cada destino B al que se va desde A,
¿la entrada de B que corresponde a A existe y queda cerca de la salida de B que vuelve a A? Y en A, ¿la entrada «B» está junto a la salida hacia B?
Uso: python3 herramientas/salidas.py"""
import json, glob, os
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
P = {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(raiz + '/public/datos/pantallas/*.json')}
def destinos(cmds):
    for c in cmds or []:
        if 'ir' in c: yield c['ir']
        if 'si' in c: yield from destinos(c.get('entonces')); yield from destinos(c.get('sino'))
for a, p in sorted(P.items()):
    salidas = {}
    for q in p['puntos']:
        for b in set(destinos(q.get('usar')) ) | set(destinos(q.get('mirar'))) | {x for v in (q.get('con') or {}).values() for x in destinos(v)}:
            salidas.setdefault(b, []).append(q)
    for b, qs in salidas.items():
        if b not in P: continue
        e = P[b]['entradas'].get(a)
        if not e: print(f'{a} -> {b}: {b} no tiene entrada desde {a}'); continue
    for b, e in p['entradas'].items():
        if b not in P: continue
        qs = salidas.get(b)
        if not qs: print(f'{a}: entra desde {b} pero no hay salida hacia {b}'); continue
        q = min(qs, key=lambda q: abs(q['ir'][0] - e['x']) + abs(q['ir'][1] - e['y']))
        dist = abs(q['ir'][0] - e['x']) + abs(q['ir'][1] - e['y'])
        if dist > 30: print(f"{a}: entrada «{b}» en ({e['x']},{e['y']}) lejos de la salida {q['id']} ir {q['ir']} (d {dist})")
