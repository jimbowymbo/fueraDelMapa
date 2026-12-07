import re,sys,collections
import os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','biblia','')
def rows(f):
    out=[]
    for l in open(B+f,encoding='utf8'):
        if l.startswith('|') and not l.startswith('| ---'):
            out.append([c.strip() for c in l.strip().strip('|').split('|')])
    return out[1:]
S={int(r[0]):r for r in rows('pantallas.md')}
O={r[0]:r for r in rows('objetos.md')}
P={r[0]:r for r in rows('puzles.md')}
err=[]
assert len(S)==105 and sorted(S)==list(range(1,106)),len(S)
acts=collections.Counter(r[2] for r in S.values()); print('actos',dict(acts))
ex={n:[int(x) for x in r[4].split(',')] for n,r in S.items()}
for n,e in ex.items():
    for m in e:
        if n not in ex.get(m,[]): err.append(f'salida asimétrica {n}->{m}')
seen={1};st=[1]
while st:
    for m in ex[st.pop()]:
        if m not in seen: seen.add(m);st.append(m)
if len(seen)!=105: err.append('pantallas inalcanzables')
split=lambda s:[x.strip() for x in s.split(',') if x.strip()]
gives={}
for pid,r in P.items():
    if int(r[2]) not in S: err.append(pid+' pantalla')
    for q in split(r[3]):
        if not q.startswith(('VERA','ORSOLO')) and q not in O and q not in P: err.append(f'{pid} requiere desconocido {q}')
    for g in split(r[4]):
        if g not in O: err.append(f'{pid} da desconocido {g}')
        if g in gives: err.append(f'{g} dado dos veces')
        gives[g]=pid
for oid,r in O.items():
    v=r[3]
    if v.startswith('P'):
        if gives.get(oid)!=v: err.append(f'{oid} vía {v} no coincide con {gives.get(oid)}')
    elif oid in gives: err.append(f'{oid} libre pero dado por {gives[oid]}')
# simulación
have={o for o,r in O.items() if r[3] in('inicial','libre')}
done=set();order=[]
ch=True
while ch:
    ch=False
    for pid,r in P.items():
        if pid in done: continue
        req=split(r[3])
        ok=all((q in have) or (q in done) or q.startswith(('VERA','ORSOLO')) for q in req)
        if ok: done.add(pid);have|=set(split(r[4]));order.append(pid);ch=True
miss=set(P)-done
if miss: err.append('irresolubles: '+','.join(sorted(miss)))
# usos
zone=lambda n:S[n][3]; act=lambda n:S[n][2]
uses=collections.defaultdict(list)
for pid,r in P.items():
    for q in split(r[3]):
        if q in O: uses[q].append(pid)
unused=[o for o in O if not uses[o] and o not in('O17','O44','O45')]
if unused: err.append('sin uso: '+','.join(unused))
dz=sum(1 for o in O if any(zone(int(P[p][2]))!=zone(int(O[o][2])) for p in uses[o]))
ca=[o for o in O if any(act(int(P[p][2]))!=act(int(O[o][2])) for p in uses[o])]
print('objetos',len(O),'puzles',len(P),'usados en otra zona',dz,round(100*dz/len(O)),'%','cruzan acto',len(ca))
pa=collections.Counter(act(int(r[2])) for r in P.values()); print('puzles por acto',dict(pa))
with open(B+'objetos-uso.md','w',encoding='utf8') as f:
    f.write('| ID | Objeto | Se obtiene | Se usa en | Notas |\n| --- | --- | --- | --- | --- |\n')
    for o,r in O.items():
        u=', '.join(f'{p} ({P[p][2]})' for p in uses[o]) or 'decisión'
        f.write(f'| {o} | {r[1]} | {r[2]}, {r[3]} | {u} | {r[4]} |\n')
print('ERRORES',err or 'ninguno')
# cierre de requisitos por final
def closure(t,acc=None):
    acc=acc if acc is not None else set()
    if t in acc: return acc
    acc.add(t)
    for q in split(P[t][3]):
        if q.startswith(('VERA','ORSOLO')): continue
        closure(q if q in P else gives.get(q,None) or t,acc) if (q in P or q in gives) else None
    return acc
base=closure('P505')
print('ruta obligatoria hasta P505:',len(base),'puzles')
for f in('F1','F2','F3','F4'):
    print(f,'extra:',sorted(closure(f)-base-{f}))
print('nunca requeridos por ningún final:',sorted(set(P)-set().union(*[closure(f) for f in('F1','F2','F3','F4')])))

# decisiones acumuladas: V1..V5 (Vera) y O1, O2 (Orsolo). Un final se cierra solo por decisiones.
import itertools
def abierto(f,v,o):
    for q in split(P[f][3]):
        m=re.match(r'(VERA|ORSOLO)(>=|<=)(\d)',q)
        if m:
            x=v if m[1]=='VERA' else o; n=int(m[3])
            if not (x>=n if m[2]=='>=' else x<=n): return False
    return True
alc=collections.Counter(); peor=4
for v in range(6):
    for o in range(3):
        ab=[f for f in('F1','F2','F3','F4') if abierto(f,v,o)]
        peor=min(peor,len(ab))
        for f in ab: alc[f]+=1
        print(f'Vera {v}/5, Orsolo {o}/2 ->',' '.join(ab))
assert peor>=1,'hay una combinación de decisiones sin ningún final'
assert all(alc[f]>0 for f in('F1','F2','F3','F4')),'un final no es alcanzable con ninguna combinación'
print('decisiones: cada final abierto en alguna combinación; mínimo de finales abiertos =',peor)
