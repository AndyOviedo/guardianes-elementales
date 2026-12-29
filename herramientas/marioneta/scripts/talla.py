"""Iguala la altura de las poses de pie de Tiempo (reloj, chasquido y recargar) con la de `quieto`.
   PYLIB=<PIL y numpy> python -I talla.py <proyecto>. Se pasa después de tiempo.py; lo ya igualado no cambia."""
import os,sys,json,glob
sys.path[:0]=[os.environ['PYLIB']]
import numpy as np
from PIL import Image
D=sys.argv[1]+'/assets/personajes/tiempo/'; cfg=json.load(open(D+'sprite.json')); H=192; GOAL=25; wide={}
def top(a): m=(a[...,3]>200)&(a[...,:3].astype(int).sum(-1)<230); return int(np.where(m.sum(1)>3)[0][0])
for f in sorted(glob.glob(D+'*.webp')):
    n=os.path.basename(f)[:-5]; k=next((k for k in ('reloj_caminando','chasquido_caminando','reloj','chasquido','recargar') if n.startswith(k)),None)
    if not k: continue
    im=Image.open(f).convert('RGBA'); w=cfg['ancho'][k]; cols=im.width//w; rows=im.height//H; t0=top(np.array(im.crop((0,0,w,H))))
    if t0<=GOAL+2: print(n,'ya está'); wide.setdefault(k,w); continue
    B=153 if 'caminando' in k else 187; ratio=(B-GOAL)/(B-t0); u=ratio**.5; neck=t0+70; W=int(np.ceil(w*u/4)*4); wide[k]=W
    on=GOAL+(neck-t0)*u; y=np.arange(H)+.5                       # la cabeza crece poco; el resto lo pone el cuerpo
    src=np.where(y<on,t0+(y-GOAL)/u,np.where(y<B,neck+(y-on)*(B-neck)/(B-on),y)); xs=(np.arange(W)+.5-W/2)/u+w/2
    out=Image.new('RGBA',(W*cols,im.height))
    for r in range(rows):
        for c in range(cols):
            a=np.array(im.crop((c*w,r*H,c*w+w,r*H+H))).astype(float); a[...,:3]*=a[...,3:]/255
            def lerp(a,s,ax):
                s=s-.5; i=np.floor(s).astype(int); t=s-i; n=a.shape[ax]; g=lambda j:np.where(((j>=0)&(j<n)).reshape([-1 if q==ax else 1 for q in range(3)]),np.take(a,np.clip(j,0,n-1),ax),0)
                t=t.reshape([-1 if q==ax else 1 for q in range(3)]); return g(i)*(1-t)+g(i+1)*t
            a=lerp(lerp(a,src,0),xs,1); a[...,:3]*=255/np.maximum(a[...,3:],1); out.paste(Image.fromarray(a.clip(0,255).round().astype('uint8')),(c*W,r*H))
    print(n,'arriba',t0,'->',top(np.array(out.crop((0,0,W,H)))),'ancho',w,'->',W); out.save(f,quality=92,method=5)
cfg['ancho'].update(wide); json.dump(cfg,open(D+'sprite.json','w'),indent=1)
