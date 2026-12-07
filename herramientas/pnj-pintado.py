#!/usr/bin/env python3
"""Hojas de PNJ a partir de figuras pintadas sobre magenta: <carpeta>/<id>.png (quieto) y, si existe, <carpeta>/<id>/frente_habla.png.
Escribe arte-manual/rgba/pnj_<id>.png (dos fotogramas: quieto y hablando) y su .json. La altura sale del arte que sustituye.
Uso: python3 herramientas/pnj-pintado.py <carpeta> [id ...]"""
import sys, os, json
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
origen = sys.argv[1]; man = json.load(open(os.path.join(raiz, 'public', 'arte', 'manifiesto.json')))
# alto lógico de cada criatura junto a un adulto de 48; el resto son personas
BASE = {'trol': 66, 'golem': 74, 'gargola': 30, 'rana': 26, 'dragona': 40, 'fulgencio': 14, 'brocal': 38, 'herrera': 38, 'portero': 38, 'cerrajero': 38, 'fantasma': 48, 'perro': 30, 'peon': 36, 'liche': 52, 'albur': 50, 'tanteo': 44}
ids = sys.argv[2:] or sorted(f[:-4] for f in os.listdir(origen) if f.endswith('.png') )
def recorta(ruta):
    im = np.array(Image.open(ruta).convert('RGB')).astype(np.float32); r, g, b = im[..., 0], im[..., 1], im[..., 2]
    alfa = np.clip((110 - (np.minimum(r, b) - g)) / 60, 0, 1); im[..., 0] = np.where(alfa < 1, np.minimum(r, g + 40), r); im[..., 2] = np.where(alfa < 1, np.minimum(b, g + 40), b)
    return np.dstack([im, alfa * 255]).astype(np.uint8)
dest = os.path.join(raiz, 'arte-manual', 'rgba-src'); os.makedirs(dest, exist_ok=True)
for i in ids:
    a = recorta(os.path.join(origen, i + '.png')); hb = os.path.join(origen, i, 'frente_habla.png'); b = recorta(hb) if os.path.exists(hb) else a
    if b.shape != a.shape: b = a
    m = (a[..., 3] > 127) | (b[..., 3] > 127); ys = np.nonzero(m.any(1))[0]; xs = np.nonzero(m.any(0))[0]; y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    Z = 1.5; fh0 = BASE.get(i, 48); fh = int(fh0 * Z); alto = fh * K; k = alto / (y1 - y0); ancho = max(1, round((x1 - x0) * k))  # se dibuja a 1,5x y el motor lo reduce (zoom); ancho = max(1, round((x1 - x0) * k))
    FW = int(np.ceil((ancho + 8) / (2 * K)) * 2 * K); FH = fh * K; hoja = Image.new('RGBA', (FW * 2, FH), (0, 0, 0, 0))
    for n, f in enumerate((a, b)): hoja.paste(Image.fromarray(f[y0:y1, x0:x1]).resize((ancho, alto), Image.LANCZOS), (n * FW + (FW - ancho) // 2, FH - alto))
    alfa = hoja.split()[3].point(lambda v: 255 if v > 127 else 0); q = hoja.convert('RGB')
    Image.merge('RGBA', (*q.split(), alfa)).save(os.path.join(dest, 'pnj_' + i + '.png'))
    json.dump({'fw': FW // K, 'fh': FH // K, 'zoom': round(1 / Z, 4), 'anims': {'quieto': {'fila': 0, 'col': 0, 'n': 1}, 'hablar': {'fila': 0, 'col': 0, 'n': 2}}}, open(os.path.join(dest, 'pnj_' + i + '.json'), 'w'))
    print('pnj', i, FW // K, 'x', FH // K)
