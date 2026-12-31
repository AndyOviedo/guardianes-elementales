"""Ilustraciones vivas de la portada: por cada personaje, el dibujo y su mapa de movimiento.
   Todo se sitúa en % del dibujo. Reglas de movimiento (retraso hacia la punta, amplitudes pequeñas) de
   https://github.com/rossark0/rossark-motion-skill (MIT).
   PYLIB=<carpeta con PIL, numpy y scipy> python -I vivos.py <proyecto> [personaje...]"""
import os,sys,json; sys.path.insert(0,os.environ.get('PYLIB','.'))
import numpy as np
from PIL import Image
from scipy import ndimage as nd
P=sys.argv[1]; L=P+'/laminas_originales/menu_personajes/'; O=P+'/assets/interfaz/menu/'; D=4
# hebras: raíz, punta, radio, fuerza. fx: zonas de energía. luz: zonas que laten. flota: piezas sueltas pegadas a otras cosas.
# cabeza: centro, radios y altura del cuello. onda: amplitud, frecuencia, velocidad, chispeo.
C=dict(
fuego=dict(hebras=[(36,16,16,27,8,1),(64,16,84,27,8,1),(36,56,15,66,6,.8),(64,56,85,66,6,.8),(48,13,53,8,3,.5)],
 fx=[(37.5,11,5,7,1),(62.5,10,5,7,1),(14,72,11,16,1),(86,72,11,16,1),(40,47,4,4,.6),(61,47,4,4,.6),(37,86,8,5,.6),(63,86,8,5,.6)],luz=[(50,82,9,18,.8),(50,92,40,8,.7),(15,75,14,16,.7),(85,75,14,16,.7),(50,20,14,4,.6)],
 cabeza=(50,24,15,11,34),pie=84,onda=(.007,26,5,.1)),
hielo=dict(hebras=[(60,38,76,26,4,1),(65,36,87,29,4,1),(66,43,93,49,9,1),(40,39,25,40,4,1),(40,42,27,49,4,1),(33,18,31,34,6,.5),(68,19,69,30,4,.5)],
 fx=[],luz=[(50,82,46,18,.8),(60,12,7,10,.7)],cabeza=(50,20,20,18,35),pie=80,onda=(.003,20,2,.25)),
luz=dict(hebras=[(37,55,27,68,5,.7),(64,53,77,66,5,.7),(36,64,22,77,5,1),(68,65,82,78,5,1),(33,78,26,88,5,.6),(68,78,76,88,5,.6)],
 fx=[(17,91,10,8,.8),(85,91,10,8,.8)],luz=[(50,14,24,22,.9),(50,27,42,7,.9),(50,36,14,5,.6),(17,91,12,9,.7),(85,91,12,9,.7)],
 flota=[(28,18,5,4),(76,17,6,4.5),(20,38,6,5),(80,49,7,7),(84,64.5,5,3.5),(28,72.5,3.5,3.5),(71,6.5,3,2.5)],cielo=.09,fuera=[(-5,38,18.5,64)],
 cabeza=(51,47,13,10,57),pie=93,onda=(.004,22,3,.2)),
oscuridad=dict(hebras=[(40,49,27,60,6,.8),(62,49,75,60,6,.8),(38,70,25,82,8,.8),(62,70,81,80,8,.8)],
 fx=[(27,6.5,17,5,.9),(76,41,6,9,1),(16,30,8,14,.9),(20,49,7,6,.7),(88,58,8,14,.9),(14,88,8,10,.9),(88,88,8,10,.9)],luz=[(76,42,8,10,1),(53,16,6,6,.8),(27,9,20,7,.7),(16,88,10,10,.5),(88,60,9,14,.5)],
 flota=[(83,18,14,7),(90,36,7,5.5),(20,38.5,9,4),(20,67.5,9,5.5)],
 cabeza=(54,41,13,10,49),pie=92,onda=(.008,20,4,.12)),
rayo=dict(hebras=[(30,40,7,38,6,1),(31,62,5,76,8,.9),(63,61,87,69,6,.9),(56,10,51,4,4,.5),(62,11,62,6,3,.5)],
 fx=[(17,51,9,6,.8),(84,25,8,8,.8),(84,45,8,6,.8),(82,58,8,8,.8),(14,75,5,5,.8),(60,79,7,5,.8),(94,35,5,4,.8)],luz=[(91,35,8,6,1),(32,52,6,4,1),(84,30,9,16,.9),(17,51,10,6,.9),(82,58,9,8,.9),(14,75,5,5,.9),(60,79,7,5,.9),(70,36,6,3,.7),(49,51,5,3,.7),(50,61,3,3,.8)],
 cabeza=(49,24,22,19,41),pie=91,onda=(.004,60,15,.5)),
agua=dict(hebras=[(41,58,21,74,4,1),(60,59,79,75,4,1),(33,73,23,87,6,.6),(68,73,78,87,6,.6),(22,18,14,13,4,.8)],
 fx=[(60,20,32,22,1),(25,15,18,13,.5),(20,45,15,13,1),(85,58,12,16,1),(14,88,13,10,.9),(86,88,13,10,.9),(50,94,28,4,.7)],
 sin=[(50,48,13,11),(50,68,17,20),(53,23,8,9),(45,34,6,6),(33,50,7,8),(20,62,9,10)],luz=[(53,23,8,8,.8),(75,46,9,10,.9),(28,15,5,4,.8),(50,69,4,3,.6),(50,90,46,10,.4)],
 cabeza=(50,48,12,8,56),pie=93,onda=(.0075,11,2.2,.05)),
viento=dict(hebras=[(64,26,78,7,5,1),(70,46,93,59,8,1),(46,56,38,68,4,.6),(62,54,68,67,4,.6),(43,15,46,10,3,.5)],
 fx=[(25,30,10,7,.9),(18,46,17,10,1),(18,69,17,12,1),(70,83,9,10,1),(24,14,15,16,1),(86,35,9,13,1),(88,64,8,10,1),(28,88,14,8,.7)],
 luz=[(44,76,6,6,1),(37,88,26,9,.8),(18,50,18,26,.4),(61,48,3,3,.6)],
 cabeza=(51,23,16,14,36),pie=88,onda=(.006,17,3.6,.08)),
tierra=dict(hebras=[(34,62,23,68,5,.9),(66,62,79,68,5,.9),(50,63,53,78,6,.6)],
 fx=[(33,22,4,7,.7),(71,23,5,8,.7),(14,47,4,6,.7),(89,47,4,6,.7)],luz=[(22,38,13,13,.9),(80,38,13,13,.9),(26,54,6,6,.9),(76,54,6,6,.9),(33,22,5,8,.9),(71,23,5,8,.9),(91,25,5,6,.8),(12,30,5,6,.8),(15,80,13,14,.5),(85,80,13,14,.5)],
 flota=[(11.5,31,6,10),(76,28,4,5)],cabeza=(51,25,14,13,38),pie=88,onda=(.003,50,12,.45)),
tiempo=dict(hebras=[(35,50,24,64,7,.6),(61,18,59,12,3,.6)],fx=[(29,45,9,30,.5),(72,38,9,18,.4),(75,72,10,8,.5)],
 luz=[(84,57,13,8,1),(82,45,13,7,1),(92,30,6,10,.9),(9,54,8,6,.9),(70,87,8,8,.8),(35,7,7,8,.7),(82,74,8,6,.7)],flota=[(18,27.5,6.5,7),(17.5,64,6.5,7),(70,87,12,11.5)],
 cabeza=(52,29,17,17,45),pie=97,onda=(.003,12,1.8,.12)),
metal=dict(hebras=[(33,20,27,21,5,.7),(63,13,73,18,5,.7),(57,8,62,10,3,.6),(38,63,13,80,7,1),(66,62,87,73,7,1)],
 fx=[(12,32,7,11,.9),(80,33,8,8,.9),(85,48,9,7,1),(15,54,8,7,.8),(14,68,10,6,.8),(55,64,14,8,.5),(82,79,9,6,.9),(30,38,7,4,.7)],
 sin=[(77,48,6,5),(48,30,20,14)],luz=[(17,33,8,12,.9),(80,33,8,10,.9),(84,49,10,8,.9),(52,65,16,10,.9),(82,79,9,6,.9),(55,57,4,3,.6),(47,28,5,3,.4)],
 cabeza=(49,23,17,16,37),pie=93,onda=(.0035,55,14,.5)),
flora=dict(hebras=[(31,38,14,51,6,1),(66,38,75,54,5,1),(51,20,53,17,3,.6),(33,54,9,70,8,.9),(66,54,86,69,8,.9),(50,70,52,79,6,.5)],
 fx=[(84,62,9,16,.5),(18,28,9,10,.5),(20,92,14,6,.5),(75,92,14,6,.5)],luz=[(76,27,7,8,1),(90,13,5,9,1),(12,79,4,4,.9),(17,87,7,7,.8),(83,88,6,6,.8),(76,81,4,5,.8),(37,41,4,4,.7),(50,51,3,3,.7),(88,60,6,14,.6)],
 cabeza=(50,31,13,11,41),pie=92,onda=(.004,20,3,.15)),
astral=dict(hebras=[(38,38,31,41,4,.8),(65,34,70,40,4,.8),(48,18,46,15,3,.5),(38,56,14,72,8,1),(64,56,90,72,8,1),(46,60,35,76,5,.7)],
 fx=[(19,22,6,5,1),(20,85,10,7,.9),(75,86,12,7,.9),(50,93,24,4,.8),(78,47,12,8,.6)],luz=[(19,22,11,10,1),(71,15,10,9,1),(82,32,12,7,1),(18,51,7,7,.9),(23,83,6,5,.8),(74,87,7,6,.8),(47,55,3,3,.7),(34,12,4,4,.9),(83,62,8,10,.5)],
 flota=[(71,15,11,10),(82,32,13,7.5),(17.5,51,7,7.5)],cabeza=(51,28,14,12,39),pie=91,onda=(.004,14,2,.12)),
)
def soft(d): return np.clip(1-d,0,1)**2*(3-2*np.clip(1-d,0,1))
info={}
def make(par):
    e,c=par
    im=Image.open(L+e+'.webp').convert('RGBA'); w0,h0=im.size; a=np.array(im); a[a[...,3]<10]=0
    for x0,y0,x1,y1 in c.get('fuera',[]): m=np.zeros((h0,w0)); m[int(y0*h0/100):int(y1*h0/100),max(0,int(x0*w0/100)):int(x1*w0/100)]=1; a[...,3]=(a[...,3]*(1-nd.gaussian_filter(m,w0*.022))).astype(np.uint8)  # mancha suelta
    s=min(1,1000/max(w0,h0)); w,h=round(w0*s),round(h0*s)
    im=Image.fromarray(a).convert('RGBa').resize((w,h),Image.LANCZOS).convert('RGBA'); A=np.array(im).astype(float)
    # Lo que el borde corta se desvanece.
    yy,xx=np.mgrid[0:h,0:w]; A[...,3]*=np.clip(np.minimum.reduce([xx,yy*c.get('cielo',.45),w-1-xx,h-1-yy])/14,0,1); im=Image.fromarray(A.round().astype(np.uint8)); im.save(O+e+'.webp',quality=90,method=6)
    X,Y=xx[::D,::D]*100/w,yy[::D,::D]*100/h; k=h/w; ell=lambda x,y,rx,ry:np.hypot((X-x)/rx,(Y-y)/ry)
    dx=np.zeros(X.shape); dy=dx.copy(); lag=dx.copy(); W=dx+1e-6
    for x0,y0,x1,y1,r,f in c['hebras']:
        ax,ay=x1-x0,(y1-y0)*k; n=np.hypot(ax,ay); t=((X-x0)*ax+(Y-y0)*k*ay)/n**2; side=np.abs((X-x0)*ay-(Y-y0)*k*ax)/n
        end=np.clip(t-1,0,None)*n; g=soft(np.hypot(side,end)/(r*1.5))*np.clip(t,0,1.15)**1.4*f
        dx+=-ay/n*g; dy+=ax/n*g; lag+=np.clip(t,0,1)*g; W+=g
    lag/=W; m=np.maximum(1,np.hypot(dx,dy)); dx/=m; dy/=m
    fx=np.zeros(X.shape); lz=fx.copy(); fl=fx.copy(); ph=fx.copy()
    for x,y,rx,ry,f in c['fx']: fx=np.maximum(fx,soft(ell(x,y,rx*1.25,ry*1.25))*f)
    for x,y,rx,ry in c.get('sin',[]): fx*=1-soft(ell(x,y,rx*1.2,ry*1.2)*.8)
    for x,y,rx,ry,f in c['luz']: lz=np.maximum(lz,soft(ell(x,y,rx*1.2,ry*1.2))*f)
    # Piezas sueltas: cada una flota entera, con su propio compás.
    al=A[...,3]>120; lab,n=nd.label(al); size=nd.sum(al,lab,range(1,n+1)); big=[i+1 for i in range(n) if size[i]>.045*w*h]; small=[i+1 for i in range(n) if 40<size[i]<=.045*w*h]
    ds,near=nd.distance_transform_edt(~np.isin(lab,small),return_indices=True); db=nd.distance_transform_edt(~np.isin(lab,big)) if big else np.full((h,w),99.)
    owner=lab[near[0],near[1]]; key=(owner*.618)%1; free=np.clip((db-1)/4,0,1)*np.clip(1-(ds-6)/10,0,1)
    fl=free[::D,::D].copy(); ph=key[::D,::D].copy()
    for i,(x,y,rx,ry) in enumerate(c.get('flota',[])):
        g=np.clip((1.25-ell(x,y,rx,ry))*4,0,1); on=g>fl*0+.01; ph[on]=(i*.37+.11)%1; fl=np.where(on,g,fl)
    fx*=1-fl; q=lambda v:np.clip(v*255,0,255).round().astype(np.uint8); z=lambda v:q(v*.498+.5019)
    tiles=[np.dstack([z(dx),z(dy),q(lag)]),np.dstack([q(fx),q(fl),q(ph)]),np.dstack([q(lz)]*3)]
    Image.fromarray(np.hstack(tiles)).save(O+e+'_mapa.webp',lossless=True,method=6)
    cx,cy,rx,ry,ny=c['cabeza']
    info[e]=dict(w=w,h=h,head=[cx/100,cy/100,rx/100,ry/100,ny/100],foot=c['pie']/100,wave=list(c['onda']))
    print(e,w,h,os.path.getsize(O+e+'.webp')//1024,os.path.getsize(O+e+'_mapa.webp')//1024,'KB', 'sueltas',len(small))
from concurrent.futures import ThreadPoolExecutor
todo=sys.argv[2:] or list(C); old=json.load(open(O+'vivos.json')) if sys.argv[2:] else {}
list(ThreadPoolExecutor(5).map(make,[(e,C[e]) for e in todo])); info={**old,**info}; info={e:info[e] for e in C if e in info}
json.dump(info,open(O+'vivos.json','w'),indent=1)
if sys.argv[2:]: sys.exit()
# Logotipo
im=Image.open(L+'logo.webp').convert('RGBA'); a=np.array(im); a[a[...,3]<14]=0; im=Image.fromarray(a); m=nd.binary_opening(a[...,3]>40,iterations=2); y,x=np.where(m); b=(max(0,x.min()-14),max(0,y.min()-14),min(im.width,x.max()+15),min(im.height,y.max()+15)); a=np.array(im.crop(b)).astype(float); H,Wd=a.shape[:2]; yy,xx=np.mgrid[0:H,0:Wd]
a[...,3]*=np.clip(np.minimum.reduce([xx,yy,Wd-1-xx,H-1-yy])/14,0,1); im=Image.fromarray(a.round().astype(np.uint8)); s=1100/im.width; im.convert('RGBa').resize((1100,round(im.height*s)),Image.LANCZOS).convert('RGBA').save(O+'logo.webp',quality=92,method=6); print('logo',im.size,os.path.getsize(O+'logo.webp')//1024)
