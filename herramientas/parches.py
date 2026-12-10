#!/usr/bin/env python3
"""Objetos pintados en el fondo que se pueden coger: al cogerlos se tapa su sitio con un parche sacado de una versión
del fondo sin el objeto (flux/sin_objetos/<pantalla>.png), reducido a la paleta de la pantalla. El parche es un decorado
con «si» = lo contrario de la condición del punto. Uso: python3 herramientas/parches.py <carpeta sin_objetos> [pantalla:punto ...]"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
origen = sys.argv[1]
# taller:tintero (con pluma y cristal oscurecido) y taller:mapas (sin la zona del tintero) se hicieron a mano el 10 dic: no regenerarlos aquí
PEDIDO = sys.argv[2:] or ['desvan:caja', 'taberna:atizador', 'taberna:vinagre', 'taberna:pan', 'examenes:tiza', 'laboratorio:frasco', 'registro:tinta_oficial']
def contrario(c): return '&'.join(t[1:] if t.startswith('!') else '!' + t for t in c.split('&')) if '&' not in c else None
for pq in PEDIDO:
    a, q = pq.split(':'); f = f'{raiz}/public/datos/pantallas/{a}.json'; p = json.load(open(f)); pt = next(x for x in p['puntos'] if x['id'] == q)
    fo = p['fondo']; idx = np.array(Image.open(f'{raiz}/arte-manual/{fo}.png')); pal = np.array(json.load(open(f'{raiz}/arte-manual/{fo}.pal.json')), float)
    sin = np.array(Image.open(f'{origen}/{a}.png').convert('RGB').resize((1280, 800))).astype(float)
    x, y, w, h = pt['rect']; m = 6; x0, y0, x1, y1 = max(0, (x - m) * K), max(0, (y - m) * K), min(1280, (x + w + m) * K), min(800, (y + h + m) * K)
    orig = pal[np.clip(idx[y0:y1, x0:x1].astype(int) - 1, 0, 158)]; nuevo = sin[y0:y1, x0:x1]
    dif = np.abs(orig - nuevo).sum(2) > 60
    dif = np.array(Image.fromarray((dif * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(3))) > 0
    # parche macizo: cerrar huecos y rellenar agujeros, o quedan restos sueltos del objeto (Jimbo, 10 dic: caja del desván)
    from scipy import ndimage
    dif = ndimage.binary_fill_holes(ndimage.binary_closing(dif, np.ones((15, 15)), border_value=0)); dif = ndimage.binary_dilation(dif, np.ones((5, 5)))
    q_idx = ((nuevo[:, :, None, :] - pal[None, None, :, :]) ** 2).sum(3).argmin(2) + 1
    out = np.where(dif, q_idx, 0).astype(np.uint8)
    nombre = f'capa_{a}_sin_{q}'
    Image.fromarray(out, 'L').save(f'{raiz}/arte-manual/{nombre}.png'); json.dump({'x': x0 / K, 'y': y0 / K, 'base': 0}, open(f'{raiz}/arte-manual/{nombre}.json', 'w'))
    si = contrario(pt.get('si', ''))
    if not si: print('OJO sin condición simple', pq); continue
    p['decorado'] = [d for d in p.get('decorado', []) if d['arte'] != nombre] + [{'arte': nombre, 'x': x0 / K, 'y': y0 / K, 'si': si, 'base': 0}]
    json.dump(p, open(f, 'w'), ensure_ascii=False, indent=1); print(pq, 'parche', int(dif.sum()), 'px, si', si)
    # las capas delanteras son recortes del fondo con el objeto dentro: se vacían ahí para que no lo vuelvan a pintar encima del parche
    for c in p.get('capas', []):
        j = json.load(open(f'{raiz}/arte-manual/{c}.json')); cp = np.array(Image.open(f'{raiz}/arte-manual/{c}.png'))
        cx, cy = int(j['x'] * K), int(j['y'] * K); H, W = cp.shape
        X0, Y0, X1, Y1 = max(cx, x0), max(cy, y0), min(cx + W, x1), min(cy + H, y1)
        if X1 <= X0 or Y1 <= Y0: continue
        sub = out[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0] > 0; reg = cp[Y0 - cy:Y1 - cy, X0 - cx:X1 - cx]; n = int((sub & (reg > 0)).sum())
        if n: reg[sub] = 0; Image.fromarray(cp, 'L').save(f'{raiz}/arte-manual/{c}.png'); print('   vaciada', c, n, 'px')
