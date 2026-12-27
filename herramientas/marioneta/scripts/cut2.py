import sys
sys.path.insert(0,'pylib')
from PIL import Image
import numpy as np
B=np.asarray(Image.open(sys.argv[1]+'/assets/personajes/rayo/prueba_ataque_02.png').convert('RGBA')).copy(); B[B[...,3]<8]=0
ROWS=[(18,345),(370,697),(725,1047),(1077,1401),(1429,1751),(1783,2097),(2132,2455),(2486,2801)]
X=[(0,363,725,1055,1408),(0,363,714,1060,1408),(0,354,708,1055,1408),(0,336,708,1046,1408),(0,338,738,1038,1408),(0,351,705,1057,1408),(0,333,738,1030,1408),(0,351,702,1056,1408)]
CW,CH,CX,TOP=560,360,280,10
def cell(r,c):
    """Pose r,c (desde 1) en lienzo común: centro de la melena en CX y coronilla en TOP."""
    a,b=ROWS[r-1]; x0,x1=X[r-1][c-1],X[r-1][c]
    q=B[max(0,a-6):b+7,x0:x1]; m=q[...,3]>60; t=np.where(m.any(1))[0].min()
    # la melena: el tramo sólido más ancho entre 60 y 75 px bajo la coronilla
    h=[]
    for y in range(t+45,t+80):
        v=np.where(q[y,:,3]>200)[0]; s=np.split(v,np.where(np.diff(v)>1)[0]+1); s=max(s,key=len); h.append((s[0]+s[-1])/2)
    cx=round(float(np.median(h))); o=np.zeros((CH,CW,4),np.uint8)
    dx,dy=CX-cx,TOP-t; ys=slice(max(0,-dy),min(q.shape[0],CH-dy)); xs=slice(max(0,-dx),min(q.shape[1],CW-dx))
    o[ys.start+dy:ys.stop+dy,xs.start+dx:xs.stop+dx]=q[ys,xs]; return o
def best(a,b,box):
    """Desplazamiento que mejor casa a con b en la caja (y0,y1,x0,x1)."""
    y0,y1,x0,x1=box; ref=b[y0:y1,x0:x1].astype(int); r=[]
    for dy in range(-8,9):
        for dx in range(-14,15):
            s=np.roll(a,(dy,dx),(0,1))[y0:y1,x0:x1].astype(int); r.append((np.abs(s-ref).mean(),dy,dx))
    return min(r)
