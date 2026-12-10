"""Mapa del cuaderno de Elio (src/mapa.ts): viñetas a tinta de cada pantalla, letra a mano y datos de las hojas.
Todo sale por código de los fondos ya pintados (sin FLUX). Uso: python3 herramientas/mapa/genera.py
Escribe:
  public/mapa/lineas.webp   atlas de viñetas (orden de juego.json, COLS columnas, TW×TH cada una): contornos a tinta, 6 niveles
  public/mapa/tono.webp     a media resolución, lado a lado: tono (para el rayado y la aguada) y borde de papel rasgado
  public/mapa/kalam.woff2   Kalam Bold (OFL) recortada a los caracteres de los textos
  public/datos/mapa.json    hojas: pantallas con su centro (página de 1000×625) y enlaces a otras hojas
  textos mapa.* y ui.mapa   en public/datos/textos/{es,en}.json (notas del cuaderno, nombres de hoja)
Para mover una pantalla en su hoja: cambiar herramientas/mapa/hojas.py y volver a ejecutar."""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hojas import H
from notas import N, HOJAS, UI

raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
P = lambda *a: os.path.join(raiz, *a)
TW, TH, COLS = 240, 150, 12

def rgb(pid):
    f = json.load(open(P('public', 'datos', 'pantallas', pid + '.json')))['fondo']
    a = np.array(Image.open(P('arte-manual', f + '.png'))); pal = np.array(json.load(open(P('arte-manual', f + '.pal.json'))), dtype=np.uint8)
    p = np.zeros((256, 3), np.uint8); p[1:1 + len(pal)] = pal
    return Image.fromarray(p[a])

def tinta(pid, semilla):
    """Dibujo a plumilla: contornos (diferencia de gaussianas), sombreado a rayas y aguada suave, con borde de papel rasgado."""
    a = np.asarray(rgb(pid).resize((TW, TH), Image.LANCZOS)).astype(float) / 255
    g = a @ [0.3, 0.59, 0.11]
    rango = g.ravel().argsort().argsort().reshape(g.shape) / g.size  # mitad ecualizada: todas las pantallas con el mismo rayado
    g = 0.5 * rango + 0.5 * np.clip((g - np.percentile(g, 2)) / (np.percentile(g, 98) - np.percentile(g, 2) + 1e-6), 0, 1)
    d = nd.gaussian_filter(g, 0.7) - nd.gaussian_filter(g, 1.8)
    linea = np.clip((-d - 0.012) / 0.05, 0, 1)
    yy, xx = np.mgrid[0:TH, 0:TW]
    gs = nd.gaussian_filter(g, 1.2)
    rng = np.random.default_rng(semilla); n = nd.gaussian_filter(rng.random((TH, TW)), 3); n = (n - n.mean()) / n.std()
    borde = np.clip((np.minimum.reduce([xx, TW - 1 - xx, yy * 1.0, TH - 1 - yy]) + n * 3 - 2) / 6, 0, 1)
    # Se guarda en canales lisos (comprimen bien) y el rayado lo pone src/mapa.ts al cargar: R = línea, G = tono, B = borde.
    return (np.dstack([linea * borde, gs, borde]) * 255).round().clip(0, 255).astype(np.uint8)

def main():
    orden = json.load(open(P('public', 'datos', 'juego.json')))['pantallas']
    hojas = [{'id': h, 'pantallas': {k: list(v) for k, v in d.items()}, 'enlaces': {k: list(v) for k, v in e.items()}} for h, d, e in H]
    todas = [p for h in hojas for p in h['pantallas']]
    assert sorted(todas) == sorted(orden), set(orden) ^ set(todas)
    assert set(N) == set(orden), set(N) ^ set(orden)
    os.makedirs(P('public', 'mapa'), exist_ok=True)
    filas = (len(orden) + COLS - 1) // COLS; atlas = np.zeros((TH * filas, TW * COLS, 3), np.uint8)
    for i, pid in enumerate(orden): y, x = (i // COLS) * TH, (i % COLS) * TW; atlas[y:y + TH, x:x + TW] = tinta(pid, i)
    # líneas: 6 niveles sin pérdida (el rayado fino se estropea con pérdida); tono y borde: media resolución con pérdida, lado a lado
    lin = (np.round(atlas[..., 0] / 255 * 5) * 51).astype(np.uint8)
    Image.fromarray(lin).save(P('public', 'mapa', 'lineas.webp'), lossless=True, quality=100, method=6)
    med = lambda c: np.asarray(Image.fromarray(atlas[..., c]).resize((TW * COLS // 2, TH * filas // 2), Image.BOX))
    Image.fromarray(np.concatenate([med(1), med(2)], 1)).save(P('public', 'mapa', 'tono.webp'), quality=85, method=6)
    if os.path.exists(P('public', 'mapa', 'vinetas.webp')): os.remove(P('public', 'mapa', 'vinetas.webp'))
    json.dump({'tesela': [TW, TH], 'columnas': COLS, 'orden': orden, 'hojas': hojas}, open(P('public', 'datos', 'mapa.json'), 'w'), ensure_ascii=False, indent=1)
    textos = {}
    for k, idioma in enumerate(('es', 'en')):
        f = P('public', 'datos', 'textos', idioma + '.json'); t = json.load(open(f))
        t = {c: v for c, v in t.items() if not c.startswith('mapa.')}
        for c, v in UI.items(): t[c] = v[k]
        for c, v in HOJAS.items(): t['mapa.hoja.' + c] = v[k]
        for c, v in N.items(): t['mapa.nota.' + c] = v[k]
        json.dump(t, open(f, 'w'), ensure_ascii=False, indent=1); textos[idioma] = t
    # letra: solo los caracteres que pueden salir en el mapa (todos los textos, por si un nombre cambia)
    from fontTools import subset
    chars = sorted(set(''.join(v for t in textos.values() for v in t.values())) | set('0123456789?!→←·'))
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']
    fnt = subset.load_font(P('herramientas', 'fuentes', 'Kalam-Bold.ttf'), o)
    s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(fnt); subset.save_font(fnt, P('public', 'mapa', 'kalam.woff2'), o)
    print('viñetas', atlas.shape, sum(os.path.getsize(P('public', 'mapa', n)) for n in ('lineas.webp', 'tono.webp')) // 1024, 'KB; letra', os.path.getsize(P('public', 'mapa', 'kalam.woff2')) // 1024, 'KB')

if __name__ == '__main__': main()
