#!/usr/bin/env python3
"""Umbral: tablero de ajedrez sobre el suelo de fieltro, con la última fila (coronación, dorada) a la espalda del peón.
Parte de /mnt/project-files/juego/umbral/antes_<fondo>.png para poder repetirse."""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte-manual'))
S = '/mnt/project-files/juego/umbral'

def mascara_suelo(rgb):
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    verde = (g > r + 12) & (g > b + 4) & (g > 45)
    zona = Image.new('L', (1280, 800), 0)
    ImageDraw.Draw(zona).polygon([(0, 288), (200, 308), (462, 345), (520, 348), (650, 356), (780, 374), (1000, 390), (1280, 415),
                                  (1280, 650), (1030, 612), (780, 576), (590, 544), (545, 540), (470, 600), (420, 590), (230, 545), (150, 505), (0, 440)], fill=255)
    capas = Image.new('L', (1280, 800), 0)  # postes y cordones: no son suelo
    for n in ['o0', 'o1', 'o2', 'o3', 'o4', 'x_cordon']:
        d = json.load(open(f'capa_umbral_{n}.json')); c = Image.open(f'capa_umbral_{n}.png')
        capas.paste(255, (d['x'] * 4, d['y'] * 4), c.point(lambda v: 255 if v else 0))
    m = Image.fromarray((verde * 255).astype(np.uint8))
    m = m.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(9))  # fuera los cordones finos
    cordones = Image.new('L', (1280, 800), 0); d = ImageDraw.Draw(cordones)  # los cordones verdes que no van en capas
    for l in [[(505, 484), (545, 520), (600, 545), (660, 548), (712, 526)], [(724, 526), (780, 566), (850, 590), (920, 590), (984, 556)],
              [(996, 558), (1050, 594), (1130, 622), (1200, 620), (1275, 592)], [(505, 480), (545, 470), (575, 448), (602, 416)],
              [(0, 338), (40, 340), (70, 318)], [(74, 318), (110, 336), (150, 312)], [(154, 308), (176, 298), (184, 278)],
              [(916, 398), (950, 424), (1000, 424), (1028, 392)], [(1032, 394), (1070, 420), (1120, 418), (1158, 388)], [(1162, 390), (1210, 408), (1275, 376)]]:
        d.line(l, fill=255, width=24, joint='curve')
    return (np.array(m) > 0) & (np.array(zona) > 0) & verde & (np.array(cordones) == 0)

def tablero(rgb):
    m = mascara_suelo(rgb)
    y, x = np.mgrid[0:800, 0:1280]
    A = np.linalg.inv(np.array([[96, -74], [12, 58]], float))
    a = A[0, 0] * (x - 600) + A[0, 1] * (y - 452); b = A[1, 0] * (x - 600) + A[1, 1] * (y - 452)
    i, j = np.floor(a).astype(int), np.floor(b).astype(int)
    clara = (i + j) % 2 == 0
    out = rgb.astype(float)
    lum = out @ [0.3, 0.6, 0.1]
    k = (lum / np.median(lum[m]))[..., None]
    out = np.where((m & clara)[..., None], np.array([196, 194, 150]) * k, out)
    out = np.where((m & ~clara)[..., None], out * 0.72, out)
    # última fila: la que linda con las nubes, a la espalda del peón
    oro = m & (i <= -5)
    out = np.where((oro & clara)[..., None], np.array([236, 196, 92]) * k, out)
    out = np.where((oro & ~clara)[..., None], np.array([156, 116, 44]) * k, out)
    junta = m & ((np.abs(a - np.round(a)) * 96 < 1.6) | (np.abs(b - np.round(b)) * 62 < 1.6))
    out[junta] *= 0.6
    return np.clip(out, 0, 255).astype(np.uint8), m

def cuantiza(rgb, pal, zona, idx):
    r = rgb[zona].astype(int)
    idx[zona] = np.concatenate([np.argmin(((r[k:k + 20000, None, :] - pal[None]) ** 2 * [2, 4, 3]).sum(2), axis=1) + 1 for k in range(0, len(r), 20000)])

for n in ['fondo_umbral', 'fondo_umbral_en']:
    pal = np.array(json.load(open(n + '.pal.json')), dtype=int)
    rgb = np.array(Image.open(f'{S}/antes_{n}.png').convert('RGB'))
    nuevo, m = tablero(rgb)
    idx = np.array(Image.open(n + '.png'))
    cuantiza(nuevo, pal, m, idx)
    Image.fromarray(idx).save(n + '.png')
    Image.fromarray(pal[np.maximum(idx.astype(int) - 1, 0)].astype(np.uint8)).save('/tmp/w/' + n + '.png')
