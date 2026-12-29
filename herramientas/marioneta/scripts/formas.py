"""Poses que no están en las hojas: Tierra alza los dos brazos y golpea el suelo, y la forma demonio de Oscuridad.
   python -I scripts/formas.py PROYECTO tierra|oscuridad pedir|montar [--guardar]   (con RIFE en medio, como tiempo.py)"""
import sys,json,os; sys.path[:0]=['pylib','scripts']
PROJ,EL,STEP,SAVE=sys.argv[1],sys.argv[2],sys.argv[3],'--guardar' in sys.argv
src=open('scripts/lanzar.py',encoding='utf8').read().split("piv,arm,extra=ARM[WHO]")[0]; sys.argv=[sys.argv[0],PROJ,EL]; exec(src)
OUT=f'{P}/assets/personajes/{EL}'; mid=lambda im:im.crop(((im.width-CW)//2,0,(im.width+CW)//2,CH))
def strips(ST,box=None):
    """Recorta cada tira al ancho que usa, centrada en los pies."""
    r={}; half={}; pose=lambda n:n.replace('_arriba','')
    def reach(im): x=np.where((np.asarray(im)[...,3]>10).any(0))[0]; return max(WIDE/2-x[0],x[-1]+1-WIDE/2)
    for n,l in ST.items(): half[pose(n)]=max(half.get(pose(n),0),*[reach(im if im.width==WIDE else wide(im)) for im in l])
    for n,l in ST.items():
        big_=[im if im.width==WIDE else wide(im) for im in l]; w=int(np.ceil((half[pose(n)]/2+4)/2)*4); st=Image.new('RGBA',(w*len(l),192)); c=WIDE//4
        for i,im in enumerate(big_): st.paste(im.convert('RGBa').resize((WIDE//2,192),Image.LANCZOS).convert('RGBA').crop((c-w//2,0,c+w//2,192)),(w*i,0))
        r[n]=(st,w,len(l))
    return r
def store(ST,fps):
    c=json.load(open(f'{OUT}/sprite.json')); 
    for n,(st,w,k) in strips(ST).items(): st.save(f'{OUT}/{n}.webp',quality=90,method=4,exact=False); c['ancho'][n.replace('_arriba','')]=w; c['fps'][n.replace('_arriba','')]=fps[n]
    json.dump(c,open(f'{OUT}/sprite.json','w',newline='\n'),indent=1)
def ask(js,keys):
    os.makedirs('rife/in',exist_ok=True); [im.save(f'rife/in/{EL}_{n}.png') for n,im in keys.items()]
    json.dump([(f'{EL}_{a}',f'{EL}_{b}',t,f'{EL}_{a}__{b}') for a,b,t in js],open(f'rife/f_{EL}.json','w'))
got=lambda a,b,i:Image.open(f'rife/out/{EL}_{a}__{b}_{i}.png').convert('RGBA')

if EL=='tierra':
    s=H4('tierra'); full=s.F; mir=lambda ps:[(2*CX-x,y) for x,y in ps]; piv,arm,_=ARM['tierra']; armL=[(2*CX-x-4,y) for x,y in arm]; pL=(2*CX-piv[0]-4,piv[1]-4)
    A,B_=solo(take(full,arm)),solo(take(full,armL)); hole=np.zeros((CH,CW),bool)
    for p,q in((arm,piv),(armL,pL)):
        yy,xx=np.mgrid[0:CH,0:CW]; hole|=nd.binary_dilation(mask(p)>.05,iterations=2)&~(np.hypot(xx-q[0],yy-q[1])<10)
    BODY['tierra']=[(214,190),(330,190),(312,222),(306,240),(303,262),(312,285),(322,325),(222,325),(232,285),(240,262),(238,240),(230,222)]; body=solo(Image.fromarray(fill(np.asarray(full).copy(),hole)))
    def joint(p,sg,a,z,rise):
        """Brazo de piel con contorno, de dentro del hombro al codo, con luz arriba y sombra abajo."""
        im=Image.new('RGBA',(CW*2,CH*2))
        if rise<=0: return im.resize((CW,CH))
        d=ImageDraw.Draw(im); h=np.radians(90-sg*a); u_=np.array([np.cos(h),np.sin(h)]); p0=np.array([p[0]-sg*(11*rise+13),p[1]+3.]); p1=np.array([p[0]-sg*11*rise,p[1]-3*rise])+u_*30*z; q=np.array([-u_[1],u_[0]])
        def stroke(c,r,o=(0,0)):
            for k in np.linspace(0,1,40): x,y=(p0+(p1-p0)*k+o)*2; e=r*(1.06-.16*k)*2; d.ellipse([x-e,y-e,x+e,y+e],fill=c)
        stroke((46,24,22,255),12.6); stroke((206,142,104,255),10.6); stroke((240,186,146,255),7.4,(-1.6,-2.4)); stroke((252,208,172,255),3.2,(-2.6,-4.4)); return im.resize((CW,CH),Image.LANCZOS)
    def up(t,sq=0.,y=0):
        """t: de 0 (brazos abajo) a 1 (los dos puños sobre la cabeza). sq aplasta el cuerpo."""
        a=165*t; z=1+.2*t
        def one(im,p,sg): im=im.convert('RGBa').transform((CW,CH),Image.AFFINE,(1/z,0,p[0]-p[0]/z,0,1/z,p[1]-p[1]/z),Image.BICUBIC).convert('RGBA'); return turn(im,sg*a,p)
        # Al subir, el hombro sube y se mete hacia el cuello, y un brazo de verdad une el torso con el guantelete.
        rise=np.clip((t-.12)/.5,0,1); arms=[]
        for im,p,sg in((A,piv,1),(B_,pL,-1)): arms.append((shift(one(im,p,sg),round(-sg*11*rise),round(-3*rise)),joint(p,sg,a,z,rise)))
        limbs=[q for im,j in arms for q in(j,im)]; o=over(*limbs,body) if t>.72 else over(*[j for _,j in arms],body,*[im for im,_ in arms])
        k=1-sq; o=o.convert('RGBa').transform(o.size,Image.AFFINE,(1-.5*sq,0,CX*.5*sq,0,1/k,FY-FY/k),Image.BICUBIC).convert('RGBA'); return shift(o,0,y)
    raise_=[up(t,q) for t,q in((0,.03),(.12,.05),(.3,.04),(.5,.01),(.7,-.01),(.86,-.03),(.96,-.04),(1,-.05),(1,-.04))]; down_=[up(.8,.05),up(.45,.13)]; hab=s.c['hab']
    ST={'golpear':raise_+down_+[hab[0],hab[1],hab[2]]}
    sheet([[mid(im) if im.width!=CW else im for im in ST['golpear']]],'z/golpear.png',box=(90,0,454,384),k=.5)
    if SAVE: store(ST,{'golpear':20}); print(strips(ST)['golpear'][1:])
else:
    c=cells('oscuridad'); front=solo(c['front'][0]); atk=solo(c['atk'][3]); atk=shift(atk,-10,0); back=solo(c['back'][0])
    def demon(im,face=True):
        """Piel y ropa más oscuras, ojos y cuernos encendidos en rojo, y un borde de luz carmesí."""
        a=np.asarray(im).astype(float); r,g,b,al=[a[...,i] for i in range(4)]; skin=(r>g+18)&(g>b+4)&(r>150); purple=(b>g+38)&(r>g+22)&(b>120); o=a.copy()
        o[...,:3][skin]=o[...,:3][skin]*(.86,.72,.86)+(4,0,16); lum=a[...,:3].max(-1)/255; o[...,:3][purple]=np.stack([80+175*lum,20+150*lum**4,60+90*lum**2],-1)[purple]
        rest=~skin&~purple; o[...,:3][rest]=o[...,:3][rest]*(.92,.74,.9)+(6,0,6); sol=al>120; d=nd.distance_transform_edt(sol); up_=np.roll(sol,5,0)&np.roll(sol,-4,1); rim=np.clip(1-d/3.2,0,1)*sol*(~np.roll(sol,-5,1)|~np.roll(sol,5,1)); o[...,:3]=o[...,:3]*(1-.75*rim[...,None])+np.array([255,40,110])*.75*rim[...,None]
        # Garras de sombra en las manos.
        return Image.fromarray(o.clip(0,255).astype(np.uint8))
    def claws(im,hands):
        d=ImageDraw.Draw(im)
        for x,y,ang in hands:
            for j in(-1.2,-.4,.4,1.2):
                a=np.radians(ang+j*20); bx,by=x+np.cos(a)*5,y+np.sin(a)*5; n=np.array([-np.sin(a),np.cos(a)])*3.4; L=27-abs(j)*4; t=(bx+np.cos(a+.18)*L,by+np.sin(a+.18)*L)
                d.polygon([(bx+n[0]*1.7,by+n[1]*1.7),(t[0]+np.cos(a)*2,t[1]+np.sin(a)*2),(bx-n[0]*1.7,by-n[1]*1.7)],fill=(24,4,34,255)); d.polygon([(bx+n[0],by+n[1]),t,(bx-n[0],by-n[1])],fill=(255,70,130,255))
        return im
    F_=claws(demon(front),[(217,297,105),(324,297,75)]); K=claws(demon(atk),[(195,221,185),(343,218,-25)]); Bk=claws(demon(back),[(219,296,105),(327,296,75)]); keys={'f':F_,'k':K,'b':Bk}
    if STEP=='pedir': ask([('f','k',[.2,.4,.6,.8])],keys)
    else:
        def hover(im,i,n=12):
            """Flota: sube y baja, y el pelo y la falda ondean por abajo."""
            t=2*np.pi*i/n; a=np.asarray(im.convert('RGBa')).astype(float); yy,xx=np.mgrid[0:CH,0:CW]; w=np.clip((yy-210)/150,0,1); sx=xx+(5*np.sin(t+(yy-200)/34)+(xx-CX)*.03*np.sin(t))*w; return shift(Image.fromarray(np.dstack([nd.map_coordinates(a[...,q],[yy,sx],order=1) for q in range(4)]).clip(0,255).astype(np.uint8),'RGBa').convert('RGBA'),0,round(-4-4*np.sin(t)))
        rise=[got('f','k',i) for i in range(4)]; ko=c['ko']; tired=[breathe(solo(ko[2]),i/2) for i in range(8)]
        ST={'demonio':[hover(F_,i) for i in range(12)],'demonio_arriba':[hover(Bk,i) for i in range(12)],'demonio_ataque':[shift(q,0,-5) for q in rise+[K,K]+rise[::-1]],'agotada':tired}
        sheet([ST['demonio'][:9:3]+ST['demonio_arriba'][:6:3]+ST['demonio_ataque'][:6]+tired[:2]],'z/demonio.png',box=(130,30,414,384),k=.62)
        # La forma demonio definitiva sale de sus láminas, con demonio.py.
        if SAVE: store({'agotada':tired},{'agotada':9})
