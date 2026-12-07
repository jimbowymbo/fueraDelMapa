#!/usr/bin/env python3
"""Reduce todos los sprites pintados (arte-manual/rgba-src/*.png) a una paleta común de pocos colores y los deja en arte-manual/rgba/.
Así personajes, iconos y objetos caben en el bloque fijo de la paleta del juego. Uso: python3 herramientas/paleta-pintados.py [colores=56]"""
import sys, os, shutil
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = os.path.join(raiz, 'arte-manual', 'rgba-src'); dst = os.path.join(raiz, 'arte-manual', 'rgba')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 56; shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
ims = {f: np.array(Image.open(os.path.join(src, f)).convert('RGBA')) for f in sorted(os.listdir(src)) if f.endswith('.png')}
# el protagonista y los iconos pesan más: se ven en todas las pantallas
px = np.concatenate([np.repeat(a[a[..., 3] > 127][:, :3], 6 if f in ('elio.png', 'iconos.png') else 1, axis=0) for f, a in ims.items()])
lado = int(np.ceil(np.sqrt(len(px)))); mos = np.zeros((lado * lado, 3), np.uint8); mos[:len(px)] = px; mos[len(px):] = px[:lado * lado - len(px)]
pal = Image.fromarray(mos.reshape(lado, lado, 3)).quantize(N, method=Image.MEDIANCUT, dither=Image.NONE)
for f, a in ims.items():
    q = np.array(Image.fromarray(a[..., :3]).quantize(palette=pal, dither=Image.NONE).convert('RGB')); out = np.dstack([q, np.where(a[..., 3] > 127, 255, 0).astype(np.uint8)])
    Image.fromarray(out).save(os.path.join(dst, f)); shutil.copy(os.path.join(src, f[:-4] + '.json'), os.path.join(dst, f[:-4] + '.json'))
print(len(ims), 'sprites a', N, 'colores')
