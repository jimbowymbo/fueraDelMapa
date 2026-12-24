# Verja de plata de la avenida, de dos hojas (0 $). La hoja derecha abierta es capa_avenida_verja (dibujada);
# de ella salen, espejada y proyectada, la puerta cerrada (dos hojas que se juntan en el centro) y la hoja izquierda abierta.
# Se ejecuta desde la raíz y se puede repetir: no toca ni el fondo ni la hoja de partida.
#   python3 herramientas/verja-doble.py        (necesita opencv-contrib-python-headless)
import json
import numpy as np, cv2
from PIL import Image, ImageDraw

R = 'arte-manual/'
lee = lambda n: np.array(Image.open(R + n + '.png').convert('L'))
# el índice i de un PNG es el color pal[i-1] (el 0 es transparente)
pa = np.array([[0, 0, 0]] + json.load(open(R + 'fondo_avenida.pal.json')), np.int32)
def cuantiza(img):
    d = ((img[:, :, None, :].astype(np.int32) - pa[None, None, 1:, :]) ** 2).sum(-1)
    return (d.argmin(-1) + 1).astype(np.uint8)
def guarda(n, ix, usa, base, **meta):
    ys, xs = np.nonzero(usa)
    x0, y0, x1, y1 = xs.min() // 4 * 4, ys.min() // 4 * 4, (xs.max() // 4 + 1) * 4, (ys.max() // 4 + 1) * 4
    Image.fromarray(np.where(usa, ix, 0).astype(np.uint8)[y0:y1, x0:x1], 'L').save(R + n + '.png')
    json.dump({'x': int(x0) // 4, 'y': int(y0) // 4, 'base': base, **meta}, open(R + n + '.json', 'w'))
    print(n, x0 // 4, y0 // 4)
def mascara(pol):
    m = Image.new('L', (1280, 800), 0); ImageDraw.Draw(m).polygon(pol, fill=255); return np.array(m)

av = lee('fondo_avenida'); hojav = lee('capa_avenida_verja'); mv = json.load(open(R + 'capa_avenida_verja.json'))
vx, vy = mv['x'] * 4, mv['y'] * 4; h, w = hojav.shape
hierro = np.zeros((800, 1280), np.uint8); hierro[vy:vy+h, vx:vx+w] = (hojav > 0) * 255
col = pa[av].astype(np.uint8)
hoja = col.copy(); hoja[hierro > 0] = pa[hojav[hojav > 0]]          # la hoja abierta, con sus colores
pie = mascara([(888,578), (1004,562), (1008,584), (893,606)]) > 0   # el bajo de la hoja que la capa no recoge
bajo = pie & (col.astype(int).sum(-1) < 230); hierro[bajo] = 255

# ---------------------------------------------------------------- el fondo sin la hoja abierta
# el filo de tinta que rodea el hierro también se va
tocado = cv2.dilate(hierro, np.ones((5, 5), np.uint8))
tocado[:, 1010:] &= hierro[:, 1010:]   # el pilar no se toca
vacio = cv2.inpaint(col, tocado, 4, cv2.INPAINT_TELEA)# Arriba (las puntas) y abajo (el pie y su sombra) el inpintado deja un borrón: ahí se rellena copiando trozos
# del propio dibujo (shiftmap, de opencv-contrib). Postes, pilar y hierba no valen como origen.
def relleno(x0, y0, x1, y1, hueco, prohibido):
    lab = cv2.cvtColor(col, cv2.COLOR_RGB2LAB)[y0:y1, x0:x1].copy()
    dst = np.zeros_like(lab)
    cv2.xphoto.inpaint(lab, ((~(hueco | prohibido)[y0:y1, x0:x1]) * 255).astype(np.uint8), dst, cv2.xphoto.INPAINT_SHIFTMAP)
    h = hueco[y0:y1, x0:x1]
    vacio[y0:y1, x0:x1][h] = cv2.cvtColor(dst, cv2.COLOR_LAB2RGB)[h]
H = cv2.dilate(hierro, np.ones((7, 7), np.uint8)) > 0
filas = np.arange(800)[:, None]
sombra = mascara([(878,585), (900,575), (990,560), (1000,572), (1000,612), (880,615)]) > 0
suelo = (H | sombra) & (filas >= 500); suelo[:, 978:] = False
arriba = (H | (mascara([(892,238), (906,238), (908,262), (894,262)]) > 0)) & (filas < 345)
poste = mascara([(820,355), (882,355), (882,510), (820,510)]) > 0
pilar = mascara([(1006,300), (1140,300), (1140,600), (1006,600)]) > 0
hierba = mascara([(890,615), (1010,590), (1140,590), (1140,700), (890,700)]) > 0
relleno(700, 480, 1040, 660, suelo, poste | pilar | hierba | (H & (filas < 500)))
relleno(640, 180, 1006, 355, arriba, pilar)
relleno(760, 250, 1040, 590, H & (filas >= 345) & ((filas < 500) | ((np.arange(1280)[None, :] >= 970) & (filas < 578))), poste | pilar)
rama = mascara([(890,262), (926,266), (926,288), (890,284)]) > 0      # un resto de rama copiado donde no va
vacio[rama] = np.roll(vacio, 18, 0)[rama]
# bajo la línea de la verja cerrada, un solo trozo del pavimento de al lado: así las juntas salen enteras
pie_c = [(894,500), (940,540), (1004,580), (1000,612), (890,616)]
m = cv2.GaussianBlur(mascara(pie_c).astype(np.float32) / 255, (0, 0), 7, sigmaY=1.5)[..., None]
# (la copia sale de una zona más soleada: se le baja la luz hasta la de su borde izquierdo)
losas = lambda x0, x1: np.median(col[560:610, x0:x1].reshape(-1, 3), 0)
otro = np.clip(np.roll(col, 116, 1) * (losas(850, 884) / losas(734, 768)), 0, 255)
vacio = (vacio * (1 - m) + otro * m).astype(np.uint8)

# ---------------------------------------------------------------- una hoja vista de frente
# La hoja abierta se endereza: la barra de abajo queda horizontal y el arco sube hacia el canto libre.
AN, AL, SOBRA = 240, 480, 0.08          # ancho, alto de v=0 (punta) a v=1 (pie) y margen para las volutas de arriba
ALT = int(AL * (1 + SOBRA))
u, v = np.meshgrid(np.linspace(0, 1, AN), np.arange(ALT) / AL - SOBRA)
mx = (890 + 115 * u).astype(np.float32)
my = (262 + v * ((600 - 22 * u) - 262)).astype(np.float32)
alfa = cv2.dilate(hierro, np.ones((3, 3), np.uint8))
alfa[(hierro == 0) & (hoja.astype(int).sum(-1) > 270)] = 0            # del margen solo el trazo oscuro
plana_a = cv2.remap(alfa, mx, my, cv2.INTER_LINEAR)
plana_c = cv2.remap(hoja, mx, my, cv2.INTER_LINEAR)
# canto libre a la izquierda; espejada, el canto libre queda a la derecha
der = (plana_c, plana_a); izq = (plana_c[:, ::-1], plana_a[:, ::-1])

def proyecta(color, a, esquinas):
    """esquinas: punta izquierda, punta derecha, pie derecho, pie izquierdo (en el fondo, 1280×800)."""
    E = 4; al, an = a.shape; k = AL * SOBRA
    src = np.float32([(0, k), (an, k), (an, al), (0, al)])
    H = cv2.getPerspectiveTransform(src, np.float32(esquinas) * E)
    pre = (color * (a[..., None] / 255.0)).astype(np.uint8)          # premultiplicado: sin halos
    ga = cv2.warpPerspective(a, H, (1280 * E, 800 * E), flags=cv2.INTER_LINEAR)
    gc = cv2.warpPerspective(pre, H, (1280 * E, 800 * E), flags=cv2.INTER_LINEAR)
    sa = cv2.resize(ga, (1280, 800), interpolation=cv2.INTER_AREA)
    sc = cv2.resize(gc, (1280, 800), interpolation=cv2.INTER_AREA)
    return np.minimum(sc.astype(np.float32) * 255 / np.maximum(sa, 1)[..., None], 255).astype(np.uint8), sa > 115

# ---------------------------------------------------------------- cerrada: las dos hojas, del poste pequeño al pilar
junta = np.zeros((ALT, 4), np.uint8)    # la rendija entre hojas
puerta_c = np.concatenate([izq[0], np.zeros((ALT, 4, 3), np.uint8), der[0]], 1)
puerta_a = np.concatenate([izq[1], junta, der[1]], 1)
ce, al = proyecta(puerta_c, puerta_a, [(877, 322), (1011, 262), (1011, 578), (877, 503)])
final = vacio.copy(); final[al] = ce[al]
usa = (tocado > 0) | al
usa |= suelo | arriba | rama | (m[..., 0] > 0.02)
usa[:, 1012:] &= tocado[:, 1012:] > 0
gozne = (hierro > 0) & (np.arange(1280)[None, :] >= 1005); final[gozne] = col[gozne]; usa |= gozne
guarda('capa_avenida_verja_cerrada', cuantiza(final), usa, 125)

# ---------------------------------------------------------------- abierta: la hoja izquierda se queda cerrada
# (solo se abre la del pilar): es la mitad izquierda de la puerta cerrada
media_a = puerta_a.copy(); media_a[:, AN:] = 0
_, ala = proyecta(puerta_c, media_a, [(877, 322), (1011, 262), (1011, 578), (877, 503)])
guarda('capa_avenida_verja_izq', cuantiza(ce), ala, 131)
