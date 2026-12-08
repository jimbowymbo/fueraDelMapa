#!/usr/bin/env python3
"""Hojas de revisión 2x2 a partir de las capturas de revista-zonas.ts: suelo pisable (verde), capas delanteras (borde magenta),
salidas (rojo, con la flecha que verá el jugador), objetos con sprite (amarillo), PNJ (cian), resto (blanco), punto «ir» y entradas.
Uso: python3 herramientas/hoja-zonas.py <dir capturas> <dir salida> [ids]"""
import sys, os, json, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
ent, sal = sys.argv[1], sys.argv[2]; os.makedirs(sal, exist_ok=True)
ids = sys.argv[3:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(ent + '/*.png'))
fnt = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
def flecha(p):
    if p.get('flecha'): return p['flecha']
    x, y, w, h = p['rect']
    if x <= 4 and w <= 90: return 'izq'
    if x + w >= 316 and w <= 90: return 'der'
    if y + h >= 196 and h <= 50: return 'abajo'
    return 'arriba'
FL = {'izq': '←', 'der': '→', 'arriba': '↑', 'abajo': '↓'}
def una(i):
    p = json.load(open(f'{raiz}/public/datos/pantallas/{i}.json')); im = Image.open(f'{ent}/{i}.png').convert('RGB')
    m = np.array(Image.open(f"{raiz}/arte-manual/{p['mascara']}.png").convert('L').resize((1280, 800))) > 0
    a = np.array(im).astype(float); a[m] = a[m] * 0.75 + np.array([0, 90, 0]) * 0.25
    borde = m & ~(np.array(Image.fromarray(m.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))) > 0)
    a[borde] = [0, 255, 0]; im = Image.fromarray(a.astype(np.uint8)); dr = ImageDraw.Draw(im)
    for c in p.get('capas', []):
        j = json.load(open(f'{raiz}/arte-manual/{c}.json')); cm = np.array(Image.open(f'{raiz}/arte-manual/{c}.png')) > 0
        e = cm ^ (np.array(Image.fromarray(cm.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))) > 0)
        ys, xs = np.nonzero(e); x0, y0 = j['x'] * K, j['y'] * K
        for yy, xx in zip(ys[::2], xs[::2]): dr.point((x0 + xx, y0 + yy), fill=(255, 0, 255))
        dr.text((x0 + 2, y0 + 2), c.split('_')[-1] + f" b{j['base']}", font=fnt, fill=(255, 0, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    A = {a['id'] for a in p.get('actores', [])}
    for q in p['puntos']:
        x, y, w, h = [v * K for v in q['rect']]
        col = (255, 40, 40) if q['cursor'] == 'salir' else (60, 220, 255) if q['id'] in A else (255, 220, 0) if q.get('sprite') else (255, 255, 255)
        dr.rectangle((x, y, x + w, y + h), outline=col, width=3)
        t = q['id'] + (' ' + FL[flecha(q)] if q['cursor'] == 'salir' else '') + (f" si:{q['si']}" if q.get('si') else '')
        dr.text((x + 4, y + 2), t, font=fnt, fill=col, stroke_width=2, stroke_fill=(0, 0, 0))
        ix, iy = q['ir'][0] * K, q['ir'][1] * K; dr.ellipse((ix - 6, iy - 6, ix + 6, iy + 6), fill=col, outline=(0, 0, 0)); dr.line((x + w / 2, y + h / 2, ix, iy), fill=col, width=1)
    for k, e in p.get('entradas', {}).items():
        ex, ey = e['x'] * K, e['y'] * K; dr.rectangle((ex - 7, ey - 7, ex + 7, ey + 7), fill=(255, 255, 255), outline=(0, 0, 0))
        dr.text((ex + 9, ey - 10), '«' + k, font=fnt, fill=(255, 255, 255), stroke_width=2, stroke_fill=(0, 0, 0))
    dr.text((10, 770), i, font=fnt, fill=(255, 255, 0), stroke_width=3, stroke_fill=(0, 0, 0))
    return im
for n in range(0, len(ids), 4):
    h = Image.new('RGB', (2560, 1600))
    for k, i in enumerate(ids[n:n + 4]): h.paste(una(i), ((k % 2) * 1280, (k // 2) * 800))
    h.resize((1600, 1000), Image.LANCZOS).save(f'{sal}/z{n // 4:02d}.png'); print(f'z{n // 4:02d}', ids[n:n + 4])
