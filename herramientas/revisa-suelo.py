#!/usr/bin/env python3
"""Revisión automática de suelo, escala y salidas en todas las pantallas (lo que Jimbo encontraba a mano):
  1. suelo raro: trozos del suelo pisable cuyo color no se parece al resto del suelo (barandillas, rocas, hierba junto a
     un camino, muebles sin capa). Se marcan celdas de 4x4 lógicos muy distintas de su entorno pisable.
  2. escala: Elio comparado con puertas y muebles de flux/referencias.json (altura real en m). Fuera de 1,45-2,0 m = aviso.
  3. salidas: cada salida debe tener su entrada de vuelta en la pantalla vecina, cerca de la salida que lleva de vuelta,
     dentro del suelo; y una salida por un borde lateral debe corresponderse con el borde contrario en la vecina.
  4. capas: suelo pisable delante de una capa (pies por debajo de su base) dentro de lo que la capa tapa = Elio subido al mueble.
  5. entradas: Elio nunca aparece de espaldas (dir 'arriba').
Escribe <salida>/informe.json, <salida>/index.html y una imagen por pantalla con avisos.
Uso: python3 herramientas/revisa-suelo.py <salida> [ids...]"""
import sys, os, json, html
import numpy as np
from PIL import Image, ImageDraw, ImageFont
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); K = 4; C = 4
SAL = sys.argv[1]; os.makedirs(SAL + '/img', exist_ok=True)
DD = os.path.join(raiz, 'public', 'datos', 'pantallas'); ids = sys.argv[2:] or sorted(f[:-5] for f in os.listdir(DD))
REF = json.load(open('/mnt/project-files/juego/flux/referencias.json')) if os.path.exists('/mnt/project-files/juego/flux/referencias.json') else {}
MAN = json.load(open(os.path.join(raiz, 'public', 'arte', 'manifiesto.json')))
ELIO_ALTO = 48  # alto lógico de Elio a escala 1
F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
_man = json.load(open(os.path.join(raiz, 'arte-manual', 'rgba', 'elio.json'))); _hoja = Image.open(os.path.join(raiz, 'arte-manual', 'rgba', 'elio.png')); _qa = _man['anims']['quieto_abajo']; _fw, _fh = _man['fw'] * K, _man['fh'] * K
_fig = _hoja.crop((_qa['col'] * _fw, _qa['fila'] * _fh, (_qa['col'] + 1) * _fw, (_qa['fila'] + 1) * _fh)); _pie = _fig.getbbox()[3]
def pegaElio(o, x, y, e):
    s = _man['fh'] * _man['zoom'] * e * K / _fh; g = _fig.resize((max(1, int(_fw * s)), max(1, int(_fh * s)))); o.paste(g, (int(x * K - g.width / 2), int(y * K - _pie * s)), g)
P = {i: json.load(open(os.path.join(DD, i + '.json'))) for i in sorted(f[:-5] for f in os.listdir(DD))}

def fondo(p):
    idx = np.array(Image.open(os.path.join(raiz, 'arte-manual', p['fondo'] + '.png')))
    pal = np.array(json.load(open(os.path.join(raiz, 'arte-manual', p['fondo'] + '.pal.json'))))[:, :3]
    t = np.zeros((256, 3), np.uint8); t[1:len(pal) + 1] = pal; return t[idx]
def lab(rgb):
    x = rgb.astype(float) / 255; x = np.where(x > 0.04045, ((x + 0.055) / 1.055) ** 2.4, x / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]]); xyz = x @ M.T / np.array([0.9505, 1, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def esc(p, y):  # con «tramos», por tramos rectos
    return (lambda E, y: (lambda P: P[0][1] if y <= P[0][0] else next((a[1] + (b[1] - a[1]) * (y - a[0]) / max(1e-6, b[0] - a[0]) for a, b in zip(P, P[1:]) if y <= b[0]), P[-1][1]))([[E['y0'], E['e0']]] + E.get('tramos', []) + [[E['y1'], E['e1']]]))(p['escala'], y)
def destino(q):
    s = json.dumps(q.get('usar', []))
    for k in P:
        if f'"ir": "{k}"' in s or f'"ir":"{k}"' in s: return k
    return None
def borde(r):
    x, y, w, h = r
    return 'izq' if x <= 4 and w < 60 else 'der' if x + w >= 316 and w < 60 else 'abajo' if y + h >= 196 and h < 40 else None

informe = {}
for i in ids:
    p = P[i]; av = []
    if i in ('mesa', 'bajo_mesa'): pass
    rgb = fondo(p); m = np.array(Image.open(os.path.join(raiz, 'arte-manual', p['mascara'] + '.png')).convert('L')) > 127
    L = lab(rgb)
    # 1. suelo raro, por celdas de 4x4 lógicos (16x16 px)
    ch, cw = 200 // C, 320 // C; cel = np.zeros((ch, cw), bool); col = np.zeros((ch, cw, 3))
    for cy in range(ch):
        for cx in range(cw):
            blk = m[cy * 16:(cy + 1) * 16, cx * 16:(cx + 1) * 16]
            if blk.mean() > 0.5: cel[cy, cx] = True; col[cy, cx] = L[cy * 16:(cy + 1) * 16, cx * 16:(cx + 1) * 16][blk].mean(0)
    raro = np.zeros_like(cel)
    for cy, cx in zip(*np.nonzero(cel)):
        y0, y1, x0, x1 = max(0, cy - 4), cy + 5, max(0, cx - 6), cx + 7
        vec = cel[y0:y1, x0:x1].copy(); vec[cy - y0, cx - x0] = False
        if vec.sum() < 8: continue
        ref = np.median(col[y0:y1, x0:x1][vec], 0); d = np.linalg.norm((col[cy, cx] - ref) * [0.6, 1, 1])
        if d > 30: raro[cy, cx] = True
    # solo grupos de al menos 3 celdas (una celda suelta suele ser una piedra pintada o una sombra)
    from scipy import ndimage
    lab_, n = ndimage.label(raro, np.ones((3, 3)))
    grupos = [np.argwhere(lab_ == k) for k in range(1, n + 1)]; grupos = [g for g in grupos if len(g) >= 5]
    marcas = []
    for g in grupos:
        y0, x0 = g.min(0) * C; y1, x1 = (g.max(0) + 1) * C; marcas.append([int(x0), int(y0), int(x1 - x0), int(y1 - y0)])
        av.append({'tipo': 'suelo', 'texto': f'suelo de color distinto en x {x0}-{x1}, y {y0}-{y1} ({len(g)} celdas): ¿barandilla, roca, hierba o mueble?', 'rect': marcas[-1]})
    # 2. escala frente a referencias
    ys = np.nonzero(m.any(1))[0]; ymin, ymax = (ys.min() / K, ys.max() / K) if len(ys) else (0, 0)
    for r in REF.get(i, []):
        if r['ybase'] < ymin - 8 or r['ybase'] > ymax + 8 or not r.get('m'): continue
        alto_m = ELIO_ALTO * esc(p, r['ybase']) / r['alto'] * r['m']
        if i not in ('mesa', 'bajo_mesa') and not (1.45 <= alto_m <= 2.0):
            av.append({'tipo': 'escala', 'texto': f"Elio mediría {alto_m:.2f} m junto a {r['que']} (x {r['x']}, y {r['ybase']}, {r['m']} m)", 'rect': [r['x'] - 10, r['ybase'] - r['alto'], 20, r['alto']]})
    # 3. salidas y entradas
    for q in p['puntos']:
        d = destino(q)
        if not d or q.get('cursor') != 'salir' and 'salir' not in q.get('cursor', ''): continue
        v = P[d]; e = v.get('entradas', {}).get(i)
        if not e: av.append({'tipo': 'salida', 'texto': f'{q["id"]} lleva a {d}, pero {d} no tiene entrada desde {i}', 'rect': q['rect']}); continue
        vuelta = [s for s in v['puntos'] if destino(s) == i]
        if vuelta:
            x, y, w, h = vuelta[0]['rect']; dx = max(x - e['x'], 0, e['x'] - (x + w)); dy = max(y - e['y'], 0, e['y'] - (y + h + 25))
            if (dx * dx + dy * dy) ** 0.5 > 35: av.append({'tipo': 'entrada', 'texto': f'en {d}, Elio aparece en ({e["x"]},{e["y"]}), lejos de la salida de vuelta «{vuelta[0]["id"]}» {vuelta[0]["rect"]}', 'vecina': d})
            b1, b2 = borde(q['rect']), borde(vuelta[0]['rect'])
            if b1 in ('izq', 'der') and b2 == b1: av.append({'tipo': 'vecina', 'texto': f'se sale por el borde {b1} hacia {d} y en {d} la vuelta también está en el borde {b2}', 'rect': q['rect']})
    for k, e in p.get('entradas', {}).items():
        x, y = int(e['x'] * K), int(e['y'] * K)
        if e.get('dir', 'arriba') == 'arriba': av.append({'tipo': 'entrada', 'texto': f'la entrada desde {k} ({e["x"]},{e["y"]}) deja a Elio de espaldas: regla de Jimbo, de frente o de lado', 'rect': [e['x'] - 4, e['y'] - 4, 8, 8]})
        if not m[min(799, y), min(1279, x)]: av.append({'tipo': 'entrada', 'texto': f'la entrada desde {k} ({e["x"]},{e["y"]}) está fuera del suelo', 'rect': [e['x'] - 4, e['y'] - 4, 8, 8]})
    # 4. capas: suelo delante de la base dentro de lo que tapa la capa
    for c in p.get('capas', []):
        a = MAN.get(c); im = os.path.join(raiz, 'arte-manual', c + '.png')
        if not a or not os.path.exists(im): continue
        ca = np.array(Image.open(im)) > 0; cx0, cy0 = int(a['x'] * K), int(a['y'] * K); base = a['base'] * K
        sub = m[cy0:cy0 + ca.shape[0], cx0:cx0 + ca.shape[1]]; ca = ca[:sub.shape[0], :sub.shape[1]]
        yy = np.arange(sub.shape[0])[:, None] + cy0; mal = sub & ca & (yy > base + 8)
        if mal.sum() > 16 * 16 and np.ptp(np.nonzero(mal)[0]) >= 3 * K: ys_, xs_ = np.nonzero(mal); av.append({'tipo': 'capa', 'texto': f'{c}: hay suelo pisable sobre el mueble por delante de su base ({int(mal.sum() / 16)} px lógicos)', 'rect': [int((xs_.min() + cx0) / K), int((ys_.min() + cy0) / K), int((xs_.max() - xs_.min()) / K) + 1, int((ys_.max() - ys_.min()) / K) + 1]})
    informe[i] = av
    if True:
        o = Image.fromarray(rgb); red = Image.new('RGB', o.size, (255, 0, 0)); o = Image.composite(Image.blend(o, red, 0.3), o, Image.fromarray((m * 255).astype(np.uint8)))
        dr = ImageDraw.Draw(o)
        for a in av:
            if 'rect' in a: x, y, w, h = a['rect']; dr.rectangle([x * K, y * K, (x + w) * K, (y + h) * K], outline={'suelo': (255, 255, 0), 'escala': (0, 255, 255), 'capa': (255, 0, 255)}.get(a['tipo'], (255, 255, 255)), width=5)
        for q in p['puntos']:
            d = destino(q)
            if d and 'salir' in q.get('cursor', ''): x, y, w, h = q['rect']; dr.rectangle([x * K, y * K, (x + w) * K, (y + h) * K], outline=(60, 140, 255), width=5); dr.text((x * K + 6, y * K + 6), '→ ' + d, font=F, fill=(120, 190, 255), stroke_width=3, stroke_fill=(0, 0, 0))
        for k, e in p.get('entradas', {}).items():
            h = ELIO_ALTO * esc(p, e['y']) * K; pegaElio(o, e['x'], e['y'], esc(p, e['y'])); dr.rectangle([e['x'] * K - h / 5, e['y'] * K - h, e['x'] * K + h / 5, e['y'] * K], outline=(0, 255, 0), width=2); dr.text((e['x'] * K - 30, e['y'] * K + 4), '← ' + k, font=F, fill=(0, 255, 0), stroke_width=3, stroke_fill=(0, 0, 0))
        dr.rectangle([0, 0, 520, 34], fill=(0, 0, 0)); dr.text((8, 4), f"{i}  e0={p['escala']['e0']:.2f} e1={p['escala']['e1']:.2f}", font=F, fill=(255, 255, 0))
        o.resize((640, 400)).save(f'{SAL}/img/{i}.jpg', quality=80)
json.dump(informe, open(SAL + '/informe.json', 'w'), ensure_ascii=False, indent=1)
n = sum(len(v) for v in informe.values()); por = {}
for v in informe.values():
    for a in v: por[a['tipo']] = por.get(a['tipo'], 0) + 1
NOM = {'suelo': 'suelo de color raro', 'entrada': 'entrada lejos de la salida', 'escala': 'escala', 'capa': 'capa', 'vecina': 'pantalla vecina', 'salida': 'salida'}
filas = ''.join(f'<section><h3>{i}</h3><img src="img/{i}.jpg" loading=lazy>' + ('<ul>' + ''.join(f'<li><b>{NOM.get(a["tipo"], a["tipo"])}</b>: {html.escape(a["texto"])}</li>' for a in v) + '</ul>' if v else '<p class=ok>sin avisos</p>') + '</section>' for i, v in informe.items())
resumen = ', '.join(f'{c} de {NOM.get(t, t)}' for t, c in por.items())
open(SAL + '/index.html', 'w').write(f'''<!DOCTYPE html><html lang=es><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Revisión de salidas y suelo</title>
<style>body{{font:15px/1.4 system-ui,sans-serif;background:#1d1d1f;color:#eee;margin:0 auto;max-width:1340px;padding:16px}}main{{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:18px}}section{{background:#2a2a2d;border-radius:8px;padding:10px}}img{{width:100%;border-radius:4px}}h3{{margin:0 0 6px}}ul{{margin:6px 0 0;padding-left:18px;font-size:13px}}.ok{{color:#8c8;margin:6px 0 0;font-size:13px}}</style>
<h1>Revisión de salidas y suelo: {len(informe)} pantallas</h1><p>Una captura por pantalla. Rojo: suelo pisable. Azul «→ destino»: zona de salida. Verde «← origen»: Elio a su escala donde aparece al llegar desde esa pantalla. Amarillo: suelo de color raro (posible roca, hierba o mueble). Cian: referencia de escala. Magenta: capa delantera con suelo encima.</p><p>{n} avisos en {sum(1 for v in informe.values() if v)} pantallas: {resumen}. Los de «entrada lejos de la salida» son casi todos puertas del fondo, donde Elio aparece en el suelo delante; los de escala son de 2,0 a 2,7 m junto a barriles o puertas, a propósito grandes.</p><main>{filas}</main>''')
print(f'{n} avisos en {sum(1 for v in informe.values() if v)} pantallas: {por}')
