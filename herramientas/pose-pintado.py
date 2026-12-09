#!/usr/bin/env python3
"""Hojas de PNJ con pose propia por pantalla, a partir de figuras de FLUX sobre magenta.
Entrada: <carpeta>/<clave>.png (quieto) y <carpeta>/<clave>/frente_habla.png; <clave> = <pnj>_<pantalla> (ver herramientas/poses.json).
La escala NO se normaliza por la altura de la figura (una figura sentada o encorvada sería estirada): se toma la de la lámina de
frente del mismo PNJ (<frentes>/<pnj>.png), que FLUX conserva al editar. Escribe arte-manual/rgba-src/pnj_<clave>.png (2 fotogramas).
Ojos cerrados para el parpadeo: CERRADO=<carpeta> (ver anima/pnj.py). Después: boca.py <clave>, anima/pnj.py <rev> <clave>, paleta-pintados.py.
Uso: python3 herramientas/pose-pintado.py <carpeta> <frentes> [clave ...]"""
import sys, os, json
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BASE = {'trol': 66, 'golem': 74, 'gargola': 30, 'rana': 26, 'dragona': 40, 'fulgencio': 14, 'brocal': 38, 'herrera': 38, 'portero': 38, 'cerrajero': 38, 'fantasma': 48, 'perro': 30, 'peon': 36, 'liche': 52, 'albur': 50, 'tanteo': 44}
POSES = json.load(open(os.path.join(raiz, 'herramientas', 'poses.json')))
origen, frentes = sys.argv[1], sys.argv[2]; ids = sys.argv[3:] or sorted(POSES)
def recorta(ruta):
    im = np.array(Image.open(ruta).convert('RGB')).astype(np.float32); r, g, b = im[..., 0], im[..., 1], im[..., 2]
    alfa = np.clip((110 - (np.minimum(r, b) - g)) / 60, 0, 1); im[..., 0] = np.where(alfa < 1, np.minimum(r, g + 40), r); im[..., 2] = np.where(alfa < 1, np.minimum(b, g + 40), b)
    return np.dstack([im, alfa * 255]).astype(np.uint8)
def caja(a): m = a[..., 3] > 127; ys = np.nonzero(m.any(1))[0]; xs = np.nonzero(m.any(0))[0]; return ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
dest = os.path.join(raiz, 'arte-manual', 'rgba-src')
CERR = os.environ.get('CERRADO'); DCERR = os.path.join(raiz, 'herramientas', 'anima', 'fuentes', 'pnj', 'cerrado')  # CERRADO=<carpeta con <clave>_full.png>; SOLO_CERRADO=1 no toca la hoja
for c in ids:
    pnj = POSES[c]['pnj']; a = recorta(os.path.join(origen, c + '.png')); hb = os.path.join(origen, c, 'frente_habla.png'); b = recorta(hb) if os.path.exists(hb) else a
    if b.shape != a.shape: b = a
    f0, f1, _, _ = caja(recorta(os.path.join(frentes, pnj + '.png')))
    Z = 1.5; fh0 = BASE.get(pnj, 48); k = fh0 * Z * K / (f1 - f0) * POSES[c].get('escala', 1)  # px reales por px de FLUX
    m = (a[..., 3] > 127) | (b[..., 3] > 127); ys = np.nonzero(m.any(1))[0]; xs = np.nonzero(m.any(0))[0]; y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    alto = max(1, round((y1 - y0) * k)); ancho = max(1, round((x1 - x0) * k))
    FW = int(np.ceil((ancho + 8) / (2 * K)) * 2 * K); FH = int(np.ceil(alto / K)) * K; hoja = Image.new('RGBA', (FW * 2, FH), (0, 0, 0, 0))
    for n, f in enumerate((a, b)): hoja.paste(Image.fromarray(f[y0:y1, x0:x1]).resize((ancho, alto), Image.LANCZOS), (n * FW + (FW - ancho) // 2, FH - alto))
    cz = os.path.join(CERR, c + '_full.png') if CERR else ''
    if cz and os.path.exists(cz):  # fotograma con ojos cerrados (edición FLUX de la misma figura), en la misma caja
        cf = recorta(cz); cf[..., 3] = a[..., 3]; fc = Image.new('RGBA', (FW, FH), (0, 0, 0, 0)); fc.paste(Image.fromarray(cf[y0:y1, x0:x1]).resize((ancho, alto), Image.LANCZOS), ((FW - ancho) // 2, FH - alto))
        os.makedirs(DCERR, exist_ok=True); fc.save(os.path.join(DCERR, 'pnj_' + c + '.png')); print('cerrado', c)
    if os.environ.get('SOLO_CERRADO'): continue
    alfa = hoja.split()[3].point(lambda v: 255 if v > 127 else 0); q = hoja.convert('RGB')
    Image.merge('RGBA', (*q.split(), alfa)).save(os.path.join(dest, 'pnj_' + c + '.png'))
    json.dump({'fw': FW // K, 'fh': FH // K, 'zoom': round(1 / Z, 4), 'anims': {'quieto': {'fila': 0, 'col': 0, 'n': 1}, 'hablar': {'fila': 0, 'col': 0, 'n': 2}}}, open(os.path.join(dest, 'pnj_' + c + '.json'), 'w'))
    print('pose', c, FW // K, 'x', FH // K)
