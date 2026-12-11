"""nb3-v2 (1344x756) -> intro_5.png 1280x800: recorte 16:10, luz de amanecer y bruma baja por código."""
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); s = 800 / im.height
im = im.resize((round(im.width * s), 800), Image.LANCZOS); x0 = 85; im = im.crop((x0, 0, x0 + 1280, 800))
a = np.asarray(im, float) / 255; H, W = 800, 1280
yy, xx = np.mgrid[0:H, 0:W]
# sol bajo a la izquierda (≈ x 150, y 135): baño cálido que se apaga hacia la derecha y abajo
d = np.hypot((xx - 150) / 1000, (yy - 135) / 650); g = np.clip(1 - d, 0, 1) ** 1.6
calido = np.array([1.0, 0.78, 0.50])
a = a * (1 - 0.30 * g[..., None]) + calido * (0.30 * g[..., None]) * (0.5 + 0.5 * a)
# bruma: franja suave sobre el río y el fondo del valle (y 230-340), irregular
rng = np.random.default_rng(5); ruido = Image.fromarray((rng.random((25, 40)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
ruido = np.asarray(ruido.filter(ImageFilter.GaussianBlur(25)), float) / 255
banda = np.exp(-((yy - 285) / 55) ** 2) * (0.35 + 0.65 * ruido) * 0.45
a = a * (1 - banda[..., None]) + np.array([0.97, 0.93, 0.86]) * banda[..., None]
# algo más de contraste y saturación
m = a.mean(2, keepdims=True); a = m + (a - m) * 1.12; a = (a - 0.5) * 1.06 + 0.5
Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(out)
