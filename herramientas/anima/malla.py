"""Animación de recortes con malla: una capa pintada se deforma con huesos (rotación, escala y traslación con pesos suaves)
y se dibuja triángulo a triángulo, así las líneas de contorno se doblan en las articulaciones en vez de romperse.
Convenio: píxeles de la lámina original, y hacia abajo, ángulos en grados y positivos en el sentido de las agujas del reloj."""
import math
import numpy as np
import cv2


def carga(ruta):
    """Lámina sobre magenta -> RGBA float32 (0..255) con el reflejo rosa del borde quitado."""
    im = cv2.imread(ruta, cv2.IMREAD_COLOR)[..., ::-1].astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    alfa = np.clip((110 - (np.minimum(r, b) - g)) / 60, 0, 1)
    im[..., 0] = np.where(alfa < 1, np.minimum(r, g + 40), r); im[..., 2] = np.where(alfa < 1, np.minimum(b, g + 40), b)
    return np.dstack([im, alfa * 255]).astype(np.float32)


def tr(pivote=(0, 0), ang=0.0, sx=1.0, sy=1.0, dx=0.0, dy=0.0, ciz=0.0):
    """Matriz 3x3: escala (y cizalla horizontal «ciz» por unidad de altura) y giro alrededor del pivote, luego traslación."""
    a = math.radians(ang); c, s = math.cos(a), math.sin(a); px, py = pivote
    T0 = np.array([[1, 0, -px], [0, 1, -py], [0, 0, 1]], np.float64)
    S = np.array([[sx, -ciz, 0], [0, sy, 0], [0, 0, 1]], np.float64)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float64)
    T1 = np.array([[1, 0, px + dx], [0, 1, py + dy], [0, 0, 1]], np.float64)
    return T1 @ R @ S @ T0


def punto(M, p):
    v = M @ np.array([p[0], p[1], 1.0]); return np.array([v[0], v[1]])


def suave(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def poligono(forma, pts, difumina=6.0):
    """Máscara suave (0..1) de un polígono."""
    m = np.zeros(forma, np.float32); cv2.fillPoly(m, [np.array(pts, np.int32)], 1.0)
    return cv2.GaussianBlur(m, (0, 0), difumina) if difumina > 0 else m


class Capa:
    def __init__(self, rgba, celda=8):
        self.h, self.w = rgba.shape[:2]
        a = rgba[..., 3:4] / 255.0
        self.pre = np.dstack([rgba[..., :3] * a, rgba[..., 3:4]]).astype(np.float32)  # alfa premultiplicado
        ocupa = cv2.dilate((rgba[..., 3] > 8).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=celda)
        ys, xs = np.nonzero(ocupa); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        gx = np.arange(x0, x1 + celda, celda, dtype=np.float64); gy = np.arange(y0, y1 + celda, celda, dtype=np.float64)
        X, Y = np.meshgrid(gx, gy); self.v = np.stack([X.ravel(), Y.ravel()], 1); nx = len(gx)
        tris = []
        for j in range(len(gy) - 1):
            for i in range(nx - 1):
                cx0, cy0 = int(gx[i]), int(gy[j])
                if not ocupa[cy0:cy0 + celda + 1, cx0:cx0 + celda + 1].any(): continue
                p = j * nx + i; tris.append((p, p + 1, p + nx)); tris.append((p + 1, p + nx + 1, p + nx))
        self.t = np.array(tris, np.int64); self.W = None; self.huesos = []

    def pesos(self, campos):
        """campos: {hueso: mapa HxW o número}. Se normalizan para que sumen 1 en cada vértice."""
        self.huesos = list(campos); xi = np.clip(self.v[:, 0].astype(int), 0, self.w - 1); yi = np.clip(self.v[:, 1].astype(int), 0, self.h - 1)
        W = np.stack([np.full(len(self.v), c, np.float64) if np.isscalar(c) else c[yi, xi].astype(np.float64) for c in campos.values()], 1)
        self.W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    def dibuja(self, mats, lienzo, tinte=1.0):
        """Deforma con mats {hueso: 3x3 hacia el lienzo} y compone sobre lienzo (HxWx4 premultiplicado)."""
        H, Wd = lienzo.shape[:2]; vh = np.concatenate([self.v, np.ones((len(self.v), 1))], 1)
        d = np.zeros((len(self.v), 2))
        for k, b in enumerate(self.huesos): d += self.W[:, k:k + 1] * (vh @ mats[b].T)[:, :2]
        A = d[self.t]; S = self.v[self.t]  # T x 3 x 2: destino y origen
        mn = np.floor(A.min(1)).astype(int); n = int(np.ceil((A.max(1) - mn).max())) + 2
        oy, ox = np.mgrid[0:n, 0:n]
        px = mn[:, 0, None, None] + ox[None] + 0.5; py = mn[:, 1, None, None] + oy[None] + 0.5
        x0, y0 = A[:, 0, 0, None, None], A[:, 0, 1, None, None]; e1 = A[:, 1] - A[:, 0]; e2 = A[:, 2] - A[:, 0]
        det = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det)[:, None, None]
        u = ((px - x0) * e2[:, 1, None, None] - (py - y0) * e2[:, 0, None, None]) / det
        v = ((py - y0) * e1[:, 0, None, None] - (px - x0) * e1[:, 1, None, None]) / det
        dentro = (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1 + 1e-4)
        ix = (px - 0.5).astype(int); iy = (py - 0.5).astype(int); dentro &= (ix >= 0) & (ix < Wd) & (iy >= 0) & (iy < H)
        sx = S[:, 0, 0, None, None] + u * (S[:, 1, 0] - S[:, 0, 0])[:, None, None] + v * (S[:, 2, 0] - S[:, 0, 0])[:, None, None]
        sy = S[:, 0, 1, None, None] + u * (S[:, 1, 1] - S[:, 0, 1])[:, None, None] + v * (S[:, 2, 1] - S[:, 0, 1])[:, None, None]
        mx = np.full((H, Wd), -10, np.float32); my = np.full((H, Wd), -10, np.float32)
        mx[iy[dentro], ix[dentro]] = sx[dentro] - 0.5; my[iy[dentro], ix[dentro]] = sy[dentro] - 0.5
        img = cv2.remap(self.pre, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        if tinte != 1.0: img[..., :3] *= tinte
        a = img[..., 3:4] / 255.0; lienzo[..., :3] = lienzo[..., :3] * (1 - a) + img[..., :3]; lienzo[..., 3:4] = lienzo[..., 3:4] * (1 - a) + img[..., 3:4]
        return lienzo


def a_cuadro(lienzo, fw, fh):
    """Lienzo premultiplicado (al doble del tamaño final) -> fotograma RGBA de fw x fh."""
    p = cv2.resize(lienzo, (fw, fh), interpolation=cv2.INTER_AREA); a = p[..., 3:4]
    rgb = np.where(a > 1, p[..., :3] / np.maximum(a, 1) * 255, 0)
    return np.dstack([np.clip(rgb, 0, 255), a]).astype(np.float32)
