# Fundición: llamas del horno (verde al prender, azul y avivada después), como tiras con paleta propia. Se ejecuta desde la raíz:
#   python3 herramientas/horno.py
import json, math
from PIL import Image, ImageDraw
R = 'arte-manual/'
W, H, N, S = 176, 200, 8, 4          # fotograma; la base de la llama queda en y = H-12
def llama(n, pal, alto):
    tira = Image.new('L', (W * N, H), 0)
    for f in range(N):
        im = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(im); a = 2 * math.pi * f / N
        def lengua(cx, h, an, fase, i):
            izq, der = [], []
            for k in range(21):
                t = k / 20; y = H - 12 - h * t * (1 + 0.08 * math.sin(a + fase))
                x = cx + math.sin(a * 1 - t * 5 + fase) * 9 * t + math.sin(a * 2 + t * 9 + fase) * 3 * t
                m = an * (1 - t) ** 0.8 * (0.75 + 0.5 * math.sin(math.pi * min(1, t * 1.6)))
                izq.append(((x - m) * S, y * S)); der.append(((x + m) * S, y * S))
            d.polygon(izq + der[::-1], fill=i)
        L = [(52, .55, 22, 0), (124, .62, 22, 2.1), (72, .78, 26, 4.0), (104, .9, 27, 1.2), (88, 1.0, 32, 3.1)]
        for cx, h, an, fa in L: lengua(cx, alto * h + 5, an + 4, fa, 1)          # contorno
        for cx, h, an, fa in L: lengua(cx, alto * h, an, fa, 2)
        for cx, h, an, fa in L[2:]: lengua(cx, alto * h * .66, an * .66, fa + .8, 3)
        lengua(90, alto * .42, 17, 5.0, 4)
        for k in range(5):                                                       # chispas que suben
            t = (f / N + k * .37) % 1; x = 40 + k * 24 + math.sin(a + k) * 6; y = H - 30 - alto * (0.5 + 0.55 * t); r = 3 * (1 - t) + 1
            d.ellipse([(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S], fill=3)
        tira.paste(im.resize((W, H), Image.NEAREST), (W * f, 0))
    tira.save(R + n + '.png')
    json.dump({'x': 584 // 4, 'y': (486 - H + 12) // 4, 'base': 156, 'pintado': True, 'pal': pal}, open(R + n + '.json', 'w'))
llama('capa_fundicion_llama_verde', [[22, 70, 36], [62, 190, 82], [150, 236, 110], [236, 255, 196]], 100)
llama('capa_fundicion_llama_azul', [[18, 38, 110], [48, 112, 228], [110, 196, 255], [228, 250, 255]], 172)

# Conducto de hierro del horno a la prensa (pintado en el fondo) y, con el horno vivo, el calor azul que corre por él hasta la cámara
import numpy as np
fp = np.array([[0, 0, 0]] + json.load(open(R + 'fondo_fundicion.pal.json')))
fondo = np.array(Image.open(R + 'fondo_fundicion.png').convert('L'))
def cuantiza(a): return (((a[:, None, :].astype(int) - fp[None, 1:]) ** 2).sum(-1).argmin(-1) + 1)
P0, P1, RAD = (606, 520), (392, 506), 19
def eje(t): return (P0[0] + (P1[0] - P0[0]) * t, P0[1] + (P1[1] - P0[1]) * t)
def banda(d, t0, t1, a, b, c):   # trozo del tubo entre t0 y t1, desplazado de a a b en vertical
    (x0, y0), (x1, y1) = eje(t0), eje(t1)
    d.polygon([(x * S, y * S) for x, y in [(x0, y0 + a), (x1, y1 + a), (x1, y1 + b), (x0, y0 + b)]], fill=c)
im = Image.new('RGBA', (1280 * S, 800 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
tinta, sombra, hierro, luz, borde = (18, 14, 22), (40, 36, 50), (66, 62, 78), (104, 100, 116), (86, 80, 96)
banda(d, 0, 1, -RAD - 3, RAD + 3, tinta); banda(d, 0, 1, -RAD, RAD, hierro); banda(d, 0, 1, 6, RAD, sombra); banda(d, 0, 1, -RAD + 4, -RAD + 9, luz)
for t in (0.0, 0.5, 0.97):       # bridas con remaches
    banda(d, t, t + .06, -RAD - 8, RAD + 8, tinta); banda(d, t + .008, t + .052, -RAD - 5, RAD + 5, borde); banda(d, t + .008, t + .052, 8, RAD + 5, sombra)
    for dy in (-RAD, 0, RAD):
        x, y = eje(t + .03); d.ellipse([(x - 3) * S, (y + dy - 3) * S, (x + 3) * S, (y + dy + 3) * S], fill=luz, outline=tinta, width=S)
for t in (.14, .28, .66, .82):   # rejillas por donde asoma el calor
    banda(d, t, t + .07, -6, 4, tinta)
a = np.array(im.resize((1280, 800), Image.LANCZOS)); m = a[:, :, 3] > 110
fondo[m] = cuantiza(a[m][:, :3])
Image.fromarray(fondo, 'L').save(R + 'fondo_fundicion.png')
# tira del calor: caja x 232..624, y 456..552
X0, Y0, CW, CH = 232, 456, 392, 96
PAL = [[18, 38, 110], [48, 112, 228], [110, 196, 255], [228, 250, 255]]
tira = Image.new('L', (CW * N, CH), 0)
for f in range(N):
    im = Image.new('L', (CW * S, CH * S), 0); d = ImageDraw.Draw(im); w = 2 * math.pi * f / N
    q = lambda x, y: ((x - X0) * S, (y - Y0) * S)
    for k in range(24):                                                          # el hierro se pone azul, a pulsos hacia la prensa
        (x0, y0), (x1, y1) = eje(k / 24), eje((k + 1) / 24); v = math.sin(w - k * .8); c = 3 if v > .7 else 2 if v > -.2 else 1
        for dy, g in ((-RAD - 3, 4), (RAD + 2, 4)): d.line([q(x0, y0 + dy), q(x1, y1 + dy)], fill=c, width=g * S)
    for k, t in enumerate((.14, .28, .66, .82)):
        (x0, y0), (x1, y1) = eje(t - .004), eje(t + .074)
        c = 2 + (math.sin(w - k * 1.6) > 0) + (math.sin(w - k * 1.6) > .7)   # el pulso va del horno a la prensa
        d.polygon([q(x0, y0 - 8), q(x1, y1 - 8), q(x1, y1 + 6), q(x0, y0 + 6)], fill=c)
    for cx, h, an, fa in [(262, 34, 12, 0), (286, 50, 17, 2.2), (312, 38, 13, 4.1), (336, 26, 9, 1.1)]:
        for esc, col in ((1.0, 2), (.66, 3), (.34, 4)):
            pts_i, pts_d = [], []
            for k in range(13):
                t = k / 12; y = 546 - h * esc * t * (1 + .14 * math.sin(w + fa)); x = cx + math.sin(w - t * 4 + fa) * 5 * t; mm = an * esc * (1 - t) ** .8
                pts_i.append(q(x - mm, y)); pts_d.append(q(x + mm, y))
            d.polygon(pts_i + pts_d[::-1], fill=col)
    tira.paste(im.resize((CW, CH), Image.NEAREST), (CW * f, 0))
tira.save(R + 'capa_fundicion_calor.png')
json.dump({'x': X0 // 4, 'y': Y0 // 4, 'base': 157, 'pintado': True, 'pal': PAL}, open(R + 'capa_fundicion_calor.json', 'w'))
