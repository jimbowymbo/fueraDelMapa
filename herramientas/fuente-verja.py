# Arte por código del jardín y la avenida (0 $): agua que corre, pájaro que sale volando y verja de plata cerrada.
# Usa los fondos ya paletizados de arte-manual/ y escribe capas con la misma paleta. Se ejecuta una vez, desde la raíz:
#   python3 herramientas/fuente-verja.py      (parte de los PNG sin retocar: `git checkout` antes de repetirlo)
import json, math
import numpy as np, cv2
from PIL import Image, ImageDraw

R = 'arte-manual/'
lee = lambda n: np.array(Image.open(R + n + '.png').convert('L'))
# el índice i de un PNG es el color pal[i-1] (el 0 es transparente)
def pal(n): return np.array([[0, 0, 0]] + json.load(open(R + n + '.pal.json')), np.int32)
def rgb(ix, p): return p[np.minimum(ix, len(p) - 1)].astype(np.uint8)
def cuantiza(img, p):
    d = ((img[:, :, None, :].astype(np.int32) - p[None, None, 1:, :]) ** 2).sum(-1)
    return (d.argmin(-1) + 1).astype(np.uint8)
def guarda(n, ix, x, y, **meta):
    Image.fromarray(ix, 'L').save(R + n + '.png')
    json.dump({'x': x, 'y': y, **meta}, open(R + n + '.json', 'w'))
def mascara(tam, pol):
    m = Image.new('L', tam, 0); ImageDraw.Draw(m).polygon(pol, fill=255); return np.array(m)

# ---------------------------------------------------------------- jardín: el pájaro sale del fondo y pasa a ser una pieza
pj = pal('fondo_jardin'); fondo = lee('fondo_jardin')
C = lambda x, y: (470 + x / 3, 160 + y / 3)   # coordenadas del recorte ×3 con el que se calcó
pol = [C(*q) for q in [(652,440),(694,434),(722,455),(765,438),(788,402),(828,398),(854,426),(832,442),(830,492),(806,524),(798,545),(805,556),(740,558),(736,524),(702,500),(662,465)]]
mp = mascara((1280, 800), pol); mp0 = mp
limpio = cv2.inpaint(rgb(fondo, pj), mp, 5, cv2.INPAINT_TELEA)
# se trae follaje de la derecha (el inpintado solo deja una mancha gris)
mz = cv2.GaussianBlur(cv2.dilate(mp, np.ones((3, 3), np.uint8)).astype(np.float32) / 255, (0, 0), 1.5)[..., None]
limpio = (limpio * (1 - mz) + np.roll(rgb(fondo, pj), (0, -86), (0, 1)) * mz).astype(np.uint8)
mp = cv2.dilate(mp, np.ones((5, 5), np.uint8))
im = Image.fromarray(limpio); d = ImageDraw.Draw(im)
d.line([C(700,541), C(740,548), C(775,556), C(803,566)], fill=(52,44,44), width=2)   # borde del plato bajo las patas
limpio = np.array(im); q = cuantiza(limpio, pj)
sin = np.where(mp > 0, q, fondo).astype(np.uint8)
bx, by, bw, bh = 688, 292, 68, 56
pieza = np.where(mp0 > 0, fondo, 0)[by:by+bh, bx:bx+bw].astype(np.uint8)
guarda('capa_jardin_pajaro', pieza, bx // 4, by // 4, base=146)
Image.fromarray(sin, 'L').save(R + 'fondo_jardin.png')
m = json.load(open(R + 'capa_jardin_o0.json')); capa = lee('capa_jardin_o0')
ox, oy = m['x'] * 4, m['y'] * 4; h, w = capa.shape
trozo = mp[oy:oy+h, ox:ox+w] > 0
capa[trozo & (capa > 0)] = sin[oy:oy+h, ox:ox+w][trozo & (capa > 0)]
Image.fromarray(capa, 'L').save(R + 'capa_jardin_o0.png')

# Vuelo: 4 aleteos (arriba, medio, abajo, medio) de 64×48, mirando a la derecha, con los colores del pájaro posado
def cer(c): return tuple(int(v) for v in pj[1:][((pj[1:] - c) ** 2).sum(1).argmin()])
tinta, lomo, ala, pecho, pico = cer((48,38,38)), cer((112,88,76)), cer((84,66,62)), cer((226,206,170)), cer((206,150,90))
S = 4; hoja = Image.new('RGBA', (64 * 4, 48), (0, 0, 0, 0))
for i, a in enumerate([-1.0, -0.2, 0.85, 0.1]):
    f = Image.new('RGBA', (64 * S, 48 * S), (0, 0, 0, 0)); d = ImageDraw.Draw(f)
    P = lambda l: [(x * S, y * S) for x, y in l]
    E = lambda x0, y0, x1, y1, c: d.ellipse([x0*S, y0*S, x1*S, y1*S], fill=c, outline=tinta, width=2*S)
    def pluma(dx, c): d.polygon(P([(26+dx,25), (19+dx,25+a*17), (31+dx,25+a*13), (40+dx,26)]), fill=c, outline=tinta, width=2*S)
    pluma(7, ala)                                                   # ala de atrás
    d.polygon(P([(22,27), (5,21), (8,27), (4,31), (22,32)]), fill=ala, outline=tinta, width=2*S)  # cola
    E(17, 21, 46, 37, lomo); d.chord([22*S, 22*S, 45*S, 36*S], 0, 160, fill=pecho)
    E(36, 14, 52, 30, lomo); d.chord([39*S, 17*S, 51*S, 29*S], 10, 150, fill=pecho)
    d.polygon(P([(50,19), (60,22), (50,25)]), fill=pico, outline=tinta, width=S)
    d.ellipse([44*S, 18*S, 48*S, 22*S], fill=tinta)
    pluma(0, ala)
    f = f.resize((64, 48), Image.LANCZOS); hoja.paste(f, (64 * i, 0))
a = np.array(hoja); ix = np.where(a[:, :, 3] > 110, cuantiza(a[:, :, :3], pj), 0).astype(np.uint8)
guarda('capa_jardin_vuelo', ix, 0, 0, base=190)

# ---------------------------------------------------------------- jardín: el agua corre (8 fotogramas sobre el chorro dibujado)
blanco, claro, sombra = cer((255,252,236)), cer((246,234,200)), cer((132,122,112))
def bez(p, t):
    p = [np.array(q, float) for q in p]
    while len(p) > 1: p = [p[k] * (1 - t) + p[k+1] * t for k in range(len(p) - 1)]
    return p[0]
# (puntos de control en el recorte ×3, gotas en el arco, grosor)
ARCOS = [([(455,500),(400,60),(190,200),(160,630)], 6, 3), ([(560,500),(600,20),(850,200),(888,755)], 6, 3),
         ([(490,500),(440,-60),(432,390)], 3, 2), ([(535,500),(575,-60),(590,250)], 3, 2),
         ([(505,500),(420,180),(362,275)], 2, 2), ([(525,500),(590,160),(675,218)], 2, 2),
         ([(280,548),(238,560),(226,808)], 3, 3), ([(755,548),(798,590),(798,852)], 3, 3),
         ([(130,672),(130,800)], 2, 2), ([(705,715),(707,862)], 2, 2), ([(795,905),(798,975)], 1, 2)]
X0, Y0, W, H, N = 508, 180, 272, 348, 8
tira = np.zeros((H, W * N), np.uint8)
for fr in range(N):
    f = Image.new('P', (W, H), 0); d = ImageDraw.Draw(f); t0 = fr / N
    L = lambda x, y: (470 + x / 3 - X0, 160 + y / 3 - Y0)
    for pts, n, g in ARCOS:
        for k in range(n):
            t = (k + t0) / n
            tr = [L(*bez(pts, max(0, t - 0.11 + 0.11 * j / 5))) for j in range(6)]
            d.line([(x + 1, y + 1) for x, y in tr], fill=sombra, width=g)
            d.line(tr, fill=claro, width=g)
            x, y = tr[-1]; d.ellipse([x - g * 0.8, y - g * 0.8, x + g * 0.8, y + g * 0.8], fill=blanco)
    for cx, cy, fase in [(150,1085,0), (900,1080,0.5), (235,1062,0.3), (795,1070,0.8)]:   # salpicaduras y ondas en la pila
        t = (t0 + fase) % 1; x, y = L(cx, cy); rx = 4 + 15 * t
        d.arc([x - rx, y - rx * 0.3, x + rx, y + rx * 0.3], 0, 360, fill=blanco if t < 0.6 else claro, width=2 if t < 0.5 else 1)
        for s in (-1, 1):
            gx, gy = x + s * 11 * t, y - 26 * t * (1 - t) - 2
            d.ellipse([gx - 1.5, gy - 1.5, gx + 1.5, gy + 1.5], fill=blanco)
    for k, cx in enumerate([430,460,485,515,545,570,600]):   # penacho del surtidor
        t = (t0 + k * 0.37) % 1; x, y = L(cx + (cx - 515) * t * 0.5, 505 - 130 * 4 * t * (1 - t) - 20)
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=blanco)
    tira[:, W * fr:W * (fr + 1)] = np.array(f)
guarda('capa_jardin_agua', tira, X0 // 4, Y0 // 4, base=145)

# ---------------------------------------------------------------- avenida: verja cerrada
pa = pal('fondo_avenida'); av = lee('fondo_avenida'); hojav = lee('capa_avenida_verja'); mv = json.load(open(R + 'capa_avenida_verja.json'))
vx, vy = mv['x'] * 4, mv['y'] * 4; h, w = hojav.shape
hierro = np.zeros((800, 1280), np.uint8); hierro[vy:vy+h, vx:vx+w] = (hojav > 0) * 255
col = rgb(av, pa)
pie = mascara((1280, 800), [(888,578), (1004,562), (1008,584), (893,606)]) > 0   # el bajo de la hoja que la capa no recoge
bajo = pie & (col.astype(int).sum(-1) < 230); hierro[bajo] = 255
# el filo de tinta que rodea el hierro también se va
tocado = cv2.dilate(hierro, np.ones((5, 5), np.uint8))
tocado[:, 1010:] &= hierro[:, 1010:]   # el pilar no se toca
vacio = cv2.inpaint(col, tocado, 4, cv2.INPAINT_TELEA)
# Por encima de la hoja cerrada y por debajo de ella, el inpintado deja manchas: se trae bosque y pavimento de al lado
def clona(pol, dx, dy):
    m = cv2.dilate(mascara((1280, 800), pol), np.ones((9, 9), np.uint8)); m[:, 1012:] = 0
    ys, xs = np.nonzero(m); centro = (int(xs.min() + xs.max() + 1) // 2, int(ys.min() + ys.max() + 1) // 2)
    otro = np.roll(col, (-dy, -dx), (0, 1))
    return cv2.seamlessClone(otro, vacio, m, centro, cv2.NORMAL_CLONE)   # iguala la luz en los bordes
PARCHES = [[(880,234), (956,240), (982,285), (1006,315), (1006,348), (882,350)], [(880,506), (1000,582), (1008,592), (996,612), (880,612)]]
vacio = clona(PARCHES[0], -132, 0)
vacio = clona(PARCHES[1], -128, 44)
# Hoja cerrada: la misma hoja, proyectada del pilar derecho al poste pequeño
src = np.float32([(890,262), (1006,345), (1006,578), (890,600)])
dst = np.float32([(877,330), (1011,345), (1011,578), (877,503)])
H_ = cv2.getPerspectiveTransform(src, dst)
rec = cv2.dilate(hierro, np.ones((3, 3), np.uint8))
rec[(hierro == 0) & (col.astype(int).sum(-1) > 270)] = 0   # del margen solo el trazo oscuro
al = cv2.warpPerspective(rec, H_, (1280, 800), flags=cv2.INTER_LINEAR)
ce = cv2.warpPerspective(col, H_, (1280, 800), flags=cv2.INTER_LINEAR)
final = vacio.copy(); final[al > 110] = ce[al > 110]
usa = (tocado > 0) | (al > 110)
for pol in PARCHES: usa |= cv2.dilate(mascara((1280, 800), pol), np.ones((13, 13), np.uint8)) > 0
usa[:, 1012:] &= tocado[:, 1012:] > 0
gozne = (hierro > 0) & (np.arange(1280)[None, :] >= 1005); final[gozne] = col[gozne]; usa |= gozne
cer_ix = np.where(usa, cuantiza(final, pa), 0).astype(np.uint8)
ys, xs = np.nonzero(usa); x0, y0, x1, y1 = xs.min() // 4 * 4, ys.min() // 4 * 4, (xs.max() // 4 + 1) * 4, (ys.max() // 4 + 1) * 4
guarda('capa_avenida_verja_cerrada', cer_ix[y0:y1, x0:x1], int(x0) // 4, int(y0) // 4, base=125)
prev = col.copy(); prev[usa] = pa[cer_ix[usa]]; Image.fromarray(prev).crop((760, 200, 1100, 640)).resize((1020, 1320)).save('/tmp/w/verja.png')
j = rgb(sin, pj); ag = tira[:, :W]; r = j[Y0:Y0+H, X0:X0+W]; r[ag > 0] = pj[ag[ag > 0]]
Image.fromarray(j).crop((470,160,830,560)).resize((1080,1200)).save('/tmp/w/agua.png')
v = np.full((48, 256, 3), 220, np.uint8); v[ix > 0] = pj[ix[ix > 0]]; Image.fromarray(v).resize((1024,192), 0).save('/tmp/w/vuelo.png')
