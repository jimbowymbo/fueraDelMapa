#!/usr/bin/env python3
"""Hojas de control del suelo pisable: cada pantalla con el pisable en rojo y Elio (a su escala) de pie
en el borde de arriba y en los bordes de los lados, para ver si flota o se mete en el decorado.
Uso: python3 herramientas/hoja-suelo.py <carpeta_salida> [ids...]"""
import sys, os, json, glob
from PIL import Image, ImageDraw, ImageFont
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
sal = sys.argv[1]; os.makedirs(sal, exist_ok=True)
man = json.load(open(os.path.join(raiz, 'arte-manual/rgba/elio.json'))); hoja = Image.open(os.path.join(raiz, 'arte-manual/rgba/elio.png'))
qa = man['anims']['quieto_abajo']; fw, fh = man['fw'] * K, man['fh'] * K
fig = hoja.crop((qa['col'] * fw, qa['fila'] * fh, (qa['col'] + 1) * fw, (qa['fila'] + 1) * fh)); bb = fig.getbbox(); pie = bb[3]
ids = sys.argv[2:] or sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(raiz, 'public/datos/pantallas/*.json')))
def fondo(p):
    f = Image.open(os.path.join(raiz, 'arte-manual', p['fondo'] + '.png'))
    if f.mode == 'L':  # índices: aplicar la paleta de la pantalla si la hay
        pal = os.path.join(raiz, 'arte-manual', p['fondo'] + '.pal.json')
        if os.path.exists(pal):
            q = Image.new('P', f.size); q.putdata(list(f.get_flattened_data() if hasattr(f, "get_flattened_data") else f.getdata())); q.putpalette(sum(json.load(open(pal)), [])); f = q
    return f.convert('RGB')
vistas = []
for i in ids:
    p = json.load(open(os.path.join(raiz, 'public/datos/pantallas', i + '.json')))
    if 'mascara' not in p: continue
    f = fondo(p); m = Image.open(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png')).convert('L').resize((320, 200), Image.NEAREST)
    ml = m.load(); e = p['escala']
    esc = lambda y: (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(e, y)  # con «tramos», por tramos rectos
    roja = Image.new('RGB', f.size, (255, 0, 0)); mm = m.resize(f.size, Image.NEAREST).point(lambda v: 110 if v > 0 else 0)
    o = Image.composite(roja, f, mm); d = ImageDraw.Draw(o)
    pts = []
    for x in range(8, 320, 32):  # borde de arriba
        ys = [y for y in range(200) if ml[x, y] > 0]
        if ys: pts.append((x, ys[0]))
    for y in range(0, 200, 4):  # bordes de los lados, una vez por banda de 20
        xs = [x for x in range(320) if ml[x, y] > 0]
        if xs and y % 32 == 0: pts += [(xs[0], y), (xs[-1], y)]
    for x, y in sorted(set(pts), key=lambda t: t[1]):
        h = man['fh'] * man['zoom'] * esc(y) * K; s = h / fh
        g = fig.resize((max(1, int(fw * s)), max(1, int(fh * s))))
        o.paste(g, (int(x * K - g.width / 2), int(y * K - pie * s)), g)
        d.text((x * K - 10, y * K + 2), f'{x},{y}', fill=(255, 255, 0))
    d.rectangle([0, 0, 300, 30], fill=(0, 0, 0)); d.text((6, 6), i, fill=(255, 255, 255), font=ImageFont.load_default(size=22))
    vistas.append(o.resize((640, 400)))
for n in range(0, len(vistas), 4):
    h = Image.new('RGB', (1280, 800))
    for k, v in enumerate(vistas[n:n + 4]): h.paste(v, ((k % 2) * 640, (k // 2) * 400))
    h.save(os.path.join(sal, f's{n // 4:02d}.png'))
print(len(vistas), 'pantallas')
