#!/usr/bin/env python3
"""Umbral: cara del peón (parpadea y habla), corona de la coronación y puerta de naipes que se abre. Todo por código.
Salida: arte-manual/rgba{,-src}/pnj_cara_{peon,dama} y arte-manual/capa_umbral_{dama,corona,puerta,abre}."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual'))
K = 4  # sobremuestreo
pal = np.array(json.load(open('fondo_umbral.pal.json')), dtype=int)
fondo = pal[np.maximum(np.array(Image.open('fondo_umbral.png')).astype(int) - 1, 0)].astype(np.uint8)
LINEA = (52, 30, 12, 255); ORO = (214, 164, 68, 255); ORO2 = (248, 213, 120, 255); ORO3 = (146, 100, 40, 255)

def lienzo(w, h): return Image.new('RGBA', (w * K, h * K), (0, 0, 0, 0))
def P(*v): return [c * K for c in v]
def reduce(im):
    a = np.array(im.resize((im.width // K, im.height // K), Image.LANCZOS)); a[..., 3] = np.where(a[..., 3] > 110, 255, 0); return Image.fromarray(a)

# ---- cara (96x96, centrada en la bola)
def cara(ojos, boca, dama):
    im = lienzo(96, 96); d = ImageDraw.Draw(im)
    for cx in (31, 65):
        alto = [12, 6, 0][ojos]
        if alto:
            d.ellipse(P(cx - 11, 42 - alto, cx + 11, 42 + alto), fill=(250, 240, 214, 255), outline=LINEA, width=3 * K)
            d.ellipse(P(cx - 5, 42 - min(6, alto - 1), cx + 5, 42 + min(6, alto - 1)), fill=(40, 22, 10, 255))
            d.ellipse(P(cx + 0, 38 if alto > 6 else 41, cx + 3, 41 if alto > 6 else 43), fill=(255, 255, 255, 255))
        else:
            d.arc(P(cx - 11, 32, cx + 11, 46), 20, 160, fill=LINEA, width=4 * K)
        if dama:  # pestañas
            for dx, dy in ((-10, -6), (-4, -11), (4, -11), (10, -6)): d.line(P(cx + dx * 0.8, 42 + dy * min(1, alto / 12 + .2), cx + dx * 1.35, 42 + dy * 1.6 * min(1, alto / 12 + .35)), fill=LINEA, width=2 * K)
        else:
            d.line(P(cx - 11, 22 + (3 if cx < 48 else 0), cx + 11, 22 + (0 if cx < 48 else 3)), fill=LINEA, width=4 * K)
    labio = (168, 40, 44, 255) if dama else LINEA
    if boca == 0:
        d.arc(P(33, 56, 63, 76), 25, 155, fill=labio, width=(6 if dama else 4) * K)
    else:
        alto = [0, 6, 12][boca]
        d.ellipse(P(48 - 12, 70 - alto, 48 + 12, 70 + alto), fill=(60, 18, 14, 255), outline=labio, width=(5 if dama else 3) * K)
        if boca == 2: d.ellipse(P(40, 73, 56, 81), fill=(182, 82, 70, 255))
    return reduce(im)

# ---- paleta de la pantalla para el decorado
def indices(rgba):
    a = np.array(rgba.convert('RGBA')); out = np.zeros(a.shape[:2], np.uint8); m = a[..., 3] > 127; r = a[..., :3][m].astype(int)
    if len(r): out[m] = np.concatenate([np.argmin(((r[k:k + 20000, None, :] - pal[None]) ** 2 * [2, 4, 3]).sum(2), axis=1) + 1 for k in range(0, len(r), 20000)])
    return Image.fromarray(out)

# ---- corona y collar de perlas (caja 160x192 en el arte, con la bola del peón en 299,357)
BX, BY, BW, BH = 220, 240, 160, 192
def corona(baja=1.0, brillo=0):
    im = lienzo(BW, BH); d = ImageDraw.Draw(im); cx = 79; base = 72 - round((1 - baja) * 56)  # borde inferior de la corona
    # perlas en el cuello
    if baja >= 1:
        for i in range(11):
            t = i / 10; x = 34 + 92 * t; y = 171 + 13 * (1 - (2 * t - 1) ** 2)
            d.ellipse(P(x - 5, y - 5, x + 5, y + 5), fill=(248, 240, 224, 255), outline=LINEA, width=2 * K)
    puntas = [(cx - 38, base - 44), (cx - 20, base - 52), (cx, base - 58), (cx + 20, base - 52), (cx + 38, base - 44)]
    forma = [(cx - 33, base), puntas[0], (cx - 24, base - 24), puntas[1], (cx - 10, base - 28), puntas[2], (cx + 10, base - 28), puntas[3], (cx + 24, base - 24), puntas[4], (cx + 33, base)]
    d.polygon([tuple(P(*p)) for p in forma], fill=ORO, outline=LINEA, width=3 * K)
    d.polygon([tuple(P(*p)) for p in [(cx + 8, base - 26), puntas[3], (cx + 24, base - 22), puntas[4], (cx + 31, base - 4), (cx + 6, base - 4)]], fill=ORO3)
    for x, y in puntas: d.ellipse(P(x - 6, y - 6, x + 6, y + 6), fill=ORO2, outline=LINEA, width=2 * K)
    d.rounded_rectangle(P(cx - 36, base - 8, cx + 36, base + 8), radius=6 * K, fill=ORO2, outline=LINEA, width=3 * K)
    for x, c in ((cx - 20, (60, 110, 190)), (cx, (190, 36, 48)), (cx + 20, (46, 150, 96))): d.ellipse(P(x - 5, base - 5, x + 5, base + 5), fill=c + (255,), outline=LINEA, width=K)
    for k in range(brillo * 7):  # destellos
        a = k * 2.4 + brillo; rr = 34 + (k * 17) % 46; x = cx + np.cos(a) * rr; y = 90 + np.sin(a) * rr * 1.1; s = 4 + (k + brillo) % 5
        d.polygon([tuple(P(*p)) for p in [(x, y - s * 2), (x + s * .5, y - s * .5), (x + s * 2, y), (x + s * .5, y + s * .5), (x, y + s * 2), (x - s * .5, y + s * .5), (x - s * 2, y), (x - s * .5, y - s * .5)]], fill=(255, 246, 190, 255))
    return reduce(im)
for nombre, dama in (('pnj_cara_peon', False), ('pnj_cara_dama', True)):
    alto = 192 if dama else 96  # la dama lleva la corona en su hoja para que el texto salga por encima
    h = Image.new('RGBA', (96 * 6, alto))
    for i, (o, b) in enumerate([(0, 0), (1, 0), (2, 0), (0, 0), (0, 1), (0, 2)]):
        h.paste(cara(o, b, dama), (96 * i, alto - 96))
        if dama: h.alpha_composite(corona().crop((31, 0, 127, 96)), (96 * i, 27))
    v = np.array(h); c = np.array(Image.fromarray(v[..., :3]).quantize(48, dither=Image.NONE).convert('RGB'))  # máximo 255 colores por hoja
    h = Image.fromarray(np.dstack([np.where(v[..., 3:] > 0, c, 0), v[..., 3]]).astype(np.uint8), 'RGBA')
    meta = {'zoom': 1, 'fw': 24.0, 'fh': alto / 4, 'respira': 0, 'anims': {'quieto': {'fila': 0, 'col': 0, 'n': 3, 'parpadeo': True}, 'hablar': {'fila': 0, 'col': 3, 'n': 3, 'bocas': 3}}}
    for c in ('rgba', 'rgba-src'):
        h.save(f'{c}/{nombre}.png'); json.dump(meta, open(f'{c}/{nombre}.json', 'w'))

indices(corona()).save('capa_umbral_dama.png'); json.dump({'x': BX // 4, 'y': BY // 4, 'base': 177}, open('capa_umbral_dama.json', 'w'))
cuadros = [corona(0.0, 1), corona(0.25, 2), corona(0.5, 3), corona(0.75, 4), corona(1.0, 5), corona(1.0, 2)]
t = Image.new('L', (BW * len(cuadros), BH))
for i, c in enumerate(cuadros): t.paste(indices(c), (BW * i, 0))
t.save('capa_umbral_corona.png')

# ---- puerta de naipes: las cartas giran sobre su canto de fuera y detrás sigue el tablero
PX, PY, PW, PH = 516, 100, 280, 264
rey = [(520, 103), (648, 105), (650, 357), (524, 346)]; reina = [(663, 105), (790, 103), (788, 346), (662, 359)]
def recorte(pol):
    m = Image.new('L', (1280, 800), 0); ImageDraw.Draw(m).polygon(pol, fill=255)
    a = np.dstack([fondo, np.array(m)]); x0 = min(p[0] for p in pol); x1 = max(p[0] for p in pol)
    return Image.fromarray(a).crop((x0, PY, x1, PY + PH)), x0, x1
def vista():
    """Lo que hay al otro lado: el cielo y el suelo que se ven por la rendija (columna 656), con el tablero siguiendo."""
    col = fondo[PY:PY + PH, 654:659].mean(1); a = np.repeat(col[:, None, :], PW, axis=1)
    yy, xx = np.mgrid[PY:PY + PH, PX:PX + PW]; hor = 200
    lejos = (yy - hor + 8) / 150.0
    suelo = yy > hor
    cas = (np.floor((xx - 656) / (18 + 60 * np.clip(lejos, 0, 1))) + np.floor(np.sqrt(np.clip(lejos, 0, 1)) * 7)) % 2 == 0
    a[suelo & cas] = [190, 188, 146]; a[suelo & ~cas] = [66, 112, 74]
    luz = np.clip(1 - np.hypot((xx - 656) / 130, (yy - hor) / 90), 0, 1)[..., None]
    a = a + (np.array([255, 232, 170]) - a) * luz * 0.75
    for i in range(60):  # estrellas
        x, y = (i * 7919 + i * i * 31) % (PW - 2), (i * 3571 + i * i * 17) % 78; a[y:y + 2, x:x + 2] = [236, 230, 200]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).convert('RGBA')
def puerta(k):
    hueco = Image.new('L', (1280, 800), 0); d = ImageDraw.Draw(hueco); d.polygon([(520, 103), (790, 103), (788, 346), (662, 359), (650, 357), (524, 346)], fill=255)
    base = Image.new('RGBA', (PW, PH)); base.paste(vista(), (0, 0), hueco.crop((PX, PY, PX + PW, PY + PH)))
    for pol, izq in ((rey, True), (reina, False)):
        c, x0, x1 = recorte(pol); w = x1 - x0; nw = max(1, round(w * k))
        # el canto libre se aleja: mengua hacia la bisagra
        h = c.height; mengua = (1 - k) * 22
        def alto(x): f = x / max(1, nw - 1); f = f if izq else 1 - f; return mengua * f
        s = np.array(c.resize((nw, h), Image.LANCZOS)); o = np.zeros_like(s)
        for x in range(nw):
            m = alto(x); y0 = int(round(m * 0.7)); y1 = int(round(h - m))
            o[y0:y1, x] = np.array(Image.fromarray(s[:, x:x + 1]).resize((1, y1 - y0)))[:, 0]
        o[..., :3] = (o[..., :3] * (0.55 + 0.45 * k)).astype(np.uint8)
        o[..., 3] = np.where(o[..., 3] > 127, 255, 0)
        if k < 1: o[:, (nw - 3 if izq else 0):(nw if izq else 3), :3] = [236, 220, 180]  # canto de la carta
        base.alpha_composite(Image.fromarray(o), (x0 - PX if izq else x1 - nw - PX, 0))
    return base
indices(puerta(0.2)).save('capa_umbral_puerta.png'); json.dump({'x': PX // 4, 'y': PY // 4, 'base': 90}, open('capa_umbral_puerta.json', 'w'))
ks = [1.0, 0.9, 0.75, 0.6, 0.45, 0.32, 0.2]
t = Image.new('L', (PW * len(ks), PH))
for i, k in enumerate(ks): t.paste(indices(puerta(k)), (PW * i, 0))
t.save('capa_umbral_abre.png')
