"""Mide el pulso (bpm y fase del primer tiempo) de los bucles de juego de public/musica/<tema>.ogg para que el juego
cambie de tema al compás. No toca el audio: los temas suenan completos, tal cual.
Salida: public/datos/musica-pulso.json. Uso: python herramientas/musica/pulso.py [tema ...]   (requiere librosa y numpy)"""
import json, os, sys
import numpy as np, librosa

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MUS = os.path.join(RAIZ, 'public', 'musica'); JS = os.path.join(RAIZ, 'public', 'datos', 'musica-pulso.json'); SR = 44100

def pulso(y, dur):
    m = np.concatenate([y, y])  # dos vueltas: el seguidor de pulso se asienta
    tempo, beats = librosa.beat.beat_track(y=m, sr=SR, units='time')
    tempo = float(np.atleast_1d(tempo)[0]); per = 60 / tempo
    b = beats[(beats > dur * 0.25) & (beats < dur * 1.75)]  # tiempos estables
    fase = float(np.median(((b % per) + per) % per)) if len(b) else 0.0
    return round(tempo, 2), round(fase, 3)

def main():
    datos = json.load(open(JS)) if os.path.exists(JS) else {}
    temas = sys.argv[1:] or json.load(open(os.path.join(RAIZ, 'public', 'datos', 'audio.json')))['compas']
    for t in temas:
        y, _ = librosa.load(os.path.join(MUS, t + '.ogg'), sr=SR, mono=True); dur = len(y) / SR; bpm, fase = pulso(y, dur)
        datos[t] = {'dur': round(dur, 4), 'bpm': bpm, 'fase': fase}; print(t, f'{dur:.1f}s', bpm, 'bpm fase', fase, flush=True)
    json.dump(dict(sorted(datos.items())), open(JS, 'w'), ensure_ascii=False, indent=1); open(JS, 'a').write('\n')

if __name__ == '__main__': main()
