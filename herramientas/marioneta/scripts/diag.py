exec(open('scripts/rig4.py',encoding='utf8').read())
_e=Image.open(sys.argv[1]+'/assets/personajes/rayo/prueba_especial.png').convert('RGBA'); _k=.372
def special():
    s=_e.resize((round(702*_k),round(1016*_k)),Image.LANCZOS); o=Image.new('RGBA',(CW,CH)); o.paste(s,(CX-round(275*_k),TOP-round(64*_k))); a=np.asarray(o).copy()
    # las pistolas, con el tono violeta de las demás hojas
    g=np.asarray(mask([(312,146),(436,140),(436,178),(384,190),(368,182),(330,188),(318,176)]))/255.; hsv=a[...,:3].astype(float); blue=(hsv[...,2]>hsv[...,0]+6)
    for c,m in((0,1.06),(1,.96),(2,1.3)): a[...,c]=np.clip(hsv[...,c]*(1+(m-1)*g*blue),0,255)
    GP=[(318,160),(326,155),(342,154),(356,143),(440,138),(440,200),(384,206),(330,212),(317,206),(322,186),(314,170)]
    return np.asarray(over(drop(a,GP),turn(take(a,GP),TILT,GH))).copy()
TILT,GH=-20,(318,188)
# fogonazo de la vista de perfil, con su origen en la boca del cañón
_f=cell(5,2); FL=take(_f,[(CX+145,TOP+90),(CX+230,TOP+90),(CX+230,TOP+230),(CX+145,TOP+230)])
_b=np.argwhere((_f[...,3]>200)&(_f[...,:3].min(-1)>225)&(np.arange(CW)>CX+146)); FY=float(_b[:,0].mean()); FO=(CX+146,FY)
def flash(p,deg=0,z=1.):
    f=turn(FL,deg,FO,(0,0)); 
    return f.convert('RGBa').transform((CW,CH),Image.AFFINE,(1/z,0,FO[0]-p[0]/z,0,1/z,FO[1]-p[1]/z),Image.BICUBIC).convert('RGBA')
LT=[(279,246),(294,244),(293,262),(284,270),(275,290),(250,288),(251,276),(266,260)]; LS=[(246,284),(258,277),(271,284),(269,304),(258,318),(256,342),(226,342),(232,306)]
RT=[(294,244),(319,246),(328,262),(333,274),(322,292),(311,288),(296,264)]; RS=[(320,280),(331,271),(341,277),(341,296),(353,318),(353,332),(317,332),(319,298),(312,286)]
def rear_coat():
    o=Image.new('RGBA',(CW*2,CH*2)); d=ImageDraw.Draw(o); p=[(262,248),(326,248),(330,290),(300,293),(290,268),(280,296),(256,292)]; d.polygon([(x*2,y*2) for x,y in p],fill=(104,34,50,255),outline=(22,16,22,255),width=4); return o.resize((CW,CH),Image.LANCZOS)
def down(a):
    hem=[(262,236),(272,246),(287,259),(297,249),(306,257),(320,246),(326,236)]
    body=over(drop(a,LT,LS,RT,RS,[(262,275),(280,262),(300,262),(318,292),(318,300),(262,300)]),take(a,hem)); b=Leg(a,LT,LS,(286,250),(261,287),-20); f=Leg(a,RT,RS,(306,248),(328,284),14); out=[]
    for i in range(N):
        t=i/N; s=np.sin(2*np.pi*t); c=np.cos(2*np.pi*t)
        fp=f.pose(20*s+3,-(30*max(0,c)+3),(-5,0)); bp=b.pose(-20*s-3,-(30*max(0,-c)+3),(4,0))
        out.append(sway(over(rear_coat(),bp,disc((296,252),13),fp,body),t,-1))
    return out
def reload_down(a):
    r=cell(5,3); low=drop(a,[(190,0),(450,0),(450,232),(322,232),(322,226),(240,226),(240,150),(190,150)])
    low=drop(low,[(180,150),(262,150),(262,226),(245,226),(200,260),(180,260)])
    torso=drop(r,[(100,0),(460,0),(460,146),(400,146),(344,146),(336,160),(300,172),(240,156),(100,150)],[(100,236),(300,236),(330,252),(460,275),(460,360),(100,360)])
    head=take(a,[(150,0),(420,0),(420,142),(346,142),(343,152),(328,160),(300,173),(270,171),(250,165),(225,150),(150,150)])
    scarf=take(a,[(180,176),(240,176),(250,196),(225,226),(214,262),(180,262)])
    return over(low,scarf,torso,head)
_c=cell(5,1); ARM=take(_c,[(322,176),(346,176),(344,156),(440,150),(440,204),(364,206),(364,224),(334,222),(318,206)])
SCARF=flip(img(take(cell(3,1),[(302,181),(320,179),(334,198),(370,201),(406,220),(383,248),(350,223),(312,205)])))
SH=(322,196); MUZ=(434,170)
def up(raised=False):
    a=cell(4,1)
    rm=[[(180,130),(214,140),(229,168),(222,178),(214,186),(224,200),(247,196),(247,216),(180,220)],[(400,120),(346,138),(333,166),(322,172),(318,196),(318,214),(400,220)],[(214,124),(224,128),(236,150),(228,156),(214,146)]]
    old=[(150,206),(200,196),(247,176),(262,184),(262,206),(210,250),(150,262)]
    b=drop(a,*rm,[(150,196),(247,196),(247,262),(150,262)]) if False else drop(a,*rm)
    b=drop(b,[(150,200),(246,200),(246,214),(212,262),(150,262)]); pad=take(a,[(222,172),(246,166),(250,190),(226,200)])
    pad=np.asarray(over(SCARF,pad))
    deg=66 if raised else 32
    g1=turn(ARM,deg,SH,(-8,-2)); g2=turn(ARM,deg+3,SH,(-24,-14)) if not raised else Image.new('RGBA',(CW,CH))
    near=take(a,[(316,166),(336,168),(338,196),(318,198)])
    return b,pad,g1,g2,near,deg
def up_frames(n=N,raised=False,shoot=False,still=False):
    b,pad,g1,g2,near,deg=up(raised); base=np.asarray(over(b,pad)); L=[(240,288),(255,286),(276,288),(276,345),(240,345)]; R=[(284,288),(300,286),(318,288),(318,345),(284,345)]; body=drop(base,L,R); out=[]
    for i in range(1 if still else n):
        t=i/n; s=0 if still else np.sin(2*np.pi*t); c=0 if still else np.cos(2*np.pi*t); ls=[]
        for p,q,x in((L,max(0,c),s),(R,max(0,-c),-s)):
            l=img(take(base,p)); u=l.crop((0,296,CW,304)).resize((CW,24)); e=Image.new('RGBA',(CW,CH)); e.paste(u,(0,272)); e.alpha_composite(l); ls.append(turn(e,0,(0,0),(round(7*x),-round(11*q)-round(2*x))))
        m=rot(MUZ,deg,SH); f=[flash((m[0]-8,m[1]-2),deg,.9),flash((m[0]-24,m[1]-14),deg,.8)] if shoot else []
        o=over(*f,g2,g1,img(near),*ls,body); out.append(sway(o,t,-1) if not still else o)
    return out
def reload_up():
    a=cell(3,3); b=drop(a,[(180,110),(214,126),(229,168),(222,178),(214,186),(224,200),(247,196),(247,218),(180,226)],[(214,124),(224,128),(236,150),(228,156),(214,146)])
    return over(b,SCARF,take(a,[(222,172),(246,166),(250,190),(226,200)]))
from scipy.ndimage import label
def clean(im):
    a=np.asarray(im).copy(); lb,n=label(a[...,3]>12,np.ones((3,3))); c=np.bincount(lb.ravel())
    for j in range(1,n+1):
        if c[j]<260:
            m=lb==j; v=a[m]; lum=(v[:,:3].mean(1)*v[:,3]).sum()/max(1,v[:,3].sum())
            if c[j]<14 or lum<120: a[m]=0
    return img(a)
def grid(ims,name,box,z):
    w,h=(box[2]-box[0])*z,(box[3]-box[1])*z; o=Image.new('RGB',(w*len(ims),h),(60,110,70)); d=ImageDraw.Draw(o)
    for i,a in enumerate(ims):
        p=img(a).crop(box).resize((w,h),Image.LANCZOS); o.paste(p.convert('RGB'),(i*w,0),p.getchannel('A').point(lambda v:int(v*.88)))
        for x in range(box[0]//20*20+20,box[2],20): d.line((i*w+(x-box[0])*z,0,i*w+(x-box[0])*z,h),fill=(150,190,160)); d.text((i*w+(x-box[0])*z+1,0),str(x),fill='white')
        for y in range(box[1]//20*20+20,box[3],20): d.line((i*w,(y-box[1])*z,(i+1)*w,(y-box[1])*z),fill=(150,190,160)); d.text((i*w+1,(y-box[1])*z),str(y),fill='yellow')
    o.save(name)
if __name__=='__main__':
    Z=192
    def strip(name,cells,k,base,W):
        out=Image.new('RGBA',(W*len(cells),Z))
        for i,o in enumerate(cells):
            o=clean(o if isinstance(o,Image.Image) else img(o)); m=np.asarray(o)[...,3]>60; bot=np.where(m.any(1))[0].max(); x=CX-W/k/2; y=bot-base/k
            g=o.convert('RGBa').transform((W*4,Z*4),Image.AFFINE,(1/k/4,0,x,0,1/k/4,y),Image.BICUBIC).resize((W,Z),Image.LANCZOS).convert('RGBA')
            q=np.asarray(g)[...,3]>40; c=np.where(q.any(0))[0]
            if c.min()==0 or c.max()==W-1 or q[0].any(): print('TOCA BORDE',name,i)
            out.paste(g,(i*W,0))
        out.save(f'at3/{name}.webp',quality=92,method=5); return out
    same=lambda p:p; K=.522; rows=[]
    if len(sys.argv)<3:
        rows.append(strip('atacar_caminando',side(noflash(cell(5,2),1),same,1)+side(cell(5,2),same,1),K,178,240))
        rows.append(strip('atacar_caminando_izquierda',side(noflash(cell(7,2),-1),mx,-1)+side(cell(7,2),mx,-1),K,178,240))
        rows.append(strip('atacar_caminando_abajo',front(cell(1,1))+front(cell(1,2)),.507,168,240))
        rows.append(strip('atacar_caminando_arriba',rear(cell(4,1))+rear(cell(3,2)),.527,178,240))
    a=special(); fl=lambda i:over(flash(rot((430,152),TILT,GH),TILT,.9),flash(rot((383,170),TILT,GH),TILT,.8),i)
    grid([a,np.asarray(reload_down(a)),np.asarray(fl(img(a)))],'v_g3.png',(170,100,470,350),2)
    D=down(a); U=up_frames(); US=up_frames(shoot=True)
    sets={'abajo':(img(a),D,D+[fl(i) for i in D],[fl(img(a)),img(a)],reload_down(a)),
          'arriba':(up_frames(still=True)[0],U,U+US,[up_frames(still=True,shoot=True)[0],up_frames(still=True)[0]],reload_up())}
    for v,(idle,walk,strafe,shot,rel) in sets.items():
        if len(sys.argv)>2 and v!=sys.argv[2]: continue
        for h,g in(('derecha',same),('izquierda',flip)):
            n=f'_{v}_{h}'; ks=(K,178) if v=='arriba' else (.503,176)
            q=[strip('quieto'+n,[g(idle)],*ks,Z),strip('atacar'+n,[g(i) for i in shot],*ks,240),strip('recargar'+n,[g(rel)],*ks,Z)]; strip('caminar'+n,[g(i) for i in walk],*ks,Z); rows.append(strip('atacar_caminando'+n,[g(i) for i in strafe],*ks,240)); rows.append(q)
    o=Image.new('RGB',(240*16,Z*len(rows)),(60,110,70))
    for r_,im in enumerate(rows):
        x=0
        for p in (im if isinstance(im,list) else [im]): o.paste(p.convert('RGB'),(x,r_*Z),p.getchannel('A')); x+=p.width
    o.resize((1920,Z*len(rows)//2),Image.LANCZOS).save('v_all.png')
