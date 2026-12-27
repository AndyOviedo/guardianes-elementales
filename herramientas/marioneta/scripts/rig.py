import sys
exec(open('scripts/cut2.py',encoding='utf8').read())
from PIL import ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates
N=8
DARK=(34,33,36,255)
def img(a): return Image.fromarray(a)
def mask(poly,soft=.6):
    m=Image.new('L',(CW*2,CH*2)); ImageDraw.Draw(m).polygon([(x*2,y*2) for x,y in poly],fill=255); return m.resize((CW,CH),Image.LANCZOS)
def take(a,poly):
    o=a.copy(); o[...,3]=(a[...,3].astype(float)*np.asarray(mask(poly))/255).astype(np.uint8); return o
def drop(a,*polys):
    k=np.ones((CH,CW))
    for p in polys: k*=1-np.asarray(mask(p))/255
    o=a.copy(); o[...,3]=(a[...,3]*k).astype(np.uint8); return o
def over(*ls):
    o=Image.new('RGBA',(CW,CH))
    for l in ls: o.alpha_composite(l if isinstance(l,Image.Image) else img(l))
    return o
def turn(l,deg,piv,mv=(0,0)):
    """Gira en sentido horario visto en pantalla si deg<0; positivo = pie hacia la derecha."""
    im=l if isinstance(l,Image.Image) else img(l)
    return im.convert('RGBa').rotate(deg,Image.BICUBIC,center=piv,translate=mv).convert('RGBA')
def rot(p,deg,piv):
    t=np.radians(deg); x,y=p[0]-piv[0],p[1]-piv[1]; return (piv[0]+x*np.cos(t)+y*np.sin(t),piv[1]-x*np.sin(t)+y*np.cos(t))
def disc(p,r):
    m=Image.new('RGBA',(CW,CH)); ImageDraw.Draw(m).ellipse((p[0]-r,p[1]-r,p[0]+r,p[1]+r),fill=DARK); return m
class Leg:
    """Muslo y pantorrilla articulados. base = ángulo del dibujo (positivo hacia la derecha)."""
    def __init__(s,a,thigh,shin,hip,knee,base): s.t=take(a,thigh); s.s=take(a,shin); s.hip,s.knee,s.base=hip,knee,base
    def pose(s,ang,bend,mv=(0,0)):
        d=ang-s.base; k=rot(s.knee,d,s.hip); k=(k[0]+mv[0],k[1]+mv[1])
        sh=turn(s.s,d+bend,s.knee,(round(k[0]-s.knee[0]),round(k[1]-s.knee[1])))
        return over(disc(k,8),turn(s.t,d,s.hip,mv),sh)
def sway(im,t,side,amp=5):
    """Ondea la bufanda y el faldón: cuanto más lejos del cuerpo, más."""
    a=np.asarray(im.convert('RGBa')).astype(float); yy,xx=np.mgrid[0:CH,0:CW].astype(float)
    far=np.clip(((CX-xx) if side<0 else (xx-CX))-45,0,90)/90*((yy>150)&(yy<318))
    dy=amp*far*np.sin(2*np.pi*t-far*2.2)
    return Image.fromarray(np.stack([map_coordinates(a[...,c],(yy-dy,xx),order=1) for c in range(4)],-1).astype(np.uint8),'RGBa').convert('RGBA')
def flip(im): return im.transpose(Image.FLIP_LEFT_RIGHT)
def sheet(rows,name,box=(70,0,500,360),k=.6):
    w,h=round((box[2]-box[0])*k),round((box[3]-box[1])*k); o=Image.new('RGB',(w*max(map(len,rows)),h*len(rows)),(60,110,70))
    for r,l in enumerate(rows):
        for c,im in enumerate(l): p=im.crop(box).resize((w,h),Image.LANCZOS); o.paste(p.convert('RGB'),(c*w,r*h),p.getchannel('A'))
    o.save(name)
