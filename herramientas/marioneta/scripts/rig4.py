exec(open('scripts/rig.py',encoding='utf8').read())
def noflash(o,d):
    o=o.copy(); e=CX+146 if d>0 else CX-148
    if d>0: o[:,e:]=0
    else: o[:,:e+1]=0
    s=o[TOP+135:TOP+185,slice(e-4,e) if d>0 else slice(e+1,e+5)]; s[s[...,3]>150]=(24,20,40,255); return o
mx=lambda ps:[(2*CX-x,y) for x,y in ps]
def side(a,m,sg):
    """m: coloca los puntos (se dibujaron para la derecha); sg: sentido de la marcha."""
    P=lambda ps:m(ps)
    legs=P([(282,246),(270,258),(238,292),(226,312),(226,345),(352,345),(352,300),(330,262),(325,244)])
    trim=P([(262,236),(272,250),(287,264),(302,247),(314,250),(323,262),(330,236)])
    body=over(drop(a,legs),take(a,trim))
    back=Leg(a,P([(279,248),(292,244),(292,268),(276,292),(243,290),(251,281),(264,270)]),P([(238,284),(254,282),(262,284),(284,288),(280,302),(266,345),(228,345),(232,306)]),P([(276,250)])[0],P([(259,287)])[0],-14*sg)
    fore=Leg(a,P([(290,240),(328,240),(330,274),(322,292),(302,290),(291,268)]),P([(320,264),(336,270),(338,288),(334,300),(352,312),(352,340),(306,340),(306,316),(300,288),(312,284)]),P([(304,250)])[0],P([(317,284)])[0],16*sg)
    out=[]
    for i in range(N):
        t=i/N; s=np.sin(2*np.pi*t); c=np.cos(2*np.pi*t)
        f=fore.pose(sg*(24*s),-sg*(34*max(0,c)+4),(-6*sg,0)); b=back.pose(sg*(-24*s),-sg*(34*max(0,-c)+4),(6*sg,0))
        out.append(sway(over(b,disc(P([(290,252)])[0],15),f,body),t,-sg))
    return out
def front(a):
    L=[(256,256),(280,264),(280,345),(222,345),(231,300),(239,280)]; R=mx(L); body=drop(a,L,R); out=[]
    for i in range(N):
        t=i/N; s=np.sin(2*np.pi*t); ls=[]
        for p,q in((L,max(0,s)),(R,max(0,-s))):
            z=1-.21*q; y0=258; l=img(take(a,p)).convert('RGBa').transform((CW,CH),Image.AFFINE,(1,0,0,0,1/z,y0-y0/z),Image.BICUBIC).convert('RGBA'); ls.append((q,l))
        out.append(sway(over(*[l for q,l in sorted(ls,key=lambda v:v[0],reverse=True)],body),t,1))
    return out
def rear(a):
    L=[(240,288),(255,286),(276,288),(276,345),(240,345)]; R=[(284,288),(300,286),(318,288),(318,345),(284,345)]; body=drop(a,L,R); out=[]
    for i in range(N):
        t=i/N; s=np.sin(2*np.pi*t)
        # la caña de la bota sigue bajo el abrigo
        ls=[]
        for p,q in((L,max(0,s)),(R,max(0,-s))):
            l=img(take(a,p)); up=l.crop((0,296,CW,304)).resize((CW,24)); e=Image.new('RGBA',(CW,CH)); e.paste(up,(0,272)); e.alpha_composite(l); ls.append(turn(e,0,(0,0),(0,-round(13*q))))
        out.append(sway(over(*ls,body),t,-1))
    return out
