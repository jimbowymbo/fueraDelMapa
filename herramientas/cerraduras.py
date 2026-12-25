"""Piezas de las Cerraduras que se abren (pantallas cerradura1, cerradura2 y cerradura3, campo «disco»): el disco recortado del fondo, la cámara
que queda detrás y lo que se mete, se deja o se recoge en cada una. Todo sale en índices de la paleta de su fondo.
Uso: python3 herramientas/cerraduras.py   (tras «npm run arte», por los iconos; escribe arte-manual/capa_cerradura*.png/.json)"""
import json, math, os
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = os.path.join(RAIZ, 'arte-manual')
CERROJOS = [(601.5, 200), (681, 200), (738.5, 255), (738.5, 336.5), (682, 393), (601.5, 393), (546, 336.5), (546, 255)]
S = 4                                  # sobremuestreo
TINTA = (24, 16, 24)

def carga(pantalla, fondo_id, cx, cy, r):
    global PANT, CX, CY, R, pal, fondo, L, x0, y0, dentro
    PANT, CX, CY, R, L = pantalla, cx, cy, r, 280
    pal = np.array(json.load(open(f'{M}/{fondo_id}.pal.json')), float); fondo = np.array(Image.open(f'{M}/{fondo_id}.png').convert('L'))
    x0, y0 = round(CX - L / 2), round(CY - L / 2); yy, xx = np.mgrid[0:L, 0:L]; dentro = np.hypot(xx + x0 + .5 - CX, yy + y0 + .5 - CY) <= R
def guarda(nombre, idx):
    h, w = idx.shape; W, H = -(-w // 4) * 4, -(-h // 4) * 4
    t = np.zeros((H, W), np.uint8); t[:h, :w] = idx
    Image.fromarray(t).save(f'{M}/capa_{PANT}_{nombre}.png')
    json.dump({'x': 0, 'y': 0, 'base': 0}, open(f'{M}/capa_{PANT}_{nombre}.json', 'w'))
def cuantiza(rgba):
    """RGBA grande -> índices a tamaño real con el color más parecido de la paleta (0 = transparente)."""
    im = rgba.resize((rgba.width // S, rgba.height // S), Image.BOX); a = np.array(im).astype(float)
    p = a[..., :3].reshape(-1, 1, 3); peso = np.array([0.3, 0.59, 0.11]) ** 0.5
    i = np.concatenate([(((q - pal[None]) * peso) ** 2).sum(-1).argmin(-1) for q in np.array_split(p, 40)]).reshape(a.shape[:2]) + 1
    return np.where(a[..., 3] > 127, i, 0).astype(np.uint8)
def icono(nombre):
    """Icono de la bolsa en RGBA, para que el objeto se vea igual en la escena."""
    A = os.path.join(RAIZ, 'public', 'arte'); i = json.load(open(f'{A}/manifiesto.json'))['iconos']['indice'][nombre] * 64; p = json.load(open(f'{A}/paleta.json'))
    p = np.array(p if isinstance(p, list) else next(iter(p.values())))[:, :3]; a = np.array(Image.open(f'{A}/iconos.png').convert('L'))[:, i:i + 64]
    return Image.fromarray(np.dstack([p[a], np.where(a > 0, 255, 0)]).astype(np.uint8), 'RGBA')
def pol(d, pts, color, borde=S * 2): d.polygon(pts, fill=color); d.line(list(pts) + [pts[0], pts[1]], fill=TINTA, width=borde, joint='curve')
def mezcla(a, b, t): return tuple(int(x + (y - x) * t) for x, y in zip(a, b))

def ruido(shape, sigma, rnd):
    """Ruido suave de media 0 y desviación 1 (manchas de la piedra)."""
    r = cv2.GaussianBlur(rnd.normal(size=shape).astype(np.float32), (0, 0), sigma)
    return r / (r.std() + 1e-6)

def sala_pintada(T, C, suelo, tam):
    """Sala del fondo del túnel pintada a mano por código: sillares con color propio, filos, grietas y manchas; suelo de losas con perspectiva;
    haz de luz con degradado, sombra y peana tallada con molduras y sombreado."""
    rnd = np.random.RandomState(11); W, H = tam; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    mz = lambda a, b, t: np.asarray(a, np.float32) + (np.asarray(b, np.float32) - np.asarray(a, np.float32)) * t[..., None]
    img = np.zeros((H, W, 3), np.float32); ys = suelo
    # --- pared de sillares: cada uno con su tono, más claros hacia el haz de luz
    pared = Image.new('RGB', tam, T['junta']); dp = ImageDraw.Draw(pared); sil = []
    for f in range(9):
        y1 = ys - (f + 1) * 17 * S; sh = 17 * S
        for g in range(-6, 7):
            ancho = int(32.4 * S); xa = C + (g * 34 + (17 if f % 2 else 0)) * S
            sil.append((xa, y1, xa + ancho, y1 + sh - int(1.4 * S)))
    tono = np.zeros((H, W), np.float32); borde = np.zeros((H, W), np.float32)
    for (xa, y1, xb, y2) in sil:
        t = rnd.uniform(-.18, .18); tono[int(max(y1, 0)):int(max(y2, 0)), int(max(xa, 0)):int(max(xb, 0))] = t
        borde[int(max(y1, 0)):int(max(y1 + 2.2 * S, 0)), int(max(xa, 0)):int(max(xb, 0))] = 1       # filo iluminado arriba
        borde[int(max(y2 - 2.6 * S, 0)):int(max(y2, 0)), int(max(xa, 0)):int(max(xb, 0))] = -1       # sombra abajo
        borde[int(max(y1, 0)):int(max(y2, 0)), int(max(xa, 0)):int(max(xa + 1.8 * S, 0))] += .6
    junta = np.ones((H, W), np.float32)
    for (xa, y1, xb, y2) in sil: junta[int(max(y1, 0)):int(max(y2, 0)), int(max(xa, 0)):int(max(xb, 0))] = 0
    dist = np.clip(np.hypot((xx - C) / S, (yy - (C - 22 * S)) / S) / 100, 0, 1)
    luz = 1 - dist ** 1.2; base = mz(T['pared'][1], T['pared'][0], np.clip(luz * 1.05, 0, 1))
    mancha = ruido((H, W), 7 * S, rnd) * .045 + ruido((H, W), 1.0 * S, rnd) * .045
    k = (1 + tono + mancha + borde * .10)[..., None]; img = np.clip(base * k, 0, 255)
    img = np.where(junta[..., None] > .5, np.array(T['junta'], np.float32) * (.65 + .3 * luz[..., None]), img)
    # grietas y descascarillados
    gr = Image.new('L', tam); dg = ImageDraw.Draw(gr)
    for _ in range(9):
        x, y = rnd.uniform(C - 80 * S, C + 80 * S), rnd.uniform(ys - 140 * S, ys - 10 * S); pts = [(x, y)]
        for _ in range(rnd.randint(3, 6)): x += rnd.uniform(-9, 9) * S; y += rnd.uniform(3, 11) * S; pts.append((x, y))
        dg.line(pts, fill=255, width=int(1.1 * S), joint='curve')
    gr = np.array(gr.filter(ImageFilter.GaussianBlur(.5 * S))).astype(np.float32)[..., None] / 255
    img = img * (1 - .55 * gr) + np.array(TINTA, np.float32) * .55 * gr
    # --- suelo de losas con perspectiva
    sue = yy > ys; pro = np.clip((yy - ys) / (62 * S), 0, 1)
    losa = np.zeros((H, W), np.float32); fil = (np.floor((yy - ys) / (14 * S)))
    col = np.floor((xx - C) / ((14 + 22 * pro) * S) + .5 * (fil % 2))
    h = ((fil * 73 + col * 37) % 11) / 11 - .5
    suelo_c = np.array(T['suelo'], np.float32) * (1 + h[..., None] * .22 + ruido((H, W), 1.3 * S, rnd)[..., None] * .05) * (.72 + .28 * (1 - pro[..., None]))
    img = np.where(sue[..., None], suelo_c, img)
    sa = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); e = ImageDraw.Draw(sa)
    for g in range(-7, 8): e.line([C + g * 13 * S, ys, C + g * 34 * S, ys + 62 * S], fill=T['junta'], width=int(1.4 * S))
    for t in (10, 27): e.line([0, ys + t * S, W, ys + t * S], fill=T['junta'], width=int(1.4 * S))
    e.line([0, ys, W, ys], fill=TINTA, width=2 * S)
    # rodapié: sombra del muro sobre el suelo
    sombra = Image.new('L', tam); ImageDraw.Draw(sombra).rectangle([0, ys, W, ys + 6 * S], fill=110); sa.paste(Image.new('RGB', tam, TINTA), (0, 0), sombra.filter(ImageFilter.GaussianBlur(3 * S)))
    # --- haz de luz: degradado cálido que se abre hacia el suelo, y charco de luz
    haz = np.zeros((H, W), np.float32); ay = np.clip(yy / max(ys + 22 * S, 1), 0, 1); semi = (14 + 26 * ay) * S
    haz = np.where((yy <= ys + 22 * S) & (np.abs(xx - C) < semi), np.clip(1 - np.abs(xx - C) / semi, 0, 1) ** .8 * (.25 + .5 * ay), 0).astype(np.float32)
    A = np.array(sa).astype(np.float32); cal = np.array((255, 234, 150), np.float32)
    A = A * (1 - haz[..., None] * .75) + cal * haz[..., None] * .75
    pool = np.clip(1 - np.hypot((xx - C) / (44 * S), (yy - (ys + 21 * S)) / (13 * S)), 0, 1) ** .55
    A = A * (1 - pool[..., None] * .92) + np.array((252, 214, 126), np.float32) * pool[..., None] * .92
    # sombra de la peana en el suelo, hacia la izquierda y abajo
    som = np.clip(1 - np.hypot((xx - C - 8 * S) / (27 * S), (yy - (ys + 24 * S)) / (6 * S)), 0, 1) ** .7
    A = A * (1 - som[..., None] * .6) + np.array(TINTA, np.float32) * som[..., None] * .6
    sa = Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).convert('RGBA'); e = ImageDraw.Draw(sa)
    # --- peana tallada: zócalo, fuste con panel hundido y estrías, cornisa, losa superior con la muesca
    P = lambda x, y: (C + x * S, ys + y * S); cl = lambda c, t: tuple(int(max(0, min(255, v * t))) for v in c)
    pe = T['peana']; luzc, medio, oscuro = pe[3], pe[1], pe[2]
    def prisma(x0, x1, y0, y1, c, bisel=2.0):
        """Bloque visto de frente: cara con degradado de izquierda (luz) a derecha (sombra), filo claro arriba y a la izquierda, sombra abajo."""
        w, h = int((x1 - x0) * S), int((y1 - y0) * S); gx = np.linspace(1.14, .78, w)[None, :, None] * np.ones((h, 1, 1)); gy = np.linspace(1.06, .9, h)[:, None, None]
        tex = 1 + ruido((h, w), 1.0 * S, rnd)[..., None] * .05; cara = np.clip(np.array(c, np.float32) * gx * gy * tex, 0, 255).astype(np.uint8)
        blk = Image.fromarray(cara).convert('RGBA'); d2 = ImageDraw.Draw(blk); b = int(bisel * S)
        d2.rectangle([0, 0, w, b], fill=cl(c, 1.32)); d2.rectangle([0, 0, b, h], fill=cl(c, 1.22)); d2.rectangle([0, h - b, w, h], fill=cl(c, .6)); d2.rectangle([w - b, 0, w, h], fill=cl(c, .66))
        d2.rectangle([0, 0, w - 1, h - 1], outline=TINTA, width=int(1.3 * S)); sa.paste(blk, (int(C + x0 * S), int(ys + y0 * S)))
    prisma(-24, 24, 17, 24, pe[0], 1.6); prisma(-20, 20, 11, 17, medio, 1.6)                 # zócalo en dos escalones
    prisma(-15, 15, -15, 11, medio, 2.0)                                                       # fuste
    # panel hundido y estrías talladas
    e.rectangle([*P(-10, -9), *P(10, 6)], outline=cl(oscuro, .75), width=int(1.6 * S)); e.line([P(-10, 6), P(10, 6)], fill=cl(luzc, .9), width=int(1.2 * S)); e.line([P(10, -9), P(10, 6)], fill=cl(luzc, .85), width=int(1.0 * S))
    for gx_ in (-5, 0, 5): e.line([P(gx_, -7), P(gx_, 4)], fill=cl(oscuro, .85), width=int(.9 * S))
    e.polygon([P(-3, -4), P(0, -7), P(3, -4), P(0, -1)], outline=cl(luzc, 1.0), fill=cl(oscuro, .8))                 # rombo grabado
    prisma(-20, 20, -22, -15, pe[3], 1.8)                                                      # cornisa
    prisma(-17, 17, -29, -22, pe[4], 1.8)                                                      # losa superior
    e.rectangle([*P(-17, -29), *P(17, -27.6)], fill=cl(pe[4], 1.12))
    e.ellipse([C - 7 * S, ys - 27.5 * S, C + 7 * S, ys - 23 * S], fill=TINTA)                  # muesca del pasador
    e.arc([C - 7 * S, ys - 27.5 * S, C + 7 * S, ys - 23 * S], 0, 180, fill=cl(pe[4], 1.15), width=int(.8 * S))
    return sa

def camara(T):
    """Túnel corto de dovelas y, al fondo, una sala redonda con luz propia y una peana con la muesca del pasador."""
    C = L * S / 2; im = Image.new('RGBA', (L * S, L * S)); d = ImageDraw.Draw(im); rnd = np.random.RandomState(7)
    aros = [(R + 1, 0, 14), (116, -3, 14), (98, -6, 12)]; fin = (84, -8)
    def pt(r, dy, a): return (C + math.cos(a) * r * S, C + (dy + math.sin(a) * r) * S)
    for k, (r, dy, m) in enumerate(aros):
        r2, dy2 = (aros[k + 1][:2] if k + 1 < len(aros) else fin); giro = k * math.pi / m
        for j in range(m):
            a0, a1 = giro + 2 * math.pi * j / m, giro + 2 * math.pi * (j + 1) / m; am = (a0 + a1) / 2; A = np.linspace(a0, a1, 12)
            luz = 0.10 + 0.24 * k + 0.16 * math.sin(am) + rnd.uniform(-.04, .04)   # más luz abajo, donde da la de la sala
            col = mezcla(*T['tunel'], min(1, max(0, luz)))
            pol(d, [pt(r, dy, a) for a in A] + [pt(r2, dy2, a) for a in A[::-1]], col)
            filo = mezcla(col, T['filo'], .45); d.line([pt(r2 + 2.6, dy2, a) for a in A[1:-1]], fill=filo, width=int(2.4 * S))
    r, dy = fin; caja = [C - r * S, C + (dy - r) * S, C + r * S, C + (dy + r) * S]
    suelo = C + (dy + 34) * S; sala = sala_pintada(T, C, suelo, im.size)
    masc = Image.new('L', im.size); ImageDraw.Draw(masc).ellipse(caja, fill=255); im.paste(sala, (0, 0), masc); d.ellipse(caja, outline=TINTA, width=int(2.5 * S))
    d.ellipse([C - (R - 1) * S, C - (R - 1) * S, C + (R - 1) * S, C + (R - 1) * S], outline=TINTA, width=int(2.5 * S))
    idx = cuantiza(im); guarda('camara', np.where(dentro, idx, 0).astype(np.uint8))

FUEGO = dict(tunel=((58, 38, 46), (222, 142, 76)), filo=(250, 200, 112), pared=((252, 208, 118), (178, 98, 58)), junta=(122, 66, 46), suelo=(186, 108, 62),
             peana=((150, 98, 72), (172, 116, 82), (122, 76, 62), (206, 150, 102), (240, 192, 126)))
CIENAGA = dict(tunel=((40, 52, 58), (150, 142, 96)), filo=(226, 196, 116), pared=((226, 196, 112), (92, 124, 112)), junta=(58, 74, 74), suelo=(118, 122, 92),
               peana=((92, 104, 88), (122, 126, 98), (74, 88, 82), (166, 158, 112), (214, 192, 122)))
ELFICA = dict(tunel=((40, 44, 62), (150, 162, 196)), filo=(222, 232, 252), pared=((226, 232, 246), (108, 122, 162)), junta=(72, 84, 114), suelo=(148, 160, 188),
              peana=((108, 118, 144), (138, 148, 174), (88, 98, 126), (188, 198, 224), (228, 234, 250)))

# ================================================================ Segunda Cerradura
carga('cerradura2', 'fondo_enana', 641.5, 296.5, 138)
# --- disco: recorte del fondo en un cuadrado de 280 centrado en el eje, sin los ocho cerrojos (quedan sus huecos)
disco = np.where(dentro, fondo[y0:y0 + L, x0:x0 + L], 0).astype(np.uint8)
hueco = Image.new('RGBA', (L * S, L * S)); d = ImageDraw.Draw(hueco)
for x, y in CERROJOS:
    c = lambda r, dy=0: [((x - x0 + a * r) * S, (y - y0 + dy + b * r) * S) for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0))]
    pol(d, c(15.5), (96, 50, 38)); d.polygon(c(12), fill=TINTA); d.polygon(c(9, 3), fill=(52, 32, 38))
h = cuantiza(hueco); disco = np.where(h > 0, h, disco); guarda('disco', disco)

# --- un cerrojo suelto (el primero, tal como está pintado)
x, y = CERROJOS[0]; n = 32; bx, by = round(x - n / 2), round(y - n / 2); yy, xx = np.mgrid[0:n, 0:n]
rombo = np.abs(xx + bx + .5 - x) + np.abs(yy + by + .5 - y) <= 15.5
guarda('cerrojo', np.where(rombo, fondo[by:by + n, bx:bx + n], 0).astype(np.uint8))

# --- pasador metido en el ojo, visto de frente: cabeza redonda de acero negro con su travesaño
n = 64; im = Image.new('RGBA', (n * S, n * S)); d = ImageDraw.Draw(im); q = lambda *v: [t * S for t in v]
d.rounded_rectangle(q(26, 4, 38, 60), 6 * S, fill=(58, 52, 66), outline=TINTA, width=2 * S); d.line(q(30, 9, 30, 55), fill=(122, 116, 126), width=2 * S)
d.ellipse(q(16, 16, 48, 48), fill=(66, 60, 74), outline=TINTA, width=2 * S); d.arc(q(20, 20, 44, 44), 170, 290, fill=(150, 142, 146), width=3 * S)
d.ellipse(q(26, 26, 38, 38), fill=(40, 34, 46), outline=TINTA, width=int(1.5 * S)); guarda('pasador', cuantiza(im))

camara(FUEGO)

# ================================================================ Primera Cerradura
carga('cerradura1', 'fondo_cerradura1', 643.5, 317.5, 137.5)
guarda('disco', np.where(dentro, fondo[y0:y0 + L, x0:x0 + L], 0).astype(np.uint8))
camara(CIENAGA)
def objeto(nombre, ico, lado, giro=0):
    im = icono(ico).rotate(giro, Image.BICUBIC, expand=True); im = im.crop(im.getbbox()); e = lado / max(im.size)
    guarda(nombre, cuantiza(im.resize((round(im.width * e) * S, round(im.height * e) * S), Image.LANCZOS)))
objeto('mapa', 'mapa_nadaquever', 68)      # la hoja apoyada en la bandeja
objeto('pasador', 'llave_cienaga', 58, 52)  # el pasador, de pie sobre la peana

# ================================================================ Tercera Cerradura (solo se abre el plato de cristales; el aro de bronce queda de marco)
carga('cerradura3', 'fondo_elficas', 646.7, 313, 120)
guarda('disco', np.where(dentro, fondo[y0:y0 + L, x0:x0 + L], 0).astype(np.uint8))
camara(ELFICA)
objeto('pasador', 'llave_olvidanza', 58, 52)
print('piezas escritas')
