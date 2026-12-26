# paint.py : the coachman's two pictures painted over for a near camera: face-clean.png (skin alone), face.png (with brows, eyes and mouth), body.png.
import sys,os;R='/home/claude/ranke0802/moonforest/ArcherPreview/scripts/cast-rig/castfaces';sys.path.insert(0,R);os.environ['CAST_DUMP']='/home/claude/npcfaces/d'
import numpy as np,cv2,draw as D
from scipy.ndimage import gaussian_filter
from draw import Board,lay,bgr,G,ss,A,K,LOOKS,PEOPLE
OUT='/home/claude/gunta/';Z=np.load(OUT+'bake.npz');src=cv2.imread('/home/claude/npcfaces/d/driver/tex1.png').astype('f4');body=cv2.imread('/home/claude/npcfaces/d/driver/tex0.png').astype('f4')
MID=1.;EY=1558.5;P=Z['pb']*1000;ok=np.isfinite(P[...,0])
def near_fill(a,m):
    _,lab=cv2.distanceTransformWithLabels((~m).astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);iy,ix=np.where(m);t=np.zeros(lab.max()+1,int);t[lab[m]]=np.arange(len(iy));return a[iy[t[lab]],ix[t[lab]]]
P=near_fill(P,ok);x,y,z=P[...,0]-MID,P[...,1],P[...,2]
# ---- hair and skin apart; hair painted on the skin's net gets a round, pointed edge instead of saw teeth
sat=G(src[...,2]-src[...,0],1.);hair=(sat<44)&(y>EY-52)&~((np.abs(np.abs(x)-36)<27)&(np.abs(y-EY)<24));hair=cv2.morphologyEx(hair.astype('u1'),cv2.MORPH_OPEN,np.ones((9,9)));h=ss(.40,.60,G(hair,5));
lum=src@A(.114,.587,.299);skin0=np.median(src[(h<.02)&(np.abs(x)<45)&(y<EY-20)&(y>EY-60)&ok],0);print('skin',skin0)
# ---- the skin: its own broad tones, without lines and features
bad=(h>.02)|(np.abs(src-cv2.blur(src,(61,61))).max(-1)>9)|((np.abs(np.abs(x)-36)<32)&(np.abs(y-EY-4)<26))|((np.abs(x)<42)&(np.abs(y-(EY-64))<9));bad=cv2.dilate(bad.astype('u1'),np.ones((9,9)))>0
w=(~bad).astype('f4');base=np.zeros_like(src);acc=np.zeros(src.shape[:2],'f4')
for sg in(12,30,70,160):
    g=G(w,sg);v=G(src*w[...,None],sg)/np.maximum(g,1e-4)[...,None];k=np.clip(g/.25,0,1)*(1-acc);base+=v*k[...,None];acc+=k
base+=skin0*(1-acc)[...,None];base=base*.45+skin0*.55;s=base*A(.985,.99,1.012)
def blob(c,r,p=2.2):return np.exp(-p*(((x-c[0])/r[0])**2+((y-EY-c[1])/r[1])**2))
def tone(m,col,a):
    global s;m=np.clip(m,0,1)[...,None]*a;c=bgr(col);s=s*(1-m)+s*(c/skin0)*m
two=lambda c,r,p=2.2:blob((-c[0],c[1]),r,p)+blob(c,r,p)
# flat, as Elena is painted: one skin colour; one step of shade with an edge to it, the same on both pictures wherever a place is the same, so that no seam shows between face, ear and neck.
def shade(X,Y_,Z_):
    jaw=1449+.57*np.maximum(115-Z_,0)-.0016*np.maximum(np.abs(X)-20,0)**2*0;return np.maximum(ss(1.6,-1.6,Y_-jaw),ss(-1.5,1.5,Y_-(1602+.10*np.abs(X))))
SK=skin0*A(1.0,.99,1.0);STEP=A(.80,.845,.90)
s=np.broadcast_to(SK,src.shape).astype('f4').copy();s=s*(1-shade(x,y,z)[...,None]*(1-STEP))
edge_=lambda f,w:ss(-w,w,f)
side=edge_(np.minimum.reduce([x-(3.4+.05*np.maximum(-(y-EY),0)+.030*np.maximum(y-EY+40,0)**1.45),(9.0+.13*np.maximum(-(y-EY),0))-x,(y-EY)+45,-(y-EY)-2]),.7);s=s*(1-side[...,None]*.42*(1-STEP))     # one side of the nose
s=s*(1-edge_(1-np.hypot(x/12.5,(y-EY+52.4)/2.6),.16)[...,None]*.8*(1-STEP))      # under its tip
s=s*(1-edge_(1-np.hypot(x/13,(y-EY+77)/2.7),.16)[...,None]*.7*(1-STEP))      # under the lower lip
tone(two((43,-25),(20,10),1.6),'cf8f74',.30);tone(blob((0,-39),(11,8),1.8),'cf8f74',.22)
tone(ss(-50,-64,y-EY-.0045*x*x)*ss(66,40,np.abs(x))*(1-shade(x,y,z)),'b7a294',.24)     # he shaved yesterday
# lines: each a soft shade with a thin line in it, broad in the middle, gone at both ends
box=(-100+MID,100+MID,1432,1634);b=Board(box);L=np.zeros((b.h,b.w,3),'f4');La=np.zeros((b.h,b.w),'f4');So=np.zeros((b.h,b.w),'f4')
def line(p,wd,a,soft=0,sw=4.):
    global La,So;p=[(q[0]+MID,q[1]+EY) for q in p];n=9;La=np.maximum(La,b.stroke(p,wd*np.sin(np.linspace(.12,np.pi-.12,n))**.8,.2)*a)
    if soft:So=np.maximum(So,G(b.stroke(p,sw*np.sin(np.linspace(.2,np.pi-.2,n)),.4),1.3*K)*soft)
for m in(-1,1):
    line([(m*21,-47),(m*28.5,-54),(m*34.5,-61),(m*36.5,-68)],1.2,.50)      # from the wing of the nose round the mouth
    for q in([(58.5,1.5),(65,3.8),(71,7.6)],[(58.5,-3.6),(66,-4.8),(73,-4.2)]):line([(m*u,v) for u,v in q],.9,.42)   # where he laughs
    line([(m*15.4,-41),(m*17.4,-46),(m*15.6,-50.4),(m*12,-51)],1.1,.5)  # wings of the nose
    line([(m*10.4,-50.6),(m*7.2,-48.6),(m*3.6,-50.4)],2.3,.80)            # nostrils
line([(-25,30),(-9,32.2),(9,31),(26,32.6)],1.1,.34);line([(-30,39.4),(-11,41.4),(10,40.2),(29,42)],1.0,.30)
line([(-11,-79.6),(0,-81.4),(11,-79.6)],1.3,.42)
def to_tex(im,bv=0):return cv2.remap(im,((x+MID-b.x0)*K-.5).astype('f4'),((b.y1-y)*K-.5).astype('f4'),cv2.INTER_AREA if 0 else cv2.INTER_LINEAR,borderValue=bv)
la,so=to_tex(G(La,1.2)),to_tex(So);s=s*(1-so[...,None]*.34*A(1.15,.95,.66)*(1-h[...,None]));s=s*(1-(la*(1-h))[...,None])+bgr('7a4a38')*(la*(1-h))[...,None]
# far light and shade as his own shape gives them; a warm bounce in the dark
far,cav=Z['fb'],Z['cb'];sh=np.clip(1-far,0,1)[...,None]
# hair: locks and lights, its shade on the skin under it
noise=lambda f,seed:G(np.random.default_rng(seed).normal(size=src.shape[:2]),f)
st=np.random.default_rng(8).normal(size=(1024,1024)).astype('f4');st=cv2.GaussianBlur(st,(0,0),sigmaX=1.5,sigmaY=26);st/=st.std();st2=cv2.GaussianBlur(np.random.default_rng(9).normal(size=(1024,1024)).astype('f4'),(0,0),sigmaX=5,sigmaY=50);st2/=st2.std()
hc=bgr('847c79')*(1+.05*st2)[...,None]*(1-.35*sh);edge=np.clip(G(h,14)-h,0,1)[...,None];s=s*(1-(edge>.10)*(1-STEP)*.0);s=s*(1-h[...,None])+hc*h[...,None]
s=np.where(ok[...,None],s,near_fill(s,ok));clean=s.clip(0,255);cv2.imwrite(OUT+'face-clean.png',clean.round().astype('u1'))
# ---- the features, drawn as on the sheet, laid on
k='driver';S={**{q:v for q,v in PEOPLE[k].items() if q in('eyes','mats','smooth','open','near')},**LOOKS[k]};S['eyes']=[{**e,'iris':i} for e,i in zip(S['eyes'],S['iris'])]
front=np.zeros((b.h,b.w,3),'f4');
def features(bg):
    im=bg
    for e in S['eyes']:im=D.eye(b,im,e,S)
    for p in S['brow']:im=D.brow(b,im,p,S['browmm'],S)
    return D.mouth(b,im,S,'rest')
# drawn on two grounds: what differs is how much covers
u0=features(np.full((b.h,b.w,3),60.,'f4'));u1=features(np.full((b.h,b.w,3),190.,'f4'));al=1-(u1-u0).mean(-1)/130.;c=(u0-60*(1-al[...,None]))/np.maximum(al,.02)[...,None]
a_=to_tex(G(al,1.))*(1-h);col=to_tex(c.clip(0,255)*1.);f=clean*(1-a_[...,None])+to_tex((c*al[...,None]).clip(0,255))*(1-h[...,None]);cv2.imwrite(OUT+'face.png',np.where(ok[...,None],f,near_fill(f,ok)).clip(0,255).round().astype('u1'))
# ---- the body
Pa=Z['pa'];oa=np.isfinite(Pa[...,0]);Q=near_fill(Pa,oa)*1000;fa,ca,ha=(near_fill(Z[q],oa) for q in('fa','ca','ha'));m=oa.astype('f4');lb=body@A(.114,.587,.299);r_b=G(body[...,2]-body[...,0],1.5)
def bl(v,sg):return G(v*m,sg)/np.maximum(G(m,sg),1e-3)
d1,d2=lb-bl(lb,5),bl(lb,5)-bl(lb,34);r_g=G(body[...,2]-body[...,1],1.2);rat=r_b/np.maximum(lb,30);hairb=ss(.5,.7,ha)*ss(.27,.20,rat)*ss(19,13,r_g)*(Q[...,1]>1440)*ss(1618,1610,Q[...,1])*ss(162,146,lb);hairb=np.clip(G(hairb,1.5),0,1);skh=ss(22,28,r_g)*ss(96,112,lb)*(Q[...,1]<1596)*(Q[...,1]>1390)*(np.abs(Q[...,0])<122)*(Q[...,1]<1596);skh=np.clip(G(cv2.dilate(skh.astype('f4'),np.ones((5,5))),1.2),0,1)*(1-hairb);rest_=ss(.5,.7,ha)*ss(10,15,r_g)*ss(118,104,lb)*(Q[...,1]>1540)*(Q[...,1]<1580)*(np.abs(Q[...,0])>56)*(np.abs(Q[...,0])<92)*(Q[...,2]>-25)*(Q[...,2]<62)*(1-skh);hairb=np.clip(np.maximum(hairb,G(rest_,1.2)),0,1);skb=np.maximum(ss(62,74,r_b)*ss(140,155,lb),skh)*(1-hairb);clo=(1-hairb)*(1-skb)
o=body+(d1*.5+d2*.5)[...,None]*(clo[...,None]*1.+.35*skb[...,None]);sh=np.clip(1-fa,0,1);cv=np.clip(1-ca,0,1)
o=o*(1-(sh*.36+cv*.26)[...,None]*A(1.0,1.0,.96)*(1-skb[...,None])-(sh*.42+cv*.12)[...,None]*A(1.12,.98,.80)*skb[...,None])
# light on what stands out of the cloth
out_=np.clip(bl(ca,3)-bl(ca,22),0,.35)*3;o=o*(1+(out_*.16*clo)[...,None])
sn=SK*(1-shade(Q[...,0]-MID,Q[...,1],Q[...,2])[...,None]*(1-STEP));o=o*(1-skh[...,None])+sn*np.clip(1+(lb/np.maximum(bl(lb,9),1)-1)*.5,.86,1.03)[...,None]*skh[...,None]   # ears and neck: the face's own colour
# hair: strands down the locks, a band of light, dark at the roots under the hat
def field(sx,sy,seed):
    r=np.random.default_rng(seed);T=gaussian_filter(r.normal(size=(512,512)),1.6,mode='wrap').astype('f4');T/=T.std();ang=np.arctan2(Q[...,0],Q[...,2]+20)*95;return cv2.remap(T,((ang/sx)%511).astype('f4'),((Q[...,1]/sy+ .15*np.sin(ang/9))%511).astype('f4'),cv2.INTER_LINEAR)
hv=field(3.4,34,2);hv2=field(1.5,22,3);band=ss(.42,.50,np.exp(-((Q[...,1]-1570+7*np.sin(Q[...,0]/16)+3*np.clip(hv,-1.5,1.5))/11)**2));lock=ss(.75,1.0,hv2);ht=1.0+.045*np.clip(hv,-1.5,1.5)-.09*lock+.09*band;hcol=bgr('8a8280')*ht[...,None]*(1-(ss(.40,.52,sh+cv*.6)*.16)[...,None]);hl=.45;o=o*(1-hairb[...,None])+(hcol*(1-hl)+hcol*(lb/np.maximum(bl(lb,30),1))[...,None]*hl)*hairb[...,None]
cv2.imwrite(OUT+'body.png',np.where(oa[...,None],o,near_fill(o,oa)).clip(0,255).round().astype('u1'))
