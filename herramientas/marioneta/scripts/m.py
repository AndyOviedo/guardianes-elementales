"""Motor de marioneta para las hojas _01/_02. Lienzo de trabajo 544x384, pies en y=376, a doble tamaño."""
import sys,os
sys.path.insert(0,'pylib')
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage as nd
CW,CH,CX,FY=544,384,272,376
P=sys.argv[1]
_all=[]
def load(e,n,k):
    a=_load(e,n,k); _all.append(a); return a
def _load(e,n,k): return np.array(Image.open(f'{P}/assets/personajes/{e}/prueba_{n}_{k}.webp').convert('RGBA'))
_lab={}
def cell(a,box,k,cx,fy=None,cw=CW):
    """Recorta las piezas cuyo centro cae en la caja; cx = eje del cuerpo y fy = suelo, en la hoja."""
    if id(a) not in _lab: L,_=nd.label(a[...,3]>10); _lab[id(a)]=(L,nd.find_objects(L))
    L,sl=_lab[id(a)]; x0,y0,x1,y1=box; keep=np.zeros(len(sl)+1,bool)
    for i,s in enumerate(sl):
        mx,my=(s[1].start+s[1].stop)/2,(s[0].start+s[0].stop)/2
        keep[i+1]=x0<=mx<x1 and y0<=my<y1 and (s[0].stop-s[0].start)*(s[1].stop-s[1].start)>12
    o=a.copy(); o[~keep[L]]=0
    if fy is None: fy=np.where((o[...,3]>100).any(1))[0].max()+1
    im=Image.fromarray(o).convert('RGBa')
    return im.transform((cw,CH),Image.AFFINE,(1/k,0,cx-(cw/2)/k,0,1/k,fy-FY/k),Image.BICUBIC).convert('RGBA')
def mask(poly,size=(CW,CH)):
    m=Image.new('L',(size[0]*2,size[1]*2)); ImageDraw.Draw(m).polygon([(x*2,y*2) for x,y in poly],fill=255); return np.asarray(m.resize(size,Image.LANCZOS))/255
def take(im,*polys):
    k=np.zeros((im.height,im.width))
    for p in polys: k=np.maximum(k,mask(p,im.size))
    a=np.asarray(im).copy(); a[...,3]=(a[...,3]*k).astype(np.uint8); return Image.fromarray(a)
def drop(im,*polys):
    k=np.ones((im.height,im.width))
    for p in polys: k*=1-mask(p,im.size)
    a=np.asarray(im).copy(); a[...,3]=(a[...,3]*k).astype(np.uint8); return Image.fromarray(a)
def over(*ls):
    o=Image.new('RGBA',ls[0].size)
    for l in ls: o.alpha_composite(l)
    return o
def turn(im,deg,piv,mv=(0,0)): return im.convert('RGBa').rotate(deg,Image.BICUBIC,center=piv,translate=mv).convert('RGBA')
def shift(im,dx,dy): return im.convert('RGBa').transform(im.size,Image.AFFINE,(1,0,-dx,0,1,-dy),Image.BICUBIC).convert('RGBA')
def rot(p,deg,piv):
    t=np.radians(deg); x,y=p[0]-piv[0],p[1]-piv[1]; return (piv[0]+x*np.cos(t)+y*np.sin(t),piv[1]-x*np.sin(t)+y*np.cos(t))
def flip(im): return im.transpose(Image.FLIP_LEFT_RIGHT)
def mir(ps): return [(CW-x,y) for x,y in ps]
def ground(im):
    """Baja o sube el cuadro hasta que el pie de apoyo toca el suelo."""
    y=np.where((np.asarray(im)[...,3]>120).any(1))[0].max()+1; return shift(im,0,FY-y)
def grid(ims,name,box=(80,0,464,384),z=3,cols=3):
    w,h=(box[2]-box[0])*z,(box[3]-box[1])*z; rows=-(-len(ims)//cols); o=Image.new('RGB',(w*cols,h*rows),(60,110,70)); d=ImageDraw.Draw(o)
    for i,im in enumerate(ims):
        X,Y=i%cols*w,i//cols*h; p=im.crop(box).resize((w,h),Image.LANCZOS); o.paste(p.convert('RGB'),(X,Y),p.getchannel('A'))
        for x in range(-(-box[0]//20)*20,box[2],20): d.line((X+(x-box[0])*z,Y,X+(x-box[0])*z,Y+h),fill=(150,205,160)); d.text((X+(x-box[0])*z+2,Y),str(x),fill='white')
        for y in range(-(-box[1]//20)*20,box[3],20): d.line((X,Y+(y-box[1])*z,X+w,Y+(y-box[1])*z),fill=(150,205,160)); d.text((X,Y+(y-box[1])*z),str(y),fill='yellow')
    o.save(name)
def sheet(rows,name,box=(0,0,CW,CH),k=.35):
    w,h=round((box[2]-box[0])*k),round((box[3]-box[1])*k); o=Image.new('RGB',(w*max(map(len,rows)),h*len(rows)),(60,110,70))
    for r,l in enumerate(rows):
        for c,im in enumerate(l): p=im.crop(box).resize((w,h),Image.LANCZOS); o.paste(p.convert('RGB'),(c*w,r*h),p.getchannel('A'))
    o.save(name)
