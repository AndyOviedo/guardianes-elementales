import sys
"""Botones de los menús a partir de las barras del especial. Uso: python botones.py CARPETA (deja ahí una vista previa). Necesita Pillow y numpy."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
X0,X1,Y0,Y1=642,808,30,174
C={'fuego':((120,22,8),(226,74,20),(255,170,84)),'hielo':((10,60,104),(34,134,190),(160,226,250)),'luz':((112,66,6),(206,140,22),(255,220,120)),
   'oscuridad':((44,14,84),(112,48,184),(196,140,255)),'rayo':((12,34,110),(38,92,214),(140,190,255)),
   'agua':((6,44,96),(20,112,196),(140,220,255)),'viento':((6,72,48),(24,150,92),(170,255,200)),'tierra':((86,42,10),(188,106,34),(255,206,130)),'tiempo':((58,20,104),(140,72,206),(240,204,255))}
# Con elementos detrás de la carpeta, solo rehace esos.
C={k:v for k,v in C.items() if len(sys.argv)<3 or k in sys.argv[2:]}
sheet=Image.new('RGB',(1000,900),(30,33,48))
for k,(e,(lo,mid,hi)) in enumerate(C.items()):
  im=Image.open(f'assets/interfaz/especial_{e}_vacia.webp').convert('RGBA').crop((X0,Y0,X1,Y1)); a=np.asarray(im).astype(float)
  src=np.asarray(Image.open(f'assets/interfaz/especial_{e}_vacia.webp').convert('RGBA')).astype(float)[Y0:Y1]
  h,w=a.shape[:2]
  col=src[:,400:560].mean(axis=1)               # tramo central, liso para poder estirarse
  # el dibujo se funde con el tramo central
  t=np.clip(np.arange(w)/34,0,1)[None,:,None]; cap=col[:,None,:]*(1-t)+a*t
  mid_=np.repeat(col[:,None,:],12,axis=1)
  full=np.concatenate([cap[:,::-1],mid_,cap],axis=1); W=full.shape[1]
  if e=='oscuridad':                            # su metal casi negro no se ve sobre el fondo
    full[...,:3]=np.clip(255*(full[...,:3]/255)**.62*np.array([1.02,.88,1.2]),0,255)
  # hueco interior
  s=4; m=Image.new('L',(W*s,h*s),0); d=ImageDraw.Draw(m)
  y0,y1=65-Y0,144-Y0; r=[(738-X0,y0),(752-X0,y0+13),(756-X0,(y0+y1)/2),(752-X0,y1-13),(738-X0,y1)]
  off=w+12; pts=[(off+x,y) for x,y in r]; pts+=[(W-x,y) for x,y in reversed(pts)]
  d.polygon([(x*s,y*s) for x,y in pts],fill=255); m=np.asarray(m.filter(ImageFilter.GaussianBlur(5)).resize((W,h),Image.LANCZOS))/255.
  yy=np.clip((np.arange(h)-y0)/(y1-y0),0,1)[:,None]; xx=np.abs(np.arange(W)/(W-1)*2-1)[None,:]
  lum=full[...,:3].mean(axis=2); tex=(lum-np.median(lum[y0+6:y1-6]))/255
  lo,mid,hi=[np.array(v,float) for v in (lo,mid,hi)]
  g=np.where(yy<.5,1-yy*.5,.75-(yy-.5)*1.1)       # luz arriba, sombra abajo
  g=np.clip(g*(1-.22*xx**3)+tex*.7,0,1)[...,None]
  col3=np.where(g<.6,lo+(mid-lo)*(g/.6),mid+(hi-mid)*((g-.6)/.4)*.55)
  gloss=(np.clip((yy-.07)/.03,0,1)*np.clip((.46-yy)/.03,0,1))[...,None]*.17
  col3=col3+(255-col3)*gloss
  edge=np.clip(1-np.minimum(yy,1-yy)/.1,0,1)[...,None]; col3=col3*(1-.45*edge)
  lit=full.copy(); lit[...,:3]=full[...,:3]*(1-m[...,None])+col3*m[...,None]
  for n,arr in (('',full),('_lleno',lit)):
    o=Image.fromarray(np.clip(arr,0,255).astype('uint8'),'RGBA'); o.save(f'assets/interfaz/botones/{e}{n}.webp',quality=92,method=6)
    # vista previa
    sc=.55; c=o.crop((0,0,w,h)); q=(int(w*sc),int(h*sc)); x=20+(480 if n else 0); y=20+k*100
    ll=c.resize(q,Image.LANCZOS); rr=o.crop((W-w,0,W,h)).resize(q,Image.LANCZOS); mm=o.crop((w,0,w+12,h)).resize((180,q[1]))
    sheet.paste(ll,(x,y),ll); sheet.paste(mm,(x+q[0],y),mm); sheet.paste(rr,(x+q[0]+180,y),rr)
  print(e,W,h,w)
sheet.save(sys.argv[1]+'/botones.png')
