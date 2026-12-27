"""Separa los cuadros de una lámina de monstruo: 4 filas, mitad izquierda y derecha."""
import sys
sys.path.insert(0,'pylib')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
P=sys.argv[1]
N={32:'seta',33:'viento',34:'agua',35:'tronco',36:'fuego',37:'fantasma',38:'arana',39:'demonio',40:'vampiro',41:'mimico',42:'zombi',43:'orco'}
ROWS=[(45,303),(325,577),(577,848),(868,1125)]
LAB=[42,315,588,860]
def frames(i):
    a=np.array(Image.open(f'{P}/{i}.webp').convert('RGBA')); al=a[...,3].copy()
    al[al<14]=0
    lab,n=nd.label(al>70,np.ones((3,3)))
    for k,s in enumerate(nd.find_objects(lab),1):
        h=s[0].stop-s[0].start; cy=(s[0].start+s[0].stop)/2
        if h<27 and any(abs(cy-L)<17 for L in LAB):
            m=lab[s]==k
            if a[s][m][:,:3].mean()<70: 
                y0,y1,x0,x1=s[0].start-3,s[0].stop+3,s[1].start-3,s[1].stop+3; al[y0:y1,x0:x1]=np.where((lab[y0:y1,x0:x1]==k)|(lab[y0:y1,x0:x1]==0),0,al[y0:y1,x0:x1])
    a[...,3]=al
    lab,n=nd.label(al>70,np.ones((3,3)))
    obj=nd.find_objects(lab); area=nd.sum(al>70,lab,range(1,n+1))
    comps=[(k+1,(o[0].start+o[0].stop)/2,(o[1].start+o[1].stop)/2,area[k],o) for k,o in enumerate(obj)]
    out=[]; owner=np.zeros(n+1,int); fid=0
    for r,(y0,y1) in enumerate(ROWS):
        row=[c for c in comps if c[4][0].stop>y0+20 and y0-25<=c[1]<y1]
        for half in (0,1):
            H=[c for c in row if (c[2]>=960)==bool(half)]
            if r==3 and half: cx=[1105,1295,1490,1685,1875]
            else:
                big=sorted([c for c in H if c[3]>7000],key=lambda c:c[2]); cx=[c[2] for c in big]
            seeds=[[] for _ in cx]
            for c in H:
                d=[abs(c[2]-x) for x in cx]
                # más cerca del borde de la figura que de su centro
                if not(r==3 and half):
                    d=[max(0,b[4][1].start-c[2],c[2]-b[4][1].stop)+0.01*abs(c[2]-b[2]) for b in big]
                seeds[int(np.argmin(d))].append(c)
            for j,s in enumerate(seeds):
                fid+=1
                for c in s: owner[c[0]]=fid
                out.append(dict(row=r,half=half,j=j,id=fid,comps=s,x=cx[j]))
    # la transparencia suave va con la figura más cercana
    dist,idx=nd.distance_transform_edt(owner[lab]==0,return_indices=True)
    own=owner[lab][idx[0],idx[1]]; own[dist>45]=0
    for f in out:
        m=(own==f['id'])&(al>0); im=np.where(m[...,None],a,0).astype('uint8')
        ys,xs=np.nonzero(m); f['box']=(xs.min(),ys.min(),xs.max()+1,ys.max()+1) if len(xs) else None
        f['img']=im
        if f['comps']: 
            b=max(f['comps'],key=lambda c:c[3]); f['bottom']=b[4][0].stop; f['main']=b
    return out
if __name__=='__main__':
    for i,n in N.items():
        fs=frames(i); print(n,[sum(1 for f in fs if (f['row'],f['half'])==(r,h)) for r in range(4) for h in (0,1)],
          'suelo',[int(np.median([f['bottom'] for f in fs if f['row']==r and not(r==3 and f['half']) and 'bottom' in f])) for r in range(4)], 'max',max(f['box'][2]-f['box'][0] for f in fs if f['box']),max(f['box'][3]-f['box'][1] for f in fs if f['box']))
