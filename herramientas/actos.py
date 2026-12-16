#!/usr/bin/env python3
"""Pantallas de acto con el estilo del título: la ilustración de una pantalla del acto, oscurecida y en sepia, con un
pergamino rasgado encima; «ACTO N» en la letra del título con degradado dorado y el nombre del acto en tinta, con la
ruta de puntos y la brújula de la ilustración de inicio. Escribe arte-manual/fondo_actoN(.pal.json) y fondo_actoN_en.
Uso: python3 herramientas/actos.py"""
import os, json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); man = os.path.join(raiz, 'arte-manual'); N = 159
FX = '/mnt/project-files/juego/flux'
FUENTE = os.path.join(raiz, 'herramientas', 'fuentes', 'luckiest-guy.woff2')
TINTA, PERG, OSCURO = (74, 40, 18), (233, 208, 158), (58, 30, 12)
FONDOS = {1: f'{FX}/libre/mojon.png', 2: f'{FX}/libre/puerta_ciudad.png', 3: f'{FX}/cruce3.png', 4: f'{FX}/grieta.png', 5: f'{FX}/umbral.png'}
textos = {l: json.load(open(os.path.join(raiz, 'public', 'datos', 'textos', l + '.json'))) for l in ('es', 'en')}
rng = np.random.default_rng(11)
def ruido(h, w, escalas=((2, .25), (8, .35), (32, .25), (96, .15))):
    r = np.zeros((h, w))
    for s, p in escalas: r += np.array(Image.fromarray(rng.random((h // s + 2, w // s + 2)).astype(np.float32)).resize((w + s, h + s), Image.BICUBIC))[:h, :w] * p
    return r
def pergamino(w, h):
    n = ruido(h, w); yy, xx = np.mgrid[0:h, 0:w]; borde = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(float)
    borde = borde + (ruido(h, w, ((6, .6), (24, .4))) - .5) * 26
    dentro = borde > 8; filo = (borde > 8) & (borde < 15)
    tono = np.clip(1 - np.exp(-borde / 44) * .55 + (n - .5) * .22, .35, 1.1)
    col = np.dstack([np.full((h, w), c, float) for c in PERG]) * tono[..., None]
    col[filo] = TINTA; return Image.fromarray(np.dstack([np.clip(col, 0, 255), dentro * 255.0]).astype(np.uint8), 'RGBA')
# brújula dibujada por código (vectorial, a 4x y reducida): la recortada de la ilustración de inicio salía borrosa al ampliarla
def brujula(D=104, S=4):
    import math
    n = D * S; im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = n / 2
    d.ellipse((S, S, n - S, n - S), fill=(74, 40, 18, 255))
    d.ellipse((4 * S, 4 * S, n - 4 * S, n - 4 * S), fill=(214, 176, 112, 255))
    d.ellipse((9 * S, 9 * S, n - 9 * S, n - 9 * S), fill=(74, 40, 18, 255))
    d.ellipse((10.5 * S, 10.5 * S, n - 10.5 * S, n - 10.5 * S), fill=(238, 220, 176, 255))
    R = c - 13 * S
    for k in range(16):
        a = k * math.pi / 8
        d.line((c + math.cos(a) * R * .88, c + math.sin(a) * R * .88, c + math.cos(a) * R, c + math.sin(a) * R), fill=(74, 40, 18, 255), width=int(1.4 * S))
    def estrella(largo, ancho, ang0, oscuro, claro):
        for k in range(4):
            a = ang0 + k * math.pi / 2
            p = (c + math.cos(a) * largo, c + math.sin(a) * largo)
            l = (c + math.cos(a - math.pi / 4) * ancho, c + math.sin(a - math.pi / 4) * ancho); rr = (c + math.cos(a + math.pi / 4) * ancho, c + math.sin(a + math.pi / 4) * ancho)
            d.polygon([p, l, (c, c)], fill=oscuro); d.polygon([p, rr, (c, c)], fill=claro)
    estrella(R * .62, R * .17, math.pi / 4, (58, 30, 12, 255), (150, 98, 50, 255))
    estrella(R * .95, R * .2, -math.pi / 2, (52, 26, 10, 255), (176, 120, 62, 255))
    d.ellipse((c - 3 * S, c - 3 * S, c + 3 * S, c + 3 * S), fill=(74, 40, 18, 255)); d.ellipse((c - 1.4 * S, c - 1.4 * S, c + 1.4 * S, c + 1.4 * S), fill=(214, 176, 112, 255))
    return im.resize((D, D), Image.LANCZOS)
bru = brujula()
def texto(d, xy, t, f, relleno, contorno=0, sombra=False, ancla='mm'):
    if sombra: d.text((xy[0] + 5, xy[1] + 6), t, font=f, fill=(30, 14, 4, 170), anchor=ancla, stroke_width=contorno, stroke_fill=(30, 14, 4, 170))
    d.text(xy, t, font=f, fill=relleno, anchor=ancla, stroke_width=contorno, stroke_fill=OSCURO)
def dorado(capa):  # degradado dorado de arriba abajo en lo pintado con el color marcador (como el logo y el menú)
    a = np.array(capa).astype(float); mk = (np.abs(a[..., :3] - (255, 0, 255)).sum(-1) < 30) & (a[..., 3] > 0)
    ys = np.where(mk.any(1))[0]; y0, y1 = ys.min(), ys.max(); g = np.clip((np.arange(a.shape[0]) - y0) / max(1, y1 - y0), 0, 1)[:, None]
    for c, (p, q) in enumerate(zip((255, 232, 96), (226, 124, 18))): a[..., c] = np.where(mk, p * (1 - g) + q * g, a[..., c])
    return Image.fromarray(a.astype(np.uint8), 'RGBA')
def partir(t, f, ancho):
    ls, cur = [], ''
    for w in t.split():
        p = (cur + ' ' + w).strip()
        if f.getlength(p) <= ancho or not cur: cur = p
        else: ls.append(cur); cur = w
    ls = ls + [cur]
    if len(ls) == 2:  # dos líneas equilibradas
        ws = t.split(); ls = min(([' '.join(ws[:k]), ' '.join(ws[k:])] for k in range(1, len(ws))), key=lambda p: max(f.getlength(p[0]), f.getlength(p[1])))
    return ls
for n, ruta in FONDOS.items():
    base = Image.open(ruta).convert('RGB').resize((1280, 800), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6))
    a = np.array(base).astype(float); gris = a.mean(2, keepdims=True); sep = gris * np.array([1.08, .9, .68])
    a = a * .72 + sep * .28; yy, xx = np.mgrid[0:800, 0:1280]; v = ((xx - 640) / 760) ** 2 + ((yy - 400) / 500) ** 2
    a = a * np.clip(.9 - v * .5, .28, .9)[..., None]; fondo = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')
    W, H = 820, 470; px, py = (1280 - W) // 2, (800 - H) // 2 - 6; pg = pergamino(W, H)
    sombra = Image.new('RGBA', (1280, 800)); sh = Image.new('RGBA', pg.size, (10, 5, 2, 0)); sh.putalpha(pg.split()[3].point(lambda v: int(v * .7)))
    sombra.alpha_composite(sh, (px + 14, py + 18)); sombra = sombra.filter(ImageFilter.GaussianBlur(10)); fondo.alpha_composite(sombra); fondo.alpha_composite(pg, (px, py))
    deco = Image.new('RGBA', (1280, 800)); d = ImageDraw.Draw(deco)
    # ruta de puntos del mapa hasta una X, y la brújula, como en la ilustración del título
    pts = [(px + 70, py + H - 70), (px + 170, py + H - 100), (px + 260, py + H - 70), (px + 360, py + H - 92)]
    pts = [(int(x), int(y)) for x, y in pts]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = int(np.hypot(x1 - x0, y1 - y0) / 16)
        for k in range(L):
            if k % 2 == 0: d.line([(x0 + (x1 - x0) * k / L, y0 + (y1 - y0) * k / L), (x0 + (x1 - x0) * (k + 1) / L, y0 + (y1 - y0) * (k + 1) / L)], fill=(170, 36, 24, 255), width=6)
    xx_, yx = pts[-1][0] + 26, pts[-1][1]; d.line([(xx_ - 13, yx - 13), (xx_ + 13, yx + 13)], fill=(170, 36, 24, 255), width=7); d.line([(xx_ - 13, yx + 13), (xx_ + 13, yx - 13)], fill=(170, 36, 24, 255), width=7)
    deco.alpha_composite(bru, (px + W - 160, py + H - 138))
    # adornos: líneas de tinta con rombo
    for yl in (py + 62,):
        d.line([(px + 180, yl), (px + W // 2 - 26, yl)], fill=TINTA + (255,), width=4); d.line([(px + W // 2 + 26, yl), (px + W - 180, yl)], fill=TINTA + (255,), width=4)
        d.polygon([(px + W // 2, yl - 12), (px + W // 2 + 12, yl), (px + W // 2, yl + 12), (px + W // 2 - 12, yl)], fill=(200, 140, 30, 255), outline=TINTA + (255,))
    con = fondo.copy(); con.alpha_composite(deco)
    for l in ('es', 'en'):
        im = con.copy(); t = Image.new('RGBA', (1280, 800)); dt = ImageDraw.Draw(t)
        num = textos[l][f'cartel.acto{n}.1'].upper(); nom = textos[l][f'cartel.acto{n}.2'].upper()
        f1 = ImageFont.truetype(FUENTE, 132); texto(dt, (640, py + 150), num, f1, (255, 0, 255), 9, True)
        t = dorado(t); dt = ImageDraw.Draw(t)
        f2 = ImageFont.truetype(FUENTE, 62); ls = partir(nom, f2, W - 150)
        if len(ls) > 2: f2 = ImageFont.truetype(FUENTE, 50); ls = partir(nom, f2, W - 130)
        alto = f2.size * 1.12
        for i, s in enumerate(ls): texto(dt, (640, py + 275 + (i - (len(ls) - 1) / 2) * alto), s, f2, (92, 50, 22))
        im.alpha_composite(t); rgb = im.convert('RGB')
        nombre = f'fondo_acto{n}' + ('_en' if l == 'en' else '')
        if l == 'es':
            # el rojo de la ruta ocupa poco y el corte por la mediana lo perdía: se añade una franja de ese rojo al calcular la paleta
            mz = Image.new('RGB', (1280, 860)); mz.paste(rgb); mz.paste(Image.new('RGB', (1280, 60), (170, 36, 24)), (0, 800))
            P = mz.quantize(N, method=Image.MEDIANCUT, dither=Image.Dither.NONE); pal = P.getpalette()[:N * 3]; pal += [0] * (N * 3 - len(pal))
            q = rgb.quantize(palette=P, dither=Image.FLOYDSTEINBERG)
            json.dump([pal[k * 3:k * 3 + 3] for k in range(N)], open(f'{man}/{nombre}.pal.json', 'w'))
        else:  # la versión inglesa usa la misma paleta (comparte manifiesto)
            q = rgb.quantize(palette=P, dither=Image.FLOYDSTEINBERG)
        Image.fromarray(np.array(q, np.uint8) + 1, 'L').save(f'{man}/{nombre}.png')
        rgb.save(f'/tmp/acto{n}_{l}.png'); print(nombre)
