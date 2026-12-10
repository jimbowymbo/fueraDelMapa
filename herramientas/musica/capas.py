"""Separa cada bucle de public/musica/<tema>.ogg en tres capas que, sumadas, dan el original:
  ritmo   = parte percusiva (HPSS de librosa, máscaras suaves)
  bajo    = parte armónica por debajo de ~160 Hz (cruce suave 110-230 Hz)
  armonia = resto de la parte armónica (melodía, acordes, colchones)
y mide el pulso (bpm y fase del primer tiempo) para que el juego cambie de tema a tiempo.
El bucle se trata como circular (se rellena con su propio final/principio) para que las capas empalmen igual que el original.
Origen: los bucles completos de la BSO (por defecto /mnt/project-files/juego/musica-ia/bso, o ORIGEN=carpeta).
Salida: public/musica/<tema>-<capa>.ogg (el bajo en mono) y public/datos/musica-capas.json. El juego ya no lleva el .ogg completo de estos temas.
Uso: python herramientas/musica/capas.py [tema ...]   (requiere librosa, soundfile, numpy y ffmpeg)"""
import json, os, subprocess, sys, tempfile
import numpy as np, librosa, soundfile as sf

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIGEN = os.environ.get('ORIGEN', '/mnt/project-files/juego/musica-ia/bso'); OUT = os.path.join(RAIZ, 'public', 'musica'); JS = os.path.join(RAIZ, 'public', 'datos', 'musica-capas.json')
SR, NFFT, HOP, RELLENO = 44100, 4096, 1024, 3.0
# Temas que no se separan: suenan una sola vez o en momentos sin juego (menú, intro, finales, créditos, muerte).
SIN_CAPAS = {'menu', 'intro', 'creditos', 'muerte', 'final_comico', 'final_heroico', 'final_rebelde', 'final_tercera'}

def separa(y):
    n = y.shape[1]; r = int(RELLENO * SR)
    yy = np.concatenate([y[:, -r:], y, y[:, :r]], axis=1)  # bucle circular
    f = librosa.fft_frequencies(sr=SR, n_fft=NFFT)
    cruce = np.clip((f - 110) / 120, 0, 1); cruce = 0.5 - 0.5 * np.cos(np.pi * cruce)  # 0 = bajo, 1 = arriba
    capas = {'ritmo': [], 'bajo': [], 'armonia': []}
    for c in yy:
        S = librosa.stft(c, n_fft=NFFT, hop_length=HOP)
        H, P = librosa.decompose.hpss(S, kernel_size=(17, 31), margin=1.0, power=2.0)
        R = S - H  # así ritmo + bajo + armonía = original exacto
        out = {'ritmo': R, 'bajo': H * (1 - cruce)[:, None], 'armonia': H * cruce[:, None]}
        for k, X in out.items(): capas[k].append(librosa.istft(X, hop_length=HOP, length=yy.shape[1])[r:r + n])
    return {k: np.stack(v) for k, v in capas.items()}

def pulso(y, dur):
    m = librosa.to_mono(y); m3 = np.concatenate([m, m])  # dos vueltas: el seguidor de pulso se asienta
    tempo, beats = librosa.beat.beat_track(y=m3, sr=SR, units='time')
    tempo = float(np.atleast_1d(tempo)[0]); per = 60 / tempo
    b = beats[(beats > dur * 0.25) & (beats < dur * 1.75)]  # tiempos estables
    fase = float(np.median(((b % per) + per) % per)) if len(b) else 0.0
    return round(tempo, 2), round(fase, 3)

def ogg(x, ruta, q):
    if x.shape[0] == 2 and ruta.endswith('-bajo.ogg'): x = x.mean(axis=0, keepdims=True)  # el bajo no necesita estéreo: ocupa la mitad en memoria
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: sf.write(t.name, x.T, SR, subtype='FLOAT')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t.name, '-c:a', 'libvorbis', '-q:a', str(q), ruta], check=True); os.unlink(t.name)

def main():
    datos = json.load(open(JS)) if os.path.exists(JS) else {}
    temas = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(ORIGEN) if f.endswith('.ogg') and f[:-4] not in SIN_CAPAS)
    for t in temas:
        y, _ = librosa.load(os.path.join(ORIGEN, t + '.ogg'), sr=SR, mono=False)
        if y.ndim == 1: y = np.stack([y, y])
        dur = y.shape[1] / SR; capas = separa(y); bpm, fase = pulso(y, dur)
        err = float(np.abs(sum(capas.values()) - y).max())
        ener = {k: round(float(np.sqrt(np.mean(v ** 2))), 4) for k, v in capas.items()}
        for k, v in capas.items(): ogg(v, os.path.join(OUT, f'{t}-{k}.ogg'), {'armonia': 3, 'bajo': 1, 'ritmo': 0}[k])
        if os.path.exists(os.path.join(OUT, t + '.ogg')): os.remove(os.path.join(OUT, t + '.ogg'))
        datos[t] = {'dur': round(dur, 4), 'bpm': bpm, 'fase': fase, 'rms': ener}
        print(t, f'{dur:.1f}s', bpm, 'bpm fase', fase, 'rms', ener, 'error suma', f'{err:.1e}', flush=True)
    json.dump(dict(sorted(datos.items())), open(JS, 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__': main()
