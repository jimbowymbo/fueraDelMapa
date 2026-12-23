"""Partitura de un tema a partir de su grabación: rejilla (rej.py) + basic-pitch (bp.py) -> melodía, segunda voz, bajo y acordes por celda."""
import sys,json,pickle,numpy as np,warnings,os;warnings.filterwarnings("ignore")
SUB=dict(creditos=3,cofradia=3,taberna=3,posada=3)
LONG=dict(camino=72,cienaga=112,ciudadela=48,cofradia=96,creditos=64,cruce=96,durmiente=72,final_comico=104,final_heroico=120,final_rebelde=80,final_tercera=88,gremio=88,hondaforja=112,intro=96,menu=80,mesa=72,muerte=64,nadaquever=64,olvidanza=80,peligro=128,posada=64,prueba=80,puertoluengo=88,taberna=112,templo=40,torre=48)
REG=dict(camino=(55,86),final_rebelde=(55,86),muerte=(48,76),cienaga=(50,78),cofradia=(55,84),durmiente=(52,84),hondaforja=(45,76),ciudadela=(52,86))
N="C C# D Eb E F F# G Ab A Bb B".split();nm=lambda p:N[p%12]+str(p//12-1)
FPS=22050/256
def frames(n):
    from basic_pitch.note_creation import model_frames_to_time
    return model_frames_to_time(n)
def hace(t):
    R=json.load(open(f"tr/{t}.rej.json"));per=60/R['bpm'];ph=R['fase'];sub=SUB.get(t,4)
    o,ev=pickle.load(open(f"tr/{t}.pkl","rb"));nt,on=o['note'],o['onset'];T=frames(len(nt))
    L=LONG[t];tot=max(L,int((T[-1]-ph)/per+.08))
    def cel(M,a,b,f):
        i,j=np.searchsorted(T,[ph+a*per,ph+b*per]);i=min(i,len(M)-1);return f(M[i:max(j,i+1)],axis=0)
    S=np.array([cel(nt,k/sub+.02,(k+1)/sub,np.mean) for k in range(tot*sub)])
    O=np.array([cel(on,k/sub-.35/sub,k/sub+.45/sub,np.max) for k in range(tot*sub)])
    fondo=np.median(S,0);S=np.clip(S-fondo,0,None)
    # promedio entre repeticiones: cada tiempo se refuerza con los que tienen casi el mismo contenido y su contexto
    B=S.reshape(tot,-1);U=B/(np.linalg.norm(B,axis=1,keepdims=True)+1e-9);G=U@U.T
    K=np.zeros_like(G)
    for d in range(-3,4):
        a=np.full_like(G,np.nan);i=np.arange(tot);ok=(i+d>=0)&(i+d<tot);a[np.ix_(ok,ok)]=G[np.ix_(i[ok]+d,i[ok]+d)];K+=np.nan_to_num(a,nan=np.nanmean(G))
    K/=7;W=np.where(K>.62,K**4,0)*.8;np.fill_diagonal(W,1);W[np.abs(np.subtract.outer(np.arange(tot),np.arange(tot)))%4!=0]=0
    W/=W.sum(1,keepdims=True);S=(W@B).reshape(S.shape);O=(W@O.reshape(tot,-1)).reshape(O.shape)
    croma=np.zeros((tot,12))
    for p in range(88):croma[:,(p+21)%12]+=S.reshape(tot,sub,88).mean(1)[:,p]*(1.3 if p+21<52 else 1)
    # compás: dónde cambian el bajo y la armonía
    cu=croma/(np.linalg.norm(croma,axis=1,keepdims=True)+1e-9);nov=np.zeros(tot);nov[2:-1]=[1-float((cu[k-2]+cu[k-1])@(cu[k]+cu[k+1]))/4 for k in range(2,tot-1)]
    sc=[nov[q::4].mean() for q in range(4)];q0=int(np.argmax([s if q<=tot-L else -1 for q,s in enumerate(sc)]))
    # tonalidad
    h=croma.sum(0);ma=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]);mi=np.array([6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
    c,ton,men=max((np.corrcoef(h,np.roll(k,i))[0,1],i,m) for i in range(12) for k,m in((ma,0),(mi,1)))
    esc={(ton+x)%12 for x in ([0,2,3,5,7,8,10,11] if men else [0,2,4,5,7,9,11])}
    a,b=q0*sub,(q0+L)*sub;S,O=S[a:b],O[a:b];croma=croma[q0:q0+L];n=len(S)
    # acordes por medio compás
    H=croma.reshape(-1,2,12).sum(1);H=H/(np.linalg.norm(H,axis=1,keepdims=True)+1e-9)
    AC=[(r,m) for r in range(12) for m in(0,1)];Q=np.array([[ (1 if (x-r)%12==0 else .8 if (x-r)%12==(3 if m else 4) else .9 if (x-r)%12==7 else -.25) for x in range(12)] for r,m in AC])
    pen=np.array([-.12*sum((r+i)%12 not in esc for i in((0,3,7) if m else (0,4,7))) for r,m in AC])
    E=H@Q.T+pen;v=E[0];bk=[]
    for k in range(1,len(E)):
        M=v[:,None]-(.12 if k%2 else .06)*(1-np.eye(24));bk.append(M.argmax(0));v=M.max(0)+E[k]
    pa=[int(v.argmax())]
    for x in bk[::-1]:pa.append(int(x[pa[-1]]))
    ac=[AC[i] for i in pa[::-1]]
    enac=lambda c,p:(p-ac[c//(2*sub)][0])%12 in ((0,3,7) if ac[c//(2*sub)][1] else (0,4,7))
    # melodía
    lo,hi=REG.get(t,(60,91));P=np.arange(lo,hi);X=S[:,P-21]*(1+.014*(P-lo))
    X=X-.3*S[:,P-12-21]-.15*np.where(P-19-21>=0,S[:,np.maximum(P-19-21,0)],0)
    X=X*np.array([1 if p%12 in esc else .55 for p in P]);X=np.concatenate([X,np.full((n,1),.09)],1)  # última columna: silencio
    m=len(P);D=np.zeros((m+1,m+1));D[:m,:m]=np.abs(P[:,None]-P[None])*.010+.05*(P[:,None]!=P[None]);D[m,:m]=.05;D[:m,m]=.05
    v=X[0];bk=[]
    for k in range(1,n):M=v[:,None]-D;bk.append(M.argmax(0));v=M.max(0)+X[k]
    pa=[int(v.argmax())]
    for x in bk[::-1]:pa.append(int(x[pa[-1]]))
    pa=pa[::-1]
    def junta(seq,um):
        r=[]
        for k,p in enumerate(seq):
            if p is None:continue
            at=O[k,p-21];ant=O[k-1,p-21] if k else 0
            if r and r[-1][2]==p and r[-1][0]+r[-1][1]==k and not(at>um and at>1.25*ant):r[-1][1]+=1
            else:r.append([k,1,int(p),round(float(min(1,.55+S[k,p-21])),2)])
        return r
    solo=junta([None if i==m else int(P[i]) for i in pa],.4)
    # las notas sueltas de una celda en parte débil sin ataque claro son ruido: se alarga la anterior
    lim=[]
    for x in solo:
        if x[1]==1 and x[0]%sub and O[x[0],x[2]-21]<.28 and lim and lim[-1][0]+lim[-1][1]==x[0]:lim[-1][1]+=1
        else:lim.append(x)
    solo=lim;ocup=[None]*n
    for s,d,p,_ in solo:
        for k in range(s,s+d):ocup[k]=p
    # segunda voz: lo más fuerte por debajo de la melodía
    seq=[]
    for k in range(n):
        top=(ocup[k] or 80)-3;r=np.arange(50,max(52,top+1));z=S[k,r-21]+.25*O[k,r-21];z=z*np.array([1 if enac(k,p) else .7 if p%12 in esc else .3 for p in r])
        i=int(z.argmax());seq.append(int(r[i]) if z[i]>.17 and not(ocup[k] and (ocup[k]-r[i])%12==0 and z[i]<.3) else None)
    dos=[x for x in junta(seq,.4) if x[1]>1 or O[x[0],x[2]-21]>.25]
    # bajo
    seq=[]
    for k in range(n):
        r=np.arange(28,50);z=S[k,r-21]+.3*O[k,r-21];z=z*np.array([1.15 if enac(k,p) else .8 if p%12 in esc else .3 for p in r]);i=int(z.argmax());seq.append(int(r[i]) if z[i]>.12 else None)
    bajo=junta(seq,.35);bajo=[x for x in bajo if x[1]>1 or O[x[0],x[2]-21]>.3]
    for g in range(L//2): # medio compás sin bajo: fundamental
        if not any(x[0]<(g+1)*2*sub and x[0]+x[1]>g*2*sub for x in bajo):r=ac[g][0];bajo.append([g*2*sub,2*sub-1,33+(r-9)%12 if (r-9)%12<8 else 21+(r-9)%12,.7])
    bajo.sort()
    e=dict(tema=t,bpm=R['bpm'],sub=sub,tiempos=L,inicio=ph+q0*per,ton=N[ton]+("m" if men else ""),conf=round(float(c),2),compas=[round(float(x),3) for x in sc],solo=solo,dos=dos,bajo=bajo,acordes=ac)
    json.dump(e,open(f"sc/{t}.json","w"))
    me=np.mean([enac(s,p) for s,d,p,_ in solo if s%(2*sub)==0]) if solo else 0
    print(f"### {t} {R['bpm']:.1f} {e['ton']}({e['conf']}) comp {e['compas']} q0={q0} solo {len(solo)} dos {len(dos)} bajo {len(bajo)} fuerte-en-acorde {me:.2f} ocupa {sum(x[1] for x in solo)/n:.2f}")
    print("  ac "," ".join(N[r]+("m" if mm else "") for r,mm in ac[:32]))
    print("  mel"," ".join((("| " if s//(4*sub)!=(solo[i-1][0]//(4*sub) if i else -1) else "")+f"{nm(p)}:{d}") for i,(s,d,p,_) in enumerate(solo) if s<32*sub))
    print("  baj"," ".join(f"{nm(p)}:{d}" for s,d,p,_ in bajo if s<16*sub),flush=True)
if __name__=="__main__":
    for t in sys.argv[1:]:hace(t)
