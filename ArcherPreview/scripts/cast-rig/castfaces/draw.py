# draw.py NAME… : faces that are seen near, drawn anew on a sheet over the painted one (user 2026-12-25: "npc 클로즈업 퀄리티 너무 낮고 생활반응 없음"). The paint of these heads is
# faint, blurred or broken where the net folds, and the light breaks over every facet. The sheet (src/v03/face-sheet.js, part 'base') is clean skin of the face's own colour with its
# eyes, brows, nose and mouth in the places, the shapes and the colours that they have, and round normals; it lies there while the camera is near. Over it: lids, four expressions, a mouth.
#   dump.mjs MODEL DUMP/NAME first. Numbers of each face: LOOKS below, in the model's millimetres (people.py). Writes OUT/NAME.png and .json; OUT/look-NAME.jpg to look at.
import sys,os,json
import lids as L
L.K=6
from lids import cv2,np,front,load,G,ss,fill,clip,curve,bleed,Pc
from people import PEOPLE
K=6;OUT=L.OUT;PX=1.9   # drawn at K, kept at PX pictures points a millimetre
FINE=int(os.environ.get('CAST_FINE',2))   # the same places on a sheet so many times as fine (2: 1,024 wide, 2.4 to 3.4 points a millimetre; user 2026-12-26: the faces near were less sharp than Elena's). The data of the nets do not change.
A=lambda *v:np.array(v,'f4')
def bgr(h):return A(int(h[4:6],16),int(h[2:4],16),int(h[0:2],16))
class Board:
    # a picture of the box, millimetres in, shapes with soft edges
    def __init__(s,box):s.x0,s.x1,s.y0,s.y1=box;s.w,s.h=int(round((s.x1-s.x0)*K)),int(round((s.y1-s.y0)*K));s.gx,s.gy=np.meshgrid(s.x0+(np.arange(s.w)+.5)/K,s.y1-(np.arange(s.h)+.5)/K)
    def px(s,p):p=np.asarray(p,float);return np.stack([(p[:,0]-s.x0)*K,(s.y1-p[:,1])*K],1)
    def poly(s,p,soft=.12):
        # only as much of the picture as it takes
        q=s.px(p);g=int(soft*K*4)+3;i0,j0=np.clip(np.floor(q.min(0)).astype(int)-g,0,[s.w,s.h]);i1,j1=np.clip(np.ceil(q.max(0)).astype(int)+g,0,[s.w,s.h]);o=np.zeros((s.h,s.w),'f4')
        if i1>i0 and j1>j0:o[j0:j1,i0:i1]=G(L.poly(q-[i0,j0],i1-i0,j1-j0),soft*K)
        return o
    def oval(s,c,rx,ry,soft=.12):t=np.linspace(0,2*np.pi,72)[:-1];return s.poly(np.stack([c[0]+np.cos(t)*rx,c[1]+np.sin(t)*ry],1),soft)
    def stroke(s,p,w,soft=.12):
        # a line whose width changes along it (mm)
        p=curve(p,14);n=len(p);w=np.interp(np.linspace(0,1,n),np.linspace(0,1,len(w)),w);d=np.gradient(p,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;q=np.stack([-d[:,1],d[:,0]],1)*w[:,None]/2
        m=s.poly(np.concatenate([p+q,(p-q)[::-1]]),soft)
        for i in(0,-1):m=np.maximum(m,s.oval(p[i],w[i]/2,w[i]/2,soft))
        return m
def lay(im,m,c,a=1.):
    r,q=np.flatnonzero(m.max(1)>.001),np.flatnonzero(m.max(0)>.001)
    if not len(r) or not len(q):return im
    S=(slice(r[0],r[-1]+1),slice(q[0],q[-1]+1));w=(m[S]*a)[...,None];c=np.asarray(c,'f4');im=im.copy();im[S]=im[S]*(1-w)+(c[S] if c.ndim==3 else c)*w;return im
# An eye of the face: its rows from people.py (up, low: outer to inner or the other way), and how it stands. shut 0..1; raise_: the lower lid comes up; slant: + the inner end of the upper lid
# comes down, - the outer; wide: opens further.
def eye(b,im,e,s,shut=0,raise_=0,slant=0,wide=0,look=(0,0),small=1,skin=None):
    up,low=np.array(e['up'],float),np.array(e['low'],float);lo,hi=up[0,0],up[-1,0];inner=hi if abs(hi-s['mid'])<abs(lo-s['mid']) else lo;outer=lo if inner==hi else hi
    x=np.linspace(lo,hi,49);T,B=Pc(*up.T)(x),Pc(*low.T)(x);t=(x-outer)/(inner-outer);bow=4*t*(1-t);H=(T-B).max();tall=np.clip((T-B)/H,0,1)
    T=T+wide*H*.16*tall**.5;B=B-wide*H*.05*tall;B=B+(raise_*H)*bow**.8
    T=T-(np.clip(slant,0,1)*t+np.clip(-slant,0,1)*(1-t))*H*tall*.62
    # the shut eye: one bow from corner to corner
    y0,y1=(up[0,1]*.45+low[0,1]*.55),(up[-1,1]*.45+low[-1,1]*.55);c=(x-lo)/(hi-lo);C=(y0*(1-c)+y1*c)-H*s.get('hang',.30)*bow**.9;C=np.maximum(C,B+.4)
    T=T+(C-T)*shut;T=np.maximum(T,B+.25);k=s['eye'];ink=bgr(k['ink'])
    open_=b.poly(np.concatenate([np.stack([x,T],1),np.stack([x,B],1)[::-1]]),.1)
    if shut<.97:
        Ti=np.interp(b.gx,x,T);white=bgr(k.get('white','f4f1ee'));shade=np.exp(-np.maximum(Ti-b.gy,0)/(H*.13))[...,None]*.42;ball=white*(1-shade*A(.30,.42,.52));cx,cy=e.get('iris',(np.mean([lo,hi]),(T.max()+B.min())/2));cx+=look[0];cy+=look[1]-shut*H*.05
        rx,ry=k['r'][0]*small,k['r'][1]*small;d=np.hypot((b.gx-cx)/rx,(b.gy-cy)/ry);iris=1-ss(1-.6/rx,1+.6/rx,d);v=np.clip((cy+ry-b.gy)/(2*ry),0,1)[...,None]
        dark,mid,light=(bgr(k[q]) for q in('dark','iris','light'));col=np.where(v<.5,dark+(mid-dark)*ss(.05,.5,v),mid+(light-mid)*ss(.5,.98,v))
        rim=ss(1-k.get('rim',.24),1-.02,d)[...,None];col=col*(1-rim*.85)+bgr(k.get('ring',k['ink']))*rim*.85
        ball=lay(ball,iris,col);ball=lay(ball,b.oval((cx,cy+ry*.05),rx*k.get('pupil',.42),ry*k.get('pupil',.42),.25),bgr(k.get('core','17120f')),.94)
        ball=ball*(1-(shade*A(.55,.6,.6)*1.1)*iris[...,None])
        hx=k.get('spark',-.36);ball=lay(ball,b.oval((cx+rx*hx,cy+ry*.42),rx*.24,ry*.26),A(255,255,255));ball=lay(ball,b.oval((cx-rx*hx*1.05,cy-ry*.45),rx*.13,ry*.12),A(255,255,255),.75)
        im=lay(im,open_,ball)
    # lines: the lashes over it, thickest past the middle towards the outer corner; a thin one under it; the fold above
    P=np.stack([x,T],1);w=s['lash'] if 'lash' in s else k['lash'];wt=np.interp(t,[0,.12,.38,.7,.93,1],[.35,.85,1.,.72,.42,.25])*w*(1-.22*shut)
    P,wt=P[::3],wt[::3]
    if k.get('flick',0):
        # it runs out past the corner
        sg,f=np.sign(outer-inner),k['flick'];tip=[[outer+sg*f*.55,(T[0] if outer==lo else T[-1])-f*.10+f*.25*k.get('lift',0)],[outer+sg*f,(T[0] if outer==lo else T[-1])-f*.05+f*.55*k.get('lift',0)]]
        if outer==lo:P=np.concatenate([tip[::-1],P]);wt=np.r_[.25,w*.42,w*.62,w*.70,wt[2:]]
        else:P=np.concatenate([P,tip]);wt=np.r_[wt[:-2],w*.70,w*.62,w*.42,.25]
    im=lay(im,b.stroke(P,wt),ink)
    if shut<.9:
        sel=(t<.80)&(t>.03);Q=np.stack([x,B],1)[sel];im=lay(im,b.stroke(Q[::3],np.interp(t[sel][::3],[0,.25,.8],[k['under'],k['under']*.8,.25])),bgr(k.get('lower',k['ink'])),k.get('lowera',.75)*(1-shut*.5))
    if k.get('fold',0) and shut<.6:
        sel=(t<.86)&(t>.14);Q=np.stack([x,T+k['fold']+w*.45],1)[sel];im=lay(im,b.stroke(Q[::4],[.3,.9,.9,.3]),bgr(k.get('foldink','a5745f')),.7*(1-shut))
    return im
def brow(b,im,p,w,s,up=0,tilt=0,arch=0,pull=0,calm=0):
    # up: mm; tilt: mm the inner end goes up against the outer; arch: mm its middle rises; pull: mm the inner ends come together; calm: 0..1 out of its own slant towards a level one
    p=np.array(p,float);mid=s['mid'];t=np.abs(p[:,0]-mid);t=(t-t.min())/(t.max()-t.min());q=p.copy();q[:,1]+=calm*(p[:,1].mean()+1.6*(4*t*(1-t)-.6)-p[:,1]);q[:,1]+=up+tilt*(1-t)*.72-tilt*t*.28+arch*4*t*(1-t);q[:,0]-=np.sign(p[:,0]-mid)*pull*(1-t);return lay(im,b.stroke(q,w,.2),bgr(s['browink']),s.get('browa',1.))
# A grown man's mouth (user 2026-12-26, the coachman: "입이 너무 옹졸함"): it opens from the corners of the closed one, wide and downward; its corners stay up. Half width against the closed one,
# height against the whole width, how far of it above the closed line. One row of teeth, a dark tongue, no lips of another colour.
BROAD={'A':(1.,.28,.14),'E':(1.,.165,.16),'O':(.65,.33,.30),'surprised':(.72,.40,.30)}
def broad(b,im,s,name):
    mx,my,mw=s['mouth'];up=s['corner'];ink=bgr(s['lip']);W=s['lipw'];R=lambda p:np.asarray(p,float)+[mx,my]
    def closed(p,w):return lay(im,b.stroke(R(p),w,.14),ink)
    if name=='rest':return im
    if name=='smile':return closed([(-mw*1.03,up+2.4),(-mw*.62,.3),(0,-1.6),(mw*.62,.3),(mw*1.03,up+2.4)],[.35,W,W*1.15,W,.35])
    if name=='worried':return closed([(-mw*.94,-.8),(-mw*.45,.9),(0,1.1),(mw*.45,.9),(mw*.94,-.8)],[.35,W,W,W,.35])
    if name=='angry':return closed([(-mw*.94,-2.6),(-mw*.5,.2),(0,1.0),(mw*.5,.2),(mw*.94,-2.6)],[.4,W*1.1,W*1.25,W*1.1,.4])
    k,tall,over=BROAD[name];a=mw*k;h=2*mw*tall;u=h*over;o=h-u;round_=name in('O','surprised');c=up*(.95 if not round_ else .1)
    if round_:th=np.linspace(np.pi,0,31);sq=lambda v:np.sign(v)*np.abs(v)**.97;cy=(u-o)/2;top=np.stack([a*sq(np.cos(th)),cy+h/2*sq(np.sin(th))],1);low=np.stack([a*sq(np.cos(th[::-1])),cy-h/2*sq(np.sin(th))],1)
    else:
        top=curve([(-a,c),(-a*.80,c*.55+u*.42),(-a*.42,u*.92),(0,u*.86),(a*.42,u*.92),(a*.80,c*.55+u*.42),(a,c)])
        low=curve([(a,c),(a*.90,c-o*.46),(a*.62,-o*.82),(a*.28,-o*.985),(0,-o),(-a*.28,-o*.985),(-a*.62,-o*.82),(-a*.90,c-o*.46),(-a,c)])
    hole=b.poly(R(np.concatenate([top,low])));ins=np.zeros_like(im)+bgr('4a2422');tg=np.linspace(0,6.283,60);ins=lay(ins,G(b.poly(R(np.stack([np.cos(tg)*a*.56,-o*1.04+np.sin(tg)*o*.50],1)),.3),.5*K),bgr('74403a'),.85)
    ins=ins*(1-.30*ss(-o*.12,u,b.gy-my))[...,None]
    if not round_:
        q=top[(top[:,0]>-a*.90)&(top[:,0]<a*.90)];d=min(h*.27,5.6);e=np.sqrt(np.clip(1-(q[:,0]/(a*.93))**2,0,1));ins=lay(ins,b.poly(R(np.concatenate([q+[0,1.],np.stack([q[:,0],q[:,1]-d*e**.6],1)[::-1]])),.16),A(206,218,226))
    im=lay(im,hole,ins);im=lay(im,b.stroke(R(top[::6]),[.35,W,W*1.15,W,.35],.14),ink);im=lay(im,b.stroke(R(low[::6]),[.35,W*.75,W*.95,W*.75,.35],.14),ink,.92);return im
def mouth(b,im,s,name):
    if s.get('broad'):return broad(b,im,s,name)
    mx,my,mw=s['mouth'];tl=s.get('tilt',0);ink=bgr(s['lip']);W=s.get('lipw',1.7);R=lambda p:np.stack([mx+np.asarray(p)[:,0]-np.asarray(p)[:,1]*tl,my+np.asarray(p)[:,1]+np.asarray(p)[:,0]*tl],1)
    def line(p,w,a=1.):return lay(im,b.stroke(R(p),w,.14),ink,a)
    def under(im,y,k=1):return lay(im,b.stroke(R([(-mw*.26*k,y),(0,y-.7),(mw*.26*k,y)]),[.3,1.1,.3],.4),bgr(s.get('foldink',s['eye'].get('foldink','a5745f'))),.45)
    f=mw/22   # everything grows with the mouth
    if name=='rest' and s.get('grin'):name='grin'
    if name=='rest':r=s.get('restline',1.2);im=line([(-mw,r),(-mw*.5,-.12*r),(0,-.2*r if r>2 else .12*r),(mw*.5,-.12*r),(mw,r)],[.5,W*.9,W,W*.9,.5]);return under(im,-6.5*f) if s.get('chin',True) else im
    if name=='smile' and not s.get('grin'):im=line([(-mw*1.08,4.2*f),(-mw*.6,.2*f),(0,-1.5*f),(mw*.6,.2*f),(mw*1.08,4.2*f)],[.9,W,W*1.1,W,.9]);return under(im,-7.5*f)
    if name=='worried':return under(line([(-mw*.72,-2.2*f),(-mw*.32,.9*f),(mw*.05,.3*f),(mw*.4,1.1*f),(mw*.75,-1.9*f)],[.6,W,W,W,.6]),-7*f)
    if name=='angry':return under(line([(-mw*.85,-3.0*f),(-mw*.45,.4*f),(0,1.4*f),(mw*.45,.4*f),(mw*.85,-3.0*f)],[.8,W*1.15,W*1.25,W*1.15,.8]),-6.5*f)
    # open ones: half width, how far up, how far down, corners, how round, teeth
    a,u,o,c,rnd,teeth={'A':(.74,3.2,11.5,1.2,.55,1),'E':(.86,2.2,6.2,2.2,.3,1),'O':(.52,3.6,9.2,-1.2,1.,0),'surprised':(.46,3.6,8.8,-1.6,1.,0),'smile':(1.02,.6,9.5,4.6,.35,1),'grin':(1.0,-.6,5.0,4.6,.35,1)}[name];f*=s.get('small',1) if name not in('smile','grin') else 1;a*=mw*(s.get('small',1) if name not in('smile','grin') else 1);u,o,c=u*f,o*f,c*f
    top=curve([(-a,c),(-a*.72,c*.35+u*.72),(-a*.3,u),(0,u*.86),(a*.3,u),(a*.72,c*.35+u*.72),(a,c)]);low=curve([(a,c),(a*(.74+.14*rnd),-o*.5),(a*.40,-o*.93),(0,-o),(-a*.40,-o*.93),(-a*(.74+.14*rnd),-o*.5),(-a,c)]);ring=np.concatenate([top,low]);hole=b.poly(R(ring))
    ins=np.zeros_like(im)+bgr(s.get('inside','6b2a2e'));tg=np.linspace(0,6.28,48);tongue=b.poly(R(np.stack([np.cos(tg)*a*.62,-o*1.02+np.sin(tg)*o*.55],1)),.3);ins=lay(ins,tongue,bgr(s.get('tongue','c9666a')),.92)
    if teeth:q=np.concatenate([top*[.94,1],(top*[.86,1]-[0,min(2.6*f,(o+u)*(.24 if name!='grin' else .5))])[::-1]]);ins=lay(ins,b.poly(R(q)),A(232,240,246))
    im=lay(im,hole,ins);im=lay(im,b.stroke(R(top[::6]),[.8,W*.95,W*1.05,W*.95,.8]),ink);im=lay(im,b.stroke(R(low[::6]),[.8,W*.6,W*.75,W*.6,.8]),ink,.85);return under(im,-o-3.6*f,.9)
def nose(b,im,s):
    for p,w,c,a in s.get('nose',[]):im=lay(im,b.stroke(p,w,.3),bgr(c),a)
    return im
# What eyes and brows do in each expression: eye(...) and brow(...) by name; a face may have its own (moods).
MOODS=dict(rest=({},{}),smile=(dict(raise_=.22),dict(up=2.4,tilt=.5,arch=2.4,calm=.55)),worried=(dict(slant=-.26,raise_=.03,small=.97),dict(up=2.2,tilt=10,arch=-.8,pull=1.5,calm=.85)),angry=(dict(slant=.40,raise_=.07),dict(up=-2.2,tilt=-7.5,pull=2.5)),surprised=(dict(wide=1,small=.84),dict(up=6.5,tilt=.5,arch=3,calm=.7)))
# A generated face that stays as it is (user 2026-12-26, the coachman): its expressions are its own picture, moved. mm: brow up, its inner end more (in_), its middle more (arch), the ends
# together (pull); lid: the upper lid's edge up; low: the lower one up; look: the iris to a side within the opening.
MOVES=dict(smile=dict(brow=1.4,arch=1.),worried=dict(brow=.6,in_=2.8,pull=.5),angry=dict(brow=-1.6,in_=-2.6,pull=1.2),surprised=dict(brow=3.0,arch=.7),raise_=dict(brow=1.9,arch=.5),left=dict(look=2.3),right=dict(look=-2.3))
def bend(b,old,s,brow=0,in_=0,arch=0,pull=0,lid=0,low=0,look=0):
    dx,dy=np.zeros(b.gx.shape),np.zeros(b.gx.shape);mid=s['mid']
    for p in s['brow']:
        p=np.array(sorted(p),float);x=np.clip(b.gx,p[0,0],p[-1,0]);Y=Pc(*p.T)(x);t=np.abs(x-mid);t=(t-np.abs(p[:,0]-mid).min())/np.ptp(np.abs(p[:,0]-mid));k=np.exp(-(np.maximum(np.abs(b.gy-Y)-3.6,0)/np.where(b.gy>Y,9,2.6))**2)*np.exp(-((b.gx-x)/7)**2);dy+=k*(brow+in_*(1-t)**1.4+arch*4*t*(1-t));dx+=k*-np.sign(p[:,0].mean()-mid)*pull*(1-t)
    if s.get('lashes'):   # a brow that sits right on heavy lashes goes without them
        for e in s['eyes']:u=np.array(sorted(e['up']),float);x=np.clip(b.gx,u[0,0],u[-1,0]);w=ss(.6,3.4,b.gy-Pc(*u.T)(x));w=1-(1-w)*(np.abs(b.gx-x)<9);dy*=w;dx*=w
    im=old
    for e in s['eyes']:
        u,l=np.array(sorted(e['up']),float),np.array(sorted(e['low']),float);x=np.clip(b.gx,u[0,0],u[-1,0]);T,B=Pc(*u.T)(x),Pc(*l.T)(x);c=(x-u[0,0])/np.ptp(u[:,0]);bow=np.clip(4*c*(1-c),0,1)**.7*np.exp(-((b.gx-x)/3)**2);H=np.maximum(T-B,.5)
        # an edge moves, what lies between it and the middle of the eye gives; the iris does not
        dy+=bow*lid*np.where(b.gy>T-s['lash'],np.exp(-(np.maximum(b.gy-T,0)/3.2)**2),np.clip(1-(T-s['lash']-b.gy)/np.maximum(H*.22,.5),0,1))
        dy+=bow*low*np.where(b.gy<B,np.exp(-((B-b.gy)/4.5)**2),np.clip(1-(b.gy-B)/np.maximum(H*.45,.5),0,1))
        if look:
            ix,iy=e['iris'];rx=s['eye']['r'][0]+.6;span=np.where(b.gx>ix,u[-1,0]-1.5-ix,ix-u[0,0]-1.5);w=1-ss(rx,np.maximum(span,rx+1.5),np.abs(b.gx-ix-look*.5));w=w*ss(0,.5,T-s['lash']*np.interp(c,[0,.2,.8,1],[.4,1,1,.4])-b.gy)*ss(-.1,.4,b.gy-B);dx+=w*look
    m=lambda q:q.astype('f4');xx,yy=np.meshgrid(np.arange(b.w),np.arange(b.h));return cv2.remap(m(im),m(xx-dx*K),m(yy+dy*K),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,255)
def opening(b,s):
    # what lies between the lashes, down to a little under the lower lid: the sculpted lashes themselves stay where they are, in front of it
    m=np.zeros(b.gx.shape,'f4')
    for e in s['eyes']:
        u,l=np.array(sorted(e['up']),float),np.array(sorted(e['low']),float);x=np.clip(b.gx,u[0,0],u[-1,0]);T,B=Pc(*u.T)(x),Pc(*l.T)(x);c=(x-u[0,0])/np.ptp(u[:,0]);m=np.maximum(m,ss(0,.8,T-s['lash']*np.interp(c,[0,.2,.8,1],[.5,1,1,.5])-.1-b.gy)*ss(-2.6,-1.4,b.gy-B)*ss(1.5,3.,b.gx-u[0,0])*ss(1.5,3.,u[-1,0]-b.gx))
    return m
def round_them(b,s):
    # the opening of the eyes and the brows alone, each to itself: nothing of the sheet lies on the ridge of the nose or between the brows
    m=opening(b,s)
    for p in s['brow']:q=np.array(sorted(p),float);x=np.clip(b.gx,q[0,0],q[-1,0]);Y=Pc(*q.T)(x);m=np.maximum(m,ss(8.5,5.8,np.hypot((b.gx-x)*.9,np.where(b.gy>Y,(b.gy-Y)*.85,(Y-b.gy)*1.12))))
    return m
VOICE=('A','E','O','smile','worried','angry','surprised')
from looks import LOOKS
from scipy.interpolate import PchipInterpolator as Pc
def surface(parts,s,box):
    im,z,nn,ids=front(parts,*box,K,zmin=s.get('zmin',20),mats=s.get('mats'),loose=s.get('loose',False));return L.own_picture(s,box,K,im,z),z,nn,ids
def relief(parts,s,box,z,near):
    k=np.isfinite(z).astype('f4');q=G(np.where(k>0,z,0),12)/np.maximum(G(k,12),1e-3);return front(parts,*box,K,zmin=s.get('zmin',20),mats=s.get('mats'),loose=s.get('loose',False),back=False,under=q+near)[3]
def relief_(parts,s,box,z,b):
    # round the mouth further out (relief_mouth): an upper lip that stands over the lower one is in front of the skin that the sheet is laid on
    o=relief(parts,s,box,z,s.get('relief',2.2))
    if 'relief_mouth' in s:mx,my,mw=s['mouth'];m=relief(parts,s,box,z,s['relief_mouth']);o=np.where(((np.abs(b.gy-my)<22)&(np.abs(b.gx-mx)<mw+8))[...,None],m,o)
    return o
def ground(parts,s,box):
    # the skin alone: what the painter gave it, without the features and without its stains; and how far the sheet reaches
    b=Board(box);im,z,nn,ids=surface(parts,s,box);known=np.isfinite(z);f=im.astype('f4');sk=bgr(s['skin']);keep=known.copy()
    for e in s['eyes']:a=np.array(e['up']+e['low']);cx,cy=a.mean(0);keep&=np.hypot((b.gx-(a[:,0].min()+a[:,0].max())/2)/((a[:,0].max()-a[:,0].min())/2+s.get('pad',5)),(b.gy-(a[:,1].min()+a[:,1].max())/2)/((a[:,1].max()-a[:,1].min())/2+5))>1
    mx,my,mw=s['mouth'];rub=s.get('rub',(6,6.5));keep&=~((np.hypot((b.gx-mx)/(mw+rub[0]),(b.gy-my-rub[2])/rub[1])<1) if len(rub)>2 else (np.abs(b.gx-mx)<mw+rub[0])&(np.abs(b.gy-my)<rub[1]))
    for c,r in s.get('wipe',[]):keep&=np.hypot((b.gx-c[0])/r[0],(b.gy-c[1])/r[1])>1
    for p in s['brow'] if s.get('keep') else ():keep&=b.stroke(p,[max(s['browmm'])+s.get('browrub',4.5)]*len(p))<.3
    d=np.abs(G(f,1.5)-sk).max(-1);skinish=known&(d<s.get('tol',46));good=keep&skinish;good=cv2.erode(good.astype('u1'),np.ones((13,13)))>0
    sm=lambda q,i=cv2.INTER_AREA:cv2.resize(q,(b.w//K,b.h//K),interpolation=i);L.K,q=1,L.K;base=G(fill(sm(f),sm(good.astype('f4'))>.9,(4,9,20,45)),1.6);L.K=q;base=cv2.resize(base,(b.w,b.h),interpolation=cv2.INTER_CUBIC);base=base*(1-s.get('even',.35))+np.median(f[good],0)*s.get('even',.35);base=np.clip(base*A(*s.get('tint',(1,1,1))),0,255)
    if s.get('keep'):
        # a beard, a moustache, cheeks that somebody has painted: all stays but what is drawn anew
        hole=cv2.dilate((~keep&known).astype('u1'),np.ones((9,9))).astype('f4');hole=ss(.1,.75,G(hole,1.8*K/2))[...,None];base=np.where(known[...,None],f*A(*s.get('tint',(1,1,1))),base)*(1-hole)+base*hole
    # reach: skin and what is drawn on it, not hair painted on the same net, not the sides
    n=G(nn,8);n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-6;hold=skinish.copy()
    for e in s['eyes']:a=np.array(e['up']+e['low']);hold|=known&(np.hypot((b.gx-(a[:,0].min()+a[:,0].max())/2)/((a[:,0].max()-a[:,0].min())/2+3.5),(b.gy-(a[:,1].min()+a[:,1].max())/2)/((a[:,1].max()-a[:,1].min())/2+4))<1)
    for p in s['brow']:hold|=known&(b.stroke(p,[7]*len(p))>.5)&((G(skinish,4)>.35)|(s.get('cover') is not False))
    hold|=known&(np.abs(b.gx-mx)<mw+5)&(np.abs(b.gy-my)<9);hold=cv2.morphologyEx(hold.astype('u1'),cv2.MORPH_CLOSE,np.ones((25,25)));hold=cv2.morphologyEx(hold,cv2.MORPH_OPEN,np.ones((25,25)))
    # whatever was wiped is covered
    if s.get('cover',s.get('keep')):hold=hold|(cv2.dilate((~keep&known).astype('u1'),np.ones((9,9)))>0)&known
    eyes=np.zeros(z.shape,bool)
    for e in s['eyes']:a=np.array(e['up']+e['low']);eyes|=np.hypot((b.gx-(a[:,0].min()+a[:,0].max())/2)/((a[:,0].max()-a[:,0].min())/2+2),(b.gy-(a[:,1].min()+a[:,1].max())/2)/((a[:,1].max()-a[:,1].min())/2+2))<1
    brows=np.zeros(z.shape,bool)
    for p in s['brow']:brows|=b.stroke(p,[9]*len(p))>.5
    brows&=(G(skinish,4)>.35)|bool(s.get('cover',s.get('keep')));hold|=brows&known
    far=cv2.distanceTransform(cv2.copyMakeBorder(hold,1,1,1,1,cv2.BORDER_CONSTANT,value=0),cv2.DIST_L2,5)[1:-1,1:-1]/K;reach=ss(.4,s.get('fade',4),far)*np.maximum(ss(.10,.36,n[...,2]),G(eyes|brows,2))*known
    if s.get('contour'):p=np.array(s['contour'],float);reach=np.where(b.poly(curve(np.concatenate([p,p[:1]]),6),.05)>.5,1,0)*known;reach=ss(.3,s.get('fade',4),cv2.distanceTransform(cv2.copyMakeBorder(reach.astype('u1'),1,1,1,1,cv2.BORDER_CONSTANT,value=0),cv2.DIST_L2,5)[1:-1,1:-1]/K)*known
    lo=s.get('chinline');reach=reach*(ss(0,3,b.gy-(lo[0]+lo[1]*np.abs(b.gx-lo[2])**2)) if lo else 1);return b,im,base,reach,ids,z,relief_(parts,s,box,z,b),(eyes|brows|(np.abs(b.gx-mx)<mw+5)&(np.abs(b.gy-my)<(12 if 'relief_mouth' not in s else 24)))
def paint(b,base,s,mood='rest',lips=None,shut=0,brows=True):
    im=base.copy();ey,br=MOODS[mood];own=s.get('moods',{}).get(mood);ey,br=({**ey,**own[0]},{**br,**own[1]}) if own else (ey,br)
    for c,r,col,a in s.get('blush',[]):im=lay(im,np.exp(-2.2*(((b.gx-c[0])/r[0])**2+((b.gy-c[1])/r[1])**2)),bgr(col),a)
    im=nose(b,im,s)
    for e in s['eyes']:im=eye(b,im,e,s,shut=shut,**ey) if shut==0 else eye(b,im,e,s,shut=shut)
    if brows:
        for p in s['brow']:im=brow(b,im,p,s['browmm'],s,**br)
    if s.get('scar'):   # an old cut, over brow and cheek, not over the eye: pale, thin at both ends
        q=s['scar'];x,y,rx,ry=q['eye'];m=b.stroke(q['line'],[.3,1.5,1.9,1.9,1.7,1.2,.3],.12);m=m*(np.hypot((b.gx-x)/rx,(b.gy-y)/ry)>1);im=lay(im,m,A(150,170,214),.72)
    if lips:im=mouth(b,im,s,lips)
    return im
def firm(parts,s):
    # the chin of these nets hangs on the neck by a third: whenever the head nods, the edge of the jaw breaks into teeth. Corners of the jaw that are the head's for more than half become all
    # its own (cast-life.js does the same to the loaded body, by these numbers); the throat keeps its hold.
    y0,y1=s.get('jaw',(1,0));out=None
    for q in parts:
        y=q.P[:,1]*1000;w=np.maximum(q.hw,ss(.5,.68,q.hw));m=(y>y0)&(y<y1)&(w>q.hw+.01);ix=np.flatnonzero(m)
        if not len(ix):continue
        w=np.round(w,2);h=q.J==q.head;k=((1-w)/np.maximum(1-q.hw,1e-6))[:,None];W=np.where(h,0,q.W*k);W[np.arange(len(W)),h.argmax(1)]=np.where(h.any(1),w,W[np.arange(len(W)),h.argmax(1)]);q.W=np.where(m[:,None],W,q.W);q.hw=np.where(m,w,q.hw);out=dict(of=len(q.P),i=ix.tolist(),w=np.round(w[ix],2).tolist())
    return out
def round_eyes(parts,s,bx,R_,cy):
    # over hollows whose folds run through the iris: a net of its own for each half (lids.py smooth)
    q_=L.K;L.K=10;O=[[],[],[],[],[]];off=0;m=round(s['mid'],1);e=sorted(s['eyes'],key=lambda e:e['up'][0][0])
    for h,o in zip(((bx[0],m,bx[2],bx[3]),(m,bx[1],bx[2],bx[3])),e):
        P,N,U,I,Wt=L.smooth(parts,s,h,o,nx=14,ny=9);U=np.stack([(P[:,0]-bx[0])/(bx[1]-bx[0]),(bx[3]-P[:,1])/(bx[3]-bx[2])],1)
        for c,v in zip(O,(P,N,U,I+off,Wt)):c.append(v)
        off+=len(P)
    L.K=q_;P,N,U,I,Wt=map(np.concatenate,O);bad=~(np.linalg.norm(np.nan_to_num(N),axis=1)>.5);N=np.where(bad[:,None],[0,0,1],np.nan_to_num(N));return P,N/np.linalg.norm(N,axis=1,keepdims=True),U.clip(0,1),I,Wt
def round_the_eyes(r,s,px,py):
    # near the eyes alone: whose brows stand out of the face as hair does (Jeffrey's), keeps them as they are
    bb=Board(r);al=np.zeros(bb.gx.shape,'f4')
    for e in s['eyes']:c=np.array(e['up']+e['low']);cx,cy=(c[:,0].min()+c[:,0].max())/2,(c[:,1].min()+c[:,1].max())/2;al=np.maximum(al,1-ss(.84,1,((np.abs(bb.gx-cx)/((c[:,0].max()-c[:,0].min())/2+px))**2.6+(np.abs(bb.gy-cy)/((c[:,1].max()-c[:,1].min())/2+py))**2.6)**(1/2.6)))
    return al
def person(k):
    s={**{q:v for q,v in PEOPLE[k].items() if q in('eyes','mats','smooth','open','near','picture')},**LOOKS[k]};s['eyes']=[{**e,'iris':i} for e,i in zip(s['eyes'],s['iris'])];parts=load(k);jaw=firm(parts,s);box=s['box'];b,old,base,reach,ids,z,over,spots=ground(parts,s,box);x0,x1,y0,y1=box
    a=np.array([p for e in s['eyes'] for p in e['up']+e['low']]);bw=np.array([p for q in s['brow'] for p in q]);ex=(max(x0,min(a[:,0].min(),bw[:,0].min())-6),min(x1,max(a[:,0].max(),bw[:,0].max())+6));boxes=dict(base=box,eyes=(*ex,a[:,1].min()-7,min(y1,bw[:,1].max()+13)),lid=(a[:,0].min()-6,a[:,0].max()+6,a[:,1].min()-5,a[:,1].max()+5.5))
    mx,my,mw=s['mouth'];f=mw/22;boxes['mouth']=(mx-mw-7,mx+mw+7,my-19*f,my+9*f+1)
    boxes={r:tuple(round(v*K)/K for v in (max(x0,q[0]),min(x1,q[1]),max(y0,q[2]),min(y1,q[3]))) for r,q in boxes.items()};cut=lambda q,r:q[int(round((y1-r[3])*K)):int(round((y1-r[2])*K)),int(round((r[0]-x0)*K)):int(round((r[1]-x0)*K))];edge=lambda r,g:(lambda bb:ss(0,g,np.minimum.reduce([bb.gx-r[0],r[1]-bb.gx,bb.gy-r[2],r[3]-bb.gy])))(Board(r))
    cells={};pics=[];flat=paint(b,base,s,'rest','rest');only=s.get('over',False)
    own_=s.get('evenlight',False);based=not only or own_   # evenlight: the painted face itself on the sheet, for the light on it alone: its big facets cut the cheeks across
    if own_:
        for c_,r_ in s.get('wipe',[]):w_=ss(1.,.7,np.hypot((b.gx-c_[0])/r_[0],(b.gy-c_[1])/r_[1]))[...,None];old=(old*(1-w_)+base*w_).astype('f4')
    if own_:pics.append(('base','rest',np.dstack([np.where(np.isfinite(z)[...,None],old,base),reach*255])))
    elif only:boxes.pop('base')
    else:pics.append(('base','rest',np.dstack([flat,reach*255])))
    if s.get('moves'):
        whole=np.where(np.isfinite(z)[...,None],old,base).astype('f4');few=reach*round_them(b,s);brows_=few*(1-(opening(b,s)>.001))   # eyes that do not change stay the face's own
        for m,v in MOVES.items():r=boxes['eyes'];q=cut(bend(b,whole,s,**v),r);pics.append(('eyes',m.rstrip('_'),np.dstack([q,cut(few if v.get('low') or v.get('look') else brows_,r)*edge(r,2.5)[:q.shape[0],:q.shape[1]]*255])))
    for m in(('rest',) if s.get('open') else ())+(('smile','worried','angry','surprised') if not s.get('moves') else ()):r=boxes['eyes'];lone=s.get('eyesonly',False);q=cut(paint(b,base,s,m,brows=not lone),r);pics.append(('eyes','open' if m=='rest' else m,np.dstack([q,(round_the_eyes(r,s,3,3.4)[:q.shape[0],:q.shape[1]] if lone else 1)*cut(reach,r)*edge(r,2.5)[:q.shape[0],:q.shape[1]]*255])))
    if only:
        # a face that is drawn well stays as it is, and so do the lids that lids.py cut out of it (OUT/lids/): here are only its expressions, and the mouth on one net with theirs
        lidd=json.load(open(OUT+f'lids/{k}.json'));op=cv2.imread(OUT+f'lids/{k}.png',-1);oh,ow=op.shape[:2];boxes.pop('lid')
        for n in('low','half','closed'):c=lidd['cells']['eyes']['lid-'+n];x,y,w,h=(int(round(v)) for v in(c[0]*ow,c[1]*oh,c[2]*ow,c[3]*oh));pics.append(('lid','lid-'+n,op[y:y+h,x:x+w].astype('f4')))
    for n,v in(('low',.34),('half',.68),('closed',1.)) if not only else ():
        r=boxes['lid'];q=cut(paint(b,base,s,shut=v,brows=False),r);bb=Board(r);al=np.zeros(q.shape[:2],'f4')
        for e in s['eyes']:c=np.array(e['up']+e['low']);cx,cy=(c[:,0].min()+c[:,0].max())/2,(c[:,1].min()+c[:,1].max())/2;al=np.maximum(al,1-ss(.86,1,((np.abs(bb.gx-cx)/((c[:,0].max()-c[:,0].min())/2+5.5))**3+(np.abs(bb.gy-cy)/((c[:,1].max()-c[:,1].min())/2+5))**3)**(1/3))[:q.shape[0],:q.shape[1]])
        pics.append(('lid','lid-'+n,np.dstack([q,al*np.maximum(cut(reach,r),0)*255])))
    for m in VOICE:r=boxes['mouth'];q=cut(paint(b,base,s,lips=m) if not(m=='smile' and only and s.get('grin')) else np.where(np.isfinite(z)[...,None],old,base).astype('f4'),r);pics.append(('mouth',m,np.dstack([q,cut(reach,r)*edge(r,2.2)[:q.shape[0],:q.shape[1]]*255])))
    # The sheet covers only what is drawn otherwise than the face under it (user 2026-12-26: "컷씬에서 눈이나 입에 이상한 얼룩이 달려있음"): a patch of skin over skin is a stain as soon as one of
    # the two is a shade off. One outline for all drawings of a part, so that nothing of the last one looks out from under the next.
    covers={};under=old.astype('f4') if only else flat;under=np.where(np.isfinite(z)[...,None],under,base)
    for part in('eyes','mouth')+(() if only else ('lid',)):
        u_=cut(under,boxes[part]);ch=np.zeros(u_.shape[:2],'f4')
        for q_ in pics:
            if q_[0]==part and q_[1]!='open':ch=np.maximum(ch,(np.abs(G(q_[2][...,:3],.6)-G(u_,.6)).max(-1)>5)*(q_[2][...,3]>8))
        ch=cv2.morphologyEx(ch.astype('u1'),cv2.MORPH_OPEN,np.ones((3,3)));few_=np.ones_like(ch) if part=='eyes' and s.get('moves') else ss(s.get('soft_out',2.2),.5,cv2.distanceTransform(1-ch,cv2.DIST_L2,5)/K)
        if not (part=='eyes' and s.get('open')):covers[part]=(few_>.002)&(max(((q_[2][...,3]>1) for q_ in pics if q_[0]==part and q_[1]!='open'),key=lambda m:m.sum()))
        for n_,q_ in enumerate(pics):
            if q_[0]==part and q_[1]!='open':p_=q_[2].copy();p_[...,3]*=few_;p_[...,:3]=np.where(((np.abs(q_[2][...,:3]-u_).max(-1)<=5)&(cv2.distanceTransform(1-ch,cv2.DIST_L2,5)/K>.8))[...,None],u_,p_[...,:3]);pics[n_]=(q_[0],q_[1],p_)
    # to look at: painted, the sheet on it, each expression with its mouth, words
    was=np.where(np.isfinite(z)[...,None],old,120).astype('f4');on=lambda q,a_:was*(1-a_[...,None])+q*a_[...,None];look=[was,on(flat,reach) if not only else was]+([on(bend(b,np.where(np.isfinite(z)[...,None],old,base).astype('f4'),s,**v),few) for v in MOVES.values()] if s.get('moves') else [on(paint(b,base,s,m,m),reach) for m in('smile','worried','angry','surprised')])+[on(paint(b,base,s,lips=m),reach) for m in'AEO']+[on(paint(b,base,s,lips='rest',shut=v),reach) for v in((.34,.68,1.) if not only else ())]
    while len(look)%4:look.append(was*0)
    q=cv2.resize(np.vstack([np.hstack(look[i:i+4]) for i in range(0,len(look),4)]),None,fx=.48,fy=.48,interpolation=cv2.INTER_AREA);os.makedirs(OUT,exist_ok=True);cv2.imwrite(OUT+f'look-{k}.jpg',q.clip(0,255).astype('u1'))
    # the atlas: rows, within 512
    oh_=.28 if not only else pics[[p[1] for p in pics].index('lid-half')][2].shape[0]/pics[[p[1] for p in pics].index('lid-half')][2].shape[1];ne=(sum(p[0]=='eyes' for p in pics)+1)//2
    W=512;P=min(PX,252/max(boxes[r][1]-boxes[r][0] for r in('base','eyes') if r in boxes))
    while True:
        ld=boxes.get('lid') or (0,s.get('lidw',150),0,s.get('lidw',150)*oh_);boxes_=dict(boxes,lid=ld);sizes=dict(base=1,eyes=1,lid=min(1,166/P/(ld[1]-ld[0])),mouth=min(s.get('mouthmost',1.35),s.get('mouthpx',80)/P/(boxes['mouth'][1]-boxes['mouth'][0])));size=lambda r:(int((boxes_[r][1]-boxes_[r][0])*P*sizes[r]/2)*2,int(round((boxes_[r][3]-boxes_[r][2])*P*sizes[r]/2))*2)
        bw_,bh=size('base') if based else (0,0);ew,eh=size('eyes');lw,lh=size('lid');mw_,mh=size('mouth');y1_=max(bh,mh*(3 if based else 2)+8)+4;H=int(np.ceil((y1_+ne*(eh+4)+lh+4)/4)*4)
        if H<=512:break
        P*=.985
    at={};n_=dict(eyes=0,lid=0,mouth=0)
    for r,n,p in pics:
        i=n_.get(r,0);n_[r]=i+1;at[r,n]=(0,0) if r=='base' else (256+(i%3)*(mw_+4),i//3*(mh+4)) if r=='mouth' and based else ((i%5)*(mw_+4),i//5*(mh+4)) if r=='mouth' else ((i%2)*256,y1_+i//2*(eh+4)) if r=='eyes' else (i*(lw+4),y1_+ne*(eh+4))
    A_=np.zeros((H*FINE,W*FINE,4),'u1');A_[...,:3]=np.median(base.reshape(-1,3),0).astype('u1')
    for r,n,p in pics:
        w,h=size(r);x,y=at[r,n];x+=2;y+=2;g_=2*FINE;p=bleed(p);p=cv2.resize(p,(w*FINE,h*FINE),interpolation=cv2.INTER_AREA if p.shape[1]>w*FINE else cv2.INTER_CUBIC);q=cv2.copyMakeBorder(p.clip(0,255).round().astype('u1'),g_,g_,g_,g_,cv2.BORDER_REPLICATE);q[:g_,:,3]=q[-g_:,:,3]=0;q[:,:g_,3]=q[:,-g_:,3]=0;A_[y*FINE-g_:(y+h)*FINE+g_,x*FINE-g_:(x+w)*FINE+g_]=q;cells.setdefault(r,{})[n]=[round(x/W,5),round(y/H,5),round(w/W,5),round(h/H,5)]
    cv2.imwrite(OUT+k+'.png',A_)
    # nets: the face's own triangles in each box, the light on them as on one round face (over a face that stays as it is: as on that)
    sheets={};cx,cy=s['mid'],(y0+y1)/2;R_=s.get('round',120)
    for r,bx in boxes.items():
        if r=='eyes' and s.get('smooth') and not s.get('moves'):sheets[r]=round_eyes(parts,s,bx,R_,cy);continue
        if s.get('moves') and r in('eyes','mouth'):sheets[r]=L.drape(parts,s,bx,covers[r],K,*((np.where(cv2.dilate((opening(Board(bx),s)>.01).astype('u1'),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(45,37)))>0,0,s['relief']),s.get('step',3.1)) if r=='eyes' else (s['relief_mouth'],4.2)));continue
        i0,i1=int(round((y1-bx[3])*K)),int(round((y1-bx[2])*K));j0,j1=int(round((bx[0]-x0)*K)),int(round((bx[1]-x0)*K));m=np.stack([(ids[...,0]>=0)&(reach>.01),(over[...,0]>=0)&(reach>.01)&spots])[:,i0:i1,j0:j1];m=m&(cv2.dilate(covers[r].astype('u1'),np.ones((5,5)))>0)[None,:m.shape[1],:m.shape[2]] if r in covers else m;sub=np.stack([ids,over])[:,i0:i1,j0:j1];O=[[],[],[],[],[]];off=0
        for pi in np.unique(sub[m][:,0]):
            q=parts[pi];o=clip(q,q.F,bx,np.unique(sub[m&(sub[...,0]==pi)][:,1]),s.get('lift_'+r,s.get('lift',.35)))
            for c,v in zip(O,(o[0],o[1],o[2],o[3]+off,o[4])):c.append(v)
            off+=len(o[0])
        Pn,N,U,I,Wt=map(np.concatenate,O);N=N if only and not own_ else np.stack([(Pn[:,0]-cx)*s.get('turn',.75),(Pn[:,1]-cy)*.45,np.full(len(Pn),R_)],1);N/=np.linalg.norm(N,axis=1,keepdims=True);sheets[r]=(Pn,N,U,I,Wt)
    if only:lidnet=lidd['sheets']['eyes']
    q0=next(p for p in parts if p.id==parts[ids[ids[...,0]>=0][0,0]].id);hd=q0.head;flesh=min(float(v[4][:,hd].min()) for v in sheets.values())<.97 or bool(only and lidd.get('joints'));used=[];out={}
    if flesh:used=sorted({int(j) for v in sheets.values() for j in np.flatnonzero(v[4].max(0)>.02)})
    for r,(Pn,N,U,I,Wt) in sheets.items():
        p,n=Pn/1000,N
        if not flesh:p=(np.c_[p,np.ones(len(p))]@q0.ib.T)[:,:3];n=N@np.linalg.inv(q0.ib[:3,:3]);n/=np.linalg.norm(n,axis=1,keepdims=True)
        out[r]=dict(p=[float('%.4g'%v) for v in p.ravel()],n=np.round(n,2).ravel().tolist(),u=np.round(U,4).ravel().tolist(),i=np.asarray(I).ravel().tolist())
        if flesh:w=Wt[:,used];top=np.argsort(-w,1)[:,:4];top=np.pad(top,((0,0),(0,4-top.shape[1])));v=np.take_along_axis(w,top,1);v[:,w.shape[1]:]=0;v/=v.sum(1,keepdims=True);out[r].update(j=top.ravel().tolist(),w=np.round(v,3).ravel().tolist())
    if own_ and not flesh:
        ph=np.array(lidnet['p']).reshape(-1,3);pb=(np.c_[ph,np.ones(len(ph))]@np.linalg.inv(q0.ib).T)[:,:3]*1000;nb=np.stack([(pb[:,0]-cx)*s.get('turn',.75),(pb[:,1]-cy)*.45,np.full(len(pb),R_)],1);nb=(nb/np.linalg.norm(nb,axis=1,keepdims=True))@np.linalg.inv(q0.ib[:3,:3]);nb/=np.linalg.norm(nb,axis=1,keepdims=True);lidnet=dict(lidnet,n=np.round(nb,2).ravel().tolist())
    if only:
        # the lids' own net, held by the same list of joints
        out['lid']=dict(lidnet);own=lidd.get('joints')
        if own and not flesh:raise SystemExit(k+': lids are skinned, the rest is not')
        names=[q0.joints[j] for j in used]
        if own:
            names+=[n for n in own if n not in names];out['lid']['j']=[names.index(own[j]) for j in lidnet['j']]
        elif flesh:raise SystemExit(k+': the rest is skinned, lids are not')
        used=[q0.joints.index(n) for n in names]
    d=dict(cells=cells,sheets=out,**({'rest':'open'} if s.get('open') else {}),**({'jaw':jaw} if jaw else {}))
    if flesh:d['joints']=[q0.joints[j] for j in used]
    json.dump(d,open(OUT+k+'.json','w'),separators=(',',':'),allow_nan=False);print(k,'atlas',W,H,{r:len(v['i'])//3 for r,v in out.items()},'triangles',os.path.getsize(OUT+k+'.json'),'bytes','flesh' if flesh else 'head')
if __name__=='__main__':
    for k in sys.argv[1:]:person(k)
