#!/usr/bin/env python3
"""Rótulos y dibujos pintados encima de los fondos (carteles, tablones...), con letra a mano (Kalam, OFL).
Los fondos originales se guardan una vez en arte-manual/limpios/ y siempre se pinta desde ahí, así que se puede repetir.
Datos: herramientas/rotulos.json = {pantalla: [{"caja": [x0,y0,x1,y1], "lineas": [...], "tinta": "oscura"|"clara", "giro": grados, "tachar": [i...]}
                                              | {"caja": [...], "imagen": ruta png sobre magenta}
                                              | {"caja": [...], "parche": ruta RGBA 1280x800 relativa al repo}]}   (cajas en lógicos 320x200)
Uso: python3 herramientas/rotulos.py [pantallas]"""
import sys, os, json, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
R = json.load(open(os.path.join(raiz, 'herramientas', 'rotulos.json'))); ids = sys.argv[1:] or list(R)
FUENTE = os.path.join(raiz, 'herramientas', 'fuentes', 'Kalam-Bold.ttf')
TINTA = {'oscura': (52, 34, 22), 'clara': (238, 226, 196)}
src = open(os.path.join(raiz, 'herramientas', 'objetos-pintados.py')).read(); ns = {}
exec(src[src.index('def recorta'):src.index('_objs = ')], {'np': np, 'Image': Image, 'os': os, 'json': json}, ns); recorta = ns['recorta']
def texto(c):
    x0, y0, x1, y1 = [v * K for v in c['caja']]; W, H = int(x1 - x0), int(y1 - y0); L = c['lineas']
    for t in range(80, 6, -1):
        f = ImageFont.truetype(FUENTE, t); hs = [f.getbbox(l or 'M') for l in L]; alto = sum(b[3] - b[1] for b in hs) + t * 0.15 * (len(L) - 1)
        if max(f.getlength(l) for l in L) <= W * 0.9 and alto <= H * 0.86: break
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im); y = (H - alto) / 2
    for i, (l, b) in enumerate(zip(L, hs)):
        w = f.getlength(l); x = (W - w) / 2; d.text((x, y - b[1]), l, font=f, fill=TINTA[c.get('tinta', 'oscura')] + (255,))
        if i in c.get('tachar', []): d.line((x - 2, y + (b[3] - b[1]) * 0.55, x + w + 2, y + (b[3] - b[1]) * 0.45), fill=TINTA[c.get("tinta", "oscura")] + (255,), width=max(3, t // 7))
        y += b[3] - b[1] + t * 0.15
    if c.get('giro'): im = im.rotate(c['giro'], resample=Image.BICUBIC, expand=False)
    return im, (int(x0), int(y0))
def pinta(i, idioma):
    p = json.load(open(os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json'))); fo = p['fondo']; suf = '' if idioma == 'es' else '_' + idioma
    lim = os.path.join(raiz, 'arte-manual', 'limpios'); os.makedirs(lim, exist_ok=True)
    if not os.path.exists(os.path.join(lim, fo + '.png')): shutil.copy(os.path.join(raiz, 'arte-manual', fo + '.png'), lim)
    # el limpio guarda su propia paleta (la del fondo puede rehacerse cuando hay parches con colores nuevos)
    if not os.path.exists(os.path.join(lim, fo + '.pal.json')): shutil.copy(os.path.join(raiz, 'arte-manual', fo + '.pal.json'), lim)
    idx = np.array(Image.open(os.path.join(lim, fo + '.png'))); pal = np.array(json.load(open(os.path.join(lim, fo + '.pal.json'))), float)
    # el índice i del png es el color pal[i-1] (índices 1..159)
    rgb = np.zeros(idx.shape + (3,)); ok = idx > 0; rgb[ok] = pal[idx[ok] - 1]
    for c in R[i]:
        if 'parche' in c:
            # parche RGBA del tamaño del fondo (dibujos de FLUX ya encajados en hojas, marcos, libros...)
            ob = Image.open(os.path.join(raiz, c['parche'])).convert('RGBA'); pos = (0, 0)
        elif 'imagen' in c:
            x0, y0, x1, y1 = [v * K for v in c['caja']]; ob = recorta(c['imagen']); k = min((x1 - x0) / ob.width, (y1 - y0) / ob.height)
            ob = ob.resize((round(ob.width * k), round(ob.height * k)), Image.LANCZOS); pos = (int(x0 + (x1 - x0 - ob.width) / 2), int(y0 + (y1 - y0 - ob.height) / 2))
        else: ob, pos = texto(dict(c, lineas=c.get(idioma, c['lineas'])))
        a = np.array(ob).astype(float); al = a[..., 3:] / 255; ys, xs = pos[1], pos[0]; h, w = a.shape[:2]
        rgb[ys:ys + h, xs:xs + w] = rgb[ys:ys + h, xs:xs + w] * (1 - al) + a[..., :3] * al
    # con parches (dibujos con colores que el fondo no tenía) se rehace la paleta de 159 colores con la imagen entera;
    # la versión en inglés reutiliza la paleta que dejó la española
    if any('parche' in c for c in R[i]):
        if idioma == 'es':
            q = Image.fromarray(rgb.clip(0, 255).astype(np.uint8)).quantize(159, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
            npal = np.array(q.getpalette()[:159 * 3], float).reshape(-1, 3)
            json.dump(npal.astype(int).tolist(), open(os.path.join(raiz, 'arte-manual', fo + '.pal.json'), 'w'))
        npal = np.array(json.load(open(os.path.join(raiz, 'arte-manual', fo + '.pal.json'))), float)
        nuevo = np.zeros(idx.shape, np.uint8); px = rgb[ok]; res = np.zeros(len(px), np.uint8)
        for k in range(0, len(px), 200000):
            d2 = ((px[k:k + 200000, None, :] - npal[None]) ** 2).sum(2); res[k:k + 200000] = d2.argmin(1) + 1
        nuevo[ok] = res; pal = npal; cam = np.ones(idx.shape, bool)
    else:
        nuevo = idx.copy(); cam = np.zeros(idx.shape, bool)
    if not any('parche' in c for c in R[i]):
        for c in R[i]:
            x0, y0, x1, y1 = [int(v * K) for v in c['caja']]; cam[max(0, y0 - 8):y1 + 8, max(0, x0 - 8):x1 + 8] = True
        sel = cam & ok; px = rgb[sel]; d2 = ((px[:, None, :] - pal[None, :, :]) ** 2).sum(2); nuevo[sel] = d2.argmin(1) + 1
    Image.fromarray(nuevo.astype(np.uint8), 'L').save(os.path.join(raiz, 'arte-manual', fo + suf + '.png'))
    if suf: shutil.copy(os.path.join(raiz, 'arte-manual', fo + '.pal.json'), os.path.join(raiz, 'arte-manual', fo + suf + '.pal.json'))
    print(i, idioma, len(R[i]), 'rótulos')
    # las capas delanteras son recortes del fondo: se rehacen desde el fondo nuevo para que no tapen los rótulos
    for c in p.get('capas', []):
        if c.endswith('_en'): continue
        j = json.load(open(os.path.join(raiz, 'arte-manual', c + '.json'))); cp = np.array(Image.open(os.path.join(raiz, 'arte-manual', c + '.png')))
        x, y = j['x'] * K, j['y'] * K; reg = nuevo[y:y + cp.shape[0], x:x + cp.shape[1]]
        Image.fromarray(np.where(cp > 0, reg, 0).astype(np.uint8), 'L').save(os.path.join(raiz, 'arte-manual', c + suf + '.png'))
        if suf: json.dump(j, open(os.path.join(raiz, 'arte-manual', c + suf + '.json'), 'w'))
# Cada idioma con rótulos traducidos (campo "en" de un rótulo) tiene su fondo aparte: fondo_<id>_en.png; el motor lo elige si el juego está en ese idioma.
for i in ids:
    pinta(i, 'es')
    if any('en' in c for c in R[i]): pinta(i, 'en')
