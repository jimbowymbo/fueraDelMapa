import json,sys,pickle,numpy as np,librosa,warnings;warnings.filterwarnings("ignore")
B=dict(camino=104,cienaga=84,ciudadela=80,cofradia=108,creditos=120,cruce=92,durmiente=60,final_comico=135.8,final_heroico=108,final_rebelde=116,final_tercera=80,gremio=100,hondaforja=96,intro=100,menu=112,mesa=90,muerte=70,nadaquever=114.1,olvidanza=66,peligro=144,posada=114.4,prueba=78,puertoluengo=120,taberna=110,templo=72,torre=84)
t=sys.argv[1];y,_=librosa.load(f"../../../public/musica/{t}.ogg",sr=22050)
env=librosa.onset.onset_strength(y=y,sr=22050,hop_length=256);tt=np.arange(len(env))*256/22050
b=max(np.arange(B[t]*.99,B[t]*1.01,.01),key=lambda b:sum(w*abs(np.sum(env*np.exp(-2j*np.pi*tt*b*k/60))) for k,w in((1,1),(2,1),(4,.7),(3,.5))))
per=60/b
# fase: máximo del peine con impulso en el tiempo (y mitad menor)
ph=max(np.arange(0,per,per/96),key=lambda p:sum(np.interp(p+np.arange(int((tt[-1]-p)/per))*per+d,tt,env).mean() for d in(-.012,0,.012)))
h=[np.interp(ph+(np.arange(int(tt[-1]/per)-1)+k/12)*per,tt,env).mean() for k in range(12)]
o,ev=pickle.load(open(f"tr/{t}.pkl","rb"));x=((np.array([e[0] for e in ev])-ph)/per+1/24)%1
json.dump(dict(bpm=float(b),fase=float(ph)),open(f"tr/{t}.rej.json","w"))
print(f"{t:13s} {b:7.2f} f{ph:.3f} golpes {len(y)/22050/per:6.2f} audio {np.round(np.array(h)/max(h)*9).astype(int)} notas {np.histogram(x,12,(0,1))[0]}",flush=True)
