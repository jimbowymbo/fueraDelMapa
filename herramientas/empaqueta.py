#!/usr/bin/env python3
"""Junta dist/arte, dist/datos, dist/fuentes y dist/mapa en pocos archivos grandes para publicar el juego como artefacto (pocos archivos que subir).
Escribe <destino>/: index.html assets/, paq.json y paq-N.png (imágenes de grises cuyos píxeles son los bytes de los archivos; el motor las lee si existe paq.json).
Uso: python3 herramientas/empaqueta.py <destino>"""
import sys, os, json, shutil
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); dist = os.path.join(raiz, 'dist'); dest = sys.argv[1]
shutil.rmtree(dest, ignore_errors=True); os.makedirs(dest); shutil.copytree(os.path.join(dist, 'assets'), os.path.join(dest, 'assets'))
LIM = 24 * 1024 * 1024; indice = {}; n = 0; buf = bytearray()
def cierra():
    global n, buf
    if buf:
        W = 4096; h = -(-len(buf) // W); Image.frombytes('L', (W, h), bytes(buf) + bytes(W * h - len(buf))).save(os.path.join(dest, 'paq-%d.png' % n), compress_level=1); n += 1; buf = bytearray()
for carpeta in ('arte', 'datos', 'fuentes', 'mapa'):
    for r, _, fs in sorted(os.walk(os.path.join(dist, carpeta))):
        for f in sorted(fs):
            d = open(os.path.join(r, f), 'rb').read()
            if len(buf) + len(d) > LIM: cierra()
            indice[os.path.relpath(os.path.join(r, f), dist).replace(os.sep, '/')] = [n, len(buf), len(d)]; buf += d
cierra()
for f in sorted(os.listdir(os.path.join(dist, 'musica'))) if os.path.isdir(os.path.join(dist, 'musica')) else []:  # cada tema en su paquete: se descarga solo cuando suena
    d = open(os.path.join(dist, 'musica', f), 'rb').read(); indice['musica/' + f] = [n, 0, len(d)]; buf += d; cierra()
json.dump(indice, open(os.path.join(dest, 'paq.json'), 'w'), separators=(',', ':'))
shutil.copy(os.path.join(dist, 'index.html'), os.path.join(dest, 'index.html'))
print(sorted(os.listdir(dest)), n, 'paquetes', len(indice), 'archivos')
