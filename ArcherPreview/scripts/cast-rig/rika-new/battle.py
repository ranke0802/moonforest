# battle.py : her faces of the fight, by the same hand as faces.py (nothing is added to her but an open mouth and two faint lines between the brows): focus, shout, roar (the fourth cut), teeth, effort, and
# ease (half of focus: on the way back to her calm face).
#   python3 battle.py [names,] [out.jpg]
# The mouths of shout and roar are drawn as they lie on the shut face; jaw.js then lets the chin down and the drawing opens with it (OPEN: rows of the picture that the chin adds, for the preview).
import numpy as np,cv2,sys,os
import faces as F
from faces import Y,XX,G,N
M=F.M;DR=M.DR;A=DR.A;ss=M.ss
# Face B has her lashes painted anew (paintb.py), over her right eye up to four points higher than the edge that faces.py read off the paint before: what stood over that edge did not go down with the lid, it was drawn out
# into black spikes on a shut eye (seen 2026-12-30). The edge is the painted one, and what a shut eye is made of is cleaned along it.
import paintb as PB
if os.environ.get('FACE','B')=='B':
    for e_,p_ in zip(F.K['eyes'],PB.EYES):e_['top']=[(x_,y_-2.) for x_,y_ in p_['lash_up']]
    F.SHUT=F.shut_source()
# A shout is no laugh: its upper lip is an arch, the corners hang lower than its middle, and it is as wide below as above (a laugh is straight above and round below). bell: such an outline.
# clenched: teeth set, both rows, a thin line between them.
M.SHAPES.update({
 'shout':dict(width=.62,tall=.40,most=.12,over=.42,corner=-.10,bell=1.,teeth=1,tongue=.9),
 'roar':dict(width=.76,tall=.42,most=.16,over=.40,corner=-.13,bell=1.,teeth=1,tongue=1),
 'teeth':dict(width=.74,tall=.24,most=.06,over=.50,corner=-.16,clenched=1),
 'effort':dict(width=.54,tall=.24,most=.05,over=.50,corner=-.12,clenched=1)})
_lines,_paint=M.lines,M.paint
def lines(v,mouth,wide,fit=1.):
    f=M.SHAPES[v];mw=mouth[2];a=mw*f['width'];H=min(2*a*f['tall'],f.get('most',9)*wide)*fit;u=H*f['over'];o=H-u;c=f['corner']*mw;C=M.curve
    if f.get('bell'):
        top=C([(-a,c),(-a*.86,c*.45+u*.42),(-a*.56,u*.90),(-a*.18,u),(0,u*.96),(a*.18,u),(a*.56,u*.90),(a*.86,c*.45+u*.42),(a,c)])
        side=[(a,c),(a*.975,c-(o+c)*.28),(a*.86,c-(o+c)*.62),(a*.60,c-(o+c)*.90),(a*.29,-o*.995)];low=C(side+[(0,-o)]+[(-x,y) for x,y in side[::-1]]);return top,low,a,u,o
    if f.get('clenched'):
        # a flat hexagon with soft corners: lips drawn back
        top=C([(-a,c),(-a*.78,c*.2+u*.62),(-a*.40,u*.98),(0,u*.92),(a*.40,u*.98),(a*.78,c*.2+u*.62),(a,c)]);side=[(a,c),(a*.80,c*.6-o*.62),(a*.44,-o*.98)];low=C(side+[(0,-o)]+[(-x,y) for x,y in side[::-1]]);return top,low,a,u,o
    return _lines(v,mouth,wide,fit)
def paint(ground,box,mouth,skin,v,wide=140,tilt=0,fit=1.):
    f=M.SHAPES[v]
    if not f.get('clenched'):return _paint(ground,box,mouth,skin,v,wide,tilt,fit)
    b=M.Board(box);im=np.asarray(ground,'f4').copy();im=cv2.resize(im,(b.w,b.h),interpolation=cv2.INTER_CUBIC) if im.shape[:2]!=(b.h,b.w) else im;R=M.place(mouth,tilt);top,low,a,u,o=lines(v,mouth,wide,fit);T=M.tones(skin);K=DR.K;W=.0080*wide
    hole=b.poly(R(np.concatenate([top,low])));x=(b.gx-mouth[0])/a;ins=np.zeros_like(im)+T['teeth'];ins=ins*(1-.50*np.clip((np.abs(x)-.42)/.58,0,1)[...,None]**1.4*A(1.05,1.02,.9))      # in the shade towards the corners
    # where the rows meet
    mid=[(q,(u-o)*.5-.10*W+f['corner']*mouth[2]*.75*abs(q/a)**2.2) for q in np.linspace(-a*.93,a*.93,13)];ins=M.lay(ins,b.stroke(R(mid),[.22*W,.42*W,.46*W,.42*W,.22*W],.12),T['dark']*.72+T['teeth']*.28,.80)
    # under the upper lip the teeth lie in its shade
    y=(b.gy-mouth[1]);q=np.interp(b.gx-mouth[0],top[:,0],top[:,1]);ins=ins*(1-.20*np.exp(-np.maximum(q-y,0)/(.55*W))[...,None]*A(1.1,1.05,.8));im=M.lay(im,hole,ins)
    im=M.lay(im,b.stroke(R(top[::6]),[.45*W,W*.95,W,W*.95,.45*W],.1),T['line'],.97);im=M.lay(im,b.stroke(R(low[::6]),[.45*W,W*.62,W*.70,W*.62,.45*W],.1),T['line'],.88);g=.018*wide;return M.lay(im,b.stroke(R([(-a*.5,-o-g*.80),(0,-o-g),(a*.5,-o-g*.80)]),[.2,W,.2],.42),T['under'],.42)
M.lines,M.paint=lines,paint
def frown(im,k):
    # two faint strokes at the inner ends of the brows, out of the skin's own shade
    xm=(F.K['brows'][0][-1][0]+F.K['brows'][1][0][0])/2;m=np.zeros((N*2,N*2),'f4')
    for s in(-1,1):
        p=np.array([(xm+s*27,303),(xm+s*24,318),(xm+s*24.5,333),(xm+s*28,345)],float);w=[1.2,3.4,3.0,.8]
        t=np.linspace(0,1,40);q=np.stack([np.interp(t,np.linspace(0,1,4),p[:,i]) for i in(0,1)],1);q=cv2.GaussianBlur(q.astype('f4'),(1,0),0) if False else q
        for (x,y),r in zip(q,np.interp(t,np.linspace(0,1,4),w)):cv2.circle(m,(int(x*2*8),int(y*2*8)),int(r*8),1.,-1,cv2.LINE_AA,3)
    m=cv2.resize(G(m,2.2),(N,N),interpolation=cv2.INTER_AREA)[...,None]*k;return im*(1-m)+im*np.array((.74,.76,.88),'f4')*m
def brows(im,inner=0,outer=0,shift=0):
    # like faces.py brows(), for ways longer than a brow is thick: the brow goes down as it is, the skin over it stretches, what lies between it and the fold gives way; fold and lashes stay
    if min(inner+shift,outer+shift,shift)>-12:return _brows(im,inner,outer,shift)
    sy=Y.copy();t=np.arange(N,dtype='f4');h=np.zeros((N,N),'f4');[cv2.fillPoly(h,[np.array(q)],1.) for q in F.K['hair']];h=1-np.clip(G(h,5)*1.6,0,1)
    for line,e in zip(F.K['brows'],F.K['eyes']):
        a,b=line[0][0],line[-1][0];mid=F.curve(line);fold=F.curve(e['fold']);out=e['out'];th=F.K['thick']+2
        for x in range(a-70,b+71):
            q=np.clip(((x-a)/(b-a)-.5)*2*out,-1.15,1.15);D=-(shift+inner*F.S(.45,-1,q)+outer*F.S(-.3,1,q))*np.exp(-(max(0,a-x,x-b)/30)**2)*(1-F.S(.42,.86,q))   # (its outer end lies in the hair and stays)
            m=mid[int(np.clip(x,a,b))];fo=max(fold[int(np.clip(x,e['fold'][0][0],e['fold'][-1][0]))]-5,m+th+12);D=min(D,fo-(m+th)-7);r=[m-118,m-th,m+th,fo]
            f=np.interp(t,r,[r[0],r[1]+D,r[2]+D,fo]);f[t<r[0]]=t[t<r[0]];f[t>fo]=t[t>fo];sy[:,x]=np.interp(t,np.maximum.accumulate(f+t*1e-5),t)
    return F.X.warp(im,XX,Y+(sy-Y)*h)
_brows=F.brows;F.brows=brows
F.P.update({
 'focus':dict(up=.15,lo=.12,tilt=-.7,inner=-20,outer=4,shift=-5,corner=-7,mid=-2,wide=.90),
 'ease':dict(up=.08,lo=.06,tilt=-.6,inner=-9,outer=2,shift=-2,corner=-2,mid=-1,wide=.96),
 'shout':dict(up=.17,lo=.17,tilt=-1.5,inner=-34,outer=6,shift=-10,say='shout',frown=.7),
 'roar':dict(up=.16,lo=.26,tilt=-2.0,inner=-46,outer=12,shift=-13,say='roar',frown=1),
 'teeth':dict(up=.38,lo=.34,tilt=-.6,inner=-38,outer=2,shift=-16,say='teeth',frown=1),
 'effort':dict(up=.27,lo=.24,tilt=-.8,inner=-30,outer=4,shift=-12,say='effort',frown=.6)})
F.EYES=tuple(F.EYES)+('frown',)
_make=F.make
def make(name,part=None):
    if name not in NAMES:return _make(name,part)
    q=F.P[name];k=q.get('frown',0) if not part or 'frown' in part else 0;base,src=F.BASE,F.SHUT
    # the two lines under everything: the brows then come down before them. And without the little hairs over the ends of the lashes: they came along as crumbs
    F.SHUT=frown(src,k) if k else src;F.BASE=F.SHUT if not part or 'up' in part else base
    try:return _make(name,part)
    finally:F.BASE,F.SHUT=base,src
F.make=make
NAMES=['focus','shout','roar','teeth','effort','ease']
OPEN=dict(shout=26,roar=44,teeth=5,effort=4)
def drop(im,rows):
    # the chin down by so many rows, seen from the front (a preview of jaw.js)
    xm,ym,hw=F.K['mouth'];sy=np.zeros((N,N),'f4');t=np.arange(N,dtype='f4')
    for x in range(N):
        d=abs(x-xm)/hw;g=3+S_(.45,1.7,d)*75;near=1-S_(1.4,3.4,d);f=t+rows*S_(ym-g,ym+g,t)*near*(1-S_(885,1000,t));sy[:,x]=np.interp(t,np.maximum.accumulate(f),t)
    return F.X.warp(im,XX,sy)
def S_(a,b,v):t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
if __name__=='__main__':
    names=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1] else NAMES;to=sys.argv[2] if len(sys.argv)>2 else '/home/claude/rikaface/pics/battle-flat.jpg'
    im,z,_,_=F.V.seen(F.MODEL);hair=(z>np.nan_to_num(F.OWN[1],nan=-9)+.0008)|~np.isfinite(F.OWN[1])
    def over(o):r=np.ascontiguousarray(o).astype('u1').copy();r[hair]=im[hair];return np.ascontiguousarray(r[190:960,120:900])
    r=[over(F.BASE)]+[over(drop(F.make(n),OPEN.get(n,0))) for n in names];c=int(os.environ.get('C','4'))
    for q,n in zip(r,['rest']+names):cv2.putText(q,n,(8,30),0,1,(40,40,160),2)
    r+=[np.full_like(r[0],240)]*(-len(r)%c);f=float(os.environ.get('SC','.6'));cv2.imwrite(to,cv2.resize(np.vstack([np.hstack(r[i:i+c]) for i in range(0,len(r),c)]),None,fx=f,fy=f,interpolation=cv2.INTER_AREA),[1,93])
