"""Piezas del menú a partir de las láminas: fondo, marco y los dos botones.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I recortar.py <proyecto>"""
import os,sys; sys.path.insert(0,os.environ.get('PYLIB','.'))
from PIL import Image
P=sys.argv[1]; L=P+'/laminas_originales/menu_'; O=P+'/assets/interfaz/menu/'
Image.open(L+'fondo.jpg').convert('RGB').resize((1920,1080),Image.LANCZOS).save(O+'fondo.webp',quality=82,method=6)
f=Image.open(L+'marco.webp').convert('RGBA').crop((176,95,1824,1035)); f.resize((1236,705),Image.LANCZOS).save(O+'marco.webp',quality=88,method=6)
# Los dos botones, con el marco en el mismo sitio; el encendido lleva margen para su resplandor.
b=Image.open(L+'botones.webp').convert('RGBA'); b.crop((120,461,938,665)).resize((614,153),Image.LANCZOS).save(O+'boton.webp',quality=92,method=6)
c=b.crop((984,404,1944,722)); c.resize((720,239),Image.LANCZOS).save(O+'boton_lleno.webp',quality=92,method=6)
