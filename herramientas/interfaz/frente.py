"""Amplía dibujos ánime sin borrones: suaviza a lo largo de cada línea y la afila de través (filtro de choque coherente)."""
import os,sys
SP=os.environ['SP']; sys.path.insert(0,SP+'/pylib')
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ALTO=720
lum=lambda a:a[...,0]*.3+a[...,1]*.59+a[...,2]*.11+a[...,3]*.35
def tensor(a,s):
    J=[0,0,0]
    for c in range(4):
        gy=nd.sobel(a[...,c],0); gx=nd.sobel(a[...,c],1); J[0]+=gx*gx; J[1]+=gx*gy; J[2]+=gy*gy
    p,q,r=(nd.gaussian_filter(j,s) for j in J)
    th=.5*np.arctan2(2*q,p-r); coh=np.sqrt((p-r)**2+4*q*q)/(p+r+1e-5)
    return np.cos(th),np.sin(th),coh                     # dirección que cruza la línea
def choque(a,k,veces,fuerza):
    h,w=a.shape[:2]; yy,xx=np.mgrid[:h,:w].astype(np.float32)
    m=lambda im,y,x:np.stack([nd.map_coordinates(im[...,c],[y,x],order=1,mode='nearest') for c in range(4)],-1)
    for _ in range(veces):
        gx,gy,co=tensor(a,k*.55); tx,ty=-gy,gx
        L=max(2,int(round(k*1.1))); s=a.copy(); W=np.ones((h,w,1),np.float32)
        for d in range(1,L+1):
            g=np.exp(-(d/(L*.6))**2/2)*co[...,None]
            for e in (d,-d): s+=m(a,yy+ty*e,xx+tx*e)*g; W+=g
        a=s/W
        l=nd.gaussian_filter(lum(a),k*.32); u=k*.55
        g=lambda d:nd.map_coordinates(l,[yy+gy*d,xx+gx*d],order=1,mode='nearest')
        curv=g(u)+g(-u)-2*l; f=np.clip(np.abs(curv)*14,0,1)[...,None]*fuerza
        A,B=m(a,yy+gy*u*.6,xx+gx*u*.6),m(a,yy-gy*u*.6,xx-gx*u*.6); la,lb=lum(A),lum(B)
        osc=np.where((la<lb)[...,None],A,B); cla=np.where((la<lb)[...,None],B,A)
        a=a*(1-f)+np.where((curv>0)[...,None],np.where((np.minimum(la,lb)<l)[...,None],osc,a),np.where((np.maximum(la,lb)>l)[...,None],cla,a))*f
    return a
def subir(im,alto=ALTO):
    a=np.asarray(im.convert('RGBA')).astype(np.float32)/255; a=np.pad(a,((4,4),(4,4),(0,0))); a[...,:3]*=a[...,3:]
    k=alto/im.height; h,w=a.shape[:2]; size=(round(w*k),round(h*k))
    a=np.stack([np.asarray(Image.fromarray(a[...,c]).resize(size,Image.BICUBIC)) for c in range(4)],-1)
    a=choque(a,k,3,.62)
    b=nd.gaussian_filter(a,(k*.45,k*.45,0)); a=np.clip(a+(a-b)*.35,0,1)
    al=a[...,3]; rgb=a[...,:3]/np.maximum(al,1e-3)[...,None]; al=np.clip((al-.5)*(1+k*.35)+.5,0,1)
    o=Image.fromarray((np.clip(np.dstack([rgb,al]),0,1)*255+.5).astype(np.uint8)); return o.crop(o.getbbox())
if __name__=='__main__':
    N='agua astral flora fuego hielo luz metal oscuridad rayo tiempo tierra viento'.split()
    S=Image.new('RGB',(2160,1500),(70,62,96))
    for i,n in enumerate(N):
        o=subir(Image.open(f'{SP}/n60/f_{n}.png')); o.save(f'{SP}/n60/g_{n}.png'); q=o.resize((round(o.width*.66),round(o.height*.66)),1)
        S.paste(q,((i%6)*360,(i//6)*500+10),q)
    for x,n in ((0,'tierra'),(450,'flora'),(1000,'metal'),(1640,'astral')):
        q=Image.open(f'{SP}/n60/g_{n}.png'); q=q.crop((0,0,q.width,480)); S.paste(q,(x,1015),q)
    S.save(SP+'/n60/grandes.png')
