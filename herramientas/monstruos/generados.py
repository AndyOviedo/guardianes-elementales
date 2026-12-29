"""Hojas de limo, gólem, murciélago y esqueleto. Fase 1: poses y encargos de intermedios. Fase 2: hojas."""
import sys,os,json; SP,P,FASE=sys.argv[1],sys.argv[2],int(sys.argv[3]); sys.path[:0]=[SP+'/pylib',SP+'/scripts']
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from recorta31 import cells,key
IN,OUTR=SP+'/rife/in',SP+'/rife/out'
W,H,AX,AY=440,400,220,372
def load(n):
    im,bg=key(f'{SP}/canva31/{n}.png')
    src=np.asarray(Image.open(f'{SP}/canva31/{n}.png').convert('RGB')); d=np.sqrt(((src.astype(float)-bg)**2).sum(-1))
    # dentro del dibujo (separado del fondo por el contorno) el color es del dibujo aunque se parezca al fondo
    lab,k=nd.label(im[...,3]<150); sz=nd.sum(np.ones(lab.shape),lab,range(1,k+1))
    if n!='limo':
        v=im[...,:3].astype(int); ex=np.clip(np.minimum(v[...,0],v[...,2])-v[...,1]-6,0,None) if n!='murcielago' else 0*v[...,0]
        v[...,0]-=ex; v[...,2]-=ex; im[...,:3]=v; return cells(im,6,5)
    for i in range(1,k+1):
        s=lab==i if sz[i-1]>40 else None
        if s is None or sz[i-1]>30000: continue
        if (d[s]<30).mean()<.35:
            g=nd.binary_dilation(s,iterations=5); im[g,:3]=src[g]; im[g,3]=255
    return cells(im,6,5)
def put(c,k,ax=None,dy=0,foot=None):
    im,x0,y0,x1,y1=c[k]; o=Image.new('RGBA',(W,H)); w=x1-x0; ax=w/2 if ax is None else ax
    f=(y1-y0) if foot is None else foot
    o.paste(Image.fromarray(im),(round(AX-ax),round(AY-f-dy))); return o
def poly(im,pts):
    m=Image.new('L',(im.shape[1],im.shape[0])); ImageDraw.Draw(m).polygon(pts,fill=255); return np.asarray(m)>0
def layer(im,m): o=im.copy(); o[~m]=0; return o
def pad(im,p=60): return np.pad(im,((p,p),(p,p),(0,0)))
def warp(im,hip,foot,dx,lift,bob):
    a=im.astype(np.float32).copy(); a[...,:3]*=a[...,3:]/255; h,w=a.shape[:2]; y,x=np.mgrid[:h,:w].astype(np.float32)
    t=np.clip((y-hip)/(foot-hip),0,1); s=t*t*(3-2*t)*.35+t*.65
    c=[y-(bob*(1-s)-lift*s),x-dx*s]; o=np.dstack([nd.map_coordinates(a[...,i],c,order=1) for i in range(4)])
    o[...,:3]=np.where(o[...,3:]>1,o[...,:3]*255/np.maximum(o[...,3:],1),0); return Image.fromarray(np.clip(o,0,255).astype(np.uint8))
def shift(im,dy): return Image.fromarray(np.roll(im,round(dy),0))
def frame(im,ax,foot,ang=0,p=60):
    o=Image.new('RGBA',(W,H)); im=im.rotate(ang,Image.BICUBIC,center=(ax+p,foot+p)) if ang else im; o.alpha_composite(im,(0,0)) if 0 else o.paste(im,(round(AX-ax-p),round(AY-foot-p))); return o
def stride(im,ax,foot,back,front,hb,hf,sb,sf,bob,lift,n=8):
    """Zancada: cada pierna va y viene bajo la cadera; la que avanza levanta el pie."""
    mf=poly(im,front); mb=poly(im,back)&~mf; body=pad(layer(im,~(mf|mb))); F=pad(layer(im,mf)); B=pad(layer(im,mb)); out=[]
    for i in range(n):
        f=2*np.pi*i/n; c=(1-np.cos(f))/2; b=-bob*abs(np.sin(f)); up=max(0,np.sin(f)),max(0,-np.sin(f))
        o=warp(B,hb+60,foot+60,sb*c,lift*up[0],b); o.alpha_composite(warp(F,hf+60,foot+60,-sf*c,lift*up[1],b)); o.alpha_composite(shift(body,b)); out.append(frame(o,ax,foot))
    return out
def twin(im,ax,foot,legs,mx):
    """El otro paso: las mismas piernas en espejo, bajo el mismo torso."""
    m=poly(im,legs); body=layer(im,~m); L=layer(im,m); h,w=im.shape[:2]; o=np.zeros_like(im); xs=np.arange(w); s=2*mx-xs; ok=(s>=0)&(s<w); o[:,ok]=L[:,s[ok]]
    a=Image.fromarray(o); 
    # rellena el hueco de la cadera con el dibujo original, por debajo
    under=layer(im,m&(np.mgrid[:h,:w][0]<min(y for _,y in legs)+16)); z=Image.fromarray(under); z.alpha_composite(a); z.alpha_composite(Image.fromarray(body)); return frame(Image.fromarray(pad(np.asarray(z))),ax,foot)
jobs=[]
def ask(a,b,ts,name): a.save(f'{IN}/{name}_a.png'); b.save(f'{IN}/{name}_b.png'); jobs.append([name+'_a',name+'_b',ts,name])
def got(name,i): return Image.open(f'{OUTR}/{name}_{i}.png').convert('RGBA').crop((0,0,W,H))
def tilt(im,a,dy=0): return im.rotate(a,Image.BICUBIC,center=(AX,AY),translate=(0,-dy))
def cyc(fr,n,ts=(.5,),skip=()):
    out=[]
    for i,a in enumerate(fr):
        b=fr[(i+1)%len(fr)]; nm=f'{n}{i}'; out.append(a)
        if i in skip: out.append(a); continue
        if FASE==1: ask(a,b,list(ts),nm)
        else: out+= [got(nm,j) for j in range(len(ts))]
    return out
def squish(fr):
    """Intermedios de un cuerpo elástico: el mismo dibujo, estirado a medio camino del siguiente."""
    out=[]
    for i,a in enumerate(fr):
        b=fr[(i+1)%len(fr)]; p,q=np.array(a.getbbox()),np.array(b.getbbox()); m=((p+q)/2).round().astype(int); out.append(a)
        src=a if (p[2]-p[0])*(p[3]-p[1])>=(q[2]-q[0])*(q[3]-q[1]) else b
        o=Image.new('RGBA',(W,H)); o.paste(src.crop(src.getbbox()).convert('RGBa').resize((m[2]-m[0],m[3]-m[1]),Image.LANCZOS).convert('RGBA'),(m[0],m[1])); out.append(o)
    return out
def mir(f): return f.transpose(Image.FLIP_LEFT_RIGHT)
def seq(fr,n,skip=()):
    out=[]
    for i,a in enumerate(fr[:-1]):
        out.append(a)
        if i in skip: continue
        if FASE==1: ask(a,fr[i+1],[.5],f'{n}{i}')
        else: out.append(got(f'{n}{i}',0))
    return out+[fr[-1]]
def fade(im,k): a=np.asarray(im).copy(); a[...,3]=(a[...,3]*k).astype(np.uint8); return Image.fromarray(a)
R={}
# limo: salto elástico
c=load('limo'); hop=[0,4,20,34,16,0]
def L(r,j,dy=0): return put(c,(r,j),dy=dy)
R['limo']=dict(z=.5,escala=1.62,fps=dict(caminar=17,atacar=12,herido=9,morir=16),
 caminar_abajo=squish([L(0,j,hop[j]) for j in range(6)]),caminar_arriba=squish([L(1,j,hop[j]) for j in range(6)]),caminar=squish([L(2,j,hop[j]) for j in range(6)]),
 atacar=[L(3,0),L(3,0),L(3,1),L(3,2),L(3,2),L(3,3)],herido=[mir(L(3,4,8)),mir(L(3,5))],morir=[L(4,0),L(4,1),L(4,2),L(4,3),L(4,4),fade(L(4,4),.75),L(4,5),fade(L(4,5),.5)])
# gólem
c=load('golem'); g=[c[(r,0)][0] for r in range(3)]
A=frame(Image.fromarray(pad(g[0])),155,g[0].shape[0]); B=twin(g[0],155,g[0].shape[0],[(101,186),(101,254),(84,258),(84,310),(206,310),(206,186)],146)
U=frame(Image.fromarray(pad(g[1])),155,g[1].shape[0]); V=twin(g[1],155,g[1].shape[0],[(104,172),(104,300),(212,300),(212,172)],157)
def gait(a,b,n,ang,up):
    x=cyc([a,b],n,(.25,.5,.75)); return [tilt(f,ang*np.cos(2*np.pi*i/len(x)),up*abs(np.sin(2*np.pi*i/len(x)))) for i,f in enumerate(x)]
S=g[2]; side=stride(S,128,S.shape[0],[(8,236),(88,236),(120,262),(120,300),(8,300)],[(112,190),(178,190),(200,212),(200,238),(242,242),(242,300),(124,300),(120,255),(104,215)],212,196,78,72,5,16)
G=lambda j,r=3,ax=None:put(c,(r,j),ax)
R['golem']=dict(z=.56,escala=1.5,fps=dict(caminar=9,atacar=10,herido=9,morir=11),caminar_abajo=gait(A,B,'go_d',1.6,4),caminar_arriba=gait(U,V,'go_u',1.6,4),caminar=side,
 atacar=[G(0,ax=118),G(1,ax=118),G(3,ax=112),G(2,ax=172),G(2,ax=172)],herido=[G(4,ax=184),mir(G(5,ax=150))],morir=[G(0,4,155),G(1,4,140),G(2,4,150),G(3,4,155),G(4,4,155),G(5,4),fade(G(5,4),.55)])
# murciélago: aleteo de ida y vuelta, con el cuerpo subiendo al bajar las alas
c=load('murcielago'); T=lambda r,j,dy=0:put(c,(r,j),dy=dy+34)
def flap(r,order,n):
    d=len(order); return cyc([T(r,j,7*np.sin(2*np.pi*i/d-.6)) for i,j in enumerate(order)],n)
def body(r,j,ax,dy=0): return put(c,(r,j),ax,dy+34)
sx={0:150,1:130,2:195,3:180,4:120,5:185}
def fs(order,n): d=len(order); return cyc([body(2,j,sx[j],7*np.sin(2*np.pi*i/d-.6)) for i,j in enumerate(order)],n,skip=(0,5))
R['murcielago']=dict(z=.5,escala=2.0,fps=dict(caminar=24,atacar=14,herido=9,morir=12),caminar_abajo=flap(0,[0,1,2,3,4,3,2,1],'mu_d'),caminar_arriba=flap(1,[0,1,2,3,4,3,2,1],'mu_u'),caminar=fs([0,5,2,3,2,5],'mu_r'),
 atacar=[body(3,0,160),body(3,1,180),body(3,2,140),body(3,2,140),body(3,3,190)],herido=[body(3,4,150),T(3,5)],morir=[T(4,0),T(4,2,-10),put(c,(4,3)),put(c,(4,3)),put(c,(4,4)),fade(put(c,(4,5)),.75),fade(put(c,(4,5)),.35)])
# esqueleto
c=load('esqueleto'); g=[c[(r,0)][0] for r in range(3)]
A=frame(Image.fromarray(pad(g[0])),112,g[0].shape[0]); B=twin(g[0],112,g[0].shape[0],[(80,198),(68,280),(140,280),(145,198)],112)
K=g[1]; back=stride(K,80,K.shape[0],[(6,212),(40,200),(66,200),(66,290),(6,290)],[(88,200),(116,200),(132,262),(132,290),(84,290)],200,200,34,30,5,22)
S=g[2]; side=stride(S,75,S.shape[0],[(0,216),(36,190),(66,196),(66,290),(0,290)],[(64,196),(84,196),(112,226),(124,249),(152,252),(152,290),(90,290),(66,212)],196,198,80,80,5,16)
G=lambda j,ax,r=3:put(c,(r,j),ax)
R['esqueleto']=dict(z=.54,escala=1.62,fps=dict(caminar=13,atacar=12,herido=9,morir=11),caminar_abajo=gait(A,B,'es_d',2.5,5),caminar_arriba=back,caminar=side,
 atacar=[G(0,105),G(0,105),G(1,122),G(2,105),G(3,80)],herido=[mir(G(4,75)),mir(G(5,80))],morir=[G(0,80,4),G(1,80,4),G(2,100,4),G(3,150,4),G(4,150,4),G(4,150,4),G(5,94,4),fade(G(5,94,4),.5)])
if FASE==1: json.dump(jobs,open(SP+'/rife/j31.json','w')); print(len(jobs)); sys.exit()
prev=[]
for n,s in R.items():
    z=s.pop('z'); meta=dict(pixel=False); esc=s.pop('escala'); fps=s.pop('fps'); fr=[]; an={}
    s['caminar_izquierda']=[f.transpose(Image.FLIP_LEFT_RIGHT) for f in s['caminar']]; s['atacar_izquierda']=[f.transpose(Image.FLIP_LEFT_RIGHT) for f in s['atacar']]
    raw={}
    for a,l in s.items():
        an[a]=[]
        for f in l:
            k=f.tobytes()
            if k not in raw: raw[k]=len(fr); fr.append(f)
            an[a].append(raw[k])
    bb=np.array([f.getbbox() for f in fr]); hw=max(AX-bb[:,0].min(),bb[:,2].max()-AX)+3; y0=max(0,bb[:,1].min()-3); y1=min(H,bb[:,3].max()+3)
    w,h=round(2*hw*z),round((y1-y0)*z); cols=min(10,2048//w); sh=Image.new('RGBA',(w*cols,h*-(-len(fr)//cols)))
    for q,f in enumerate(fr): sh.paste(f.convert('RGBa').crop((AX-hw,y0,AX+hw,y1)).resize((w,h),Image.LANCZOS).convert('RGBA'),(q%cols*w,q//cols*h))
    d=f'{P}/assets/monstruos/{n}'; sh.save(d+'/hoja.webp',quality=88,method=6)
    json.dump(dict(pixel=False,ancho=w,alto=h,pie=round((AY-y0)*z),escala=round(esc*h/173,2),fps=fps,animaciones=an),open(d+'/sprite.json','w'),indent=1)
    print(n,len(fr),w,h,sh.size,os.path.getsize(d+'/hoja.webp')//1024,'KB')
    pr=Image.new('RGB',(16*110,7*100),(74,110,70))
    for y,a in enumerate(['caminar_abajo','caminar_arriba','caminar','atacar','herido','morir']):
        for x,f in enumerate(s[a][:16]): t=f.resize((110,100)); pr.paste(t,(x*110,y*100),t)
    prev.append(pr); pr.save(f'{SP}/canva31/p_{n}.jpg',quality=88)
