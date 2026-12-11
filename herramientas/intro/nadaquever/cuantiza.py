"""Como pintados.py, pero la paleta de 159 colores se afina con k-means (25 vueltas): el median cut
de pintados.py volvía marrones los tejados rojos del molino y la taberna.
Uso: cuantiza.py intro_6.png [6]  -> arte-manual/fondo_intro_6.png + .pal.json (el número de viñeta, 6 por defecto: Nadaquever)"""
import sys, os, json, numpy as np
from PIL import Image
V = sys.argv[2] if len(sys.argv) > 2 else '6'; N = 159; raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')
im = Image.open(sys.argv[1]).convert('RGB').resize((1280, 800), Image.LANCZOS); a = np.asarray(im, float)
px = a.reshape(-1, 3)[np.random.default_rng(1).choice(a.shape[0] * a.shape[1], 100000, replace=False)]
c = np.array(im.quantize(N, method=Image.MEDIANCUT, kmeans=5).getpalette()[:N * 3], float).reshape(N, 3)
for _ in range(25):
    l = ((px[:, None, :] - c[None]) ** 2).sum(2).argmin(1)
    for k in range(N):
        s = px[l == k]
        if len(s): c[k] = s.mean(0)
c = np.clip(c.round(), 0, 255).astype(np.uint8); p = Image.new('P', (1, 1)); p.putpalette(list(c.flatten()) + [0] * (768 - N * 3))
q = im.quantize(palette=p, dither=Image.FLOYDSTEINBERG)
Image.fromarray(np.array(q, np.uint8) + 1, 'L').save(f'{raiz}/arte-manual/fondo_intro_{V}.png')
json.dump(c.tolist(), open(f'{raiz}/arte-manual/fondo_intro_{V}.pal.json', 'w'))
