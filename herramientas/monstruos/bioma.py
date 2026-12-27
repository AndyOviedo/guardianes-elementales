"""Suelo continuo (1024 px, sin costuras) y hoja de adornos de un bioma. Uso: bioma.py carpeta_imagenes salida bioma"""
import sys,json,os
sys.path.insert(0,'pylib')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
P,OUT,W=sys.argv[1:4]
# lámina, baldosa base, [(baldosa, parte del suelo, tamaño de mancha)], brillo
T={
'pradera':(31,(75,281,343,514),[((378,542,646,781),.38,150),((378,281,646,514),.26,120)],.9),
'bosque':(29,(312,263,543,494),[((56,263,286,494),.45,150),((312,519,543,749),.1,90)],.95),
'pantano':(30,(372,252,652,492),[((680,252,960,492),.42,150),((63,252,344,492),.12,110)],1.12),
'nieve':(28,(369,263,627,520),[((75,263,333,520),.3,170)],.82),
'volcan':(27,(76,281,341,524),[((372,281,636,524),.32,150),((76,552,341,794),.2,120)],1.0),
'ruinas':(26,(76,248,333,498),[],.86),
'cristal':(25,(54,295,294,535),[((589,295,829,535),.22,130),((322,295,562,535),.16,110)],1.05),
}
D={
'pradera':[(1065,320,1165,415),(1190,300,1308,415),(1330,283,1470,415),(1540,340,1622,412),(1665,325,1755,412),(1780,290,1915,415),(1055,470,1178,600),(1208,470,1320,597),(1340,470,1470,603),(1548,495,1640,582),(1672,495,1762,582),(1802,483,1910,585),(1060,670,1175,765),(1208,675,1318,765),(1345,645,1470,768),(1525,655,1695,768),(1718,632,1926,773),(78,960,226,1058),(260,925,460,1060),(486,893,772,1072),(800,922,942,1066),(1055,925,1256,1072),(1282,910,1516,1068),(1540,888,1682,1062),(1712,912,1926,1068)],
'bosque':[(1035,288,1270,484),(1283,300,1485,475),(1508,297,1730,475),(1752,298,1945,470),(1040,530,1298,738),(1285,553,1505,742),(1538,570,1706,728),(1720,528,1946,736),(55,888,345,1078),(376,906,638,1078),(670,905,960,1078),(1042,890,1322,1076),(1362,890,1492,1072),(1525,875,1692,1074),(1738,955,1940,1074)],
'pantano':[(1040,260,1286,494),(1322,305,1580,484),(1592,255,1940,486),(1050,562,1184,724),(1185,532,1270,632),(1192,640,1300,752),(1326,525,1488,742),(1500,525,1620,636),(1494,640,1640,762),(62,905,342,1074),(362,912,662,1076),(682,928,962,1064),(1038,900,1318,1078),(1360,870,1462,1076),(1500,965,1634,1066),(1636,880,1726,1074),(1730,915,1938,1068)],
'nieve':[(1024,270,1200,416),(1248,270,1410,420),(1452,246,1634,426),(1670,268,1922,424),(1080,438,1284,588),(1374,442,1550,588),(1626,448,1890,588),(1008,738,1244,896),(1262,730,1464,902),(1026,924,1216,1070),(1242,930,1456,1070),(1558,760,1776,914),(1800,730,1924,898),(1550,944,1766,1064),(1782,915,1932,1074)],
'volcan':[(1032,286,1172,442),(1174,362,1302,442),(1316,300,1454,440),(1480,286,1626,442),(1632,275,1786,442),(1808,300,1924,442),(1034,594,1212,762),(1260,606,1452,764),(1490,566,1714,768),(1756,602,1928,762),(1032,898,1228,1070),(1274,900,1470,1074),(1514,922,1702,1070),(1768,904,1904,1074)],
'ruinas':[(1472,325,1590,410),(1690,284,1928,484),(1040,552,1324,768),(1360,570,1618,752),(1652,546,1934,768),(64,915,296,1080),(324,920,528,1078),(558,896,752,1080),(780,920,884,1074),(902,914,1006,1074),(1030,920,1142,1076),(1156,936,1258,1074),(1344,916,1484,1078),(1806,912,1936,1078)],
'cristal':[(934,300,1074,464),(1102,318,1230,462),(1570,300,1736,470),(1758,290,1940,470),(924,690,1066,882),(1092,682,1236,880),(1262,646,1434,882),(936,926,1054,1066),(1090,946,1226,1066),(1250,930,1442,1072),(1526,616,1664,840),(1716,676,1944,832),(1502,876,1704,1074)],
}
N,STEP,OV=1024,64,30; B=STEP+OV
rng=np.random.default_rng(sum(map(ord,W)))
i,base,extra,light=T[W]
img=Image.open(f'{P}/{i}.webp').convert('RGBA'); rgb=np.array(img.convert('RGB')).astype(np.float32)
def tile(b): return rgb[b[1]+5:b[3]-5,b[0]+5:b[2]-5]
def cut(e):
    """Corte de mínimo error de arriba abajo; True a la derecha del corte."""
    c=e.copy()
    for y in range(1,len(c)):
        p=np.pad(c[y-1],1,constant_values=1e18); c[y]+=np.minimum(np.minimum(p[:-2],p[1:-1]),p[2:])
    m=np.zeros(e.shape,bool); x=int(c[-1].argmin())
    for y in range(len(c)-1,-1,-1):
        m[y,x:]=True
        if y: lo=max(0,x-1); x=lo+int(c[y-1][lo:x+2].argmin())
    return m
def quilt(t):
    src=[t,t[:,::-1]]
    cand=np.concatenate([np.lib.stride_tricks.sliding_window_view(s,(B,B),axis=(0,1))[::4,::4].reshape(-1,3,B,B) for s in src]).transpose(0,2,3,1)
    out=np.zeros((N,N,3),np.float32); n=N//STEP
    for gy in range(n):
        for gx in range(n):
            ys=(np.arange(B)+gy*STEP)%N; xs=(np.arange(B)+gx*STEP)%N; old=out[np.ix_(ys,xs)]
            sides=[s for s,on in (('l',gx>0),('t',gy>0),('r',gx==n-1),('b',gy==n-1)) if on]
            sl={'l':(slice(None),slice(0,OV)),'t':(slice(0,OV),slice(None)),'r':(slice(None),slice(STEP,B)),'b':(slice(STEP,B),slice(None))}
            err=np.zeros(len(cand),np.float32)
            for s in sides:
                a=cand[(slice(None),)+sl[s]][:,::3,::3]; err+=((a-old[sl[s]][::3,::3])**2).sum((1,2,3))
            if sides: k=rng.choice(np.flatnonzero(err<=err.min()*1.15+1))
            else: k=rng.integers(len(cand))
            new=cand[k]; use=np.ones((B,B),bool)
            for s in sides:
                e=((new[sl[s]]-old[sl[s]])**2).sum(-1)
                if s=='l': use[:,:OV]&=cut(e)
                if s=='r': use[:,STEP:]&=cut(e[:,::-1])[:,::-1]
                if s=='t': use[:OV]&=cut(e.T).T
                if s=='b': use[STEP:]&=cut(e[::-1].T).T[::-1]
            f=nd.gaussian_filter(use.astype(np.float32),1.0) if sides else use.astype(np.float32)
            f=np.where(use,np.maximum(f,.5),np.minimum(f,.5))[...,None]
            if sides:
                # donde aún no había nada no se mezcla
                empty=old.sum(-1,keepdims=True)==0; f=np.where(empty,1,f)
            out[np.ix_(ys,xs)]=new*f+old*(1-f)
    return out
def blobs(part,size):
    z=sum(nd.gaussian_filter(rng.standard_normal((N,N)),s,mode='wrap')*s*w for s,w in ((size/2.5,1),(size/6,.35),(3,.12)))
    q=np.quantile(z,1-part); w=(np.quantile(z,.9)-np.quantile(z,.1))*.035
    return np.clip((z-q)/w+.5,0,1)[...,None]
if W=='ruinas':
    # losas de 64 px: cada una se elige suelta, y el musgo va encima a manchas
    def big(b): return np.array(Image.fromarray(rgb[b[1]+1:b[3]-1,b[0]+1:b[2]-1].astype('uint8')).resize((256,256),Image.LANCZOS)).astype(np.float32)
    a,mo=big((76,248,333,498)),big((383,248,641,498))
    slab=lambda t,y,x: t[y*64:y*64+64,x*64:x*64+64]
    plain=[slab(a,y,x) for y,x in ((0,1),(0,2),(1,0),(2,0),(1,3),(2,3),(3,1),(3,2))]
    moss=[slab(mo,y,x) for y,x in ((0,0),(0,1),(1,0),(1,1),(1,2),(2,0),(2,1),(2,2),(2,3),(3,2),(3,3))]
    z=blobs(.45,190)[...,0]; g=np.zeros((N,N,3),np.float32)
    for y in range(16):
        for x in range(16):
            src=moss if z[y*64+32,x*64+32]>.5 else plain
            t=src[rng.integers(len(src))]; g[y*64:y*64+64,x*64:x*64+64]=t[:,::-1] if rng.random()<.5 else t
    for y,x in ((2,3),(9,11),(12,5)): g[y*64:y*64+128,x*64:x*64+128]=a[64:192,64:192]
else:
    g=quilt(tile(base))
    for b,part,size in extra: g=g+(quilt(tile(b))-g)*blobs(part,size)
# iguala manchas grandes de luz y baja un poco el contraste, para que resalte lo que se mueve
low=nd.gaussian_filter(g,(90,90,0),mode='wrap'); g=g-(low-g.mean((0,1)))*.6
m=g.mean((0,1)); g=(m+(g-m)*.82)*light
d=f'{OUT}/{W}'; os.makedirs(d,exist_ok=True)
Image.fromarray(np.clip(g,0,255).astype('uint8')).save(f'{d}/suelo.webp',quality=86,method=6)
# adornos
Z=.8; items=[]
for b in D[W]:
    c=np.array(img.crop(b)); c[...,3][c[...,3]<14]=0
    # solo la figura: fuera los trozos cortados del vecino
    lab,n=nd.label(c[...,3]>0,np.ones((3,3)))
    if n>1:
        ar=nd.sum(c[...,3]>0,lab,range(1,n+1))
        for k,o in enumerate(nd.find_objects(lab)):
            edge=o[0].start==0 or o[1].start==0 or o[0].stop==c.shape[0] or o[1].stop==c.shape[1]
            if edge and ar[k]<ar.max()*.25: c[lab==k+1]=0
    im=Image.fromarray(c); im=im.crop(im.getchannel('A').getbbox()); items.append(im.resize((round(im.width*Z),round(im.height*Z)),Image.LANCZOS))
x=y=h=0; pos=[]
for im in items:
    if x+im.width>1000: x=0; y+=h+2; h=0
    pos.append([x,y,im.width,im.height]); x+=im.width+2; h=max(h,im.height)
s=Image.new('RGBA',(1000,y+h))
for im,p in zip(items,pos): s.paste(im,(p[0],p[1]))
s.save(f'{d}/adornos.webp',quality=88,method=6); json.dump(pos,open(f'{d}/adornos.json','w'))
print(W,len(items),s.size,g.mean().round())
