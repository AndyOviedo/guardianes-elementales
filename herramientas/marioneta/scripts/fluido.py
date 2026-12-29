"""Animaciones fluidas de todos menos Tiempo (que tiene su propio guion): el caminar se rehace con 16 pasos y las
   poses dibujadas reciben cuadros intermedios de RIFE.
   python -I scripts/fluido.py PROYECTO personaje pedir|montar      (en medio: rife/py313/python.exe rife/mid.py rife/fl_personaje.json)
   Rayo parte de sus tiras: las lee de ORIGEN (cuarto parámetro)."""
import sys,json,os; sys.path[:0]=['pylib','scripts']
PROJ,EL,STEP=sys.argv[1:4]; ORIG=sys.argv[4] if len(sys.argv)>4 else ''; sys.argv=[sys.argv[0],PROJ,EL]
exec(open('scripts/gen4.py',encoding='utf8').read().rsplit("\nif __name__=='__main__'",1)[0])
N=16; OUT=f'{P}/assets/personajes/{EL}'; cfg=json.load(open(f'{OUT}/sprite.json')); FAMILY='rayo' if EL=='rayo' else 'cuatro' if EL in('fuego','hielo','luz','oscuridad') else 'nuevos'
if FAMILY=='rayo':
    o={}
    for v in('','_abajo','_arriba','_izquierda'):
        for p in('herido','herido_grave','morir'):
            im=Image.open(f'{ORIG}/{p}{v}.webp').convert('RGBA'); o[p+v]=[im.crop((i*192,0,i*192+192,192)) for i in range(im.width//192)]
elif FAMILY=='cuatro': s,o=strips(EL)
else: s,o=strips4(EL)
pose=lambda n:n.split('_abajo')[0].split('_arriba')[0].replace('_izquierda','').replace('_derecha','')
GOLPE={'fuego':6,'hielo':3,'luz':3,'oscuridad':5}.get(EL,3); extra=1 if GOLPE>=5 else 2
JOBS=[]; IN={}
BAD=[0,0]
def clean(a,b,m,t):
    """En cambios de pose bruscos RIFE deja manchas oscuras a medio borrar: ahí vale más un fundido entre los dos dibujos."""
    A,B,Q=[np.asarray(i.convert('RGBa')).astype(float) for i in(a,b,m)]; soft=lambda q:((q[...,3]>25)&(q[...,3]<215)).sum(); lum=Q[...,:3].max(-1)
    dirt=nd.binary_opening((Q[...,3]>40)&(lum<Q[...,3]*.33)&(np.minimum(np.abs(Q-A).max(-1),np.abs(Q-B).max(-1))>45),np.ones((4,4))).sum()/max(1,(A[...,3]>60).sum()); haze=(soft(Q)-max(soft(A),soft(B)))/max(1,(A[...,3]>60).sum()); BAD[1]+=1
    if dirt<.05 and haze<.2: return m
    BAD[0]+=1; near,far,k=(A,B,t) if t<.5 else (B,A,1-t); o=near+far*k*.9*(1-near[...,3:]/255); return Image.fromarray(o.clip(0,255).astype(np.uint8),'RGBa').convert('RGBA')
def chain(n,l,m,loop=False):
    """Mete `m` intermedios entre cada dos cuadros seguidos."""
    r=[]; ts=[(i+1)/(m+1) for i in range(m)]
    for i,im in enumerate(l):
        r.append(im); j=(i+1)%len(l)
        if i+1==len(l) and not loop: break
        a,b=f'{EL}_{n}{i}',f'{EL}_{n}{j}'; same=np.array_equal(np.asarray(im),np.asarray(l[j]))
        if STEP=='pedir':
            if not same: IN[a]=im; IN[b]=l[j]; JOBS.append((a,b,ts,f'{a}__{b}'))
        else: r+=[im if same else clean(im,l[j],Image.open(f'rife/out/{a}__{b}_{k}.png').convert('RGBA'),ts[k]) for k in range(m)]
    return r
ST={}; seen={}
for n,l in o.items():
    p=pose(n); key=tuple(hash(np.asarray(im).tobytes()) for im in l)+(p in('atacar','atacar_caminando'),)
    if key in seen and p!='quieto': ST[n]=ST[seen[key]]; continue
    seen[key]=n
    if p in('caminar','piernas','dash'): ST[n]=l
    elif p=='quieto':
        ST[n]=chain(n,l,1,True) if FAMILY=='cuatro' and n=='quieto_abajo' else [breathe(l[0],i/2) for i in range(8)]
    elif p in('atacar','atacar_caminando'): ST[n]=[q for g in range(0,len(l),GOLPE) for q in chain(f'{n}g{g}_',l[g:g+GOLPE],extra)]
    elif p=='recargar': ST[n]=chain(n,l,3)
    elif p=='invocar': ST[n]=chain(n,l,1)
    elif p=='habilidad': ST[n]=chain(n,l,3)
    else: ST[n]=chain(n,l,2)
if STEP=='pedir':
    os.makedirs('rife/in',exist_ok=True); [im.save(f'rife/in/{k}.png') for k,im in IN.items()]; json.dump(JOBS,open(f'rife/fl_{EL}.json','w')); print(EL,len(JOBS)); sys.exit()
wd=cfg['ancho'] if isinstance(cfg.get('ancho'),dict) else {}; half={}
if FAMILY=='rayo': wd.update({k:192 for k in('herido','herido_grave','morir')})
else:
    for n,l in ST.items():
        a=np.zeros(l[0].width,bool)
        for im in l: a|=(np.asarray(im)[...,3]>10).any(0)
        x=np.where(a)[0]; half[pose(n)]=max(half.get(pose(n),0),min(l[0].width/4,max(l[0].width/2-x[0],x[-1]+1-l[0].width/2)/2+4))
cfg.setdefault('cuadros',{})
for n,l in ST.items():
    w0=l[0].width//(1 if FAMILY=='rayo' else 2); w=192 if FAMILY=='rayo' else int(np.ceil(half[pose(n)]/2)*4); wd[pose(n)]=w; cols=min(len(l),3400//w); rows=-(-len(l)//cols); st=Image.new('RGBA',(w*cols,192*rows)); x0=(w0-w)//2
    for i,im in enumerate(l): st.paste((im if FAMILY=='rayo' else im.convert('RGBa').resize((w0,192),Image.LANCZOS).convert('RGBA')).crop((x0,0,x0+w,192)),(w*(i%cols),192*(i//cols)))
    st.save(f'{OUT}/{n}.webp',quality=88,method=3,exact=False); cfg['cuadros'][n]=len(l)
cfg['ancho']=wd; f=cfg['fps']
if FAMILY=='rayo': f.update(herido=30,herido_grave=30,morir=18)
else:
    cfg['golpe']=(GOLPE-1)*(extra+1)+1; rate=round(12 if EL=='oscuridad' else 14)*cfg['golpe']/GOLPE
    f.update(caminar=26,quieto=8,atacar=round(rate),atacar_caminando=round(rate),piernas=28,herido=26,herido_grave=26,morir=15,habilidad=22 if FAMILY=='nuevos' else 28,recargar=5)
    if 'invocar' in o: f['invocar']=20
json.dump(cfg,open(f'{OUT}/sprite.json','w',newline='\n'),indent=1); print(EL,'fundidos',BAD)
def show(n,k=.3):
    l=ST[n]; c=l[0].width//2; b=150 if FAMILY!='rayo' else 96; return [im.crop((max(0,c-b),0,min(l[0].width,c+b),l[0].height)).resize((100,128)) for im in l]
rows=[show(n) for n in (('atacar','atacar_abajo','atacar_arriba','herido','morir','habilidad','caminar') if FAMILY=='nuevos' else ('atacar','atacar_arriba','herido_grave','morir','habilidad','caminar') if FAMILY=='cuatro' else ('herido','morir'))]
sh=Image.new('RGB',(100*max(map(len,rows)),128*len(rows)),(90,110,90)); [[sh.paste(q,(i*100,j*128),q) for i,q in enumerate(r)] for j,r in enumerate(rows)]; sh.save(f'z/fl_{EL}.png')
