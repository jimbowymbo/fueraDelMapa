#!/usr/bin/env python3
"""Caja (lógica) de una zona lisa de un fondo, por relleno desde una semilla: para saber dónde cabe un rótulo o un dibujo.
Uso: python3 herramientas/hueco.py <captura 1280x800> x y [tolerancia]   (x, y lógicos)"""
import sys
import numpy as np
from PIL import Image
from collections import deque
def hueco(ruta, x, y, tol=28):
    a = np.array(Image.open(ruta).convert('RGB')).astype(int); H, W = a.shape[:2]; sx, sy = int(x * 4), int(y * 4)
    ref = a[sy, sx]; vis = np.zeros((H, W), bool); q = deque([(sx, sy)]); vis[sy, sx] = True
    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < W and 0 <= ny < H and not vis[ny, nx] and np.abs(a[ny, nx] - ref).sum() < tol * 3: vis[ny, nx] = True; q.append((nx, ny))
    ys, xs = np.nonzero(vis)
    # recorte robusto: percentiles para ignorar fugas finas
    return [round(np.percentile(xs, 3) / 4, 1), round(np.percentile(ys, 3) / 4, 1), round(np.percentile(xs, 97) / 4, 1), round(np.percentile(ys, 97) / 4, 1)], vis.sum() / 16
if __name__ == '__main__':
    print(hueco(sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 28))
