# Taller de dados: tubería, rueda hidráulica y correa que mueven el torno. Parada en seco y girando con agua. Desde la raíz:
#   python3 herramientas/rueda.py
import json, math
from PIL import Image, ImageDraw
R = 'arte-manual/'
X0, Y0, W, H, N, S = 396, 320, 232, 288, 8, 4
PAL = [[30, 20, 24], [86, 56, 44], [134, 92, 64], [184, 138, 94], [52, 56, 72], [104, 112, 132], [44, 108, 196], [112, 184, 244], [226, 248, 255], [70, 44, 40]]
TINTA, M1, M2, M3, H1, H2, A1, A2, A3, CUERO = range(1, 11)
C, RAD, EJE = (486, 504), 78, (588, 410)
def dibuja(f, agua):
    im = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(im)
    q = lambda x, y: ((x - X0) * S, (y - Y0) * S)
    linea = lambda pts, c, g: d.line([q(*p) for p in pts], fill=c, width=int(g * S), joint='curve')
    disco = lambda x, y, r, c, o=None, g=0: d.ellipse([*q(x - r, y - r), *q(x + r, y + r)], fill=c, outline=o, width=g * S)
    t = f / N
    def cano(pts, g):
        linea(pts, TINTA, g + 6); linea(pts, H1, g); linea([(x - 4, y) for x, y in pts[:2]], H2, 4)
    # tubería: baja pegada a la columna y vierte sobre la rueda
    cano([(436, 320), (436, 394), (446, 406), (506, 406)], 20)
    for y in (336, 372): linea([(422, y), (450, y)], TINTA, 9); linea([(424, y), (448, y)], H2, 4)
    linea([(506, 391), (506, 421)], TINTA, 9); linea([(506, 393), (506, 419)], H2, 4)
    # pie de la rueda
    for dx in (-52, 52): linea([(C[0], C[1]), (C[0] + dx, 596)], TINTA, 17); linea([(C[0], C[1]), (C[0] + dx, 596)], M1, 11)
    # rueda: aro doble, radios y cangilones
    giro = t * math.pi / 4 if agua else 0
    for r, g, c in ((RAD, 15, TINTA), (RAD, 9, M2), (RAD - 22, 11, TINTA), (RAD - 22, 6, M1)):
        d.ellipse([*q(C[0] - r, C[1] - r), *q(C[0] + r, C[1] + r)], outline=c, width=g * S)
    for k in range(8):
        a = giro + k * math.pi / 4; u = (math.cos(a), math.sin(a)); n = (-u[1], u[0])
        p = lambda r, s=0: (C[0] + u[0] * r + n[0] * s, C[1] + u[1] * r + n[1] * s)
        linea([p(8), p(RAD - 4)], TINTA, 11); linea([p(8), p(RAD - 4)], M2, 6)
        pala = [p(RAD - 4, -9), p(RAD + 14, -9), p(RAD + 14, 9), p(RAD - 4, 9)]
        d.polygon([q(*v) for v in pala], fill=M3, outline=TINTA, width=2 * S)
    disco(*C, 19, M2, TINTA, 3); disco(*C, 7, H2, TINTA, 2)
    # correa de la rueda al engranaje del torno
    ang = math.atan2(EJE[1] - C[1], EJE[0] - C[0]); nx, ny = -math.sin(ang), math.cos(ang)
    for s in (-1, 1):
        a, b = (C[0] + nx * 15 * s, C[1] + ny * 15 * s), (EJE[0] + nx * 13 * s, EJE[1] + ny * 13 * s)
        linea([a, b], TINTA, 10); linea([a, b], CUERO, 6)
        if agua:
            for k in range(5):
                u = (k + (t if s < 0 else 1 - t)) / 5; v = min(1, u + .07)
                linea([(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), (a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v)], M3, 3)
    disco(*EJE, 15, H1, TINTA, 3); disco(*EJE, 5, H2)
    # canaleta del suelo
    d.polygon([q(*v) for v in [(404, 584), (584, 584), (592, 604), (398, 604)]], fill=M1, outline=TINTA, width=3 * S)
    d.polygon([q(*v) for v in [(414, 589), (576, 589), (580, 597), (410, 597)]], fill=A1 if agua else TINTA)
    if agua:
        cae = [(512, 408), (528, 416), (538, 434), (543, 470), (546, 520), (546, 590)]
        linea(cae, TINTA, 19); linea(cae, A1, 14); linea(cae, A2, 9)
        for k in range(9):                                   # brillos que bajan por el chorro
            u = ((k + t) / 9) * (len(cae) - 1); i = int(u); v = u - i
            x, y = cae[i][0] + (cae[i + 1][0] - cae[i][0]) * v, cae[i][1] + (cae[i + 1][1] - cae[i][1]) * v
            linea([(x - 2, y - 6), (x - 2, y + 4)], A3, 4)
        for k in range(10):                                  # salpicaduras abajo y gotas de las palas
            u = (t + k * .31) % 1; x = 546 + (k - 4.5) * 9 * (.3 + u); y = 588 - 34 * u * (1 - u) * 4 * (.5 + (k % 3) * .3)
            disco(x, y, 3.5 * (1 - u) + 1, A3 if k % 2 else A2)
            disco(404 + (k * 13) % 40, 530 + 56 * ((t + k * .17) % 1), 2, A2)
        for k in range(6): linea([(420 + k * 27 + 8 * t, 593), (432 + k * 27 + 8 * t, 593)], A2, 3)
    return im.resize((W, H), Image.NEAREST)
def guarda(n, frames, agua):
    tira = Image.new('L', (W * len(frames), H), 0)
    for i, f in enumerate(frames): tira.paste(dibuja(f, agua), (W * i, 0))
    tira.save(R + n + '.png')
    json.dump({'x': X0 // 4, 'y': Y0 // 4, 'base': 151, 'pintado': True, 'pal': PAL}, open(R + n + '.json', 'w'))
guarda('capa_taller_dados_rueda', [0], False)
guarda('capa_taller_dados_rueda_agua', range(N), True)
