#!/usr/bin/env python3
"""Tronera: quita la puerta derecha (sin salida), recorta el suelo pisable y saca la barandilla delantera como capa.
La pared nueva sale de una edición NB3 guardada en /mnt/project-files/juego/tronera/nb3-sin-puerta.png."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual'))
S = sys.argv[1] if len(sys.argv) > 1 else '/mnt/project-files/juego/tronera'
pal = np.array(json.load(open('fondo_tronera.pal.json')), dtype=int)
idx = np.array(Image.open('fondo_tronera.png'))
antes = np.array(Image.open(S + '/antes.png').convert('RGB')).astype(int)
nb = np.array(Image.open(S + '/nb3-sin-puerta.png').convert('RGB')).astype(int)
caja = (1040, 290, 1280, 712)  # solo el hueco de la puerta
x0, y0, x1, y1 = caja
dif = (np.abs(nb[y0:y1, x0:x1] - antes[y0:y1, x0:x1]).sum(2) > 20).astype(np.uint8) * 255
dif = np.array(Image.fromarray(dif).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5))) > 0
dif[75:380, 60:240] = True  # el arco entero, sin restos
r = nb[y0:y1, x0:x1][dif]
idx[y0:y1, x0:x1][dif] = np.argmin(((r[:, None, :] - pal[None, :, :]) ** 2 * [2, 4, 3]).sum(2), axis=1) + 1
Image.fromarray(idx).save('fondo_tronera.png')
# barandilla y tarima delanteras: tapan a Elio cuando sube (base = pie de los postes)
m = Image.new('L', (1280, 800), 0); d = ImageDraw.Draw(m)
for p in [[(698, 578), (713, 568), (732, 575), (728, 684), (708, 686)],
          [(720, 570), (806, 514), (817, 533), (731, 594)],
          [(797, 488), (833, 486), (841, 570), (940, 566), (1000, 700), (760, 700), (760, 612), (778, 570), (797, 566)],
          [(696, 462), (757, 394), (773, 404), (708, 477)],
          [(752, 394), (766, 394), (767, 432), (753, 432)]]:
    d.polygon(p, fill=255)
m = np.array(m) > 0
x0, y0, x1, y1 = 692, 392, 1000, 700
Image.fromarray(np.where(m, idx, 0).astype(np.uint8)[y0:y1, x0:x1]).save('capa_tronera_baranda.png')
json.dump({'x': x0 // 4, 'y': y0 // 4, 'base': 172}, open('capa_tronera_baranda.json', 'w'))
# suelo: ni las escaleras del fondo (aire) ni debajo de la tarima
s = np.array(Image.open('mascara_tronera.png'))
s[:660, :] = 0
s[:698, 588:1084] = 0
Image.fromarray(s).save('mascara_tronera.png')
