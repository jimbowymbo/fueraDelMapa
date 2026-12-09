#!/usr/bin/env python3
"""Pantalla de título: compone la ilustración de inicio con el logo y prepara la hoja «titulo_ui» (pergamino del menú,
rótulos en la letra del logo, en los dos idiomas y en dos estados) con la MISMA paleta de 159 colores del fondo.
Uso: python3 herramientas/titulo.py [carpeta_inicio=/mnt/project-files/juego/flux/inicio]
Escribe arte-manual/fondo_inicio.png + .pal.json y arte-manual/titulo_ui.png + .json (rectángulos en coordenadas lógicas)."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); man = os.path.join(raiz, 'arte-manual'); K = 4; N = 159
F = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/juego/flux/inicio'
FUENTE = os.path.join(raiz, 'herramientas', 'fuentes', 'luckiest-guy.woff2')  # Luckiest Guy (Apache 2.0), parecida a la letra del logo
TINTA, PERG = (74, 40, 18), (233, 208, 158)
rng = np.random.default_rng(7)

# 1) fondo con el logo
# FONDO = ilustración con el título ya pintado dentro (sin pegar logo aparte)
FONDO = os.environ.get('FONDO') or os.path.join(F, 'titulo.png')
bg = Image.open(FONDO if os.path.exists(FONDO) else os.path.join(F, 'inicio_dia.png')).convert('RGB').resize((1280, 800), Image.LANCZOS)
if not os.path.exists(FONDO):
  lg = Image.open(os.path.join(F, 'logo_a.png')).convert('RGB'); a = np.array(lg).astype(int)
  alfa = Image.fromarray(((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] < 60) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
  logo = lg.convert('RGBA'); logo.putalpha(alfa); logo = logo.crop(alfa.getbbox()); w = 560; logo = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
  al = np.array(logo)[..., 3]; logo.putalpha(Image.fromarray(((al > 200) * 255).astype(np.uint8))); bg.paste(logo, (36, 18), logo)

# 2) pergamino del menú (se dibuja en dos trozos para cualquier alto: cuerpo de arriba y borde de abajo)
def ruido(h, w, escalas=((2, .25), (8, .35), (32, .25), (96, .15))):
    r = np.zeros((h, w))
    for s, p in escalas: r += np.array(Image.fromarray(rng.random((h // s + 2, w // s + 2)).astype(np.float32)).resize((w + s, h + s), Image.BICUBIC))[:h, :w] * p
    return r
def pergamino(w, h, plano=False):
    n = ruido(h, w); yy, xx = np.mgrid[0:h, 0:w]; borde = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(float)
    borde = borde + (ruido(h, w, ((6, .6), (24, .4))) - .5) * 22  # borde rasgado
    dentro = borde > 6; filo = (borde > 6) & (borde < 13)
    tono = np.clip(1 - np.exp(-borde / 34) * .55 + (n - .5) * .22, .35, 1.1)
    if plano: tono = np.clip(1 - np.exp(-borde / 14) * .25 + (n - .5) * .08, .8, 1.02)  # pocos tonos: el menú de pausa comparte la paleta de los personajes
    col = np.dstack([np.full((h, w), c, float) for c in PERG]) * tono[..., None]
    col[filo] = TINTA; img = np.dstack([np.clip(col, 0, 255), dentro * 255.0]).astype(np.uint8)
    return Image.fromarray(img, 'RGBA')
PW_ = 600  # 150 lógicos de ancho; un pergamino por cada alto que usa el menú (3 o 4 opciones a 18, carga de 6 a 16)
paneles = {h: pergamino(PW_, h * K) for h in (70, 88, 96, 106, 112, 124)}
# 142 = 7 opciones (con «Continuar» e «Instalar el juego»). Con su propio azar, para no cambiar el ruido de los demás pergaminos.
_rng = rng; rng = np.random.default_rng(142); paneles[142] = pergamino(PW_, 142 * K); rng = _rng
# 160 = 8 opciones (con «Créditos»). También con su propio azar.
_rng = rng; rng = np.random.default_rng(160); paneles[160] = pergamino(PW_, 160 * K); rng = _rng

# 3) rótulos
textos = {l: json.load(open(os.path.join(raiz, 'public', 'datos', 'textos', l + '.json'))) for l in ('es', 'en')}
f_menu = ImageFont.truetype(FUENTE, 40); f_ayuda = ImageFont.truetype(FUENTE, 26)
def rotulo(t, fuente, relleno, contorno, sombra):
    x0, y0, x1, y1 = fuente.getbbox(t); pad = 8; w = (x1 - x0 + 2 * pad + 3) // 4 * 4; h = 48 if fuente is f_menu else 36
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); o = (pad - x0, (h - (y1 - y0)) // 2 - y0)
    if sombra: d.text((o[0] + 3, o[1] + 3), t, font=fuente, fill=(40, 20, 8, 200), stroke_width=contorno and 4, stroke_fill=(40, 20, 8, 200))
    if contorno: d.text(o, t, font=fuente, fill=relleno[0], stroke_width=4, stroke_fill=(58, 30, 12))
    else: d.text(o, t, font=fuente, fill=relleno[0])
    if len(relleno) > 1:  # degradado dorado de arriba abajo, como el logo
        arr = np.array(im).astype(float); g = np.linspace(0, 1, h)[:, None]; m = (np.abs(arr[..., :3] - relleno[0]).sum(-1) < 8)
        for c in range(3): arr[..., c] = np.where(m, relleno[0][c] * (1 - g) + relleno[1][c] * g, arr[..., c])
        im = Image.fromarray(arr.astype(np.uint8))
    return im
piezas = {f'panel:{h}': im for h, im in paneles.items()}
for l in ('es', 'en'):
    for k in ('ui.nueva', 'ui.continuar', 'ui.idioma', 'ui.sonido_si', 'ui.sonido_no', 'ui.completa_si', 'ui.completa_no', 'ui.imagen_prop', 'ui.imagen_llena', 'ui.atras', 'ui.instalar', 'ui.cargar', 'ui.creditos'):
        t = textos[l][k].upper()
        piezas[f'{l}:{k}'] = rotulo(t, f_menu, ((92, 50, 22),), False, False)
        piezas[f'{l}:{k}:s'] = rotulo(t, f_menu, ((255, 226, 80), (240, 140, 20)), True, False)
    piezas[f'{l}:ayuda'] = rotulo(textos[l]['ui.ayuda1'] + '   ' + textos[l]['ui.ayuda2'], f_ayuda, ((250, 236, 200),), True, True)

# 4) hoja: pegado en filas, todo en múltiplos de 4 px
W = 1280; x = y = fila = 0; pos = {}
for k, im in piezas.items():
    if x + im.width > W: x = 0; y += fila; fila = 0
    pos[k] = (x, y); x += (im.width + 3) // 4 * 4; fila = max(fila, (im.height + 3) // 4 * 4)
H = y + fila; hoja = Image.new('RGBA', (W, H))
for k, im in piezas.items():
    if k.endswith(':s') or k.startswith('panel') or k.endswith('ayuda'): hoja.alpha_composite(im, pos[k])
    else:  # tinta sobre pergamino: el borde suavizado se mezcla con el color del papel
        p = Image.new('RGBA', im.size, PERG + (0,)); p.alpha_composite(im); hoja.alpha_composite(p, pos[k])
ha = np.array(hoja); opaco = ha[..., 3] > 110
# los bordes suavizados de los rótulos dorados se funden con el pergamino (siempre van encima de él)
semi = (ha[..., 3] > 0) & (ha[..., 3] < 255); f = (ha[..., 3:4] / 255.0)
ha[..., :3] = np.where(semi[..., None], ha[..., :3] * f + np.array(PERG) * (1 - f), ha[..., :3]).astype(np.uint8)

# 5) paleta: 135 colores para la ilustración y 24 para el menú (si se reparten juntos, el pergamino se come los verdes)
NB = 135; hr = Image.fromarray(ha[..., :3])
qb = bg.quantize(NB, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG); pb = qb.getpalette()[:NB * 3]; pb += [0] * (NB * 3 - len(pb))
solo = Image.fromarray(ha[..., :3][opaco][None, :, :]); qm = solo.quantize(N - NB, method=Image.MEDIANCUT, dither=Image.NONE); pm = qm.getpalette()[:(N - NB) * 3]; pm += [0] * ((N - NB) * 3 - len(pm))
pal = pb + pm
Image.fromarray(np.array(qb, dtype=np.uint8) + 1, 'L').save(os.path.join(man, 'fondo_inicio.png'))
json.dump([pal[k * 3:k * 3 + 3] for k in range(N)], open(os.path.join(man, 'fondo_inicio.pal.json'), 'w'))
pq = Image.new('P', (1, 1)); pq.putpalette(pm + [0] * (768 - len(pm)))
hi = np.array(hr.quantize(palette=pq, dither=Image.NONE), dtype=np.uint8) + 1 + NB; hi[~opaco] = 0
Image.fromarray(hi, 'L').save(os.path.join(man, 'titulo_ui.png'))
cerca = lambda c: 1 + NB + int(np.argmin(((np.array(pm).reshape(-1, 3) - c) ** 2).sum(1)))
meta = {'indice': {k: [pos[k][0] // K, pos[k][1] // K, (im.width + 3) // 4, (im.height + 3) // 4] for k, im in piezas.items()}, 'tinta': cerca(TINTA), 'oro': cerca((200, 90, 10)), 'w': W, 'h': H}
json.dump(meta, open(os.path.join(man, 'titulo_ui.json'), 'w'))
print('titulo: hoja', W, 'x', H, ';', len(piezas), 'piezas')

# 6) menú de pausa (Esc): mismo pergamino y letra, pero como sprite pintado (va al bloque fijo de la paleta, vale en cualquier pantalla)
pz = {f'panel:{h}': pergamino(PW_, h * K, True) for h in (70, 106, 124, 142, 160)}
for l in ('es', 'en'):
    for k in ('ui.volver', 'ui.guardar', 'ui.cargar', 'ui.idioma', 'ui.sonido_si', 'ui.sonido_no', 'ui.completa_si', 'ui.completa_no', 'ui.imagen_prop', 'ui.imagen_llena', 'ui.atras', 'ui.salir', 'ui.salir_si'):
        tx = textos[l][k].upper(); pz[f'{l}:{k}'] = rotulo(tx, f_menu, ((92, 50, 22),), False, False); pz[f'{l}:{k}:s'] = rotulo(tx, f_menu, ((255, 226, 80), (240, 140, 20)), True, False)
for nombre, col in (('tinta', (92, 50, 22)), ('oro', (240, 160, 30))): pz[nombre] = Image.new('RGBA', (4, 4), col + (255,))
x = y = fila = 0; ps = {}
for k, im in pz.items():
    if x + im.width > W: x = 0; y += fila; fila = 0
    ps[k] = (x, y); x += (im.width + 3) // 4 * 4; fila = max(fila, (im.height + 3) // 4 * 4)
hm = Image.new('RGBA', (W, y + fila))
for k, im in pz.items():
    if k.endswith(':s') or k.startswith('panel') or k in ('tinta', 'oro'): hm.alpha_composite(im, ps[k])
    else: q_ = Image.new('RGBA', im.size, PERG + (0,)); q_.alpha_composite(im); hm.alpha_composite(q_, ps[k])
am = np.array(hm); s_ = (am[..., 3] > 0) & (am[..., 3] < 255); f_ = am[..., 3:4] / 255.0
am[..., :3] = np.where(s_[..., None], am[..., :3] * f_ + np.array(PERG) * (1 - f_), am[..., :3]).astype(np.uint8); am[..., 3] = np.where(am[..., 3] > 110, 255, 0)
src_ = os.path.join(man, 'rgba-src'); Image.fromarray(am).save(os.path.join(src_, 'menu_ui.png'))
json.dump({'indice': {k: [ps[k][0] // K, ps[k][1] // K, (im.width + 3) // 4, (im.height + 3) // 4] for k, im in pz.items()}}, open(os.path.join(src_, 'menu_ui.json'), 'w'))
print('menú de pausa:', len(pz), 'piezas')
