"""Masteriza public/musica/*.ogg (parte de los .ogg, no hay WAV): EQ suave hacia el espectro medio, -16 LUFS integrados,
limitador (pico <= -1 dBTP), ogg q6, y re-cose la unión del bucle (corte en tiempos del compás, sin cola muda).
OJO: es destructivo si se repite sobre sus propias salidas (acorta cada vez). Uso: python herramientas/musica/masteriza.py <carpeta_origen> <carpeta_salida> [tema ...]
Después: python herramientas/musica/pulso.py (y conservar el bpm si no cambió; ver memoria musica-calidad). Requiere librosa, scipy, numpy, ffmpeg."""
import subprocess,sys,os,json,numpy as np,librosa
from scipy.signal import welch
SR=44100
SRC=sys.argv[1]; OUT=sys.argv[2]; os.makedirs(OUT,exist_ok=True)
SOLO=sys.argv[3:]
OBJ=-16.0; TP_MAX=-1.0
def carga(f):
    raw=subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","2","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(raw,dtype=np.float32).reshape(-1,2).astype(np.float64)
def ff(x,filtro):
    r=subprocess.run(["ffmpeg","-v","error","-f","f32le","-ar",str(SR),"-ac","2","-i","-","-af",filtro,"-f","f32le","-"],input=x.astype(np.float32).tobytes(),capture_output=True)
    return np.frombuffer(r.stdout,dtype=np.float32).reshape(-1,2).astype(np.float64)
def lufs_tp(x):
    r=subprocess.run(["ffmpeg","-hide_banner","-nostats","-f","f32le","-ar",str(SR),"-ac","2","-i","-","-af","ebur128=peak=true","-f","null","-"],input=x.astype(np.float32).tobytes(),capture_output=True).stderr.decode()
    s=r[r.rfind("Summary:"):]; g=lambda k:float(s.split(k)[1].split()[0]); return g("I:"),g("LRA:"),g("Peak:")
BANDAS=[63,125,250,500,1000,2000,4000,8000]
def bandas(x):
    f,P=welch(x.mean(1),SR,nperseg=16384); out=[]
    for c in BANDAS:
        m=(f>=c/1.414)&(f<c*1.414); out.append(10*np.log10(P[m].sum()+1e-20))
    return np.array(out)
# ---------- costura ----------
W=int(.5*SR)
def esp(a):
    s=np.log1p(30*np.abs(np.fft.rfft(a*np.hanning(len(a))))[:2000]); return s/(np.linalg.norm(s)+1e-9)
def rms(a): return 20*np.log10(np.sqrt(np.mean(a**2))+1e-9)
def coste(m,e,s,N,per):
    a=m[e-W:e]; b=m[s:s+W]
    sp=1-float(esp(a)@esp(b))
    la=m[e-int(.3*SR):e]; lb=m[s:s+int(.3*SR)]
    lv=abs(rms(la)-rms(lb))/10
    w=int(.05*SR)
    mins=min(min(rms(m[e-int(.3*SR)+i:e-int(.3*SR)+i+w]) for i in range(0,len(la)-w,w//2)),min(rms(m[s+i:s+i+w]) for i in range(0,len(lb)-w,w//2)))
    ref=(rms(la)+rms(lb))/2
    dip=max(0,(ref-mins)-6)/20
    r=((e-s)/SR)%per; ph=min(r,per-r)/per
    return sp+0.5*lv+dip+0.6*ph, dict(sp=round(sp,4),lv=round(lv,3),dip=round(dip,3),fase=round(ph,3))
def busca_costura(y,pulso):
    N=len(y); m=y.mean(1)
    per=60/pulso['bpm']
    oenv=librosa.onset.onset_strength(y=m,sr=SR,hop_length=512)
    _,b=librosa.beat.beat_track(onset_envelope=oenv,sr=SR,hop_length=512,units='samples',start_bpm=pulso['bpm'])
    b=np.array(b)*1.0
    S=[int(v) for v in b if v<0.18*N and v>W*0 ]+[0]
    E=[int(v) for v in b if v>0.82*N and v<N-W//4]+[N]
    base,bd=coste(m,N,0,N,per)
    mejor=(base,0,N,bd)
    for s in S:
        if s+W>N: continue
        for e in E:
            if e-s<0.8*N: continue
            c,d=coste(m,e,s,N,per); c+=0.5*(N-(e-s))/N
            if c<mejor[0]: mejor=(c,s,e,d)
    c,s,e,d=mejor
    if (s,e)!=(0,N):
        # afina e (+-20 ms) por correlacion de la continuacion
        ref=m[s:s+4096]; e=max(range(e-900,e+900),key=lambda q: float(m[q:q+4096]@ref) if q+4096<=N else -1e9)
    return base,bd,c,d,s,e
def cose(y,s,e):
    xf=int(.04*SR); z=y[s:e].copy()
    if e+xf<=len(y):
        f=np.linspace(0,1,xf)[:,None]; z[:xf]=y[e:e+xf]*(1-f)+y[s:s+xf]*f  # el principio nace de la continuación natural del final
    return z
# ---------- masterización ----------
def masteriza(y,cierra,ref_b):
    # EQ a partir de bandas respecto a la referencia común
    b=bandas(y); g=np.clip(0.6*(ref_b-b),-2.5,2.5)
    eq="highpass=f=28,"+",".join(f"equalizer=f={c}:t=o:w=1:g={v:.2f}" for c,v in zip(BANDAS,g))
    n=len(y); T=np.concatenate([y,y,y]) if cierra else y
    p=ff(T,eq); 
    gain=OBJ-lufs_tp(p[n:2*n] if cierra else p)[0]
    for it in range(4):
        q=ff(p*10**(gain/20),f"alimiter=limit=0.84:attack=4:release=60:level=0")
        r=q[n:2*n] if cierra else q
        I,L,P=lufs_tp(r)
        if abs(I-OBJ)<0.15: break
        gain+=OBJ-I
    return r,g,gain,(I,L,P)
def codifica(x,f,q=6):
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","-","-c:a","libvorbis","-q:a",str(q),f],input=x.astype(np.float32).tobytes(),check=True)
if __name__=="__main__":
    pul=json.load(open("/home/user/fueradelmapa/public/datos/musica-pulso.json"))
    temas=sorted(f[:-4] for f in os.listdir(SRC) if f.endswith(".ogg") and (not SOLO or f[:-4] in SOLO))
    ys={t:carga(f"{SRC}/{t}.ogg") for t in temas}
    ref_b=np.median([bandas(y) for y in ys.values()],axis=0)
    inf={}
    for t,y in ys.items():
        d={}
        if t!="intro":
            if t not in pul:
                tp,_=librosa.beat.beat_track(y=y.mean(1),sr=SR); pul[t]=dict(bpm=float(np.atleast_1d(tp)[0]))
            base,bd,c,cd,s,e=busca_costura(y,pul[t]); d.update(costura_antes=round(base,3),costura_antes_det=bd,costura_despues=round(c,3),costura_det=cd,corte_ini_s=round(s/SR,3),corte_fin_s=round((len(y)-e)/SR,3))
            if (s,e)!=(0,len(y)) and c<0.7*base: y=cose(y,s,e); d["recosido"]=True
        cierra=t!="intro"
        r,g,gain,(I,L,P)=masteriza(y,cierra,ref_b)
        codifica(r,f"{OUT}/{t}.ogg")
        d.update(eq_db=[round(v,1) for v in g],ganancia_db=round(gain,1),lufs=I,lra=L,pico=P,dur=round(len(r)/SR,3))
        inf[t]=d; print(t,json.dumps(d),flush=True)
    json.dump(inf,open(f"{OUT}/informe.json","w"),indent=1)
