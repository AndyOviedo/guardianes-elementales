"""Tiras de Agua, Viento, Tierra y Tiempo. python -I gen4.py PROYECTO personaje [--guardar]   (desde la carpeta que tiene scripts/, h/ y pylib/)"""
import sys; sys.path[:0]=['pylib','scripts']
_a=sys.argv; sys.argv=[_a[0],_a[1],'']; exec(open('scripts/gen.py',encoding='utf8').read().split("if __name__=='__main__'")[0]); sys.argv=_a
exec(open('scripts/src4.py',encoding='utf8').read().split("if __name__=='__main__'")[0])
mv=lambda p,dx:[(x+dx,y) for x,y in p]
# leg/hip/knee/ankle: pierna adelantada de R[0]; back: la trasera. fl/fr: piernas de apoyo de frente (F[1], F[0]); bl/br: de espaldas (B[1], B[0]); fcut/bcut: lo que se quita al cuerpo.
# dd: (celda, índice, cortes, desplazamiento). atk: por vista, (eje de la cadera, cortes) de cada cuadro.
T={
'agua':dict(leg=[(280,312),(289,298),(300,290),(313,300),(316,312),(322,318),(322,340),(330,360),(346,363),(345,373),(318,380),(309,375),(309,362),(297,338),(289,326)],hip=(299,298),knee=(308,328),ankle=(316,362),
  back=[(230,341),(240,346),(254,351),(252,364),(258,380),(224,380),(222,350)],
  fl=[(244,290),(271,288),(273,300),(273,330),(272,380),(247,380),(246,340),(242,320),(236,314)],fr=[(273,288),(297,290),(311,316),(303,323),(301,345),(301,380),(274,380),(276,345),(275,330)],fy0=290,
  fcut=[(252,291),(262,299),(272,288),(276,288),(286,299),(295,291),(314,318),(312,323),(303,326),(301,382),(222,382),(246,340),(235,318)],
  bl=[(240,326),(266,331),(266,381),(241,381)],br=[(270,333),(297,327),(295,381),(268,381)],bcut=[(234,327),(258,332),(268,302),(276,332),(298,327),(299,383),(230,383)],
  dd=('espR',2,[[(240,312),(262,306),(272,300),(300,303),(306,318),(306,370),(262,381),(234,381),(236,335)]],2),
  atk=dict(R=[(279,[[(243,293),(262,298),(270,290),(280,291),(288,290),(296,299),(306,291),(318,300),(338,330),(345,374),(205,381),(205,346),(212,334)]]),(284,[mv([(243,293),(262,298),(270,290),(280,291),(288,290),(296,299),(306,291),(318,300),(338,330),(345,374),(205,381),(205,346),(212,334)],5)])],
   F=[(250,[[(222,295),(232,292),(240,301),(250,290),(260,300),(270,291),(284,295),(300,318),(318,346),(318,380),(190,380),(190,347)]]),(248,[[(210,298),(222,292),(232,301),(245,291),(258,300),(268,292),(275,310),(270,335),(290,340),(322,345),(322,381),(182,381),(182,345)]]),(257,[[(222,296),(240,292),(248,301),(258,291),(270,301),(280,292),(290,300),(300,318),(302,330),(325,345),(325,381),(180,381),(183,346)]])],
   B=[(267+d,[mv([(210,331),(240,339),(257,345),(267,317),(277,345),(300,341),(332,333),(334,381),(210,381)],d)]) for d in(0,-4,-7)])),
'viento':dict(leg=[(280,332),(284,316),(295,291),(304,300),(310,316),(320,322),(320,332),(319,340),(324,360),(343,362),(346,369),(330,378),(312,381),(307,374),(306,356),(297,344),(290,336)],hip=(302,296),knee=(308,334),ankle=(316,362),
  back=[(233,339),(243,344),(256,350),(250,362),(255,381),(221,381),(221,352)],
  fl=[(229,304),(246,298),(263,318),(262,330),(260,381),(236,381),(238,345),(230,328)],fr=[(268,318),(284,298),(302,300),(308,314),(301,330),(298,345),(296,381),(271,381),(274,345),(271,328)],fy0=300,
  fcut=[(234,303),(251,303),(254,315),(267,323),(281,315),(284,303),(302,303),(309,317),(302,331),(299,382),(238,382),(242,345),(233,330),(230,316)],
  bl=[(245,329),(272,330),(273,381),(246,381)],br=[(281,330),(309,326),(307,382),(281,382)],bcut=[(238,327),(266,332),(277,301),(287,332),(312,327),(312,384),(236,384)],
  dd=('espR',0,[[(278,297),(284,323),(294,334),(303,323),(306,303),(318,310),(322,323),(312,340),(304,381),(256,383),(257,346),(262,333)]],-10),
  atk=dict(R=[(270+d,[mv([(254,297),(256,318),(270,338),(284,320),(288,299),(304,299),(318,318),(319,336),(331,378),(195,381),(195,347),(208,329),(238,312)],d)]) for d in(0,8)],
   F=[(272,[[(250,298),(257,322),(272,341),(288,322),(292,297),(306,312),(332,351),(330,381),(214,381),(214,352),(236,318)]]),(274,[[(213,347),(222,333),(258,328),(248,342),(240,381),(208,381)],[(298,328),(322,331),(326,345),(336,379),(298,379),(300,342)]]),(290,[[(222,347),(234,335),(268,330),(258,345),(248,383),(216,383)],[(306,331),(330,331),(334,345),(346,379),(306,379),(310,345)]])],
   B=[(271+d,[mv([(212,333),(245,340),(259,346),(271,317),(283,346),(310,340),(330,333),(328,383),(212,383)],d)]) for d in(0,-4,0)])),
'tierra':dict(leg=[(281,334),(286,322),(292,314),(301,302),(310,310),(314,330),(314,345),(319,356),(337,361),(337,369),(318,376),(300,380),(295,373),(296,358),(286,342)],hip=(298,308),knee=(304,334),ankle=(307,364),
  back=[(231,319),(250,319),(262,311),(275,300),(281,303),(277,322),(264,342),(248,352),(238,358),(243,380),(204,380),(204,350),(220,330)],
  fl=[(236,316),(238,298),(255,296),(261,318),(269,330),(268,350),(268,381),(239,381),(240,350),(235,335)],fr=[(280,312),(284,296),(302,298),(306,318),(309,331),(304,350),(304,381),(274,381),(278,350),(275,330)],fy0=298,
  fcut=[(236,302),(254,301),(258,320),(267,333),(271,333),(279,317),(284,301),(302,301),(307,318),(309,332),(305,382),(238,382),(235,345),(230,331),(231,316)],
  bl=[(238,325),(242,312),(258,312),(263,324),(270,331),(268,380),(240,380),(239,345)],br=[(271,331),(284,311),(296,311),(307,322),(303,350),(302,380),(273,380)],bcut=[(236,318),(244,313),(254,312),(262,319),(272,331),(284,313),(294,312),(303,319),(310,331),(306,385),(230,385),(230,330)],
  dd=('espR',3,[[(236,322),(250,307),(266,307),(272,331),(280,319),(286,307),(302,307),(313,322),(311,350),(324,374),(262,381),(223,381),(230,350)]],-2),
  atk=dict(R=[(250+d,[mv([(196,307),(215,304),(226,299),(231,318),(227,341),(200,346),(193,380),(156,381),(159,350),(176,322)],d),mv([(260,294),(280,293),(300,302),(305,325),(303,345),(316,374),(270,376),(271,345),(264,330),(259,310)],d)]) for d in(0,7,24)],
   F=[(270+d,[mv([(218,304),(240,297),(256,297),(259,318),(249,335),(245,380),(200,380),(203,350),(214,330),(213,312)],d),mv([(288,297),(300,301),(312,304),(323,318),(342,334),(362,382),(316,382),(314,350),(297,330),(290,316)],d)]) for d in(0,6)]+[(258,[mv([(196,307),(215,304),(226,299),(231,318),(227,341),(200,346),(193,380),(156,381),(159,350),(176,322)],9),mv([(260,294),(280,293),(300,302),(305,325),(303,345),(316,374),(270,376),(271,345),(264,330),(259,310)],8)])],
   B=[(281,[[(218,319),(240,323),(262,333),(286,347),(302,331),(322,321),(340,323),(352,380),(206,380),(212,345)]]),(278,[[(230,331),(262,337),(290,331),(306,300),(330,312),(340,330),(332,385),(222,385)]]),(278,[])])),
'tiempo':dict(leg=[(280,306),(280,292),(300,288),(306,293),(311,302),(319,320),(324,336),(328,350),(337,353),(349,360),(348,367),(318,380),(310,378),(308,360),(299,345),(289,330)],hip=(292,290),knee=(309,328),ankle=(319,360),
  back=[(236,316),(250,312),(262,306),(276,303),(283,309),(270,330),(255,347),(249,360),(252,380),(212,380),(212,350),(229,326)],
  fl=[(238,284),(267,284),(271,320),(272,381),(248,381),(245,330),(240,310)],fr=[(267,284),(301,284),(299,320),(295,340),(292,381),(262,381),(267,340)],fy0=300,
  fcut=[(238,304),(263,304),(267,302),(292,302),(301,311),(298,340),(293,382),(242,382),(239,330)],
  bl=[(240,285),(269,285),(271,330),(272,381),(245,381),(244,330)],br=[(273,285),(306,285),(301,330),(299,382),(272,382)],bcut=[(243,303),(307,303),(303,330),(300,384),(243,384),(239,330)],
  dd=None,
  atk=dict(R=[(262+d,[mv([(212,305),(236,301),(257,311),(241,336),(224,354),(208,382),(178,382),(184,345),(199,330)],d),mv([(261,306),(280,299),(307,304),(320,322),(316,345),(327,376),(286,374),(287,340),(269,318)],d)]) for d in(0,0,-6)],
   F=[(284,[[(242,301),(262,297),(289,309),(271,331),(263,345),(265,378),(228,378),(237,345),(237,318)],[(293,307),(316,303),(338,316),(352,334),(374,383),(334,384),(323,345),(305,325)]]),(270,[[(226,305),(246,301),(271,313),(251,339),(238,382),(202,382),(211,345),(221,320)],[(273,313),(296,301),(313,306),(320,325),(328,345),(340,382),(302,382),(291,345)]]),
     (266,[mv([(212,305),(236,301),(257,311),(241,336),(224,354),(208,382),(178,382),(184,345),(199,330)],7),mv([(261,306),(280,299),(307,304),(320,322),(316,345),(327,376),(286,374),(287,340),(269,318)],4)])],
   B=[(262+d,[mv([(220,306),(240,301),(259,312),(245,346),(238,378),(204,378),(213,345)],d),mv([(263,313),(284,305),(307,301),(320,325),(324,345),(337,378),(300,378),(291,350)],d)]) for d in(0,6,3)])),
}
class H4(H):
    def __init__(s,e):
        s.e=e; s.t=m=T[e]; s.c=c=cells4(e); R=solo(c['R'][0]); s.leg=Leg(R,m['leg'],m['hip'],m['knee'],m['ankle']); s.far=Leg(dark(R),m['leg'],m['hip'],m['knee'],m['ankle'])
        s.side=cut(R,m['leg'],m['back']); s.hx=(m['hip'][0]-26)
        # La vista izquierda se alinea con el espejo de la derecha para usar las mismas medidas.
        L=flip(solo(c['L'][0])); a=np.asarray(R)[...,3]>99; dx=max(range(-14,15),key=lambda d:(np.roll(np.asarray(L)[...,3]>99,d,1)&a).sum()); L=shift(L,dx,0)
        s.left=flip(cut(L,m['leg'],m['back'])); s.ldx=dx
        s.F=solo(c['F'][0]); s.F1=solo(c['F'][1]); s.B=solo(c['B'][0]); s.B1=solo(c['B'][1]); s.fbody=cut(s.F,m['fcut']); s.bbody=cut(s.B,m['bcut'])
        s.legs=[s.sidelegs(i/N) for i in range(N)]; s.still=s.stand(); s.wave=[-1] if e in('agua','viento') else []
        if m['dd']: g,i,p,dx=m['dd']; s.dd=shift(cut(solo(c[g][i],1 if e!='viento' else 3),*p),dx,0)
    def frontlegs(s,t): return s.pair(t,((s.F1,s.t['fl']),(s.F,s.t['fr'])),s.t['fy0'],.24)
    def backlegs(s,t): return s.pair(t,((s.B1,s.t['bl']),(s.B,s.t['br'])),s.t['fy0'],.22)
    def pair(s,t,ls,y0,up):
        """Cada pierna se encoge al levantarse y vuelve al suelo."""
        a=np.sin(2*np.pi*t); o=[]
        for (im,p),u in zip(ls,(max(0,a),max(0,-a))):
            l=take(im,p); y=np.where((np.asarray(l)[...,3]>120).any(1))[0]; top,bot=y.min(),y.max()+1
            if top>y0+8:  # de espaldas el muslo lo tapa la ropa: se prolonga
                cap=l.crop((0,top+6,CW,top+12)).resize((CW,30)); q=Image.new('RGBA',(CW,CH)); q.paste(cap,(0,top-22)); q.alpha_composite(l); l=q
            z=(FY-y0)/(bot-y0)*(1-up*u); o.append((u,dark(l,1-.2*u).convert('RGBa').transform((CW,CH),Image.AFFINE,(1,0,0,0,1/z,y0-y0/z),Image.BICUBIC).convert('RGBA')))
        return over(*[l for u,l in sorted(o,key=lambda v:-v[0])])
    def view(s,v,t,moving=True,part='todo'):
        k=round(t*N)%N; m=s.t
        if v=='': return over(shift(s.legs[k] if moving else s.still,s.hx-CX,0),sway(s.side,t,s.wave))
        if v=='_izquierda': return shift(over(shift(flip(s.legs[k] if moving else s.still),CX-s.hx,0),sway(s.left,t,[-w for w in s.wave])),0,0)
        if v=='_abajo': b=sway(s.fbody,t,[1] if s.wave else [],3); return over(s.frontlegs(t if moving else 0),s.bob(b,t) if moving else b)
        if v=='_arriba': b=sway(s.bbody,t,s.wave,3); return over(s.backlegs(t if moving else 0),s.bob(b,t) if moving else b)
        if v=='_abajo_derecha' and m['dd']: b=sway(s.dd,t,s.wave,3); return over(s.legs[k] if moving else s.still,s.bob(b,t) if moving else b)
        return skew(s.view('_abajo' if 'abajo' in v else '_arriba',t,moving))
def skew(o): c=o.width/2; return o.convert('RGBa').transform(o.size,Image.AFFINE,(1/.93,-.03,c-c/.93+.03*FY,0,1,0),Image.BICUBIC).convert('RGBA')
def lean(o,d=.05): return o.convert('RGBa').transform(o.size,Image.AFFINE,(1,d,-d*FY,0,1,0),Image.BICUBIC).convert('RGBA')
def strips4(e):
    s=H4(e); c=s.c; m=s.t; o={}
    for v in('','_izquierda','_abajo','_arriba','_abajo_derecha','_arriba_derecha'): o['caminar'+v]=[s.view(v,i/N) for i in range(N)]
    for v,g in(('','iR'),('_izquierda','iL'),('_abajo','idle'),('_arriba','iB')): o['quieto'+v]=[breathe(solo(c[g][0],2 if e=='agua' else 1),i) for i in range(4)]
    o['quieto_arriba_derecha']=[skew(f) for f in o['quieto_arriba']]; o['quieto_abajo_derecha']=[breathe(shift(c[m['dd'][0]][m['dd'][1]],m['dd'][3],0),i) for i in range(4)] if m['dd'] else [skew(f) for f in o['quieto_abajo']]
    A,F,B=c['atkR'],c['atkF'],c['atkB']; mid=lambda im,h:shift(im,CX-h,0); W2=(WIDE-CW)//2
    stand=lambda L,k:[mid(L[i],m['atk'][k][i][0]) for i in ((1,1,1) if e=='agua' and k=='R' else (1,1,0) if len(L)<3 else (1,2,0))]
    def torso(L,k):
        n=[1,1,1] if e=='agua' and k=='R' else [1,0,0] if len(L)<3 or (e=='tierra' and k!='F') else [1,2,0]; r=[]
        for j,i in enumerate(n): h,p=m['atk'][k][i]; r.append(mid(cut(L[i],*[mv(q,W2) for q in p]),h))
        return r
    for k,L,v in(('R',A,''),('F',F,'_abajo'),('B',B,'_arriba')): o['atacar'+v]=stand(L,k); o['atacar_caminando'+v]=torso(L,k)
    for v in('atacar','atacar_caminando'):
        if e=='agua': o[v][1],o[v][2]=shift(o[v][1],-14,0),shift(o[v][2],-26,0)
        elif len(A)<3: o[v][1]=lean(o[v][1],-.03)
        o[v+'_abajo_derecha']=o[v]; o[v+'_arriba_derecha']=[skew(f) for f in o[v+'_arriba']]
    o['piernas']=[big(s.sidelegs(i/N,w=5)) for i in range(N)]; o['piernas_abajo']=[s.frontlegs(i/N) for i in range(N)]; o['piernas_arriba']=[s.backlegs(i/N) for i in range(N)]
    for v,g in(('','dashR'),('_abajo','dash'),('_arriba','dashB'),('_izquierda','dashL')):
        if g in c: o['dash'+v]=c[g]
    for v,g in(('','hitR'),('_izquierda','hitL'),('_abajo','hit'),('_arriba','hitB')): o['herido'+v]=c[g]; o['herido_grave'+v]=[c[g][1],c[g][0],c[g][1],c[g][0]]
    o['morir']=[c['hit'][1]]+c['ko']; o['habilidad']=c['hab']
    for v,g in(('','espR'),('_izquierda','espL'),('_abajo','esp'),('_arriba','espB')): o['recargar'+v]=c[g]
    if e=='tiempo':
        o['aparecer']=c['rift_out'][:5]+[c['rift_out'][6]]; o['entrar']=c['rift_in']; o['invocar']=c['chasquido'][:4]+c['arcoiris'][1:5]
        o['gesto_galleta']=c['galleta']; o['gesto_reloj']=c['reloj']; o['gesto_capucha']=c['poner'][:4]+c['capucha'][:5]+[c['capucha'][6]]
    return s,o
def save(e,o):
    d=f'{P}/assets/personajes/{e}' if '--guardar' in sys.argv else f'h/{e}'; os.makedirs(d,exist_ok=True)
    for n,l in o.items():
        w=l[0].width//2; st=Image.new('RGBA',(w*len(l),192))
        for i,im in enumerate(l):
            q=np.asarray(im.convert('RGBa').resize((w,192),Image.LANCZOS)).astype(float); x=np.arange(w); q*=np.clip(np.minimum(x,w-1-x)/9,0,1)[None,:,None]
            st.paste(Image.fromarray(q.round().astype(np.uint8),'RGBa').convert('RGBA'),(w*i,0))
        st.save(f'{d}/{n}.webp',quality=90,method=4,exact=False)
def wide(im): o=Image.new('RGBA',(WIDE,CH)); o.paste(im,((WIDE-im.width)//2,0)); return o
if __name__=='__main__':
    e=sys.argv[2]; s,o=strips4(e); save(e,o)
    sheet([o['caminar'+v] for v in('','_izquierda','_abajo','_arriba','_abajo_derecha','_arriba_derecha')],f'h/{e}_A.png',box=(120,20,424,384),k=.6)
    mix=[[over(wide(o[l][(3*i+1)%8]),o[t][i]) for i in range(3)] for l,t in(('piernas','atacar_caminando'),('piernas_abajo','atacar_caminando_abajo'),('piernas_arriba','atacar_caminando_arriba'))]
    sheet([mix[0]+o['atacar'][:2],mix[1]+o['atacar_abajo'][:2],mix[2]+o['atacar_arriba'][:2]],f'h/{e}_B.png',box=(100,20,720,384),k=.45)
