"""Forma demonio de Oscuridad, a partir de las láminas: camina y ataca en cuatro vistas, se transforma, vuelve y su golpe final.
   python -I scripts/demonio.py PROYECTO celdas|pedir|montar     (en medio: rife/py313/python.exe rife/mid.py rife/f_demonio.json)"""
import sys,json,os; sys.path[:0]=['pylib']
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
PROJ,STEP=sys.argv[1:3]; L=f'{PROJ}/laminas_originales/Oscuridad_demonio_'; OUT=f'{PROJ}/assets/personajes/oscuridad'
W,H,CX,FY,TALL=800,384,400,372,300
VIEW=['_abajo','_arriba','_izquierda','']
# Lámina: alto de cuerno a bota de frente, centros de columna y comienzo de cada fila.
SHEET={'caminando':(239,[454,895,1336,1777],[122,375,623,874,1125]),'garras':(247,[416,867,1319,1772],[118,374,624,876,1125]),
       'transformacion':(261,[468,836,1276,1750],[14,297,573,852,1125]),'volver':(243,[458,899,1340,1777],[62,326,600,866,1125])}
FLOOR={('caminando',0):364,('transformacion',0,1):283}
def cell(n,r,c):
    """Figura suelta, sin plumas ni murciélagos, con los cuernos en el centro, los pies en su sitio y el cuerpo siempre igual de alto."""
    tall,cols,rows=SHEET[n]; a=np.asarray(Image.open(L+n+'.webp').convert('RGBA')).copy(); x0=(cols[c-1]+cols[c])//2+(12 if n=='transformacion' else 0) if c else 270; x1=(cols[c]+cols[c+1])//2+(12 if n=='transformacion' else 0) if c<3 else 2000
    a=a[rows[r]:rows[r+1],x0:x1]; l,k=nd.label(a[...,3]>70); s=nd.sum(a[...,3]>70,l,range(1,k+1)); main=int(np.argmax(s))+1; far=nd.distance_transform_edt(l!=main)
    big=np.isin(l,[main]+[i+1 for i,q in enumerate(s) if q>.1*s.max()]); a[(l>0)&~big]=0
    # Bordes a medio borrar de lo que se quita.
    a[nd.binary_dilation((l>0)&~big,iterations=7)&~nd.binary_dilation(big,iterations=2)]=0
    a[(a[...,3]<=70)&(far>(26 if n in('transformacion','volver') else 3))&~nd.binary_dilation(big,iterations=2)]=0
    body=l==main; mid=cols[c]-x0; near=body.copy(); near[:,:max(0,mid-88)]=0; near[:,mid+88:]=0; top=np.where(near.any(1))[0][0]; hx=np.where(near[top:top+34].any(0))[0]; cx=(hx[0]+hx[-1])/2
    foot=FLOOR.get((n,r),FLOOR.get((n,r,c))); foot=foot-rows[r] if foot else np.where(body[:, max(0,mid-120):mid+120].any(1))[0][-1]
    z=TALL/tall; return Image.fromarray(a).convert('RGBa').transform((W,H),Image.AFFINE,(1/z,0,cx-CX/z,0,1/z,foot-FY/z),Image.BICUBIC).convert('RGBA')

def wingcell(box,mid,tall=152):
    """Figura de la lámina de las alas: más pequeña, con humo suelto y sombra que no se usan. Los cuernos mandan."""
    x0,y0,w,h=box; p=14; a=np.asarray(Image.open(L+'alas.webp').convert('RGBA')).copy()[y0-p:y0+h+p,x0-p:x0+w+p]; l,k=nd.label(a[...,3]>70); s=nd.sum(a[...,3]>70,l,range(1,k+1)); body=l==int(np.argmax(s))+1
    keep=nd.binary_dilation(body,iterations=3); a[~keep]=0; m=mid-x0+p; near=body[:,m-34:m+34]; top=np.where(near.any(1))[0][0]; hx=np.where(near[top:top+18].any(0))[0]; cx=m-34+(hx[0]+hx[-1])/2; z=TALL/tall
    return Image.fromarray(a).convert('RGBa').transform((W,H),Image.AFFINE,(1/z,0,cx-CX/z,0,1/z,top-(FY-TALL)/z),Image.BICUBIC).convert('RGBA')
def mask(ps):
    m=Image.new('L',(W*3,H*3)); ImageDraw.Draw(m).polygon([(x*3,y*3) for x,y in ps],fill=255); return np.asarray(m.resize((W,H),Image.LANCZOS))/255.
def take(im,ps): a=np.asarray(im).copy(); a[...,3]=(a[...,3]*mask(ps)).astype(np.uint8); return Image.fromarray(a)
def drop(im,ps): a=np.asarray(im).copy(); a[...,3]=(a[...,3]*(1-mask(ps))).astype(np.uint8); return Image.fromarray(a)
def over(*l):
    o=l[0].copy()
    for i in l[1:]: o.alpha_composite(i)
    return o
flip=lambda im:im.transpose(Image.FLIP_LEFT_RIGHT)
def move(im,dx=0,dy=0,deg=0,piv=(CX,300)): return im.convert('RGBa').rotate(deg,Image.BICUBIC,center=piv,translate=(dx,dy)).convert('RGBA')
def flap(im,k,hinge=82):
    """Bate las alas: cada columna sube o baja más cuanto más lejos está del cuerpo."""
    a=np.asarray(im.convert('RGBa')).astype(np.float32); y,x=np.mgrid[0:H,0:W].astype(np.float32); d=np.maximum(0,np.abs(x-CX)-hinge); sx=np.where(d>0,np.sign(x-CX)*(hinge+d*(1+.18*abs(k)))+CX,x)
    q=np.dstack([nd.map_coordinates(a[...,c],[y+k*d*.42,sx],order=1) for c in range(4)]); return Image.fromarray(q.clip(0,255).astype(np.uint8),'RGBa').convert('RGBA')
REAR=[(360,312),(399,304),(396,338),(374,378),(332,378),(336,350),(352,342)]; FRONT=[(392,312),(430,303),(440,343),(472,346),(472,378),(420,378),(402,334)]
def stride(im,s):
    """De perfil: las dos piernas se cruzan bajo la cadera."""
    k=1-s; body=drop(drop(im,REAR),FRONT); up=-5*k
    return over(move(take(im,REAR),2*k,-9*k,27*k,(394,304)),move(body,0,up),move(take(im,FRONT),-2*k,-7*k,-27*k,(400,304)))
def poses():
    w=cell('garras',0,2); R=move(take(w,[(484,150),(500,138),(560,146),(630,295),(618,308),(560,264),(530,238),(505,224),(488,206)]),-20,0); front=over(R,flip(R))
    w=cell('garras',1,2); Lb=move(take(w,[(170,290),(195,205),(262,150),(312,146),(320,175),(336,205),(326,222),(290,226),(235,252)]),16,0); back=over(Lb,flip(Lb))
    w=cell('garras',3,2); S=take(w,[(155,315),(160,285),(205,180),(265,136),(312,138),(318,170),(345,200),(325,226),(290,234),(248,236),(185,302)])
    return dict(at_abajo=[over(front,cell('garras',0,c)) for c in range(4)],at_arriba=[over(back,cell('garras',1,c)) for c in range(4)],at=[over(S,cell('garras',3,c)) for c in range(4)],
        in_abajo=[cell('transformacion',0,c) for c in range(4)],in_arriba=[cell('transformacion',1,c) for c in range(4)],**{'in':[cell('transformacion',3,c) for c in range(4)]},
        out_abajo=[cell('volver',0,c) for c in range(4)],out_arriba=[cell('volver',1,c) for c in range(4)],out=[cell('volver',3,c) for c in range(4)],
        fly_abajo=[wingcell((342,899,164,162),425),wingcell((187,905,149,158),263),wingcell((38,905,139,153),108)],
        fly_arriba=[wingcell((676,892,153,157),753),wingcell((835,894,150,146),910),wingcell((534,904,132,154),600)],fly=[wingcell((1817,904,142,154),1912),wingcell((1662,903,144,158),1756),wingcell((1506,907,142,154),1603)],
        go_abajo=[cell('caminando',0,0),flip(cell('caminando',0,0))],go_arriba=[cell('caminando',1,2),flip(cell('caminando',1,2))])
MID={'at':[1,1,2],'in':[3,3,3],'out':[3,3,3],'go':[5],'fly':[2,2]}
key=lambda n:n.split('_')[0]
def clean(a,b,m,t):
    """En cambios de pose bruscos RIFE deja manchas: ahí vale más un fundido entre los dos dibujos."""
    A,B,Q=[np.asarray(i.convert('RGBa')).astype(float) for i in(a,b,m)]; soft=lambda q:((q[...,3]>25)&(q[...,3]<215)).sum(); lum=Q[...,:3].max(-1); full=max(1,(A[...,3]>60).sum())
    dirt=nd.binary_opening((Q[...,3]>40)&(lum<Q[...,3]*.33)&(np.minimum(np.abs(Q-A).max(-1),np.abs(Q-B).max(-1))>45),np.ones((4,4))).sum()/full; haze=(soft(Q)-max(soft(A),soft(B)))/full
    if dirt<.05 and haze<.2: return m,0
    near,far,k=(A,B,t) if t<.5 else (B,A,1-t); o=near+far*k*.9*(1-near[...,3:]/255); return Image.fromarray(o.clip(0,255).astype(np.uint8),'RGBa').convert('RGBA'),1
if STEP in('pedir','montar'):
    PS=poses()
if STEP=='pedir':
    J=[]; os.makedirs('rife/in',exist_ok=True)
    for n,l in PS.items():
        for i,im in enumerate(l): im.save(f'rife/in/dm_{n}{i}.png')
        J+=[(f'dm_{n}{i}',f'dm_{n}{i+1}',[(j+1)/(m+1) for j in range(m)],f'dm_{n}{i}_') for i,m in enumerate(MID[key(n)])]
    json.dump(J,open('rife/f_demonio.json','w')); print(len(J))
if STEP=='montar':
    F={}; faded=[]
    for n,l in PS.items():
        r=[l[0]]
        for i,m in enumerate(MID[key(n)]):
            for j in range(m):
                q,f=clean(l[i],l[i+1],Image.open(f'rife/out/dm_{n}{i}__{j}.png').convert('RGBA'),(j+1)/(m+1)); r.append(q); f and faded.append(f'{n}{i}')
            r.append(l[i+1])
        F[n]=r
    print('fundidos',sorted(set(faded)))
    ST={}; N=12; beat=lambda i:np.sin(i/N*2*np.pi)*.62-.12
    for v in('_abajo','_arriba'):
        g=F['go'+v]; ST['demonio'+v]=[flap(im,beat(i)) for i,im in enumerate(g+g[-2:0:-1])]; ST['demonio_ataque'+v]=[flap(im,.35*np.sin(i/len(F['at'+v])*2*np.pi)) for i,im in enumerate(F['at'+v])]
    side=cell('caminando',3,0); ST['demonio']=[flap(stride(side,abs(np.cos(i/N*2*np.pi))),beat(i),66) for i in range(N)]; ST['demonio_ataque']=[flap(im,.35*np.sin(i/len(F['at'])*2*np.pi)) for i,im in enumerate(F['at'])]
    for a,b in(('in','transformar'),('out','volver'),('fly','demonio_vuelo')):
        for v in('','_abajo','_arriba'): ST[b+v]=F[a+v]
    c=json.load(open(f'{OUT}/sprite.json')); pose=lambda n:n.replace('_abajo','').replace('_arriba',''); half={}
    for n,l in ST.items():
        x=np.where(np.max([np.asarray(im)[...,3]>10 for im in l],axis=(0,1)))[0]; half[pose(n)]=max(half.get(pose(n),0),CX-x[0],x[-1]+1-CX)
    total=0
    for n,l in ST.items():
        w=int(np.ceil((half[pose(n)]/2+3)/2)*4); st=Image.new('RGBA',(w*len(l),192))
        for i,im in enumerate(l): st.paste(im.convert('RGBa').resize((W//2,192),Image.LANCZOS).convert('RGBA').crop((CX//2-w//2,0,CX//2+w//2,192)),(w*i,0))
        st.save(f'{OUT}/{n}.webp',quality=90,method=4,exact=False); c['ancho'][pose(n)]=w; total+=st.width*768
    c['fps'].update(demonio=15,demonio_ataque=28,transformar=11,volver=12,demonio_vuelo=20); json.dump(c,open(f'{OUT}/sprite.json','w',newline='\n'),indent=1); print({k:c['ancho'][k] for k in('demonio','demonio_ataque','transformar','volver','demonio_vuelo')},'MB',round(total/1e6,1))
    rows=list(ST.items()); k=.62; cw=150; o=Image.new('RGB',(cw*13,int(192*k)*len(rows)),(96,150,96))
    for j,(n,l) in enumerate(rows):
        for i,im in enumerate(l): q=im.crop((160,0,640,384)).resize((cw,int(192*k)),Image.LANCZOS); o.paste(q,(i*cw,j*int(192*k)),q)
    o.save('z/dm.png')
