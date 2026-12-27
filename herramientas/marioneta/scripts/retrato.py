"""Retrato del menú y viñeta del especial, ampliados desde las hojas."""
import sys; sys.argv=[sys.argv[0],sys.argv[1],'']
sys.path.insert(0,'pylib'); sys.path.insert(0,'scripts')
from gen import *
from PIL import ImageFilter
V=dict(fuego=(3,(128,60,390,394)),hielo=(4,(150,70,400,389)),luz=(4,(150,40,410,371)),oscuridad=(1,(130,40,420,410)))
def up(im,box,size):
    r=im.convert('RGBa').transform(size,Image.EXTENT,box,Image.BICUBIC).convert('RGBA'); a=r.getchannel('A')
    r=r.filter(ImageFilter.UnsharpMask(3,90,2)); r.putalpha(a.point(lambda v:max(0,min(255,int((v-60)*1.7))) if v<200 else 255)); return r
for e,(i,b) in V.items():
    c=cells(e); d=f'{P}/assets/personajes/{e}'
    f=c['idle'][0]; x0,y0,x1,y1=f.getchannel('A').point(lambda v:255*(v>30)).getbbox(); n=max(x1-x0,y1-y0)+12; cx,cy=(x0+x1)/2,(y0+y1)/2
    up(f,(cx-n/2,cy-n/2,cx+n/2,cy+n/2),(520,520)).save(f'{d}/retrato.png')
    up(c['atk'][i],b,(656,836)).save(f'{d}/especial.webp',quality=92)
