"""Pasos previos a arregla.py (desde esta carpeta, con mkdir tr sc): bp.py <tema> -> rej.py <tema> -> transcribe.py <tema>; el resultado sc/<tema>.json se copia a partituras/. OJO: taberna.json está retocada a mano."""
import sys,warnings,logging;warnings.filterwarnings("ignore");logging.disable(50)
import pickle,basic_pitch,os
from basic_pitch.inference import predict,Model
m=Model(os.path.dirname(basic_pitch.__file__)+"/saved_models/icassp_2022/nmp.onnx")
t=sys.argv[1]
o,mid,ev=predict(f"../../../public/musica/{t}.ogg",m,minimum_note_length=90)
pickle.dump((o,ev),open(f"tr/{t}.pkl","wb"));print(t,len(ev),o['note'].shape)
