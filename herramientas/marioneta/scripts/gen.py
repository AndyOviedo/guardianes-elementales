exec(open('scripts/src.py',encoding='utf8').read()); exec(open('scripts/datos.py',encoding='utf8').read())
N=8
def solo(im,n=1):
    """Solo la figura: quita copos, murciélagos y plumas sueltos."""
    a=np.asarray(im).copy(); L,m=nd.label(a[...,3]>40); s=nd.sum(np.ones_like(L),L,range(1,m+1)); keep=np.isin(L,1+np.argsort(s)[::-1][:n]); keep=nd.binary_dilation(keep,iterations=2); a[~keep]=0; return Image.fromarray(a)
DISC=np.hypot(*np.mgrid[-3:4,-3:4])<=3.2
def thin(im):
    a=np.asarray(im).copy(); k=np.hypot(*np.mgrid[-2:3,-2:3])<=2.3; a[~nd.binary_dilation(nd.binary_opening(a[...,3]>40,k),k)]=0; return Image.fromarray(a)
def stump(im,polys,hip,w=23,y1=322):
    """Conserva el arranque del muslo solo sobre las piernas nuevas."""
    yy,xx=np.mgrid[0:CH,0:CW]; k=np.clip(w-abs(xx-hip),0,1)*np.clip(y1-(xx-hip)**2/60-yy,0,1)
    a=np.asarray(im).copy(); q=np.max([mask(p) for p in polys],0) if polys else 0; a[...,3]=(a[...,3]*k*q).astype(np.uint8); return Image.fromarray(a)
def cut(im,*polys):
    """Quita las piernas y los hilos de contorno que quedan sueltos junto al corte."""
    o=np.asarray(drop(im,*polys)).copy(); z=np.zeros((im.height,im.width),bool)
    for p in polys: z|=nd.binary_dilation(mask(p,im.size)>.05,iterations=9)
    ok=nd.binary_dilation(nd.binary_opening(o[...,3]>40,DISC),DISC); o[z&~ok]=0
    L,m=nd.label(o[...,3]>12)
    if m:
        n=nd.sum(np.ones_like(L),L,range(1,m+1)); inz=nd.sum(z,L,range(1,m+1)); bad=1+np.where((n<260)&(inz>.6*n))[0]; o[np.isin(L,bad)]=0
    o[(o[...,3]<=12)&z]=0
    return Image.fromarray(o)
def dark(im,f=.7):
    a=np.asarray(im).copy(); a[...,:3]=(a[...,:3]*f).astype(np.uint8); return Image.fromarray(a)
def big(im,z=1.08): return im.convert('RGBa').transform(im.size,Image.AFFINE,(1/z,0,CX-CX/z,0,1/z,FY-FY/z),Image.BICUBIC).convert('RGBA')
def ang(p,q): return np.degrees(np.arctan2(q[0]-p[0],q[1]-p[1]))
class Leg:
    def __init__(s,im,p,hip,knee,ankle):
        l=take(im,p); y=knee[1]; s.t=take(l,[(0,0),(CW,0),(CW,y+6),(0,y+6)]); s.s=take(l,[(0,y-5),(CW,y-5),(CW,CH),(0,CH)])
        s.hip,s.knee=hip,knee; s.bt,s.bs=ang(hip,knee),ang(knee,ankle)
    def pose(s,th,sh,mv=(0,0)):
        k=rot(s.knee,th-s.bt,s.hip); d=(k[0]-s.knee[0]+mv[0],k[1]-s.knee[1]+mv[1])
        return over(shift(turn(s.s,sh-s.bs,s.knee),*d),shift(turn(s.t,th-s.bt,s.hip),*mv))
def sway(im,t,sides,amp=4,y0=150,y1=345):
    """Ondea pelo y ropa: cuanto más lejos del cuerpo, más. sides: -1 izquierda, 1 derecha."""
    a=np.asarray(im.convert('RGBa')).astype(float); yy,xx=np.mgrid[0:CH,0:CW].astype(float); dy=0
    for s in sides:
        far=np.clip((xx-CX)*s-34,0,80)/80*np.clip((yy-y0)/25,0,1)*np.clip((y1-yy)/25,0,1); dy=dy+amp*far*np.sin(2*np.pi*t-far*2.2)
    return Image.fromarray(np.stack([nd.map_coordinates(a[...,c],(yy-dy,xx),order=1) for c in range(4)],-1).clip(0,255).astype(np.uint8),'RGBa').convert('RGBA')
def breathe(im,i,amp=.011):
    z=1+amp*(1-np.cos(2*np.pi*i/4))/2; return im.convert('RGBa').transform(im.size,Image.AFFINE,(1,0,0,0,1/z,FY-FY/z),Image.BICUBIC).convert('RGBA')
class H:
    def __init__(s,e):
        s.e=e; s.m=m=M[e]; s.c=c=cells(e); L=m['leg']; R=c['right'][0]
        s.leg=Leg(R,L['p'],L['hip'],L['knee'],L['ankle']); s.far=Leg(dark(R),L['p'],L['hip'],L['knee'],L['ankle'])
        s.side=cut(R,L['p'],*m['sidedrop'])
        X=lambda ps:[(m['mirror']-x,y) for x,y in ps]
        s.left=cut(c['left'][0],X(L['p']),*map(X,m['sidedrop']))
        s.idle=solo(c['idle'][0]); s.fbody=cut(s.idle,*m['front']); s.dd=cut(solo(c['dd'][-1],1) if e!='luz' else c['dd'][-1],*m['dd'])
        s.legs=[s.sidelegs(i/N) for i in range(N)]; s.still=s.stand()
    # --- piernas, con la cadera en x=272
    def sidelegs(s,t,A=25,B=38,w=0):
        a=np.sin(2*np.pi*t); c=np.cos(2*np.pi*t); hx=CX-s.leg.hip[0]
        f=s.leg.pose(A*a+3,A*a+3-(B*max(0,c)+6),(hx+3+w,0)); b=s.far.pose(-A*a+3,-A*a+3-(B*max(0,-c)+6),(hx-4-w,0)); return ground(over(b,f))
    def stand(s):
        hx=CX-s.leg.hip[0]; return ground(over(s.far.pose(-9,-12,(hx-5,0)),s.leg.pose(8,5,(hx+4,0))))
    def frontlegs(s,t):
        a=np.sin(2*np.pi*t); y0=s.m['fy0']; ls=[]
        for p,u,g in((s.m['front'][0],max(0,a),s.m.get('flift',1)),(s.m['front'][1],max(0,-a),1)):
            z=g*(1-.24*u); l=take(s.idle,p,[(x,y-16 if y<330 else y) for x,y in p]).convert('RGBa').transform((CW,CH),Image.AFFINE,(1,0,0,0,1/z,y0-y0/z),Image.BICUBIC).convert('RGBA'); ls.append((u,dark(l,1-.18*u)))
        return over(*[l for u,l in sorted(ls,key=lambda v:-v[0])])
    def backlegs(s,t,A=13):
        a=np.sin(2*np.pi*t); B=s.c['back'][0]; ls=[]
        for p,u in zip(s.m['back'],(max(0,a),max(0,-a))):
            l=thin(take(B,p)); y=np.where((np.asarray(l)[...,3]>120).any(1))[0]; top,bot=y.min(),y.max(); cap=l.crop((0,top+6,CW,top+12)).resize((CW,30)); e=Image.new('RGBA',(CW,CH)); e.paste(cap,(0,top-22)); e.alpha_composite(l)
            ls.append(shift(dark(e,1-.12*u),0,FY-1-bot-A*u))
        return over(*ls)
    # --- vistas
    def bob(s,im,t,h=3): return shift(im,0,-h*abs(np.sin(2*np.pi*t)))
    def view(s,v,t,moving=True):
        """Un paso de esa vista en la fase t."""
        m=s.m; st=lambda im:im
        if v=='': 
            legs=shift(s.legs[round(t*N)%N] if moving else s.still,s.leg.hip[0]-CX,0); return shift(over(legs,sway(s.side,t,[-1])),m['sidedx'],0)
        if v=='_izquierda':
            legs=shift(flip(s.legs[round(t*N)%N] if moving else s.still),m['mirror']-s.leg.hip[0]-CX,0); return shift(over(legs,sway(s.left,t,[1])),-m['sidedx']+(CW-m['mirror']),0)
        if v=='_abajo': return shift(over(s.frontlegs(t) if moving else take(s.idle,*m['front']),s.bob(sway(s.fbody,t,[1],3),t)),m['fdx'],0)
        if v=='_abajo_derecha': return over(s.legs[round(t*N)%N] if moving else s.still,s.bob(shift(sway(s.dd,t,[-1],3),m['ddx'],0),t))
        return s.rear(v,t,0,moving)
    def rear(s,v,t,a,moving=True,part='todo'):
        """De espaldas. a = 0 en reposo; 1..4 cuadros del ataque. part: todo, torso o piernas."""
        d=v.endswith('derecha'); legs=s.backlegs(t if moving else 0)
        body,arms,fx=REAR[s.e](s,d,a); body=over(arms,sway(body,t,[-1,1] ,3)); 
        if fx: body=over(fx,body)
        o={'todo':[legs,s.bob(body,t) if moving else body],'torso':[body],'piernas':[legs]}[part]
        o=shift(over(*o),s.m['bdx'],0)
        if d: o=o.convert('RGBa').transform(o.size,Image.AFFINE,(1/.94,-.03,CX-CX/.94+.03*FY,0,1,0),Image.BICUBIC).convert('RGBA')
        return o
def arc(s,g,i,ps,div,deg,to,f=1,z=1):
    """Lleva el trazo dibujado hacia la derecha a otra dirección."""
    im=np.asarray(s.c[g][i]).copy(); k=nd.gaussian_filter(mask(s1(s.e,g,i,ps,div)),7); im[...,3]=(im[...,3]*np.clip(k*2-1,0,1)).astype(np.uint8); l=Image.fromarray(im); l=l.convert('RGBa').transform(l.size,Image.AFFINE,(1/z,0,CX-CX/z,0,1/z,235-235/z),Image.BICUBIC).convert('RGBA'); l=turn(l,deg,(CX,235),to); a=np.asarray(l).copy(); a[...,3]=(a[...,3]*f).astype(np.uint8); return Image.fromarray(a)
def rfuego(s,d,a):
    B=s.c['back'][0]; arm=[(286,230),(297,232),(315,262),(324,280),(345,276),(425,352),(425,372),(330,345),(318,335),(314,318),(308,304),(296,284),(284,252)]
    g=(20 if d else 0) if a==0 else ([0,92,55,35,25] if d else [0,122,88,40,10])[a]
    ps=[(1455,1025),(1540,1100),(1575,1180),(1580,1260),(1545,1310),(1600,1345),(1670,1300),(1660,1150),(1600,1050),(1500,1010)]
    fx=arc(s,'atk',3,ps,1.9167,45 if d else 90,(-4,12) if d else (0,14),[0,.75,1,.6,0][a]) if 0<a<4 else None
    return cut(B,[(x,max(y,244)) for x,y in arm],*s.m['back']),turn(take(B,arm),g,(289,238)),fx
def rhielo(s,d,a):
    B=s.c['back'][0]; R=[(298,240),(318,240),(332,268),(345,286),(385,340),(385,356),(340,322),(326,308),(314,292),(303,282),(300,262)]; L=[(542-x,y) for x,y in R]
    r,l=((42 if d else 0),0) if a==0 else (([0,95,62,48,44] if d else [0,118,72,30,8])[a],[0,40,95,60,12][a])
    ps=[(583,560),(622,600),(620,650),(592,692),(556,704),(560,690),(590,655),(598,622),(592,588)]
    fx=arc(s,'atk',2,ps,1,45 if d else 90,(0,0) if d else (0,10),[0,.9,1,.55,0][a],1.32) if 0<a<4 else None
    return cut(B,*[[(x,max(y,257)) for x,y in p] for p in(R,L)],*s.m['back']),over(turn(take(B,R),r,(305,250)),turn(take(B,L),-l,(237,250))),fx
def rluz(s,d,a):
    sp=[(150,92),(180,98),(214,165),(212,195),(200,214),(238,350),(245,372),(238,384),(226,374),(226,350),(188,217),(165,200),(150,160)]
    w=np.asarray(take(s.idle,sp)).copy(); c=w[...,:3].astype(int); hi,lo=c.max(-1),c.min(-1); yy=np.mgrid[0:CH,0:CW][0]
    w[(yy>212)&(yy<348)&(hi>95)&((hi-lo)>.2*hi)]=0; w=flip(Image.fromarray(w)); up=[0,30,22,8,0][a]; g=-26 if d else (-4 if a else 0); piv=(328,285)
    r=np.radians(16-g); mv=(np.sin(r)*up,-np.cos(r)*up); w=shift(turn(w,g,piv),*mv); fx=None
    if a in(1,2):
        b=take(s.c['atk'][2],s1('luz','atk',2,[(612,596),(692,596),(692,692),(612,692)]))
        tip=rot((379,112),g,piv); tip=(tip[0]+mv[0],tip[1]+mv[1]); src=(CX+(640-533)*1.6,FY+(645-722)*1.6); deg=90-(16-g)
        b=turn(b,deg,src,(round(tip[0]-src[0]),round(tip[1]-src[1]))); w=over(w,b if a==1 else fade(b,.5))
    return cut(s.c['back'][0],*s.m['back']),w,fx
def fade(im,f): a=np.asarray(im).copy(); a[...,3]=(a[...,3]*f).astype(np.uint8); return Image.fromarray(a)
def roscuridad(s,d,a):
    sc=[(138,262),(196,262),(200,294),(221,290),(224,300),(204,312),(204,336),(214,343),(208,360),(138,362)]
    w=shift(flip(take(s.idle,sc)),-1,0); g=(45 if d else 0) if a==0 else ([0,98,70,55,48] if d else [0,116,84,42,10])[a]
    ps=[(394,553),(425,585),(431,620),(424,648),(400,672),(432,692),(452,650),(450,590),(420,553)]
    fx=arc(s,'atk',1,ps,1,45 if d else 90,(-4,14) if d else (0,10),[0,.85,1,.6,0][a]) if 0<a<4 else None
    return cut(s.c['back'][0],*s.m['back']),turn(w,g,(300,250)),fx
REAR=dict(fuego=rfuego,hielo=rhielo,luz=rluz,oscuridad=roscuridad)
def strips(e):
    s=H(e); m=s.m; c=s.c; o={}
    for v in('','_izquierda','_abajo','_arriba','_abajo_derecha','_arriba_derecha'):
        o['caminar'+v]=[s.view(v,i/N) for i in range(N)]; o['quieto'+v]=[breathe(s.view(v,i/4,False),i) for i in range(4)]
    o['quieto_abajo']=[breathe(shift(f,m['fdx'],0),i) for i,f in enumerate(c['idle'])]
    torso=[shift(over(stump(c['atk'][i],[q(i,p) for p in m['atk'][i][1]],m['atk'][i][0]),cut(c['atk'][i],*[q(i,p) for p in m['atk'][i][1]])),CX-m['atk'][i][0],0) for i in m['orden']]
    o['atacar']=[c['atk'][i] for i in m['orden']]; o['atacar_caminando']=torso
    for v in('_arriba','_arriba_derecha'):
        A=[1,2,3,4,0] if len(m['orden'])==5 else [1,2,4,1,2,4] if m.get('orden')[2]!=3 else [1,1,2,3,4,0]
        o['atacar'+v]=[s.rear(v,0,a,False) for a in A]; o['atacar_caminando'+v]=[s.rear(v,0,a,False,'torso') for a in A]
    o['piernas']=[big(s.sidelegs(i/N,w=5)) for i in range(N)]; o['piernas_abajo']=[shift(s.frontlegs(i/N),m['fdx'],0) for i in range(N)]; o['piernas_arriba']=[s.rear('_arriba',i/N,0,True,'piernas') for i in range(N)]
    o['dash']={'fuego':c['dash'],'hielo':c['dash'],'luz':c['dash'][2:],'oscuridad':c['dash'][1:]}[e]; o['dash_arriba']=[shift(s.rear('_arriba',i/4+.125,0),0,-4) for i in range(4)]
    h=c['hit']; k=c['ko']; o['herido']=h[:2]; o['herido_grave']=h[:3] if e!='luz' else h; o['morir']=[h[min(2,len(h)-1)]]+k; o['habilidad']=[c['atk'][i] for i in m['habil']]
    return s,o
def save(e,o):
    d=f'{P}/assets/personajes/{e}' if '--guardar' in sys.argv else f'h/{e}'; os.makedirs(d,exist_ok=True)
    for n,l in o.items():
        st=Image.new('RGBA',(272*len(l),192))
        for i,im in enumerate(l): st.paste(im.convert('RGBa').resize((272,192),Image.LANCZOS).convert('RGBA'),(272*i,0))
        st.save(f'{d}/{n}.webp',quality=92,method=4,exact=False)
if __name__=='__main__':
    for e in sys.argv[2].split(','):
        s,o=strips(e); save(e,o)
        sheet([o[k] for k in('caminar','caminar_izquierda','caminar_abajo','caminar_arriba','caminar_abajo_derecha','caminar_arriba_derecha')],f'h/{e}_A.png',box=(100,20,444,384),k=.7)
        n=len(o['atacar']); mix=[[over(o[l][(2*i+1)%8],o[t][i]) for i in range(n)] for l,t in(('piernas','atacar_caminando'),('piernas_abajo','atacar_caminando'),('piernas_arriba','atacar_caminando_arriba'),('piernas_arriba','atacar_caminando_arriba_derecha'))]
        sheet([o['atacar']]+mix+[o['quieto']+o['quieto_arriba_derecha'][:2]],f'h/{e}_B.png',k=.6)

        grid([over(o['piernas'][(2*i+1)%8],o['atacar_caminando'][i]) for i in range(n)]+[over(o['piernas_abajo'][2],o['atacar_caminando'][2]),o['caminar_abajo'][2],o['atacar_arriba'][1]],f'h/{e}_Z.png',box=(130,180,414,384),z=3,cols=3)
