import sys; SP=sys.argv[1]; sys.path.insert(0,SP+'/pylib')
from PIL import Image
im=Image.open('assets/interfaz/menu/marco.webp').convert('RGBA'); W,H=im.size; cx,cy,g=280,268,40
# esquinas intactas; los lados, de un tramo liso, para poder estirarlo a cualquier tamaño
o=Image.new('RGBA',(2*cx+g,2*cy+g)); w,h=o.size
for (sx,sy,dx,dy) in ((0,0,0,0),(W-cx,0,w-cx,0),(0,H-cy,0,h-cy),(W-cx,H-cy,w-cx,h-cy)): o.paste(im.crop((sx,sy,sx+cx,sy+cy)),(dx,dy))
o.paste(im.crop((cx+20,0,cx+20+g,cy)),(cx,0)); o.paste(im.crop((cx+20,H-cy,cx+20+g,H)),(cx,h-cy))
o.paste(im.crop((0,cy,cx,cy+4)).resize((cx,g)),(0,cy)); o.paste(im.crop((W-cx,cy,W,cy+4)).resize((cx,g)),(w-cx,cy)); o.paste(im.crop((cx+100,cy,cx+100+g,cy+g)),(cx,cy))
import numpy as np
from scipy import ndimage as nd
a=np.asarray(o).astype(float).copy(); print('alfa centro',a[h//2,w//2],a[120,120],a[60,250])
dark=(a[...,:3].max(-1)<70)&(a[...,3]>120); lab,_=nd.label(dark); m=lab==lab[h//2,w//2]
mm=nd.gaussian_filter(nd.binary_closing(m,iterations=2).astype(float),1.2)[...,None]
a[...,:3]=a[...,:3]*(1-mm)+np.array((17,14,34))*mm; a[...,3:]=a[...,3:]*(1-mm)+236*mm; o=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
o.save('assets/interfaz/menu/panel.webp',quality=90,method=6); b=Image.new('RGB',(w,h),(90,90,120)); b.paste(o,(0,0),o); b.save(SP+'/panel.jpg'); print(w,h)
