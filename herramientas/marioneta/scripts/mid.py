"""Cuadros intermedios con transparencia. mid.py lista.json → out/"""
import sys,json,time
from PIL import Image
import numpy as np
from rife_ncnn_vulkan_python import Rife
from pathlib import Path
R=Path(__file__).parent; m=sys.argv[2] if len(sys.argv)>2 else 'rife-v4.26'; r=Rife(gpuid=0,model=str(R/'models'/m)); 
def pre(p,n=64):
    a=np.asarray(Image.open(p).convert('RGBa')); h,w=a.shape[:2]; H,W=-(-h//n)*n,-(-w//n)*n
    o=np.zeros((H,W,4),np.uint8); o[:h,:w]=a; return o,(h,w)
def mids(a,b,ts):
    (A,s),(B,_)=pre(a),pre(b); f=lambda x:Image.fromarray(np.ascontiguousarray(x))
    out=[]; on=lambda x,g:f((x[...,:3].astype(int)+(255-x[...,3:].astype(int))*g//255).astype(np.uint8))
    for t in ts:
        k=np.asarray(r.process(on(A,0),on(B,0),t)).astype(int); w=np.asarray(r.process(on(A,255),on(B,255),t)).astype(int)
        al=np.clip(255-(w-k).min(-1),0,255); al=np.where(al<14,0,np.where(al>246,255,al)); q=np.dstack([np.minimum(k,al[...,None]),al]).astype(np.uint8)[:s[0],:s[1]]; out.append(Image.fromarray(q,'RGBa').convert('RGBA'))
    return out
t0=time.time()
for a,b,ts,name in json.load(open(sys.argv[1])):
    for i,im in enumerate(mids(R/'in'/f'{a}.png',R/'in'/f'{b}.png',ts)): im.save(R/'out'/f'{name}_{i}.png')
print('s',round(time.time()-t0,1))
