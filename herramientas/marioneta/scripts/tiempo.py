"""Animaciones fluidas del Guardián del Tiempo. Dos pasos, con RIFE (licencia MIT) en medio para los cuadros intermedios:
   python -I scripts/tiempo.py PROYECTO tiempo pedir      → rife/in y rife/l.json
   rife/py313/python.exe rife/mid.py rife/l.json          → rife/out
   python -I scripts/tiempo.py PROYECTO tiempo montar     → tiras en assets/personajes/tiempo (y rife/ver_*.png)"""
import sys,json; sys.path[:0]=['pylib','scripts']
MODE=sys.argv[3]; SOLO_=sys.argv[4:]; _g=[sys.argv[0],sys.argv[1],'tiempo']; sys.argv=_g
exec(open('scripts/gen4.py',encoding='utf8').read().rsplit("\nif __name__=='__main__'",1)[0])
N=16
s,o=strips4('tiempo'); c=s.c; V4=('','_abajo','_arriba'); OUT=f'{P}/assets/personajes/tiempo'
JOBS=[]; KEYS={}
def key(name,im): KEYS[name]=im
def pair(a,b,ts): JOBS.append((a,b,list(ts),f'{a}__{b}'))
def fr(a,b,i): return Image.open(f'rife/out/{a}__{b}_{i}.png').convert('RGBA')
Q=(.25,.75); T3=(.25,.5,.75)
def run(names,ts=Q):
    """Encadena dibujos clave con sus intermedios. `ts` puede ser una lista, una por pareja; 'x' funde sin mover."""
    r=[]
    for i,n in enumerate(names):
        r.append(KEYS[n])
        if i+1<len(names):
            t=ts[i] if isinstance(ts,list) else ts
            if MODE=='pedir': pair(n,names[i+1],t)
            else: r+=[fr(n,names[i+1],k) for k in range(len(t))]
    return r
for g in ('galleta','reloj','chasquido','arcoiris','capucha','poner','hit','hitR','hitL','hitB','esp','espB','espL','espR','ko','hab'):
    for i,im in enumerate(c[g]): key(f'{g}{i}',im)
for v in V4:
    for t in('atacar','atacar_caminando'):
        for i,im in enumerate(o[t+v]): key(f'{t}{v}{i}',im)
ST={}; ORD={}
for v in V4:
    for t in('atacar','atacar_caminando'): ST[t+v]=run([f'{t}{v}{i}' for i in range(3)])
for v,g in(('','hitR'),('_izquierda','hitL'),('_abajo','hit'),('_arriba','hitB')):
    ST['herido'+v]=run([g+'0',g+'1']); ST['herido_grave'+v]=ST['herido'+v]; ORD['herido_grave'+v]=[3,3,2,1,0,0,1,2,3,3,2,1,0]
key('idle',o['quieto_abajo'][0]); key('perfil',o['quieto'][0]); key('salto',c['dashR'][1]); key('salto2',c['dashR'][2])
ST['morir']=run(['hit1']+[f'ko{i}' for i in range(5)],[Q,T3,Q,Q,T3])
for v,g in(('_abajo','esp'),('','espR'),('_izquierda','espL'),('_arriba','espB')): ST['recargar'+v]=run([g+'0',g+'1',g+'2'],T3); ORD['recargar'+v]=[0]*14+[1,2,3]+[4]*20+[5,6,7]+[8]*18+[7,6,5]+[4]*4
ST['habilidad']=run([f'hab{i}' for i in range(4)])
W7=lambda n:KEYS[n] if KEYS[n].width==WIDE else wide(KEYS[n])
for i in range(4): key(f'inv{i}',W7(f'chasquido{i}'))
for i in range(1,5): key(f'inv{i+3}',W7(f'arcoiris{i}'))
ST['invocar']=run([f'inv{i}' for i in range(8)])
# Gestos que se ven al usar una habilidad: el chasquido y el reloj.
ST['chasquido']=run([f'inv{i}' for i in range(4)])+([] if MODE=='pedir' else []); ORD['chasquido']=[0,0,1,2,3,3,4,5,6,6,7,8,9,9,9]
key('idleW',W7('idle'))
ST['reloj']=run([f'reloj{i}' for i in range(5)],[Q,T3,T3,Q]); ORD['reloj']=[0,1,2,3,3,4,5,6,7,7,8,9,10,11,11,11,11,12,13,14]
# Galleta: abre la grieta, mete la mano, la saca, come a mordiscos y saluda.
ST['gesto_galleta']=run(['idle']+[f'galleta{i}' for i in range(7)]+['idle'],[Q,T3,T3,T3,Q,Q,Q,Q])
# Capucha.
ST['gesto_capucha']=run(['idle','poner0'])+run(['poner1','poner2','capucha0'],[T3,Q])+run(['capucha0','capucha1','capucha2'],Q)+run(['capucha3','capucha4','capucha5'],T3)+run(['capucha6','idle'],Q)
walk=[s.view('',i/N) for i in range(0,N,2)]; key('paso',walk[0])
turn=run(['idle','paso']); land=run(['salto2','perfil','idle'])
if MODE=='pedir':
    import os; os.makedirs('rife/in',exist_ok=True); used={n for j in JOBS for n in j[:2]}
    for n in used:
        im=KEYS[n]; other=[KEYS[a if b==n else b].width for a,b,*_ in JOBS if n in(a,b)]; im.save(f'rife/in/{n}.png')
        assert all(w==im.width for w in other),(n,im.width,other)
    json.dump(JOBS,open('rife/l.json','w')); print(len(JOBS),'parejas'); sys.exit()

# --- La grieta: capas propias, para que entre y salga de verdad por ella -------------
pt=Image.open(f'{P}/assets/efectos/portal_tiempo.webp').convert('RGBA'); PF=[pt.crop((i*192,0,i*192+192,192)) for i in range(12)]
GEAR=Image.open(f'{P}/assets/efectos/engranaje_a_tiempo.webp').convert('RGBA'); GF=[GEAR.crop((i*128,0,i*128+128,128)) for i in range(16)]
BASE=FY-168
def gate(f,k,x,top=1.):
    """Grieta abierta en proporción k, centrada en x, con dos engranajes que asoman detrás."""
    if k<=.03: return Image.new('RGBA',(WIDE,CH))
    w,h=max(2,int(330*k)),max(2,int(330*(.35+.65*min(1,k)))); e=Image.new('RGBA',(WIDE,CH)); cx=CX+(WIDE-CW)//2+x
    for dx,dy,z,q in((-52,-74,62,0),(56,66,74,5)):
        z=int(z*min(1,k)); g=GF[(f*2+q)%16].resize((max(2,z),max(2,z)),Image.LANCZOS); e.alpha_composite(g,(int(cx+dx*k-z/2),int(BASE+dy*k-z/2)))
    e.alpha_composite(PF[f%12].resize((w,h),Image.LANCZOS),(max(0,int(cx-w/2)),max(0,int(BASE-h/2)))); return e
def inside(im,x,keep):
    """Lo que ya cruzó la grieta no se ve. keep: 'antes' o 'después' del borde."""
    a=np.asarray(im).copy(); yy,xx=np.mgrid[0:CH,0:WIDE]; edge=CX+(WIDE-CW)//2+x+(16 if keep=='antes' else -16)*np.sqrt(np.clip(1-((yy-BASE)/150)**2,0,1))
    m=np.clip((edge-xx)/10 if keep=='antes' else (xx-edge)/10,0,1); a[...,3]=(a[...,3]*m).astype(np.uint8); return Image.fromarray(a)
def glow(im,f):
    if f<=0: return im
    a=np.asarray(im).astype(float); a[...,:3]+=(np.array([226,190,255])-a[...,:3])*f; return Image.fromarray(a.astype(np.uint8))
def put(im,x,y=0): return shift(im if im.width==WIDE else wide(im),x,y)
def star(e,x,y,z):
    d=np.zeros((CH,WIDE)); yy,xx=np.mgrid[0:CH,0:WIDE]; q=np.clip(1.2-(np.sqrt(abs(xx-x)/z)+np.sqrt(abs(yy-y)/z))*1.2,0,1); a=np.zeros((CH,WIDE,4),np.uint8); a[...,:3]=(255,240,190); a[...,3]=(q*255).astype(np.uint8); return over(e,Image.fromarray(a))
OPEN=[.12,.45,.85,1.12,1.]
def leave():
    r=[]; X=165
    for i,k in enumerate(OPEN): r.append(over(gate(i,k,X),put(KEYS['idle'],0)))
    for i,im in enumerate(turn[1:3]): r.append(over(gate(5+i,1,X),put(im,4+4*i)))
    for i in range(8): r.append(over(gate(7+i,1,X),put(walk[i],10+int(8.5*i))))
    lp=[(c['dashR'][0],82,-4),(c['dashR'][1],112,-14),(c['dashR'][1],150,-18),(c['dashR'][2],192,-14),(c['dashR'][2],240,-8),(c['dashR'][2],300,-4)]
    for i,(im,x,y) in enumerate(lp): r.append(over(gate(15+i,1+.06*np.sin(i*1.3),X),inside(glow(put(im,x,y),.12*i),X,'antes')))
    cx=CX+(WIDE-CW)//2+X
    for i,k in enumerate((1.12,.8,.45,.15)): r.append(star(gate(21+i,k,X),cx,BASE,24+26*i))
    r.append(star(Image.new('RGBA',(WIDE,CH)),cx,BASE,60)); r.append(star(Image.new('RGBA',(WIDE,CH)),cx,BASE,22)); return r
def arrive():
    r=[]; X=-135; cx=CX+(WIDE-CW)//2+X; r.append(star(Image.new('RGBA',(WIDE,CH)),cx,BASE,40))
    for i,k in enumerate(OPEN): r.append(gate(i,k,X))
    lp=[(c['dashR'][2],-210,-6),(c['dashR'][2],-165,-14),(c['dashR'][2],-118,-20),(c['dashR'][1],-72,-22),(c['dashR'][1],-34,-14),(c['dashR'][2],-10,-4)]
    for i,(im,x,y) in enumerate(lp): r.append(over(gate(6+i,1+.06*np.sin(i*1.3),X),inside(glow(put(im,x,y),max(0,.5-.12*i)),X,'después')))
    for i,(im,k) in enumerate(zip(land[1:],(1,1.1,.75,.4,.12,0))): r.append(over(gate(12+i,k,X),put(im,-5 if i<2 else 0)))
    r.append(put(KEYS['idle'],0)); return r
A,B=leave(),arrive(); e0=len(A)-1; ST['gesto_grieta']=A+B; ORD['gesto_grieta']=list(range(len(A)))+[e0]*8+list(range(len(A),len(A)+len(B)))
ST['aparecer']=B

# --- Capucha: asoma por detrás y luego pasa por encima del pelo ----------------------
def hood(k):
    """k de 0 a 1: primero detrás de la cabeza, después cubre desde arriba hasta la frente."""
    a,b=KEYS['poner0'],KEYS['poner1']; yy=np.mgrid[0:CH,0:CW][0]; head=np.asarray(b).copy(); neck=196; head[...,3]=(head[...,3]*np.clip((neck-yy)/6,0,1)).astype(np.uint8); h=Image.fromarray(head)
    if k<.5:
        z=.92+.3*k; zx=1.02+.24*k; h=h.convert('RGBa').transform((CW,CH),Image.AFFINE,(1/zx,0,CX-CX/zx,0,1/z,neck-neck/z),Image.BICUBIC).convert('RGBA'); return over(h,a)
    q=np.asarray(b).copy(); line=20+(k-.5)*2*230; q[...,3]=(q[...,3]*np.clip((line-yy)/14,0,1)).astype(np.uint8); return over(h,a,Image.fromarray(q))
up=[hood(k) for k in(.08,.25,.42,.6,.8)]
G=ST['gesto_capucha']; p1=G[:4]; rest=G[4:]; n2=8; body=rest[:n2]; off=rest[n2:n2+7]; hair=rest[n2+7:n2+7+9]; end=rest[n2+16:]
down=[hood(k) for k in(.8,.6,.42,.25,.08)]
ST['gesto_capucha']=p1+up+body+off+down[:0]+hair+end; L0=len(p1); L1=L0+5; L2=L1+8; L3=L2+7; L4=L3+9
R=lambda a,b:list(range(a,b)); U=R(L0,L1)
ORD['gesto_capucha']=[0,1,2,3,3]+U+R(L1,L2)+[L2]*22+R(L2+1,L3)+U[::-1]+[3,3]+[L3]*3+R(L3+1,L3+5)+[L3+4]*4+[L3+3,L3+4,L3+5,L3+6,L3+7]+[L3+8]*3+R(L4,L4+len(end))
g=lambda i:0 if i==0 else 1  # galleta: índices de cada clave
K=[0]; 
for t in(2,3,3,3,2,2,2): K.append(K[-1]+t+1)
K.append(K[-1]+3); q=lambda a,b:R(K[a],K[b]); bite=R(K[5],K[6]+1)
ORD['gesto_galleta']=[0,0]+q(0,1)+[K[1]]*4+q(1,2)+[K[2]]*5+q(2,3)+[K[3]]*4+q(3,4)+[K[4]]*8+q(4,5)+[K[5]]*4+(bite[1:]+[K[6]]*6+bite[::-1][1:]+[K[5]]*3)*2+bite[1:]+[K[6]]*5+q(6,7)+[K[7]]*14+R(K[7]+1,K[8]+1)
# Lo de siempre, con el doble de pasos.
for v in('_abajo','_arriba','','_izquierda'):
    f=o['quieto'+v][0]; ST['quieto'+v]=[breathe(f,i/2) for i in range(8)]
ST['quieto_arriba_derecha']=[skew(f) for f in ST['quieto_arriba']]; ST['quieto_abajo_derecha']=[skew(f) for f in ST['quieto_abajo']]
for n in o:
    if n.startswith(('caminar','piernas','dash')): ST[n]=o[n]
for t in('atacar','atacar_caminando'): ST[t+'_abajo_derecha']=ST[t]; ST[t+'_arriba_derecha']=[skew(f) for f in ST[t+'_arriba']]
# Reloj y chasquido en marcha: solo el torso.
GCUT=[(218,303),(312,303),(318,318),(322,345),(332,384),(208,384)]
mid7=lambda im:im.crop(((im.width-CW)//2,0,(im.width-CW)//2+CW,CH))
for t in('reloj','chasquido'):
    fs=[]
    for im in ST[t]:
        if im.width==WIDE:  # el destello queda más ancho que el corte
            b=im.copy(); b.paste(Image.new('RGBA',(CW,CH)),((WIDE-CW)//2,0)); b.alpha_composite(wide(cut(mid7(im),GCUT))); fs.append(b)
        else: fs.append(cut(im,GCUT))
    ST[t+'_caminando']=fs; ORD[t+'_caminando']=ORD[t]
cfg=json.load(open(f'{OUT}/sprite.json')); wd=cfg['ancho']
pose=lambda n:n.split('_abajo')[0].split('_arriba')[0].replace('_izquierda','').replace('_derecha','')
# Cada animación ocupa solo el ancho que usa, centrado: así cuesta mucha menos memoria.
half={}
for n,l in ST.items():
    a=np.zeros(l[0].width,bool)
    for im in l: a|=(np.asarray(im)[...,3]>10).any(0)
    x=np.where(a)[0]; half[pose(n)]=max(half.get(pose(n),0),min(l[0].width/4,max(l[0].width/2-x[0],x[-1]+1-l[0].width/2)/2+4))
for n,l in ST.items():
    w0=l[0].width//2; w=wd[pose(n)]=int(np.ceil(half[pose(n)]/2)*4)
    if SOLO_ and not n.startswith(tuple(SOLO_)): continue
    cols=min(len(l),3400//w); rows=-(-len(l)//cols); st=Image.new('RGBA',(w*cols,192*rows))
    for i,im in enumerate(l):
        q_=np.asarray(im.convert('RGBa').resize((w0,192),Image.LANCZOS)).astype(float); x=np.arange(w0); q_*=np.clip(np.minimum(x,w0-1-x)/9,0,1)[None,:,None]
        q_=q_[:,(w0-w)//2:(w0-w)//2+w]; st.paste(Image.fromarray(q_.round().astype(np.uint8),'RGBa').convert('RGBA'),(w*(i%cols),192*(i//cols)))
    st.save(f'{OUT}/{n}.webp',quality=88,method=3,exact=False)
cfg['golpe']=7; cfg['orden']={n:v for n,v in ORD.items()}; cfg['cuadros']={n:len(l) for n,l in ST.items()}
for k in ('entrar','gesto_reloj'): wd.pop(k,None)
print(wd)
cfg['fps']=dict(caminar=26,quieto=8,atacar=33,atacar_caminando=33,piernas=28,dash=16,herido=20,herido_grave=22,habilidad=16,invocar=30,recargar=16,morir=16,aparecer=20,gesto_grieta=16,gesto_galleta=14,gesto_capucha=14,reloj=24,reloj_caminando=24,chasquido=26,chasquido_caminando=26)
for n,v in ORD.items(): assert max(v)<len(ST[n]),(n,max(v),len(ST[n]))
json.dump(cfg,open(f'{OUT}/sprite.json','w',newline='\n'),indent=1)
def show(n,f,bw=400,k=.42,cols=14):
    l=[ST[n][i] for i in dict.fromkeys(ORD.get(n,range(len(ST[n]))))]; W,H=int(bw*k),int(CH*k); im=Image.new('RGB',(W*min(cols,len(l)),H*-(-len(l)//cols)),(90,110,90))
    for i,q in enumerate(l): c_=q.width//2; z=q.crop((c_-bw//2,0,c_+bw//2,CH)).resize((W,H)); im.paste(z,((i%cols)*W,(i//cols)*H),z)
    im.save(f)
show('gesto_capucha','rife/ver_capucha.png',300); show('chasquido_caminando','rife/ver_chas.png',560); show('reloj_caminando','rife/ver_reloj.png')
print({n:len(l) for n,l in ST.items()})
