"""PNJ integrado en el mueble del fondo: edita con FLUX un recorte del fondo de la pantalla y recorta lo que cambia.
python3 escena.py gen <clave> <pantalla> x0 y0 x1 y1 <pnj> <semilla> "<prompt>"   (coordenadas reales 1280x800)
python3 escena.py habla <clave> ; python3 escena.py hoja <clave> <actor_x_logico> <actor_y_logico>"""
import sys, json, os, urllib.request, numpy as np, cv2
sys.path.insert(0,'/home/user/poses')
from PIL import Image
A='/home/user/fueraDelMapa/'; D='/mnt/project-files/juego/poses/escena/'
def fondo(p):
    d=json.load(open(A+f'public/datos/pantallas/{p}.json')); f=d['fondo']
    im=np.array(Image.open(A+f'arte-manual/{f}.png')); pal=np.vstack([[0,0,0],json.load(open(A+f'arte-manual/{f}.pal.json'))]).astype(np.uint8); return Image.fromarray(pal[im])
cmd=sys.argv[1]; k=sys.argv[2]; meta=D+k+'.json'
if cmd=='gen':
    import gen
    p,x0,y0,x1,y1,pnj,sem,prompt=sys.argv[3],*map(int,sys.argv[4:8]),sys.argv[8],int(sys.argv[9]),sys.argv[10]
    c=fondo(p).crop((x0,y0,x1,y1)); c.save(D+k+'_fondo.png'); w,h=c.size; s=1024/max(w,h); W,H=int(w*s)//16*16,int(h*s)//16*16
    d,u=gen.llama('fal-ai/flux-2-pro/edit',{'prompt':prompt,'image_urls':[gen.uri(D+k+'_fondo.png'),gen.uri(f'/mnt/project-files/juego/flux/personajes/{pnj}.png')],'image_size':{'width':W,'height':H},'output_format':'png','seed':sem,'safety_tolerance':'2'})
    urllib.request.urlretrieve(d['images'][0]['url'],D+k+'_s%d.png'%sem); json.dump({'p':p,'box':[x0,y0,x1,y1],'pnj':pnj},open(meta,'w')); print(u)
elif cmd=='habla':
    import gen
    sem=int(sys.argv[3]); src=D+k+'_s%d.png'%sem; W,H=Image.open(src).size
    pr="Keep this image exactly the same: same scene, character, pose, framing, colours. Change only this: the seated character is speaking, mouth clearly open in mid-word."
    d,u=gen.llama('fal-ai/flux-2-pro/edit',{'prompt':pr,'image_urls':[gen.uri(src)],'image_size':{'width':W,'height':H},'output_format':'png','seed':sem,'safety_tolerance':'2'})
    urllib.request.urlretrieve(d['images'][0]['url'],D+k+'_habla.png'); print(u)
elif cmd=='hoja':
    sem=int(sys.argv[3]); M=json.load(open(meta)); x0,y0,x1,y1=M['box']; w,h=x1-x0,y1-y0
    o=np.array(Image.open(D+k+'_fondo.png').convert('RGB')).astype(int)
    q=np.array(Image.open(D+k+'_s%d.png'%sem).convert('RGB').resize((w,h),Image.LANCZOS))
    hb=np.array(Image.open(D+k+'_habla.png').convert('RGB').resize((w,h),Image.LANCZOS)) if os.path.exists(D+k+'_habla.png') else q
    def mascara(n):
        d=cv2.GaussianBlur(np.abs(o-n.astype(int)).sum(2).astype(np.float32),(0,0),1.5); b=(d>60).astype(np.uint8)
        b=cv2.morphologyEx(b,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); n_,lab,st,_=cv2.connectedComponentsWithStats(b)
        b=np.isin(lab,[i for i in range(1,n_) if st[i,4]>300]).astype(np.uint8); b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
        ff=b.copy(); mk=np.zeros((h+2,w+2),np.uint8); cv2.floodFill(ff,mk,(0,0),1); b=b|(1-ff)
        dark=cv2.dilate((n.max(2)<95).astype(np.uint8),np.ones((3,3),np.uint8)); ff=dark.copy(); mk=np.zeros((h+2,w+2),np.uint8); cv2.floodFill(ff,mk,(0,0),1)
        ins=cv2.erode((1-ff)|dark,np.ones((2,2),np.uint8)); n_,lab,st,_=cv2.connectedComponentsWithStats(ins)
        add=np.isin(lab,[i for i in range(1,n_) if st[i,4]<w*h*0.05 and (b[lab==i]>0).mean()>0.5]).astype(np.uint8)
        return cv2.erode(b|add,np.ones((2,2),np.uint8))
    so=D+k+'_solo.png'
    if os.path.exists(so):  # silueta: la misma figura editada sobre magenta (más fiable que la diferencia con el fondo)
        sv=np.array(Image.open(so).convert('RGB').resize((w,h),Image.LANCZOS)).astype(int); r,g,b_=sv[...,0],sv[...,1],sv[...,2]
        m=(~((np.minimum(r,b_)-g>90))).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
        n_,lab,st,_=cv2.connectedComponentsWithStats(m); m=np.isin(lab,[i for i in range(1,n_) if st[i,4]>200]).astype(np.uint8)
        ff=m.copy(); mk=np.zeros((h+2,w+2),np.uint8); cv2.floodFill(ff,mk,(0,0),1); m=cv2.erode(m|(1-ff),np.ones((2,2),np.uint8))
    else: m=mascara(q)|mascara(hb)
    for rng in json.loads(sys.argv[6]) if len(sys.argv)>6 else []: m[rng[1]:rng[3],rng[0]:rng[2]]=0
    ax,ay=float(sys.argv[4])*4,float(sys.argv[5])*4  # ancla (pies) en px reales
    ys,xs=np.nonzero(m); FW=int(np.ceil(max(ax-(x0+xs.min()),(x0+xs.max())-ax)*2/8+1)*8); FH=int(np.ceil((ay-(y0+ys.min()))/4+1)*4)
    hoja=np.zeros((FH,FW*2,4),np.uint8)
    for i,n in enumerate((q,hb)):
        f=np.dstack([n,m*255]).astype(np.uint8)
        for yy in range(h):
            ry=int(FH-(ay-(y0+yy)))
            if not 0<=ry<FH: continue
            rx=((x0+np.arange(w))-(ax-FW/2)).astype(int); ok=(rx>=0)&(rx<FW)&(m[yy]>0); hoja[ry,i*FW+rx[ok]]=f[yy,ok]
    cz='/mnt/project-files/juego/poses/cerrado/'+k+'_full.png'
    if os.path.exists(cz):  # fotograma de ojos cerrados para el parpadeo (anima/pnj.py)
        cq=np.array(Image.open(cz).convert('RGB').resize((w,h),Image.LANCZOS)); f=np.dstack([cq,m*255]).astype(np.uint8); fc=np.zeros((FH,FW,4),np.uint8)
        for yy in range(h):
            ry=int(FH-(ay-(y0+yy)))
            if not 0<=ry<FH: continue
            rx=((x0+np.arange(w))-(ax-FW/2)).astype(int); ok=(rx>=0)&(rx<FW)&(m[yy]>0); fc[ry,rx[ok]]=f[yy,ok]
        dc=A+'herramientas/anima/fuentes/pnj/cerrado/'; os.makedirs(dc,exist_ok=True); Image.fromarray(fc).save(dc+f'pnj_{k}.png'); print('cerrado',k)
    if os.environ.get('SOLO_CERRADO'): raise SystemExit
    Image.fromarray(hoja).save(A+f'arte-manual/rgba-src/pnj_{k}.png')
    json.dump({'fw':FW/4,'fh':FH/4,'zoom':1,'anims':{'quieto':{'fila':0,'col':0,'n':1},'hablar':{'fila':0,'col':0,'n':2}}},open(A+f'arte-manual/rgba-src/pnj_{k}.json','w'))
    c=o.copy(); c[m>0]=q[m>0]; Image.fromarray(c.astype(np.uint8)).save(D+k+'_comp.png'); print(FW,FH)
