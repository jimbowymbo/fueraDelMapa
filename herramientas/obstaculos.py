#!/usr/bin/env python3
"""Quita del suelo pisable la huella de los muebles (sillas, mesas, mostradores...) sobre las máscaras ya hechas,
sin rehacer el resto de la pantalla, y recoloca en suelo pisable los destinos y entradas que queden dentro.
Lee {pantalla: [[x,y,w,h], ...]} (lógicas 320x200); en lugar de un rectángulo vale un polígono {"pol": [[x,y], ...]} (con "mas": true, añade) y lo añade a herramientas/recortes.json para que aplica-puntos lo respete.
Uso: python3 herramientas/obstaculos.py <obstaculos.json>"""
import sys, os, json
from PIL import Image, ImageDraw
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; C = 4
obs = json.load(open(sys.argv[1])); rec_f = os.path.join(raiz, 'herramientas', 'recortes.json'); rec = json.load(open(rec_f))
an_f = os.path.join(raiz, 'herramientas', 'anadidos.json'); an = json.load(open(an_f)) if os.path.exists(an_f) else {}
for i, rects in obs.items():
    ruta = os.path.join(raiz, 'public', 'datos', 'pantallas', i + '.json')
    if not os.path.exists(ruta): print('AVISO: no existe', i); continue
    p = json.load(open(ruta)); mf = os.path.join(raiz, 'arte-manual', p['mascara'] + '.png'); m = Image.open(mf).convert('L'); d = ImageDraw.Draw(m)
    for r in rects:  # [x,y,w,h] quita suelo; [x,y,w,h,'mas'] lo añade (se guarda en anadidos.json); {"pol": [...]} igual con un polígono
        if isinstance(r, dict): d.polygon([(x * K, y * K) for x, y in r['pol']], fill=255 if r.get('mas') else 0); continue
        x, y, w, h = r[:4]; d.rectangle([x * K, y * K, (x + w) * K - 1, (y + h) * K - 1], fill=255 if r[4:] == ['mas'] else 0)
    # pisable en el centro de su celda (lo que usa el buscador de caminos) y en el punto exacto (lo que comprueba el verificador)
    pisa = lambda x, y: 0 <= x < 320 and 0 <= y < 200 and m.getpixel((int((x // C * C + C / 2) * K), int((y // C * C + C / 2) * K))) > 0 and m.getpixel((min(1279, round(x * K)), min(799, round(y * K)))) > 0
    def cerca(x, y):
        for rad in range(0, 160):
            for dx in range(-rad, rad + 1):
                for dy in ((-rad, rad) if rad else (0,)):
                    for a, b in ((x + dx, y + dy), (x + dy, y + dx)):
                        if pisa(a, b): return [a // C * C + C // 2, b // C * C + C // 2]
        return [x, y]
    mov = []
    for q in p['puntos']:
        if not pisa(*q['ir']): n = cerca(*q['ir']); mov.append(f"{q['id']} {q['ir']}->{n}"); q['ir'] = n
    for k, e in p['entradas'].items():
        if not pisa(e['x'], e['y']): n = cerca(e['x'], e['y']); mov.append(f"entrada {k} ->{n}"); e['x'], e['y'] = n
    for a in p.get('actores', []):
        if not pisa(a['x'], a['y']) and any(isinstance(r, dict) or r[4:] != ['mas'] for r in rects): mov.append(f"OJO actor {a['id']} pisa un mueble")
    m.save(mf); json.dump(p, open(ruta, 'w'), ensure_ascii=False, indent=1)
    es_mas = lambda r: r.get('mas', False) if isinstance(r, dict) else r[4:] == ['mas']
    cortes = [r for r in rects if not es_mas(r)]; mas = [(r if isinstance(r, dict) else r[:4]) for r in rects if es_mas(r)]
    rec[i] = [r for r in rec.get(i, []) if r not in cortes and r not in mas] + cortes  # un añadido anula un corte igual anterior
    if mas: an[i] = [r for r in an.get(i, []) if r not in mas] + mas
    print(i, '; '.join(mov) if mov else 'bien')
json.dump(rec, open(rec_f, 'w'), indent=1)
json.dump(an, open(an_f, 'w'), indent=1)
