#!/usr/bin/env python3
"""Aplica a los datos del juego la recolocación hecha sobre un fondo pintado.
Lee <carpeta>/<id>.json: {"puntos": {id: [x,y,w,h]}, "pisable": [[[x,y],...], ...], "entradas": {origen: [x,y]}, "ir": {punto: [x,y]} (opcional, a mano), "actores": {id: [x,y]}}
(coordenadas lógicas 320x200) y actualiza public/datos/pantallas/<id>.json y arte-manual/<mascara>.png.
Uso: python3 herramientas/aplica-puntos.py <carpeta> [id ...]"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4
ESC = json.load(open(os.path.join(raiz, 'herramientas', 'escalas.json')))
RECORTES = json.load(open(os.path.join(raiz, 'herramientas', 'recortes.json')))  # {pantalla: [[x,y,w,h], ...]}: zonas no pisables
_an = os.path.join(raiz, 'herramientas', 'anadidos.json'); ANADIDOS = json.load(open(_an)) if os.path.exists(_an) else {}  # suelo añadido a mano (obstaculos.py ... 'mas')
origen = sys.argv[1]; ids = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(origen) if f.endswith('.json'))
for i in ids:
    ruta = os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json')
    if not os.path.exists(ruta): print('AVISO: no existe la pantalla', i); continue
    r = json.load(open(os.path.join(origen, i + '.json'))); p = json.load(open(ruta)); avisos = []
    m = Image.new('L', (320 * K, 200 * K), 0); d = ImageDraw.Draw(m)
    for pol in r.get('pisable', []): d.polygon([(x * K, y * K) for x, y in pol], fill=255)
    m = m.filter(ImageFilter.MaxFilter(4 * K + 1))  # ensancha 2 px lógicos: une polígonos que solo se tocan por un borde
    def zona(r, v):  # [x,y,w,h] o {"pol": [[x,y], ...]} (lógicas)
        d = ImageDraw.Draw(m)
        if isinstance(r, dict): d.polygon([(x * K, y * K) for x, y in r['pol']], fill=v)
        else: x, y, w, h = r[:4]; d.rectangle([x * K, y * K, (x + w) * K - 1, (y + h) * K - 1], fill=v)
    for z in ANADIDOS.get(i, []): zona(z, 255)
    for z in RECORTES.get(i, []): zona(z, 0)  # muebles pintados dentro del suelo, rocas, lava...
    C = 4  # la rejilla de caminos del motor mira el centro de cada celda de 4x4
    pisa = lambda x, y: 0 <= x < 320 and 0 <= y < 200 and m.getpixel((int((x // C * C + C / 2) * K), int((y // C * C + C / 2) * K))) > 0
    def cerca(x, y):  # el punto pisable más próximo
        x, y = int(x), int(y)
        cc = lambda a, b: (a // C * C + C // 2, b // C * C + C // 2)  # centro de la celda: lo que mira el motor (y el verificador)
        if pisa(x, y): return cc(x, y)
        for rad in range(1, 200):
            for dx in range(-rad, rad + 1):
                for dy in (-rad, rad):
                    for a, b in ((x + dx, y + dy), (x + dy, y + dx)):
                        if pisa(a, b): return cc(a, b)
        return x, y
    ptos = r.get('puntos', {})
    for q in p['puntos']:
        if q['id'] in ptos: q['rect'] = [int(round(v)) for v in ptos[q['id']]]
        else: avisos.append('punto sin recolocar: ' + q['id'])
        if q['id'] in ptos and 'sprite' in q: q['sprite']['x'], q['sprite']['y'] = q['rect'][0], q['rect'][1]  # el objeto pintado por código sigue a su punto
        if r.get('pisable'): x, y, w, h = q['rect']; q['ir'] = [int(v) for v in cerca(x + w // 2, min(199, y + h + 2))]  # dónde se coloca Elio para actuar
        if q['id'] in r.get('ir', {}): q['ir'] = [int(v) for v in r['ir'][q['id']]]  # puesto a mano: manda
    for o, e in p.get('entradas', {}).items():
        if o in r.get('entradas', {}): e['x'], e['y'] = [int(v) for v in cerca(*r['entradas'][o])]
        elif r.get('pisable'): e['x'], e['y'] = [int(v) for v in cerca(e['x'], e['y'])]; avisos.append('entrada sin recolocar: ' + o)
    for a in p.get('actores', []):
        if a['id'] in r.get('actores', {}): a['x'], a['y'] = r['actores'][a['id']]
        else: avisos.append('actor sin recolocar: ' + a['id'])
    # si las entradas y los puntos de acción quedan en islas separadas, se tiende un pasillo recto entre ellas
    sitios = [(e['x'], e['y']) for e in p.get('entradas', {}).values()] + [tuple(q['ir']) for q in p['puntos'] if 'ir' in q]
    if r.get('pisable') and sitios:
        px = lambda s: (int((s[0] // C * C + C / 2) * K), int((s[1] // C * C + C / 2) * K))
        for s_ in sitios[1:]:
            t = m.copy(); ImageDraw.floodfill(t, px(sitios[0]), 128)
            if t.getpixel(px(s_)) != 128: ImageDraw.Draw(m).line([px(sitios[0]), px(s_)], fill=255, width=8 * K); avisos.append('pasillo añadido hasta (%d,%d)' % s_)
    e = r.get('escala')  # alto en píxeles lógicos de un adulto al fondo (y0) y en primer plano (y1); la figura base mide 48
    if e and e['y1'] > e['y0']:
        fk = ESC['factor'].get(i, 1.0); e0 = max(0.4, e['alto0'] / 48) * fk; e1 = e['alto1'] / 48 * fk
        if i not in ESC['profundas']: e1 = min(e1, e0 * 1.45)
        p['escala'] = {'y0': e['y0'], 'e0': round(min(1.9, e0), 3), 'y1': e['y1'], 'e1': round(min(1.9, max(e0, e1)), 3)}
    if i in ESC.get('manual', {}): p['escala'] = ESC['manual'][i]  # medida a mano: manda sobre la estimada
    # el punto de un PNJ (mismo id, o el id del actor empieza por el del punto) cubre su figura y Elio se pone a su lado
    es = p['escala']; esc = lambda y: (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(es, y)  # con «tramos», por tramos rectos
    for a in p.get('actores', []):
        exacto = any(q['cursor'] == 'hablar' and q['id'] == a['id'] for q in p['puntos'])
        for q in p['puntos']:
            if q['cursor'] == 'hablar' and (q['id'] == a['id'] or (not exacto and a['id'].startswith(q['id']))):
                h = int(48 * (a.get('escala') or esc(a['y']))); w = max(14, h // 2); q['rect'] = [int(a['x'] - w / 2), a['y'] - h, w, h]
                lado = -1 if a['x'] > 160 else 1
                if q['id'] not in r.get('ir', {}): q['ir'] = [int(v) for v in cerca(a['x'] + lado * (w // 2 + 10), a['y'])]; q['dir'] = 'der' if lado < 0 else 'izq'  # el ir puesto a mano en la fuente manda
    if r.get('pisable'): m.save(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png'))
    json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1)
    print(i, '; '.join(avisos) if avisos else 'bien')
