#!/usr/bin/env python3
"""Cursores, icono de la bolsa y barrera del mojón pintados (sobre magenta) -> hojas RGBA en arte-manual/rgba-src/.
Uso: python3 herramientas/ui-pintada.py <carpeta objetos2>"""
import sys, os, json, importlib.util
from PIL import Image, ImageOps
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; O = sys.argv[1]; dest = os.path.join(raiz, 'arte-manual', 'rgba-src')
spec = importlib.util.spec_from_file_location('op', os.path.join(raiz, 'herramientas', 'objetos-pintados.py'))
# reutiliza recorta() y encaja() sin ejecutar el resto del script
src = open(os.path.join(raiz, 'herramientas', 'objetos-pintados.py')).read(); ns = {}
exec(src[src.index('def recorta'):src.index('objetos = ')], {'np': __import__('numpy'), 'Image': Image, 'os': os, 'json': json}, ns); recorta, encaja = ns['recorta'], ns['encaja']
# cursores: celda de 16x16 lógicos; «punta» = punto activo dentro de la celda (lógicos)
CEL = {'andar': 'cursor_andar', 'mirar': 'cursor_mirar', 'coger': 'cursor_usar', 'hablar': 'cursor_hablar', 'usar': 'cursor_usar', 'salir': 'cursor_salir', 'bolsa': 'bolsa_icono'}
C = 16 * K; hoja = Image.new('RGBA', (C * len(CEL), C)); punta = {}
for n, (k, f) in enumerate(CEL.items()):
    im = encaja(recorta(os.path.join(O, f + '.png')), C - (4 if k == 'bolsa' else 12), C - (4 if k == 'bolsa' else 12))
    x, y = n * C + (C - im.width) // 2, (C - im.height) // 2; hoja.paste(im, (x, y), im)
    ox, oy = (x - n * C) / K, y / K; w, h = im.width / K, im.height / K
    punta[k] = {'mirar': (ox + w * .36, oy + h * .36), 'coger': (ox + w * .45, oy + 1), 'usar': (ox + w * .45, oy + 1), 'salir': (ox + w - 1, oy + h * .5)}.get(k, (8, 8))
    punta[k] = [round(v) for v in punta[k]]
indice = {k: n for n, k in enumerate(CEL)}
# flechas de salida en las cuatro direcciones (la pintada apunta a la derecha), para que apunten hacia donde va el camino
s0 = hoja.crop((indice['salir'] * C, 0, indice['salir'] * C + C, C)); px, py = punta['salir']
extra = {'salir_izq': (ImageOps.mirror(s0), [15 - px, py]), 'salir_arriba': (s0.rotate(90), [py, 15 - px]), 'salir_abajo': (s0.rotate(-90), [15 - py, px])}
h2 = Image.new('RGBA', (hoja.width + C * len(extra), C)); h2.paste(hoja, (0, 0))
for k, (im, pt) in extra.items(): indice[k] = len(indice); h2.paste(im, (indice[k] * C, 0)); punta[k] = pt
hoja = h2
hoja.save(os.path.join(dest, 'cursores.png')); json.dump({'fw': 16, 'fh': 16, 'indice': indice, 'punta': punta}, open(os.path.join(dest, 'cursores.json'), 'w'))
# barrera del mojón: la bisagra va sobre el poste del fondo (x 149, suelo y 137); el poste mide ~36 lógicos
POSTE_X, SUELO, POSTE_H, LARGO = 149, 137, 36, 146
c = recorta(os.path.join(O, 'barrera_cerrada.png')); c = ImageOps.mirror(c)  # bisagra a la derecha
import numpy as np
a = np.array(c)[..., 3] > 128; filas = a.sum(1); cols = a.sum(0); alto_poste = c.height  # el poste ocupa todo el alto de la imagen
s = POSTE_H * K / alto_poste; anchop = c.width - int(np.nonzero(cols > 0.7 * c.height)[0].min())  # el poste: las columnas casi llenas, a la derecha
poste = c.crop((c.width - anchop, 0, c.width, c.height)); pertiga = c.crop((0, 0, c.width - anchop, c.height))
poste = poste.resize((max(1, round(poste.width * s)), POSTE_H * K), Image.LANCZOS); pertiga = pertiga.resize(((LARGO - 4) * K - poste.width // 2, POSTE_H * K), Image.LANCZOS)
cer = Image.new('RGBA', ((pertiga.width + poste.width + 3) // 4 * 4, POSTE_H * K)); cer.paste(pertiga, (0, 0), pertiga); cer.paste(poste, (pertiga.width, 0), poste)
cer.save(os.path.join(dest, 'e_barrera_cerrada.png')); json.dump({}, open(os.path.join(dest, 'e_barrera_cerrada.json'), 'w'))
ab = recorta(os.path.join(O, 'barrera_abierta.png')); ab = ab.resize((max(4, round(ab.width * s)) // 4 * 4 or 4, round(ab.height * s) // 4 * 4), Image.LANCZOS)
ab.save(os.path.join(dest, 'e_barrera_abierta.png')); json.dump({}, open(os.path.join(dest, 'e_barrera_abierta.json'), 'w'))
p = json.load(open(os.path.join(raiz, 'public', 'datos', 'pantallas', 'mojon.json')))
for d in p['decorado']:
    if d['arte'] == 'e_barrera_cerrada': d['x'], d['y'] = POSTE_X + poste.width // (2 * K) - cer.width // K, SUELO - cer.height // K
    if d['arte'] == 'e_barrera_abierta': d['x'], d['y'] = POSTE_X - ab.width // (2 * K), SUELO - ab.height // K
    d['base'] = SUELO
json.dump(p, open(os.path.join(raiz, 'public', 'datos', 'pantallas', 'mojon.json'), 'w'), ensure_ascii=False, indent=1)
print('cursores', len(CEL), '· barrera', cer.size, ab.size, '· poste', poste.size)
