"""Lanzar la bomba: cada personaje levanta el brazo libre y la arroja.
   python -I scripts/lanzar.py PROYECTO personaje [--guardar]   (desde la carpeta que tiene scripts/, h/ y pylib/)
   Deja `lanzar`, `lanzar_caminando` (solo el torso) y, en sprite.json, dónde está la mano en cada cuadro."""
import sys,json; sys.path[:0]=['pylib','scripts']
PROJ,WHO,KEEP=sys.argv[1],sys.argv[2],'--guardar' in sys.argv; sys.argv=[sys.argv[0],PROJ,WHO]
exec(open('scripts/gen4.py',encoding='utf8').read().rsplit("\nif __name__=='__main__'",1)[0])
# hombro, brazo con su mano, y lo demás que se quita (el arma de esa mano)
ARM={
'fuego':((306,250),[(298,250),(314,248),(319,260),(326,256),(334,262),(339,284),(338,302),(328,308),(315,304),(316,291),(307,276),(300,264)],[]),
'hielo':((303,246),[(296,248),(309,238),(316,250),(327,272),(319,285),(327,290),(333,298),(324,304),(312,293),(302,288),(299,268)],[[(316,284),(342,286),(374,344),(368,352),(318,308)]]),
'luz':((304,250),[(298,252),(309,250),(313,262),(318,276),(328,291),(329,300),(318,302),(308,296),(303,282),(299,268)],[]),
'oscuridad':((306,244),[(297,243),(311,238),(317,250),(319,264),(327,280),(335,293),(337,303),(326,304),(319,293),(311,285),(302,262)],[]),
'agua':((318,226),[(304,232),(320,230),(330,226),(333,243),(339,241),(341,278),(341,291),(327,297),(317,290),(320,277),(314,256)],[]),
'viento':((306,220),[(296,220),(318,216),(322,230),(327,238),(331,256),(331,270),(334,279),(326,288),(312,285),(313,270),(305,256),(299,238)],[]),
'tierra':((323,222),[(304,224),(342,222),(342,238),(352,234),(356,250),(357,290),(350,306),(330,313),(316,302),(316,280),(314,256),(306,238)],[]),
'tiempo':((308,200),[(301,196),(314,198),(324,216),(332,234),(336,254),(332,264),(334,273),(330,286),(314,282),(313,266),(306,256),(301,232)],[[(312,276),(346,266),(378,352),(360,352),(316,302)]]),
'rayo':((334,196),[(322,200),(346,198),(356,232),(357,264),(338,268),(326,254),(320,226)],[]),
}
# Silueta del cuerpo detrás del brazo: dentro se rellena con cuerpo; fuera, con el pelo si lo hay (`PELO`) o con nada.
BODY={
'fuego':[(260,220),(300,238),(297,260),(291,272),(302,285),(320,300),(330,330),(260,340)],
'hielo':[(260,220),(304,238),(298,255),(293,270),(301,285),(317,305),(330,345),(260,350)],
'luz':[(260,220),(300,238),(297,262),(291,275),(299,290),(311,300),(325,325),(260,340)],
'oscuridad':[(260,220),(303,238),(297,255),(293,275),(301,285),(313,300),(330,325),(260,340)],
'agua':[(250,190),(304,205),(303,262),(312,274),(332,305),(340,350),(250,350)],
'viento':[(250,190),(298,205),(298,255),(308,262),(307,280),(318,300),(340,345),(250,350)],
'tierra':[(250,180),(330,190),(312,222),(306,240),(303,262),(312,285),(322,325),(250,330)],
'tiempo':[(250,185),(303,194),(303,240),(308,262),(305,276),(306,330),(250,330)],
'rayo':[(200,170),(332,186),(323,225),(318,248),(327,275),(343,308),(200,340)]}
HAIR=('luz','oscuridad')
SWING=[12,40,78,112,136,150,157,160,164,138,102,74,56,42,27,12]; RELEASE=10
LEAN=[0,.01,.02,.035,.05,.055,.06,.06,.055,0,-.05,-.065,-.055,-.035,-.015,0]
def base():
    """Cuerpo entero de frente, el mismo solo de cintura para arriba, y las piernas de los que no las tienen aparte."""
    if WHO in M:
        s=H(WHO); return s.idle,s.fbody,s.m['fdx'],None
    if WHO!='rayo':
        s=H4(WHO); return s.F,s.fbody,0,None
    im=Image.open(f'{P}/assets/personajes/rayo/caminar_abajo.webp').convert('RGBA'); fr=[]
    for i in range(24):
        q=Image.new('RGBA',(CW,CH)); q.paste(im.crop((i%6*192,i//6*192,i%6*192+192,i//6*192+192)).resize((384,384),Image.LANCZOS),(80,0)); fr.append(q)
    def spark(q): a=np.asarray(q).astype(int); return (a[...,2]>a[...,0]+38)&(a[...,2]>120)&(a[...,3]>40)
    yy,xx=np.mgrid[0:CH,0:CW]; low=(yy>210); n=min(range(24),key=lambda i:(spark(fr[i])&low&(xx>300)).sum()+np.abs(np.asarray(fr[i])[...,3].astype(int)-np.asarray(fr[0])[...,3]).mean())
    b=np.asarray(fr[n]).copy(); hole=nd.binary_dilation(spark(fr[n])&low,iterations=2); right=mask([(338,240),(420,215),(420,330),(338,330)])>.5; b=fill(b,hole|right); full=Image.fromarray(b)
    legs=[]
    for q in fr: a=np.asarray(q).copy(); a[spark(q)]=0; a[(yy<256)|(xx<206)|(xx>338)]=0; legs.append(solo(Image.fromarray(a)))
    t=np.asarray(full).copy(); t[yy>262]=0; return full,Image.fromarray(t),0,legs
def fill(a,hole):
    """Rellena con lo que tenga más cerca: cuerpo donde había cuerpo y nada donde no."""
    body=mask(BODY[WHO])>.5; o=a.copy()
    for zone,on in((body,True),(~body,WHO in HAIR)):
        h=hole&zone
        if not on: o[h]=0; continue
        src=~hole&zone&(a[...,3]>200); j=nd.distance_transform_edt(~src,return_distances=False,return_indices=True); o[h]=a[j[0][h],j[1][h]]
    s=np.dstack([nd.gaussian_filter(o[...,c].astype(float),1.2) for c in range(4)]); o[hole]=s[hole].astype(np.uint8); return o
piv,arm,extra=ARM[WHO]; full,torso,dx,legs=base()
def bare(im):
    h=np.zeros((CH,CW),bool)
    for p in [arm]+extra: h|=nd.binary_dilation(mask(p)>.05,iterations=2)
    # El hombro se queda en su sitio.
    yy,xx=np.mgrid[0:CH,0:CW]; h&=~(np.hypot(xx-piv[0],yy-piv[1])<9); q=Image.fromarray(fill(np.asarray(im).copy(),h)); return solo(q) if WHO in('viento','rayo','hielo','agua') else q
def clean(im):
    a=take(im,arm); return solo(a)
A=clean(full); B=bare(full); T_=bare(torso); tip=max(arm,key=lambda p:np.hypot(p[0]-piv[0],p[1]-piv[1])); hx=np.mean([p[0] for p in sorted(arm,key=lambda p:-p[1])[:4]]); hy=np.mean([p[1] for p in sorted(arm,key=lambda p:-p[1])[:4]])
rest=np.degrees(np.arctan2(hx-piv[0],hy-piv[1])); L=np.hypot(hx-piv[0],hy-piv[1])
def frame(body,i):
    up=SWING[i]; z=1+.24*np.clip(up/150,0,1); im=A.convert('RGBa').transform((CW,CH),Image.AFFINE,(1/z,0,piv[0]-piv[0]/z,0,1/z,piv[1]-piv[1]/z),Image.BICUBIC).convert('RGBA')
    im=turn(im,up-rest if up>rest else 0,piv); a=np.radians(max(up,rest)); r=L*z+22; hand=(piv[0]+np.sin(a)*r,piv[1]+np.cos(a)*r); d=LEAN[i]
    o=over(body,im); o=o.convert('RGBa').transform(o.size,Image.AFFINE,(1,-d,d*FY,0,1,0),Image.BICUBIC).convert('RGBA'); return shift(o,dx,0),(hand[0]+d*(hand[1]-FY)+dx,hand[1])
ST={'lanzar':[frame(B,i) for i in range(16)],'lanzar_caminando':[frame(T_,i) for i in range(16)]}
half=max(max(CX-np.where((np.asarray(im)[...,3]>10).any(0))[0][0],np.where((np.asarray(im)[...,3]>10).any(0))[0][-1]+1-CX) for im,_ in ST['lanzar'])/2+4; w=int(np.ceil(half/2)*4)
def strip(l): 
    st=Image.new('RGBA',(w*len(l),192))
    for i,im in enumerate(l): st.paste(im.convert('RGBa').resize((272,192),Image.LANCZOS).convert('RGBA').crop((136-w//2,0,136+w//2,192)),(w*i,0))
    return st
hand=[[round((x/2-136+w/2)/w,3),round(y/384,3)] for _,(x,y) in ST['lanzar']]
prev=[]
for i in(1,3,5,7,8,9,10,12): im=ST['lanzar'][i][0].copy(); x,y=ST['lanzar'][i][1]; d=ImageDraw.Draw(im); (i<RELEASE) and d.ellipse((x-24,y-24,x+24,y+24),fill=(40,30,40,255),outline=(255,200,80,255),width=4); prev.append(im)
sheet([prev],f'z/lanzar_{WHO}.png',box=(130,40,414,384),k=.75)
if KEEP:
    d=f'{P}/assets/personajes/{WHO}'; [strip([f for f,_ in l]).save(f'{d}/{n}.webp',quality=90,method=4,exact=False) for n,l in ST.items()]
    if legs: st=Image.new('RGBA',(100*len(legs),192)); [st.paste(q.resize((272,192),Image.LANCZOS).crop((86,0,186,192)),(100*i,0)) for i,q in enumerate(legs)]; st.save(f'{d}/piernas_abajo.webp',quality=90,method=4,exact=False)
    c=json.load(open(f'{d}/sprite.json')); a=c['ancho']; c['ancho']=a if isinstance(a,dict) else {k:a for k in('atacar','atacar_caminando','caminar','quieto','piernas','dash','herido','herido_grave','habilidad','invocar','morir')}
    c['ancho'].update(lanzar=w,lanzar_caminando=w); c['fps'].update(lanzar=26,lanzar_caminando=26); c['mano']=hand
    if legs: c['ancho']['piernas']=100; c['fps']['piernas']=18
    json.dump(c,open(f'{d}/sprite.json','w',newline='\n'),indent=1)
print(WHO,w,hand[RELEASE])
