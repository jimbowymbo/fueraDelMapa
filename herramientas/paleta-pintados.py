#!/usr/bin/env python3
"""Reduce todos los sprites pintados (arte-manual/rgba-src/*.png) a una paleta común de pocos colores y los deja en arte-manual/rgba/.
Así personajes, iconos y objetos caben en el bloque fijo de la paleta del juego. Uso: python3 herramientas/paleta-pintados.py [colores=64]"""
import sys, os, shutil
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = os.path.join(raiz, 'arte-manual', 'rgba-src'); dst = os.path.join(raiz, 'arte-manual', 'rgba')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 64; shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
ims = {f: np.array(Image.open(os.path.join(src, f)).convert('RGBA')) for f in sorted(os.listdir(src)) if f.endswith('.png')}
# el protagonista y los iconos pesan más: se ven en todas las pantallas
def piel(p):  # tonos de piel: tono 0-45°, saturación media, claros. Pesan más para que la piel no salga amarilla ni rosa (Jimbo, 9 dic)
    p = p.astype(float) / 255; mx, mn = p.max(1), p.min(1); s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    h = np.where(mx == p[:, 0], ((p[:, 1] - p[:, 2]) / np.maximum(mx - mn, 1e-6)) % 6, 9) * 60
    return (h <= 45) & (s > 0.15) & (s < 0.7) & (mx > 0.4)
def peso(f, p):
    w = np.full(len(p), 6 if f in ('elio.png', 'iconos.png') else 1); w[piel(p)] *= 3; return np.repeat(p, w, axis=0)
px = np.concatenate([peso(f, a[a[..., 3] > 127][:, :3]) for f, a in ims.items()])
lado = int(np.ceil(np.sqrt(len(px)))); mos = np.zeros((lado * lado, 3), np.uint8); mos[:len(px)] = px; mos[len(px):] = px[:lado * lado - len(px)]
pal = Image.fromarray(mos.reshape(lado, lado, 3)).quantize(N, method=Image.MEDIANCUT, dither=Image.NONE)
# colores que no pueden perderse aunque ocupen poco (p. ej. el rosa de las copias del Gremio): sustituyen a los más repetidos de la paleta
FORZADOS = [(244, 196, 212), (230, 150, 180), (186, 100, 132), (96, 4, 24), (140, 20, 40)]  # rosas de las copias; granate (casera, Vera)
cs = np.array(pal.getpalette()[:N * 3], float).reshape(N, 3)
for fz in FORZADOS:
    if np.sqrt(((cs - fz) ** 2).sum(1)).min() < 24: continue
    d = np.sqrt(((cs[:, None] - cs[None]) ** 2).sum(2)); np.fill_diagonal(d, 1e9); cs[d.min(1).argmin()] = fz
pal = Image.new('P', (1, 1)); pal.putpalette([int(v) for v in cs.flatten()] + [0] * (768 - N * 3))
for f, a in ims.items():
    q = np.array(Image.fromarray(a[..., :3]).quantize(palette=pal, dither=Image.NONE).convert('RGB')); out = np.dstack([q, np.where(a[..., 3] > 127, 255, 0).astype(np.uint8)])
    Image.fromarray(out).save(os.path.join(dst, f)); shutil.copy(os.path.join(src, f[:-4] + '.json'), os.path.join(dst, f[:-4] + '.json'))
print(len(ims), 'sprites a', N, 'colores')
