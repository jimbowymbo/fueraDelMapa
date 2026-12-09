#!/usr/bin/env python3
"""Fotograma de hablar = fotograma quieto con solo la boca del dibujo «hablando».
Las dos poses de cada PNJ salen de imágenes distintas de FLUX: cambian luz, color y postura, y al alternarlas el personaje
parpadea de tono. Aquí se alinea la cabeza del fotograma 2 con la del 1, se toma solo una caja alrededor de la boca,
se iguala su color con el del fotograma quieto y se pega con borde suave sobre el quieto.
Uso: python3 herramientas/boca.py [id ...]   (sin ids: todos los arte-manual/rgba-src/pnj_*.png de dos fotogramas)"""
import sys, os
import numpy as np
from PIL import Image
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = os.path.join(raiz, 'arte-manual', 'rgba-src')
ids = sys.argv[1:] or sorted(f[4:-4] for f in os.listdir(src) if f.startswith('pnj_') and f.endswith('.png'))
for i in ids:
    ruta = os.path.join(src, f'pnj_{i}.png'); hoja = np.array(Image.open(ruta).convert('RGBA')).astype(np.float32)
    H, W2 = hoja.shape[:2]; W = W2 // 2; a, b = hoja[:, :W].copy(), hoja[:, W:2 * W].copy()
    m = a[..., 3] > 127
    if not m.any(): continue
    ys = np.nonzero(m.any(1))[0]; y0 = ys[0]; alto = ys[-1] - y0
    # cabeza: el 22 % superior de la figura; se busca el desplazamiento que mejor la superpone
    cab = slice(y0, y0 + max(8, int(alto * 0.22))); ga = a[cab, :, :3].mean(2); best = (1e18, 0, 0)
    for dy in range(-10, 11):
        for dx in range(-10, 11):
            gb = np.roll(np.roll(b, dy, 0), dx, 1)[cab, :, :3].mean(2); e = np.abs(ga - gb)[m[cab]].mean()
            if e < best[0]: best = (e, dy, dx)
    _, dy, dx = best; b = np.roll(np.roll(b, dy, 0), dx, 1)
    # boca: donde más cambia dentro de la mitad inferior de la cabeza
    c0, c1 = y0 + int(alto * 0.06), y0 + int(alto * float(os.environ.get("BOCA_HASTA", "0.2"))); d = np.abs(a[c0:c1, :, :3] - b[c0:c1, :, :3]).mean(2) * m[c0:c1]
    if d.max() < 20: continue
    yy, xx = np.nonzero(d > d.max() * 0.5); cy, cx = int(np.median(yy)) + c0, int(np.median(xx))
    ry, rx = max(4, int(alto * 0.035)), max(5, int(alto * 0.05))
    Y, X = np.mgrid[0:H, 0:W]; peso = np.clip(1.6 - np.sqrt(((Y - cy) / ry) ** 2 + ((X - cx) / rx) ** 2), 0, 1)[..., None] * m[..., None]
    # igualar color: media y desviación de la zona en el fotograma quieto
    z = peso[..., 0] > 0.05
    if z.sum() < 10: continue
    for k in range(3):
        sa, sb = a[..., k][z], b[..., k][z]; b[..., k] = (b[..., k] - sb.mean()) / (sb.std() + 1e-3) * sa.std() + sa.mean()
    out = a.copy(); out[..., :3] = a[..., :3] * (1 - peso) + np.clip(b[..., :3], 0, 255) * peso
    hoja[:, W:2 * W] = out
    Image.fromarray(hoja.clip(0, 255).astype(np.uint8), 'RGBA').save(ruta)
    print(i, f'cabeza movida {dx},{dy}; boca en {cx},{cy}')
