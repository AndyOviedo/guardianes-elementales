"""Iconos de las cartas de Tiempo y Tierra a partir de sus modelos 3D. Uso, desde el proyecto: python iconos4.py (necesita Pillow)."""
import os,sys; sys.path.insert(0,os.environ.get('PYLIB','.'))
from PIL import Image
E='assets/efectos/'; C='assets/interfaz/cartas/'; S=192
def cell(n,i): im=Image.open(f'{E}{n}.webp').convert('RGBA'); h=im.height; return im.crop((i*h,0,i*h+h,h))
def fit(im,z): im=im.crop(im.getbbox()); k=z/max(im.size); return im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
def put(o,im,x,y): o.alpha_composite(im,(round(x-im.width/2),round(y-im.height/2)))
o=Image.new('RGBA',(S,S)); d=cell('daga3d_tiempo',2).rotate(90,expand=True)
for a in (52,-52,26,-26,0): put(o,(lambda q:q.rotate(a,Image.BICUBIC,expand=True))(fit(d,122)),S/2-a*.95,S/2+abs(a)*.42)
o.save(C+'dagas_eternas.webp',quality=92)
o=Image.new('RGBA',(S,S)); put(o,fit(cell('portal_tiempo',3),186),S/2,S/2); o.save(C+'grieta.webp',quality=92)
o=Image.new('RGBA',(S,S)); put(o,fit(cell('engranaje_b_tiempo',3),92),136,54); put(o,fit(cell('engranaje_a_tiempo',2),132),76,116); o.save(C+'engranajes.webp',quality=92)
o=Image.new('RGBA',(S,S)); put(o,fit(cell('roca3d_b_tierra',6),82),140,52); put(o,fit(cell('roca3d_a_tierra',3),126),78,116); o.save(C+'rocas.webp',quality=92)
o=Image.new('RGBA',(S,S))
for a in (45,-45): put(o,fit(d,205).rotate(a,Image.BICUBIC,expand=True),S/2,S/2)
o.save(C+'arma_tiempo.webp',quality=92)
