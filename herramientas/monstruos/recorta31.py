"""Quita el fondo liso de una lámina generada y separa sus dibujos por celdas."""
import sys; SP=sys.argv[1] if __name__=='__main__' else sys.path[0]
sys.path.insert(0,SP+'/pylib')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
def key(path,verde=False):
    a=np.asarray(Image.open(path).convert('RGB')).astype(float); 
    bg=np.median(np.concatenate([a[:12].reshape(-1,3),a[-12:].reshape(-1,3),a[:,:12].reshape(-1,3)]),0)
    d=np.sqrt(((a-bg)**2).sum(-1))
    # tono: proyección del color sobre el del fondo (sirve para semitransparencias y halos)
    hi=np.array([0,1,0],bool) if verde else bg>bg.mean(); lo=~hi
    spill=(a[...,hi].min(-1)-a[...,lo].max(-1)); sb=bg[hi].min()-bg[lo].max()
    k=np.clip(spill/sb,0,1)
    al=1-np.clip((k-.12)/.68,0,1); al[d<38]=0
    rgb=(a-(1-al[...,None])*bg)/np.maximum(al[...,None],.05)
    rgb=np.clip(rgb,0,255)
    # quita el reflejo del fondo en los bordes
    edge=nd.binary_dilation(al<.95,iterations=3)&(al>0)
    m=rgb[...,lo].max(-1); lim=m+(0 if verde else 12)
    for c in np.nonzero(hi)[0]: rgb[...,c]=np.where(edge,np.minimum(rgb[...,c],lim),rgb[...,c])
    return np.dstack([rgb,al*255]).astype(np.uint8),bg
def cells(im,cols,rows,amin=60):
    H,W=im.shape[:2]; m=im[...,3]>90
    lab,n=nd.label(nd.binary_dilation(m,iterations=3)); sl=nd.find_objects(lab); 
    ar=nd.sum(m,lab,range(1,n+1)); own={}
    big=[]
    for i in range(n):
        if ar[i]<amin: continue
        cy,cx=nd.center_of_mass(m,lab,i+1); r=min(rows-1,int(cy/H*rows)); c=min(cols-1,int(cx/W*cols)); own.setdefault((r,c),[]).append((ar[i],i+1))
    out={}
    for k,v in own.items():
        o=np.zeros_like(im); q=np.isin(lab,[i for _,i in v]); o[q]=im[q]; ys,xs=np.nonzero(q)
        out[k]=(o[ys.min():ys.max()+1,xs.min():xs.max()+1],xs.min(),ys.min(),xs.max()+1,ys.max()+1)
    return out
if __name__=='__main__':
    for n in ('limo','golem','murcielago','esqueleto'):
        im,bg=key(f'{SP}/canva31/{n}.png'); np.save(f'{SP}/canva31/{n}.npy',im); c=cells(im,6,5)
        print(n,bg,len(c)); 
        for r in range(5): print(' ',[(c[(r,j)][1]+c[(r,j)][3])//2-int((j+.5)*2272/6) if (r,j) in c else None for j in range(6)],[c[(r,j)][4] for j in range(6) if (r,j) in c],[c[(r,j)][3]-c[(r,j)][1] for j in range(6) if (r,j) in c])
        g=Image.new('RGBA',(2272,1824),(74,110,70,255)); g.alpha_composite(Image.fromarray(im)); g.convert('RGB').resize((1136,912)).save(f'{SP}/canva31/v_{n}.jpg',quality=88)
