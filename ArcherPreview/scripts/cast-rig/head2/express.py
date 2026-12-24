# express.py : expressions made of the locked face's OWN paint: lids, brows and mouth line are moved, the iris stays (or looks aside); only what does not exist in the calm face (tears, blush, an open mouth) is added.
# make(who,name) -> 1024 picture of the face in that expression, and what of it is new (0..1)
import sys,os,numpy as np,cv2;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from faceview import view,H
G=lambda a,s:cv2.GaussianBlur(a,(0,0),s);N=1024;Y,X=np.mgrid[0:N,0:N].astype('f4');xs=np.arange(N,dtype='f4');S=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
# per eye: ends of the opening, the under edge of the upper lashes, the outer edge of the lower line; outward: -1 when the outer corner is at the left
FACE={'e':dict(eyes=[dict(out=-1,x=(112,389),up=[(112,378),(142,376),(160,363),(190,356),(220,352),(250,349),(280,351),(310,360),(340,380),(365,397),(389,412)],lo=[(112,378),(135,408),(145,426),(160,446),(180,463),(200,473),(230,478),(260,476),(290,471),(310,463),(325,446),(338,420),(350,404),(389,412)]),
  dict(out=1,x=(653,940),up=[(653,410),(680,394),(710,369),(740,356),(770,350),(800,347),(830,350),(860,355),(890,368),(910,378),(940,384)],lo=[(653,410),(700,402),(714,404),(720,420),(730,440),(745,457),(770,469),(800,472),(830,471),(860,462),(880,449),(900,430),(915,410),(940,384)])],
  iris=[(268,400,95),(782,400,95)],brows=[(265,222,150),(760,215,150)],mouth=(521,767,122),artmouth=(530,778),artscale=1.04,nose=(521,640),lash=38,crease=57,smooth=36,crumbs=[(151,450,13,15),(176,472,10,7)],cheek=[(215,560),(815,560)],hair=[[(0,0),(262,0),(128,232),(60,300),(48,340),(44,520),(0,700)],[(1023,0),(770,0),(866,190),(905,262),(948,330),(960,360),(945,420),(930,560),(1023,700)]],tear=[(205,468),(838,466)])}
FACE['j']=dict(eyes=[dict(out=-1,x=(195,428),sag=27,up=[(195,279),(217,280),(250,278),(290,278),(310,282),(340,286),(370,293),(390,300),(410,308),(428,323)],lo=[(195,279),(217,284),(230,301),(250,326),(270,337),(300,343),(330,343),(350,340),(368,332),(380,313),(388,303),(410,309),(428,323)],brow=[(130,207),(200,224),(250,227),(300,243),(350,257),(400,271),(428,279),(470,284)]),
  dict(out=1,x=(627,832),sag=30,up=[(627,318),(650,308),(680,293),(700,289),(730,283),(760,280),(795,278),(832,282)],lo=[(627,318),(652,319),(665,332),(690,340),(720,343),(755,342),(790,337),(812,327),(822,314),(832,283)],brow=[(590,288),(625,287),(660,268),(700,253),(740,236),(780,226),(840,232)])],
  iris=[(320,305,46),(722,310,46)],brows=[(300,221,160,.24,28),(700,232,108,-.36,24)],mouth=(539,702,145),artmouth=(543,696),artscale=1.,nose=(535,590),lash=21,crease=30,line=9,smooth=999,cheek=[(285,440),(770,440)],tear=[(262,334),(776,338)],hair=[[(0,0),(250,0),(150,120),(118,190),(110,330),(60,500),(0,600)],[(1023,0),(780,0),(800,165),(815,190),(842,215),(864,262),(886,290),(900,330),(905,500),(1023,600)]])
def curve(p):p=np.array(p,'f4');return cv2.GaussianBlur(np.interp(xs,p[:,0],p[:,1]).astype('f4')[None],(0,0),3)[0]
def warp(im,mx,my):return cv2.remap(im,mx.astype('f4'),my.astype('f4'),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def inv(f,lo,hi,n=1400):   # turns a rising map round, column by column: f(y) on a fine column
    t=np.linspace(lo,hi,n,dtype='f4');return t,f(t)
def lids(im,K,up,lo,tilt=0,gaze=(0,0)):
    # up, lo: 0..1 of the way that the upper / lower lid goes to the line where they meet; tilt >0: the outer half of the upper lid sinks more (sad), <0 the inner half (angry)
    out=im.copy();T0,T1=150,640
    for e,(ix,iy,ir) in zip(K['eyes'],K['iris']):
        x0,x1=e['x'];u,l=curve(e['up']),curve(e['lo']);m=(xs-x0)/(x1-x0);side=(m-.5)*2*e['out'];mc=np.clip(m,0,1)
        # where they meet: a calm bow between the corners, two thirds of the way down
        c=e['up'][0][1]*(1-mc)+e['up'][-1][1]*mc+e.get('sag',50)*(4*mc*(1-mc))**.85;env=np.where((m>0)&(m<1),1,0).astype('f4');k=np.clip(up*(1+tilt*side),-.3,1)
        du=G((np.maximum(c-u,0)*k*env)[None],6)[0];dl=G((np.maximum(l-c,0)*lo*env)[None],6)[0];dc=G((np.maximum(c-u,0)*k*env)[None],26)[0]*.42;of=S(.62,1.05,side);dc=dc*(1-of)+du*of;ln=K.get('line',10);th=K['lash'];cr=K['crease'];bw=curve(e['brow']) if 'brow' in e else None
        for x in range(max(0,x0-90),min(N,x1+90)):
            t=np.arange(T0,T1,dtype='f4');a,b,q=du[x],dl[x],dc[x];uy,ly=u[x],l[x]
            if abs(a)<.05 and abs(b)<.05 and abs(q)<.05 and not any(gaze):continue
            # where each source row goes: the band of the lashes whole, the fold over it less than half, nothing from the brow on; below, the line whole and the cheek softly
            fu=t+(np.interp(t,[bw[x],max(bw[x]+4,uy-th)],[0,a]) if bw is not None else np.interp(t,[uy-cr-78,uy-cr-14,uy-cr+8,uy-th,uy+400],[0,q*.96,q,a,a]));fl=t-b*np.where(t<ly+3,1,1-S(ly+3,ly+85,t));cut=uy+a;low=ly-ln-b
            if low<cut:low=cut
            src=t.copy();U=t<=cut;src[U]=np.interp(t[U],fu,t);L=(t>=low)&~U;src[L]=np.interp(t[L],fl,t);M=~U&~L
            if a<0 or b<0:src[M]=np.interp(t[M],[cut,uy+30,max(uy+31,ly-ln-26),max(uy+32,low)],[uy+1,uy+30,max(uy+31,ly-ln-26),max(uy+32,ly-ln)])
            sx=np.full(len(t),x,'f4');sy=src
            if any(gaze):
                w=np.exp(-((x-gaze[0]-ix)/(ir*1.05))**4);sx=np.where(M,x-gaze[0]*w,x);sy=np.where(M,np.clip(src-gaze[1],uy+1,ly-ln),src)
            v=cv2.remap(im,sx[None].astype('f4'),sy[None].astype('f4'),cv2.INTER_LINEAR)[0]
            # the shade of the lashes on what lies under them, one row of softness at each lid
            if a>.5 and M.any():
                for edge,oth in((cut,1),(low,-1)):
                    i=int(edge)-T0
                    if 1<i<len(t)-2:v[i]=(v[i-1]+v[i+1])/2
            out[T0:T1,x]=v
    return out
def brows(im,K,inner=0,outer=0,shift=0):   # rows that the inner / outer end goes up
    mx,my=X.copy(),Y.copy()
    for br,e in zip(K['brows'],K['eyes']):
        bx,by,bw=br[:3];slope,half,soft=(br[3],br[4],9) if len(br)>3 else (0,24,20);s=np.clip((X-bx)/bw*e['out'],-1.25,1.25);off=Y-by-(6 if len(br)==3 else 0)-slope*(X-bx)
        d=(shift+inner*S(.35,-1,s)+outer*S(-.35,1,s))*np.exp(-np.maximum(0,(np.abs(X-bx)-bw)/38)**2)*np.exp(-np.maximum(0,(np.abs(off)-half)/np.where(off>0,soft,20))**2)
        if len(br)>3:   # a heavy brow close over the eye: what comes from below it is skin, never the lashes
            x0,x1=e['x'];lt=curve(e['up'])[None]-K['lash']-5;on=(X>x0-25)&(X<x1+45)&(Y<lt+1);my=np.where(on&(d>0),np.minimum(my+d,np.maximum(lt,my)),my+np.where((Y>=lt+1)&(X>x0-25)&(X<x1+45),0,d))
        else:my+=d
    return warp(im,mx,my)
def mouth(im,K,corner=0,mid=0,wide=1,wave=0,dy=0):   # corner: rows the ends go up; mid: rows the middle goes down
    xm,ym,hw=K['mouth'];s=(X-xm)/hw;a=np.abs(s)/wide;v=np.exp(-np.maximum(0,(np.abs(Y-ym)-20)/26)**2);c=np.where(a<1.12,a**2.4,1.12**2.4)*np.exp(-np.maximum(0,(a-1.12)/.28)**2);d=(corner*c-(mid+dy)*np.exp(-(a/.75)**4))*v;sx=np.exp(-np.maximum(0,(a*hw-hw*1.1)/40)**2)*v
    return warp(im,xm+(X-xm)*(1+(1/wide-1)*sx),Y+d)
def blush(im,K,k,wide=1.):
    a=np.zeros((N,N),'f4')
    for cx,cy in K['cheek']:a=np.maximum(a,np.exp(-((X-cx)/(118*wide))**2-((Y-cy)/(56+6*wide))**2))
    a=np.maximum(a,.42*np.exp(-((X-K['nose'][0])/210)**2-((Y-K['cheek'][0][1])/44)**2)*(wide>1.1));a=(a*k*.62)[...,None];return im*(1-a)+im*np.array((.80,.78,1.0),'f4')*a
who_dark=lambda K:'brow' in K['eyes'][0]   # a heavy dark line under the eye: the wet stays inside it
def tears(im,K,k=1.):
    im=im.copy();a=np.zeros((N,N),'f4');hi=np.zeros((N,N),'f4');dark=np.zeros((N,N),'f4')
    for (tx,ty),e in zip(K['tear'],K['eyes']):
        l=curve(e['lo']);s=e['out'];x0,x1=e['x'];band=np.exp(-((Y-(l[None]-9))/6.5)**2)*S(0,.16,(X-x0)/(x1-x0))*S(1,.80,(X-x0)/(x1-x0));band=band*S(95,160,im.mean(2)) if who_dark(K) else band;a=np.maximum(a,band*.75);hi=np.maximum(hi,np.exp(-((Y-(l[None]-12))/2.4)**2)*band)
        # one thread down the cheek, a drop at its end
        cx=tx+s*7*np.sin((Y-ty)/38.);w=(6.4+1.8*np.sin((Y-ty)/21.))*(1+.35*max(0,k-1)*2);L=128+60*max(0,k-1);t=np.clip((Y-ty)/L,0,1);body=np.exp(-((X-cx)/w)**4)*(Y>ty-4)*(Y<ty+L);R=12.*(1+.5*max(0,k-1))+0*Y;dr=np.sqrt((X-cx)**2+((Y-ty-L)*np.where(Y<ty+L,.62,1.))**2);body=np.maximum(body,1-S(R[0,0]-2,R[0,0]+1,dr));body=G(body.astype('f4'),1.1)
        a=np.maximum(a,body*(.30+.35*t));rim=np.clip(body-G(cv2.erode(body,np.ones((5,5))),1.),0,1);dark=np.maximum(dark,rim*.55);hi=np.maximum(hi,np.exp(-((X-cx+3)/1.8)**2)*body*(.5+.5*(t>.5)));hi=np.maximum(hi,np.exp(-(((X-cx+3)/3.)**2+((Y-ty-L+2)/4.)**2)))
    a=np.clip(a*k,0,1)[...,None];d=np.clip(dark*k,0,1)[...,None];h=np.clip(hi*k,0,1)[...,None];o=im*(1-a*.55)+np.array((250,244,246),'f4')*a*.55;o=o*(1-d*.30)+o*np.array((.82,.76,.86),'f4')*d*.30;return o*(1-h*.85)+255*h*.85
SHEET={n:f'x{i+1}-{k}' for i,r in enumerate([('smile','bright','sad','cry'),('shy','worried','angry','pain'),('surprised','tired','closed','half'),('A','I','U','E')]) for k,n in enumerate(r)};NAME={'e':'elena','j':'joachim'}
def bare(im,K,who):   # the skin with no mouth on it
    xm,ym,hw=K['mouth'];m=((np.abs(X-xm)<hw+28)&(np.abs(Y-ym)<20)).astype('f4');ws=(1-m)*((np.abs(X-xm)<hw+90)&(np.abs(Y-ym)<70));f=G(im*ws[...,None],16)/np.maximum(G(ws.astype('f4'),16),1e-4)[...,None];w=G(m,4)[...,None];return im*(1-w)+f*w
def drawn_mouth(im,K,who,name,g=.78,size=1.,rows=0):
    # an open mouth: the drawing made for this person (reg/<name>-x*.png) as light and dark on the skin of this face
    p=cv2.imread(f'{H}/reg/{NAME[who]}-{SHEET[name]}.png').astype('f4');ax,ay=K['artmouth'];x0,x1,y0,y1=ax-170,ax+170,ay-62,ay+100;c=p[y0:y1,x0:x1];yy,xx=np.mgrid[0:c.shape[0],0:c.shape[1]].astype('f4');B=np.stack([np.ones_like(xx),xx/100,yy/100],-1);med=np.median(np.r_[c[:18].reshape(-1,3),c[-18:].reshape(-1,3)],0);ok=np.abs(c-med).max(2)<13
    co=np.linalg.lstsq(B[ok],c[ok],rcond=None)[0];r=c/np.maximum(B@co,1);a=np.clip((G(np.abs(r-1).max(2),1.)-.028)/.05,0,1);edge=np.minimum(np.minimum(xx,c.shape[1]-1-xx),np.minimum(yy,c.shape[0]-1-yy));a*=np.clip(edge/14,0,1);R_=np.ones((N,N,3),'f4');R_[y0:y1,x0:x1]=1+(r**g-1)*G(cv2.dilate(a,np.ones((3,3))),1.2)[...,None]
    xm,ym,hw=K['mouth'];z=K.get('artscale',1.)*size;M=np.float32([[z,0,xm-ax*z],[0,z,ym+rows-ay*z]]);R_=cv2.warpAffine(R_,M,(N,N),flags=cv2.INTER_CUBIC,borderValue=(1,1,1));return bare(im,K,who)*R_
OWN={};SRC={}
def source(who):
    # what the lids are cut from: two crumbs of paint by her right eye gone (they would move along), and for shut lids the lashes without the points that stand up
    if who not in SRC:
        im=own(who)[0].copy();K=FACE[who];m=np.zeros((N,N),'u1')
        for x,y,rx,ry in K.get('crumbs',[]):cv2.ellipse(m,(x,y),(rx,ry),0,0,360,255,-1)
        # the crumb takes the skin a little lower down; the line of the lid beside it stays
        out_=np.ones((N,N),'f4')
        for e in K['eyes']:x0,x1=e['x'];out_[(Y<curve(e['lo'])[None]+2.5)&(X>x0)&(X<x1)]=0
        w=(G((m>0).astype('f4'),1.6)*out_)[...,None];a=(im*(1-w)+G(cv2.warpAffine(im,np.float32([[1,0,4],[0,1,-30]]),(N,N)).astype('f4'),3)*w).round().astype('u1');q=np.zeros((N,N),'u1');lum=a.mean(2)
        for e in K['eyes']:
            u=curve(e['up'])[None];x0,x1=e['x'];ss=((X-x0)/(x1-x0)-.5)*2*e['out'];q[(Y<u-K['smooth'])&(Y>u-78)&(ss>.1)&(ss<1.35)&(lum<158)]=255
        # skin alone, from round about: no lash in the mixture
        ws=(1-cv2.dilate((lum<172).astype('f4'),np.ones((7,7))))[...,None];f=G(a.astype('f4')*ws,13)/np.maximum(G(ws,13),1e-3)[...,None];lim=np.zeros((N,N),'f4')
        for e in K['eyes']:x0,x1=e['x'];lim[(X>x0-60)&(X<x1+60)&(Y<curve(e['up'])[None]-K['smooth']+3)]=1
        w=np.minimum(1,G(cv2.dilate((q>0).astype('f4'),np.ones((9,9)))*lim,1.6)*1.25)[...,None];b=a*(1-w)+f*w;SRC[who]=(a.astype('f4'),b.astype('f4'))
    return SRC[who]
def own(who):
    if who not in OWN:OWN[who]=view(who)
    return OWN[who]
PE={'smile':dict(up=.05,lo=.20,corner=13,mid=5,wide=1.04,shift=4,red=.3),
 'warm':dict(up=.16,lo=.52,corner=19,mid=9,wide=1.14,shift=9,red=.75),
 'bright':dict(up=.30,lo=.66,shift=13,draw='bright',size=.92),
 'sad':dict(up=.30,lo=0,tilt=.6,gaze=(0,7),inner=30,outer=-8,corner=-13,mid=-5,wide=.88),
 'cry':dict(up=.34,lo=.16,tilt=.6,gaze=(0,5),inner=36,outer=-9,corner=-12,mid=-5,wide=.84,red=.5,wet=1.),
 'shy':dict(up=.32,lo=.10,tilt=.25,gaze=(18,8),inner=15,outer=-3,corner=11,mid=4,wide=.72,red=1.,redwide=1.25),
 'worried':dict(up=.05,tilt=1.,inner=30,outer=-4,shift=3,corner=-7,mid=-2,wide=.74),
 'angry':dict(up=.24,lo=.16,tilt=-.85,inner=-27,outer=9,corner=-9,mid=-3,wide=.82),
 'pain':dict(up=1,lo=1,inner=-20,outer=2,draw='pain',size=.86),
 'surprised':dict(up=-.17,lo=-.10,shift=17,draw='surprised',size=.9),
 'tired':dict(up=.46,tilt=.2,gaze=(0,7),shift=-3,inner=5,dusk=1.),
 'closed':dict(up=1,lo=1),'half':dict(up=.6,lo=.12),'low':dict(up=.33,lo=.04,gaze=(0,7)),
 'A':dict(draw='A',size=.78),'I':dict(draw='I',size=.92),'U':dict(draw='U',size=.95),'E':dict(draw='E',size=.92),'O':dict(draw='surprised',size=.95)}
PJ={'smile':dict(up=.06,lo=.18,corner=9,mid=3,wide=1.02,shift=3),
 'warm':dict(up=.14,lo=.46,corner=14,mid=6,wide=1.07,shift=5,red=.35),
 'bright':dict(up=.25,lo=.60,shift=8,draw='bright',size=.88),
 'sad':dict(up=.32,lo=0,tilt=.6,gaze=(0,6),inner=24,outer=-6,corner=-10,mid=-4,wide=.90),
 'cry':dict(up=.36,lo=.14,tilt=.5,gaze=(0,5),inner=24,outer=-5,corner=-9,mid=-4,wide=.86,red=.35,wet=1.),
 'shy':dict(up=.34,lo=.10,tilt=.2,gaze=(-13,5),inner=9,outer=-2,corner=7,mid=2,wide=.80,red=.55,redwide=1.2),
 'worried':dict(up=.04,tilt=1.,inner=21,outer=-3,shift=2,corner=-5,mid=-1,wide=.80),
 'angry':dict(up=.20,lo=.20,tilt=-.7,inner=-7,outer=7,corner=-7,mid=-2,wide=.86),
 'pain':dict(up=1,lo=1,inner=-6,outer=2,draw='pain',size=.88),
 'surprised':dict(up=-.18,lo=-.10,shift=12,draw='surprised',size=.9),
 'tired':dict(up=.46,tilt=.2,gaze=(0,6),shift=-2,inner=4,dusk=.9),
 'closed':dict(up=1,lo=1),'half':dict(up=.6,lo=.12),'low':dict(up=.33,lo=.04,gaze=(0,7)),
 'A':dict(draw='A',size=.78),'I':dict(draw='I',size=.88),'U':dict(draw='U',size=.95),'E':dict(draw='E',size=.86),'O':dict(draw='surprised',size=.86)}
# subtle: nothing leaves its place, the opening of the eye never grows
EYES=('up','lo','tilt','gaze','inner','outer','shift','dusk');MOUTH=('corner','mid','wide','draw','size','rows')
def make(who,name,part=None):
    K=FACE[who];im=own(who)[0].astype('f4')
    def E(up=0,lo=0,tilt=0,gaze=(0,0),inner=0,outer=0,shift=0,corner=0,mid=0,wide=1.,red=0.,wet=0.,redwide=1.,draw=None,size=1.,rows=0,dusk=0.):
        o=im if not(up or lo or gaze[0] or gaze[1]) else source(who)[1 if up>.5 else 0];o=brows(o,K,inner,outer,shift) if inner or outer or shift else o;o=lids(o,K,up,lo,tilt,gaze);o=drawn_mouth(o,K,who,draw,size=size,rows=rows) if draw else mouth(o,K,corner,mid,wide)
        if dusk:
            for e in K['eyes']:
                l=curve(e['lo'])[None];x0,x1=e['x'];m=(X-x0)/(x1-x0);w=np.exp(-((Y-l-13)/12)**2)*np.where((m>0)&(m<1),np.clip(4*m*(1-m),0,1),0)*(Y>l)*dusk;o=o*(1-w[...,None]*np.array((.10,.15,.10),'f4'))
        if red:o=blush(o,K,red,redwide)
        if wet:o=tears(o,K,wet)
        return o
    P=(PJ if who=='j' else PE)[name]
    if part:P={k:v for k,v in P.items() if k in part};
    o=E(**P).clip(0,255);d=np.abs(o-im).max(2);return o,np.minimum(1,G(cv2.dilate((d>1.5).astype('f4'),np.ones((9,9))),3)*1.4)
if __name__=='__main__':
    who=sys.argv[1];names=sys.argv[2].split(',');hair=view(who,(0,1,3));m=np.abs(hair[0].astype(int)-own(who)[0]).max(2)>0
    r=[hair[0].astype('f4')]
    for n in names:o,a=make(who,n);o[m]=hair[0][m];r.append(o)
    cv2.imwrite(sys.argv[3],cv2.resize(np.vstack([np.hstack(r[i:i+4]+[np.full((1024,1024,3),240,'f4')]*(4-len(r[i:i+4]))) for i in range(0,len(r),4)]),None,fx=.6,fy=.6,interpolation=3).clip(0,255).astype('u1'),[1,92])
