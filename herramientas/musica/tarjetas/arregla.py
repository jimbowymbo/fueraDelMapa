"""Orquesta las partituras (partituras/<tema>.json) para dos «tarjetas de sonido» y escribe los bucles del juego:
  public/musica/sb/<tema>.ogg      Sound Blaster: emulador del chip Yamaha OPL2 (pyopl), 6 voces + percusión, mono
  public/musica/roland/<tema>.ogg  estilo Roland Sound Canvas: MIDI General con fluidsynth y el banco libre FluidR3_GM
y su pulso en public/datos/musica-pulso-tarjetas.json. Cada bucle dura un número exacto de compases.
Uso: python3 arregla.py [tema ...]   (pip: numpy scipy pyopl pretty_midi; apt: ffmpeg fluidsynth fluid-soundfont-gm)
Las partituras salen de transcribe.py, que transcribe las grabaciones de public/musica; se pueden retocar a mano."""
import json,os,subprocess,sys,tempfile
import numpy as np,pyopl,pretty_midi
from scipy.signal import butter,sosfilt
AQ=os.path.dirname(os.path.abspath(__file__));RAIZ=os.path.abspath(os.path.join(AQ,"../../.."))
SR=44100;SF="/usr/share/sounds/sf2/FluidR3_GM.sf2";OBJ=-16.0
# ---- orquesta: instrumentos de la melodía por secciones de 32 tiempos, segunda voz, bajo, acordes (instrumento, estilo) y percusión
O=lambda solo,dos,bajo,ac,est,per:dict(solo=solo.split(),dos=dos.split(),bajo=bajo,ac=ac,est=est,per=per)
ORQ=dict(
 menu=O("trompeta trompeta","clarinete pizz","tuba","pizz","om","marcha"),
 intro=O("trompa oboe cuerdas","arpa cuerdas","contrabajo","cuerdas","sost","timbal"),
 nadaquever=O("flauta oboe","arpa","fagot","pizz","om","nada"),
 taberna=O("violin acordeon","violin flauta","tuba","laud","om","taberna"),
 camino=O("flauta clarinete","clarinete trompa","contrabajo","pizz","om","escobillas"),
 posada=O("clarinete sordina","acordeon","contrabajo","acordeon","om","caja_china"),
 puertoluengo=O("acordeon flautin","acordeon","contrabajo","laud","om","pandereta"),
 gremio=O("clave trompeta","fagot clave","fagot","cuerdas","puls","nada"),
 torre=O("celesta clarinete","celesta","contrabajo","cuerdas","sost","nada"),
 templo=O("organo coro","fagot organo","organo","coro","sost","campana"),
 cofradia=O("sordina clarinete","clarinete","pizzbajo","pizz","back","chasquidos"),
 cruce=O("trompa cuerdas","arpa","contrabajo","cuerdas","sost","timbal"),
 cienaga=O("fagot clarinete","marimba","contrabajo","cuerdas","sost","maracas"),
 hondaforja=O("trompa coro","trombon","tuba","coro","sost","yunque"),
 olvidanza=O("flautapan violin","arpa","contrabajo","cuerdas","sost","nada"),
 ciudadela=O("clave xilofono","organo","contrabajo","organo","sost","reloj"),
 durmiente=O("trompa coro","cuerdas trombon","contrabajo","cuerdas","sost","redobles"),
 mesa=O("cajita celesta","pizz fagot","contrabajo","pizz","om","dados"),
 prueba=O("marimba arpa","arpa marimba","contrabajo","cuerdas","sost","gong"),
 peligro=O("xilofono trompeta","cuerdas","contrabajo","cuerdas","puls","ataque"),
 muerte=O("trombon","tuba fagot","tuba","organo","back","funebre"),
 final_heroico=O("trompeta cuerdas","trompa","tuba","cuerdas","sost","heroica"),
 final_rebelde=O("trompeta","cuerdas trompa","contrabajo","cuerdas","puls","marcha"),
 final_comico=O("xilofono flautin","clarinete","tuba","pizz","om","circo"),
 final_tercera=O("oboe violin","arpa","contrabajo","cuerdas","sost","nada"),
 creditos=O("trompeta flauta","glock clarinete","tuba","pizz","om","marcha"))
# ---- parches: programa GM, volumen GM, panorámica; OPL2: (moduladora 20,40,60,80,E0),(portadora ...),C0, transporte
P=dict(
 violin=(40,112,54,(0x31,0x1C,0x51,0x03,1),(0x61,0,0x74,0x17,0),0x0E), acordeon=(21,104,64,(0x24,0x1E,0x82,0x05,1),(0x21,0,0x83,0x17,1),0x0A),
 flauta=(73,104,76,(0x61,0x24,0x72,0x15,0),(0x61,0,0x73,0x16,0),0x02), flautin=(72,92,76,(0x62,0x28,0x72,0x15,0),(0x61,0,0x74,0x17,0),0x02),
 flautapan=(75,112,72,(0x62,0x20,0x82,0x25,0),(0x61,0,0x72,0x16,0),0x04), oboe=(68,96,58,(0x34,0x1A,0x82,0x15,0),(0x31,0x02,0x73,0x17,0),0x08),
 clarinete=(71,104,70,(0x22,0x1B,0x82,0x15,0),(0x21,0,0x83,0x17,0),0x00), fagot=(70,108,50,(0x21,0x14,0x82,0x15,0),(0x22,0x02,0x83,0x17,0),0x08),
 trompeta=(56,100,60,(0x21,0x18,0x72,0x25,0),(0x21,0,0x82,0x17,0),0x0E), sordina=(59,108,60,(0x31,0x12,0x82,0x15,0),(0x21,0x02,0x83,0x17,1),0x0C),
 trompa=(60,112,48,(0x21,0x20,0x62,0x25,0),(0x21,0,0x72,0x17,0),0x08), trombon=(57,108,74,(0x21,0x1A,0x62,0x25,0),(0x21,0,0x72,0x17,0),0x0C),
 cuerdas=(48,96,64,(0x21,0x1E,0x52,0x05,1),(0x61,0x02,0x63,0x06,0),0x0C), coro=(52,104,64,(0x61,0x26,0x52,0x04,0),(0x61,0x02,0x62,0x06,0),0x00),
 organo=(19,84,64,(0x21,0x0C,0xF2,0x07,0),(0x22,0x06,0xF2,0x07,0),0x01), clave=(6,100,56,(0x03,0x12,0xF3,0x34,1),(0x01,0,0xF4,0x57,0),0x08),
 celesta=(8,118,80,(0x07,0x1C,0xF4,0x35,0),(0x01,0,0xF3,0x36,0),0x00), glock=(9,96,84,(0x07,0x1A,0xF5,0x35,0),(0x02,0x04,0xF4,0x36,0),0x00),
 cajita=(10,120,70,(0x06,0x1E,0xF4,0x36,0),(0x01,0,0xF3,0x35,0),0x00), marimba=(12,124,78,(0x04,0x1A,0xF7,0x57,0),(0x01,0,0xF5,0x67,0),0x00),
 xilofono=(13,112,78,(0x03,0x16,0xF7,0x57,0),(0x01,0,0xF6,0x67,0),0x02), arpa=(46,116,40,(0x01,0x1A,0xF3,0x25,0),(0x01,0,0xF4,0x46,0),0x04),
 laud=(24,96,40,(0x01,0x13,0xF2,0x3F,0),(0x01,0x04,0xF5,0x78,0),0x0A), pizz=(45,112,46,(0x01,0x16,0xF5,0x67,0),(0x01,0,0xF6,0x68,0),0x06),
 tuba=(58,92,64,(0x21,0x16,0x83,0x35,0),(0x21,0x04,0x84,0x27,0),0x0A), contrabajo=(32,76,64,(0x21,0x17,0xA5,0x45,0),(0x21,0x03,0xA4,0x37,0),0x08),
 pizzbajo=(45,104,64,(0x01,0x14,0xF5,0x57,0),(0x01,0,0xF5,0x57,0),0x08))
RAPIDOS={"clave","celesta","glock","cajita","marimba","xilofono","arpa","laud","pizz","pizzbajo"} # se apagan solos: la nota se deja sonar
# ---- percusión: por compás de 4 tiempos (instante, golpe, fuerza); golpe -> (bit OPL, notas GM)
G=dict(bombo=(16,[(36,90)]),bombo_g=(16,[(36,100),(41,90)]),caja=(8,[(38,80)]),cajita=(8,[(38,55)]),escob=(1,[(42,45)]),charles=(1,[(42,65)]),pand=(1,[(54,72)]),palmas=(8,[(39,50),(76,40)]),
 plato=(2,[(49,85)]),gong=(2,[(52,75)]),tom=(4,[(45,90)]),tomg=(4,[(41,100)]),madera=(1,[(76,85)]),madera2=(1,[(77,85)]),maraca=(1,[(70,80)]),yunque=(3,[(56,60),(80,60)]),chasq=(8,[(37,80)]),dado=(1,[(75,75)]),dado2=(1,[(76,60)]))
PER=dict(nada=[],
 marcha=[(0,"bombo",1),(1,"caja",.8),(2,"bombo",.9),(3,"caja",.85),(3.5,"cajita",.8)],
 taberna=[(0,"bombo",1),(1,"palmas",.8),(2,"bombo",.95),(3,"palmas",.85)]+[(k+d,"pand",v) for k in range(4) for d,v in((0,.6),(2/3,.9))],
 escobillas=[(0,"bombo",.6),(2,"bombo",.55),(1,"cajita",.6),(3,"cajita",.65)]+[(k/2,"escob",.7+.2*(k%2)) for k in range(8)],
 caja_china=[(0,"madera2",.6),(1,"madera",.6),(2,"madera2",.6),(3,"madera",.6),(3+2/3,"madera",.4)],
 pandereta=[(0,"bombo",.85),(2,"bombo",.85),(1,"palmas",.6),(3,"palmas",.7)]+[(k/2,"pand",.55+.35*(k%2)) for k in range(8)],
 timbal=[(0,"tomg",.7),(2.5,"tom",.45),(3,"tomg",.5)], campana=[], chasquidos=[(1,"chasq",.8),(3,"chasq",.85),(0,"charles",.5),(2,"charles",.5),(1+2/3,"charles",.5),(3+2/3,"charles",.6)],
 maracas=[(k/2,"maraca",.6+.3*(k%2==0)) for k in range(8)]+[(0,"tom",.55),(2,"tom",.45)],
 yunque=[(0,"bombo_g",1),(2,"bombo_g",.95),(1,"yunque",.75),(3,"yunque",.8)], reloj=[(k,"madera" if k%2 else "madera2",.65) for k in range(4)],
 redobles=[(0,"tomg",.7)], dados=[(0,"bombo",.5),(1,"dado",.6),(2,"dado2",.6),(2.5,"dado",.45),(3,"dado",.7),(3.25,"dado2",.5)],
 gong=[(0,"madera2",.45),(1.5,"madera",.35)], ataque=[(0,"bombo",1),(1.5,"bombo",.8),(2,"bombo",.8),(1,"caja",.9),(3,"caja",.95),(3.5,"caja",.7)]+[(k/2,"charles",.6) for k in range(8)],
 funebre=[(0,"bombo",.9),(2,"bombo",.7),(3,"cajita",.8),(3.5,"cajita",.6),(3.75,"cajita",.7)],
 heroica=[(0,"bombo_g",.95),(2,"bombo",.8),(1,"caja",.65),(3,"caja",.75),(3.5,"cajita",.8),(3.75,"cajita",.8)],
 circo=[(k,"bombo",.95) for k in(0,2)]+[(k,"caja",.75) for k in(1,3)]+[(k+.5,"charles",.7) for k in range(4)])
def monta(s):
    """Partitura -> lista de notas (papel, instrumento, inicio y duración en tiempos, altura, fuerza)."""
    t,sub,L=s["tema"],s["sub"],s["tiempos"];o=ORQ[t];n=[];sec=lambda b,l:l[int(b//32)%len(l)]
    for papel in("solo","dos"):
        for a,d,p,v in s[papel]:
            b=a/sub;i=sec(b,o[papel]);ac=1 if a%(2*sub)==0 else .92 if a%sub==0 else .84
            if papel=="dos" and i==sec(b,o["solo"]) and i not in RAPIDOS:v*=.85
            n.append((papel,i,b,d/sub*.93,p,min(1,v*ac*(1 if papel=="solo" else .8))))
    for a,d,p,v in s["bajo"]:n.append(("bajo",o["bajo"],a/sub,d/sub*.9,p,min(1,.75+.2*v+(.05 if a%(4*sub)==0 else 0))))
    ac=s["acordes"];corto=.5/1 if sub!=3 else 1/3
    def notas(r,m):
        q=[r,r+(3 if m else 4),r+7];return sorted(53+(x-53)%12 for x in q)
    for g,(r,m) in enumerate(ac):
        b=2*g;q=notas(r,m);e=o["est"]
        if e=="sost":
            if g%2 and ac[g-1]==ac[g]:continue
            largo=4 if g%2==0 and g+1<len(ac) and ac[g+1]==ac[g] else 2;ev=[(b,largo*.96,.62)]
        elif e=="om":ev=[(b+k+(2/3 if sub==3 else .5),corto*.8,.62+.08*k) for k in(0,1)]
        elif e=="back":ev=[(b+1,.5,.65)]
        else:ev=[(b+k/2,.3,.6 if k%2 else .72) for k in range(4)]
        for x,d,v in ev:n+=[("ac"+str(j),o["ac"],x,d,p,v) for j,p in enumerate(q)]
    pat=PER[o["per"]]
    for c in range(L//4):
        for x,g,v in pat:n.append(("per",g,c*4+x,.2,0,v))
        fin=c%8==7
        if fin and o["per"] in("marcha","heroica","circo","ataque","pandereta","taberna"):n+=[("per","tom",c*4+3+k*(1/3 if sub==3 else .25),.2,0,.6+.12*k) for k in range(3 if sub==3 else 4)]
        if o["per"] in("redobles","timbal","gong") and fin:n+=[("per","tom" if k%2 else "tomg",c*4+2+k/4,.2,0,.25+.09*k) for k in range(8)]
        if c%8==0 and o["per"] in("marcha","heroica","circo","ataque"):n.append(("per","plato",c*4,.3,0,.8))
        if c%4==0 and o["per"] in("gong","redobles","yunque"):n.append(("per","gong",c*4,.3,0,.7))
        if o["per"]=="campana" and c%2==0:n.append(("bajo2","campanas",c*4,3.5,60+(ac[c*2][0])%12,.7))
    return n
MOD=[0,1,2,8,9,10]
ATEN=dict(cuerdas=11,coro=10,organo=9) # los acordes tenidos, tres voces a la vez, van por debajo de la melodía
def opl(n,vuelta,L,total):
    o=pyopl.opl(SR,2,1);w=lambda r,v:o.writeReg(r,v&255);est,hz,ult={}, {}, {}
    w(1,0x20);w(8,0)
    for op,q in((16,(0,0x0B,0xA8,0x4C,0)),(19,(0,0x04,0xD6,0x4F,0)),(20,(0x0C,0x09,0xF8,0xB6,0)),(17,(0x0C,0x0C,0xF7,0xB8,0)),(18,(0x04,0x04,0xF7,0xB6,0)),(21,(1,0x10,0xF5,0x75,0))):
        for b,v in zip((0x20,0x40,0x60,0x80,0xE0),q):w(b+op,v)
    def frec(c,p,on):
        f=440*2**((p-69)/12)
        for b in range(8):
            fn=round(f*2**(20-b)/49716)
            if fn<1024:break
        w(0xA0+c,fn);w(0xB0+c,(0x20 if on else 0)|b<<2|fn>>8);return b<<2|fn>>8
    frec(6,36,0);frec(7,67,0);frec(8,48,0);rit=0x20;w(0xBD,rit)
    CAN=dict(solo=0,dos=1,ac0=2,ac1=3,ac2=4,bajo=5);evs=[];idn=0
    for v in range(3):
        for papel,i,b,d,p,f in n:
            t=(b/L+v)*vuelta
            if t>=total:continue
            if papel=="per":m=G[i][0];evs+=[(t,2,"r",m,f,0,0,0),(t+.05,0,"r",-m,0,0,0,0)];continue
            if papel not in CAN:continue
            idn+=1;c=CAN[papel];evs+=[(t,1,"n",c,i,p,f,idn),(t+d*vuelta/L-.004,0,"f",c,0,p,0,idn)]
    evs.sort(key=lambda e:(round(e[0]*SR),e[1]));sal=[];pos=0
    CARR={16:19,8:20,4:18,2:21,1:17};TLB={16:4,8:9,4:4,2:16,1:12}
    for e in evs+[(total,9,"z",0,0,0,0,0)]:
        a=min(int(e[0]*SR),int(total*SR))//2*2  # el emulador pide 2 muestras como mínimo
        while pos<a:
            k=min(512,a-pos);b=bytearray(k*2);o.getSamples(b);sal.append(np.frombuffer(bytes(b),np.int16));pos+=k
        _,_,q,c,i,p,f,idn=e
        if q=="r":
            if c>0:
                for m in(16,8,4,2,1):
                    if c&m:w(0x40+CARR[m],TLB[m]+int((1-i)*20))
                rit|=c
            else:rit&=~(-c)
            w(0xBD,rit)
        elif q=="n":
            if c in ult:w(0xB0+c,hz[c])
            _,_,_,m,k,fb=P[i]
            if est.get(c)!=i:
                est[c]=i
                for op,z in((MOD[c],m),(MOD[c]+3,k)):
                    for r,x in zip((0x20,0x40,0x60,0x80,0xE0),z):w(r+op,x)
                w(0xC0+c,fb)
            baja=int(round((1-f)*20))+(ATEN.get(i,5) if c in(2,3,4) else 4 if c==1 else 0)
            w(0x40+MOD[c]+3,min(63,k[1]+baja))
            if fb&1:w(0x40+MOD[c],min(63,m[1]+baja))
            hz[c]=frec(c,p,1);ult[c]=idn
        elif q=="f" and ult.get(c)==idn:w(0xB0+c,hz[c]);ult.pop(c)
    x=np.concatenate(sal).astype(np.float64)/32768;x=sosfilt(butter(2,28,"high",fs=SR,output="sos"),x);return np.stack([x,x],1)
def gm(n,vuelta,L,total,midi=None):
    pm=pretty_midi.PrettyMIDI(initial_tempo=60*L/vuelta,resolution=960);I={}
    def ins(papel,i):
        k=(papel[:2],i)
        if k not in I:
            pr,vol,pan=(14,100,64) if i=="campanas" else (0,96,64) if papel=="per" else P[i][:3];per=papel=="per"
            z=pretty_midi.Instrument(0 if per else pr,is_drum=per,name="percusion" if per else f"{papel[:2]} {i}")
            if papel[:2]=="ac":vol=int(vol*.78)
            if papel=="dos":vol=int(vol*.86);pan=128-pan if pan!=64 else 82
            for cc,v in((7,96 if per else vol),(10,64 if per else pan),(91,30 if papel=="bajo" else 58),(93,18)):z.control_changes.append(pretty_midi.ControlChange(cc,v,0))
            I[k]=z;pm.instruments.append(z)
        return I[k]
    for v in range(3):
        for j,(papel,i,b,d,p,f) in enumerate(n):
            t=(b/L+v)*vuelta
            if t>=total:continue
            t=max(0,t+np.sin(j*12.9898)*.003*(papel!="per"))
            for q,z in (G[i][1] if papel=="per" else [(p,{"so":116,"do":98,"ba":106,"ac":92}[papel[:2]])]):
                ins(papel,"perc" if papel=="per" else i).notes.append(pretty_midi.Note(int(np.clip(z*f*(1.1 if papel=="per" else 1),8,127)),q,t,t+max(.05,d*vuelta/L)+(.22 if papel[:2]=="ac" and d>1.5 else 0)))
    with tempfile.TemporaryDirectory() as d:
        pm.write(d+"/a.mid")
        if midi:
            import shutil;shutil.copy(d+"/a.mid",midi)
        subprocess.run(["fluidsynth","-ni","-q","-g","0.4","-r",str(SR),"-R","1","-C","1","-F",d+"/a.wav",SF,d+"/a.mid"],check=True,capture_output=True)
        r=subprocess.run(["ffmpeg","-v","error","-i",d+"/a.wav","-af","lowpass=f=15000,bass=g=-4:f=130","-ac","2","-f","f32le","-"],capture_output=True,check=True).stdout
    x=np.frombuffer(r,np.float32).reshape(-1,2).astype(np.float64);m=int(total*SR);return np.pad(x,((0,max(0,m-len(x))),(0,0)))[:m]
def ff(x,af,sal=None):
    c=["ffmpeg","-hide_banner","-nostats"]+(["-v","error"] if not sal=="log" else [])+["-f","f32le","-ar",str(SR),"-ac","2","-i","-","-af",af]+(["-f","null","-"] if sal=="log" else ["-f","f32le","-"])
    r=subprocess.run(c,input=x.astype(np.float32).tobytes(),capture_output=True,check=True)
    return r.stderr.decode() if sal=="log" else np.frombuffer(r.stdout,np.float32).reshape(-1,2).astype(np.float64)
def lufs(x):
    s=ff(x,"ebur128=peak=true","log");s=s[s.rfind("Summary:"):];return float(s.split("I:")[1].split()[0]),float(s.split("Peak:")[1].split()[0])
def bucle(x,N):
    """Segunda vuelta entera; su principio se funde con el de la tercera, que ya trae las colas del final: la unión no se nota."""
    y=x[N:2*N].copy();k=int(.03*SR);f=np.linspace(0,1,k)[:,None];y[:k]=x[2*N:2*N+k]*(1-f)+y[:k]*f;return y
def hace(t):
    s=json.load(open(f"{AQ}/partituras/{t}.json"));L=s["tiempos"];N=round(L*60/s["bpm"]*SR);v=N/SR;n=monta(s);total=2*v+1;res={}
    for tar,x in(("sb",opl(n,v,L,total)),("roland",gm(n,v,L,total))):
        g=OBJ-lufs(x[N:2*N])[0]
        for _ in range(3):
            z=bucle(ff(x*10**(g/20),"alimiter=limit=0.84:attack=4:release=60:level=0:latency=1"),N);I,pk=lufs(z)
            if abs(I-OBJ)<.15:break
            g+=OBJ-I
        d=f"{RAIZ}/public/musica/{tar}";os.makedirs(d,exist_ok=True)
        subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(SR),"-ac","2","-i","-"]+(["-af","pan=mono|c0=c0","-q:a","4"] if tar=="sb" else ["-q:a","4"])+["-c:a","libvorbis",f"{d}/{t}.ogg"],input=z.astype(np.float32).tobytes(),check=True)
        res[tar]=(round(I,1),round(pk,1))
    print(t,round(v,2),"s",res,flush=True);return dict(dur=round(v,4),bpm=round(s["bpm"],3),fase=0)
if __name__=="__main__":
    ts=sys.argv[1:] or sorted(ORQ)
    from multiprocessing import Pool
    with Pool(min(4,len(ts))) as p:r=dict(zip(ts,p.map(hace,ts,chunksize=1)))
    j=f"{RAIZ}/public/datos/musica-pulso-tarjetas.json";a=json.load(open(j)) if os.path.exists(j) else {};a.update(r)
    open(j,"w").write(json.dumps(dict(sorted(a.items())),indent=1)+"\n")
