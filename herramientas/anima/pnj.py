#!/usr/bin/env python3
"""Hojas animadas de los PNJ a partir de su hoja de dos fotogramas (quieto y hablando, ya con la boca igualada por boca.py).
Para cada uno localiza ojos y boca, y genera 9 fotogramas: parpadeo (3), y hablar con 3 bocas en 2 posturas (neutra y con la
cabeza ladeada). La primera vez guarda la hoja original en herramientas/anima/fuentes/pnj/ y siempre parte de ella.
Uso: python3 herramientas/anima/pnj.py [carpeta_de_revision] [id ...]"""
import sys, os, json, glob, re, shutil
import numpy as np
import cv2
from malla import tr, suave, Capa

aqui = os.path.dirname(os.path.abspath(__file__)); raiz = os.path.join(aqui, '..', '..'); src = os.path.join(raiz, 'arte-manual', 'rgba-src'); orig = os.path.join(aqui, 'fuentes', 'pnj'); K = 4
AJ = json.load(open(os.path.join(aqui, 'pnj.json')))  # ajustes a mano: {id: {ojos: [[cx, cy, rx, ry], ...] | false, cabeza: false, cuello: fracción, giro: grados, fijo: true, cabeza_zona: [[x, y], ...]}}
MARGEN = 12  # píxeles reales añadidos a cada lado y arriba para que quepa la cabeza ladeada


def ojos(a, y0, alto, boca_y=None, boca_x=None, estricto=False):
    """Ojos = manchas casi blancas con una pupila oscura dentro, en la zona de la cabeza. Devuelve [(cx, cy, rx, ry)]."""
    rgb = a[..., :3]; mn, mx = rgb.min(2), rgb.max(2); tope = y0 + int(alto * 0.36)
    blanco = ((mn > (175 if boca_y is not None and not estricto else 195)) & (mx - mn < 55) & (a[..., 3] > 127)).astype(np.uint8); blanco[tope:] = 0
    if boca_y is not None: blanco[int(boca_y):] = 0; blanco[:max(0, int(boca_y - alto * 0.17))] = 0; blanco[:, :max(0, int(boca_x - alto * 0.13))] = 0; blanco[:, int(boca_x + alto * 0.13):] = 0
    n, et, st, _ = cv2.connectedComponentsWithStats(blanco, connectivity=4); c = []
    for k in range(1, n):
        x, y, w, h, ar = st[k]
        if ar < (4 if boca_y is not None and not estricto else 10) or ar > alto * alto * 0.012 or w > alto * 0.12 or h > alto * 0.12 or w > 2.6 * h or h > 2.6 * w: continue
        z = rgb[max(0, y - 1):y + h + 1, max(0, x - 1):x + w + 1].max(2)
        if (z < 80).sum() < 2 or ar < 0.3 * w * h: continue
        c.append((x + w / 2, y + h / 2, w / 2, h / 2, ar))
    mejor = None
    for i in range(len(c)):
        for j in range(i + 1, len(c)):
            p, q = c[i], c[j]; dx = abs(p[0] - q[0])
            if abs(p[1] - q[1]) > 0.6 * (p[3] + q[3]) or dx < p[2] + q[2] or dx > alto * 0.16 or max(p[4], q[4]) > 2.6 * min(p[4], q[4]): continue
            if mejor is None or p[4] + q[4] > mejor[0]: mejor = (p[4] + q[4], [p[:4], q[:4]])
    return mejor[1] if mejor else []


def cierra(im, lista, grado):
    """Párpados: tapa el ojo con el color de la piel de alrededor y dibuja la línea."""
    rgb = np.ascontiguousarray(im[..., :3]).astype(np.uint8); H, W = rgb.shape[:2]
    for cx, cy, rx, ry in lista:
        cx, cy = int(round(cx)), int(round(cy)); Rx, Ry = int(round(rx + 2)), int(round(ry + 2))
        y0, y1, x0, x1 = max(0, cy - Ry - 4), min(H, cy + Ry + 5), max(0, cx - Rx - 4), min(W, cx + Rx + 5); z = rgb[y0:y1, x0:x1].reshape(-1, 3).astype(int)
        ok = (z.max(1) > 95) & ~((z.min(1) > 190) & (z.max(1) - z.min(1) < 50)); piel = np.median(z[ok], 0) if ok.sum() > 5 else np.array([230, 190, 150])
        osc = z[z.max(1) < 80]; linea = tuple(int(v) for v in (np.median(osc, 0) if len(osc) > 3 else (40, 25, 25)))
        m = np.zeros((H, W), np.uint8); cv2.ellipse(m, (cx, cy), (Rx, Ry), 0, 0, 360, 255, -1)
        if grado == 1: m[cy:] = 0
        rgb[m > 0] = piel.astype(np.uint8)
        g = 1 if ry < 4.5 else 2; linea = linea if g == 2 else tuple(int(v * 0.45) for v in piel)
        if grado == 1: cv2.line(rgb, (cx - Rx + 1, cy), (cx + Rx - 1, cy), linea, g)
        elif g == 1: cv2.line(rgb, (cx - Rx + 1, cy + 1), (cx + Rx - 1, cy + 1), linea, 1)
        else: cv2.ellipse(rgb, (cx, cy), (Rx, max(2, Ry // 2)), 0, 10, 170, linea, 2)
    out = im.copy(); out[..., :3] = np.where(im[..., 3:4] > 127, rgb, im[..., :3]); return out


def proceso(i, rev=None):
    o = os.path.join(orig, f'pnj_{i}.png'); meta_o = os.path.join(orig, f'pnj_{i}.json')
    if not os.path.exists(o): os.makedirs(orig, exist_ok=True); shutil.copy(os.path.join(src, f'pnj_{i}.png'), o); shutil.copy(os.path.join(src, f'pnj_{i}.json'), meta_o)
    hoja = cv2.cvtColor(cv2.imread(o, cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype(np.float32); meta = json.load(open(meta_o)); aj = AJ.get(i, {})
    H, W = hoja.shape[0], hoja.shape[1] // 2
    def amplia(f): g = np.zeros((H + MARGEN, W + 2 * MARGEN, 4), np.float32); g[MARGEN:, MARGEN:MARGEN + W] = f; return g
    a, b = amplia(hoja[:, :W]), amplia(hoja[:, W:2 * W]); H2, W2 = a.shape[:2]; m = a[..., 3] > 127; ys = np.nonzero(m.any(1))[0]; y0 = ys[0]; alto = ys[-1] - y0 + 1
    # boca: donde difieren los dos fotogramas
    d = (np.abs(a[..., :3] - b[..., :3]).mean(2) > 14) & m; d[y0 + int(alto * 0.5):] = False; hay_boca = d.sum() > 6
    if hay_boca:
        yy, xx = np.nonzero(d); by0, by1, bx0, bx1 = yy.min(), yy.max() + 1, xx.min(), xx.max() + 1; bcx = (bx0 + bx1) / 2
        osc = d & (b[..., :3].mean(2) < a[..., :3].mean(2) - 25); 
        if osc.sum() < 4: osc = d
        oy, ox = np.nonzero(osc); ccx, ccy = ox.mean(), oy.mean(); M = np.array([[0.62, 0, ccx * 0.38], [0, 0.5, ccy * 0.5]], np.float32)
        peq = cv2.warpAffine(b, M, (b.shape[1], b.shape[0]), flags=cv2.INTER_LINEAR); mk = cv2.warpAffine(cv2.dilate(osc.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32), M, (b.shape[1], b.shape[0])) > 0.4
        media = a.copy(); media[..., :3] = np.where(mk[..., None] & m[..., None], peq[..., :3], a[..., :3])
    else: media = a; by0 = None; by1 = y0 + int(alto * 0.17); bcx = np.nonzero(m[y0:y0 + int(alto * 0.2)].any(0))[0].mean()
    eo = aj.get('ojos'); lista = [] if eo is False else ([tuple(e) for e in eo] if eo else (ojos(a, y0, alto, by0 if hay_boca else None, bcx, True) or ojos(a, y0, alto, by0 if hay_boca else None, bcx)))
    if eo and eo is not True: lista = [(e[0] + MARGEN, e[1] + MARGEN, e[2], e[3]) for e in eo]
    quietos = [a, cierra(a, lista, 1), cierra(a, lista, 2)] if lista else [a]
    fc = os.path.join(orig, 'cerrado', f'pnj_{i}.png')
    if os.path.exists(fc) and aj.get('cerrado') is not False:  # ojos cerrados pintados (edición FLUX): solo se toma lo que cambia en la cabeza
        c = amplia(cv2.cvtColor(cv2.imread(fc, cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype(np.float32)[:H, :W])
        dd = (np.abs(c[..., :3] - a[..., :3]).sum(2) > 45) & m; dd[y0 + int(alto * (0.36 if 'cuello' not in aj else aj['cuello'] + 0.05)):] = False
        dd = cv2.dilate(dd.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & m & ~((c[..., 0] - c[..., 1] > 60) & (c[..., 2] - c[..., 1] > 50))
        cc = a.copy(); cc[dd, :3] = c[dd, :3]; quietos = [a, cc, cc]; print(f'{i}: cerrado pintado, {dd.sum()} px')
    # esqueleto mínimo: cuerpo y cabeza (todo lo que queda por encima del cuello, cerca del eje de la cara)
    cuello = y0 + aj['cuello'] * alto if 'cuello' in aj else min(by1 + alto * 0.045, y0 + alto * 0.45); YY, XX = np.mgrid[0:H2, 0:W2].astype(np.float32)
    cab = suave(cuello + alto * 0.02, cuello - alto * 0.02, YY) * (1 - suave(alto * 0.2, alto * 0.3, np.abs(XX - bcx)))
    if 'cabeza_zona' in aj:  # polígono (coordenadas de la hoja original) que limita la cabeza: deja fuera el atrezo que queda detrás (respaldo del sillón)
        z = np.zeros((H2, W2), np.uint8); cv2.fillPoly(z, [np.array(aj['cabeza_zona'], np.int32) + MARGEN], 255)
        cab = cab * cv2.GaussianBlur(z.astype(np.float32) / 255, (0, 0), 3)
    if aj.get('cabeza') is False: cab = cab * 0
    fijo = aj.get('fijo', False)  # sentado con atrezo propio (sillón, banqueta, taburete) o sobre un asiento del fondo: el cuerpo no se ladea
    giro = aj.get('giro', 3.5 if (sum(map(ord, i)) % 2) else -3.5); pie = (W2 / 2, H2)
    def pose(im, p, boca_abre):
        k = Capa(im, celda=4); k.pesos({'cuerpo': 1 - cab, 'cabeza': cab})
        R = tr(pie, 0) if fijo else tr(pie, 0, sy=1 + 0.012 * p, ciz=-0.012 * p * np.sign(giro)); C = R @ tr((bcx, cuello), giro * p - 0.6 * boca_abre * np.sign(giro), dy=-1.5 * p - 0.9 * boca_abre)
        l = np.zeros((H2, W2, 4), np.float32); k.dibuja({'cuerpo': R, 'cabeza': C}, l); al = l[..., 3:4]
        r = np.dstack([np.where(al > 1, l[..., :3] / np.maximum(al, 1) * 255, 0), al])
        if fijo: r = np.where((cab < 0.01)[..., None], im, r)  # lo que no es cabeza queda idéntico al píxel: muebles y cuerpo quietos
        return r
    if hay_boca: bocas = [a, media, b]
    else:
        bocas = [a, a.copy(), a.copy()]
        if len(lista) == 2 and aj.get('boca') is not False:
            (x1, y1, _, _), (x2, y2, _, _) = lista; dio = abs(x2 - x1); bx, byy = aj.get('boca', [(x1 + x2) / 2 - MARGEN, (y1 + y2) / 2 + dio * 1.05 - MARGEN]); bx += MARGEN; byy += MARGEN
            for n in (1, 2):
                rgb = np.ascontiguousarray(bocas[n][..., :3]).astype(np.uint8); rx, ry = max(2, int(dio * 0.2)), max(1, int(dio * (0.08, 0.2)[n - 1]))
                cv2.ellipse(rgb, (int(bx), int(byy)), (rx + 1, ry + 1), 0, 0, 360, (45, 22, 22), -1); cv2.ellipse(rgb, (int(bx), int(byy)), (max(1, rx - 1), max(1, ry - 1)), 0, 0, 360, (120, 40, 42), -1)
                bocas[n][..., :3] = np.where(m[..., None], rgb, bocas[n][..., :3])
    habla = [pose(f, p, n * (1 if hay_boca else 2.2)) for p in (0, 1) for n, f in enumerate(bocas)]
    cuadros = quietos + habla; out = np.zeros((H2, W2 * len(cuadros), 4), np.float32)
    for n, c in enumerate(cuadros): out[:, n * W2:(n + 1) * W2] = c
    out[..., 3] = np.where(out[..., 3] > 127, 255, 0)
    cv2.imwrite(os.path.join(src, f'pnj_{i}.png'), cv2.cvtColor(np.clip(out, 0, 255).astype(np.uint8), cv2.COLOR_RGBA2BGRA))
    nq, nb = len(quietos), len(bocas)
    anims = {'quieto': {'fila': 0, 'col': 0, 'n': nq, **({'parpadeo': True} if nq > 1 else {}), 'gesto': nq + nb}, 'hablar': {'fila': 0, 'col': nq, 'n': 2 * nb, 'bocas': nb}}
    json.dump({**{k: v for k, v in meta.items() if k not in ('fw', 'fh', 'anims')}, 'fw': W2 / K, 'fh': H2 / K, **({'respira': aj['respira']} if 'respira' in aj else {}), 'anims': anims}, open(os.path.join(src, f'pnj_{i}.json'), 'w'))
    if rev:
        v = out.copy(); al = v[..., 3:4] / 255; v = (v[..., :3] * al + np.array([90, 90, 110]) * (1 - al)).astype(np.uint8)
        cab_ = v[y0 - 4:int(min(H2, cuello + alto * 0.08))]; z = 3 if cab_.shape[0] < 110 else 2
        cv2.imwrite(os.path.join(rev, f'{i}.png'), cv2.resize(cab_, None, fx=z, fy=z, interpolation=cv2.INTER_NEAREST)[..., ::-1])
    return len(lista), hay_boca


if __name__ == '__main__':
    rev = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else None
    if rev: os.makedirs(rev, exist_ok=True)
    usados = sorted(set(re.findall(r'"arte": *"pnj_([a-z_0-9]+)"', ' '.join(open(f).read() for f in glob.glob(os.path.join(raiz, 'public', 'datos', 'pantallas', '*.json'))))))
    for i in sys.argv[2:] or usados:
        n, bo = proceso(i, rev); print(f'{i}: ojos {n}, boca {"sí" if bo else "no"}')
