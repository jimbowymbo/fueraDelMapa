#!/usr/bin/env python3
"""Prepara los sprites pintados (arte-manual/rgba-src/*.png) y los deja en arte-manual/rgba/.
- Interfaz (iconos, cursores, botones, menú): una paleta común de pocos colores, porque van en el bloque fijo de la paleta del juego.
- Personajes y objetos de escena (elio, pnj_*, e_*): cada hoja con su PROPIA paleta de hasta 128 colores. El motor, al entrar en
  una pantalla, les aplica la luz de esa pantalla y reparte entre los personajes presentes el bloque dinámico de la paleta (Render.reparte).
  Antes todos compartían 64 colores y salían motas magenta, verdes y rosas sueltas (Jimbo, 10 dic).
Uso: python3 herramientas/paleta-pintados.py [colores_interfaz=48]"""
import sys, os, shutil
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = os.path.join(raiz, 'arte-manual', 'rgba-src'); dst = os.path.join(raiz, 'arte-manual', 'rgba')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 48; shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
UI = ('iconos', 'cursores', 'botones_ui', 'menu_ui')
es_ui = lambda f: f[:-4] in UI
ims = {f: np.array(Image.open(os.path.join(src, f)).convert('RGBA')) for f in sorted(os.listdir(src)) if f.endswith('.png')}

def guarda(f, rgb, a):
    Image.fromarray(np.dstack([rgb, np.where(a[..., 3] > 127, 255, 0).astype(np.uint8)])).save(os.path.join(dst, f))
    shutil.copy(os.path.join(src, f[:-4] + '.json'), os.path.join(dst, f[:-4] + '.json'))

# --- interfaz: paleta común. k-medias en OKLab sobre los colores distintos, pesados por la raíz de lo que ocupan:
# así un verde o un rojo que ocupa poco (llave, frasco de tinta roja) no se pierde en un gris (el corte por mediana los perdía).
def oklab(c):
    c = c / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    l = np.cbrt(c @ np.array([[0.4122214708, 0.2119034982, 0.0883024619], [0.5363325363, 0.6806995451, 0.2817188376], [0.0514459929, 0.1073969566, 0.6299787005]]))
    return l @ np.array([[0.2104542553, 1.9779984951, 0.0259040371], [0.793617785, -2.428592205, 0.7827717662], [-0.0040720468, 0.4505937099, -0.808675766]])
px = np.concatenate([np.repeat(a[a[..., 3] > 127][:, :3], 3 if f == 'iconos.png' else 1, axis=0) for f, a in ims.items() if es_ui(f)])
col, cnt = np.unique(px, axis=0, return_counts=True); P = oklab(col.astype(float)); W = np.sqrt(cnt)
C = [P[W.argmax()]]; dm = ((P - C[0]) ** 2).sum(1)
while len(C) < N: j = (dm * np.sqrt(W)).argmax(); C.append(P[j]); dm = np.minimum(dm, ((P - P[j]) ** 2).sum(1))
C = np.array(C)
for _ in range(20):
    asig = np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1)
    for k in range(N):
        m = asig == k
        if m.any(): C[k] = (P[m] * W[m, None]).sum(0) / W[m].sum()
asig = np.argmin(((P[:, None] - C[None]) ** 2).sum(2), 1)
cs = np.array([(col[asig == k] * cnt[asig == k, None]).sum(0) / max(1, cnt[asig == k].sum()) for k in range(N)])  # media en sRGB del grupo
pal = Image.new('P', (1, 1)); pal.putpalette([int(round(v)) for v in cs.flatten()] + [0] * (768 - N * 3))
for f, a in ims.items():
    if not es_ui(f): continue
    op = a[..., 3] > 127; q = a[..., :3].copy(); c2, inv = np.unique(q[op], axis=0, return_inverse=True)
    near = np.argmin(((oklab(c2.astype(float))[:, None] - oklab(cs)[None]) ** 2).sum(2), 1); q[op] = np.round(cs[near[inv.ravel()]]).astype(np.uint8)
    guarda(f, q, a)

# --- personajes y objetos: paleta propia de cada hoja (hasta LOCAL colores, sin tramado). En pantalla solo hay 40 para todos
# los presentes, así que 128 bastan y las hojas pesan menos que con 255.
LOCAL = 128
for f, a in ims.items():
    if es_ui(f): continue
    op = a[..., 3] > 127; rgb = a[..., :3].copy()
    if not op.any(): guarda(f, rgb, a); continue
    if len(np.unique(rgb[op], axis=0)) > LOCAL:
        rgb[~op] = rgb[op][0]  # lo transparente no debe gastar colores de la paleta
        rgb = np.array(Image.fromarray(rgb).quantize(LOCAL, method=Image.MEDIANCUT, dither=Image.NONE, kmeans=3).convert('RGB'))
    guarda(f, rgb, a)
print(len(ims), 'sprites:', sum(es_ui(f) for f in ims), 'de interfaz a', N, 'colores; el resto con paleta propia de hasta 128')
