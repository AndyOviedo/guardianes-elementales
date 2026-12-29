"""Iconos de las cartas. python -I iconos.py <carpeta con pylib> <proyecto> <salida>"""
import sys,os,math; SP,P,O=sys.argv[1:4]; sys.path[:0]=[SP+'/pylib',P+'/herramientas/monstruos']
import numpy as np
from PIL import Image,ImageFilter,ImageDraw,ImageEnhance
from scipy import ndimage as nd
from recorta31 import key,cells
N=192; Z=384
def fit(im,n=N,m=6):
    im=im.crop(im.getbbox()); s=(n-2*m)/max(im.size); im=im.convert('RGBa').resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS).convert('RGBA')
    o=Image.new('RGBA',(n,n)); o.paste(im,((n-im.width)//2,(n-im.height)//2)); return o
def save(n,im): im.save(f'{O}/{n}.webp',quality=90,method=6)
# --- lámina pintada
im,_=key(f'{P}/laminas_originales/iconos/iconos_1.png',True); im=im.copy(); H=im.shape[0]
ID=['ataque','dano_critico','prob_critico','defensa','movimiento','vel_ataque','vida','anillo_igneo','meteoro','estela_ardiente','lluvia_carambanos','ventisca','estallido_glacial','abanico_sagrado','rayo_sagrado','juicio']
q=H//4
for i,n in enumerate(ID): save(n,fit(Image.fromarray(im[i//4*q:(i//4+1)*q,i%4*q:(i%4+1)*q])))
# --- armas: recortadas de las láminas de equipo
def weapon(e,r,th=(10,40)):
    a=np.asarray(Image.open(f'{P}/assets/equipo/{e}/arma_{r}.webp').convert('RGB')).astype(float)[11:-11,11:-11]; h,w=a.shape[:2]
    y,x=np.mgrid[-1:1:h*1j,-1:1:w*1j]; B=np.stack([np.ones_like(x),x,y,x*x,y*y,x*y,x*x*y*y,x**4,y**4],-1).reshape(-1,9); keep=np.ones(h*w,bool)
    for _ in range(6):
        c=np.linalg.lstsq(B[keep],a.reshape(-1,3)[keep],rcond=None)[0]; d=np.abs(a.reshape(-1,3)-B@c).max(1); keep=d<max(9,np.percentile(d,45))
    bg=(B@c).reshape(h,w,3); d=np.abs(a-bg).max(-1); m=nd.binary_closing(d>th[0]+8,iterations=2); m=nd.binary_fill_holes(m); lab,k=nd.label(m); sz=nd.sum(m,lab,range(1,k+1)); main=np.isin(lab,[i+1 for i in range(k) if sz[i]>30])
    al=np.clip((d-th[0])/(th[1]-th[0]),0,1)*main; al=np.maximum(al,nd.gaussian_filter(nd.binary_erosion(main,iterations=2).astype(float),.7)); al=np.where(main,al,0)
    rgb=np.clip((a-(1-al[...,None])*bg)/np.maximum(al[...,None],.15),0,255); return Image.fromarray(np.dstack([rgb,al*255]).astype(np.uint8))
W={'fuego':'normal','hielo':'normal','luz':'normal','oscuridad':'normal','rayo':'normal','agua':'raro','viento':'raro'}
arms={e:weapon(e,r) for e,r in W.items()}
for e,w in arms.items(): save('arma_'+e,fit(w,m=4))
# --- habilidades de Oscuridad y Rayo: con los efectos 3D del juego
def fx(n,i,w=None):
    a=Image.open(f'{P}/assets/efectos/{n}.webp').convert('RGBA'); w=w or a.height; return a.crop((i*w,0,(i+1)*w,a.height))
def put(o,s,x,y,size,ang=0,k=1.,flat=1.):
    s=s.crop(s.getbbox()); r=size/max(s.size); s=s.resize((max(1,round(s.width*r)),max(1,round(s.height*r*flat))),Image.LANCZOS)
    if ang: s=s.rotate(ang,Image.BICUBIC,expand=True)
    if k!=1: s.putalpha(s.getchannel('A').point(lambda v:min(255,int(v*k))))
    t=Image.new('RGBA',o.size); t.paste(s,(round(x-s.width/2),round(y-s.height/2))); o.alpha_composite(t)
def halo(o,c,r=14,k=.9):
    a=o.getchannel('A').filter(ImageFilter.GaussianBlur(r)).point(lambda v:int(min(255,v*k))); g=Image.new('RGBA',o.size,c+(0,)); g.putalpha(a); g.alpha_composite(o); return g
def line(o,c=(14,8,30),r=5):
    a=o.getchannel('A').point(lambda v:255 if v>110 else 0).filter(ImageFilter.MaxFilter(r)).filter(ImageFilter.GaussianBlur(1)); g=Image.new('RGBA',o.size,c+(0,)); g.putalpha(a); g.alpha_composite(o); return g
def new(): return Image.new('RGBA',(Z,Z))
rng=np.random.default_rng(4)
def bolt(o,a,b,w=9,c=(96,170,255),amp=.16,fork=2,depth=0):
    pts=[np.array(a,float),np.array(b,float)]; d=amp*np.hypot(*(pts[1]-pts[0]))
    for _ in range(4):
        n=[pts[0]]
        for p,r in zip(pts,pts[1:]): v=r-p; nn=np.array([-v[1],v[0]])/(np.hypot(*v)+1e-6); n+=[(p+r)/2+nn*rng.uniform(-d,d),r]
        pts=n; d*=.5
    P_=[tuple(p) for p in pts]; dr=ImageDraw.Draw(o); m=len(P_)
    for ww,cc in ((w*1.7,(24,34,110,255)),(w,c+(255,)),(w*.42,(240,250,255,255))):
        for i in range(m-1):
            t=ww*(1-.6*i/m if depth else 1); dr.line((P_[i],P_[i+1]),fill=cc,width=max(1,round(t))); x,y=P_[i+1]; dr.ellipse((x-t/2,y-t/2,x+t/2,y+t/2),fill=cc)
    if depth<1:
        for _ in range(fork):
            i=int(rng.integers(m//4,m*3//4)); v=np.array(b,float)-a; an=math.atan2(v[1],v[0])+rng.choice([-1,1])*rng.uniform(.5,.9); L=np.hypot(*v)*.3; bolt(o,P_[i],(P_[i][0]+math.cos(an)*L,P_[i][1]+math.sin(an)*L),w*.5,c,amp,0,1)
def cloud(o,cx,cy,s):
    y,x=np.mgrid[:Z,:Z].astype(float); col=np.zeros((Z,Z,3)); on=np.zeros((Z,Z),bool)
    for bx,by,r in ((-92,16,46),(92,16,44),(-46,-16,58),(48,-12,56),(0,-40,60),(0,22,58),(-52,26,44),(54,26,42)):
        dx,dy=(x-cx-bx*s)/(r*s),(y-cy-by*s)/(r*s); rr=dx*dx+dy*dy; m=rr<1; nz=np.sqrt(np.clip(1-rr,0,1)); l=np.clip(.28+.75*(-.45*dx-.7*dy+.45*nz),0,1); l=np.floor(l*7)/7
        k=np.array([34,38,74])*(1-l[...,None])+np.array([168,190,236])*l[...,None]; col[m]=k[m]; on|=m
    t=Image.fromarray(np.dstack([col,on*255]).astype(np.uint8)); o.alpha_composite(line(t,(12,14,38),7))
def ball(o,cx,cy,r):
    y,x=np.mgrid[:Z,:Z].astype(float); dx,dy=(x-cx)/r,(y-cy)/r; rr=dx*dx+dy*dy; l=np.clip(1.1-rr*.9+.35*(-dx-dy)*.5,0,1); hot=np.clip(1.15-((dx+.25)**2+(dy+.3)**2)*2.2,0,1)
    c=np.array([20,44,150])*(1-l[...,None])+np.array([92,176,255])*l[...,None]; c=c*(1-hot[...,None])+np.array([244,252,255])*hot[...,None]; o.alpha_composite(line(Image.fromarray(np.dstack([c,np.clip((1-np.sqrt(rr))*r,0,1)*255]).astype(np.uint8)),(12,20,80),5))
o=new()
ends=[(70,290),(150,96),(238,262),(322,84)]
for a,b in zip(ends,ends[1:]): bolt(o,a,b,15,amp=.12)
for i,(p,r) in enumerate(zip(ends,(112,98,112,102))): put(o,fx('esfera_rayo',2+i),*p,r,k=1.25)
save('cadena',fit(halo(o,(60,130,255))))
o=new()
for a,b,w in (((192,150),(176,372),22),((104,150),(70,318),12),((284,150),(312,330),13)): bolt(o,a,b,w,amp=.13)
cloud(o,192,112,1.18); save('tormenta',fit(halo(o,(70,130,255))))
o=new()
for i in range(9): a=i*2*math.pi/9+.2; L=178 if i%2==0 else 148; bolt(o,(192,192),(192+math.cos(a)*L,192+math.sin(a)*L),15 if i%2==0 else 10,(255,196,70) if i%3==1 else (96,170,255),.13,1)
put(o,fx('esfera_rayo',5),192,192,190,k=1.3); save('sobrecarga',fit(halo(o,(80,140,255))))
sc=arms['oscuridad']; o=new(); put(o,fx('vortice_oscuridad',4),192,192,330,k=1.1)
for i in range(3): a=i*2*math.pi/3-math.pi/2; put(o,line(fit(sc,Z,20)).resize((210,210),Image.LANCZOS),192+math.cos(a)*98,192+math.sin(a)*98,196,-math.degrees(a)-60)
save('danza_guadanas',fit(halo(o,(150,50,255),10)))
def noise(sx,sy,seed):
    g=np.random.default_rng(seed); n=np.zeros((Z,Z))
    for k in range(4): m=nd.gaussian_filter(g.standard_normal((Z,Z)),(sy/2**k,sx/2**k),mode='wrap'); n+=m/m.std()*.55**k
    return n
def fire(o,cx,base,w,h,seed,tongues):
    """Hoguera: lenguas que se afilan hacia arriba, retorcidas por ruido, con el corazón negro y el borde encendido."""
    y,x=np.mgrid[:Z,:Z].astype(float); t=np.clip((base-y)/h,-.3,1.3); x=x+noise(26,40,seed)*(6+22*np.clip(t,0,1)); f=np.full((Z,Z),-9.)
    for dx,ww,hh in tongues:
        tt=t/hh; r=np.where(tt<.18,np.sqrt(np.clip(1-((.18-tt)/.36)**2,0,1)),np.clip((1-tt)/.82,0,1)**.8); f=np.maximum(f,np.where(tt<1,w*ww*r-np.abs(x-cx-dx*w*(1-.35*np.clip(tt,0,1))),-9))
    e=np.clip(f/(w*.5),0,1); n=noise(9,30,seed+7)*.09*(e>0); e=np.clip(e+n,0,1); on=np.clip(f*.8+.5,0,1)
    st=[(0,(240,170,255)),(.09,(196,84,255)),(.2,(122,30,214)),(.36,(64,12,124)),(.6,(24,6,48)),(1,(8,3,16))]; c=np.stack([np.interp(e,[q for q,_ in st],[v[i] for _,v in st]) for i in range(3)],-1); o.alpha_composite(Image.fromarray(np.dstack([c,on*255]).astype(np.uint8)))
o=new()
fire(o,192,340,150,310,5,((-.62,.34,.66),(.6,.36,.74),(-.2,.42,.9),(.22,.44,1.)))
fire(o,192,352,120,190,9,((-.55,.36,.7),(.0,.42,1.),(.52,.36,.8)))
for x,y,r in ((70,110,7),(316,96,8),(120,70,5),(262,52,6),(340,170,5),(44,190,5)): ImageDraw.Draw(o).ellipse((x-r,y-r,x+r,y+r),fill=(190,90,255,255))
save('llamas_negras',fit(halo(o,(150,50,255),12)))
# desgarro: una grieta abierta, con el vacío estrellado dentro
o=new(); y,x=np.mgrid[:Z,:Z].astype(float); u=((x-192)*.5+(y-192)*.866); v=((x-192)*.866-(y-192)*.5)
zig=14*np.interp((u+180)%60,[0,30,60],[-1,1,-1])+7*np.interp((u+190)%34,[0,17,34],[-1,1,-1]); half=np.clip(1-(np.abs(u)/178)**1.6,0,1)*84; jag=9*np.interp((u+180)%26,[0,13,26],[-1,1,-1]); 
d=np.where(np.abs(u)<178,half+jag*np.sign(v-zig)*np.clip(half/40,0,1)-np.abs(v-zig),-99)
sw=np.sin(np.hypot(u*.6,v)*.13+np.arctan2(v,u)*2)*.5+.5; void=np.array([10,4,26])*(1-sw[...,None])+np.array([88,24,150])*sw[...,None]
rim=np.clip(1-d/13,0,1)[...,None]; c=void*(1-rim)+np.array([226,120,255])*rim; core=np.clip(1-np.abs(d-3)/4,0,1)[...,None]; c=c*(1-core)+np.array([255,236,255])*core
g=Image.fromarray(np.dstack([c,np.clip(d+1,0,1)*255]).astype(np.uint8)); dr=ImageDraw.Draw(g)
for px,py,r in ((192,150,3),(180,205,4),(210,240,3),(166,120,2),(224,290,2),(200,186,2)): dr.ellipse((px-r,py-r,px+r,py+r),fill=(255,240,255,255))
for a,b in (((150,130),(66,96)),((234,250),(322,286)),((236,180),(330,150)),((150,226),(60,250))): bolt(o,a,b,8,(168,60,240),.12,1)
o.alpha_composite(line(g,(24,6,48),7)); save('desgarro',fit(halo(o,(160,50,255))))
