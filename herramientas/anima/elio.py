#!/usr/bin/env python3
"""Hoja de animación de Elio a partir de sus láminas pintadas (herramientas/anima/fuentes/elio/).
Cada vista es un esqueleto de recortes con malla (ver malla.py). Escribe arte-manual/rgba-src/elio.png y elio.json.
Uso: python3 herramientas/anima/elio.py [carpeta_de_tiras_de_revision]"""
import sys, os, json, math
import numpy as np
import cv2
from malla import carga, tr, punto, suave, poligono, Capa, a_cuadro

aqui = os.path.dirname(os.path.abspath(__file__)); raiz = os.path.join(aqui, '..', '..'); F = os.path.join(aqui, 'fuentes', 'elio')
K = 4; ALTO = 72; FW, FH = 48 * K, 80 * K          # fotograma en píxeles reales; el motor lo reduce con zoom 48/72
ALTURA_SRC = 905.0; E = 2 * ALTO * K / ALTURA_SRC  # se pinta al doble y se reduce
YY, XX = np.mgrid[0:1024, 0:512].astype(np.float32)
sen = lambda x: math.sin(2 * math.pi * x); cos = lambda x: math.cos(2 * math.pi * x)


def vista(cx, suelo):
    """Lámina -> lienzo: la fila «suelo» queda en el borde inferior y la x «cx» de la lámina en el centro."""
    return np.array([[E, 0, FW - E * cx], [0, E, 2 * FH - E * suelo], [0, 0, 1]])


def base(im): return float(np.nonzero((im[..., 3] > 127).any(1))[0].max() + 1)


def seg(p0, p1, q0, q1, sx=1.0):
    """Afín que lleva el tramo casi vertical p0-p1 a q0-q1: estira en y, ciza en x y ensancha sx."""
    ky = (q1[1] - q0[1]) / (p1[1] - p0[1]); kx = ((q1[0] - q0[0]) - sx * (p1[0] - p0[0])) / (p1[1] - p0[1])
    return np.array([[sx, kx, q0[0] - sx * p0[0] - kx * p0[1]], [0, ky, q0[1] - ky * p0[1]], [0, 0, 1]])


PIEL, LINEA = (250, 214, 172), (48, 28, 24)


def parpado(im, c, r, grado):
    """Cierra un ojo (grado 1 = a medias, 2 = cerrado): tapa con piel y dibuja la línea del párpado."""
    if not grado: return
    rgb = np.ascontiguousarray(im[..., :3]).astype(np.uint8); m = np.zeros(im.shape[:2], np.uint8)
    cv2.ellipse(m, c, (r[0] + 3, r[1] + 3), 0, 0, 360, 255, -1, cv2.LINE_AA)
    if grado == 1: m[int(c[1] + r[1] * 0.05):] = 0
    a = (cv2.GaussianBlur(m, (0, 0), 1.2) / 255.0)[..., None]; rgb = (rgb * (1 - a) + np.array(PIEL) * a).astype(np.uint8)
    if grado == 1: cv2.ellipse(rgb, (c[0], int(c[1] + r[1] * 0.05)), (r[0] + 2, max(2, r[1] // 4)), 0, 180, 360, LINEA, 3, cv2.LINE_AA)
    else: cv2.ellipse(rgb, (c[0], int(c[1] + r[1] * 0.1)), (r[0] + 1, max(3, int(r[1] * 0.45))), 0, 5, 175, LINEA, 4, cv2.LINE_AA)
    im[..., :3] = rgb


def boca(im, c, rx, ry, dientes=False, recorte=None):
    """Boca abierta sencilla: contorno oscuro, interior granate y, si es grande, dientes arriba."""
    if ry <= 0: return
    rgb = np.ascontiguousarray(im[..., :3]).astype(np.uint8); antes = rgb.copy()
    cv2.ellipse(rgb, c, (rx + 3, ry + 3), 0, 0, 360, LINEA, -1, cv2.LINE_AA); cv2.ellipse(rgb, c, (rx, ry), 0, 0, 360, (118, 38, 40), -1, cv2.LINE_AA)
    if dientes: cv2.ellipse(rgb, (c[0], c[1] - ry + 2), (int(rx * 0.75), max(2, ry // 3)), 0, 0, 180, (245, 240, 230), -1, cv2.LINE_AA)
    if ry > 6: cv2.ellipse(rgb, (c[0], c[1] + ry), (int(rx * 0.7), max(2, ry // 2)), 0, 180, 360, (196, 92, 88), -1, cv2.LINE_AA)
    if recorte is not None: rgb = np.where(recorte[..., None], rgb, antes)
    im[..., :3] = np.where(im[..., 3:4] > 127, rgb, antes)


def lienzo(): return np.zeros((2 * FH, 2 * FW, 4), np.float32)


# ------------------------------------------------------------------ pie descalzo (el fango se queda con una bota)
SOMBRA_PIEL = (214, 168, 128)


def descalza(im, vista, lado=None):
    """Lámina sin una bota: se borra la bota (y su caña) y en su lugar se pinta, por código, un tobillo y un pie desnudo con contorno.
    vista: 'perfil' | 'frente' | 'espalda'; lado: en frente/espalda, índice (0 izquierda, 1 derecha de la pantalla) del pie descalzo; en perfil, el único bulto de botas."""
    rgb = np.ascontiguousarray(im[..., :3]).astype(np.uint8); hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    m = ((hsv[..., 0] <= 15) & (hsv[..., 1] >= 128) & (hsv[..., 2] >= 55) & (im[..., 3] > 127)); m[:835] = 0
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    _, _, st, _ = cv2.connectedComponentsWithStats(m); cajas = sorted([tuple(int(v) for v in s[:4]) for s in st[1:] if s[4] > 800], key=lambda b: b[0])
    caja = cajas[0 if lado is None else min(lado, len(cajas) - 1)]
    bx, by, bw, bh = caja; out = im.copy(); X0, X1 = max(0, bx - 6), bx + bw + 6
    out[836:, X0:X1, 3] = 0  # fuera la bota, con su borde oscuro
    S = 4; H, W = im.shape[:2]  # solo la franja del pie, al cuádruple
    top = 800; cap = np.zeros(((H - top) * S, (X1 - X0) * S, 4), np.uint8)
    P = lambda pts: np.array([[(x - X0) * S, (y - top) * S] for x, y in pts], np.int32)
    suelo = by + bh - 4; cx = bx + bw / 2
    if vista == 'perfil':
        h0 = bx + 0.14 * bw; pts = [(h0 + 10, 826), (h0 + 62, 826), (h0 + 66, suelo - 62), (bx + 0.62 * bw, suelo - 36), (bx + 0.88 * bw, suelo - 24), (bx + 0.99 * bw, suelo - 10), (bx + 0.97 * bw, suelo + 1),
                                    (h0 + 14, suelo + 1), (h0 - 6, suelo - 14), (h0 - 2, suelo - 60), (h0 + 6, suelo - 100)]
    elif vista == 'frente':
        a = 0.2 * bw; pts = [(cx - a, 826), (cx + a, 826), (cx + a + 2, suelo - 66), (cx + 0.43 * bw, suelo - 44), (cx + 0.47 * bw, suelo - 18), (cx + 0.38 * bw, suelo + 1), (cx - 0.38 * bw, suelo + 1), (cx - 0.47 * bw, suelo - 18), (cx - 0.43 * bw, suelo - 44), (cx - a - 2, suelo - 66)]
    else:
        a = 0.2 * bw; pts = [(cx - a, 826), (cx + a, 826), (cx + a + 1, suelo - 60), (cx + 0.3 * bw, suelo - 32), (cx + 0.28 * bw, suelo - 6), (cx + 0.14 * bw, suelo + 1), (cx - 0.14 * bw, suelo + 1), (cx - 0.28 * bw, suelo - 6), (cx - 0.3 * bw, suelo - 32), (cx - a - 1, suelo - 60)]
    poli = P(pts); cv2.fillPoly(cap, [poli], PIEL + (255,), cv2.LINE_AA)
    # sombra del lado de abajo y dedos
    if vista == 'perfil':
        dedos = [(bx + 0.99 * bw - 2 - 11 * k, suelo - 9 + 2.5 * k, 11 - 2 * k) for k in range(4)]
        cv2.polylines(cap, [P([(h0 + 62, 826), (h0 + 66, suelo - 62)])], False, SOMBRA_PIEL + (255,), 5 * S // 2, cv2.LINE_AA)
    elif vista == 'frente':
        dedos = [(cx - 0.34 * bw + 0.17 * bw * k, suelo - 4 - (4 if k in (0, 4) else 0), 0.075 * bw) for k in range(5)]
    else: dedos = []
    for (dx, dy, r) in dedos: cv2.circle(cap, (int((dx - X0) * S), int((dy - top) * S)), int(r * S), LINEA + (255,), 1 * S // 2 + 1, cv2.LINE_AA)
    cv2.polylines(cap, [poli], True, LINEA + (255,), int(2.6 * S), cv2.LINE_AA)
    cap = cv2.resize(cap, (X1 - X0, H - top), interpolation=cv2.INTER_AREA).astype(np.float32); a = cap[..., 3:4] / 255.0
    bajo = out[top:, X0:X1]; ab = bajo[..., 3:4] / 255.0; res = bajo.copy()
    res[..., :3] = bajo[..., :3] * ab + cap[..., :3] * (1 - ab)  # el pantalón queda por encima del tobillo
    tot = ab + a * (1 - ab); res[..., :3] = np.where(tot > 0, res[..., :3] / np.maximum(tot, 1e-6), 0); res[..., 3] = tot[..., 0] * 255
    out[top:, X0:X1] = res; return out


# ------------------------------------------------------------------ atuendo de héroe (capa y escudo), por código
# La capa y el escudo salen de sus propios iconos (fuentes/atuendo, los mismos dibujos que en la bolsa) llevados con una
# perspectiva a su sitio en cada lámina y colgados de los huesos: así se ven iguales en todas las vistas y fotogramas.
ATUENDO = set()  # 'capa', 'escudo', 'descalzo': lo que lleva puesto la hoja que se está generando
ATU = os.path.join(aqui, 'fuentes', 'atuendo')
CAPA_SRC = [(190, 120), (322, 120), (464, 465), (47, 465)]  # trapecio de la capa en su icono, sin el cuello dorado
ESC_SRC = [(91, 49), (419, 49), (419, 464), (91, 464)]


def _icono(nombre):
    im = carga(os.path.join(ATU, nombre + '.png')); return im


def reverso_escudo():
    """Cara interior del escudo: la misma silueta, chapa oscura, canto claro y dos correas de cuero."""
    im = _icono('escudo'); a = (im[..., 3] > 127).astype(np.uint8)
    out = np.zeros_like(im); out[..., 3] = im[..., 3]
    canto = a - cv2.erode(a, np.ones((3, 3), np.uint8), iterations=16); borde = a - cv2.erode(a, np.ones((3, 3), np.uint8), iterations=5)
    yy = np.mgrid[0:im.shape[0], 0:im.shape[1]][0].astype(np.float32); sombra = 0.75 + 0.25 * (1 - yy / im.shape[0])
    out[..., :3] = np.array([86, 88, 98], np.float32) * sombra[..., None]
    out[..., :3] = np.where(canto[..., None] > 0, np.array([150, 156, 168], np.float32), out[..., :3])
    for y0 in (170, 300):
        banda = (yy >= y0) & (yy < y0 + 34) & (a > 0) & (canto == 0)
        out[..., :3] = np.where(banda[..., None], np.array([112, 70, 40], np.float32), out[..., :3])
        for y1 in (y0, y0 + 31): out[..., :3] = np.where(((yy >= y1) & (yy < y1 + 3) & (a > 0) & (canto == 0))[..., None], np.array([60, 36, 22], np.float32), out[..., :3])
    out[..., :3] = np.where(borde[..., None] > 0, np.array([34, 34, 40], np.float32), out[..., :3])
    return out


def en_lamina(im, src, dst, tinte=1.0, forma=(1024, 512)):
    """Lleva el cuadrilátero src del icono al cuadrilátero dst de la lámina (RGBA 0..255, alfa recto)."""
    M = cv2.getPerspectiveTransform(np.float32(src), np.float32(dst)); a = im[..., 3:4] / 255.0
    pre = np.dstack([im[..., :3] * a, im[..., 3:4]]).astype(np.float32)
    w = cv2.warpPerspective(pre, M, (forma[1], forma[0]), flags=cv2.INTER_AREA if False else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    al = w[..., 3:4]; rgb = np.where(al > 1, w[..., :3] / np.maximum(al, 1) * 255, 0) * tinte
    return np.dstack([np.clip(rgb, 0, 255), al]).astype(np.float32)


def capa_colgante(dst, tinte, y_arriba, y_abajo):
    """Capa con dos huesos: «capa_a» (hombros, va con el torso) y «capa_b» (el vuelo de abajo, que se mece)."""
    im = _icono('capa').copy(); im[:CAPA_SRC[0][1] + 6, :, 3] = 0  # sin el cuello dorado del icono (la perspectiva lo llevaría por encima)
    c = Capa(en_lamina(im, CAPA_SRC, dst, tinte)); b = suave(y_arriba, y_abajo, YY); c.pesos({'capa_a': 1 - b, 'capa_b': b}); return c


def broche(cordones, centro, r):
    """Cordón rojo de la capa y broche dorado, en la lámina (va encima del cuerpo, cogido al torso)."""
    im = np.zeros((1024, 512, 4), np.float32); rgb = np.zeros((1024, 512, 3), np.uint8); m = np.zeros((1024, 512), np.uint8)
    for a_, b_ in cordones:
        cv2.line(m, a_, b_, 255, 15, cv2.LINE_AA); cv2.line(rgb, a_, b_, LINEA, 15, cv2.LINE_AA); cv2.line(rgb, a_, b_, (190, 40, 36), 9, cv2.LINE_AA)
    cv2.circle(m, centro, r + 3, 255, -1, cv2.LINE_AA); cv2.circle(rgb, centro, r + 3, LINEA, -1, cv2.LINE_AA); cv2.circle(rgb, centro, r, (226, 176, 40), -1, cv2.LINE_AA)
    cv2.circle(rgb, (centro[0] - r // 3, centro[1] - r // 3), max(2, r // 3), (255, 236, 150), -1, cv2.LINE_AA)
    im[..., :3] = rgb; im[..., 3] = m; k = Capa(im); k.pesos({'t': 1.0}); return k


class Atuendo:
    """Piezas de cada vista, ya colocadas en su lámina."""
    def __init__(self):
        esc, rev = _icono('escudo'), reverso_escudo()
        # perfil (mira a la derecha; se ve su lado derecho): capa tras la espalda; escudo en el brazo lejano, asomando por delante y por detrás
        self.p_capa = capa_colgante([(214, 262), (252, 262), (232, 842), (112, 846)], 0.82, 330, 840)
        self.p_broche = broche([((228, 266), (268, 286))], (268, 287), 8)
        self.p_escudo = Capa(en_lamina(rev, ESC_SRC, [(212, 428), (382, 428), (382, 660), (212, 660)], 0.9)); self.p_escudo.pesos({'e': 1.0})
        # frente: la capa cuelga detrás (se ve su forro, más oscuro); escudo embrazado en el brazo izquierdo de Elio (derecha de la pantalla)
        self.f_capa = capa_colgante([(172, 294), (334, 294), (414, 812), (92, 812)], 0.72, 360, 812)
        self.f_broche = broche([((200, 268), (253, 290)), ((306, 268), (253, 290))], (253, 291), 12)
        self.f_escudo = Capa(en_lamina(esc, ESC_SRC, [(296, 432), (462, 432), (462, 660), (296, 660)])); self.f_escudo.pesos({'e': 1.0})
        # espalda: la capa tapa la espalda; el escudo, por dentro, en el brazo izquierdo (izquierda de la pantalla)
        self.e_capa = capa_colgante([(176, 266), (340, 266), (418, 818), (98, 818)], 1.0, 340, 818)
        self.e_escudo = Capa(en_lamina(rev, ESC_SRC, [(46, 436), (212, 436), (212, 664), (46, 664)])); self.e_escudo.pesos({'e': 1.0})


AT = None


def atuendo():
    global AT
    if AT is None: AT = Atuendo()
    return AT


# ------------------------------------------------------------------ perfil
class Perfil:
    CAD, ROD, TOB = np.array([245., 600.]), np.array([240., 765.]), np.array([243., 905.])
    SUELO = 962.0; TALON, PUNTA = np.array([205., SUELO]), np.array([310., SUELO])
    ETIQUETA = [(232, 628), (248, 628), (250, 655), (262, 668), (254, 716), (208, 706), (218, 660), (230, 652)]

    def __init__(self):
        im = carga(os.path.join(F, 'perfil_quieto.png')); self.im = im; self.suelo = base(im); self.caras = {}
        etiqueta = poligono(im.shape[:2], self.ETIQUETA, 0) > 0.5; mano = (YY >= 626) & (YY < 643) & (XX >= 252) & (XX < 302)
        # pierna: lo que queda bajo la bolsa, sin la etiqueta ni la mano, y prolongada hacia arriba hasta la cadera
        tapa = cv2.dilate((etiqueta | mano).astype(np.uint8), np.ones((7, 7), np.uint8))
        rgb = cv2.inpaint(im[..., :3].astype(np.uint8), tapa, 6, cv2.INPAINT_TELEA).astype(np.float32)
        pierna = np.dstack([rgb, np.where(YY >= 632, im[..., 3], 0)]); pierna[560:646] = pierna[646]
        pierna[..., 3] *= ((YY > 612) | (np.hypot(XX - 245, YY - 612) < 46)).astype(np.float32)
        pesos = {'muslo': 1 - suave(737, 793, YY), 'espinilla': suave(737, 793, YY) * (1 - suave(884, 912, YY)), 'pie': suave(884, 912, YY)}
        self.pierna = Capa(pierna); self.pierna.pesos(pesos); self.pierna_d = self.pierna
        if 'descalzo' in ATUENDO: self.pierna_d = Capa(descalza(pierna, 'perfil')); self.pierna_d.pesos(pesos)  # la pierna cercana va sin bota
        self.l1 = np.linalg.norm(self.ROD - self.CAD); self.l2 = np.linalg.norm(self.TOB - self.ROD)
        # tronco, cabeza, bolsa, brazo y etiqueta en una sola capa
        arriba = im.copy(); arriba[..., 3] = np.where((YY < 632) | etiqueta | mano, im[..., 3], 0)
        self.base_arriba = arriba; self.arriba = Capa(arriba); f = im.shape[:2]
        cabeza = suave(8, -8, YY - (246 + (XX - 250) * 0.06))
        pelo = cabeza * np.maximum(suave(150, 100, YY), suave(292, 315, XX) * suave(185, 150, YY))
        mand = cabeza * np.exp(-((XX - 283) ** 2 / (2 * 22 ** 2) + (YY - 230) ** 2 / (2 * 15 ** 2))) * suave(203, 211, YY)
        brazo = poligono(f, [(205, 305), (262, 300), (285, 340), (282, 450), (300, 480), (305, 600), (292, 645), (250, 640), (245, 560), (215, 480), (200, 400)], 5)
        bolsa = poligono(f, [(120, 498), (250, 500), (256, 560), (350, 505), (360, 530), (300, 600), (252, 610), (245, 635), (130, 632), (118, 560)], 5) * (1 - brazo)
        et = poligono(f, self.ETIQUETA, 1.5); bolsa *= 1 - et; brazo *= 1 - et
        resto = np.clip(1 - brazo - bolsa - et - cabeza, 0, 1)
        self.campos = {'torso': resto, 'cabeza': cabeza * (1 - pelo) * (1 - mand), 'pelo': cabeza * pelo, 'mand': cabeza * mand * (1 - pelo), 'brazo': brazo * (1 - cabeza), 'bolsa': bolsa * (1 - cabeza), 'etiqueta': et}
        self.arriba.pesos(self.campos)

    def cara(self, ojos=0, b=0):
        """Capa superior con los ojos (0 abiertos, 1 a medias, 2 cerrados) y la boca (0..3) pedidos."""
        if (ojos, b) == (0, 0): return self.arriba
        if (ojos, b) not in self.caras:
            im = self.base_arriba.copy(); parpado(im, (292, 161), (10, 19), ojos)
            if b: boca(im, (296, 208), 8, (0, 3, 6, 10)[b], dientes=b == 3)
            c = Capa(im); c.pesos(self.campos); self.caras[(ojos, b)] = c
        return self.caras[(ojos, b)]

    def pata(self, cad, tob, ang_pie):
        """Cinemática inversa de dos huesos: la rodilla se dobla hacia delante."""
        d = tob - cad; L = np.linalg.norm(d); m = self.l1 + self.l2 - 0.5
        if L > m: tob = cad + d * m / L; d = tob - cad; L = m
        al = math.acos(np.clip((self.l1 ** 2 + L ** 2 - self.l2 ** 2) / (2 * self.l1 * L), -1, 1)); th = math.atan2(d[1], d[0]) - al
        rod = cad + self.l1 * np.array([math.cos(th), math.sin(th)])
        a1 = math.degrees(th - math.atan2(*(self.ROD - self.CAD)[::-1])); a2 = math.degrees(math.atan2(*(tob - rod)[::-1]) - math.atan2(*(self.TOB - self.ROD)[::-1]))
        g = lambda p0, p1, a: tr(tuple(p0), a, dx=p1[0] - p0[0], dy=p1[1] - p0[1])
        return {'muslo': g(self.CAD, cad, a1), 'espinilla': g(self.ROD, rod, a2), 'pie': g(self.TOB, tob, ang_pie)}

    def cuerpo(self, p):
        """Matrices de la capa superior a partir de un diccionario de pose."""
        g = p.get; R = tr(tuple(self.CAD), g('inclina', 0), sx=g('sx', 1), sy=g('sy', 1), dx=g('dx', 0), dy=g('dy', 0))
        C = R @ tr((262, 246), g('cabeza', 0), dx=g('cab_dx', 0), dy=g('cab_dy', 0)); B = R @ tr((170, 340), g('bolsa', 0), dy=g('bolsa_dy', 0))
        return {'torso': R, 'cabeza': C, 'pelo': C @ tr((250, 150), g('pelo', 0), dx=g('pelo_dx', 0), dy=g('pelo_dy', 0)), 'mand': C @ tr((262, 200), g('mand', 0), dy=g('mand_dy', 0)),
                'brazo': R @ tr((238, 318), g('brazo', 0)), 'bolsa': B, 'etiqueta': B @ tr((240, 634), g('etiqueta', 0))}

    def cuadro(self, p, piernas=None, cx=245):
        """piernas: [(tobillo, ángulo de pie) lejana, cercana] en coordenadas de lámina; por defecto, de pie."""
        V = vista(cx, self.suelo); l = lienzo(); cad = self.CAD + np.array([p.get('dx', 0), p.get('dy', 0)])
        piernas = piernas or [(self.TOB + np.array([-6., -3.]), 0), (self.TOB, 0)]
        cu = self.cuerpo(p); R = cu['torso']
        if 'capa' in ATUENDO: atuendo().p_capa.dibuja({'capa_a': V @ R, 'capa_b': V @ R @ tr((232, 300), p.get('capa', 0))}, l)
        if 'escudo' in ATUENDO: atuendo().p_escudo.dibuja({'e': V @ R @ tr((238, 318), p.get('brazo_lejos', -p.get('brazo', 0)))}, l)
        for i, (tob, ang) in enumerate(piernas):
            m = self.pata(cad + (np.array([-5., -3.]) if i == 0 else 0), np.asarray(tob, float), ang)
            (self.pierna if i == 0 else self.pierna_d).dibuja({k: V @ M for k, M in m.items()}, l, tinte=0.66 if i == 0 else 1.0)
        self.cara(p.get('ojos', 0), p.get('boca', 0)).dibuja({k: V @ M for k, M in cu.items()}, l)
        if 'capa' in ATUENDO: atuendo().p_broche.dibuja({'t': V @ R}, l)
        return a_cuadro(l, FW, FH)

    # ---- andar
    ZANCADA = 140.0  # media zancada en píxeles de lámina; un ciclo completo avanza 4 veces esto

    def pisada(self, f):
        """Tobillo (relativo a la cadera en x, absoluto en y) y ángulo del pie para la fase f de una pierna (0 = golpe de talón)."""
        S = self.ZANCADA; f %= 1.0
        def apoyo(u):
            x = self.CAD[0] + S * (1 - 2 * u)  # x del tobillo con el pie plano: el suelo corre hacia atrás a velocidad constante
            if u < 0.16: a = -17 * (1 - u / 0.16) ** 1.5; piv = self.TALON
            else: a = 40 * suave(0.52, 1.0, u) ** 1.3; piv = self.PUNTA
            pv = np.array([x + piv[0] - self.TOB[0], self.SUELO]); return punto(tr((0, 0), a), self.TOB - piv) + pv, a
        if f < 0.5: return apoyo(f / 0.5)
        v = (f - 0.5) / 0.5; (p0, a0), (p1, a1) = apoyo(1.0), apoyo(0.0)
        e = suave(0, 1, v) * 0.75 + v * 0.25; pos = p0 + (p1 - p0) * e; pos[1] -= 46 * math.sin(math.pi * min(1, v * 1.08)) ** 0.9 * (1 - 0.35 * v)
        a = a0 + (58 - a0) * suave(0, 0.3, v) if v < 0.3 else 58 + (a1 - 58) * suave(0.3, 0.92, v)  # el pie cuelga al salir y se levanta antes de pisar
        return pos, a

    def andar(self, t):
        bote = 19 + 11 * cos(2 * (t - 0.085)); v = sen(2 * (t - 0.15))
        p = {'dy': bote, 'inclina': 3 + 1.6 * v, 'sy': 1 - 0.022 * cos(2 * (t - 0.085)), 'cabeza': -1.2 * v - 1.5 * cos(2 * (t - 0.2)), 'cab_dy': 2.5 * cos(2 * (t - 0.17)),
             'pelo': 3.5 * cos(2 * (t - 0.24)), 'pelo_dy': 5 * cos(2 * (t - 0.24)), 'brazo': 11 * cos(t - 0.04), 'bolsa': -3 * sen(t - 0.1) , 'bolsa_dy': 7 * cos(2 * (t - 0.22)),
             'etiqueta': 17 * sen(t - 0.22) + 6 * sen(2 * (t - 0.1)), 'capa': 7 + 2.5 * sen(2 * (t - 0.12))}
        cerca, lejos = self.pisada(t), self.pisada(t + 0.5)
        return self.cuadro(p, [(lejos[0] + np.array([-6., -3.]), lejos[1]), cerca])


# ------------------------------------------------------------------ frente y espalda
FRENTE = dict(archivo='frente_quieto.png', medio=250, cuello=(253, 248), pelo_y=118, sentido=1,
              cad=[(200, 612), (300, 612)], rod=[(195, 765), (305, 765)], tob=[(185, 892), (318, 892)], hombro=[(152, 312), (355, 312)],
              brazo=[[(140, 285), (168, 300), (165, 450), (150, 480), (150, 560), (160, 640), (95, 640), (92, 440), (110, 330)], [(345, 290), (372, 300), (400, 440), (405, 560), (400, 645), (345, 645), (345, 480), (338, 440), (340, 330)]],
              bolsa=[(125, 490), (232, 495), (240, 560), (228, 640), (160, 660), (165, 715), (125, 715), (118, 560)], piv_bolsa=(310, 285), mano_bolsa=0,
              ojos=[((232, 160), (18, 18)), ((279, 160), (17, 18))], boca=((263, 218), 9), mand=(266, 234))
ESPALDA = dict(archivo='espalda_quieto.png', medio=258, cuello=(256, 250), pelo_y=112, sentido=-1,
               cad=[(210, 615), (305, 615)], rod=[(205, 765), (315, 765)], tob=[(195, 892), (330, 892)], hombro=[(150, 305), (362, 305)],
               brazo=[[(140, 290), (165, 300), (160, 450), (150, 480), (155, 645), (105, 645), (100, 440), (112, 330)], [(350, 295), (375, 300), (402, 440), (405, 560), (402, 645), (352, 645), (350, 480), (345, 440), (347, 330)]],
               bolsa=[(340, 500), (398, 500), (400, 650), (378, 718), (345, 705), (340, 640)], piv_bolsa=(200, 285), mano_bolsa=1)


class Frontal:
    AMP = 28.0  # ±28 uds de lámina: el pie que apoya retrocede por la pantalla al ritmo del suelo (antes ±7: los pies patinaban)
    def __init__(self, c):
        self.c = c; im = carga(os.path.join(F, c['archivo']))
        if 'descalzo' in ATUENDO: im = descalza(im, 'frente' if c['sentido'] == 1 else 'espalda', 1)
        self.im = im; self.suelo = base(im); self.caras = {}; f = im.shape[:2]; xm = c['medio']
        cabeza = suave(8, -8, YY - c['cuello'][1]); pelo = cabeza * suave(c['pelo_y'] + 30, c['pelo_y'] - 12, YY)
        mand = cabeza * np.exp(-((XX - c['mand'][0]) ** 2 / (2 * 32 ** 2) + (YY - c['mand'][1]) ** 2 / (2 * 13 ** 2))) * suave(212, 220, YY) if 'mand' in c else cabeza * 0
        bi, bd = [poligono(f, p, 5) for p in c['brazo']]; bolsa = poligono(f, c['bolsa'], 5) * (1 - (bi if c['mano_bolsa'] == 0 else bd))
        libre = np.clip(1 - bi - bd - bolsa, 0, 1) * (1 - cabeza); abajo = suave(598, 652, YY) * libre
        ancho = 6 + 26 * (1 - suave(600, 700, YY)); lado_d = suave(xm - ancho, xm + ancho, XX); campos = {}
        for n, lado in (('i', 1 - lado_d), ('d', lado_d)):
            k = 0 if n == 'i' else 1; ky, ay = c['rod'][k][1], c['tob'][k][1]; r = suave(ky - 28, ky + 28, YY); t = suave(ay - 14, ay + 12, YY)
            campos['muslo_' + n] = abajo * lado * (1 - r); campos['esp_' + n] = abajo * lado * r * (1 - t); campos['pie_' + n] = abajo * lado * t
        campos.update({'torso': libre * (1 - suave(598, 652, YY)), 'cabeza': cabeza * (1 - pelo) * (1 - mand), 'pelo': cabeza * pelo, 'mand': cabeza * mand * (1 - pelo),
                       'brazo_i': bi * (1 - cabeza), 'brazo_d': bd * (1 - cabeza), 'bolsa': bolsa * (1 - cabeza)})
        self.campos = campos; self.capa = Capa(im); self.capa.pesos(campos)

    def cara(self, ojos=0, b=0):
        if (ojos, b) == (0, 0) or 'ojos' not in self.c: return self.capa
        if (ojos, b) not in self.caras:
            im = self.im.copy()
            for cc, r in self.c['ojos']: parpado(im, cc, r, ojos)
            if b: boca(im, self.c['boca'][0], self.c['boca'][1] - (3 if b == 1 else 0), (0, 3, 6, 10)[b], dientes=b == 3)
            k = Capa(im); k.pesos(self.campos); self.caras[(ojos, b)] = k
        return self.caras[(ojos, b)]

    def cuadro(self, p, pies=None):
        """pies: por pierna (izquierda y derecha de la pantalla) dict con dx, dy (negativo = levantado), rodilla (sube), abre, s (escala del pie)."""
        c = self.c; g = p.get; xm = c['medio']; V = vista(xm, self.suelo); pies = pies or [{}, {}]
        R = tr((xm, 612), g('inclina', 0), sx=g('sx', 1), sy=g('sy', 1), dx=g('dx', 0), dy=g('dy', 0))
        C = R @ tr(c['cuello'], g('cabeza', 0), dx=g('cab_dx', 0), dy=g('cab_dy', 0))
        m = {'torso': R, 'cabeza': C, 'pelo': C @ tr((xm, c['pelo_y'] + 30), g('pelo', 0), dy=g('pelo_dy', 0), sy=g('pelo_sy', 1)), 'mand': C @ tr(c['cuello'], 0, dy=g('mand_dy', 0)),
             'brazo_i': R @ tr(c['hombro'][0], g('brazo_i', 0), sy=g('brazo_i_sy', 1)), 'brazo_d': R @ tr(c['hombro'][1], g('brazo_d', 0), sy=g('brazo_d_sy', 1)),
             'bolsa': R @ tr(c['piv_bolsa'], g('bolsa', 0), dy=g('bolsa_dy', 0))}
        for k, n in enumerate('id'):
            q = pies[k]; cad0, rod0, tob0 = [np.array(c[x][k], float) for x in ('cad', 'rod', 'tob')]; cad = punto(R, cad0); tob = tob0 + np.array([q.get('dx', 0), q.get('dy', 0)])
            r = (rod0[1] - cad0[1]) / (tob0[1] - cad0[1]); rod = cad + (tob - cad) * r + np.array([(-1 if k == 0 else 1) * q.get('abre', 0), -q.get('rodilla', 0)])
            m['muslo_' + n] = seg(cad0, rod0, cad, rod); m['esp_' + n] = seg(rod0, tob0, rod, tob); s_ = q.get('s', 1); m['pie_' + n] = tr(tuple(tob0), 0, sx=s_, sy=s_ * q.get('sy', 1), dx=tob[0] - tob0[0], dy=tob[1] - tob0[1])
        l = lienzo(); at = atuendo() if ATUENDO else None; frente = c['sentido'] == 1
        capa_m = {'capa_a': V @ R, 'capa_b': V @ R @ tr((xm, 300), g('capa', 0), sy=g('capa_sy', 1))}
        if 'capa' in ATUENDO and frente: at.f_capa.dibuja(capa_m, l)
        self.cara(g('ojos', 0), g('boca', 0)).dibuja({k: V @ M for k, M in m.items()}, l)
        if 'capa' in ATUENDO and frente: at.f_broche.dibuja({'t': V @ R}, l)
        if 'capa' in ATUENDO and not frente: at.e_capa.dibuja(capa_m, l)
        if 'escudo' in ATUENDO: (at.f_escudo if frente else at.e_escudo).dibuja({'e': V @ (m['brazo_d'] if frente else m['brazo_i'])}, l)
        return a_cuadro(l, FW, FH)

    def pisada(self, f):
        s = self.c['sentido']; f %= 1.0; A = self.AMP  # A: cuánto corre el pie por la pantalla al apoyarse (en vertical, escorzo de la zancada)
        if f < 0.5: prof = 1 - 4 * f; return {'dy': A * prof * s, 's': 1 + 0.05 * prof * s}
        v = (f - 0.5) / 0.5; prof = -1 + 2 * (suave(0, 1, v) * 0.7 + v * 0.3); sube = math.sin(math.pi * min(1, v * 1.05)) ** 0.9
        return {'dy': A * prof * s - 34 * sube, 's': 1 + 0.05 * prof * s, 'rodilla': 24 * sube, 'abre': 4 * sube, 'sy': 1 + 0.12 * sube * s}

    def andar(self, t):
        m = self.c['mano_bolsa']; ai, ad = (0.4, 1.0) if m == 0 else (1.0, 0.4); s = self.c['sentido']
        p = {'dy': 15 + 9 * cos(2 * (t - 0.085)), 'dx': -5 * sen(t - 0.02), 'inclina': -1.8 * sen(t - 0.04), 'sy': 1 - 0.022 * cos(2 * (t - 0.085)), 'cabeza': 1.5 * sen(t - 0.1), 'cab_dy': 2.5 * cos(2 * (t - 0.17)),
             'pelo_dy': 5 * cos(2 * (t - 0.24)), 'pelo_sy': 1 - 0.03 * cos(2 * (t - 0.24)), 'bolsa_dy': 7 * cos(2 * (t - 0.22)), 'bolsa': 1.2 * sen(t - 0.15),
             'brazo_i': -3 * ai * cos(t - 0.04), 'brazo_i_sy': 1 - 0.07 * ai * s * cos(t - 0.04), 'brazo_d': -3 * ad * cos(t - 0.04), 'brazo_d_sy': 1 + 0.07 * ad * s * cos(t - 0.04),
             'capa': 1.6 * sen(t - 0.2), 'capa_sy': 1 - 0.015 * cos(2 * (t - 0.2))}
        return self.cuadro(p, [self.pisada(t), self.pisada(t + 0.5)])


# ------------------------------------------------------------------ coger (lámina de perfil con el brazo extendido)
class Coger:
    def __init__(self):
        im = carga(os.path.join(F, 'perfil_coger.png'))
        if 'descalzo' in ATUENDO: im = descalza(im, 'perfil')
        self.suelo = base(im); f = im.shape[:2]; self.capa = Capa(im)
        brazo = poligono(f, [(205, 300), (300, 300), (362, 330), (505, 270), (510, 365), (365, 410), (300, 400), (215, 365)], 6); cabeza = suave(8, -8, YY - (246 + (XX - 250) * 0.06))
        self.capa.pesos({'cuerpo': np.clip(1 - brazo - cabeza, 0, 1), 'brazo': brazo * (1 - cabeza), 'cabeza': cabeza})

    def cuadro(self, inclina=0, brazo=0, largo=1.0, cabeza=0, sy=1.0, dy=0):
        V = vista(232, self.suelo); R = tr((235, self.suelo - 5), inclina, sy=sy, dy=dy)
        m = {'cuerpo': R, 'brazo': R @ tr((232, 335), brazo, sx=largo), 'cabeza': R @ tr((250, 246), cabeza)}
        l = lienzo(); at = atuendo() if ATUENDO else None
        if 'capa' in ATUENDO: at.p_capa.dibuja({'capa_a': V @ R, 'capa_b': V @ R @ tr((232, 300), -inclina * 0.6)}, l)
        if 'escudo' in ATUENDO: at.p_escudo.dibuja({'e': V @ R}, l)
        self.capa.dibuja({k: V @ M for k, M in m.items()}, l)
        if 'capa' in ATUENDO: at.p_broche.dibuja({'t': V @ R}, l)
        return a_cuadro(l, FW, FH)


def tira(cuadros, ruta, fondo=(90, 90, 110), por_fila=8, z=1):
    n = len(cuadros); filas = -(-n // por_fila); h, w = cuadros[0].shape[:2]; out = np.zeros((filas * h, por_fila * w, 3), np.float32); out[:] = fondo
    for i, c in enumerate(cuadros):
        y, x = (i // por_fila) * h, (i % por_fila) * w; a = (c[..., 3:4] > 127).astype(np.float32); out[y:y + h, x:x + w] = out[y:y + h, x:x + w] * (1 - a) + c[..., :3] * a
    out = out.astype(np.uint8)[..., ::-1]
    if z != 1: out = cv2.resize(out, None, fx=z, fy=z, interpolation=cv2.INTER_AREA if z < 1 else cv2.INTER_NEAREST)
    cv2.imwrite(ruta, out)


def genera(nombre, rev=None):
    P, Fr, Es, Co = Perfil(), Frontal(FRENTE), Frontal(ESPALDA), Coger()
    A = {}
    A['andar_der'] = [P.andar(k / 16) for k in range(16)]
    A['andar_abajo'] = [Fr.andar(k / 12) for k in range(12)]
    A['andar_arriba'] = [Es.andar(k / 12) for k in range(12)]
    A['quieto_der'] = [P.cuadro({'ojos': o}) for o in (0, 1, 2)]
    A['quieto_abajo'] = [Fr.cuadro({'ojos': o}) for o in (0, 1, 2)]
    A['quieto_arriba'] = [Es.cuadro({})]
    # hablar: 4 bocas x 2 posturas (neutra y con gesto); el motor elige boca y postura
    A['hablar_der'] = [P.cuadro({'boca': b, 'cabeza': -1.2 * b - 2 * gto, 'mand_dy': (0, 2, 5, 9)[b], 'mand': 1.5 * b, 'cab_dy': -1.0 * b, 'pelo': 0.8 * b, 'inclina': 2.5 * gto, 'brazo': -5 * gto, 'bolsa': 1.5 * gto, 'etiqueta': -8 * gto, 'dy': -2 * gto, 'sy': 1 + 0.012 * gto})
                       for gto in (0, 1) for b in range(4)]
    A['hablar_abajo'] = [Fr.cuadro({'boca': b, 'mand_dy': (0, 3, 6, 10)[b], 'cab_dy': -1.2 * b - 2 * gto, 'cabeza': 4 * gto, 'inclina': -1.2 * gto, 'brazo_d': -7 * gto, 'brazo_d_sy': 1 - 0.04 * gto, 'dy': -3 * gto, 'pelo_dy': -1.0 * b})
                         for gto in (0, 1) for b in range(4)]
    # coger de perfil: anticipación (se echa atrás), barrido, se pasa de largo, asienta, y vuelta
    A['coger_der'] = [P.cuadro({'inclina': -2.5, 'sy': 0.985, 'brazo': 7, 'cabeza': 1.5, 'dy': 3}), P.cuadro({'inclina': -4.5, 'sy': 0.97, 'brazo': 13, 'cabeza': 3, 'dy': 6, 'pelo': -3}),
                      Co.cuadro(inclina=-1, brazo=30, largo=0.72, cabeza=-2), Co.cuadro(inclina=5, brazo=-7, largo=1.08, cabeza=-3, sy=1.01), Co.cuadro(inclina=3, brazo=1, largo=0.99), Co.cuadro(inclina=2.5, brazo=0, largo=1.0),
                      Co.cuadro(inclina=0.5, brazo=26, largo=0.78, cabeza=1), P.cuadro({'inclina': -1.5, 'brazo': 5, 'sy': 0.99, 'dy': 2})]
    def agacha(V, lado, k, ant=False):  # coger de frente o de espalda: se agacha un poco y adelanta el brazo libre
        b = 'brazo_d' if lado == 1 else 'brazo_i'; sg = -1 if lado == 1 else 1
        if ant: return V.cuadro({'dy': -5, 'sy': 1.02, b: -sg * 4, 'cab_dy': -2})
        return V.cuadro({'dy': 30 * k, 'sy': 1 - 0.04 * k, b: sg * 26 * k, b + '_sy': 1 - 0.16 * k, 'cabeza': -sg * 5 * k, 'cab_dy': 5 * k, 'pelo_dy': -4 * k, 'inclina': -sg * 2.5 * k, 'bolsa_dy': -5 * k})
    A['coger_abajo'] = [agacha(Fr, 1, 0, True), agacha(Fr, 1, 0.55), agacha(Fr, 1, 1.12), agacha(Fr, 1, 1.0), agacha(Fr, 1, 0.5), agacha(Fr, 1, -0.06)]
    A['coger_arriba'] = [agacha(Es, 0, 0, True), agacha(Es, 0, 0.55), agacha(Es, 0, 1.12), agacha(Es, 0, 1.0), agacha(Es, 0, 0.5), agacha(Es, 0, -0.06)]
    # pose de héroe (la de Don Fulgencio, delante del cochero): se planta, saca pecho, alza el mentón y abre los pies
    def pose_p(k): return P.cuadro({'inclina': -6 * k, 'sy': 1 + 0.025 * k, 'dy': 4 * k, 'cabeza': -13 * k, 'cab_dy': -3 * k, 'mand': -3 * k, 'brazo': -14 * k, 'bolsa': 3 * k, 'capa': 6 * k, 'brazo_lejos': 8 * k},
                                   [(P.TOB + np.array([-6. - 70 * k, -3.]), 0), (P.TOB + np.array([62 * k, 0.]), 0)])
    def pose_f(k): return Fr.cuadro({'sy': 1 + 0.025 * k, 'dy': 6 * k, 'cab_dy': -7 * k, 'cabeza': 6 * k, 'pelo_dy': -3 * k, 'brazo_d': -12 * k, 'brazo_i': 9 * k, 'inclina': -1.5 * k, 'capa': -2 * k},
                                    [{'dx': -38 * k, 'abre': 10 * k}, {'dx': 38 * k, 'abre': 10 * k}])
    A['pose_der'] = [pose_p(k) for k in (0.35, 0.75, 1.1, 1.0)]
    A['pose_abajo'] = [pose_f(k) for k in (0.35, 0.75, 1.1, 1.0)]
    if rev:
        os.makedirs(rev, exist_ok=True)
        for k, v in A.items(): tira(v, os.path.join(rev, nombre + '_' + k + '.png'))
    # hoja: 16 columnas
    filas = [['andar_der'], ['andar_abajo', 'quieto_abajo'], ['andar_arriba', 'quieto_arriba'], ['quieto_der', 'hablar_der'], ['hablar_abajo', 'coger_abajo'], ['coger_der', 'coger_arriba'], ['pose_der', 'pose_abajo']]
    hoja = np.zeros((FH * len(filas), FW * 16, 4), np.float32); anims = {}
    ciclo = 4 * Perfil.ZANCADA * E / 2 / K  # avance por ciclo en unidades lógicas del fotograma
    extra = {'andar_der': {'ciclo': round(ciclo, 2)}, 'andar_abajo': {'ciclo': round(ciclo * 0.6, 2)}, 'andar_arriba': {'ciclo': round(ciclo * 0.6, 2)},
             'quieto_der': {'parpadeo': True}, 'quieto_abajo': {'parpadeo': True}, 'hablar_der': {'bocas': 4}, 'hablar_abajo': {'bocas': 4},
             'coger_der': {'fps': 14, 'una': True, 'clave': 4}, 'pose_der': {'fps': 10, 'una': True, 'clave': 3}, 'pose_abajo': {'fps': 10, 'una': True, 'clave': 3}, 'coger_abajo': {'fps': 13, 'una': True, 'clave': 3}, 'coger_arriba': {'fps': 13, 'una': True, 'clave': 3}}
    for j, fila in enumerate(filas):
        col = 0
        for n in fila:
            for c in A[n]: hoja[j * FH:(j + 1) * FH, col * FW:(col + 1) * FW] = c; col += 1
            anims[n] = {'fila': j, 'col': col - len(A[n]), 'n': len(A[n]), **extra.get(n, {})}
    anims['hablar_arriba'] = {**anims['quieto_arriba']}
    hoja[..., 3] = np.where(hoja[..., 3] > 127, 255, 0); dest = os.path.join(raiz, 'arte-manual', 'rgba-src'); os.makedirs(dest, exist_ok=True)
    cv2.imwrite(os.path.join(dest, nombre + '.png'), cv2.cvtColor(hoja.astype(np.uint8), cv2.COLOR_RGBA2BGRA))
    json.dump({'fw': FW // K, 'fh': FH // K, 'zoom': round(48 / ALTO, 4), 'respira': 0.012, 'anims': anims}, open(os.path.join(dest, nombre + '.json'), 'w'))
    print(nombre, FW // K, 'x', FH // K, 'lógicos;', sum(len(v) for v in A.values()), 'fotogramas')


# Hojas: Elio tal cual y vestido de héroe (capa, escudo o ambos). El motor elige la hoja según lleve puesta cada cosa.
VARIANTES = {'elio': set(), 'elio_capa': {'capa'}, 'elio_escudo': {'escudo'}, 'elio_capa_escudo': {'capa', 'escudo'},
            'elio_desc': {'descalzo'}, 'elio_desc_capa': {'descalzo', 'capa'}, 'elio_desc_escudo': {'descalzo', 'escudo'}, 'elio_desc_capa_escudo': {'descalzo', 'capa', 'escudo'}}
if __name__ == '__main__':
    rev = sys.argv[1] if len(sys.argv) > 1 else None; solo = sys.argv[2:] or list(VARIANTES)
    for n in solo: ATUENDO.clear(); ATUENDO.update(VARIANTES[n]); genera(n, rev)
