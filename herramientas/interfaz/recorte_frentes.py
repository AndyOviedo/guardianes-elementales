"""Recorta las figuras de frente sobre negro: quita el fondo, conserva brillos y contornos."""
import sys,os; SP=os.environ['SP']; sys.path.insert(0,SP+'/pylib')
from PIL import Image; import numpy as np
from scipy import ndimage as N
D='laminas_originales/frentes/'
W={216:'luz_alas',217:'astral',218:'flora',219:'metal',220:'rayo',221:'oscuridad_alas',222:'oscuridad',223:'tiempo',224:'tierra',225:'agua',226:'viento',227:'luz',228:'hielo',229:'fuego'}
os.makedirs(SP+'/frentes',exist_ok=True)
LIM={'luz':8,'luz_alas':8,'astral':5.5}
def cut(i):
    a=np.asarray(Image.open(f'{D}{W[i]}.jpg').convert('RGB')).astype(float); m=a.max(2); s=N.gaussian_filter(m,.8)
    l,n=N.label(m<7); z=np.bincount(l.ravel()); z[0]=0; bg=np.isin(l,np.where(z>70)[0])
    if 'luz' in W[i]:
        d=m<52; l,n=N.label(N.binary_opening(d,np.ones((7,7)))); z=np.bincount(l.ravel()); z[0]=0
        thick=np.isin(l,np.where(z>260)[0]); bg|=thick|(N.binary_dilation(thick,iterations=4)&(m<40))
    g=N.gaussian_gradient_magnitude(m,1.0)
    soft=((g<LIM.get(W[i],4.2))&(s<130))|((m<(75 if 'luz' in W[i] else 26))&(a[...,0]>a[...,2]*1.25+4)&('luz' in W[i]))
    glow=N.binary_propagation(N.binary_dilation(bg,iterations=1),mask=soft|bg)
    glow=N.binary_opening(glow,iterations=1)|bg
    # Lo suelto (plumas, rayos, astros, engranajes) es luz sobre negro: su negro también se va.
    op,n2=N.label(~glow,np.ones((3,3))); z2=np.bincount(op.ravel()); z2[0]=0; loose=(op>0)&(op!=z2.argmax())
    al=np.ones_like(m); rgb=a.copy()
    k=np.clip((m-5)/250,0,1); al[glow]=np.clip(k[glow]*1.15,0,1)
    f=255/np.maximum(m,1); rgb[glow]=np.clip(a[glow]*f[glow][:,None],0,255)
    # el borde entre fondo y figura: el negro mezclado se vuelve transparencia
    edge=N.binary_dilation(glow,iterations=1)&~glow; al[edge]=np.clip(m[edge]/42,.0,1)
    lk=np.clip((m-6)/95,0,1); al[loose]=lk[loose]; al[N.binary_dilation(loose,iterations=2)&edge]=lk[N.binary_dilation(loose,iterations=2)&edge]
    if 'luz' in W[i]: al[bg]=np.minimum(al[bg],np.clip((m[bg]-5)/255,0,1))
    al[bg&(m<5)]=0
    return Image.fromarray(np.dstack([rgb,al*255]).clip(0,255).astype('uint8'))
if __name__=='__main__':
    from concurrent.futures import ThreadPoolExecutor as P
    with P(6) as p: out=dict(zip(W.values(),p.map(cut,W)))
    S=Image.new('RGBA',(7*330,2*440)); 
    for y in range(2):
        for x in range(7): S.paste([(60,40,100,255),(150,170,120,255)][(x+y)%2],(x*330,y*440,x*330+330,y*440+440))
    for j,(k,im) in enumerate(out.items()): im.save(f'{SP}/frentes/{k}.png'); S.alpha_composite(im.resize((330,440),3),(j%7*330,j//7*440))
    S.save(SP+'/ver.png'); T=Image.new('RGBA',(1728,1152),(60,40,100,255)); T.alpha_composite(out['luz']); T.alpha_composite(out['luz_alas'],(864,0)); T.save(SP+'/ver2.png'); 
    T='assets/personajes/'
    for k,im in out.items():
        e=k.replace('_alas',''); n='frente_alas' if 'alas' in k else 'frente'; im.save(f'{T}{e}/{n}.webp',quality=88,alpha_quality=92,method=6); print(k,os.path.getsize(f'{T}{e}/{n}.webp')//1024,end=' ')
