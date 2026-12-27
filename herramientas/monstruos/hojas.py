"""Monta la hoja de cada monstruo: una celda por dibujo, pies y eje siempre en el mismo sitio."""
import sys,os,json
sys.path.insert(0,'pylib'); sys.path.insert(0,'scripts')
import numpy as np
from PIL import Image
import corta
P,OUT=sys.argv[1],sys.argv[2]
BOSS={'demonio','vampiro','orco'}
A,B,C,D='down','up','left','right'
def R(r,h,*j): return [(r,h,x,0) for x in j]
def M(f): return [(r,h,j,1) for r,h,j,_ in f]
W0=dict(d=R(0,0,0,1,2,3),u=R(0,1,0,1,2,3),l=R(1,0,0,1,2,3),r=R(1,1,0,1,2,3))
S={
'seta':dict(W0,d=R(0,0,0,1,0,3),u=R(0,1,0,1,0,2),ad=R(2,0,0,1),au=R(2,0,2,3),al=R(2,1,0,1),ar=R(2,1,2,3)),
'viento':dict(W0,ad=R(2,0,2,3),al=R(2,0,0,1),ar=R(2,1,0,2)),
'agua':dict(W0,d=R(0,0,1,2,3,2),u=R(0,1,3,1,2,1),ad=R(2,0,0,1),au=R(2,0,3),al=R(2,1,1,0),ar=R(2,1,2,3)),
'tronco':dict(W0,d=R(0,0,0,1,0,2),u=R(0,1,0,1,0,2),l=R(1,0,0,1,2),r=R(1,1,0,2,3),ad=R(2,0,0,1),au=R(2,0,2,3),al=R(2,1,0,1),ar=R(2,1,2,3)),
'fuego':dict(W0,ad=R(2,0,0,1),au=R(2,1,0,1),ar=R(2,1,2,3,4),al=M(R(2,1,2,3,4))),
'fantasma':dict(W0,ad=R(2,0,0,1),au=R(2,0,2,3),al=M(R(2,1,3))+R(2,1,0),ar=R(2,1,3,2)),
'arana':dict(W0,ad=R(2,0,0,1),au=R(2,0,2,3),al=R(2,1,1,0),ar=R(2,1,2,3),h=R(3,0,0,3)),
'demonio':dict(W0,u=R(0,1,0,1,0,2),ad=R(2,0,0,1,2),au=R(2,1,1),ar=R(2,1,2,3),al=M(R(2,1,2))+R(2,1,0)),
'vampiro':dict(W0,d=R(0,0,0,1,0,2),ad=R(2,0,0,1),au=R(2,0,2,3),ar=R(2,1,2,3),al=M(R(2,1,2))+R(2,1,0)),
'mimico':dict(W0,r=R(1,1,0,2,3,2),d=R(0,0,0,1,0,2),u=R(0,1,0,1,0,2),al=R(2,0,2,3,1),ar=M(R(2,0,2,3,1))),
'zombi':dict(W0,ad=R(2,0,0,1),au=R(2,0,2,3),ar=R(2,1,2,3),al=M(R(2,1,2))+R(2,1,0)),
'orco':dict(W0,al=R(2,0,2,1,0),ar=M(R(2,0,2,1,0)),au=R(2,1,1,2)),
}
NAME=dict(d='caminar_abajo',u='caminar_arriba',r='caminar',l='caminar_izquierda',ad='atacar_abajo',au='atacar_arriba',ar='atacar',al='atacar_izquierda',h='herido',m='morir')
CW,CH,AX,AY=320,262,160,248
prev=[]
for i,n in corta.N.items():
    fs={(f['row'],f['half'],f['j']):f for f in corta.frames(i)}
    base=[int(np.median([f['bottom'] for k,f in fs.items() if k[0]==r and not(r==3 and k[1]) and 'bottom' in f])) for r in range(4)]
    def cell(k):
        r,h,j,mir=k; f=fs[(r,h,j)]; im=f['img']; x0,y0,x1,y1=f['box']
        if r==3 and h: ax=(f['main'][4][1].start+f['main'][4][1].stop)/2 if j<3 else (x0+x1)/2
        else:
            # eje: el tronco del cuerpo, en su tercio inferior
            b=f['main'][4]; hh=b[0].stop-b[0].start
            m=im[b[0].start:b[0].stop,b[1].start:b[1].stop,3]>120
            up=np.nonzero(m[int(hh*.08):int(hh*.5)])[1]
            ax=b[1].start+np.median(up)
        c=Image.new('RGBA',(CW,CH)); src=Image.fromarray(im[y0:y1,x0:x1],'RGBA')
        c.paste(src,(int(round(AX+x0-ax)),AY+y0-base[r]))
        return c.transpose(Image.FLIP_LEFT_RIGHT) if mir else c
    s=dict(S[n]); s.setdefault('h',R(3,0,0,1)); s['m']=R(3,1,0,1,2,3,4)
    keys=[]; anims={}
    for a,lst in s.items():
        idx=[]
        for k in lst:
            if k not in keys: keys.append(k)
            idx.append(keys.index(k))
        anims[NAME[a]]=idx
    z=0.92 if n in BOSS else 0.66
    w,h=round(CW*z),round(CH*z); cols=6
    sheet=Image.new('RGBA',(w*cols,h*-(-len(keys)//cols)))
    for q,k in enumerate(keys): sheet.paste(cell(k).resize((w,h),Image.LANCZOS),(q%cols*w,q//cols*h))
    d=f"{OUT}/{'jefes' if n in BOSS else 'monstruos'}/{n}"; os.makedirs(d,exist_ok=True)
    sheet.save(d+'/hoja.webp',quality=90,method=6)
    json.dump(dict(pixel=False,ancho=w,alto=h,pie=round(AY*z),escala=1.6,fps=dict(caminar=8 if n not in('viento','fuego','fantasma') else 7,atacar=7,herido=9,morir=11),animaciones=anims),open(d+'/sprite.json','w'),indent=1)
    row=Image.new('RGB',(24*105,2*86),(70,90,70)); x=0
    for a,lst in s.items():
        for k in lst:
            t=cell(k).resize((105,86)); row.paste(t,(x%24*105,x//24*86),t); x+=1
        x+=0
    prev.append(row); print(n,len(keys),x,sheet.size)
for part in (0,6):
    im=Image.new('RGB',(24*105,6*172))
    for q,r in enumerate(prev[part:part+6]): im.paste(r,(0,q*172))
    im.save(f'lam/prev{part}.png')
